'use server';

import { revalidatePath } from 'next/cache';
import { sql, eq, asc } from 'drizzle-orm';
import { db } from './index';
import {
  plants,
  substances,
  suppliers,
  rawMaterials,
  rawMaterialSubstances,
  products,
  recipeVersions,
  recipeItems,
  recipeAnalyses,
} from './schema';
import {
  plantSchema,
  rawMaterialSchema,
  productSchema,
  supplierSchema,
  type PlantInput,
  type RawMaterialInput,
  type ProductInput,
  type SupplierInput,
} from '@/lib/validation/plant';
import { getConstructorData } from './constructor-data';
import {
  calculateDoses,
  checkCompatibility,
  calculateScore,
  findEffectAccumulation,
} from '@/lib/domain/dose';


export type ActionResult =
  | { ok: true; id: number }
  | { ok: false; errors: Record<string, string[]> };

/**
 * Добавление растения — справочная карточка.
 * Вещества и дозировки здесь не вводятся: состав относится к сырью.
 */
export async function createPlant(input: PlantInput): Promise<ActionResult> {
  const parsed = plantSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const data = parsed.data;
  try {
    const [plant] = await db
      .insert(plants)
      .values({
        ruName: data.ruName.trim(),
        latinName: data.latinName.trim(),
        family: data.family?.trim() || null,
        description: data.description?.trim() || null,
        imageData: data.image?.base64 ?? null,
        imageMime: data.image?.mime ?? null,
        origin: 'user',
        createdAt: new Date(),
      })
      .returning({ id: plants.id });

    revalidatePath('/plants');
    revalidatePath('/');
    return { ok: true, id: plant.id };
  } catch (error) {
    console.error('createPlant failed', error);
    return { ok: false, errors: { _form: ['Не удалось сохранить растение'] } };
  }
}

/**
 * Добавление партии сырья.
 *
 * Концентрацию веществ пользователь указывает сам — она зависит от вида сырья
 * и конкретной партии. Соответствие дозировок нормативам (ГОСТ / ТР ТС /
 * фармакопея) здесь НЕ проверяется: это делается при формировании продукта.
 */
export async function createRawMaterial(input: RawMaterialInput): Promise<ActionResult> {
  const parsed = rawMaterialSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const data = parsed.data;
  try {
    const [material] = await db
      .insert(rawMaterials)
      .values({
        plantId: data.plantId,
        materialTypeId: data.materialTypeId,
        name: data.name.trim(),
        supplierId: data.supplierId ?? null,
        supplier: data.supplier?.trim() || null,
        batchNumber: data.batchNumber?.trim() || null,
        assayMethod: data.assayMethod?.trim() || null,
        producedAt: data.producedAt ? new Date(`${data.producedAt}T00:00:00`) : null,
        description: data.description?.trim() || null,
        origin: 'user',
        createdAt: new Date(),
      })
      .returning({ id: rawMaterials.id });

    for (const item of data.substances) {
      const substanceId = await resolveSubstance(item);
      await db
        .insert(rawMaterialSubstances)
        .values({
          rawMaterialId: material.id,
          substanceId,
          contentPercent: item.contentPercent,
        })
        .onConflictDoUpdate({
          target: [rawMaterialSubstances.rawMaterialId, rawMaterialSubstances.substanceId],
          set: { contentPercent: item.contentPercent },
        });
    }

    revalidatePath('/materials');
    revalidatePath('/plants');
    revalidatePath('/');
    return { ok: true, id: material.id };
  } catch (error) {
    console.error('createRawMaterial failed', error);
    return { ok: false, errors: { _form: ['Не удалось сохранить партию сырья'] } };
  }
}

/**
 * Загрузка версии продукта в конструктор для доработки.
 * Возвращает состав и заголовок продукта; сохранение создаст НОВУЮ версию,
 * прежняя остаётся неизменяемой (история рецептур сохраняется).
 */
export async function loadVersionForEditing(
  productId: number,
  versionNumber?: number,
): Promise<{
  ok: true;
  productId: number;
  name: string;
  kind: 'supplement' | 'medicine';
  dosageForm: string;
  items: { materialId: number; massMg: number }[];
  version: number;
} | { ok: false; error: string }> {
  try {
    const [product] = await db.select().from(products).where(eq(products.id, productId));
    if (!product) return { ok: false, error: 'Продукт не найден' };

    const versions = await db
      .select()
      .from(recipeVersions)
      .where(eq(recipeVersions.productId, productId))
      .orderBy(asc(recipeVersions.version));

    const target = versionNumber
      ? versions.find((v) => v.version === versionNumber)
      : versions[versions.length - 1];
    if (!target) return { ok: false, error: 'У продукта нет версий рецептуры' };

    const items = await db
      .select({ materialId: recipeItems.rawMaterialId, massMg: recipeItems.massMg })
      .from(recipeItems)
      .where(eq(recipeItems.versionId, target.id));

    return {
      ok: true,
      productId,
      name: product.name,
      kind: product.kind,
      dosageForm: product.dosageForm ?? '',
      items,
      version: target.version,
    };
  } catch (error) {
    console.error('loadVersionForEditing failed', error);
    return { ok: false, error: 'Не удалось загрузить версию' };
  }
}

/**
 * Сохранение продукта: создаёт продукт (или новую версию существующего)
 * вместе с рецептурой и снимком анализа.
 *
 * Расчёт выполняется на сервере заново — клиентские значения не принимаются
 * на веру, чтобы сохранённый снимок всегда соответствовал данным в базе.
 */
export async function saveProduct(
  input: ProductInput,
  existingProductId?: number,
): Promise<ActionResult> {  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }
  const data = parsed.data;

  try {
    // продукт: новый либо существующий
    let productId = existingProductId ?? 0;
    if (existingProductId) {
      await db
        .update(products)
        .set({
          name: data.name.trim(),
          kind: data.kind,
          dosageForm: data.dosageForm?.trim() || null,
          description: data.description?.trim() || null,
        })
        .where(eq(products.id, existingProductId));
    } else {
      const [created] = await db
        .insert(products)
        .values({
          name: data.name.trim(),
          kind: data.kind,
          dosageForm: data.dosageForm?.trim() || null,
          description: data.description?.trim() || null,
          createdAt: new Date(),
        })
        .returning({ id: products.id });
      productId = created.id;
    }

    // следующая версия
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(max(${recipeVersions.version}), 0) + 1` })
      .from(recipeVersions)
      .where(eq(recipeVersions.productId, productId));

    const [version] = await db
      .insert(recipeVersions)
      .values({
        productId,
        version: Number(next),
        status: 'fixed',
        note: data.note?.trim() || null,
        createdAt: new Date(),
      })
      .returning({ id: recipeVersions.id });

    for (const item of data.items) {
      await db.insert(recipeItems).values({
        versionId: version.id,
        rawMaterialId: item.materialId,
        massMg: item.massMg,
      });
    }

    // Серверный расчёт: состав сырья берём из базы, а не с клиента
    const { materials, rules, effects } = await getConstructorData();
    const rows = materials.flatMap((m) =>
      m.substances.map((s) => ({
        materialId: m.id,
        substanceId: s.substanceId,
        substanceName: s.substanceName,
        contentPercent: s.contentPercent,
        minMg: s.minMg,
        maxMg: s.maxMg,
      })),
    );
    const doses = calculateDoses(data.items, rows);
    const findings = checkCompatibility(doses, rules);
    // Накопление эффектов считается и при сохранении: иначе балл продукта
    // в каталоге расходился бы с баллом, который технолог видел в конструкторе
    // (там штраф за накопление уже учтён).
    const accumulations = findEffectAccumulation(doses, effects);
    const score = calculateScore(doses, findings, accumulations);

    await db.insert(recipeAnalyses).values({
      versionId: version.id,
      score: score.score,
      dosesJson: JSON.stringify(doses),
      // Формат снимка совпадает с тем, что формирует наполнение базы:
      // объект с находками, накоплениями и расшифровкой оценки. Так один
      // и тот же разбор подходит и к демонстрационным, и к новым версиям.
      findingsJson: JSON.stringify({
        findings: findings.map((f) => ({
          type: f.type,
          aName: f.aName,
          bName: f.bName,
          note: f.note,
        })),
        accumulations,
        breakdown: score.breakdown,
      }),
      createdAt: new Date(),
    });

    revalidatePath('/products');
    revalidatePath(`/products/${productId}`);
    revalidatePath('/');
    return { ok: true, id: productId };
  } catch (error) {
    console.error('saveProduct failed', error);
    return { ok: false, errors: { _form: ['Не удалось сохранить продукт'] } };
  }
}

/** Добавление поставщика сырья. */
export async function createSupplier(input: SupplierInput): Promise<ActionResult> {
  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }

  try {
    const [created] = await db
      .insert(suppliers)
      .values({
        name: parsed.data.name,
        inn: parsed.data.inn?.trim() || null,
        contactPerson: parsed.data.contactPerson?.trim() || null,
        contact: parsed.data.contact?.trim() || null,
        address: parsed.data.address?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        origin: 'user',
        createdAt: new Date(),
      })
      .returning({ id: suppliers.id });

    revalidatePath('/suppliers');
    revalidatePath('/materials/new');
    revalidatePath('/admin');
    return { ok: true, id: created.id };
  } catch (error) {
    console.error('createSupplier failed', error);
    return { ok: false, errors: { _form: ['Не удалось сохранить поставщика'] } };
  }
}

/** Возвращает id вещества: существующего по имени либо только что созданного. */
async function resolveSubstance(item: {
  substanceId?: number | null;
  newSubstanceName?: string | null;
}): Promise<number> {
  if (item.substanceId) return item.substanceId;

  const name = (item.newSubstanceName ?? '').trim();
  const [found] = await db
    .select({ id: substances.id })
    .from(substances)
    .where(eq(substances.name, name))
    .limit(1);
  if (found) return found.id;

  const [created] = await db
    .insert(substances)
    .values({ name, origin: 'user' })
    .returning({ id: substances.id });
  return created.id;
}
