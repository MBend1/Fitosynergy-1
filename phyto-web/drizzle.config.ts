import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  // drizzle-kit сам открывает файл БД через better-sqlite3 / libsql.
  dbCredentials: {
    url: 'file:./data/app.db',
  },
});
