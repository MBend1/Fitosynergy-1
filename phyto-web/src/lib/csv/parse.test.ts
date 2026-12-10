import { describe, it, expect } from 'vitest';
import { detectDelimiter, decodeCsv, parseCsv, checkWidth } from './parse';

/**
 * Контрольные примеры для разбора CSV (F-10).
 *
 * Проверяются именно те места, где самописный парсер обычно ломается:
 * кавычки внутри поля, переводы строк внутри кавычек, BOM и разделитель.
 */

describe('detectDelimiter', () => {
  it('выбирает точку с запятой для русской выгрузки', () => {
    expect(detectDelimiter('Наименование;ИНН;Адрес\nООО «Ромашка»;123;Москва')).toBe(';');
  });

  it('выбирает запятую для англоязычного файла', () => {
    expect(detectDelimiter('name,inn,address\nA,1,B')).toBe(',');
  });

  it('не считает разделитель внутри кавычек', () => {
    expect(detectDelimiter('"Наименование; полное";ИНН\nА;1')).toBe(';');
  });

  it('при равенстве предпочитает точку с запятой', () => {
    expect(detectDelimiter('a;b,c')).toBe(';');
  });
});

describe('parseCsv — базовый разбор', () => {
  it('разбирает простой файл с точкой с запятой', () => {
    const r = parseCsv('a;b;c\n1;2;3');
    expect(r).toEqual({ ok: true, rows: [['a', 'b', 'c'], ['1', '2', '3']], delimiter: ';' });
  });

  it('разбирает файл с запятой', () => {
    const r = parseCsv('a,b\n1,2');
    expect(r.ok && r.rows).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('понимает CRLF и последний перевод строки', () => {
    const r = parseCsv('a;b\r\n1;2\r\n');
    expect(r.ok && r.rows).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('понимает одиночный CR (старый Mac)', () => {
    const r = parseCsv('a;b\r1;2');
    expect(r.ok && r.rows).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('пропускает пустые строки, но сохраняет пустое поле', () => {
    const r = parseCsv('a;b\n\n1;\n\n');
    expect(r.ok && r.rows).toEqual([['a', 'b'], ['1', '']]);
  });

  it('сохраняет пустое поле между разделителями', () => {
    const r = parseCsv('a;b;c\n1;;3');
    expect(r.ok && r.rows[1]).toEqual(['1', '', '3']);
  });
});

describe('parseCsv — кавычки', () => {
  it('раскрывает поле в кавычках с разделителем внутри', () => {
    const r = parseCsv('"ООО «Ромашка»; Москва";123');
    expect(r.ok && r.rows[0]).toEqual(['ООО «Ромашка»; Москва', '123']);
  });

  it('раскрывает удвоенные кавычки', () => {
    const r = parseCsv('"ООО ""Ромашка""";123');
    expect(r.ok && r.rows[0]).toEqual(['ООО "Ромашка"', '123']);
  });

  it('сохраняет перевод строки внутри кавычек как часть поля', () => {
    const r = parseCsv('name;note\n"Мята";"строка 1\nстрока 2"\n"Мелисса";"x"');
    expect(r.ok && r.rows).toEqual([
      ['name', 'note'],
      ['Мята', 'строка 1\nстрока 2'],
      ['Мелисса', 'x'],
    ]);
  });

  it('сохраняет перевод строки CRLF внутри кавычек', () => {
    const r = parseCsv('name;note\r\n"Мята";"a\r\nb"\r\n');
    expect(r.ok && r.rows[1]).toEqual(['Мята', 'a\r\nb']);
  });

  it('сохраняет точку с запятой из поля, не открывая лишних колонок', () => {
    const r = parseCsv('Наименование;ИНН\n"Иванов; Пётр";7701');
    expect(r.ok && checkWidth(r.rows)).toBeNull();
  });

  it('отбрасывает пробелы перед открывающей кавычкой', () => {
    const r = parseCsv('a;b\n  "x;y";2');
    expect(r.ok && r.rows[1]).toEqual(['x;y', '2']);
  });

  it('считает кавычку посреди поля обычным символом', () => {
    const r = parseCsv('a;b\n5" экран;2');
    expect(r.ok && r.rows[1]).toEqual(['5" экран', '2']);
  });

  it('сообщает об оборванном файле', () => {
    const r = parseCsv('a;b\n"не закрыто;2');
    expect(r.ok).toBe(false);
  });
});

describe('parseCsv — ошибки и краевые случаи', () => {
  it('на пустом файле сообщает об ошибке', () => {
    const r = parseCsv('');
    expect(r.ok).toBe(false);
  });

  it('снимает BOM в decodeCsv', () => {
    const bytes = new TextEncoder().encode('\uFEFFНаименование;ИНН\nМята;1');
    const r = decodeCsv(bytes);
    expect(r.ok && r.rows[0][0]).toBe('Наименование');
  });

  it('отклоняет файл не в UTF-8', () => {
    // «Мята» в Windows-1251
    const bytes = new Uint8Array([0xCC, 0x8F, 0xF2, 0xE0]);
    const r = decodeCsv(bytes);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.error).toContain('UTF-8');
  });

  it('checkWidth находит строку с лишней колонкой', () => {
    expect(checkWidth([['a', 'b'], ['1', '2'], ['3']])).toContain('Строка 3');
  });

  it('checkWidth пропускает ровную таблицу', () => {
    expect(checkWidth([['a', 'b'], ['1', '2']])).toBeNull();
  });
});
