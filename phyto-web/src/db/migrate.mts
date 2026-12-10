// Применяет SQL-миграции из drizzle/ к локальной базе data/app.db.
// Используется вместо `drizzle-kit migrate`, который падает без вывода ошибки.
// Миграции идемпотентны: уже существующие колонки/таблицы пропускаются.
import { createClient } from '@libsql/client';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dbFile = resolve(process.cwd(), 'data', 'app.db');
const client = createClient({ url: `file:${dbFile}` });

await client.execute(`CREATE TABLE IF NOT EXISTS __applied_migrations (
  name text PRIMARY KEY NOT NULL,
  applied_at integer
)`);

const applied = new Set(
  (await client.execute('SELECT name FROM __applied_migrations')).rows.map((r) => String(r.name)),
);

async function columnsOf(table: string): Promise<string[]> {
  const res = await client.execute(`PRAGMA table_info(${table})`);
  return res.rows.map((r) => String(r.name));
}

const dir = resolve(process.cwd(), 'drizzle');
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

// 0000 и 0001 уже содержатся в src/db/seed.mts (он создаёт схему целиком),
// поэтому на базе, созданной сидом, их отмечаем применёнными без выполнения.
const ALREADY_MIRRORED_IN_SEED = new Set(['0001_user_plants.sql']);
for (const file of files) {
  if (/^0000_\w+\.sql$/.test(file)) ALREADY_MIRRORED_IN_SEED.add(file);
}
for (const name of ALREADY_MIRRORED_IN_SEED) {
  if (!applied.has(name)) {
    applied.add(name);
    await client.execute({
      sql: 'INSERT OR IGNORE INTO __applied_migrations (name, applied_at) VALUES (?, ?)',
      args: [name, Date.now()],
    });
  }
}

for (const file of files) {
  if (applied.has(file)) {
    console.log('пропуск (уже применена):', file);
    continue;
  }

  const sql = readFileSync(join(dir, file), 'utf8');
  const statements = sql
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('--'));

  for (const stmt of statements) {
    // ADD COLUMN в SQLite не поддерживает IF NOT EXISTS — проверяем вручную
    const addCol = stmt.match(/^ALTER TABLE\s+`?(\w+)`?\s+ADD\s+`?(\w+)`?/i);
    if (addCol) {
      const [, table, column] = addCol;
      const existing = await columnsOf(table);
      if (existing.includes(column)) {
        console.log(`  пропуск колонки ${table}.${column} (уже есть)`);
        continue;
      }
    }
    await client.execute(stmt);
  }

  await client.execute({
    sql: 'INSERT INTO __applied_migrations (name, applied_at) VALUES (?, ?)',
    args: [file, Date.now()],
  });
  console.log('применена:', file, `(${statements.length} операторов)`);
}

client.close();
