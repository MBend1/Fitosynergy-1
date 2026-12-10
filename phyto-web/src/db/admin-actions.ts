'use server';

import { revalidatePath } from 'next/cache';
import { sql } from 'drizzle-orm';
import { db } from './index';
import { getTableMeta, isReadOnlyTable } from './table-meta';
import { getCurrentUser } from '@/lib/auth/session';
import { can, roleLabel } from '@/lib/auth/roles';
/**
 * Универсальные операции с таблицами из раздела «Данные».
 *
 * Значения полей приходят строками из формы, здесь проверяются по метаданным
 * (обязательность, числовые границы, ссылки) и приводятся к нужному типу.
 *
 * Безопасность: имена таблиц и колонок берутся ТОЛЬКО из метаданных
 * (`table-meta.ts`) и проходят проверку на [a-z_], а значения пользователя
 * передаются отдельными параметрами, а не склейкой в текст запроса.
 */

export type RowResult =
  | { ok: true }
  | { ok: false; errors: Record<string, string[]>; formError?: string };

type RawValues = Record<string, string>;
type SqlValue = string | number | null;

/** camelCase из метаданных -> snake_case в SQLite с проверкой на безопасность. */
function columnName(name: string): string {
  const snake = name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
  if (!/^[a-z_][a-z0-9_]*$/.test(snake)) {
    throw new Error(`Недопустимое имя колонки: ${name}`);
  }
  return snake;
}

function tableName(key: string): string {
  if (!/^[a-z][a-zA-Z0-9]*$/.test(key)) {
    throw new Error(`Недопустимое имя таблицы: ${key}`);
  }
  return columnName(key);
}

/** Проверка и приведение значения к типу колонки. */
function coerce(
  column: string,
  value: string,
): { ok: true; value: SqlValue } | { ok: false; message: string } {
  const trimmed = value.trim();
  if (trimmed === '') return { ok: true, value: null };

  const numeric = /^(contentPercent|minMg|maxMg|standardPercent|share)$/.test(column);
  if (numeric) {
    const num = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(num)) return { ok: false, message: 'Введите число' };
    return { ok: true, value: num };
  }

  const reference = column.endsWith('Id') && column !== 'id';
  if (reference) {
    const num = Number(trimmed);
    if (!Number.isInteger(num) || num <= 0) return { ok: false, message: 'Выберите значение' };
    return { ok: true, value: num };
  }

  return { ok: true, value: trimmed };
}

function validate(tableKey: string, values: RawValues) {
  const meta = getTableMeta(tableKey);
  if (!meta) return null;

  const errors: Record<string, string[]> = {};
  const parsed: Record<string, SqlValue> = {};

  for (const field of meta.fields) {
    const raw = values[field.column] ?? '';

    if (field.required && raw.trim() === '') {
      errors[field.column] = [`Поле «${field.label}» обязательно`];
      continue;
    }

    const result = coerce(field.column, raw);
    if (!result.ok) {
      errors[field.column] = [result.message];
      continue;
    }

    if (field.type === 'number' && typeof result.value === 'number') {
      if (field.min !== undefined && result.value < field.min) {
        errors[field.column] = [`Минимум ${field.min}`];
        continue;
      }
      if (field.max !== undefined && result.value > field.max) {
        errors[field.column] = [`Максимум ${field.max}`];
        continue;
      }
    }

    parsed[field.column] = result.value;
  }

  return { meta, errors, parsed, valid: Object.keys(errors).length === 0 };
}

/**
 * Проверка права на правку данных (раздел 4.2.11 ТЗ).
 *
 * Проверяется в КАЖДОМ действии, а не только на странице: Server Action
 * вызывается по сети, и клиент может обратиться к ней напрямую, обойдя
 * интерфейс. Скрытая кнопка защитой не является.
 */
async function ensureEditPermission(): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return 'Требуется вход в систему';
  if (!can(user.role, 'admin.edit')) {
    return `Роль «${roleLabel(user.role)}» не может изменять данные базы`;
  }
  return null;
}

/** Создание записи. */
export async function createRow(tableKey: string, values: RawValues): Promise<RowResult> {
  const denied = await ensureEditPermission();
  if (denied) return { ok: false, errors: {}, formError: denied };

  if (isReadOnlyTable(tableKey)) {
    return { ok: false, errors: {}, formError: 'Эта таблица доступна только для просмотра' };
  }

  const check = validate(tableKey, values);
  if (!check) return { ok: false, errors: {}, formError: 'Неизвестная таблица' };
  if (!check.valid) return { ok: false, errors: check.errors };

  const { meta, parsed } = check;
  const table = sql.raw(`"${tableName(meta.key)}"`);
  const columns = meta.fields.map((f) => sql.raw(`"${columnName(f.column)}"`));
  const params = meta.fields.map((f) => sql`${parsed[f.column]}`);

  try {
    await db.run(
      sql`INSERT INTO ${table} (${sql.join(columns, sql`, `)}) VALUES (${sql.join(params, sql`, `)})`,
    );
    revalidatePath('/admin');
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    console.error('createRow failed', error);
    return {
      ok: false,
      errors: {},
      formError: 'Не удалось создать запись: проверьте, что выбранные значения существуют',
    };
  }
}

/** Ключ записи: id для обычных таблиц или набор колонок для связок. */
export type RowKey = Record<string, number>;

function pkColumns(meta: { pk?: string[] }): string[] {
  return meta.pk && meta.pk.length > 0 ? meta.pk : ['id'];
}

/** Условие WHERE по первичному ключу. */
function whereKey(meta: { pk?: string[] }, key: RowKey) {
  const cols = pkColumns(meta);
  const parts = cols.map((c) => {
    const value = key[c];
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error(`Некорректный ключ записи: ${c}`);
    }
    return sql`${sql.raw(`"${columnName(c)}"`)} = ${value}`;
  });
  return sql.join(parts, sql` AND `);
}

/** Обновление записи по первичному ключу. */
export async function updateRow(
  tableKey: string,
  key: RowKey,
  values: RawValues,
): Promise<RowResult> {
  const denied = await ensureEditPermission();
  if (denied) return { ok: false, errors: {}, formError: denied };

  if (isReadOnlyTable(tableKey)) {
    return { ok: false, errors: {}, formError: 'Эта таблица доступна только для просмотра' };
  }

  const check = validate(tableKey, values);
  if (!check) return { ok: false, errors: {}, formError: 'Неизвестная таблица' };
  if (!check.valid) return { ok: false, errors: check.errors };

  const { meta, parsed } = check;
  const cols = pkColumns(meta);

  // ключевые колонки связки не меняем: иначе строка превратится в другую запись
  const editableFields = meta.fields.filter((f) => !cols.includes(f.column));
  if (editableFields.length === 0) {
    return { ok: false, errors: {}, formError: 'В этой таблице нечего изменять' };
  }

  const table = sql.raw(`"${tableName(meta.key)}"`);
  const assignments = editableFields.map(
    (f) => sql`${sql.raw(`"${columnName(f.column)}"`)} = ${parsed[f.column]}`,
  );

  try {
    await db.run(
      sql`UPDATE ${table} SET ${sql.join(assignments, sql`, `)} WHERE ${whereKey(meta, key)}`,
    );
    revalidatePath('/admin');
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    console.error('updateRow failed', error);
    return { ok: false, errors: {}, formError: 'Не удалось сохранить запись' };
  }
}

/** Удаление записи по первичному ключу. */
export async function deleteRow(tableKey: string, key: RowKey): Promise<RowResult> {
  const denied = await ensureEditPermission();
  if (denied) return { ok: false, errors: {}, formError: denied };

  if (isReadOnlyTable(tableKey)) {
    return { ok: false, errors: {}, formError: 'Эта таблица доступна только для просмотра' };
  }
  const meta = getTableMeta(tableKey);
  if (!meta) return { ok: false, errors: {}, formError: 'Неизвестная таблица' };

  try {
    const table = sql.raw(`"${tableName(meta.key)}"`);
    await db.run(sql`DELETE FROM ${table} WHERE ${whereKey(meta, key)}`);
    revalidatePath('/admin');
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    console.error('deleteRow failed', error);
    return {
      ok: false,
      errors: {},
      formError: 'Запись используется в других таблицах — сначала удалите связанные записи',
    };
  }
}
