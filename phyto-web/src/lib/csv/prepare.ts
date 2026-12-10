/**
 * Подготовка CSV к импорту (F-10 ТЗ).
 *
 * Чистые функции: на вход матрица строк и справочники, на выходе значения
 * каждого поля или объяснимые ошибки. Ничего не пишет в БД, поэтому модуль
 * покрыт тестами и одинаково работает при предпросмотре и при сохранении.
 *
 * Почему справочники передаются снаружи, а не читаются из базы:
 * предпросмотр и сохранение обязаны дать одинаковый результат, поэтому оба
 * вызова получают один и тот же снимок справочников, а не «свежий» из БД.
 *
 * Требования ТЗ к качеству здесь и закрываются:
 *   - валидация: каждая ячейка проверяется против описания поля (`FieldMeta`);
 *   - отчёт об ошибках: у ошибки есть строка файла, колонка, значение и текст;
 *   - атомарность: она достигается на уровне записи — импорт либо весь,
 *     либо ничего. Модуль только решает, что именно записывать.
 */

import type { FieldMeta, ImportTable } from './meta';

/** Значение, готовое к подстановке в SQL-запрос как параметр. */
export type SqlValue = string | number | null;

/** Ключ записи: id для обычных таблиц, набор колонок для связок. */
export type RowKey = Record<string, number>;

/**
 * Справочники на момент проверки.
 *
 * Для ссылок нужны две стороны: подпись, которую пишут в файле
 * («Мята перечная»), и id, в который она превращается. Числовой id
 * в файле тоже допустим — иначе нельзя импортировать свою же выгрузку.
 */
export type RefCatalog = Record<string, { value: number; label: string }[]>;

export type ImportError = {
  /** номер строки в файле как его видит пользователь (1 — заголовок) */
  row: number;
  /** имя колонки из файла */
  column: string;
  /** что было в ячейке (обрезанное значение) */
  value: string;
  message: string;
};

export type PreparedRow = {
  /** номер строки в файле для отчёта */
  row: number;
  values: Record<string, SqlValue>;
};

export type PrepareResult =
  | { ok: true; rows: PreparedRow[] }
  | {
      ok: false;
      error?: string;
      errors: ImportError[];
      /** сколько строк удалось разобрать до первой ошибки — для отчёта */
      total: number;
    };

/** Чистая длина файла, написанного вручную, — защита от случайной загрузки гигабайта. */
export const MAX_ROWS = 5000;
export const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Синонимы заголовков: русские подписи, английские имена колонок и
 * упрощённые варианты. Сравнение — после приведения к нижнему регистру
 * и отбрасывания кавычек, пробелов и знаков препинания.
 */
const HEADER_SYNONYMS: Record<string, string[]> = {
  name: ['наименование', 'название', 'name', 'наименованиеорганизации'],
  inn: ['инн', 'inn', 'огрн'],
  contactPerson: ['контактноелицо', 'контактлицо', 'contactperson'],
  contact: ['телефон', 'email', 'почта', 'контакт', 'телефонилиemail', 'contact'],
  address: ['адрес', 'address', 'регион'],
  notes: ['примечание', 'заметки', 'notes', 'комментарий'],
};

/** Нормализация заголовка: «ИНН организации» → «иннорганизации». */
export function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[«»"'`]/g, '')
    .replace(/[^a-zа-яё0-9]/g, '');
}

/**
 * Сопоставление заголовка файла с полем таблицы.
 * Ищется сначала точная колонка (camelCase), затем синоним, затем подпись поля.
 */
export function matchHeader(header: string, meta: ImportTable): string | null {
  const norm = normalizeHeader(header);
  if (norm === '') return null;

  for (const field of meta.fields) {
    if (normalizeHeader(field.column) === norm) return field.column;
  }

  for (const field of meta.fields) {
    const aliases = HEADER_SYNONYMS[field.column] ?? [];
    if (aliases.includes(norm)) return field.column;
  }

  for (const field of meta.fields) {
    if (normalizeHeader(field.label) === norm) return field.column;
  }

  return null;
}

/**
 * Число из ячейки. Понимает запятую как десятичный разделитель,
 * пробелы (в том числе неразрывные) как разделители тысяч и знак «%».
 */
export function parseNumber(raw: string): number | null {
  const cleaned = raw
    .replace(/\u00A0/g, ' ')
    .replace(/[\s%]/g, '')
    .replace(',', '.');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/** Удвоенная точность до сотых: доли процента в паспортах партий точнее не нужны. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Варианты текста для выбора из списка: «да», «yes», «1» → true. */
const BOOL_TRUE = new Set(['1', 'да', 'yes', 'y', 'true', 'истина']);
const BOOL_FALSE = new Set(['0', 'нет', 'no', 'n', 'false', 'ложь']);

/**
 * Проверка и приведение значения одного поля.
 * Возвращает либо готовое значение, либо текст ошибки для отчёта.
 */
export function coerceField(
  field: FieldMeta,
  raw: string,
  refOptions: { value: number; label: string }[] | undefined,
): { ok: true; value: SqlValue } | { ok: false; message: string } {
  const trimmed = raw.trim();

  if (trimmed === '') {
    if (field.required) return { ok: false, message: `Поле «${field.label}» обязательно` };
    return { ok: true, value: null };
  }

  if (field.type === 'number') {
    const num = parseNumber(trimmed);
    if (num === null) {
      return { ok: false, message: 'Ожидается число, например 2,5 или 0.8' };
    }
    if (field.min !== undefined && num < field.min) {
      return { ok: false, message: `Значение меньше минимума ${field.min}` };
    }
    if (field.max !== undefined && num > field.max) {
      return { ok: false, message: `Значение больше максимума ${field.max}` };
    }
    return { ok: true, value: round2(num) };
  }

  if (field.type === 'select') {
    const options = field.options ?? [];
    const byValue = options.find((o) => o.value.toLowerCase() === trimmed.toLowerCase());
    if (byValue) return { ok: true, value: byValue.value };
    const byLabel = options.find((o) => o.label.toLowerCase() === trimmed.toLowerCase());
    if (byLabel) return { ok: true, value: byLabel.value };
    const allowed = options.map((o) => o.label).join(', ');
    return { ok: false, message: `Допустимые значения: ${allowed}` };
  }

  if (field.type === 'ref') {
    const options = refOptions ?? [];

    // числовой id — способ импортировать собственную выгрузку
    if (/^\d+$/.test(trimmed)) {
      const id = Number(trimmed);
      if (options.some((o) => o.value === id)) return { ok: true, value: id };
      return { ok: false, message: `Запись с id=${id} не найдена в справочнике` };
    }

    const norm = normalizeHeader(trimmed);
    const exact = options.filter((o) => normalizeHeader(o.label) === norm);
    if (exact.length === 1) return { ok: true, value: exact[0].value };

    // подпись вида «Мята перечная (Mentha piperita)» — сравниваем основную часть
    const baseOnly = options.filter(
      (o) => normalizeHeader(o.label.split('(')[0] ?? '') === norm,
    );
    if (baseOnly.length === 1) return { ok: true, value: baseOnly[0].value };

    if (exact.length > 1 || baseOnly.length > 1) {
      return {
        ok: false,
        message: `Значение «${trimmed}» подходит к нескольким записям — уточните написание`,
      };
    }
    return {
      ok: false,
      message: `В справочнике нет значения «${trimmed}». Сначала добавьте его в разделе «Данные»`,
    };
  }

  // text / textarea
  if (BOOL_TRUE.has(trimmed.toLowerCase()) && field.column.toLowerCase().startsWith('is')) {
    return { ok: true, value: 1 };
  }
  if (BOOL_FALSE.has(trimmed.toLowerCase()) && field.column.toLowerCase().startsWith('is')) {
    return { ok: true, value: 0 };
  }
  return { ok: true, value: trimmed };
}

/**
 * Разбор таблицы CSV против описания таблицы БД.
 *
 * Ошибки собираются все сразу, а не первая: эксперт должен увидеть весь
 * список за один проход, а не править файл построчно.
 */
export function prepareRows(
  table: string[][] | null,
  meta: ImportTable | null,
  refOptions: RefCatalog,
): PrepareResult {
  if (!meta) {
    return { ok: false, errors: [], total: 0, error: 'Импорт для этой таблицы не поддерживается' };
  }
  if (!table || table.length === 0) {
    return { ok: false, errors: [], total: 0, error: 'Файл пуст' };
  }

  const errors: ImportError[] = [];
  const header = table[0];

  // --- заголовок ---
  const mapping: (string | null)[] = header.map((h) => matchHeader(h, meta));
  const fields = new Map<string, number>();
  mapping.forEach((column, index) => {
    if (!column) return;
    if (fields.has(column)) {
      errors.push({
        row: 1,
        column: header[index],
        value: header[index],
        message: 'Колонка повторяется',
      });
    } else {
      fields.set(column, index);
    }
  });

  const unknown = header.filter((h) => matchHeader(h, meta) === null && h.trim() !== '');
  if (unknown.length > 0) {
    errors.push({
      row: 1,
      column: unknown.join(', '),
      value: '',
      message: `Неизвестные колонки. Ожидаются: ${meta.fields.map((f) => f.label).join(', ')}`,
    });
  }

  const missing = meta.fields.filter((f) => f.required && !fields.has(f.column));
  if (missing.length > 0) {
    errors.push({
      row: 1,
      column: missing.map((f) => f.label).join(', '),
      value: '',
      message: 'В файле нет обязательной колонки',
    });
  }

  // проверять строки без корректного заголовка бессмысленно
  if (errors.length > 0) {
    return { ok: false, errors, total: Math.max(table.length - 1, 0) };
  }

  if (table.length - 1 > MAX_ROWS) {
    return {
      ok: false,
      errors: [],
      total: table.length - 1,
      error: `В файле ${table.length - 1} строк — больше допустимых ${MAX_ROWS}. Разделите файл на части.`,
    };
  }

  // --- строки ---
  const rows: PreparedRow[] = [];
  for (let r = 1; r < table.length; r += 1) {
    const line = table[r];
    const values: Record<string, SqlValue> = {};
    let rowHasError = false;

    for (const field of meta.fields) {
      const index = fields.get(field.column);
      const raw = index === undefined ? '' : (line[index] ?? '');
      const result = coerceField(field, raw, field.ref ? refOptions[field.ref] : undefined);
      if (result.ok) {
        values[field.column] = result.value;
      } else {
        rowHasError = true;
        errors.push({
          row: r + 1,
          column: header[index ?? 0] ?? field.label,
          value: raw.trim(),
          message: result.message,
        });
      }
    }

    if (!rowHasError) rows.push({ row: r + 1, values });
  }

  if (rows.length === 0 && errors.length === 0) {
    return { ok: false, errors: [], total: 0, error: 'В файле есть только заголовок' };
  }

  if (errors.length > 0) {
    return { ok: false, errors, total: table.length - 1 };
  }

  return { ok: true, rows };
}

/**
 * Поиск повторов внутри файла по естественному ключу таблицы.
 *
 * База всё равно не примет дубль (UNIQUE или составной ключ связки), но
 * ошибка SQLite пользователю ничего не объяснит. Здесь дубль называется
 * прямо: «строка 7 повторяет строку 3».
 */
export function findDuplicates(
  rows: PreparedRow[],
  keyColumns: string[],
  labelOf: Record<string, string>,
): ImportError[] {
  const seen = new Map<string, number>();
  const errors: ImportError[] = [];

  for (const row of rows) {
    const parts = keyColumns.map((c) => row.values[c] ?? '');
    if (parts.every((p) => p === null || p === '')) continue;
    const key = parts.map((p) => String(p).toLowerCase()).join('\u0000');
    const first = seen.get(key);
    const readable = keyColumns
      .map((c) => `${labelOf[c] ?? c}: «${row.values[c] ?? ''}»`)
      .join(', ');

    if (first === undefined) {
      seen.set(key, row.row);
    } else {
      errors.push({
        row: row.row,
        column: keyColumns.map((c) => labelOf[c] ?? c).join(', '),
        value: keyColumns.map((c) => String(row.values[c] ?? '')).join(' / '),
        message: `Повтор внутри файла: та же комбинация уже есть в строке ${first} (${readable})`,
      });
    }
  }

  return errors;
}
