import 'server-only';
import { asc } from 'drizzle-orm';
import { db } from './index';
import { getImportTable, type RefTable } from '@/lib/csv/meta';
import type { RefCatalog } from '@/lib/csv/prepare';
import { plants, substances, materialTypes, regulations, rawMaterials, suppliers } from './schema';

/**
 * Справочники для импорта CSV: по каждому справочнику — пары «id + подпись».
 *
 * Подпись повторяет ту, что видит пользователь в выпадающих списках раздела
 * «Данные», поэтому в файле можно писать «Мята перечная», а не id.
 *
 * Отдельный запрос на каждый справочник — сознательно: таблицы маленькие
 * (десятки строк), а объединение всех справочников в один SQL сделало бы
 * код непроверяемым ради экономии миллисекунд.
 */
export async function getImportCatalogs(): Promise<RefCatalog> {
  const [plantRows, subRows, typeRows, regulationRows, materialRows, supplierRows] =
    await Promise.all([
      db.select().from(plants).orderBy(asc(plants.ruName)),
      db.select().from(substances).orderBy(asc(substances.name)),
      db.select().from(materialTypes).orderBy(asc(materialTypes.name)),
      db.select().from(regulations).orderBy(asc(regulations.code)),
      db.select().from(rawMaterials).orderBy(asc(rawMaterials.name)),
      db.select().from(suppliers).orderBy(asc(suppliers.name)),
    ]);

  return {
    plants: plantRows.map((p) => ({ value: p.id, label: `${p.ruName} (${p.latinName})` })),
    substances: subRows.map((s) => ({ value: s.id, label: s.name })),
    material_types: typeRows.map((t) => ({ value: t.id, label: t.name })),
    regulations: regulationRows.map((r) => ({ value: r.id, label: `${r.code} — ${r.title}` })),
    raw_materials: materialRows.map((m) => ({ value: m.id, label: m.name })),
    suppliers: supplierRows.map((s) => ({ value: s.id, label: s.name })),
  };
}

/** Подписи для отчёта об ошибках: колонка → человеческое название. */
export function getColumnLabels(table: string): Record<string, string> {
  const spec = getImportTable(table);
  const labels: Record<string, string> = {};
  if (!spec) return labels;
  for (const field of spec.fields) labels[field.column] = field.label;
  return labels;
}

/** Доступные для импорта справочники — нужны только для типов. */
export type { RefTable };

/** Проверка, что справочник существует в перечне (защита от подмены аргумента). */
export function isRefTable(value: string): value is RefTable {
  return [
    'plants',
    'substances',
    'material_types',
    'regulations',
    'raw_materials',
    'suppliers',
  ].includes(value);
}
