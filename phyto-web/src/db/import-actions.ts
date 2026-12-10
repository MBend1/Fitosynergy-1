'use server';

import { revalidatePath } from 'next/cache';
import { getImportTable } from '@/lib/csv/meta';
import { prepareRows, findDuplicates, MAX_BYTES, type ImportError, type PreparedRow } from '@/lib/csv/prepare';
import { checkWidth, decodeCsv } from '@/lib/csv/parse';
import { applyImport, countImportRows } from './csv-import';
import { getColumnLabels, getImportCatalogs } from './csv-references';
import { getCurrentUser } from '@/lib/auth/session';
import { can, roleLabel } from '@/lib/auth/roles';

/**
 * Импорт CSV из интерфейса (F-10 ТЗ).
 *
 * Порядок и причины именно такого порядка:
 *   1. разбор файла — кодировка, кавычки, ширина строк;
 *   2. валидация каждой ячейки против описания полей;
 *   3. поиск повторов внутри файла — до записи, чтобы не ловить их на SQL;
 *   4. запись одной транзакцией: либо весь файл, либо ничего.
 *
 * Предпросмотр и сохранение обязаны видеть одинаковый результат, поэтому
 * оба проходят шаги 1–3 и отличаются только тем, что предпросмотр
 * останавливается перед записью.
 */

export type ImportSummary = {
  table: string;
  label: string;
  /** строк, прошедших проверку */
  valid: number;
  /** найденные ошибки — все сразу, а не первая */
  errors: ImportError[];
  /** общая ошибка файла: кодировка, ширина строк, пустой файл */
  fileError?: string;
};

export type ImportResult =
  | {
      ok: true;
      summary: ImportSummary;
      before: number;
      after: number;
      updated: number;
      inserted: number;
      mode: 'merge' | 'skip';
    }
  | { ok: false; summary: ImportSummary | null; error: string };

type Diagnose =
  | { ok: true; rows: PreparedRow[]; summary: ImportSummary }
  | { ok: false; summary: ImportSummary };

/** Шаги 1–3: разбор, валидация, поиск повторов внутри файла. */
async function diagnose(table: string, text: string): Promise<Diagnose> {
  const spec = getImportTable(table);
  const empty: ImportSummary = {
    table,
    label: spec?.label ?? table,
    valid: 0,
    errors: [],
  };

  if (!spec) {
    return { ok: false, summary: { ...empty, fileError: 'Импорт для этой таблицы не поддерживается' } };
  }

  if (new TextEncoder().encode(text).byteLength > MAX_BYTES) {
    return { ok: false, summary: { ...empty, fileError: 'Файл больше 8 МБ' } };
  }

  // текст уже декодирован браузером, поэтому кодировку проверяем повторно
  // на исходном тексте — так отсекается «замена» невалидных последовательностей
  const bytes = new TextEncoder().encode(text);
  const parsed = decodeCsv(bytes);
  if (!parsed.ok) {
    return { ok: false, summary: { ...empty, fileError: parsed.error } };
  }

  const widthError = checkWidth(parsed.rows);
  if (widthError) {
    return { ok: false, summary: { ...empty, fileError: widthError } };
  }

  const catalogs = await getImportCatalogs();
  const prepared = prepareRows(parsed.rows, spec, catalogs);

  if (!prepared.ok) {
    return {
      ok: false,
      summary: { ...empty, errors: prepared.errors, fileError: prepared.error },
    };
  }

  const labels = getColumnLabels(table);
  const duplicates = findDuplicates(prepared.rows, spec.keyColumns, labels);
  if (duplicates.length > 0) {
    return {
      ok: false,
      summary: { ...empty, valid: prepared.rows.length, errors: duplicates },
    };
  }

  return {
    ok: true,
    rows: prepared.rows,
    summary: { ...empty, valid: prepared.rows.length },
  };
}

/** Предпросмотр: полный отчёт, ни одной записи в базу. */
export async function previewImport(table: string, text: string): Promise<ImportSummary> {
  const result = await diagnose(table, text);
  return result.summary;
}

/** Импорт: те же проверки, затем одна транзакция. */
export async function runImport(
  table: string,
  text: string,
  mode: 'merge' | 'skip' = 'merge',
): Promise<ImportResult> {
  // право проверяется здесь, а не только на странице: действие вызывается по сети
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, summary: null, error: 'Требуется вход в систему' };
  }
  if (!can(user.role, 'import.run')) {
    return {
      ok: false,
      summary: null,
      error: `Роль «${roleLabel(user.role)}» не может импортировать данные`,
    };
  }

  const result = await diagnose(table, text);
  if (!result.ok) {
    return {
      ok: false,
      summary: result.summary,
      error: result.summary.fileError ?? 'Файл содержит ошибки',
    };
  }

  const rows = result.rows;
  if (rows.length === 0) {
    return { ok: false, summary: result.summary, error: 'В файле нет строк с данными' };
  }

  const before = await countImportRows(table);
  const written = await applyImport(
    table,
    rows.map((r) => ({ row: r.row, values: r.values })),
    mode,
  );

  if (!written.ok) {
    return { ok: false, summary: result.summary, error: written.error };
  }

  const after = await countImportRows(table);

  // данные изменились — обновляем разделы, которые их показывают
  for (const path of [
    '/',
    '/plants',
    '/materials',
    '/suppliers',
    '/constructor',
    '/products',
    '/admin',
    '/admin/import',
  ]) {
    revalidatePath(path);
  }

  return {
    ok: true,
    summary: result.summary,
    before,
    after,
    updated: written.updated,
    inserted: written.inserted,
    mode,
  };
}
