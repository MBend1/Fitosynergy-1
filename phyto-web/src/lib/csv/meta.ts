/**
 * Описание импортируемых таблиц (F-10 ТЗ).
 *
 * Модуль намеренно не помечен `server-only`: его читают и чистый валидатор
 * (`prepare.ts`), и клиентская страница импорта, чтобы показать шаблон
 * и подсказки. Поэтому здесь только типы и данные — без обращения к БД.
 */

export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'ref';

export type FieldMeta = {
  /** имя колонки в таблице (camelCase, как в схеме) */
  column: string;
  /** подпись для человека — она же заголовок в шаблоне CSV */
  label: string;
  type: FieldType;
  required?: boolean;
  /** для select — допустимые значения (машинное значение + подпись) */
  options?: { value: string; label: string }[];
  /** для ref — имя справочника из RefTable */
  ref?: RefTable;
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
};

/** Справочники, на которые могут ссылаться поля. */
export const REF_TABLES = [
  'plants',
  'substances',
  'material_types',
  'regulations',
  'raw_materials',
  'suppliers',
] as const;
export type RefTable = (typeof REF_TABLES)[number];

/**
 * Правила конкретной импортируемой таблицы.
 *
 * `keyColumns` — колонки, по которым запись считается той же самой.
 * Импорт таблиц с составным ключом (связки) выполняется по принципу
 * «обновить или добавить», поэтому повторная загрузка файла не создаёт
 * дублей, а исправленный файл заменяет значения.
 */
export type ImportTable = {
  /** имя таблицы в SQLite */
  table: string;
  /** подпись раздела, совпадает с подписью в `/admin` */
  label: string;
  description: string;
  /** колонки, задающие уникальность записи внутри таблицы */
  keyColumns: string[];
  fields: FieldMeta[];
  /** подпись записи для отчёта: по каким полям её узнать */
  titleColumn: string;
};

const PRODUCT_KIND: { value: string; label: string }[] = [
  { value: 'supplement', label: 'БАД' },
  { value: 'medicine', label: 'Лекарственное средство' },
];

const MEASURE_UNIT: { value: string; label: string }[] = [
  { value: 'percent', label: '%' },
  { value: 'mg-per-ml', label: 'мг/мл' },
];

const MATERIAL_KIND: { value: string; label: string }[] = [
  { value: 'dry', label: 'сухое' },
  { value: 'liquid', label: 'жидкое' },
  { value: 'extract', label: 'экстракт' },
  { value: 'concentrate', label: 'концентрат' },
  { value: 'oil', label: 'масло' },
  { value: 'other', label: 'прочее' },
];

const EFFECT_RANK: { value: string; label: string }[] = [
  { value: 'main', label: 'основной' },
  { value: 'additional', label: 'дополнительный' },
];

const RULE_TYPE: { value: string; label: string }[] = [
  { value: 'synergy', label: 'синергия' },
  { value: 'antagonism', label: 'антагонизм' },
  { value: 'contraindication', label: 'противопоказание' },
];

const CONFIDENCE: { value: string; label: string }[] = [
  { value: 'high', label: 'высокая' },
  { value: 'medium', label: 'средняя' },
  { value: 'low', label: 'низкая' },
];

/**
 * Таблицы, доступные для импорта, и порядок вкладок на странице.
 *
 * Порядок не случаен: сначала справочники, на которые ссылаются остальные,
 * потом то, что на них ссылается. Импорт по ссылке на ещё не добавленную
 * запись вернёт понятную ошибку, а не нарушение внешнего ключа.
 */
export const IMPORT_TABLES: ImportTable[] = [
  {
    table: 'suppliers',
    label: 'Поставщики',
    description: 'Справочник организаций. Импорт по ИНН или наименованию без дублей.',
    keyColumns: ['name'],
    titleColumn: 'name',
    fields: [
      { column: 'name', label: 'Наименование', type: 'text', required: true },
      { column: 'inn', label: 'ИНН', type: 'text', hint: '10 цифр у организации, 12 у ИП' },
      { column: 'contactPerson', label: 'Контактное лицо', type: 'text' },
      { column: 'contact', label: 'Телефон или e-mail', type: 'text' },
      { column: 'address', label: 'Адрес', type: 'text' },
      { column: 'notes', label: 'Примечание', type: 'textarea' },
    ],
  },
  {
    table: 'plants',
    label: 'Растения',
    description: 'Ботанический справочник. Совпадением считается латинское название.',
    keyColumns: ['latinName'],
    titleColumn: 'ruName',
    fields: [
      { column: 'ruName', label: 'Название', type: 'text', required: true },
      { column: 'latinName', label: 'Латинское название', type: 'text', required: true },
      {
        column: 'family',
        label: 'Семейство',
        type: 'text',
        placeholder: 'Яснотковые (Lamiaceae)',
      },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },
  {
    table: 'substances',
    label: 'Активные соединения',
    description: 'Вещества, по которым считаются дозы и проверяются нормативы.',
    keyColumns: ['name'],
    titleColumn: 'name',
    fields: [
      { column: 'name', label: 'Название', type: 'text', required: true },
      { column: 'substanceClass', label: 'Класс соединения', type: 'text' },
      { column: 'casNumber', label: 'CAS-номер', type: 'text', placeholder: '2216-51-5' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },
  {
    table: 'material_types',
    label: 'Виды сырья',
    description: 'Трава, настойка, экстракт, масло — от вида зависит и единица содержания.',
    keyColumns: ['name'],
    titleColumn: 'name',
    fields: [
      { column: 'name', label: 'Название', type: 'text', required: true },
      { column: 'kind', label: 'Тип', type: 'select', required: true, options: MATERIAL_KIND },
      { column: 'measureUnit', label: 'Единица', type: 'select', options: MEASURE_UNIT },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },
  {
    table: 'regulations',
    label: 'Нормативные документы',
    description: 'Основания для норм: ГОСТ, ТР ТС, фармакопейная статья.',
    keyColumns: ['code'],
    titleColumn: 'code',
    fields: [
      { column: 'code', label: 'Код документа', type: 'text', required: true, placeholder: 'ГОСТ 12345-2020' },
      { column: 'title', label: 'Название', type: 'text', required: true },
      {
        column: 'kind',
        label: 'Вид документа',
        type: 'select',
        options: [
          { value: 'gost', label: 'ГОСТ' },
          { value: 'tr-ts', label: 'ТР ТС' },
          { value: 'pharmacopoeia', label: 'фармакопея' },
          { value: 'guideline', label: 'методические указания' },
          { value: 'other', label: 'прочее' },
        ],
      },
    ],
  },
  {
    table: 'raw_materials',
    label: 'Сырьё (партии)',
    description: 'Партии заготовок. Растение, вид сырья и поставщик ищутся по названию.',
    keyColumns: ['name'],
    titleColumn: 'name',
    fields: [
      { column: 'name', label: 'Название партии', type: 'text', required: true },
      { column: 'plantId', label: 'Растение', type: 'ref', ref: 'plants', required: true },
      {
        column: 'materialTypeId',
        label: 'Вид сырья',
        type: 'ref',
        ref: 'material_types',
        required: true,
      },
      { column: 'supplierId', label: 'Поставщик', type: 'ref', ref: 'suppliers' },
      { column: 'batchNumber', label: 'Номер партии', type: 'text' },
      { column: 'assayMethod', label: 'Метод определения', type: 'text' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },
  {
    table: 'raw_material_substances',
    label: 'Состав сырья',
    description:
      'Концентрация веществ в партии — главные данные из паспорта. Пара «партия + вещество» уникальна.',
    keyColumns: ['rawMaterialId', 'substanceId'],
    titleColumn: 'rawMaterialId',
    fields: [
      {
        column: 'rawMaterialId',
        label: 'Партия сырья',
        type: 'ref',
        ref: 'raw_materials',
        required: true,
      },
      { column: 'substanceId', label: 'Соединение', type: 'ref', ref: 'substances', required: true },
      {
        column: 'contentPercent',
        label: 'Содержание, %',
        type: 'number',
        required: true,
        min: 0,
        max: 100,
        step: 0.01,
      },
    ],
  },
  {
    table: 'plant_sources',
    label: 'Источники соединений',
    description:
      'Растение-источник каждого соединения (раздел 4.2.2 ТЗ). Пара «растение + вещество» уникальна.',
    keyColumns: ['plantId', 'substanceId'],
    titleColumn: 'plantId',
    fields: [
      { column: 'plantId', label: 'Растение', type: 'ref', ref: 'plants', required: true },
      { column: 'substanceId', label: 'Соединение', type: 'ref', ref: 'substances', required: true },
      {
        column: 'share',
        label: 'Типичная доля, %',
        type: 'number',
        min: 0,
        max: 100,
        step: 0.01,
        hint: 'справочное содержание в сырье растения',
      },
    ],
  },
  {
    table: 'substance_effects',
    label: 'Эффекты',
    description: 'Фармакологическое действие соединений.',
    keyColumns: ['substanceId', 'name'],
    titleColumn: 'name',
    fields: [
      { column: 'substanceId', label: 'Соединение', type: 'ref', ref: 'substances', required: true },
      { column: 'name', label: 'Эффект', type: 'text', required: true },
      { column: 'rank', label: 'Значимость', type: 'select', required: true, options: EFFECT_RANK },
    ],
  },
  {
    table: 'regulation_limits',
    label: 'Нормы из документов',
    description: 'Пределы, установленные нормативным документом для вещества.',
    keyColumns: ['regulationId', 'substanceId'],
    titleColumn: 'regulationId',
    fields: [
      { column: 'regulationId', label: 'Документ', type: 'ref', ref: 'regulations', required: true },
      { column: 'substanceId', label: 'Соединение', type: 'ref', ref: 'substances', required: true },
      { column: 'minMg', label: 'Минимум, мг', type: 'number', required: true, min: 0, step: 0.1 },
      { column: 'maxMg', label: 'Максимум, мг', type: 'number', required: true, min: 0, step: 0.1 },
      { column: 'standardPercent', label: 'Стандарт, %', type: 'number', min: 0, max: 100, step: 0.01 },
      { column: 'article', label: 'Пункт документа', type: 'text' },
      { column: 'note', label: 'Примечание', type: 'textarea' },
    ],
  },
  {
    table: 'dose_references',
    label: 'Рекомендуемые дозировки',
    description:
      'Нормы для продукта по паре «растение + вещество». Меняются экспертом чаще всего.',
    keyColumns: ['plantId', 'substanceId'],
    titleColumn: 'plantId',
    fields: [
      { column: 'plantId', label: 'Растение', type: 'ref', ref: 'plants', required: true },
      { column: 'substanceId', label: 'Соединение', type: 'ref', ref: 'substances', required: true },
      { column: 'minMg', label: 'Минимум, мг', type: 'number', required: true, min: 0, step: 0.1 },
      { column: 'maxMg', label: 'Максимум, мг', type: 'number', required: true, min: 0, step: 0.1 },
      { column: 'standardPercent', label: 'Стандарт, %', type: 'number', min: 0, max: 100, step: 0.01 },
      {
        column: 'regulationId',
        label: 'Основание',
        type: 'ref',
        ref: 'regulations',
        hint: 'документ, из которого взята норма',
      },
      { column: 'source', label: 'Источник', type: 'text' },
      { column: 'confidence', label: 'Достоверность', type: 'select', options: CONFIDENCE },
    ],
  },
  {
    table: 'rules',
    label: 'Правила совместимости',
    description: 'Синергия, антагонизм и противопоказания между парами веществ.',
    keyColumns: ['type', 'aSubstanceId', 'bSubstanceId'],
    titleColumn: 'note',
    fields: [
      { column: 'type', label: 'Тип взаимодействия', type: 'select', required: true, options: RULE_TYPE },
      { column: 'aSubstanceId', label: 'Соединение А', type: 'ref', ref: 'substances', required: true },
      { column: 'bSubstanceId', label: 'Соединение Б', type: 'ref', ref: 'substances', required: true },
      { column: 'note', label: 'Пояснение', type: 'textarea', required: true },
      { column: 'source', label: 'Источник', type: 'text' },
      { column: 'confidence', label: 'Достоверность', type: 'select', options: CONFIDENCE },
    ],
  },
  {
    table: 'products',
    label: 'Продукты',
    description: 'Карточки БАД и лекарственных средств. Версии рецептур импорту не подлежат.',
    keyColumns: ['name'],
    titleColumn: 'name',
    fields: [
      { column: 'name', label: 'Название', type: 'text', required: true },
      { column: 'kind', label: 'Тип', type: 'select', required: true, options: PRODUCT_KIND },
      { column: 'dosageForm', label: 'Форма выпуска', type: 'text' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },
];

/** Поиск правил импорта по имени таблицы. */
export function getImportTable(table: string): ImportTable | null {
  return IMPORT_TABLES.find((t) => t.table === table) ?? null;
}

/** Пример значений для шаблона — по одному образцу на таблицу. */
const SAMPLE: Record<string, string[]> = {
  suppliers: [
    'ООО «Ромашка-Фито»',
    '7701234567',
    'Иванова А. П.',
    '+7 (495) 000-00-00',
    'г. Москва',
    'Поставки травяного сырья',
  ],
  plants: [
    'Мята перечная',
    'Mentha × piperita L.',
    'Яснотковые (Lamiaceae)',
    'Многолетнее травянистое растение',
  ],
  substances: ['Ментол', 'Терпеноид', '2216-51-5', 'Основной компонент эфирного масла мяты'],
  material_types: ['Сухая трава', 'сухое', '%', 'Измельчённое высушенное сырьё'],
  regulations: ['ГОСТ 33222-2015', 'Сахар белый', 'ГОСТ'],
  raw_materials: [
    'Мята перечная — трава, партия 12-2026',
    'Мята перечная',
    'Сухая трава',
    'ООО «Ромашка-Фито»',
    '12-2026',
    'ВЭЖХ',
    'Паспорт партии',
  ],
  raw_material_substances: ['Мята перечная — трава, партия 12-2026', 'Ментол', '2,4'],
  plant_sources: ['Мята перечная', 'Ментол', '2,5'],
  substance_effects: ['Ментол', 'Антисептическое', 'дополнительный'],
  regulation_limits: ['ГОСТ 33222-2015', 'Ментол', '30', '60', '0,1', 'п. 4.2', 'Демонстрационная норма'],
  dose_references: [
    'Мята перечная',
    'Ментол',
    '30',
    '60',
    '0,1',
    'ГОСТ 33222-2015',
    'ГФ XIV',
    'средняя',
  ],
  rules: ['антагонизм', 'Ментол', 'Танины', 'Танины связывают терпеноиды', 'обзор', 'низкая'],
  products: ['Успокаивающий сбор «Лесной»', 'БАД', 'капсулы', 'Комплекс для сна'],
};

/**
 * Шаблон CSV для таблицы: заголовок из подписей полей и одна строка-образец.
 * Разделитель — «;», как в выгрузке Excel для русской локали.
 */
export function buildTemplate(spec: ImportTable): string {
  const header = spec.fields.map((f) => f.label).join(';');
  const sample = (SAMPLE[spec.table] ?? spec.fields.map(() => '')).map(csvCell).join(';');
  return `${header}\r\n${sample}\r\n`;
}

/** Экранирование по RFC 4180 — то же правило, что и в экспорте продукта. */
function csvCell(value: string): string {
  return /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
