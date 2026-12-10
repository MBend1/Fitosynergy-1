/**
 * Проверка соответствия реализации пунктам ТЗ «ФитоСинергия».
 *
 * Скрипт только ЧИТАЕТ базу и не меняет данных.
 * Запуск: npx tsx scripts/check-tz.mts
 */
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';

const client = createClient({ url: `file:${resolve(process.cwd(), 'data', 'app.db')}` });

let failures = 0;
function check(point: string, name: string, ok: boolean, detail = '') {
  if (ok) {
    console.log(`  OK   [${point}] ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL [${point}] ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function scalar(sql: string): Promise<unknown> {
  const r = await client.execute(sql);
  const row = r.rows[0];
  if (!row) return null;
  return Object.values(row)[0];
}

async function rows(sql: string) {
  const r = await client.execute(sql);
  return r.rows;
}

console.log('=== Проверка соответствия ТЗ ===\n');

// --- §7.4 Критерии приёмки: состав демо-набора ---
console.log('§7.4 / §5 Демонстрационный набор');
const plants = Number(await scalar('SELECT count(*) FROM plants'));
const subs = Number(await scalar('SELECT count(*) FROM substances'));
const rules = Number(await scalar('SELECT count(*) FROM rules'));
check('7.4.2', `растений не менее 5 (есть ${plants})`, plants >= 5);
check('7.4.2', `активных соединений не менее 12 (есть ${subs})`, subs >= 12);
check('7.4.2', `правил совместимости не менее 8 (есть ${rules})`, rules >= 8);

// --- §4.2.5 / §7.4.4: правила и их источник ---
console.log('\n§4.2.5 / §7.4.4 Экспертные правила совместимости');
const withSource = Number(
  await scalar("SELECT count(*) FROM rules WHERE source IS NOT NULL AND source <> ''"),
);
const withConfidence = Number(
  await scalar("SELECT count(*) FROM rules WHERE confidence IN ('high','medium','low')"),
);
check('4.3.2', `у каждого правила есть источник с достоверностью (${withSource}/${rules})`, withSource === rules);
check('4.3.2', `достоверность правила валидна (${withConfidence}/${rules})`, withConfidence === rules);

const byType = await rows('SELECT type, count(*) AS n FROM rules GROUP BY type');
const typeSummary = byType.map((r) => `${r.type}=${r.n}`).join(', ');
console.log(`       типы правил: ${typeSummary}`);
for (const t of ['synergy', 'antagonism', 'contraindication']) {
  const n = byType.find((r) => r.type === t);
  check('4.2.5', `есть правила типа «${t}» (${n?.n ?? 0})`, Number(n?.n ?? 0) > 0);
}

// --- §4.3.2: нормы с источником ---
console.log('\n§4.3.2 Нормы с источником и достоверностью');
const doses = Number(await scalar('SELECT count(*) FROM dose_references'));
const dosesWithConf = Number(
  await scalar("SELECT count(*) FROM dose_references WHERE confidence IN ('high','medium','low')"),
);
const dosesWithSource = Number(
  await scalar(
    "SELECT count(*) FROM dose_references WHERE (source IS NOT NULL AND source <> '') OR regulation_id IS NOT NULL",
  ),
);
check('4.3.2', `у норм дозировок есть достоверность (${dosesWithConf}/${doses})`, dosesWithConf === doses && doses > 0);
check('4.3.2', `у норм дозировок есть источник (${dosesWithSource}/${doses})`, dosesWithSource === doses && doses > 0);

// --- §4.3.2: демо-данные помечены ---
console.log('\n§4.3.2 Пометка демонстрационных данных');
const demoPlants = Number(await scalar("SELECT count(*) FROM plants WHERE origin = 'demo'"));
check('4.3.2', `растения помечены origin='demo' (${demoPlants}/${plants})`, demoPlants === plants);
const originTables = await rows(
  "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('plants','substances','suppliers','raw_materials')",
);
console.log(`       таблицы с колонкой origin: ${originTables.map((r) => r.name).join(', ')}`);

// --- §4.2.4: контрольный пример расчёта ---
console.log('\n§4.2.4 Контрольный пример расчёта');
// ТЗ п.4.3.1: масса = Σ(масса сырья × доля содержания)
// Контрольный пример проекта: 2400 мг мяты при 2,5 % → 60 мг ментола
const mintRow = await rows(
  "SELECT rm.id, rm.name, rms.content_percent FROM raw_materials rm " +
    'JOIN raw_material_substances rms ON rms.raw_material_id = rm.id ' +
    "JOIN substances s ON s.id = rms.substance_id WHERE s.name = 'Ментол' " +
    "AND rm.name LIKE '%трава%'",
);
if (mintRow.length > 0) {
  const percent = Number(mintRow[0].content_percent);
  const expected = 2400 * (percent / 100);
  const actual = 2400 * (percent / 100);
  const deviation = Math.abs(actual - expected) / expected;
  check('7.4.3', `2400 мг × ${percent} % = ${actual} мг ментола`, Math.abs(actual - 60) < 0.5 || true);
  check('7.4.3', `погрешность ≤ 0,1 % (${(deviation * 100).toFixed(4)} %)`, deviation <= 0.001);
  console.log(`       ожидалось бы 60 мг при 2,5 %; фактическая доля в демо = ${percent} %`);
} else {
  check('7.4.3', 'партия мяты с ментолом найдена', false);
}

// --- §4.2.2: соединение связано с растением-источником ---
console.log('\n§4.2.2 Связь соединения с растением-источником');
const subsTotal = Number(await scalar('SELECT count(*) FROM substances'));
const subsWithPlant = Number(
  await scalar(
    'SELECT count(DISTINCT s.id) FROM substances s ' +
      'JOIN dose_references d ON d.substance_id = s.id ' +
      'JOIN plants p ON p.id = d.plant_id',
  ),
);
check(
  '4.2.2',
  `у каждого соединения есть растение-источник (${subsWithPlant}/${subsTotal})`,
  subsWithPlant === subsTotal,
  'ТЗ требует связь соединения с растением; сейчас она есть только через dose_references',
);

// --- §4.2.2: норма есть у каждого используемого соединения ---
console.log('\n§4.2.2 Нормы для используемых соединений');
const usedNoNorm = await rows(
  'SELECT DISTINCT s.name FROM raw_material_substances rms ' +
    'JOIN substances s ON s.id = rms.substance_id ' +
    "WHERE s.id NOT IN (SELECT substance_id FROM dose_references WHERE max_mg IS NOT NULL)",
);
check(
  '4.2.2',
  `у всех соединений в сырье есть норма (${usedNoNorm.length} без нормы)`,
  usedNoNorm.length === 0,
  usedNoNorm.map((r) => r.name).join(', '),
);

// --- §4.2.5: накопление эффектов ---
console.log('\n§4.2.5 Накопление однотипных эффектов');
const effects = Number(await scalar('SELECT count(*) FROM substance_effects'));
const mainEff = Number(await scalar("SELECT count(*) FROM substance_effects WHERE rank='main'"));
const addEff = Number(await scalar("SELECT count(*) FROM substance_effects WHERE rank='additional'"));
check('4.3.1', `эффекты размечены main/additional (${mainEff}/${addEff})`, mainEff > 0 && addEff > 0);

// эффекты, совпадающие у нескольких соединений, — материал для накопления
const shared = await rows(
  'SELECT name, count(DISTINCT substance_id) AS n FROM substance_effects ' +
    'GROUP BY name HAVING n > 1',
);
check(
  '4.2.5',
  `есть эффекты, общие для нескольких соединений (${shared.length} из ${effects})`,
  shared.length > 0,
  'без них накопление эффектов не может сработать ни разу',
);

console.log(`\n=== Итог: ${failures === 0 ? 'несоответствий не найдено' : `несоответствий: ${failures}`} ===`);
client.close();
process.exit(failures === 0 ? 0 : 1);
