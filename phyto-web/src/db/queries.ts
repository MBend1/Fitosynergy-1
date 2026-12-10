import 'server-only';
import { eq, asc, desc, sql } from 'drizzle-orm';
import { db } from './index';
import {
  plants,
  substances,
  materialTypes,
  suppliers,
  rawMaterials,
  rawMaterialSubstances,
  substanceEffects,
  regulations,
  doseReferences,
  rules,
  products,
  recipeVersions,
  recipeItems,
  recipeAnalyses,
} from './schema';

/** Источник изображения: загруженное фото из БД или файл из public. */
export function plantImageSrc(plant: {
  imageUrl: string | null;
  imageData: string | null;
  imageMime: string | null;
}): string | null {
  if (plant.imageData && plant.imageMime) {
    return `data:${plant.imageMime};base64,${plant.imageData}`;
  }
  return plant.imageUrl;
}

/** Счётчики для главной страницы — читаются из БД, не захардкожены. */
export async function getStats() {
  const [{ n: plantCount }] = await db.select({ n: sql<number>`count(*)` }).from(plants);
  const [{ n: materialCount }] = await db.select({ n: sql<number>`count(*)` }).from(rawMaterials);
  const [{ n: subCount }] = await db.select({ n: sql<number>`count(*)` }).from(substances);
  const [{ n: ruleCount }] = await db.select({ n: sql<number>`count(*)` }).from(rules);
  const [{ n: supplierCount }] = await db.select({ n: sql<number>`count(*)` }).from(suppliers);
  const [{ n: productCount }] = await db.select({ n: sql<number>`count(*)` }).from(products);

  return [
    { label: 'Кол-во растений', value: plantCount },
    { label: 'Видов сырья', value: materialCount },
    { label: 'Кол-во активных веществ', value: subCount },
    { label: 'Кол-во правил', value: ruleCount },
    { label: 'Поставщиков', value: supplierCount },
    { label: 'Продуктов', value: productCount },
  ];
}

// ---------------------------------------------------------------------------
// Растения — справочный источник
// ---------------------------------------------------------------------------

/** Растения для каталога: только поля, нужные сетке. */
export async function getPlants() {
  const rows = await db.select().from(plants).orderBy(asc(plants.ruName));
  return rows.map((p) => ({ ...p, image: plantImageSrc(p) }));
}

export type PlantDetail = Awaited<ReturnType<typeof getPlantById>>;

/** Карточка растения: справка + список видов сырья, которые из него делают. */
/**
 * Нормы, относящиеся к растению: рекомендуемые дозировки по паре
 * «растение + вещество» и нормы нормативных документов для тех же веществ
 * (норма документа общая для вещества, независимо от растения).
 *
 * Нужны в карточке растения: технолог видит, в какую рамку он должен
 * уложиться, ещё до сборки рецептуры.
 */
export async function getPlantNorms(plantId: number) {
  const rows = await db
    .select({
      substanceId: substances.id,
      substanceName: substances.name,
      minMg: doseReferences.minMg,
      maxMg: doseReferences.maxMg,
      regulationCode: regulations.code,
      source: doseReferences.source,
      confidence: doseReferences.confidence,
    })
    .from(doseReferences)
    .innerJoin(substances, eq(substances.id, doseReferences.substanceId))
    .leftJoin(regulations, eq(regulations.id, doseReferences.regulationId))
    .where(eq(doseReferences.plantId, plantId))
    .orderBy(asc(substances.name));

  return rows;
}

export async function getPlantById(id: number) {
  if (!Number.isFinite(id)) return null;
  const [plant] = await db.select().from(plants).where(eq(plants.id, id));
  if (!plant) return null;

  const materials = await db
    .select({
      id: rawMaterials.id,
      name: rawMaterials.name,
      supplier: rawMaterials.supplier,
      batchNumber: rawMaterials.batchNumber,
      producedAt: rawMaterials.producedAt,
      assayMethod: rawMaterials.assayMethod,
      typeName: materialTypes.name,
      typeKind: materialTypes.kind,
    })
    .from(rawMaterials)
    .innerJoin(materialTypes, eq(rawMaterials.materialTypeId, materialTypes.id))
    .where(eq(rawMaterials.plantId, id))
    .orderBy(desc(rawMaterials.producedAt), asc(rawMaterials.name));

  return { plant: { ...plant, image: plantImageSrc(plant) }, materials };
}

// ---------------------------------------------------------------------------
// Сырьё — то, с чем работает технолог
// ---------------------------------------------------------------------------

export type RawMaterialDetail = Awaited<ReturnType<typeof getRawMaterialById>>;

/** Список партий сырья с растением, видом и составом. */
export async function getRawMaterials() {
  const rows = await db
    .select({
      id: rawMaterials.id,
      name: rawMaterials.name,
      supplierId: rawMaterials.supplierId,
      supplierName: suppliers.name,
      supplier: rawMaterials.supplier,
      batchNumber: rawMaterials.batchNumber,
      producedAt: rawMaterials.producedAt,
      plantId: plants.id,
      plantName: plants.ruName,
      latin: plants.latinName,
      plantImageUrl: plants.imageUrl,
      plantImageData: plants.imageData,
      plantImageMime: plants.imageMime,
      typeName: materialTypes.name,
      typeKind: materialTypes.kind,
      measureUnit: materialTypes.measureUnit,
    })
    .from(rawMaterials)
    .innerJoin(plants, eq(rawMaterials.plantId, plants.id))
    .innerJoin(materialTypes, eq(rawMaterials.materialTypeId, materialTypes.id))
    .leftJoin(suppliers, eq(rawMaterials.supplierId, suppliers.id))
    .orderBy(asc(rawMaterials.name));

  // Состав показывается и в каталоге: концентрация действующего вещества —
  // главное, чем различаются партии одного растения. Прятать её на каталоге
  // значит скрывать ключевую идею системы «растение ≠ сырьё».
  const composition = await db
    .select({
      rawMaterialId: rawMaterialSubstances.rawMaterialId,
      substanceName: substances.name,
      contentPercent: rawMaterialSubstances.contentPercent,
    })
    .from(rawMaterialSubstances)
    .innerJoin(substances, eq(substances.id, rawMaterialSubstances.substanceId))
    .orderBy(desc(rawMaterialSubstances.contentPercent));

  const byMaterial = new Map<number, { substanceName: string; contentPercent: number }[]>();
  for (const c of composition) {
    const list = byMaterial.get(c.rawMaterialId) ?? [];
    list.push({ substanceName: c.substanceName, contentPercent: c.contentPercent });
    byMaterial.set(c.rawMaterialId, list);
  }

  return rows.map((r) => ({
    ...r,
    image: plantImageSrc({
      imageUrl: r.plantImageUrl,
      imageData: r.plantImageData,
      imageMime: r.plantImageMime,
    }),
    substances: byMaterial.get(r.id) ?? [],
  }));
}

// ---------------------------------------------------------------------------
// Поставщики
// ---------------------------------------------------------------------------

/**
 * Каталог поставщиков с числом партий и периодом поставок.
 * Считается по партиям сырья, чтобы сразу видеть активность поставщика.
 */
export async function getSuppliers() {
  const rows = await db.select().from(suppliers).orderBy(asc(suppliers.name));
  const materials = await db
    .select({ supplierId: rawMaterials.supplierId, producedAt: rawMaterials.producedAt })
    .from(rawMaterials);

  return rows.map((s) => {
    const own = materials.filter((m) => m.supplierId === s.id);
    const dates = own
      .map((m) => (m.producedAt ? new Date(m.producedAt).getTime() : null))
      .filter((d): d is number => d !== null)
      .sort((a, b) => a - b);

    return {
      ...s,
      batchCount: own.length,
      firstSupply: dates.length ? new Date(dates[0]) : null,
      lastSupply: dates.length ? new Date(dates[dates.length - 1]) : null,
    };
  });
}

/** Карточка поставщика: реквизиты и все его партии сырья. */
export async function getSupplierById(id: number) {
  if (!Number.isFinite(id)) return null;
  const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, id));
  if (!supplier) return null;

  const materials = await db
    .select({
      id: rawMaterials.id,
      name: rawMaterials.name,
      batchNumber: rawMaterials.batchNumber,
      producedAt: rawMaterials.producedAt,
      assayMethod: rawMaterials.assayMethod,
      plantName: plants.ruName,
      latin: plants.latinName,
      plantImageUrl: plants.imageUrl,
      plantImageData: plants.imageData,
      plantImageMime: plants.imageMime,
      typeName: materialTypes.name,
      typeKind: materialTypes.kind,
    })
    .from(rawMaterials)
    .innerJoin(plants, eq(rawMaterials.plantId, plants.id))
    .innerJoin(materialTypes, eq(rawMaterials.materialTypeId, materialTypes.id))
    .where(eq(rawMaterials.supplierId, id))
    .orderBy(desc(rawMaterials.producedAt), asc(rawMaterials.name));

  return { supplier, materials };
}

/**
 * Карточка сырья: состав, указанный для этой партии, с эффектами веществ.
 * Нормы дозировок здесь НЕ проверяются — проверка выполняется в конструкторе
 * при формировании продукта.
 */
export async function getRawMaterialById(id: number) {
  if (!Number.isFinite(id)) return null;

  const [row] = await db
    .select({ material: rawMaterials, plant: plants, type: materialTypes })
    .from(rawMaterials)
    .innerJoin(plants, eq(rawMaterials.plantId, plants.id))
    .innerJoin(materialTypes, eq(rawMaterials.materialTypeId, materialTypes.id))
    .where(eq(rawMaterials.id, id));

  if (!row) return null;

  // поставщик из справочника (может быть не указан)
  const supplier = row.material.supplierId
    ? (await db.select().from(suppliers).where(eq(suppliers.id, row.material.supplierId)))[0] ?? null
    : null;

  const links = await db
    .select()
    .from(rawMaterialSubstances)
    .where(eq(rawMaterialSubstances.rawMaterialId, id));

  const items = await Promise.all(
    links.map(async (link) => {
      const [sub] = await db
        .select()
        .from(substances)
        .where(eq(substances.id, link.substanceId));
      const effects = await db
        .select()
        .from(substanceEffects)
        .where(eq(substanceEffects.substanceId, link.substanceId));
      return { substance: sub, contentPercent: link.contentPercent, effects };
    }),
  );

  return {
    material: row.material,
    plant: { ...row.plant, image: plantImageSrc(row.plant) },
    type: row.type,
    supplier,
    items,
  };
}

// ---------------------------------------------------------------------------
// Справочники для форм
// ---------------------------------------------------------------------------

export async function getSubstanceOptions() {
  return db
    .select({ id: substances.id, name: substances.name, klass: substances.substanceClass })
    .from(substances)
    .orderBy(asc(substances.name));
}

export async function getPlantOptions() {
  return db
    .select({ id: plants.id, ruName: plants.ruName, latinName: plants.latinName })
    .from(plants)
    .orderBy(asc(plants.ruName));
}

export async function getMaterialTypeOptions() {
  return db
    .select({
      id: materialTypes.id,
      name: materialTypes.name,
      kind: materialTypes.kind,
      measureUnit: materialTypes.measureUnit,
    })
    .from(materialTypes)
    .orderBy(asc(materialTypes.id));
}

export async function getRegulationOptions() {
  return db.select().from(regulations).orderBy(asc(regulations.code));
}

// Нормы нормативных документов читаются напрямую в `constructor-data.ts`:
// это часть расчёта продукта, а не отдельный экран, поэтому отдельная
// функция-обёртка здесь ни к чему.

// ---------------------------------------------------------------------------
// Продукты и версии рецептур
// ---------------------------------------------------------------------------

export const PRODUCT_KIND: Record<string, string> = {
  supplement: 'БАД',
  medicine: 'Лекарственное средство',
};

/** Список продуктов с последней версией и её оценкой. */
export async function getProducts() {
  const rows = await db.select().from(products).orderBy(asc(products.name));
  const out = await Promise.all(
    rows.map(async (p) => {
      const versions = await db
        .select()
        .from(recipeVersions)
        .where(eq(recipeVersions.productId, p.id))
        .orderBy(asc(recipeVersions.version));
      const last = versions[versions.length - 1];
      const [analysis] = last
        ? await db
            .select()
            .from(recipeAnalyses)
            .where(eq(recipeAnalyses.versionId, last.id))
            .limit(1)
        : [null];

      const items = last
        ? await db
            .select({ n: sql<number>`count(*)` })
            .from(recipeItems)
            .where(eq(recipeItems.versionId, last.id))
        : [{ n: 0 }];

      return {
        ...p,
        kindLabel: PRODUCT_KIND[p.kind] ?? p.kind,
        versionCount: versions.length,
        lastVersion: last?.version ?? null,
        score: analysis?.score ?? null,
        itemCount: items[0].n,
      };
    }),
  );
  return out;
}

export type ProductDetail = Awaited<ReturnType<typeof getProductById>>;

/** Карточка продукта со всеми версиями, составом и анализами. */
export async function getProductById(id: number) {
  if (!Number.isFinite(id)) return null;
  const [product] = await db.select().from(products).where(eq(products.id, id));
  if (!product) return null;

  const versions = await db
    .select()
    .from(recipeVersions)
    .where(eq(recipeVersions.productId, id))
    .orderBy(desc(recipeVersions.version));

  const detailed = await Promise.all(
    versions.map(async (v) => {
      const items = await db
        .select({
          id: recipeItems.id,
          massMg: recipeItems.massMg,
          materialId: rawMaterials.id,
          materialName: rawMaterials.name,
          plantName: plants.ruName,
          typeName: materialTypes.name,
        })
        .from(recipeItems)
        .innerJoin(rawMaterials, eq(recipeItems.rawMaterialId, rawMaterials.id))
        .innerJoin(plants, eq(rawMaterials.plantId, plants.id))
        .innerJoin(materialTypes, eq(rawMaterials.materialTypeId, materialTypes.id))
        .where(eq(recipeItems.versionId, v.id));

      const [analysis] = await db
        .select()
        .from(recipeAnalyses)
        .where(eq(recipeAnalyses.versionId, v.id))
        .limit(1);

      return {
        version: v,
        items,
        score: analysis?.score ?? null,
        doses: parseDoses(analysis?.dosesJson),
        findings: parseFindings(analysis?.findingsJson),
        analyzedAt: analysis?.createdAt ?? null,
      };
    }),
  );

  return { product, versions: detailed };
}

/**
 * Разбор снимка анализа.
 *
 * Снимок хранится в JSON, и его формат менялся: раньше записывался объект
 * `{ findings, accumulations, breakdown }`, теперь — массив находок. Без
 * поддержки обоих вариантов карточка продукта падала на старых записях
 * с ошибкой `findings.map is not a function`.
 *
 * Поэтому чтение терпимое: принимаем массив, объект с полем findings и
 * повреждённый JSON (тогда считаем, что находок нет), но никогда не бросаем
 * исключение из-за данных — страница должна открываться.
 */
function parseJson(raw: string | null | undefined): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function parseFindings(raw: string | null | undefined): AnalysisFinding[] {
  const parsed = parseJson(raw);
  if (Array.isArray(parsed)) return parsed as AnalysisFinding[];
  if (parsed && typeof parsed === 'object') {
    const nested = (parsed as { findings?: unknown }).findings;
    if (Array.isArray(nested)) return nested as AnalysisFinding[];
  }
  return [];
}

function parseDoses(raw: string | null | undefined): AnalysisDose[] {
  const parsed = parseJson(raw);
  return Array.isArray(parsed) ? (parsed as AnalysisDose[]) : [];
}

export type AnalysisDose = {
  substanceName: string;
  actualMg: number;
  minMg: number | null;
  maxMg: number | null;
  status: 'within' | 'below' | 'above' | 'no-norm';
};

export type AnalysisFinding = {
  type: 'synergy' | 'antagonism' | 'contraindication';
  aName: string;
  bName: string;
  note: string;
};

/** Все правила взаимодействия с названиями соединений. */
export async function getRules() {
  const rs = await db.select().from(rules);
  const subs = await db.select().from(substances);
  const byId = new Map(subs.map((s) => [s.id, s.name]));
  return rs.map((r) => ({
    id: r.id,
    type: r.type,
    aName: byId.get(r.aSubstanceId) ?? '',
    bName: byId.get(r.bSubstanceId) ?? '',
    note: r.note,
    source: r.source,
    confidence: r.confidence,
  }));
}
