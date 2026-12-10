/**
 * Запись импортированных строк в базу (F-10 ТЗ) — часть, не зависящая от соединения.
 *
 * Здесь формируются SQL-запросы и решается судьба каждой строки: обновить
 * существующую запись по ключу или добавить новую. Соединение передаётся
 * снаружи, поэтому модуль можно проверить на временной базе
 * (`write.test.ts`) — и проверяется именно этот код, а не его копия.
 *
 * ГЛАВНОЕ ТРЕБОВАНИЕ ТЗ — АТОМАРНОСТЬ. Вся пачка выполняется в одной
 * транзакции: если падает хотя бы одна строка, откатывается вся пачка,
 * и в базе не остаётся половины файла.
 *
 * Модуль не помечен `server-only`: он не знает ни о Next.js, ни о пути к базе.
 */

import type { Client, InArgs } from '@libsql/client';
import type { ImportTable } from './meta';
import type { SqlValue } from './prepare';

export type ImportWriteResult =
  | { ok: true; updated: number; inserted: number }
  | { ok: false; error: string };

export type ImportRow = { row: number; values: Record<string, SqlValue> };

/** camelCase → snake_case с проверкой на безопасность. */
export function toColumnName(name: string): string {
  const snake = name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
  if (!/^[a-z_][a-z0-9_]*$/.test(snake)) throw new Error(`Недопустимое имя колонки: ${name}`);
  return snake;
}

/** Имя таблицы берётся только из метаданных импорта. */
export function toTableName(spec: ImportTable): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(spec.table)) {
    throw new Error(`Недопустимая таблица: ${spec.table}`);
  }
  return spec.table;
}

/** Колонка из сообщения SQLite → подпись из метаданных. */
export function columnLabel(spec: ImportTable, snake: string): string {
  const field = spec.fields.find((f) => toColumnName(f.column) === snake);
  return field?.label ?? snake;
}

/** Перевод ошибки SQLite в текст, по которому понятно, что править в файле. */
export function describeError(error: unknown, spec: ImportTable): string {
  const message = error instanceof Error ? error.message : String(error);

  if (/UNIQUE constraint failed/i.test(message)) {
    // SQLite пишет «UNIQUE constraint failed: plants.latin_name» — берём часть после точки
    const column = message.match(/UNIQUE constraint failed:\s*[\w."]*?\.(?:"?([a-z_]+)"?)/i)?.[1];
    const human = column ? columnLabel(spec, column) : 'ключ';
    return `Нарушена уникальность («${human}»). Изменения не применены целиком.`;
  }

  if (/FOREIGN KEY constraint failed/i.test(message)) {
    return 'Ссылка на несуществующую запись. Сначала импортируйте справочник, затем зависимые данные. Изменения не применены.';
  }

  if (/NOT NULL constraint failed/i.test(message)) {
    const column = message.match(/NOT NULL constraint failed:\s*[\w."]*?\.(?:"?([a-z_]+)"?)/i)?.[1];
    const human = column ? columnLabel(spec, column) : 'обязательное поле';
    return `Не заполнено обязательное поле («${human}»). Изменения не применены.`;
  }

  if (/no such table/i.test(message)) {
    return 'В базе нет нужной таблицы. Выполните npm run db:reset и повторите импорт.';
  }

  return `Ошибка записи: ${message}. Изменения не применены.`;
}

/**
 * Применение строк одной транзакцией.
 *
 * `mode` выбирает судьбу записи, у которой ключ уже есть в базе:
 *   - `merge` — обновить значения из файла (по умолчанию);
 *   - `skip`  — оставить существующую запись как есть.
 * Новые записи добавляются в обоих режимах.
 */
export async function writeRows(
  client: Client,
  spec: ImportTable,
  rows: ImportRow[],
  mode: 'merge' | 'skip' = 'merge',
): Promise<ImportWriteResult> {
  if (rows.length === 0) return { ok: false, error: 'Нет строк для импорта' };

  const table = toTableName(spec);
  const keyColumns = spec.keyColumns.map(toColumnName);
  const valueFields = spec.fields.filter((f) => !spec.keyColumns.includes(f.column));
  const valueColumns = valueFields.map((f) => toColumnName(f.column));

  const whereClause = keyColumns.map((c) => `"${c}" = ?`).join(' AND ');
  const insertColumns = [...keyColumns, ...valueColumns];
  const insertSql =
    `INSERT INTO "${table}" (${insertColumns.map((c) => `"${c}"`).join(', ')}) ` +
    `VALUES (${insertColumns.map(() => '?').join(', ')})`;
  const updateClause = valueColumns.map((c) => `"${c}" = ?`).join(', ');
  const selectSql =
    `SELECT ${keyColumns.join(', ')} FROM "${table}" WHERE ${whereClause} LIMIT 1`;

  const args = (values: SqlValue[]): InArgs => values as SqlValue[];

  let updated = 0;
  let inserted = 0;

  try {
    const transaction = await client.transaction('write');
    try {
      for (const { values } of rows) {
        const keys = spec.keyColumns.map((c) => values[c] ?? null);
        const vals = valueFields.map((f) => values[f.column] ?? null);

        const found = await transaction.execute({ sql: selectSql, args: args(keys) });

        if (found.rows.length > 0) {
          if (mode === 'merge' && updateClause !== '') {
            await transaction.execute({
              sql: `UPDATE "${table}" SET ${updateClause} WHERE ${whereClause}`,
              args: args([...vals, ...keys]),
            });
          }
          updated += 1;
        } else {
          await transaction.execute({ sql: insertSql, args: args([...keys, ...vals]) });
          inserted += 1;
        }
      }

      await transaction.commit();
      return { ok: true, updated, inserted };
    } catch (error) {
      // любая ошибка внутри пачки откатывает всю пачку целиком
      try {
        await transaction.rollback();
      } catch {
        // транзакция могла закрыться сама — тогда откат уже произошёл
      }
      throw error;
    } finally {
      if (!transaction.closed) transaction.close();
    }
  } catch (error) {
    return { ok: false, error: describeError(error, spec) };
  }
}
