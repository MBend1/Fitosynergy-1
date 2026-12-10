/** Проверка демо-продуктов: версии, снимки анализа, оценки. */
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';

const client = createClient({ url: `file:${resolve(process.cwd(), 'data', 'app.db')}` });

const products = await client.execute('SELECT id, name, kind FROM products ORDER BY id');
console.log('=== Демо-продукты ===\n');

for (const p of products.rows) {
  const versions = await client.execute({
    sql: `SELECT v.id, v.version, v.note, a.score,
                 (SELECT COUNT(*) FROM recipe_items i WHERE i.version_id = v.id) AS items
          FROM recipe_versions v
          LEFT JOIN recipe_analyses a ON a.version_id = v.id
          WHERE v.product_id = ? ORDER BY v.version`,
    args: [Number(p.id)],
  });

  console.log(`${p.name} (${p.kind})`);
  for (const v of versions.rows) {
    const analysis = await client.execute({
      sql: 'SELECT findings_json FROM recipe_analyses WHERE version_id = ?',
      args: [Number(v.id)],
    });
    let findings = 0;
    let acc = 0;
    try {
      const parsed = JSON.parse(String(analysis.rows[0]?.findings_json ?? '{}'));
      findings = Array.isArray(parsed.findings) ? parsed.findings.length : 0;
      acc = Array.isArray(parsed.accumulations) ? parsed.accumulations.length : 0;
    } catch {
      /* пустой снимок */
    }
    console.log(
      `   v${v.version} — оценка ${v.score ?? '—'}, компонентов ${v.items}, ` +
        `правил ${findings}, накоплений ${acc}  «${v.note}»`,
    );
  }
  console.log('');
}

client.close();
