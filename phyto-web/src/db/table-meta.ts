import 'server-only';

/**
 * Метаданные таблиц для редактирования из раздела «Данные».
 *
 * Каждое поле описывает тип ввода, обязательность и — для ссылок —
 * справочник, из которого выбирается значение. Список намеренно составлен
 * вручную, а не выведен из схемы: часть колонок служебная (id, создание)
 * и редактировать их из интерфейса нельзя.
 */

export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'ref';

export type FieldMeta = {
  /** имя колонки в таблице */
  column: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** для select — допустимые значения */
  options?: { value: string; label: string }[];
  /** для ref — имя справочника из REF_TABLES */
  ref?: string;
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
};

export type TableMeta = {
  key: string;
  label: string;
  /** таблица доступна для создания/удаления (у связок только правка) */
  editable: boolean;
  deletable: boolean;
  fields: FieldMeta[];
  /**
   * Колонки первичного ключа. У большинства таблиц это ['id'],
   * у связок — составной ключ из двух ссылок (без отдельного id).
   */
  pk?: string[];
};

export const REF_TABLES = [
  'plants',
  'substances',
  'material_types',
  'regulations',
  'raw_materials',
] as const;
export type RefTable = (typeof REF_TABLES)[number];

export const TABLE_META: Record<string, TableMeta> = {
  suppliers: {
    key: 'suppliers',
    label: 'Поставщики',
    editable: true,
    deletable: true,
    fields: [
      { column: 'name', label: 'Наименование', type: 'text', required: true },
      { column: 'inn', label: 'ИНН', type: 'text', hint: '10 цифр у организации, 12 у ИП' },
      { column: 'contactPerson', label: 'Контактное лицо', type: 'text' },
      { column: 'contact', label: 'Телефон или e-mail', type: 'text' },
      { column: 'address', label: 'Адрес', type: 'text' },
      { column: 'notes', label: 'Примечание', type: 'textarea' },
    ],
  },

  plants: {
    key: 'plants',
    label: 'Растения',
    editable: true,
    deletable: true,
    fields: [
      { column: 'ruName', label: 'Название', type: 'text', required: true },
      { column: 'latinName', label: 'Латинское название', type: 'text', required: true },
      { column: 'family', label: 'Семейство', type: 'text', placeholder: 'Яснотковые (Lamiaceae)' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },

  substances: {
    key: 'substances',
    label: 'Активные соединения',
    editable: true,
    deletable: true,
    fields: [
      { column: 'name', label: 'Название', type: 'text', required: true },
      { column: 'substanceClass', label: 'Класс соединения', type: 'text' },
      { column: 'casNumber', label: 'CAS-номер', type: 'text', placeholder: '2216-51-5' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },

  material_types: {
    key: 'material_types',
    label: 'Виды сырья',
    editable: true,
    deletable: true,
    fields: [
      { column: 'name', label: 'Название', type: 'text', required: true },
      {
        column: 'kind',
        label: 'Тип',
        type: 'select',
        required: true,
        options: [
          { value: 'dry', label: 'сухое' },
          { value: 'liquid', label: 'жидкое' },
          { value: 'extract', label: 'экстракт' },
          { value: 'concentrate', label: 'концентрат' },
          { value: 'oil', label: 'масло' },
          { value: 'other', label: 'прочее' },
        ],
      },
      { column: 'measureUnit', label: 'Единица', type: 'text', placeholder: 'мг' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },

  raw_materials: {
    key: 'raw_materials',
    label: 'Сырьё (партии)',
    editable: true,
    deletable: true,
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
      { column: 'supplier', label: 'Поставщик', type: 'text' },
      { column: 'batchNumber', label: 'Номер партии', type: 'text' },
      { column: 'producedAt', label: 'Дата производства', type: 'text', placeholder: '2026-02-10' },
      { column: 'assayMethod', label: 'Метод определения', type: 'text' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },

  raw_material_substances: {
    key: 'raw_material_substances',
    label: 'Состав сырья',
    editable: true,
    deletable: true,
    // связка «партия + вещество», отдельного id нет
    pk: ['rawMaterialId', 'substanceId'],
    fields: [
      { column: 'rawMaterialId', label: 'Партия сырья', type: 'ref', ref: 'raw_materials', required: true },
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

  plant_sources: {
    key: 'plant_sources',
    label: 'Источники соединений',
    editable: true,
    deletable: true,
    // связка «растение + вещество»
    pk: ['plantId', 'substanceId'],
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

  substance_effects: {
    key: 'substance_effects',
    label: 'Эффекты',
    editable: true,
    deletable: true,
    fields: [
      { column: 'substanceId', label: 'Соединение', type: 'ref', ref: 'substances', required: true },
      { column: 'name', label: 'Эффект', type: 'text', required: true },
      {
        column: 'rank',
        label: 'Значимость',
        type: 'number',
        min: 1,
        max: 10,
        step: 1,
        hint: '1 — слабый, 10 — основной',
      },
    ],
  },

  regulations: {
    key: 'regulations',
    label: 'Нормативные документы',
    editable: true,
    deletable: true,
    fields: [
      { column: 'code', label: 'Код документа', type: 'text', required: true, placeholder: 'ГОСТ 12345-2020' },
      { column: 'title', label: 'Название', type: 'text', required: true },
      {
        column: 'kind',
        label: 'Вид документа',
        type: 'text',
        placeholder: 'ГОСТ, ТУ, фармакопея',
      },
    ],
  },

  regulation_limits: {
    key: 'regulation_limits',
    label: 'Нормы из документов',
    editable: true,
    deletable: true,
    pk: ['regulationId', 'substanceId'],
    fields: [
      { column: 'regulationId', label: 'Документ', type: 'ref', ref: 'regulations', required: true },
      { column: 'substanceId', label: 'Соединение', type: 'ref', ref: 'substances', required: true },
      { column: 'minMg', label: 'Минимум, мг', type: 'number', min: 0, step: 0.1 },
      { column: 'maxMg', label: 'Максимум, мг', type: 'number', min: 0, step: 0.1 },
      { column: 'standardPercent', label: 'Стандарт, %', type: 'number', min: 0, max: 100, step: 0.01 },
      { column: 'article', label: 'Пункт документа', type: 'text' },
      { column: 'note', label: 'Примечание', type: 'textarea' },
    ],
  },

  dose_references: {
    key: 'dose_references',
    label: 'Рекомендуемые дозировки',
    editable: true,
    deletable: true,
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
      {
        column: 'confidence',
        label: 'Достоверность',
        type: 'select',
        options: [
          { value: 'high', label: 'высокая' },
          { value: 'medium', label: 'средняя' },
          { value: 'low', label: 'низкая' },
        ],
      },
    ],
  },

  rules: {
    key: 'rules',
    label: 'Правила совместимости',
    editable: true,
    deletable: true,
    fields: [
      {
        column: 'type',
        label: 'Тип взаимодействия',
        type: 'select',
        required: true,
        options: [
          { value: 'synergy', label: 'синергия' },
          { value: 'antagonism', label: 'антагонизм' },
          { value: 'contraindication', label: 'противопоказание' },
        ],
      },
      { column: 'aSubstanceId', label: 'Соединение А', type: 'ref', ref: 'substances', required: true },
      { column: 'bSubstanceId', label: 'Соединение Б', type: 'ref', ref: 'substances', required: true },
      { column: 'note', label: 'Пояснение', type: 'textarea', required: true },
    ],
  },

  products: {
    key: 'products',
    label: 'Продукты',
    editable: true,
    deletable: true,
    fields: [
      { column: 'name', label: 'Название', type: 'text', required: true },
      {
        column: 'kind',
        label: 'Тип',
        type: 'select',
        required: true,
        options: [
          { value: 'supplement', label: 'БАД' },
          { value: 'medicine', label: 'Лекарственное средство' },
        ],
      },
      { column: 'dosageForm', label: 'Форма выпуска', type: 'text' },
      { column: 'description', label: 'Описание', type: 'textarea' },
    ],
  },
};

/** Таблицы, которые только просматриваются (версии рецептур и анализы). */
const READ_ONLY_KEYS = new Set([
  'recipe_versions',
  'recipe_items',
  'recipe_analyses',
]);

export function getTableMeta(key: string): TableMeta | null {
  return TABLE_META[key] ?? null;
}

export function isReadOnlyTable(key: string): boolean {
  return READ_ONLY_KEYS.has(key);
}
