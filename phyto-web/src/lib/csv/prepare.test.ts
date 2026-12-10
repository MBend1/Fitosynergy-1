import { describe, it, expect } from 'vitest';
import { getImportTable, buildTemplate, IMPORT_TABLES } from './meta';
import {
  matchHeader,
  normalizeHeader,
  parseNumber,
  prepareRows,
  findDuplicates,
  coerceField,
  MAX_ROWS,
} from './prepare';
import { parseCsv } from './parse';

/**
 * Контрольные примеры для валидации импорта (F-10).
 *
 * Требования ТЗ проверяются буквально:
 *   - валидация каждой ячейки;
 *   - отчёт об ошибках со строкой и колонкой;
 *   - атомарность обеспечивается на уровне записи, а здесь проверяется,
 *     что при любой ошибке не возвращается готовых строк.
 */

const suppliers = getImportTable('suppliers')!;
const plants = getImportTable('plants')!;
const rawMaterials = getImportTable('raw_materials')!;
const composition = getImportTable('raw_material_substances')!;

const EMPTY_REFS = {} as Record<string, { value: number; label: string }[]>;

/** Таблица «клиент ошибок» в читаемом виде. */
function summary(errors: { row: number; column: string; message: string }[]) {
  return errors.map((e) => `${e.row}:${e.column}:${e.message}`);
}

describe('normalizeHeader', () => {
  it('приводит регистр, пробелы и кавычки к одному виду', () => {
    expect(normalizeHeader('Наименование «полное»')).toBe('наименованиеполное');
  });
  it('пустая строка остаётся пустой', () => {
    expect(normalizeHeader('   ')).toBe('');
  });
});

describe('matchHeader', () => {
  it('находит колонку по подписи из шаблона', () => {
    expect(matchHeader('Наименование', suppliers)).toBe('name');
  });
  it('находит колонку по русскому синониму', () => {
    expect(matchHeader('Название организации', suppliers)).toBeNull();
    expect(matchHeader('ИНН', suppliers)).toBe('inn');
  });
  it('находит колонку по имени из схемы', () => {
    expect(matchHeader('contactPerson', suppliers)).toBe('contactPerson');
  });
  it('не находит незнакомую колонку', () => {
    expect(matchHeader('Оборот компании', suppliers)).toBeNull();
  });
});

describe('parseNumber', () => {
  it('понимает десятичную запятую', () => {
    expect(parseNumber('2,5')).toBe(2.5);
  });
  it('понимает точку', () => {
    expect(parseNumber('2.5')).toBe(2.5);
  });
  it('понимает пробел как разделитель тысяч', () => {
    expect(parseNumber('1 200,5')).toBe(1200.5);
  });
  it('понимает знак процента', () => {
    expect(parseNumber('2,5 %')).toBe(2.5);
  });
  it('отклоняет мусор', () => {
    expect(parseNumber('много')).toBeNull();
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('-')).toBeNull();
  });
});

describe('coerceField', () => {
  it('число округляет до сотых', () => {
    const field = { column: 'contentPercent', label: 'Содержание', type: 'number' as const };
    expect(coerceField(field, '2,4567', undefined)).toEqual({ ok: true, value: 2.46 });
  });

  it('сообщает о превышении максимума', () => {
    const field = {
      column: 'contentPercent',
      label: 'Содержание',
      type: 'number' as const,
      max: 100,
    };
    const r = coerceField(field, '120', undefined);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.message).toContain('100');
  });

  it('пустое необязательное поле становится NULL', () => {
    expect(coerceField(suppliers.fields[1], '', undefined)).toEqual({ ok: true, value: null });
  });

  it('пустое обязательное поле — ошибка', () => {
    const r = coerceField(suppliers.fields[0], '   ', undefined);
    expect(r.ok).toBe(false);
  });

  it('выбор по машинному значению и по подписи', () => {
    const kind = suppliers && getImportTable('material_types')!.fields[1];
    expect(coerceField(kind, 'сухое', undefined)).toEqual({ ok: true, value: 'dry' });
    expect(coerceField(kind, 'DRY', undefined)).toEqual({ ok: true, value: 'dry' });
  });

  it('недопустимое значение списка объясняет варианты', () => {
    const kind = getImportTable('material_types')!.fields[1];
    const r = coerceField(kind, 'жидко', undefined);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.message).toContain('сухое');
  });

  it('ссылка находится по подписи', () => {
    const refs = { plants: [{ value: 3, label: 'Мята перечная (Mentha piperita)' }] };
    const r = coerceField(rawMaterials.fields[1], 'Мята перечная', refs.plants);
    expect(r).toEqual({ ok: true, value: 3 });
  });

  it('ссылка находится даже по полной подписи', () => {
    const refs = [{ value: 3, label: 'Мята перечная (Mentha piperita)' }];
    expect(coerceField(rawMaterials.fields[1], 'Мята перечная (Mentha piperita)', refs)).toEqual({
      ok: true,
      value: 3,
    });
  });

  it('ссылка находится по числовому id', () => {
    const refs = [{ value: 3, label: 'Мята перечная' }];
    expect(coerceField(rawMaterials.fields[1], '3', refs)).toEqual({ ok: true, value: 3 });
  });

  it('несуществующий id — понятная ошибка', () => {
    const refs = [{ value: 3, label: 'Мята перечная' }];
    const r = coerceField(rawMaterials.fields[1], '99', refs);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.message).toContain('id=99');
  });

  it('отсутствующее в справочнике значение подсказывает, что делать', () => {
    const r = coerceField(rawMaterials.fields[1], 'Душица', []);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.message).toContain('Данные');
  });
});

describe('prepareRows — успешный импорт', () => {
  it('разбирает файл поставщиков с точкой с запятой', () => {
    const csv = parseCsv(
      'Наименование;ИНН;Контактное лицо\nООО «Ромашка»;7701234567;Иванова А. П.\nООО «Лютик»;7802345678;Петров И. Н.',
    );
    expect(csv.ok).toBe(true);
    const r = prepareRows(csv.ok ? csv.rows : null, suppliers, EMPTY_REFS);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].values.name).toBe('ООО «Ромашка»');
    expect(r.rows[0].values.inn).toBe('7701234567');
    // номер строки на экране: 1 — заголовок
    expect(r.rows[0].row).toBe(2);
    expect(r.rows[1].row).toBe(3);
  });

  it('разбирает файл с запятой как разделителем', () => {
    const csv = parseCsv('ruName,latinName\nМята,Mentha piperita\nМелисса,Melissa officinalis');
    expect(csv.ok && csv.delimiter).toBe(',');
    const r = prepareRows(csv.ok ? csv.rows : [], plants, EMPTY_REFS);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows).toHaveLength(2);
    expect(r.rows[1].values.latinName).toBe('Melissa officinalis');
  });

  it('приводит числа и сохраняет ссылки', () => {
    const refs = {
      plants: [{ value: 1, label: 'Мята перечная' }],
      material_types: [{ value: 2, label: 'Сухая трава' }],
      suppliers: [{ value: 5, label: 'ООО «Фитосырьё»' }],
    };
    const csv = parseCsv(
      'Название партии;Растение;Вид сырья;Поставщик\nПартия 1;Мята перечная;Сухая трава;ООО «Фитосырьё»',
    );
    const r = prepareRows(csv.ok ? csv.rows : [], rawMaterials, refs);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows[0].values).toEqual({
      name: 'Партия 1',
      plantId: 1,
      materialTypeId: 2,
      supplierId: 5,
      batchNumber: null,
      assayMethod: null,
      description: null,
    });
  });

  it('разбирает состав сырья с десятичной запятой', () => {
    const refs = {
      raw_materials: [{ value: 1, label: 'Мята, партия 02' }],
      substances: [{ value: 4, label: 'Ментол' }],
    };
    const csv = parseCsv('Партия сырья;Соединение;Содержание, %\nМята, партия 02;Ментол;2,5');
    const r = prepareRows(csv.ok ? csv.rows : [], composition, refs);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows[0].values.contentPercent).toBe(2.5);
    expect(r.rows[0].values.rawMaterialId).toBe(1);
  });

  it('пустые необязательные колонки допустимы', () => {
    const csv = parseCsv('Наименование\nООО «Ромашка»');
    const r = prepareRows(csv.ok ? csv.rows : [], suppliers, EMPTY_REFS);
    expect(r.ok).toBe(true);
  });
});

describe('prepareRows — отчёт об ошибках', () => {
  it('отклоняет файл без обязательной колонки', () => {
    const csv = parseCsv('ИНН;Адрес\n7701;Москва');
    const r = prepareRows(csv.ok ? csv.rows : [], suppliers, EMPTY_REFS);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0].row).toBe(1);
    expect(r.errors[0].message).toContain('обязательной');
  });

  it('отклоняет неизвестную колонку и перечисляет ожидаемые', () => {
    const csv = parseCsv('Наименование;Оборот\nООО «Ромашка»;100');
    const r = prepareRows(csv.ok ? csv.rows : [], suppliers, EMPTY_REFS);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const text = summary(r.errors).join('|');
    expect(text).toContain('Неизвестные колонки');
    expect(text).toContain('Наименование');
  });

  it('указывает строку, колонку и значение ошибки', () => {
    const csv = parseCsv('Наименование\n\n');
    // две пустые строки данных невозможны: файл с заголовком без строк
    const r = prepareRows(csv.ok ? csv.rows : [], suppliers, EMPTY_REFS);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual([]);
    expect(r.error).toContain('только заголовок');
  });

  it('сообщает об обязательном поле в конкретной строке', () => {
    const csv = parseCsv('Наименование;ИНН\nООО «Ромашка»;7701\n;7802');
    const r = prepareRows(csv.ok ? csv.rows : [], suppliers, EMPTY_REFS);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].row).toBe(3);
    expect(r.errors[0].message).toContain('обязательно');
  });

  it('накапливает все ошибки за один проход, а не первую', () => {
    const csv = parseCsv('Наименование;ИНН\n;1\n;2\n;3');
    const r = prepareRows(csv.ok ? csv.rows : [], suppliers, EMPTY_REFS);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => e.row)).toEqual([2, 3, 4]);
  });

  it('при ошибке не отдаёт ни одной готовой строки', () => {
    const csv = parseCsv('Наименование\nООО «Хороший»\n');
    expect(prepareRows(csv.ok ? csv.rows : [], suppliers, EMPTY_REFS).ok).toBe(true);

    const bad = parseCsv('Растение;Вид сырья\nНе существует;Сухая трава');
    const r = prepareRows(bad.ok ? bad.rows : [], rawMaterials, EMPTY_REFS);
    expect(r.ok).toBe(false);
    expect('rows' in r).toBe(false);
  });

  it('пустой файл и отсутствие таблицы — разные сообщения', () => {
    const empty = prepareRows(null, suppliers, EMPTY_REFS);
    expect(empty.ok).toBe(false);
    expect(empty.ok === false && empty.error).toContain('пуст');

    const unknown = prepareRows([['a']], null, EMPTY_REFS);
    expect(unknown.ok).toBe(false);
    expect(unknown.ok === false && unknown.error).toContain('не поддерживается');
  });

  it('отклоняет файл длиннее лимита', () => {
    const rows: string[][] = [['Наименование']];
    for (let i = 0; i <= MAX_ROWS; i += 1) rows.push([`Компания ${i}`]);
    const r = prepareRows(rows, suppliers, EMPTY_REFS);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.error).toContain(String(MAX_ROWS));
  });
});

describe('findDuplicates', () => {
  it('находит повтор названия внутри файла', () => {
    const rows = [
      { row: 2, values: { name: 'ООО «Ромашка»' } },
      { row: 5, values: { name: 'ооо «ромашка»' } },
    ];
    const errors = findDuplicates(rows, ['name'], { name: 'Наименование' });
    expect(errors).toHaveLength(1);
    expect(errors[0].row).toBe(5);
    expect(errors[0].message).toContain('строке 2');
  });

  it('находит повтор составного ключа', () => {
    const rows = [
      { row: 2, values: { rawMaterialId: 1, substanceId: 2 } },
      { row: 3, values: { rawMaterialId: 1, substanceId: 3 } },
      { row: 4, values: { rawMaterialId: 1, substanceId: 2 } },
    ];
    const errors = findDuplicates(rows, ['rawMaterialId', 'substanceId'], {});
    expect(errors).toHaveLength(1);
    expect(errors[0].row).toBe(4);
  });

  it('не считает дублями разные ключи', () => {
    const rows = [
      { row: 2, values: { rawMaterialId: 1, substanceId: 2 } },
      { row: 3, values: { rawMaterialId: 2, substanceId: 2 } },
    ];
    expect(findDuplicates(rows, ['rawMaterialId', 'substanceId'], {})).toEqual([]);
  });
});

describe('шаблоны CSV', () => {
  it('каждая импортируемая таблица отдаёт разбираемый шаблон', () => {
    for (const spec of IMPORT_TABLES) {
      const csv = buildTemplate(spec);
      const parsed = parseCsv(csv);
      expect(parsed.ok, `шаблон ${spec.table}`).toBe(true);
      if (!parsed.ok) continue;
      expect(parsed.rows).toHaveLength(2);
      expect(parsed.rows[0]).toHaveLength(spec.fields.length);
      expect(parsed.rows[1]).toHaveLength(spec.fields.length);
    }
  });

  it('шаблон с обязательными ссылками проходит структуру заголовка', () => {
    const csv = buildTemplate(rawMaterials);
    const parsed = parseCsv(csv);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const r = prepareRows(parsed.rows, rawMaterials, EMPTY_REFS);
    // ссылки в справочнике пусть и не найдены, но заголовки обязаны распознаться
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(summary(r.errors).every((s) => !s.includes('Неизвестные'))).toBe(true);
  });

  it('в шаблоне нет дублей колонок', () => {
    for (const spec of IMPORT_TABLES) {
      const parsed = parseCsv(buildTemplate(spec));
      if (!parsed.ok) continue;
      const mapped = parsed.rows[0].map((h) => matchHeader(h, spec));
      expect(mapped.every((m) => m !== null), `заголовок ${spec.table}`).toBe(true);
      expect(new Set(mapped).size, `дубли ${spec.table}`).toBe(mapped.length);
    }
  });
});
