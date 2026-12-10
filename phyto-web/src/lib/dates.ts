/** Работа с датами из БД: Drizzle возвращает Date, но после сериализации
 *  серверного компонента приходит число (мс) — поддерживаем оба варианта. */

type DateLike = Date | number | string | null | undefined;

export function toTimestamp(value: DateLike): number | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
  if (typeof value === 'number') return value;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatDate(value: DateLike): string | null {
  const ts = toTimestamp(value);
  return ts === null ? null : new Date(ts).toLocaleDateString('ru-RU');
}
