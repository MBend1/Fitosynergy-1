/**
 * Проверка терминов §4.3.3 ТЗ в интерфейсе.
 * Словарь: «активное вещество», «синергия», «антагонизм», «противопоказание»,
 * «дозировка», «рецептура», «версия рецептуры», «снимок анализа», «источник данных».
 * Запуск: npx tsx scripts/check-terms.mts
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (/\.(tsx|ts)$/.test(entry) && !entry.includes('.test.')) acc.push(full);
  }
  return acc;
}

const files = walk(join(process.cwd(), 'src'));
const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');

const TERMS: [string, string][] = [
  ['активное вещество', 'активн'],
  ['синергия', 'синерг'],
  ['антагонизм', 'антагонизм'],
  ['противопоказание', 'противопоказан'],
  ['дозировка', 'дозиров'],
  ['рецептура', 'рецептур'],
  ['версия рецептуры', 'верси'],
  ['снимок анализа', 'снимок анализа'],
  ['источник данных', 'источник'],
];

console.log('=== §4.3.3 Лингвистическое обеспечение ===\n');
let missing = 0;
for (const [term, needle] of TERMS) {
  const found = all.toLowerCase().includes(needle.toLowerCase());
  if (!found) missing += 1;
  console.log(`  ${found ? 'OK  ' : 'НЕТ '} ${term}`);
}

// английские слова в видимом тексте интерфейса — признак непереведённого
console.log('\nПроверка на непереведённые подписи (JSX-текст):');
const suspicious = new Set<string>();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/>\s*([A-Z][a-z]+(?:\s+[a-z]+){0,3})\s*</g)) {
    const text = m[1].trim();
    if (/^(Add|Save|Delete|Cancel|Search|Filter|Print|Export|Version|Product|Total)$/.test(text)) {
      suspicious.add(text);
    }
  }
}
if (suspicious.size === 0) console.log('  непереведённых подписей не найдено');
else console.log('  найдено: ' + [...suspicious].join(', '));

console.log(`\n=== Терминов не найдено: ${missing} ===`);
process.exit(missing === 0 ? 0 : 1);
