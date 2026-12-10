import 'server-only';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as schema from './schema';

/**
 * Подключение к SQLite через @libsql/client.
 *
 * Почему libsql, а не better-sqlite3: нативный better-sqlite3 13.x падает
 * с нарушением доступа на Node 20.20 (Windows), тогда как libsql содержит
 * предсобранный нативный модуль и стабильно работает. ПРИЧИНА И ЗАМЕНА
 * зафиксированы, чтобы не менять драйвер повторно без необходимости.
 */

const dbFile = resolve(process.cwd(), 'data', 'app.db');

// В режиме сервера каталог data должен существовать до открытия файла БД.
mkdirSync(dirname(dbFile), { recursive: true });

const client = createClient({ url: `file:${dbFile}` });

export const db = drizzle(client, { schema });
export { schema };
