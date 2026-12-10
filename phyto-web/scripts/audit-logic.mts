/**
 * Аудит логической целостности предметной модели.
 *
 * Проверяет не код, а СОГЛАСОВАННОСТЬ СМЫСЛОВ: не противоречат ли данные
 * друг другу и не нарушают ли они собственные принципы системы.
 *
 * Запуск: npx tsx scripts/audit-logic.mts
 */
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';

const client = createClient({ url: `file:${resolve(process.cwd(), 'data', 'app.db')}` });

type Finding = { area: string; severity: 'КРИТИЧНО' | 'СРЕДНЕ' | 'НИЗКО'; text: string };
const findings: Finding[] = [];
function note(area: string, severity: Finding['severity'], text: string) {
  findings.push({ area, severity, text });
}

async function rows(sql: string, args: (string | number)[] = []) {
  return (await client.execute({ sql, args })).rows;
}

console.log('=== Аудит логики предметной области ===\n');

// --- 1. Принцип «растение ≠ сырьё»: концентрация должна различаться по видам ---
console.log('1. Принцип «растение ≠ сырьё»');
const byPlant = await rows(`
  SELECT p.ru_name AS plant, mt.name AS type, rm.name AS material,
         AVG(rms.content_percent) AS avg_content
  FROM raw_materials rm
  JOIN plants p ON p.id = rm.plant_id
  JOIN material_types mt ON mt.id = rm.material_type_id
  LEFT JOIN raw_material_substances rms ON rms.raw_material_id = rm.id
  GROUP BY rm.id ORDER BY p.ru_name, mt.name
`);
for (const r of byPlant) {
  console.log(`   ${r.plant} | ${r.type} | ср. содержание ${Number(r.avg_content ?? 0).toFixed(2)} %`);
}
const plantsWithMultipleTypes = await rows(`
  SELECT p.ru_name AS plant, COUNT(DISTINCT rm.material_type_id) AS n
  FROM raw_materials rm JOIN plants p ON p.id = rm.plant_id
  GROUP BY p.id HAVING n > 1
`);
if (plantsWithMultipleTypes.length === 0) {
  note('Модель', 'КРИТИЧНО', 'ни одно растение не имеет несколько видов сырья — ключевой принцип «растение ≠ сырьё» не подтверждается данными');
} else {
  console.log(`   растений с несколькими видами сырья: ${plantsWithMultipleTypes.length}`);
}

// --- 2. Нормы привязаны к паре «растение + вещество»: есть ли сироты ---
console.log('\n2. Полнота нормативной базы');
const materialsWithoutNorm = await rows(`
  SELECT rm.name, s.name AS substance
  FROM raw_material_substances rms
  JOIN raw_materials rm ON rm.id = rms.raw_material_id
  JOIN substances s ON s.id = rms.substance_id
  LEFT JOIN dose_references d ON d.plant_id = rm.plant_id AND d.substance_id = rms.substance_id
  WHERE d.id IS NULL
`);
if (materialsWithoutNorm.length > 0) {
  note('Нормы', 'СРЕДНЕ', `${materialsWithoutNorm.length} веществ в партиях без нормы: ` +
    materialsWithoutNorm.map((x) => `${x.name}/${x.substance}`).slice(0, 5).join(', '));
} else {
  console.log('   все вещества партий имеют норму');
}

// --- 3. regulation_limits: таблица есть, но используется ли в расчёте? ---
console.log('\n3. Нормативы документов (regulation_limits)');
const limits = await rows('SELECT COUNT(*) AS n FROM regulation_limits');
const limitsUsed = await rows(`
  SELECT COUNT(*) AS n FROM regulation_limits rl
  JOIN substances s ON s.id = rl.substance_id
  WHERE s.id NOT IN (SELECT substance_id FROM dose_references)
`);
console.log(`   записей: ${limits[0].n}`);
console.log(`   норм для веществ, отсутствующих в dose_references: ${limitsUsed[0].n}`);

// --- 4. Эффекты: используются ли в оценке/накоплении ---
console.log('\n4. Эффекты соединений');
const effects = await rows('SELECT COUNT(*) AS n FROM substance_effects');
const subsWithEffects = await rows('SELECT COUNT(DISTINCT substance_id) AS n FROM substance_effects');
const subsTotal = await rows('SELECT COUNT(*) AS n FROM substances');
console.log(`   эффектов: ${effects[0].n}, у ${subsWithEffects[0].n} из ${subsTotal[0].n} соединений`);
if (Number(subsWithEffects[0].n) < Number(subsTotal[0].n)) {
  note('Эффекты', 'СРЕДНЕ', 'не у всех соединений заданы эффекты — накопление не может сработать по ним');
}

// --- 5. Правила ссылаются на существующие соединения ---
console.log('\n5. Целостность правил');
const badRules = await rows(`
  SELECT r.id FROM rules r
  LEFT JOIN substances a ON a.id = r.a_substance_id
  LEFT JOIN substances b ON b.id = r.b_substance_id
  WHERE a.id IS NULL OR b.id IS NULL
`);
note('Правила', badRules.length === 0 ? 'НИЗКО' : 'КРИТИЧНО',
  badRules.length === 0 ? 'все правила ссылаются на существующие вещества' : `${badRules.length} правил с битыми ссылками`);

// --- 6. Обязательные поля заполнены ---
console.log('\n6. Заполненность обязательных полей');
const emptyNotes = await rows("SELECT COUNT(*) AS n FROM rules WHERE note IS NULL OR TRIM(note) = ''");
const emptySuppliers = await rows("SELECT COUNT(*) AS n FROM suppliers WHERE name IS NULL OR TRIM(name) = ''");
console.log(`   правила без пояснения: ${emptyNotes[0].n}`);
console.log(`   поставщики без названия: ${emptySuppliers[0].n}`);

// --- 7. Демо-данные помечены ---
console.log('\n7. Пометка демонстрационных данных');
for (const t of ['plants', 'substances', 'suppliers', 'raw_materials']) {
  const r = await rows(`SELECT origin, COUNT(*) AS n FROM ${t} GROUP BY origin`);
  console.log(`   ${t}: ` + r.map((x) => `${x.origin}=${x.n}`).join(', '));
}

// --- 8. Пользователи и роли ---
console.log('\n8. Пользователи');
const users = await rows('SELECT login, role, status FROM users');
for (const u of users) console.log(`   ${u.login} — ${u.role} (${u.status})`);

// --- 9. Продукты: может ли система показать ценность без единого продукта ---
const products = await rows('SELECT COUNT(*) AS n FROM products');
console.log(`\n9. Продуктов в демо-наборе: ${products[0].n}`);
if (Number(products[0].n) === 0) {
  note(
    'Демо',
    'СРЕДНЕ',
    'демо-набор пуст по продуктам: при первой демонстрации раздел «Продукты» и экспорт ' +
      'нечего показать — ценность системы не видна без ручной сборки рецептуры',
  );
}

client.close();

console.log('\n=== ЗАМЕЧАНИЯ ===');
if (findings.length === 0) console.log('   нет');
for (const f of findings) {
  if (f.text) console.log(`   [${f.severity}] ${f.area}: ${f.text}`);
}
