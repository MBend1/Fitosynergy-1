import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from './index';
import {
  plants,
  substances,
  materialTypes,
  rawMaterials,
  rawMaterialSubstances,
  doseReferences,
  regulationLimits,
  rules,
  substanceEffects,
} from './schema';

/**
 * Данные для конструктора рецептур.
 *
 * Конструктор собирает продукт из СЫРЬЯ: рецептура — это конкретные партии
 * заготовок с известной концентрацией. Нормативную проверку выполняет
 * сформированный продукт, поэтому к каждому веществу партии прикладывается
 * норма по растению этой партии.
 *
 * ОТКУДА БЕРЁТСЯ НОРМА (порядок приоритета):
 *   1. `dose_references` — норма для пары «растение + вещество»: конкретная
 *      рекомендация именно для этого растения, заданная экспертом;
 *   2. `regulation_limits` — норма нормативного документа для вещества
 *      (ГОСТ / ТР ТС / фармакопея): общая рамка, если для растения
 *      отдельной нормы нет.
 *
 * Запасной порядок нужен, чтобы таблица нормативов документов не оставалась
 * «второй правдой»: раньше она заполнялась и просматривалась, но в расчёт
 * не попадала, и два источника могли расходиться.
 */
export async function getConstructorData() {
  const materialRows = await db
    .select({
      id: rawMaterials.id,
      name: rawMaterials.name,
      supplier: rawMaterials.supplier,
      plantId: plants.id,
      plantName: plants.ruName,
      typeName: materialTypes.name,
      measureUnit: materialTypes.measureUnit,
    })
    .from(rawMaterials)
    .innerJoin(plants, eq(plants.id, rawMaterials.plantId))
    .innerJoin(materialTypes, eq(materialTypes.id, rawMaterials.materialTypeId))
    .orderBy(asc(rawMaterials.name));

  const subRows = await db.select().from(substances);
  const links = await db.select().from(rawMaterialSubstances);
  const doses = await db.select().from(doseReferences);
  const limits = await db.select().from(regulationLimits);
  const ruleRows = await db.select().from(rules);
  const effectRows = await db.select().from(substanceEffects);

  const subName = new Map(subRows.map((s) => [s.id, s.name]));

  // 1) норма для пары «растение + вещество» — приоритет у точной рекомендации
  const doseByPair = new Map(doses.map((d) => [`${d.plantId}:${d.substanceId}`, d]));

  // 2) норма нормативного документа для вещества — общая рамка.
  // Если документов несколько, берётся самый широкий допустимый диапазон:
  // продукт обязан уложиться в рамки КАЖДОГО документа, а пересечение
  // нескольких норм нельзя выразить одной парой «min–max», поэтому
  // используется самое осторожное (широкое) ограничение как проверяемое.
  const limitBySubstance = new Map<number, { minMg: number | null; maxMg: number | null }>();
  for (const l of limits) {
    const prev = limitBySubstance.get(l.substanceId);
    if (!prev) {
      limitBySubstance.set(l.substanceId, { minMg: l.minMg, maxMg: l.maxMg });
    } else {
      const minMg = Math.min(prev.minMg ?? l.minMg, l.minMg);
      const maxMg = Math.max(prev.maxMg ?? l.maxMg, l.maxMg);
      limitBySubstance.set(l.substanceId, { minMg, maxMg });
    }
  }

  const materials = materialRows.map((m) => ({
    id: m.id,
    name: m.name,
    supplier: m.supplier,
    plantName: m.plantName,
    typeName: m.typeName,
    measureUnit: m.measureUnit,
    substances: links
      .filter((l) => l.rawMaterialId === m.id)
      .map((l) => {
        const dose = doseByPair.get(`${m.plantId}:${l.substanceId}`);
        const frame = limitBySubstance.get(l.substanceId);
        // откуда взята норма — нужно для расшифровки в интерфейсе
        const normSource: 'plant' | 'regulation' | 'none' = dose
          ? 'plant'
          : frame
            ? 'regulation'
            : 'none';
        return {
          substanceId: l.substanceId,
          substanceName: subName.get(l.substanceId) ?? '',
          contentPercent: l.contentPercent,
          minMg: dose?.minMg ?? frame?.minMg ?? null,
          maxMg: dose?.maxMg ?? frame?.maxMg ?? null,
          normSource,
        };
      }),
  }));

  const rulesList = ruleRows.map((r) => ({
    type: r.type,
    aSubstanceId: r.aSubstanceId,
    bSubstanceId: r.bSubstanceId,
    note: r.note,
    source: r.source,
  }));

  // эффекты нужны для обнаружения накопления однотипного действия (4.2.5)
  const effectsList = effectRows.map((e) => ({
    substanceId: e.substanceId,
    name: e.name,
    rank: e.rank,
  }));

  return { materials, rules: rulesList, effects: effectsList };
}
