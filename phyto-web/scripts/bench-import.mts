/**
 * §4.2.10 ТЗ: «≤ 10 сек на 1000 строк».
 *
 * Меряет полный путь импорта: разбор CSV → валидация → одна транзакция.
 * Работает на КОПИИ структуры базы во временном каталоге,
 * поэтому демо-данные проекта не затрагиваются.
 *
 * Запуск: npx tsx scripts/bench-import.mts
 */
import { createClient } from '@libsql/client';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseCsv } from '../src/lib/csv/parse';
import { prepareRows } from '../src/lib/csv/prepare';
import { writeRows } from '../src/lib/csv/write';
import { getImportTable } from '../src/lib/csv/meta';

const ROWS = 1000;
const LIMIT_MS = 10_000;

const dir = mkdtempSync(join(tmpdir(), 'phyto-bench-'));
const dbPath = join(dir, 'bench.db');
const client = createClient({ url: `file:${dbPath}` });

const DDL = `
CREATE TABLE plants (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  latin_name text NOT NULL,
  ru_name text NOT NULL,
  family text,
  description text
);
`;

async function timeImport(table: string, csv: string) {
  const t0 = performance.now();

  const parsed = parseCsv(csv);
  if (!parsed.ok) throw new Error(parsed.error);

  const spec = getImportTable(table)!;
  const prepared = prepareRows(parsed.rows, spec, {});
  if (!prepared.ok) throw new Error(prepared.error ?? JSON.stringify(prepared.errors.slice(0, 3)));

  const t1 = performance.now();
  const written = await writeRows(client, spec, prepared.rows);
  const t2 = performance.now();

  if (!written.ok) throw new Error(written.error);

  return {
    parseMs: t1 - t0,
    writeMs: t2 - t1,
    totalMs: t2 - t0,
    written,
  };
}

await client.executeMultiple(DDL);

console.log(`=== §4.2.10 Производительность импорта: ${ROWS} строк ===\n`);

// --- вставка новых записей ---
const header = 'Название;Латинское название;Семейство';
const lines = [header];
for (let i = 1; i <= ROWS; i += 1) {
  lines.push(`Растение №${i};Plantus testus ${i};Тестовые`);
}
const insertResult = await timeImport('plants', lines.join('\r\n'));

console.log('Вставка новых записей:');
console.log(`  разбор + проверка: ${insertResult.parseMs.toFixed(0)} мс`);
console.log(`  запись в БД:       ${insertResult.writeMs.toFixed(0)} мс`);
console.log(`  ВСЕГО:             ${insertResult.totalMs.toFixed(0)} мс`);
console.log(`  результат:         ${JSON.stringify(insertResult.written)}`);

// --- повторная загрузка (обновление существующих) ---
const updateResult = await timeImport('plants', lines.join('\r\n'));
console.log('\nПовторная загрузка (обновление по ключу):');
console.log(`  ВСЕГО:             ${updateResult.totalMs.toFixed(0)} мс`);
console.log(`  результат:         ${JSON.stringify(updateResult.written)}`);

const worst = Math.max(insertResult.totalMs, updateResult.totalMs);
console.log(
  `\n=== Итог: худший вариант ${worst.toFixed(0)} мс при лимите ${LIMIT_MS} мс — ` +
    `${worst <= LIMIT_MS ? 'СООТВЕТСТВУЕТ' : 'НЕ СООТВЕТСТВУЕТ'} §4.2.10 ===`,
);

client.close();
try {
  rmSync(dir, { recursive: true, force: true });
} catch {
  // под Windows файл может оставаться заблокированным ещё мгновение
}
process.exit(worst <= LIMIT_MS ? 0 : 1);
