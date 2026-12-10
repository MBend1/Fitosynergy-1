/**
 * Сквозная проверка входа и прав в НАСТОЯЩЕМ браузере (раздел 4.2.11 ТЗ).
 *
 * Форма входа — React-форма с Server Action, поэтому HTTP-запросом её
 * не проверить: нужен настоящий браузер. Используется установленный Edge
 * через playwright-core (браузер не скачивается).
 *
 * Запуск: npx tsx scripts/check-auth-browser.mts
 */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const BASE = 'http://localhost:3001';
const PASSWORD = 'phyto2026';

const EDGE_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = EDGE_PATHS.find((p) => existsSync(p));
if (!executablePath) {
  console.error('Edge не найден');
  process.exit(1);
}

let fails = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) console.log(`  OK   ${name}`);
  else {
    fails += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const browser = await chromium.launch({ executablePath, headless: true });

/** Вход под учётной записью; возвращает страницу после входа. */
async function loginAs(login: string, password = PASSWORD) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });

  await page.fill('input[name="login"]', login);
  await page.fill('input[name="password"]', password);

  const started = Date.now();
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }).catch(() => null),
    page.click('button[type="submit"]'),
  ]);
  const elapsed = Date.now() - started;

  await page.waitForLoadState('networkidle').catch(() => null);
  return { context, page, elapsed };
}

async function statusOf(page: import('playwright-core').Page, path: string) {
  const res = await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  return { status: res?.status() ?? 0, url: page.url() };
}

console.log('=== §4.2.11 Вход и роли в браузере ===\n');

// --- 1. неверный пароль ---
console.log('1. Неверный пароль');
{
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[name="login"]', 'admin');
  await page.fill('input[name="password"]', 'wrong-password');
  await page.click('button[type="submit"]');

  // ждём именно появления текста ошибки, а не первого элемента [role=alert]:
  // Server Action асинхронный, и проверка сразу после клика была бы гонкой
  const alert = await page
    .waitForSelector('[role="alert"]:has-text("Неверный логин или пароль")', { timeout: 15000 })
    .then((el) => el.textContent())
    .catch(() => null);

  check('сообщение об ошибке показано', Boolean(alert), String(alert));
  check('пользователь остался на /login', page.url().includes('/login'), page.url());
  const cookie = await context.cookies();
  check('cookie сессии не выдан', !cookie.some((c) => c.name === 'phyto_session'));
  await context.close();
}

// --- 2. администратор ---
console.log('\n2. Вход администратора');
{
  const { context, page, elapsed } = await loginAs('admin');
  check(`вход выполнен за ${elapsed} мс (ТЗ: ≤ 1000 мс)`, elapsed <= 1000, `${elapsed} мс`);

  const cookies = await context.cookies();
  const session = cookies.find((c) => c.name === 'phyto_session');
  check('cookie сессии httpOnly', Boolean(session?.httpOnly));
  check('cookie сессии sameSite=lax', session?.sameSite?.toLowerCase() === 'lax', String(session?.sameSite));

  const admin = await statusOf(page, '/admin');
  check('/admin доступен администратору', admin.status === 200, String(admin.status));

  const header = await page.textContent('header');
  check('в шапке видна роль «Администратор»', Boolean(header?.includes('Администратор')));
  check('в шапке есть пункт «Данные»', Boolean(header?.includes('Данные')));

  const imp = await statusOf(page, '/admin/import');
  check('/admin/import доступен администратору', imp.status === 200, String(imp.status));

  // выход
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }).catch(() => null),
    page.click('button[type="submit"]:has-text("Выйти")'),
  ]);
  await page.waitForLoadState('networkidle').catch(() => null);
  check('после выхода открылась /login', page.url().includes('/login'), page.url());

  const afterLogout = await statusOf(page, '/admin');
  check('после выхода /admin недоступен', !afterLogout.url.endsWith('/admin'), afterLogout.url);

  await context.close();
}

// --- 3. разработчик ---
console.log('\n3. Вход разработчика — администрирование запрещено');
{
  const { context, page, elapsed } = await loginAs('technologist');
  check(`вход выполнен за ${elapsed} мс`, elapsed <= 1000, `${elapsed} мс`);
  check('после входа разработчик не в админке', !page.url().includes('/admin'), page.url());

  const header = await page.textContent('header');
  check('в шапке роль «Разработчик»', Boolean(header?.includes('Разработчик')));
  check('в шапке НЕТ пункта «Данные»', !header?.includes('Данные'));

  const admin = await statusOf(page, '/admin');
  check(
    'прямой переход на /admin ведёт на отказ',
    admin.url.includes('/forbidden'),
    admin.url,
  );
  const forbiddenText = await page.textContent('main');
  check('на странице отказа объяснена причина', Boolean(forbiddenText?.includes('Доступ закрыт')));

  const imp = await statusOf(page, '/admin/import');
  check('прямой переход на /admin/import отклонён', imp.url.includes('/forbidden'), imp.url);

  const plants = await statusOf(page, '/plants');
  check('при этом /plants доступен разработчику', plants.status === 200, String(plants.status));

  const constructor = await statusOf(page, '/constructor');
  check('конструктор доступен разработчику', constructor.status === 200, String(constructor.status));

  await context.close();
}

// --- 4. эксперт ---
console.log('\n4. Вход эксперта — данные видны, правка закрыта');
{
  const { context, page } = await loginAs('expert');
  const header = await page.textContent('header');
  check('в шапке роль «Эксперт»', Boolean(header?.includes('Эксперт')));
  check('в шапке есть пункт «Данные»', Boolean(header?.includes('Данные')));

  const admin = await statusOf(page, '/admin');
  check('/admin доступен эксперту (только просмотр)', admin.status === 200, String(admin.status));

  const body = await page.textContent('main');
  check(
    'кнопки добавления записи нет (только администратор правит)',
    !body?.includes('Добавить в'),
    'кнопка найдена',
  );

  await context.close();
}

await browser.close();

console.log(`\n=== Итог: ${fails === 0 ? 'соответствует' : `провалено ${fails}`} §4.2.11 ===`);
process.exit(fails === 0 ? 0 : 1);
