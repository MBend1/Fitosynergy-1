import 'server-only';
import { sql } from 'drizzle-orm';
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';
import { getImportTable } from '@/lib/csv/meta';
import { writeRows, type ImportRow, type ImportWriteResult } from '@/lib/csv/write';
import { db } from './index';

/**
 * Запись импорта CSV в настоящую базу (F-10 ТЗ).
 *
 * Слой намеренно тонкий: вся логика (какие строки обновить, какие добавить,
 * как откатиться при ошибке) живёт в `@/lib/csv/write` и проверена тестами
 * на временной базе. Здесь — только соединение с файлом проекта и счётчики.
 *
 * Почему отдельный `@libsql/client`, а не общий `db` из `./index`:
 * основной клиент один на процесс, и транзакция импорта на нём заблокировала
 * бы чтение страниц. Импорт открывает второе соединение к тому же файлу
 * (SQLite это допускает) и закрывает его по завершении.
 */

export type { ImportRow, ImportWriteResult };

/** SQLite-файл — тот же путь, что в `index.ts`: data/app.db от корня проекта. */
function databaseFile(): string {
  return resolve(process.cwd(), 'data', 'app.db');
}

/**
 * Применение подготовленных строк одной транзакцией.
 * `mode`: `merge` — обновить существующие по ключу, `skip` — оставить как есть.
 */
export async function applyImport(
  table: string,
  rows: ImportRow[],
  mode: 'merge' | 'skip' = 'merge',
): Promise<ImportWriteResult> {
  const spec = getImportTable(table);
  if (!spec) return { ok: false, error: 'Импорт для этой таблицы не поддерживается' };
  if (rows.length === 0) return { ok: false, error: 'Нет строк для импорта' };

  const client = createClient({ url: `file:${databaseFile()}` });
  try {
    return await writeRows(client, spec, rows, mode);
  } finally {
    client.close();
  }
}

/** Число записей в таблице — для отчёта «было / стало». */
export async function countImportRows(table: string): Promise<number> {
  const spec = getImportTable(table);
  if (!spec) return 0;
  const result = await db.run(sql`SELECT count(*) AS n FROM ${sql.raw(`"${spec.table}"`)}`);
  const row = result.rows[0] as unknown as { n?: number } | undefined;
  return Number(row?.n ?? 0);
}
