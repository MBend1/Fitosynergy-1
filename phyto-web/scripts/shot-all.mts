/**
 * Снимает все экраны системы для пояснительной записки.
 *
 * Кадры делаются без интерфейса браузера — только страница, поэтому все
 * рисунки в курсовой выглядят одинаково. Сохраняются PNG в temp-shots,
 * кадрирование и сжатие выполняет отдельный шаг.
 *
 * Важно: раздел «Данные» доступен только эксперту и администратору, поэтому
 * административные экраны снимаются под отдельной сессией администратора.
 * Под ролью «Разработчик» они отдают страницу «Доступ закрыт».
 *
 * Запуск (сервер на 3001 уже работает): npx tsx scripts/shot-all.mts
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createClient } from '@libsql/client';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://localhost:3001';
const OUT = 'temp-shots';

/** Экраны, доступные технологу (разработчику рецептур). */
const PAGES_TECH: Array<[name: string, path: string]> = [
  ['scr12_constructor', '/constructor?edit=1'],
  ['scr02_plants', '/plants'],
  ['scr03_plant_card', '/plants/4'],
  ['scr06_materials', '/materials'],
  ['scr04_material_card', '/materials/8'],
  ['scr08_suppliers', '/suppliers'],
  ['scr10_supplier_new', '/suppliers/new'],
  ['scr05_plant_new', '/plants/new'],
  ['scr07_material_new', '/materials/new'],
  ['scr11_products', '/products'],
  ['scr18_product_card', '/products/1'],
];

/** Экраны раздела «Данные» — только для администратора. */
const PAGES_ADMIN: Array<[name: string, path: string]> = [
  ['scr13_admin', '/admin'],
  ['scr16_admin_doses', '/admin?table=dose_references'],
  ['scr17_admin_effects', '/admin?table=substance_effects'],
  ['scr14_admin_items', '/admin?table=recipe_items'],
  ['scr15_admin_analyses', '/admin?table=recipe_analyses'],
];

const client = createClient({ url: 'file:data/app.db' });
mkdirSync(OUT, { recursive: true });

/** Создаёт сессию для логина и возвращает токен. */
async function makeSession(login: string): Promise<{ token: string; hash: string }> {
  const token = randomBytes(32).toString('hex');
  const hash = createHash('sha256').update(token).digest('hex');
  const rows = await client.execute({
    sql: 'select id from users where login = ?',
    args: [login],
  });
  const now = Date.now();
  await client.execute({
    sql: 'insert into sessions (token_hash, user_id, created_at, expires_at) values (?,?,?,?)',
    args: [hash, Number(rows.rows[0].id), now, now + 3_600_000],
  });
  return { token, hash };
}

const tech = await makeSession('technologist');
const admin = await makeSession('admin');

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const viewport = { width: 1440, height: 1000 };

// 1. Страница входа — без cookie, иначе система уведёт в рабочий раздел
const guest = await browser.newContext({ viewport });
const guestPage = await guest.newPage();
await guestPage.goto(BASE + '/login', { waitUntil: 'networkidle' });
await guestPage.screenshot({ path: `${OUT}/scr01_login.png`, fullPage: true });
console.log('снято: scr01_login');
await guest.close();

// 2. Экраны технолога
const techCtx = await browser.newContext({ viewport });
await techCtx.addCookies([{ name: 'phyto_session', value: tech.token, domain: 'localhost', path: '/' }]);
const techPage = await techCtx.newPage();
for (const [name, path] of PAGES_TECH) {
  await techPage.goto(BASE + path, { waitUntil: 'networkidle' });
  await techPage.waitForTimeout(400);
  await techPage.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log('снято:', name);
}
await techCtx.close();

// 3. Экраны администратора
const adminCtx = await browser.newContext({ viewport });
await adminCtx.addCookies([{ name: 'phyto_session', value: admin.token, domain: 'localhost', path: '/' }]);
const adminPage = await adminCtx.newPage();
for (const [name, path] of PAGES_ADMIN) {
  await adminPage.goto(BASE + path, { waitUntil: 'networkidle' });
  const denied = await adminPage.evaluate(() =>
    (document.querySelector('main')?.textContent ?? '').includes('Доступ закрыт'),
  );
  if (denied) throw new Error(`нет доступа к ${path} — проверьте роль сессии`);
  await adminPage.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log('снято:', name);
}
await adminCtx.close();

await browser.close();
await client.execute({
  sql: 'delete from sessions where token_hash in (?, ?)',
  args: [tech.hash, admin.hash],
});
console.log('готово, PNG в', OUT);
