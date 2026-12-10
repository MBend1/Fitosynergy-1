/**
 * Аудит сквозного сценария: от справочника до готового продукта.
 *
 * Проходит путь, который делает настоящий технолог, и на каждом шаге
 * проверяет, что переход ВОЗМОЖЕН из интерфейса, а не только по прямой ссылке.
 * Любой тупик — разрыв логики продукта.
 *
 * Запуск: npx tsx scripts/audit-journey.mts
 */
import { chromium } from 'playwright-core';

const BASE = 'http://localhost:3001';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

type Step = { step: string; ok: boolean; detail?: string };
const steps: Step[] = [];
function record(step: string, ok: boolean, detail = '') {
  steps.push({ step, ok, detail });
  console.log(`  ${ok ? 'OK  ' : 'НЕТ '} ${step}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext();
const page = await context.newPage();

console.log('=== Сквозной сценарий технолога ===\n');

// вход
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.fill('input[name="login"]', 'technologist');
await page.fill('input[name="password"]', 'phyto2026');
await Promise.all([
  page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }).catch(() => null),
  page.click('button[type="submit"]'),
]);
record('вход', !page.url().includes('/login'), page.url());

// 1. главная → видит разделы
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const homeText = (await page.textContent('main')) ?? '';
record('на главной есть счётчики из базы', /Кол-во растений/.test(homeText));

// смотрим, что понимает пользователь о назначении системы
console.log(`    подзаголовок главной: «${homeText.replace(/\s+/g, ' ').slice(0, 160)}…»`);

// 2. растения: есть ли путь к сырью
await page.goto(`${BASE}/plants`, { waitUntil: 'networkidle' });
const plantsHasMaterialsLink = await page.locator('a[href^="/materials"]').count();
record('из «Растения» есть ссылка в «Сырьё»', plantsHasMaterialsLink > 0, String(plantsHasMaterialsLink));

// 3. карточка растения: ведёт ли к добавлению партии
await page.goto(`${BASE}/plants/1`, { waitUntil: 'networkidle' });
const plantBody = (await page.textContent('main')) ?? '';
const plantToNewMaterial = await page.locator('a[href="/materials/new"]').count();
record('с карточки растения можно добавить партию сырья', plantToNewMaterial > 0 || plantBody.includes('Добавить'),
  `ссылок на /materials/new: ${plantToNewMaterial}`);

// 4. сырьё: виден ли состав и путь к конструктору
await page.goto(`${BASE}/materials`, { waitUntil: 'networkidle' });
const matBody = (await page.textContent('main')) ?? '';
record('на «Сырьё» видно концентрации веществ', /Ментол|Цитраль|Тимол/.test(matBody));
const matToConstructor = await page.locator('a[href^="/constructor"]').count();
record('из «Сырьё» есть путь в конструктор', matToConstructor > 0, String(matToConstructor));

// 5. конструктор: можно ли реально собрать продукт
await page.goto(`${BASE}/constructor`, { waitUntil: 'networkidle' });
const addButtons = await page.locator('button:has-text("Добавить")').count();
record('в конструкторе есть кнопки добавления сырья', addButtons > 0, String(addButtons));

const ctorText = (await page.textContent('main')) ?? '';
record(
  'конструктор объясняет, зачем он нужен',
  /рецептур|дозиров|норматив/.test(ctorText),
);

// 6. продукты: путь к созданию
await page.goto(`${BASE}/products`, { waitUntil: 'networkidle' });
const prodToCtor = await page.locator('a[href="/constructor"]').count();
record('с «Продуктов» можно перейти к созданию', prodToCtor > 0, String(prodToCtor));

// 7. есть ли в навигации путь «домой» с любой страницы
await page.goto(`${BASE}/materials`, { waitUntil: 'networkidle' });
const logoHome = await page.locator('header a[href="/"]').count();
record('логотип в шапке ведёт на главную', logoHome > 0);

// 8. доступность раздела «Данные» технологу
const headerText = (await page.textContent('header')) ?? '';
record('технологу не показывают «Данные» (по правам)', !headerText.includes('Данные'));

// 9. что видно про нормативы: есть ли где-то справочник норм
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
record('нормативы доступны через «Данные» только по правам', page.url().includes('/forbidden'), page.url());

await browser.close();

const failed = steps.filter((s) => !s.ok);
console.log(`\n=== провалов: ${failed.length} из ${steps.length} ===`);
process.exit(failed.length === 0 ? 0 : 1);
