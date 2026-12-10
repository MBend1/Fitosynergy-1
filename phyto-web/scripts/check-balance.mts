/**
 * Фиктивная проверка НЕ нужна — здесь проверяется настоящая логика
 * автосбалансирования на реальных данных из базы (раздел 4.2.6 ТЗ).
 *
 * Требования ТЗ:
 *   - «Все итоговые дозы приходят в диапазон нормы ЛИБО явное сообщение
 *     о невозможности»;
 *   - «изменения обратимы».
 *
 * Запуск: npx tsx scripts/check-balance.mts
 */
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';
import { calculateDoses, balanceRecipe, type MaterialSubstanceRow } from '../src/lib/domain/dose';

const client = createClient({ url: `file:${resolve(process.cwd(), 'data', 'app.db')}` });

async function rows(sql: string) {
  return (await client.execute(sql)).rows;
}

const compounds = await rows(`
  SELECT rms.raw_material_id, rms.substance_id, s.name, rms.content_percent
  FROM raw_material_substances rms JOIN substances s ON s.id = rms.substance_id
`);
const norms = await rows('SELECT plant_id, substance_id, min_mg, max_mg FROM dose_references');
const materials = await rows('SELECT id, plant_id, name FROM raw_materials');

const plantOf = new Map(materials.map((m) => [Number(m.id), Number(m.plant_id)]));
const normOf = new Map(norms.map((n) => [`${n.plant_id}:${n.substance_id}`, n]));

function calcRows(materialIds: number[]): MaterialSubstanceRow[] {
  return compounds
    .filter((c) => materialIds.includes(Number(c.raw_material_id)))
    .map((c) => {
      const plantId = plantOf.get(Number(c.raw_material_id));
      const norm = normOf.get(`${plantId}:${c.substance_id}`);
      return {
        materialId: Number(c.raw_material_id),
        substanceId: Number(c.substance_id),
        substanceName: String(c.name),
        contentPercent: Number(c.content_percent),
        minMg: norm ? Number(norm.min_mg) : null,
        maxMg: norm ? Number(norm.max_mg) : null,
      };
    });
}

/** Проверяется НАСТОЯЩАЯ функция из расчётного ядра, а не её копия. */
const balance = (items: { materialId: number; massMg: number }[], materialIds: number[]) =>
  balanceRecipe(items, calcRows(materialIds));

let fails = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) console.log(`  OK   ${name}`);
  else {
    fails += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// все партии, у которых есть норма хоть по одному веществу
const usable = materials
  .filter((m) => {
    const plantId = Number(m.plant_id);
    return compounds.some(
      (c) => Number(c.raw_material_id) === Number(m.id) && normOf.has(`${plantId}:${c.substance_id}`),
    );
  })
  .map((m) => Number(m.id));

console.log('=== §4.2.6 Автосбалансирование ===\n');
console.log(`Партий с нормами: ${usable.length} из ${materials.length}\n`);

// --- по одной партии ---
for (const id of usable) {
  const items = [{ materialId: id, massMg: 1000 }];
  const result = balance(items, [id]);
  const dosesAfter = calculateDoses(result.ingredients, calcRows([id]));

  const name = materials.find((m) => Number(m.id) === id)?.name;
  const statuses = dosesAfter.map((d) => `${d.substanceName}=${d.status}`).join(', ');
  const allWithinOrNoNorm = dosesAfter.every((d) => d.status === 'within' || d.status === 'no-norm');
  // ТЗ: либо все дозы в норме, либо ЯВНОЕ сообщение о невозможности
  const explicit = allWithinOrNoNorm || Boolean(result.warning);
  check(
    `одиночная партия «${name}» → ${statuses}${result.warning ? ' + предупреждение' : ''}`,
    explicit,
    allWithinOrNoNorm ? '' : 'нет предупреждения',
  );
}

// --- вся рецептура: все партии вместе ---
const allItems = usable.map((id) => ({ materialId: id, massMg: 1000 }));
const resultAll = balance(allItems, usable);
const dosesAfterAll = calculateDoses(resultAll.ingredients, calcRows(usable));

const outOfNorm = dosesAfterAll.filter((d) => d.status !== 'within' && d.status !== 'no-norm');
console.log(`\nРецептура из всех ${usable.length} партий после балансировки:`);
for (const d of dosesAfterAll) {
  console.log(`  ${d.substanceName}: ${d.actualMg.toFixed(2)} мг (${d.status})`);
}
check(
  `все дозы в норме ЛИБО явное предупреждение (вне нормы: ${outOfNorm.length})`,
  outOfNorm.length === 0 || Boolean(resultAll.warning),
  outOfNorm.length > 0 && !resultAll.warning ? 'вне нормы без предупреждения' : '',
);
if (resultAll.warning) console.log(`  предупреждение: ${resultAll.warning}`);

// --- обратимость: исходный массив не изменяется ---
check(
  'изменения обратимы: входной массив не мутируется (чистая функция)',
  allItems.every((i) => i.massMg === 1000),
);

client.close();

console.log(`\n=== Итог: ${fails === 0 ? 'соответствует' : `провалено ${fails}`} §4.2.6 ===`);
process.exit(fails === 0 ? 0 : 1);
