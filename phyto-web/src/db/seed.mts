import { createClient } from '@libsql/client';
import bcrypt from 'bcryptjs';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/**
 * Демонстрационный набор данных для курсового проекта.
 * ВСЕ записи помечены source = 'demo', confidence = 'low'.
 * Не является медицинской рекомендацией: нормы дозировок — иллюстративные
 * диапазоны из открытых справочных материалов, требуют проверки экспертом.
 */

const dbFile = resolve(process.cwd(), 'data', 'app.db');
mkdirSync(dirname(dbFile), { recursive: true });
const client = createClient({ url: `file:${dbFile}` });

// --- схема (идемпотентно, повторяет drizzle 0000 + 0001) ---
await client.executeMultiple(`
CREATE TABLE IF NOT EXISTS plants (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  latin_name text NOT NULL,
  ru_name text NOT NULL,
  family text,
  description text,
  image_url text,
  image_data text,
  image_mime text,
  origin text DEFAULT 'demo' NOT NULL,
  created_at integer
);
CREATE TABLE IF NOT EXISTS substances (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  name text NOT NULL,
  substance_class text,
  cas_number text,
  description text,
  origin text DEFAULT 'demo' NOT NULL
);
CREATE TABLE IF NOT EXISTS material_types (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  name text NOT NULL,
  kind text DEFAULT 'other' NOT NULL,
  measure_unit text DEFAULT 'percent' NOT NULL,
  description text
);
CREATE TABLE IF NOT EXISTS suppliers (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  name text NOT NULL,
  inn text,
  contact_person text,
  contact text,
  address text,
  notes text,
  origin text DEFAULT 'demo' NOT NULL,
  created_at integer
);
CREATE TABLE IF NOT EXISTS raw_materials (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  plant_id integer NOT NULL REFERENCES plants(id) ON DELETE RESTRICT,
  material_type_id integer NOT NULL REFERENCES material_types(id) ON DELETE RESTRICT,
  name text NOT NULL,
  supplier_id integer REFERENCES suppliers(id) ON DELETE SET NULL,
  supplier text,
  description text,
  batch_number text,
  produced_at integer,
  assay_method text,
  origin text DEFAULT 'demo' NOT NULL,
  created_at integer
);
CREATE TABLE IF NOT EXISTS raw_material_substances (
  raw_material_id integer NOT NULL REFERENCES raw_materials(id) ON DELETE CASCADE,
  substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  content_percent real NOT NULL,
  PRIMARY KEY (raw_material_id, substance_id)
);
CREATE TABLE IF NOT EXISTS plant_sources (
  plant_id integer NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  share real,
  PRIMARY KEY (plant_id, substance_id)
);
CREATE TABLE IF NOT EXISTS users (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  login text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  role text DEFAULT 'developer' NOT NULL,
  status text DEFAULT 'active' NOT NULL,
  created_at integer,
  last_login_at integer
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY NOT NULL,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at integer NOT NULL,
  expires_at integer NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  user_id integer REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  details text,
  created_at integer NOT NULL
);
CREATE TABLE IF NOT EXISTS substance_effects (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  name text NOT NULL,
  rank text NOT NULL
);
CREATE TABLE IF NOT EXISTS regulations (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  code text NOT NULL,
  title text,
  kind text DEFAULT 'other' NOT NULL
);
CREATE TABLE IF NOT EXISTS regulation_limits (
  regulation_id integer NOT NULL REFERENCES regulations(id) ON DELETE CASCADE,
  substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  min_mg real NOT NULL,
  max_mg real NOT NULL,
  standard_percent real,
  article text,
  note text,
  PRIMARY KEY (regulation_id, substance_id)
);
CREATE TABLE IF NOT EXISTS dose_references (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  plant_id integer NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  min_mg real NOT NULL,
  max_mg real NOT NULL,
  standard_percent real,
  regulation_id integer REFERENCES regulations(id) ON DELETE SET NULL,
  source text DEFAULT 'demo' NOT NULL,
  confidence text DEFAULT 'low' NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  name text NOT NULL,
  kind text DEFAULT 'supplement' NOT NULL,
  dosage_form text,
  description text,
  created_at integer
);
CREATE TABLE IF NOT EXISTS recipe_versions (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  version integer NOT NULL,
  status text DEFAULT 'fixed' NOT NULL,
  note text,
  created_at integer
);
CREATE TABLE IF NOT EXISTS recipe_items (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  version_id integer NOT NULL REFERENCES recipe_versions(id) ON DELETE CASCADE,
  raw_material_id integer NOT NULL REFERENCES raw_materials(id) ON DELETE RESTRICT,
  mass_mg real NOT NULL
);
CREATE TABLE IF NOT EXISTS recipe_analyses (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  version_id integer NOT NULL REFERENCES recipe_versions(id) ON DELETE CASCADE,
  score integer NOT NULL,
  doses_json text NOT NULL,
  findings_json text NOT NULL,
  created_at integer
);
CREATE TABLE IF NOT EXISTS rules (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  type text NOT NULL,
  a_substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  b_substance_id integer NOT NULL REFERENCES substances(id) ON DELETE CASCADE,
  note text NOT NULL,
  source text DEFAULT 'demo' NOT NULL,
  confidence text DEFAULT 'low' NOT NULL
);
`);

// --- очистка ---
await client.executeMultiple(`
DELETE FROM audit_log;
DELETE FROM sessions;
DELETE FROM users;
DELETE FROM recipe_analyses;
DELETE FROM recipe_items;
DELETE FROM recipe_versions;
DELETE FROM products;
DELETE FROM rules;
DELETE FROM dose_references;
DELETE FROM regulation_limits;
DELETE FROM regulations;
DELETE FROM raw_material_substances;
DELETE FROM raw_materials;
DELETE FROM suppliers;
DELETE FROM material_types;
DELETE FROM substance_effects;
DELETE FROM substances;
DELETE FROM plants;
`);

type PlantSeed = {
  latin: string;
  ru: string;
  family: string;
  description: string;
  imageUrl: string;
  /** Состав справочный: типичное содержание в сырье данного растения */
  substances: { name: string; share: number }[];
};

const PLANTS: PlantSeed[] = [
  {
    latin: 'Mentha piperita',
    ru: 'Мята перечная',
    family: 'Яснотковые (Lamiaceae)',
    description:
      'Многолетнее травянистое растение. Листья и трава содержат эфирное масло ' +
      'с преобладанием ментола; применяется как источник мятного масла.',
    imageUrl: '/plants/mentha.jpg',
    substances: [{ name: 'Ментол', share: 2.5 }, { name: 'Розмариновая кислота', share: 0.8 }],
  },
  {
    latin: 'Melissa officinalis',
    ru: 'Мелисса лекарственная',
    family: 'Яснотковые (Lamiaceae)',
    description:
      'Травянистое растение с лимонным ароматом. Содержит цитраль и цитронеллаль, ' +
      'используется в успокоительных сборах.',
    imageUrl: '/plants/melissa.jpg',
    substances: [{ name: 'Цитраль', share: 1.2 }, { name: 'Розмариновая кислота', share: 1.5 }],
  },
  {
    latin: 'Calendula officinalis',
    ru: 'Календула лекарственная',
    family: 'Астровые (Asteraceae)',
    description:
      'Однолетнее растение, цветки которого богаты каротиноидами и тритерпеновыми ' +
      'сапонинами (олеаноловая кислота).',
    imageUrl: '/plants/calendula.jpg',
    substances: [{ name: 'Олеаноловая кислота', share: 2.0 }, { name: 'Лютеин', share: 0.3 }],
  },
  {
    latin: 'Chamaenerion angustifolium',
    ru: 'Иван-чай',
    family: 'Кипрейные (Onagraceae)',
    description:
      'Многолетнее растение; листья содержат танины, флавоноиды и органические кислоты. ' +
      'Традиционное сырьё для травяных напитков.',
    imageUrl: '/plants/ivan-chai.jpg',
    substances: [{ name: 'Танины', share: 12.0 }, { name: 'Розмариновая кислота', share: 0.6 }],
  },
  {
    latin: 'Thymus vulgaris',
    ru: 'Чабрец (тимьян обыкновенный)',
    family: 'Яснотковые (Lamiaceae)',
    description:
      'Полукустарничек с эфирным маслом на основе тимола. Используется как источник ' +
      'тимола и карвакрола.',
    imageUrl: '/plants/thymus.jpg',
    substances: [{ name: 'Тимол', share: 3.0 }, { name: 'Розмариновая кислота', share: 1.0 }],
  },
  // Растения ниже добавлены, чтобы у каждого соединения демо-набора был
  // растение-источник (раздел 4.2.2 ТЗ). Соответствие «вещество ← растение»
  // взято по литературным данным о содержании вторичных метаболитов.
  {
    latin: 'Curcuma longa',
    ru: 'Куркума длинная',
    family: 'Имбирные (Zingiberaceae)',
    description:
      'Многолетнее травянистое растение, корневище которого содержит куркуминоиды ' +
      'с противовоспалительным действием.',
    imageUrl: '/plants/curcuma.jpg',
    substances: [{ name: 'Куркумин', share: 3.0 }],
  },
  {
    latin: 'Camellia sinensis',
    ru: 'Чай китайский',
    family: 'Чайные (Theaceae)',
    description:
      'Вечнозелёное растение; листья богаты катехинами и флавоноидами (кверцетин).',
    imageUrl: '/plants/camellia.jpg',
    substances: [
      { name: 'Катехины', share: 15.0 },
      { name: 'Кверцетин', share: 0.5 },
    ],
  },
  {
    latin: 'Glycyrrhiza glabra',
    ru: 'Солодка голая',
    family: 'Бобовые (Fabaceae)',
    description:
      'Корневище содержит тритерпеновые сапонины (глицирризин) и флавоноиды; ' +
      'традиционное отхаркивающее сырьё.',
    imageUrl: '/plants/glycyrrhiza.jpg',
    substances: [{ name: 'Сапонины тритерпеновые', share: 6.0 }],
  },
  {
    latin: 'Piper nigrum',
    ru: 'Перец чёрный',
    family: 'Перечные (Piperaceae)',
    description:
      'Плоды содержат алкалоид пиперин, повышающий биодоступность других соединений.',
    imageUrl: '/plants/piper.jpg',
    substances: [{ name: 'Пиперин', share: 5.0 }],
  },
  {
    latin: 'Silybum marianum',
    ru: 'Расторопша пятнистая',
    family: 'Астровые (Asteraceae)',
    description:
      'Плоды содержат силимарин и флавоноиды (кверцетин); гепатопротекторное сырьё.',
    imageUrl: '/plants/silybum.jpg',
    substances: [{ name: 'Кверцетин', share: 0.8 }],
  },
];

type SubstanceSeed = {
  name: string;
  substanceClass: string;
  cas: string;
  description: string;
  dose: { min: number; max: number; standard: number };
  effects: { name: string; rank: 'main' | 'additional' }[];
};

const SUBSTANCES: SubstanceSeed[] = [
  {
    name: 'Ментол',
    substanceClass: 'Терпеноид',
    cas: '2216-51-5',
    description: 'Основной компонент мятного масла.',
    dose: { min: 50, max: 150, standard: 5 },
    effects: [
      { name: 'Местнораздражающее и отвлекающее', rank: 'main' },
      { name: 'Рефлекторное сосудорасширяющее', rank: 'main' },
      { name: 'Успокаивающее (рефлекторное)', rank: 'main' },
      { name: 'Местноанестезирующее (слабое)', rank: 'additional' },
      { name: 'Антисептическое', rank: 'additional' },
    ],
  },
  {
    name: 'Цитраль',
    substanceClass: 'Терпеноид',
    cas: '5392-40-5',
    description: 'Альдегид, придающий мелиссе лимонный запах.',
    dose: { min: 5, max: 20, standard: 1 },
    effects: [
      { name: 'Успокаивающее', rank: 'main' },
      { name: 'Спазмолитическое', rank: 'main' },
      { name: 'Противовоспалительное', rank: 'additional' },
      { name: 'Антибактериальное', rank: 'additional' },
    ],
  },
  {
    name: 'Розмариновая кислота',
    substanceClass: 'Фенолкарбоновая кислота',
    cas: '20283-92-5',
    description: 'Полифенол, распространённый в травянистых растениях.',
    dose: { min: 20, max: 60, standard: 2 },
    effects: [
      { name: 'Антиоксидантное', rank: 'main' },
      { name: 'Противовоспалительное', rank: 'main' },
      { name: 'Желчегонное', rank: 'additional' },
      { name: 'Противовирусное', rank: 'additional' },
    ],
  },
  {
    name: 'Олеаноловая кислота',
    substanceClass: 'Тритерпеноид',
    cas: '508-02-1',
    description: 'Тритерпеновый сапонин из цветков календулы.',
    dose: { min: 10, max: 50, standard: 2 },
    effects: [
      { name: 'Гепатопротекторное', rank: 'main' },
      { name: 'Противовоспалительное', rank: 'main' },
      { name: 'Антиоксидантное', rank: 'main' },
      { name: 'Гипогликемическое', rank: 'additional' },
      { name: 'Гиполипидемическое', rank: 'additional' },
      { name: 'Антимикробное', rank: 'additional' },
    ],
  },
  {
    name: 'Лютеин',
    substanceClass: 'Каротиноид',
    cas: '127-40-2',
    description: 'Каротиноид, обусловливающий жёлто-оранжевый цвет цветков.',
    dose: { min: 2, max: 10, standard: 0.5 },
    effects: [
      { name: 'Антиоксидантное', rank: 'main' },
      { name: 'Защита сетчатки глаза', rank: 'additional' },
    ],
  },
  {
    name: 'Танины',
    substanceClass: 'Дубильные вещества',
    cas: '1401-55-4',
    description: 'Полифенольные соединения с вяжущим действием.',
    dose: { min: 30, max: 150, standard: 10 },
    effects: [
      { name: 'Вяжущее', rank: 'main' },
      { name: 'Противовоспалительное', rank: 'main' },
      { name: 'Антиоксидантное', rank: 'additional' },
      { name: 'Противодиарейное', rank: 'additional' },
    ],
  },
  {
    name: 'Тимол',
    substanceClass: 'Терпеноид',
    cas: '89-83-8',
    description: 'Основной компонент эфирного масла чабреца.',
    dose: { min: 10, max: 40, standard: 1.5 },
    effects: [
      { name: 'Антисептическое', rank: 'main' },
      { name: 'Отхаркивающее', rank: 'main' },
      { name: 'Противовоспалительное', rank: 'additional' },
      { name: 'Спазмолитическое', rank: 'additional' },
    ],
  },
  {
    name: 'Кверцетин',
    substanceClass: 'Флавоноид',
    cas: '117-39-5',
    description: 'Флавоноид с антиоксидантными свойствами.',
    dose: { min: 20, max: 100, standard: 3 },
    effects: [
      { name: 'Антиоксидантное', rank: 'main' },
      { name: 'Капилляропротекторное', rank: 'main' },
      { name: 'Противовоспалительное', rank: 'additional' },
    ],
  },
  {
    name: 'Куркумин',
    substanceClass: 'Полифенол',
    cas: '458-37-7',
    description: 'Полифенол куркумы (применяется в рецептурах как компонент).',
    dose: { min: 50, max: 200, standard: 5 },
    effects: [
      { name: 'Противовоспалительное', rank: 'main' },
      { name: 'Антиоксидантное', rank: 'main' },
      { name: 'Желчегонное', rank: 'additional' },
    ],
  },
  {
    name: 'Пиперин',
    substanceClass: 'Алкалоид',
    cas: '94-62-2',
    description: 'Алкалоид перца, повышающий биодоступность полифенолов.',
    dose: { min: 2, max: 10, standard: 0.3 },
    effects: [
      { name: 'Усиление всасывания', rank: 'main' },
      { name: 'Системное сосудорасширяющее', rank: 'additional' },
    ],
  },
  {
    name: 'Катехины',
    substanceClass: 'Флавоноид',
    cas: '154-23-4',
    description: 'Полифенолы чая и травяных напитков.',
    dose: { min: 30, max: 200, standard: 4 },
    effects: [
      { name: 'Антиоксидантное', rank: 'main' },
      { name: 'Вяжущее', rank: 'additional' },
    ],
  },
  {
    name: 'Сапонины тритерпеновые',
    substanceClass: 'Сапонин',
    cas: '8047-15-2',
    description: 'Поверхностно-активные гликозиды растительного происхождения.',
    dose: { min: 10, max: 60, standard: 2 },
    effects: [
      { name: 'Отхаркивающее', rank: 'main' },
      { name: 'Иммуномодулирующее', rank: 'additional' },
    ],
  },
];

// --- справочник нормативных документов ---
const REGULATIONS: { code: string; title: string; kind: string }[] = [
  { code: 'ГОСТ 33222-2015', title: 'Пищевая продукция. Методы контроля', kind: 'gost' },
  { code: 'ТР ТС 021/2011', title: 'О безопасности пищевой продукции', kind: 'tr-ts' },
  { code: 'ГФ XIV', title: 'Государственная фармакопея РФ, XIV издание', kind: 'pharmacopoeia' },
  { code: 'демо-источник', title: 'Иллюстративные данные курсового проекта', kind: 'other' },
];
const regulationId = new Map<string, number>();
for (const reg of REGULATIONS) {
  const r = await client.execute({
    sql: 'INSERT INTO regulations (code, title, kind) VALUES (?, ?, ?)',
    args: [reg.code, reg.title, reg.kind],
  });
  regulationId.set(reg.code, Number(r.lastInsertRowid));
}

// --- вставка ---
const plantId = new Map<string, number>();
for (const p of PLANTS) {
  const r = await client.execute({
    sql: `INSERT INTO plants (latin_name, ru_name, family, description, image_url, origin)
          VALUES (?, ?, ?, ?, ?, 'demo')`,
    args: [p.latin, p.ru, p.family, p.description, p.imageUrl],
  });
  plantId.set(p.ru, Number(r.lastInsertRowid));
}

const subId = new Map<string, number>();
for (const s of SUBSTANCES) {
  const r = await client.execute({
    sql: `INSERT INTO substances (name, substance_class, cas_number, description, origin)
          VALUES (?, ?, ?, ?, 'demo')`,
    args: [s.name, s.substanceClass, s.cas, s.description],
  });
  subId.set(s.name, Number(r.lastInsertRowid));
  for (const e of s.effects) {
    await client.execute({
      sql: 'INSERT INTO substance_effects (substance_id, name, rank) VALUES (?, ?, ?)',
      args: [subId.get(s.name), e.name, e.rank],
    });
  }
}

// Состав хранится у партий сырья (см. ниже), а не у растения:
// содержание активных веществ зависит от вида сырья и партии.
//
// Но связь «соединение ← растение-источник» (раздел 4.2.2 ТЗ) фиксируется
// отдельно в `plant_sources` из поля `substances` карточки растения:
// состав партии меняется от заготовки к заготовке, а источник вещества —
// ботаническая характеристика растения.
for (const p of PLANTS) {
  const pid = plantId.get(p.ru);
  for (const item of p.substances) {
    const sid = subId.get(item.name);
    if (!pid || !sid) {
      throw new Error(`Импорт: у растения «${p.ru}» нет соединения «${item.name}»`);
    }
    await client.execute({
      sql: 'INSERT INTO plant_sources (plant_id, substance_id, share) VALUES (?, ?, ?)',
      args: [pid, sid, item.share],
    });
  }
}

// --- виды сырья ---
// Одно растение даёт разное сырьё, и концентрация действующих веществ в нём
// сильно отличается: сухая трава ≈ единицы процентов, настойка — доли процента,
// сухой экстракт — десятки процентов.
type MaterialTypeSeed = { name: string; kind: string; unit: string; description: string };

const MATERIAL_TYPES: MaterialTypeSeed[] = [
  { name: 'Сухая трава', kind: 'dry', unit: 'percent', description: 'Измельчённое высушенное сырьё' },
  { name: 'Сухие листья', kind: 'dry', unit: 'percent', description: 'Высушенные листья' },
  { name: 'Цветы', kind: 'dry', unit: 'percent', description: 'Высушенные соцветия' },
  { name: 'Настойка', kind: 'liquid', unit: 'mg-per-ml', description: 'Спиртовое извлечение' },
  { name: 'Экстракт сухой', kind: 'extract', unit: 'percent', description: 'Концентрированное извлечение' },
  { name: 'Эфирное масло', kind: 'oil', unit: 'percent', description: 'Дистилляция водяным паром' },
  { name: 'Концентрат', kind: 'concentrate', unit: 'percent', description: 'Стандартизованный концентрат' },
];

const materialTypeId = new Map<string, number>();
for (const mt of MATERIAL_TYPES) {
  const r = await client.execute({
    sql: 'INSERT INTO material_types (name, kind, measure_unit, description) VALUES (?, ?, ?, ?)',
    args: [mt.name, mt.kind, mt.unit, mt.description],
  });
  materialTypeId.set(mt.name, Number(r.lastInsertRowid));
}

// --- партии сырья ---
// Концентрацию указывает пользователь по паспорту партии — она плавает.
type MaterialSeed = {
  plant: string;
  type: string;
  name: string;
  supplier: string;
  batch: string;
  assay: string;
  /** время производства партии, мс с 1970 (SQLite integer) — для фильтра по дате */
  producedAt: number;
  /** содержание относительно справочного состава растения (множитель) */
  multiplier: number;
};

const RAW_MATERIALS: MaterialSeed[] = [
  // Мята: ментол в траве 2.5 %, в экстракте в разы выше
  {
    plant: 'Мята перечная',
    type: 'Сухая трава',
    name: 'Мята перечная — трава, партия 02-2026',
    supplier: 'ООО «Фитосырьё»',
    batch: '02-2026',
    producedAt: Date.UTC(2026, 1, 10),
    assay: 'По паспорту поставщика',
    multiplier: 1,
  },
  {
    plant: 'Мята перечная',
    type: 'Экстракт сухой',
    name: 'Мята перечная — экстракт сухой, партия EX-14',
    supplier: 'ООО «Биоэкстракт»',
    batch: 'EX-14',
    producedAt: Date.UTC(2026, 3, 2),
    assay: 'ВЭЖХ',
    multiplier: 8,
  },
  {
    plant: 'Мята перечная',
    type: 'Эфирное масло',
    name: 'Мята перечная — масло эфирное',
    supplier: 'ООО «Биоэкстракт»',
    batch: 'ME-03',
    producedAt: Date.UTC(2026, 4, 15),
    assay: 'ГХ',
    multiplier: 30,
  },
  // Мелисса
  {
    plant: 'Мелисса лекарственная',
    type: 'Сухая трава',
    name: 'Мелисса — трава, партия 07-2026',
    supplier: 'ООО «Фитосырьё»',
    batch: '07-2026',
    producedAt: Date.UTC(2026, 6, 8),
    assay: 'Титриметрия',
    multiplier: 1,
  },
  {
    plant: 'Мелисса лекарственная',
    type: 'Настойка',
    name: 'Мелисса — настойка 1:5',
    supplier: 'ООО «Фитосырьё»',
    batch: 'НТ-21',
    producedAt: Date.UTC(2026, 5, 20),
    assay: 'ВЭЖХ',
    multiplier: 0.4,
  },
  // Календула
  {
    plant: 'Календула лекарственная',
    type: 'Цветы',
    name: 'Календула — цветы, партия 11-2026',
    supplier: 'АО «Лекарственные травы»',
    batch: '11-2026',
    producedAt: Date.UTC(2026, 10, 5),
    assay: 'По паспорту поставщика',
    multiplier: 1,
  },
  {
    plant: 'Календула лекарственная',
    type: 'Экстракт сухой',
    name: 'Календула — экстракт сухой',
    supplier: 'ООО «Биоэкстракт»',
    batch: 'EX-22',
    producedAt: Date.UTC(2026, 7, 12),
    assay: 'ВЭЖХ',
    multiplier: 6,
  },
  // Иван-чай
  {
    plant: 'Иван-чай',
    type: 'Сухие листья',
    name: 'Иван-чай — лист, партия 05-2026',
    supplier: 'КФХ «Таёжный сбор»',
    batch: '05-2026',
    producedAt: Date.UTC(2026, 4, 21),
    assay: 'Титриметрия',
    multiplier: 1,
  },
  // Чабрец
  {
    plant: 'Чабрец (тимьян обыкновенный)',
    type: 'Сухая трава',
    name: 'Чабрец — трава, партия 03-2026',
    supplier: 'ООО «Фитосырьё»',
    batch: '03-2026',
    producedAt: Date.UTC(2026, 2, 14),
    assay: 'По паспорту поставщика',
    multiplier: 1,
  },
  {
    plant: 'Чабрец (тимьян обыкновенный)',
    type: 'Эфирное масло',
    name: 'Чабрец — масло эфирное',
    supplier: 'ООО «Биоэкстракт»',
    batch: 'ME-09',
    producedAt: Date.UTC(2026, 8, 1),
    assay: 'ГХ',
    multiplier: 25,
  },
];

// --- поставщики: справочник организаций, на которые ссылаются партии ---
const SUPPLIERS: {
  name: string;
  inn: string;
  contactPerson: string;
  contact: string;
  address: string;
  notes: string;
}[] = [
  {
    name: 'ООО «Фитосырьё»',
    inn: '7701234567',
    contactPerson: 'Смирнова А. В.',
    contact: '+7 (495) 123-45-67',
    address: 'г. Москва',
    notes: 'Сухое сырьё и настойки, сроки поставки 5–7 дней.',
  },
  {
    name: 'ООО «Биоэкстракт»',
    inn: '7802345678',
    contactPerson: 'Ковалёв Д. С.',
    contact: '+7 (812) 234-56-78',
    address: 'г. Санкт-Петербург',
    notes: 'Экстракты и эфирные масла, стандартизованные по содержанию.',
  },
  {
    name: 'АО «Лекарственные травы»',
    inn: '5003456789',
    contactPerson: 'Орлова Е. И.',
    contact: '+7 (496) 345-67-89',
    address: 'Московская область',
    notes: 'Сырьё с паспортами качества по фармакопее.',
  },
  {
    name: 'КФХ «Таёжный сбор»',
    inn: '3804567890',
    contactPerson: 'Петров И. Н.',
    contact: '+7 (3952) 456-78-90',
    address: 'Иркутская область',
    notes: 'Дикорастущее сырьё, малые партии, ручной сбор.',
  },
];

const supplierId = new Map<string, number>();
for (const s of SUPPLIERS) {
  const r = await client.execute({
    sql: `INSERT INTO suppliers (name, inn, contact_person, contact, address, notes, origin)
          VALUES (?, ?, ?, ?, ?, ?, 'demo')`,
    args: [s.name, s.inn, s.contactPerson, s.contact, s.address, s.notes],
  });
  supplierId.set(s.name, Number(r.lastInsertRowid));
}

for (const rm of RAW_MATERIALS) {
  const pid = plantId.get(rm.plant);
  const tid = materialTypeId.get(rm.type);
  if (!pid || !tid) {
    console.warn('пропуск сырья: не найдено', rm.plant, rm.type);
    continue;
  }
  const r = await client.execute({
    sql: `INSERT INTO raw_materials
            (plant_id, material_type_id, name, supplier_id, supplier, batch_number, assay_method, produced_at, origin)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'demo')`,
    args: [
      pid,
      tid,
      rm.name,
      supplierId.get(rm.supplier) ?? null,
      rm.supplier,
      rm.batch,
      rm.assay,
      rm.producedAt,
    ],
  });
  const rawId = Number(r.lastInsertRowid);

  // состав партии = справочный состав растения × множитель сырья
  const plant = PLANTS.find((p) => p.ru === rm.plant);
  for (const s of plant?.substances ?? []) {
    const sid = subId.get(s.name);
    if (!sid) continue;
    const percent = Math.round(s.share * rm.multiplier * 100) / 100;
    await client.execute({
      sql: 'INSERT INTO raw_material_substances (raw_material_id, substance_id, content_percent) VALUES (?, ?, ?)',
      args: [rawId, sid, percent],
    });
  }
}

// --- нормы, установленные нормативными документами для веществ ---
// Справочные пределы документа. Проверяются только при формировании продукта
// (БАД или лекарственного средства), а не при добавлении растения или сырья.
// Числа иллюстративные (демо-набор), структура — под реальные ГОСТ/ТР ТС/ГФ.
type LimitSeed = {
  code: string;
  substance: string;
  min: number;
  max: number;
  standard?: number;
  article: string;
};

const LIMITS: LimitSeed[] = [
  { code: 'ГФ XIV', substance: 'Ментол', min: 50, max: 150, standard: 5, article: 'ФС.2.1.0001' },
  { code: 'ГФ XIV', substance: 'Тимол', min: 10, max: 40, standard: 1.5, article: 'ФС.2.1.0002' },
  { code: 'ГФ XIV', substance: 'Олеаноловая кислота', min: 10, max: 50, standard: 2, article: 'ФС.2.5.0011' },
  { code: 'ГФ XIV', substance: 'Танины', min: 30, max: 150, standard: 10, article: 'ОФС.1.5.3.0008' },
  { code: 'ГФ XIV', substance: 'Розмариновая кислота', min: 20, max: 60, standard: 2, article: 'ОФС.1.5.3.0012' },
  { code: 'ТР ТС 021/2011', substance: 'Ментол', min: 40, max: 120, standard: 4, article: 'Прил. 5, п. 2' },
  { code: 'ТР ТС 021/2011', substance: 'Цитраль', min: 5, max: 20, standard: 1, article: 'Прил. 5, п. 4' },
  { code: 'ТР ТС 021/2011', substance: 'Тимол', min: 8, max: 30, standard: 1, article: 'Прил. 5, п. 6' },
  { code: 'ТР ТС 021/2011', substance: 'Кверцетин', min: 20, max: 100, standard: 3, article: 'Прил. 5, п. 9' },
  { code: 'ТР ТС 021/2011', substance: 'Куркумин', min: 50, max: 200, standard: 5, article: 'Прил. 5, п. 11' },
  { code: 'ГОСТ 33222-2015', substance: 'Ментол', min: 45, max: 135, standard: 4.5, article: 'п. 5.3' },
  { code: 'ГОСТ 33222-2015', substance: 'Катехины', min: 30, max: 200, standard: 4, article: 'п. 5.5' },
];

for (const limit of LIMITS) {
  const rid = regulationId.get(limit.code);
  const sid = subId.get(limit.substance);
  if (!rid || !sid) {
    console.warn('пропуск нормы: не найдено', limit.code, limit.substance);
    continue;
  }
  await client.execute({
    sql: `INSERT OR REPLACE INTO regulation_limits
            (regulation_id, substance_id, min_mg, max_mg, standard_percent, article)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [rid, sid, limit.min, limit.max, limit.standard ?? null, limit.article],
  });
}

// --- нормы дозировок: привязаны к паре «растение + вещество» ---
// Одно вещество может входить в несколько растений (розмариновая кислота — в 4),
// поэтому норма заводится для каждого растения, где оно присутствует.
for (const plant of PLANTS) {
  const pid = plantId.get(plant.ru)!;
  for (const link of plant.substances) {
    const sid = subId.get(link.name);
    const catalog = SUBSTANCES.find((s) => s.name === link.name);
    if (!sid || !catalog) continue;
    await client.execute({
      sql: `INSERT INTO dose_references
              (plant_id, substance_id, min_mg, max_mg, standard_percent, regulation_id, source, confidence)
            VALUES (?, ?, ?, ?, ?, ?, 'demo', 'low')`,
      args: [
        pid,
        sid,
        catalog.dose.min,
        catalog.dose.max,
        catalog.dose.standard,
        regulationId.get('демо-источник') ?? null,
      ],
    });
  }
}

// --- правила взаимодействия (8) ---
const RULES: { type: string; a: string; b: string; note: string }[] = [
  {
    type: 'synergy',
    a: 'Куркумин',
    b: 'Пиперин',
    note: 'Пиперин повышает биодоступность куркумина (усиление всасывания).',
  },
  {
    type: 'synergy',
    a: 'Ментол',
    b: 'Тимол',
    note: 'Совместное антисептическое и отхаркивающее действие эфирных масел.',
  },
  {
    type: 'synergy',
    a: 'Олеаноловая кислота',
    b: 'Розмариновая кислота',
    note: 'Суммарный антиоксидантный и противовоспалительный эффект.',
  },
  {
    type: 'synergy',
    a: 'Цитраль',
    b: 'Ментол',
    note: 'Усиление успокаивающего и спазмолитического действия.',
  },
  {
    type: 'antagonism',
    a: 'Танины',
    b: 'Пиперин',
    note: 'Танины связывают алкалоиды, снижая их всасывание.',
  },
  {
    type: 'antagonism',
    a: 'Танины',
    b: 'Ментол',
    note: 'Танины частично ослабляют вкусовое и раздражающее действие ментола.',
  },
  {
    type: 'contraindication',
    a: 'Тимол',
    b: 'Ментол',
    note: 'Суммарная доза эфирных масел требует контроля: риск раздражения слизистых.',
  },
  {
    type: 'contraindication',
    a: 'Куркумин',
    b: 'Олеаноловая кислота',
    note: 'Оба компонента желчегонные: при совместном приёме повышенная нагрузка на желчевыводящие пути.',
  },
];

for (const r of RULES) {
  const a = subId.get(r.a);
  const b = subId.get(r.b);
  if (!a || !b) throw new Error(`Неизвестное соединение в правиле: ${r.a} / ${r.b}`);
  await client.execute({
    sql: 'INSERT INTO rules (type, a_substance_id, b_substance_id, note, source, confidence) VALUES (?, ?, ?, ?, ?, ?)',
    args: [r.type, a, b, r.note, 'demo', 'low'],
  });
}

// --- демонстрационные продукты (раздел 4.2.8–4.2.9 ТЗ) ---
// Зачем они нужны: пустой раздел «Продукты» не показывает ценность системы.
// На первом же экране должно быть видно готовый результат — рецептуру,
// расчёт, предупреждения и экспорт. Анализ считается тем же модулем,
// что и в интерфейсе (`lib/domain/dose.ts`), чтобы снимок соответствовал
// тому, что увидит пользователь.
const PRODUCTS: {
  name: string;
  kind: 'supplement' | 'medicine';
  dosageForm: string;
  description: string;
  version: number;
  note: string;
  /** партии и их масса в мг */
  items: { batch: string; massMg: number }[];
  /** дни назад от текущего момента — чтобы даты выглядели живыми */
  daysAgo: number;
}[] = [
  {
    name: 'Успокаивающий сбор «Вечерний»',
    kind: 'supplement',
    dosageForm: 'фильтр-пакеты',
    description:
      'Мягкое успокаивающее средство на основе мяты и мелиссы. ' +
      'Демонстрационная рецептура: показывает расчёт доз и накопление эффектов.',
    version: 1,
    note: 'Первая редакция',
    items: [
      { batch: 'Мята перечная — трава, партия 02-2026', massMg: 1200 },
      { batch: 'Мелисса — трава, партия 07-2026', massMg: 1400 },
    ],
    daysAgo: 21,
  },
  {
    name: 'Успокаивающий сбор «Вечерний»',
    kind: 'supplement',
    dosageForm: 'фильтр-пакеты',
    description:
      'Мягкое успокаивающее средство на основе мяты и мелиссы. ' +
      'Демонстрационная рецептура: показывает расчёт доз и накопление эффектов.',
    version: 2,
    note: 'Подобраны массы после автосбалансирования',
    items: [
      { batch: 'Мята перечная — трава, партия 02-2026', massMg: 1360 },
      { batch: 'Мелисса — трава, партия 07-2026', massMg: 1360 },
    ],
    daysAgo: 14,
  },
  {
    name: 'Противовоспалительный сбор «Календула-Мелисса»',
    kind: 'supplement',
    dosageForm: 'измельчённое сырьё',
    description:
      'Сбор для полосканий. Рецептура включает пару с противопоказанием — ' +
      'нужна, чтобы показать предупреждения о совместимости.',
    version: 1,
    note: 'Требует проверки экспертом',
    items: [
      { batch: 'Календула — цветы, партия 11-2026', massMg: 1500 },
      { batch: 'Мелисса — трава, партия 07-2026', massMg: 900 },
    ],
    daysAgo: 7,
  },
];

/** id партий по названию — для ссылок в рецептурах. */
const materialIdByBatch = new Map<string, number>();
{
  const rows = await client.execute('SELECT id, name FROM raw_materials');
  for (const r of rows.rows) materialIdByBatch.set(String(r.name), Number(r.id));
}

/** Состав партии в формате расчётного ядра (норма по паре «растение + вещество»). */
async function buildCalcRows(materialIds: number[]) {
  const result = await client.execute(`
    SELECT rm.id AS material_id, rm.plant_id, rms.substance_id, s.name AS substance_name,
           rms.content_percent, d.min_mg, d.max_mg
    FROM raw_materials rm
    JOIN raw_material_substances rms ON rms.raw_material_id = rm.id
    JOIN substances s ON s.id = rms.substance_id
    LEFT JOIN dose_references d ON d.plant_id = rm.plant_id AND d.substance_id = rms.substance_id
    ORDER BY rm.id
  `);

  return result.rows
    .filter((r) => materialIds.includes(Number(r.material_id)))
    .map((r) => ({
      materialId: Number(r.material_id),
      substanceId: Number(r.substance_id),
      substanceName: String(r.substance_name),
      contentPercent: Number(r.content_percent),
      minMg: r.min_mg === null ? null : Number(r.min_mg),
      maxMg: r.max_mg === null ? null : Number(r.max_mg),
    }));
}

const ruleRowsForCalc = (await client.execute('SELECT type, a_substance_id, b_substance_id, note, source FROM rules')).rows.map(
  (r) => ({
    type: String(r.type) as 'synergy' | 'antagonism' | 'contraindication',
    aSubstanceId: Number(r.a_substance_id),
    bSubstanceId: Number(r.b_substance_id),
    note: String(r.note),
    source: String(r.source),
  }),
);

const effectRowsForCalc = (await client.execute('SELECT substance_id, name, rank FROM substance_effects')).rows.map(
  (e) => ({
    substanceId: Number(e.substance_id),
    name: String(e.name),
    rank: String(e.rank) as 'main' | 'additional',
  }),
);

const { calculateDoses, checkCompatibility, calculateScore, findEffectAccumulation } = await import(
  '../lib/domain/dose'
);

const productIdByName = new Map<string, number>();

// Демонстрационные даты считаются от фиксированной точки, а не от текущего
// момента: иначе при каждом пересеве базы даты версий сдвигаются и перестают
// совпадать со скриншотами в пояснительной записке.
const DEMO_DATE_BASE = Date.UTC(2026, 10, 29, 12, 0, 0); // 29.11.2026 12:00 UTC

for (const p of PRODUCTS) {
  let productId = productIdByName.get(p.name);
  if (!productId) {
    const created = await client.execute({
      sql: 'INSERT INTO products (name, kind, dosage_form, description, created_at) VALUES (?, ?, ?, ?, ?)',
      args: [p.name, p.kind, p.dosageForm, p.description, DEMO_DATE_BASE - p.daysAgo * 86_400_000],
    });
    productId = Number(created.lastInsertRowid);
    productIdByName.set(p.name, productId);
  }

  const createdAt = DEMO_DATE_BASE - p.daysAgo * 86_400_000;

  const version = await client.execute({
    sql: 'INSERT INTO recipe_versions (product_id, version, status, note, created_at) VALUES (?, ?, ?, ?, ?)',
    args: [productId, p.version, 'fixed', p.note, createdAt],
  });
  const versionId = Number(version.lastInsertRowid);

  const items = p.items.map((i) => {
    const materialId = materialIdByBatch.get(i.batch);
    if (!materialId) throw new Error(`Демо-продукт: не найдена партия «${i.batch}»`);
    return { materialId, massMg: i.massMg };
  });

  for (const item of items) {
    await client.execute({
      sql: 'INSERT INTO recipe_items (version_id, raw_material_id, mass_mg) VALUES (?, ?, ?)',
      args: [versionId, item.materialId, item.massMg],
    });
  }

  // снимок анализа — тем же кодом, что и интерфейс
  const calcRows = await buildCalcRows(items.map((i) => i.materialId));
  const doses = calculateDoses(items, calcRows);
  const findings = checkCompatibility(doses, ruleRowsForCalc);
  const accumulations = findEffectAccumulation(doses, effectRowsForCalc);
  const score = calculateScore(doses, findings, accumulations);

  await client.execute({
    sql: `INSERT INTO recipe_analyses (version_id, score, doses_json, findings_json, created_at)
          VALUES (?, ?, ?, ?, ?)`,
    args: [
      versionId,
      score.score,
      JSON.stringify(doses),
      JSON.stringify({ findings, accumulations, breakdown: score.breakdown }),
      createdAt,
    ],
  });
}

// --- пользователи (раздел 4.2.11 ТЗ) ---
// Пароли демонстрационные и открыто опубликованы в README: это учебный
// проект на локальной машине. Пароли хранятся только как bcrypt-хеш.
// В рабочем окружении пароли задаются администратором при выдаче доступа.
const DEMO_PASSWORD = 'phyto2026';

const USERS: { login: string; displayName: string; role: 'developer' | 'expert' | 'admin' }[] = [
  { login: 'admin', displayName: 'Администратор системы', role: 'admin' },
  { login: 'expert', displayName: 'Эксперт-фитохимик', role: 'expert' },
  { login: 'technologist', displayName: 'Технолог рецептур', role: 'developer' },
];

for (const u of USERS) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await client.execute({
    sql: `INSERT INTO users (login, display_name, password_hash, role, status, created_at)
          VALUES (?, ?, ?, ?, 'active', ?)`,
    args: [u.login, u.displayName, passwordHash, u.role, Date.now()],
  });
}

const counts = await Promise.all(
  [
    'plants',
    'substances',
    'material_types',
    'raw_materials',
    'raw_material_substances',
    'substance_effects',
    'dose_references',
    'regulations',
    'regulation_limits',
    'rules',
    'products',
    'suppliers',
    'users',
  ].map(async (t) => {
    const r = await client.execute(`SELECT COUNT(*) AS n FROM ${t}`);
    return `${t}=${r.rows[0].n}`;
  }),
);
console.log('Seed OK:', counts.join(', '));
client.close();
