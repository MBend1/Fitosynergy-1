/**
 * Разбор CSV для импорта (F-10 ТЗ).
 *
 * Чистые функции без зависимостей от БД и React — покрыты тестами
 * в `parse.test.ts`. Библиотека не используется: файл должен разбираться
 * строго по RFC 4180, а лишняя зависимость ради ~100 строк не окупается.
 *
 * Что поддерживается:
 *   - разделитель «;» (как в нашем же экспорте) и «,» — определяется автоматически;
 *   - поля в кавычках с удвоенными кавычками внутри (`""` → `"`);
 *   - переводы строк CRLF, LF и CR — внутри кавычек тоже;
 *   - BOM в начале файла (его ставит Excel в UTF-8);
 *   - пустые строки пропускаются, лишние пробелы по краям полей обрезаются.
 *
 * Что НЕ поддерживается осознанно:
 *   - типизированные значения (числа, даты) — это работа валидатора импорта;
 *   - смена кодировки: файл обязан быть UTF-8. Windows-1251 даёт «кракозябры»,
 *     и вместо тихой подмены символов импорт честно сообщает об ошибке.
 */

export type ParseResult =
  | {
      ok: true;
      /** строки таблицы; первая строка файла — заголовок */
      rows: string[][];
      /** разделитель, который определился автоматически */
      delimiter: ';' | ',';
    }
  | { ok: false; error: string };

/** Кодировка файла обязана быть UTF-8: иначе русский текст развалится. */
export function looksLikeUtf8(bytes: Uint8Array): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/** Декодирование без «кракозябр»: BOM снимается, невалидный UTF-8 — ошибка. */
export function decodeCsv(bytes: Uint8Array): ParseResult {
  if (!looksLikeUtf8(bytes)) {
    return {
      ok: false,
      error:
        'Файл не в кодировке UTF-8. Пересохраните его как «CSV UTF-8 (разделитель — запятая)» и повторите импорт.',
    };
  }
  const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
  return parseCsv(text);
}

/**
 * Подсчёт разделителей только вне кавычек.
 *
 * Понимать, что «кавычка закончилась», здесь не нужно: в корректном CSV
 * разделитель внутри кавычек не встречается без кавычки-закрывающей, поэтому
 * достаточно не считать символы внутри кавычек, а удвоение `""` пропускать как
 * обычную кавычку. Точный разбор всё равно выполняет `parseCsv`.
 */
export function detectDelimiter(text: string): ';' | ',' {
  const firstLineEnd = text.search(/\r?\n/);
  const header = firstLineEnd === -1 ? text : text.slice(0, firstLineEnd);

  let inQuotes = false;
  let semicolons = 0;
  let commas = 0;

  for (const ch of header) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch === ';') semicolons += 1;
    else if (!inQuotes && ch === ',') commas += 1;
  }

  // при равенстве выбираем «;»: наша выгрузка и русские Excel используют его
  return semicolons >= commas ? ';' : ',';
}

/**
 * Разбор текста CSV в матрицу строк по RFC 4180.
 *
 * Конец записи (`\n`, `\r\n`, `\r`) за пределами кавычек завершает строку.
 * Строка, состоящая из единственного пустого поля, считается пустой
 * и отбрасывается — так хвостовой перевод строки не порождает запись.
 */
export function parseCsv(text: string, delimiter?: ';' | ','): ParseResult {
  const sep = delimiter ?? detectDelimiter(text);
  const rows: string[][] = [];

  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = '';
  };

  const endRow = () => {
    endField();
    // строка из одного пустого поля — пустая строка файла
    if (!(row.length === 1 && row[0] === '')) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        // удвоенная кавычка внутри поля — экранированная
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.trim() === '') {
        // открывающая кавычка: пробелы перед ней отбрасываем
        field = '';
        inQuotes = true;
      } else {
        // кавычка посреди незакавыченного поля — это обычный символ
        field += ch;
      }
      continue;
    }

    if (ch === sep) {
      endField();
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      endRow();
      continue;
    }

    field += ch;
  }

  if (inQuotes) {
    return { ok: false, error: 'Файл оборван внутри кавычек: проверьте закрывающие кавычки.' };
  }

  // последняя строка без завершающего перевода
  if (field !== '' || row.length > 0) endRow();

  if (rows.length === 0) {
    return { ok: false, error: 'Файл пуст: нет ни заголовка, ни данных.' };
  }

  return { ok: true, rows, delimiter: sep };
}

/**
 * Ожидаемая ширина таблицы и проверка, что её никто не нарушил.
 *
 * Лишняя ширина — почти всегда забытая кавычка или разделитель внутри текста,
 * поэтому это ошибка файла, а не данных одной строки.
 */
export function checkWidth(rows: string[][]): string | null {
  const width = rows[0]?.length ?? 0;
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].length !== width) {
      return `Строка ${i + 1} содержит ${rows[i].length} полей вместо ${width}: возможно, потеряна кавычка.`;
    }
  }
  return null;
}
