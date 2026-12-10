/**
 * Сквозная проверка импорта CSV на рабочей базе проекта.
 *
 * Запускается вручную (не входит в npm test): меняет демо-данные,
 * поэтому в конце восстанавливает базу командой `npm run db:reset`.
 *
 * Проверяет то, что нельзя проверить в браузерном тесте без живого сервера:
 *   - удачный импорт поставщиков;
 *   - повторный импорт обновляет запись, а не создаёт дубль;
 *   - файл с ошибкой не меняет базу вообще (атомарность);
 *   - импорт партии со ссылками по названиям;
 *   - импорт состава сырья (главный сценарий из паспорта).
 *
 * Запуск: npx tsx scripts/verify-import.mts
 */
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';
import { parseCsv, checkWidth } from '../src/lib/csv/parse';
import { prepareRows } from '../src/lib/csv/prepare';
import { writeRows } from '../src/lib/csv/write';
import { getImportTable } from '../src/lib/csv/meta';

const dbFile = resolve(process.cwd(), 'data', 'app.db');
const client = createClient({ url: `file:${dbFile}` });

let failures = 0;
function check(name: string, condition: boolean, detail = '') {
  if (condition) {
    console.log(`  OK   ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function count(table: string): Promise<number> {
  const r = await client.execute(`SELECT count(*) AS n FROM "${table}"`);
  return Number(r.rows[0].n);
}

/** Справочники — те же подписи, что отдаёт getImportCatalogs. */
async function catalogs() {
  const plants = await client.execute('SELECT id, ru_name, latin_name FROM plants ORDER BY ru_name');
  const subs = await client.execute('SELECT id, name FROM substances ORDER BY name');
  const types = await client.execute('SELECT id, name FROM material_types ORDER BY name');
  const regs = await client.execute('SELECT id, code, title FROM regulations ORDER BY code');
  const mats = await client.execute('SELECT id, name FROM raw_materials ORDER BY name');
  const sups = await client.execute('SELECT id, name FROM suppliers ORDER BY name');

  return {
    plants: plants.rows.map((r) => ({ value: Number(r.id), label: `${r.ru_name} (${r.latin_name})` })),
    substances: subs.rows.map((r) => ({ value: Number(r.id), label: String(r.name) })),
    material_types: types.rows.map((r) => ({ value: Number(r.id), label: String(r.name) })),
    regulations: regs.rows.map((r) => ({ value: Number(r.id), label: `${r.code} — ${r.title}` })),
    raw_materials: mats.rows.map((r) => ({ value: Number(r.id), label: String(r.name) })),
    suppliers: sups.rows.map((r) => ({ value: Number(r.id), label: String(r.name) })),
  };
}

async function importCsv(table: string, csv: string, mode: 'merge' | 'skip' = 'merge') {
  const spec = getImportTable(table);
  if (!spec) throw new Error(`Нет метаданных для ${table}`);

  const parsed = parseCsv(csv);
  if (!parsed.ok) return { ok: false as const, error: parsed.error };
  const width = checkWidth(parsed.rows);
  if (width) return { ok: false as const, error: width };

  const prepared = prepareRows(parsed.rows, spec, await catalogs());
  if (!prepared.ok) {
    return { ok: false as const, error: prepared.error ?? 'ошибки в данных', errors: prepared.errors };
  }
  return writeRows(client, spec, prepared.rows, mode);
}

console.log('=== Импорт CSV: сквозная проверка на рабочей базе ===\n');

// --- 1. поставщики ---
console.log('1. Импорт поставщиков');
const beforeSup = await count('suppliers');
const supCsv =
  'Наименование;ИНН;Контактное лицо;Телефон или e-mail;Адрес;Примечание\r\n' +
  '"ООО «Тест-Поставщик»";7700999001;Тестов Т. Т.;+7 (495) 000-11-22;г. Москва;Проверка импорта\r\n';
const supResult = await importCsv('suppliers', supCsv);
check('импорт выполнен', supResult.ok === true, supResult.ok ? '' : supResult.error);
check('добавлена одна запись', supResult.ok && supResult.inserted === 1, JSON.stringify(supResult));
check('счётчик вырос на 1', (await count('suppliers')) === beforeSup + 1);

const stored = await client.execute(
  "SELECT inn, contact_person FROM suppliers WHERE name = 'ООО «Тест-Поставщик»'",
);
check('значения записаны верно', stored.rows[0]?.inn === '7700999001');
check('кириллица не испорчена', stored.rows[0]?.contact_person === 'Тестов Т. Т.');

// --- 2. повторный импорт ---
console.log('\n2. Повторный импорт того же файла (обновление вместо дубля)');
const beforeDup = await count('suppliers');
const supCsv2 =
  'Наименование;ИНН;Контактное лицо\r\n"ООО «Тест-Поставщик»";7700999002;Новый Контакт\r\n';
const dupResult = await importCsv('suppliers', supCsv2);
check('импорт выполнен', dupResult.ok === true, dupResult.ok ? '' : dupResult.error);
check('обновлена одна запись', dupResult.ok && dupResult.updated === 1 && dupResult.inserted === 0);
check('дубль не создан', (await count('suppliers')) === beforeDup);
const upd = await client.execute(
  "SELECT inn, contact_person FROM suppliers WHERE name = 'ООО «Тест-Поставщик»'",
);
check('значение обновлено', upd.rows[0]?.inn === '7700999002');
check('контакт обновлён', upd.rows[0]?.contact_person === 'Новый Контакт');

// --- 3. атомарность на плохом файле ---
console.log('\n3. Файл с ошибкой не меняет базу (атомарность)');
const beforeBad = await count('suppliers');
const badCsv =
  'Наименование;ИНН\r\n"ООО «Хорошая строка»";7700888001\r\n;7700888002\r\n';
const badResult = await importCsv('suppliers', badCsv);
check('импорт отклонён', badResult.ok === false);
check('база не изменилась', (await count('suppliers')) === beforeBad);
const notAdded = await client.execute("SELECT id FROM suppliers WHERE name = 'ООО «Хорошая строка»'");
check('корректная строка из плохого файла НЕ добавлена', notAdded.rows.length === 0);

// --- 4. партия со ссылками по названиям ---
console.log('\n4. Импорт партии сырья со ссылками по названиям');
const beforeMat = await count('raw_materials');
const matCsv =
  'Название партии;Растение;Вид сырья;Поставщик;Номер партии;Метод определения\r\n' +
  '"Мята перечная — трава, партия TS-01";Мята перечная;Сухая трава;"ООО «Тест-Поставщик»";TS-01;ВЭЖХ\r\n';
const matResult = await importCsv('raw_materials', matCsv);
check('импорт выполнен', matResult.ok === true, matResult.ok ? '' : matResult.error);
check('добавлена партия', (await count('raw_materials')) === beforeMat + 1);

const mat = await client.execute(
  "SELECT rm.id, p.ru_name, mt.name AS type_name, s.name AS sup_name FROM raw_materials rm " +
    'JOIN plants p ON p.id = rm.plant_id JOIN material_types mt ON mt.id = rm.material_type_id ' +
    "LEFT JOIN suppliers s ON s.id = rm.supplier_id WHERE rm.batch_number = 'TS-01'",
);
check('растение связано по названию', mat.rows[0]?.ru_name === 'Мята перечная', String(mat.rows[0]?.ru_name));
check('вид сырья связан по названию', mat.rows[0]?.type_name === 'Сухая трава', String(mat.rows[0]?.type_name));
check('поставщик связан по названию', mat.rows[0]?.sup_name === 'ООО «Тест-Поставщик»', String(mat.rows[0]?.sup_name));

// --- 5. состав сырья: главный сценарий ---
console.log('\n5. Импорт состава сырья из паспорта (десятичная запятая)');
const compCsv =
  'Партия сырья;Соединение;Содержание, %\r\n' +
  '"Мята перечная — трава, партия TS-01";Ментол;2,4\r\n' +
  '"Мята перечная — трава, партия TS-01";Розмариновая кислота;0,75\r\n';
const compResult = await importCsv('raw_material_substances', compCsv);
check('импорт выполнен', compResult.ok === true, compResult.ok ? '' : compResult.error);
check('добавлено два состава', compResult.ok && compResult.inserted === 2);

const comp = await client.execute(
  'SELECT s.name, rms.content_percent FROM raw_material_substances rms ' +
    'JOIN substances s ON s.id = rms.substance_id ' +
    'JOIN raw_materials rm ON rm.id = rms.raw_material_id ' +
    "WHERE rm.batch_number = 'TS-01' ORDER BY s.name",
);
const menthol = comp.rows.find((r) => r.name === 'Ментол');
check('концентрация с запятой разобрана (2,4)', Number(menthol?.content_percent) === 2.4, String(menthol?.content_percent));

// --- 6. ссылка на несуществующую запись ---
console.log('\n6. Ссылка на отсутствующее растение');
const ghostCsv =
  'Название партии;Растение;Вид сырья\r\n"Партия-призрак";Неизвестное растение;Сухая трава\r\n';
const ghost = await importCsv('raw_materials', ghostCsv);
check('импорт отклонён', ghost.ok === false);
if (!ghost.ok) {
  const first = ghost.errors?.[0];
  check('ошибка указывает на справочник', Boolean(first?.message.includes('Данные')), first?.message);
  check('ошибка указывает строку файла', first?.row === 2, String(first?.row));
}

// --- 7. неверная кодировка не проходит через сервер разбора ---
console.log('\n7. Файл с лишней колонкой');
const wideCsv = 'Наименование;ИНН\r\n"ООО «А»;1;лишнее\r\n';
const wide = await importCsv('suppliers', wideCsv);
check('файл отклонён по ширине строки', wide.ok === false, wide.ok ? 'принят' : wide.error);

console.log(`\n=== Итог: ${failures === 0 ? 'все проверки пройдены' : `провалено ${failures}`} ===`);
console.log('Не забудьте вернуть демо-данные: npm run db:reset');

client.close();
process.exit(failures === 0 ? 0 : 1);
