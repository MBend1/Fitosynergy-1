/**
 * Проверка, что накопление эффектов СРАБАТЫВАЕТ на демо-наборе (раздел 4.2.5 ТЗ).
 *
 * Раньше функция отсутствовала: пункт «накопление эффектов» не мог сработать
 * ни при какой рецептуре. Здесь берётся реальный состав из базы и считается
 * тем же кодом, что и в конструкторе.
 *
 * Запуск: npx tsx scripts/check-accumulation.mts
 */
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';
import {
  calculateDoses,
  checkCompatibility,
  calculateScore,
  findEffectAccumulation,
  type MaterialSubstanceRow,
  type RuleRow,
} from '../src/lib/domain/dose';

const client = createClient({ url: `file:${resolve(process.cwd(), 'data', 'app.db')}` });

async function rows(sql: string) {
  return (await client.execute(sql)).rows;
}

// состав всех партий в формате расчётного ядра
const compounds = await rows(`
  SELECT rms.raw_material_id, rms.substance_id, s.name, rms.content_percent
  FROM raw_material_substances rms JOIN substances s ON s.id = rms.substance_id
`);

// нормы по паре «растение + вещество»
const norms = await rows('SELECT plant_id, substance_id, min_mg, max_mg FROM dose_references');
const materials = await rows('SELECT id, plant_id, name FROM raw_materials');

const plantOf = new Map(materials.map((m) => [Number(m.id), Number(m.plant_id)]));
const normOf = new Map(norms.map((n) => [`${n.plant_id}:${n.substance_id}`, n]));

function buildRows(materialIds: number[]): MaterialSubstanceRow[] {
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

const ruleRows: RuleRow[] = (await rows('SELECT type, a_substance_id, b_substance_id, note, source FROM rules')).map(
  (r) => ({
    type: r.type as RuleRow['type'],
    aSubstanceId: Number(r.a_substance_id),
    bSubstanceId: Number(r.b_substance_id),
    note: String(r.note),
    source: String(r.source),
  }),
);

const effectRows = (
  await rows('SELECT substance_id, name, rank FROM substance_effects')
).map((e) => ({
  substanceId: Number(e.substance_id),
  name: String(e.name),
  rank: e.rank as 'main' | 'additional',
}));

/** Рецептура «мятный чай»: мята + мелисса + чабрец. */
const mint = materials.find((m) => String(m.name).includes('Мята перечная — трава'));
const melissa = materials.find((m) => String(m.name).includes('Мелисса — трава'));
const thyme = materials.find((m) => String(m.name).includes('Чабрец — трава'));

if (!mint || !melissa || !thyme) {
  throw new Error('В базе нет ожидаемых партий для проверки');
}

const ids = [Number(mint.id), Number(melissa.id), Number(thyme.id)];
const ingredients = ids.map((id) => ({ materialId: id, massMg: 1000 }));

const doses = calculateDoses(ingredients, buildRows(ids));
const findings = checkCompatibility(doses, ruleRows);
const accumulations = findEffectAccumulation(doses, effectRows);

console.log('=== Рецептура: мята + мелисса + чабрец, по 1000 мг ===\n');
console.log('Соединения в продукте:');
for (const d of doses) console.log(`  ${d.substanceName}: ${d.actualMg.toFixed(2)} мг (${d.status})`);

console.log(`\nСработавших правил совместимости: ${findings.length}`);
for (const f of findings) console.log(`  [${f.type}] ${f.aName} + ${f.bName} — ${f.source}`);

console.log(`\nНАКОПЛЕНИЕ ОДНОТИПНЫХ ЭФФЕКТОВ: ${accumulations.length}`);
for (const a of accumulations) {
  console.log(
    `  ${a.name}: ${a.substanceNames.join(' + ')} (вес ${a.totalWeight}, ключевой=${a.hasMain})`,
  );
}

const score = calculateScore(doses, findings, accumulations);
console.log(`\nИтоговая оценка: ${score.score} / 100`);
for (const b of score.breakdown.filter((x) => x.count > 0)) {
  const total = b.label === 'Накопление эффектов' ? b.delta : b.delta * b.count;
  console.log(`  ${b.label}: ${b.count} × ${b.delta} = ${total}`);
}

const withoutEffects = calculateScore(doses, findings, []);
console.log(`\nОценка без учёта накопления (старое поведение): ${withoutEffects.score}`);
console.log(`Разница: ${withoutEffects.score - score.score} балла`);

client.close();

const ok = accumulations.length > 0 && score.score < withoutEffects.score;
console.log(
  `\n=== ${ok ? 'СООТВЕТСТВУЕТ' : 'НЕ СООТВЕТСТВУЕТ'} §4.2.5: накопление эффектов срабатывает и влияет на оценку ===`,
);
process.exit(ok ? 0 : 1);
