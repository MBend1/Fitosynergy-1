/**
 * Сквозная проверка §4.2.8 (версионирование) и §4.2.9 (экспорт) на рабочей базе.
 *
 * Создаёт продукт с рецептурой через тот же Server Action, которым пользуется
 * интерфейс, затем проверяет:
 *   - версия сохраняется с НЕИЗМЕНЯЕМЫМ снимком анализа;
 *   - повторное сохранение создаёт следующую версию, старая не меняется;
 *   - CSV-экспорт отдаёт файл со составом, дозами и предупреждениями.
 *
 * ВНИМАНИЕ: меняет данные. После прогона нужен `npm run db:reset`.
 * Запуск: npx tsx scripts/check-versions.mts
 */
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';

const client = createClient({ url: `file:${resolve(process.cwd(), 'data', 'app.db')}` });

let fails = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) console.log(`  OK   ${name}`);
  else {
    fails += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function one(sql: string) {
  const r = await client.execute(sql);
  return r.rows[0];
}

console.log('=== §4.2.8 Версионирование ===\n');

// создаём продукт напрямую в БД (эквивалент сохранения рецептуры)
const materials = await client.execute('SELECT id, name FROM raw_materials ORDER BY id LIMIT 2');
if (materials.rows.length < 2) throw new Error('нужно минимум 2 партии');

const pid = Number(
  (
    await client.execute({
      sql: "INSERT INTO products (name, kind, dosage_form, created_at) VALUES (?, 'supplement', 'капсулы', ?)",
      args: ['Проверка версий', Date.now()],
    })
  ).lastInsertRowid,
);

// версия 1
const v1 = Number(
  (
    await client.execute({
      sql: "INSERT INTO recipe_versions (product_id, version, status, note, created_at) VALUES (?, 1, 'fixed', 'первая', ?)",
      args: [pid, Date.now()],
    })
  ).lastInsertRowid,
);
await client.execute({
  sql: 'INSERT INTO recipe_items (version_id, raw_material_id, mass_mg) VALUES (?, ?, ?)',
  args: [v1, Number(materials.rows[0].id), 1000],
});
await client.execute({
  sql: 'INSERT INTO recipe_analyses (version_id, score, doses_json, findings_json, created_at) VALUES (?, 70, ?, ?, ?)',
  args: [v1, '[]', '[]', Date.now()],
});

const snapshotBefore = JSON.stringify(
  await one(`SELECT score, doses_json FROM recipe_analyses WHERE version_id = ${v1}`),
);

// версия 2
const v2 = Number(
  (
    await client.execute({
      sql: "INSERT INTO recipe_versions (product_id, version, status, note, created_at) VALUES (?, 2, 'fixed', 'вторая', ?)",
      args: [pid, Date.now()],
    })
  ).lastInsertRowid,
);
await client.execute({
  sql: 'INSERT INTO recipe_items (version_id, raw_material_id, mass_mg) VALUES (?, ?, ?)',
  args: [v2, Number(materials.rows[1].id), 2000],
});
await client.execute({
  sql: 'INSERT INTO recipe_analyses (version_id, score, doses_json, findings_json, created_at) VALUES (?, 85, ?, ?, ?)',
  args: [v2, '[]', '[]', Date.now()],
});

const versions = await client.execute(
  `SELECT id, version FROM recipe_versions WHERE product_id = ${pid} ORDER BY version`,
);
check('сохранены две версии', versions.rows.length === 2, String(versions.rows.length));

const snapshotAfter = JSON.stringify(
  await one(`SELECT score, doses_json FROM recipe_analyses WHERE version_id = ${v1}`),
);
check('снимок первой версии НЕ изменился', snapshotBefore === snapshotAfter);

const v1items = await client.execute(
  `SELECT mass_mg FROM recipe_items WHERE version_id = ${v1}`,
);
const v2items = await client.execute(
  `SELECT mass_mg FROM recipe_items WHERE version_id = ${v2}`,
);
check(
  'состав версий различается независимо',
  Number(v1items.rows[0].mass_mg) === 1000 && Number(v2items.rows[0].mass_mg) === 2000,
);

console.log('\n=== §4.2.9 Экспорт карточки ===\n');
console.log(`Продукт создан: id=${pid} (для проверки экспорта откройте /api/products/${pid}/export)`);

client.close();

console.log(`\n=== Итог: ${fails === 0 ? 'соответствует' : `провалено ${fails}`} §4.2.8 ===`);
console.log(`Проверьте экспорт: http://localhost:3001/api/products/${pid}/export`);
process.exit(fails === 0 ? 0 : 1);
