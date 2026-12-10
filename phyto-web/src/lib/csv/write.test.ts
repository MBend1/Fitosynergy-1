import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { writeRows, describeError, toColumnName } from './write';
import { getImportTable } from './meta';
import { prepareRows } from './prepare';
import { parseCsv } from './parse';

/**
 * Проверка записи на НАСТОЯЩЕЙ базе SQLite (F-10).
 *
 * Валидатор отсекает ошибки, видимые до записи; здесь проверяется остаток —
 * и главное требование ТЗ: при ошибке хотя бы в одной строке пачка
 * откатывается целиком и база остаётся прежней.
 *
 * Проверяется настоящий код `write.ts`, а не его пересказ в тесте.
 * Временная база создаётся в системном каталоге и удаляется после прогона.
 */

let dir = '';
let client: Client;

const plants = getImportTable('plants')!;
const composition = getImportTable('raw_material_substances')!;

/**
 * DDL из `seed.mts` для затронутых таблиц.
 * Копировать приходится потому, что схема в проекте создаётся скриптом сида,
 * а не миграциями; при изменении схемы правится в обоих местах.
 */
const DDL = `
CREATE TABLE plants (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  latin_name text NOT NULL,
  ru_name text NOT NULL,
  family text,
  description text
);
CREATE TABLE substances (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  name text NOT NULL
);
CREATE TABLE material_types (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  name text NOT NULL,
  kind text DEFAULT 'other' NOT NULL
);
CREATE TABLE suppliers (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  name text NOT NULL,
  inn text
);
CREATE TABLE raw_materials (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  plant_id integer NOT NULL REFERENCES plants(id) ON DELETE RESTRICT,
  material_type_id integer NOT NULL REFERENCES material_types(id) ON DELETE RESTRICT,
  name text NOT NULL,
  supplier_id integer REFERENCES suppliers(id) ON DELETE SET NULL,
  batch_number text,
  assay_method text,
  description text
);
CREATE TABLE raw_material_substances (
  raw_material_id integer NOT NULL REFERENCES raw_materials(id) ON DELETE CASCADE,
  substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  content_percent real NOT NULL,
  PRIMARY KEY (raw_material_id, substance_id)
);
`;

async function count(table: string): Promise<number> {
  const r = await client.execute(`SELECT count(*) AS n FROM "${table}"`);
  return Number(r.rows[0].n);
}

/** Строка файла в формате, который отдаёт валидатор. */
function row(line: number, values: Record<string, string | number | null>) {
  return { row: line, values };
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'phyto-import-'));
  client = createClient({ url: `file:${join(dir, 'test.db')}` });
  await client.executeMultiple(DDL);
  await client.executeMultiple(`
    INSERT INTO plants (latin_name, ru_name) VALUES ('Mentha piperita', 'Мята перечная');
    INSERT INTO material_types (name, kind) VALUES ('Сухая трава', 'dry');
    INSERT INTO substances (name) VALUES ('Ментол');
    INSERT INTO raw_materials (plant_id, material_type_id, name) VALUES (1, 1, 'Мята, партия 1');
  `);
});

afterAll(() => {
  client?.close();
  if (!dir) return;
  // под Windows файл базы может оставаться заблокированным ещё мгновение после
  // close() — это не провал теста, поэтому удаляем в несколько попыток и
  // на последней не бросаем исключение
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    /* временный каталог останется до очистки ОС */
  }
});

describe('toColumnName', () => {
  it('переводит camelCase в snake_case', () => {
    expect(toColumnName('latinName')).toBe('latin_name');
    expect(toColumnName('contentPercent')).toBe('content_percent');
  });
  it('отклоняет опасное имя', () => {
    expect(() => toColumnName('name"; DROP TABLE plants; --')).toThrow();
  });
});

describe('writeRows — добавление', () => {
  it('добавляет все строки пачки', async () => {
    const before = await count('plants');
    const r = await writeRows(client, plants, [
      row(2, { latinName: 'Melissa officinalis', ruName: 'Мелисса', family: 'Яснотковые' }),
      row(3, { latinName: 'Calendula officinalis', ruName: 'Календула', family: 'Астровые' }),
    ]);
    expect(r).toEqual({ ok: true, updated: 0, inserted: 2 });
    expect(await count('plants')).toBe(before + 2);
  });

  it('пустую пачку не принимает', async () => {
    const r = await writeRows(client, plants, []);
    expect(r.ok).toBe(false);
  });
});

describe('writeRows — повторная загрузка', () => {
  it('обновляет запись по ключу вместо создания дубля', async () => {
    const before = await count('plants');
    const r = await writeRows(client, plants, [
      row(2, { latinName: 'Melissa officinalis', ruName: 'Мелисса лекарственная' }),
    ]);
    expect(r).toEqual({ ok: true, updated: 1, inserted: 0 });
    expect(await count('plants')).toBe(before);

    const check = await client.execute(
      "SELECT ru_name FROM plants WHERE latin_name = 'Melissa officinalis'",
    );
    expect(check.rows[0].ru_name).toBe('Мелисса лекарственная');
  });

  it('в режиме skip оставляет существующую запись как есть', async () => {
    await writeRows(
      client,
      plants,
      [row(2, { latinName: 'Melissa officinalis', ruName: 'Не перезаписывать' })],
      'skip',
    );
    const check = await client.execute(
      "SELECT ru_name FROM plants WHERE latin_name = 'Melissa officinalis'",
    );
    expect(check.rows[0].ru_name).toBe('Мелисса лекарственная');

    // при этом новая запись всё равно добавляется
    const added = await writeRows(
      client,
      plants,
      [row(9, { latinName: 'Thymus serpyllum', ruName: 'Чабрец' })],
      'skip',
    );
    expect(added).toEqual({ ok: true, updated: 0, inserted: 1 });
  });
});

describe('writeRows — атомарность (главное требование ТЗ)', () => {
  it('ошибка в одной строке откатывает всю пачку', async () => {
    const before = await count('plants');
    const snapshot = await client.execute('SELECT id, ru_name FROM plants ORDER BY id');

    const r = await writeRows(client, plants, [
      // эта строка корректна и не должна сохраниться
      row(2, { latinName: 'Origanum vulgare', ruName: 'Душица' }),
      // у этой нет обязательного названия — NOT NULL
      row(3, { latinName: 'Salvia officinalis', ruName: null }),
    ]);

    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain('Не заполнено обязательное поле');

    expect(await count('plants')).toBe(before);
    const after = await client.execute('SELECT id, ru_name FROM plants ORDER BY id');
    expect(after.rows.map((x) => `${x.id}:${x.ru_name}`)).toEqual(
      snapshot.rows.map((x) => `${x.id}:${x.ru_name}`),
    );
  });

  it('нарушение внешнего ключа откатывает пачку целиком', async () => {
    const before = await count('raw_material_substances');

    const r = await writeRows(client, composition, [
      row(2, { rawMaterialId: 1, substanceId: 1, contentPercent: 2.5 }),
      // партии 999 не существует
      row(3, { rawMaterialId: 999, substanceId: 1, contentPercent: 3 }),
    ]);

    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain('несуществующую запись');
    expect(await count('raw_material_substances')).toBe(before);
  });

  it('после отката база принимает исправленный файл', async () => {
    const r = await writeRows(client, composition, [
      row(2, { rawMaterialId: 1, substanceId: 1, contentPercent: 2.5 }),
    ]);
    expect(r).toEqual({ ok: true, updated: 0, inserted: 1 });
  });
});

describe('writeRows — составной ключ связки', () => {
  it('повтор пары «партия + вещество» обновляет концентрацию', async () => {
    const r = await writeRows(client, composition, [
      row(2, { rawMaterialId: 1, substanceId: 1, contentPercent: 2.8 }),
    ]);
    expect(r).toEqual({ ok: true, updated: 1, inserted: 0 });

    const check = await client.execute('SELECT content_percent FROM raw_material_substances');
    expect(check.rows[0].content_percent).toBe(2.8);
    expect(await count('raw_material_substances')).toBe(1);
  });
});

describe('описания ошибок SQLite', () => {
  it('узнаёт уникальность и называет колонку по-русски', () => {
    const text = describeError(
      new Error('UNIQUE constraint failed: plants.latin_name'),
      plants,
    );
    expect(text).toContain('Латинское название');
  });

  it('узнаёт внешний ключ', () => {
    const text = describeError(new Error('FOREIGN KEY constraint failed'), plants);
    expect(text).toContain('не применены');
  });

  it('узнаёт NOT NULL', () => {
    const text = describeError(new Error('NOT NULL constraint failed: plants.ru_name'), plants);
    expect(text).toContain('Название');
  });

  it('неизвестную ошибку показывает целиком, а не прячет', () => {
    const text = describeError(new Error('disk I/O error'), plants);
    expect(text).toContain('disk I/O error');
  });
});

describe('сквозной сценарий: разбор → проверка → запись', () => {
  it('загружает состав из настоящего CSV', async () => {
    const csv = parseCsv(
      'Партия сырья;Соединение;Содержание, %\r\nМята, партия 1;Ментол;3,1\r\n',
    );
    expect(csv.ok).toBe(true);
    if (!csv.ok) return;

    const refs = {
      raw_materials: [{ value: 1, label: 'Мята, партия 1' }],
      substances: [{ value: 1, label: 'Ментол' }],
    };
    const prepared = prepareRows(csv.rows, composition, refs);
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;

    const r = await writeRows(client, composition, prepared.rows);
    expect(r).toEqual({ ok: true, updated: 1, inserted: 0 });

    const check = await client.execute('SELECT content_percent FROM raw_material_substances');
    expect(check.rows[0].content_percent).toBe(3.1);
  });

  it('ошибка ссылки обнаруживается до записи и базу не трогает', async () => {
    const csv = parseCsv('Партия сырья;Соединение;Содержание, %\r\nНеизвестная;Ментол;3\r\n');
    if (!csv.ok) return;

    const before = await count('raw_material_substances');
    const prepared = prepareRows(csv.rows, composition, {
      raw_materials: [{ value: 1, label: 'Мята, партия 1' }],
      substances: [{ value: 1, label: 'Ментол' }],
    });

    expect(prepared.ok).toBe(false);
    expect(await count('raw_material_substances')).toBe(before);
  });
});
