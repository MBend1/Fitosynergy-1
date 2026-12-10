import 'server-only';
import { asc, sql } from 'drizzle-orm';
import { db } from './index';
import { getTableMeta } from './table-meta';
import {
  plants,
  suppliers,
  substances,
  materialTypes,
  rawMaterials,
  rawMaterialSubstances,
  plantSources,
  substanceEffects,
  doseReferences,
  regulations,
  regulationLimits,
  rules,
  products,
  recipeVersions,
  recipeItems,
  recipeAnalyses,
} from './schema';

export type Cell = string | number | null;
export type TableView = {
  key: string;
  label: string;
  description: string;
  columns: string[];
  rows: (string | number | null)[][];
};

/** Сырые значения и ключи записей — отдельным запросом для формы редактирования. */
export type TableRaw = {
  /** ключ записи: {id} либо {rawMaterialId, substanceId} для связок */
  rowKeys: Record<string, number>[];
  initialValues: Record<string, string>[];
};

/** Расшифровка машинных значений для показа в таблице. */
const RULE_TYPE_LABEL: Record<string, string> = {
  synergy: 'синергия',
  antagonism: 'антагонизм',
  contraindication: 'противопоказание',
};

const TYPE_KIND_LABEL: Record<string, string> = {
  dry: 'сухое',
  liquid: 'жидкое',
  extract: 'экстракт',
  concentrate: 'концентрат',
  oil: 'масло',
  other: 'прочее',
};

/**
 * Содержимое всех таблиц базы для страницы /admin.
 * Значения связей расшифрованы в названия, чтобы данные читались без знания схемы.
 */
export async function getAllTables(): Promise<TableView[]> {
  const plantRows = await db.select().from(plants).orderBy(asc(plants.id));
  const subRows = await db.select().from(substances).orderBy(asc(substances.id));
  const typeRows = await db.select().from(materialTypes).orderBy(asc(materialTypes.id));
  const materialRows = await db.select().from(rawMaterials).orderBy(asc(rawMaterials.id));
  const compositionRows = await db
    .select()
    .from(rawMaterialSubstances)
    .orderBy(asc(rawMaterialSubstances.rawMaterialId));

  const sourceRows = await db
    .select()
    .from(plantSources)
    .orderBy(asc(plantSources.plantId), asc(plantSources.substanceId));

  const plantName = new Map(plantRows.map((p) => [p.id, p.ruName]));
  const subName = new Map(subRows.map((s) => [s.id, s.name]));
  const typeName = new Map(typeRows.map((t) => [t.id, t.name]));
  const materialName = new Map(materialRows.map((m) => [m.id, m.name]));

  const effects = await db
    .select()
    .from(substanceEffects)
    .orderBy(asc(substanceEffects.substanceId), asc(substanceEffects.id));
  const doses = await db.select().from(doseReferences).orderBy(asc(doseReferences.plantId));
  const ruleRows = await db.select().from(rules).orderBy(asc(rules.id));
  const regulationRows = await db.select().from(regulations).orderBy(asc(regulations.code));
  const regulationCode = new Map(regulationRows.map((r) => [r.id, r.code]));
  const limitRows = await db
    .select()
    .from(regulationLimits)
    .orderBy(asc(regulationLimits.regulationId), asc(regulationLimits.substanceId));

  const productRows = await db.select().from(products).orderBy(asc(products.id));
  const versionRows = await db.select().from(recipeVersions).orderBy(asc(recipeVersions.id));
  const itemRows = await db.select().from(recipeItems).orderBy(asc(recipeItems.versionId));
  const analysisRows = await db.select().from(recipeAnalyses).orderBy(asc(recipeAnalyses.versionId));
  const supplierRows = await db.select().from(suppliers).orderBy(asc(suppliers.name));
  const productName = new Map(productRows.map((p) => [p.id, p.name]));
  const versionLabel = new Map(
    versionRows.map((v) => [v.id, `${productName.get(v.productId) ?? '—'} · v${v.version}`]),
  );

  return [
    {
      key: 'suppliers',
      label: 'Поставщики',
      description: 'Справочник организаций, поставляющих сырьё',
      columns: ['id', 'Наименование', 'ИНН', 'Контактное лицо', 'Связь', 'Адрес', 'Примечание'],
      rows: supplierRows.map((s) => [
        s.id,
        s.name,
        s.inn,
        s.contactPerson,
        s.contact,
        s.address,
        s.notes,
      ]),
    },
    {
      key: 'plants',
      label: 'Растения',
      description: 'Справочник растений — источник сырья',
      columns: ['id', 'Название', 'Латинское', 'Семейство', 'Описание', 'Фото', 'Добавлено'],
      rows: plantRows.map((p) => [
        p.id,
        p.ruName,
        p.latinName,
        p.family,
        p.description,
        p.imageData ? 'фото в базе' : p.imageUrl,
        p.origin === 'user' ? 'пользователем' : 'из демо-набора',
      ]),
    },
    {
      key: 'material_types',
      label: 'Виды сырья',
      description: 'Трава, настойка, экстракт, масло — тип влияет на концентрацию',
      columns: ['id', 'Название', 'Тип', 'Единица', 'Описание'],
      rows: typeRows.map((t) => [
        t.id,
        t.name,
        TYPE_KIND_LABEL[t.kind] ?? t.kind,
        t.measureUnit,
        t.description,
      ]),
    },
    {
      key: 'raw_materials',
      label: 'Сырьё (партии)',
      description: 'Конкретные партии заготовок, с которыми работает технолог',
      columns: ['id', 'Партия', 'Растение', 'Вид сырья', 'Поставщик', 'Номер', 'Метод'],
      rows: materialRows.map((m) => [
        m.id,
        m.name,
        plantName.get(m.plantId) ?? '—',
        typeName.get(m.materialTypeId) ?? '—',
        m.supplier,
        m.batchNumber,
        m.assayMethod,
      ]),
    },
    {
      key: 'raw_material_substances',
      label: 'Состав сырья',
      description: 'Концентрация веществ в партии — её указывает пользователь',
      columns: ['Партия', 'Вещество', 'Содержание'],
      rows: compositionRows.map((c) => [
        materialName.get(c.rawMaterialId) ?? '—',
        subName.get(c.substanceId) ?? '—',
        `${c.contentPercent} %`,
      ]),
    },
    {
      key: 'plant_sources',
      label: 'Источники соединений',
      description:
        'Растение-источник каждого соединения (раздел 4.2.2 ТЗ). Отличается от состава ' +
        'партии: здесь ботаническая связь, а не концентрация конкретной заготовки',
      columns: ['Растение', 'Соединение', 'Типичная доля, %'],
      rows: sourceRows.map((s) => [
        plantName.get(s.plantId) ?? '—',
        subName.get(s.substanceId) ?? '—',
        s.share,
      ]),
    },
    {
      key: 'substances',
      label: 'Активные соединения',
      description: 'Биологически активные вещества',
      columns: ['id', 'Название', 'Класс', 'CAS', 'Описание'],
      rows: subRows.map((s) => [s.id, s.name, s.substanceClass, s.casNumber, s.description]),
    },
    {
      key: 'substance_effects',
      label: 'Эффекты',
      description: 'Фармакологическое действие соединений',
      columns: ['id', 'Соединение', 'Эффект', 'Ранг'],
      rows: effects.map((e) => [
        e.id,
        subName.get(e.substanceId) ?? '—',
        e.name,
        e.rank === 'main' ? 'основной' : 'дополнительный',
      ]),
    },
    {
      key: 'regulations',
      label: 'Нормативные документы',
      description: 'Основания для рекомендуемых дозировок',
      columns: ['id', 'Обозначение', 'Название', 'Тип'],
      rows: regulationRows.map((r) => [r.id, r.code, r.title, r.kind]),
    },
    {
      key: 'regulation_limits',
      label: 'Нормы из документов',
      description: 'Пределы документа — проверяются при формировании продукта',
      columns: ['Документ', 'Вещество', 'Мин, мг', 'Макс, мг', 'Стандарт, %', 'Статья'],
      rows: limitRows.map((l) => [
        regulationCode.get(l.regulationId) ?? '—',
        subName.get(l.substanceId) ?? '—',
        l.minMg,
        l.maxMg,
        l.standardPercent,
        l.article,
      ]),
    },
    {
      key: 'dose_references',
      label: 'Рекомендуемые дозировки',
      description: 'Нормы для продукта по паре «растение + вещество»',
      columns: ['id', 'Растение', 'Соединение', 'Мин, мг', 'Макс, мг', 'Документ', 'Источник'],
      rows: doses.map((d) => [
        d.id,
        plantName.get(d.plantId) ?? '—',
        subName.get(d.substanceId) ?? '—',
        d.minMg,
        d.maxMg,
        d.regulationId ? (regulationCode.get(d.regulationId) ?? '—') : null,
        d.source,
      ]),
    },
    {
      key: 'rules',
      label: 'Правила совместимости',
      description: 'Синергия, антагонизм, противопоказания',
      columns: ['id', 'Тип', 'Вещество A', 'Вещество B', 'Пояснение', 'Источник'],
      rows: ruleRows.map((r) => [
        r.id,
        RULE_TYPE_LABEL[r.type] ?? r.type,
        subName.get(r.aSubstanceId) ?? '—',
        subName.get(r.bSubstanceId) ?? '—',
        r.note,
        r.source,
      ]),
    },
    {
      key: 'products',
      label: 'Продукты',
      description: 'БАД и лекарственные средства',
      columns: ['id', 'Название', 'Тип', 'Форма выпуска', 'Создан'],
      rows: productRows.map((p) => [
        p.id,
        p.name,
        p.kind === 'medicine' ? 'лекарственное средство' : 'БАД',
        p.dosageForm,
        p.createdAt ? new Date(p.createdAt).toLocaleDateString('ru-RU') : null,
      ]),
    },
    {
      key: 'recipe_versions',
      label: 'Версии рецептур',
      description: 'Неизменяемые снимки состава продукта',
      columns: ['id', 'Продукт', 'Версия', 'Статус', 'Примечание'],
      rows: versionRows.map((v) => [
        v.id,
        productName.get(v.productId) ?? '—',
        `v${v.version}`,
        v.status,
        v.note,
      ]),
    },
    {
      key: 'recipe_items',
      label: 'Состав рецептур',
      description: 'Сырьё и масса в каждой версии',
      columns: ['Версия', 'Сырьё', 'Масса, мг'],
      rows: itemRows.map((i) => [
        versionLabel.get(i.versionId) ?? '—',
        materialName.get(i.rawMaterialId) ?? '—',
        i.massMg,
      ]),
    },
    {
      key: 'recipe_analyses',
      label: 'Анализы версий',
      description: 'Оценка и находки на момент фиксации версии',
      columns: ['Версия', 'Оценка', 'Дата'],
      rows: analysisRows.map((a) => [
        versionLabel.get(a.versionId) ?? '—',
        a.score,
        a.createdAt ? new Date(a.createdAt).toLocaleDateString('ru-RU') : null,
      ]),
    },
  ];
}

/**
 * Сырые значения полей таблицы для формы редактирования.
 *
 * Возвращает id записи и значения по метаданным полей (`table-meta.ts`):
 * ссылки передаются как числовой id, остальное — строкой. Порядок записей
 * совпадает с порядком строк в `getAllTables()`, чтобы связать их по индексу.
 */
export async function getTableRawValues(tableKey: string): Promise<TableRaw> {
  const meta = getTableMeta(tableKey);
  if (!meta) return { rowKeys: [], initialValues: [] };

  // явный выбор по ключу: типизированный запрос без any и без сырого SQL
  const records = await loadRecords(tableKey);
  const pk = meta.pk && meta.pk.length > 0 ? meta.pk : ['id'];

  return {
    rowKeys: records.map((r) => {
      const key: Record<string, number> = {};
      for (const c of pk) key[c] = Number(r[c]);
      return key;
    }),
    initialValues: records.map((r) => {
      const values: Record<string, string> = {};
      for (const field of meta.fields) {
        const raw = r[field.column];
        values[field.column] = raw === null || raw === undefined ? '' : String(raw);
      }
      return values;
    }),
  };
}

/** Записи таблицы с id; пустой массив для таблиц без редактора. */
async function loadRecords(tableKey: string): Promise<Record<string, unknown>[]> {
  switch (tableKey) {
    case 'suppliers':
      return db.select().from(suppliers).orderBy(asc(suppliers.name));
    case 'plants':
      return db.select().from(plants).orderBy(asc(plants.id));
    case 'substances':
      return db.select().from(substances).orderBy(asc(substances.id));
    case 'material_types':
      return db.select().from(materialTypes).orderBy(asc(materialTypes.id));
    case 'raw_materials':
      return db.select().from(rawMaterials).orderBy(asc(rawMaterials.id));
    case 'raw_material_substances':
      return db
        .select()
        .from(rawMaterialSubstances)
        .orderBy(asc(rawMaterialSubstances.rawMaterialId));
    case 'plant_sources':
      return db
        .select()
        .from(plantSources)
        .orderBy(asc(plantSources.plantId), asc(plantSources.substanceId));
    case 'substance_effects':
      return db.select().from(substanceEffects).orderBy(asc(substanceEffects.id));
    case 'regulations':
      return db.select().from(regulations).orderBy(asc(regulations.id));
    case 'regulation_limits':
      return db
        .select()
        .from(regulationLimits)
        .orderBy(asc(regulationLimits.regulationId));
    case 'dose_references':
      return db.select().from(doseReferences).orderBy(asc(doseReferences.id));
    case 'rules':
      return db.select().from(rules).orderBy(asc(rules.id));
    case 'products':
      return db.select().from(products).orderBy(asc(products.id));
    default:
      return [];
  }
}

export type RefOption = { value: number; label: string };
export type RefOptions = Record<string, RefOption[]>;

/**
 * Варианты для полей-ссылок в форме редактирования.
 * Ключ — имя справочника из метаданных, значение — список «id + подпись».
 */
export async function getRefOptions(): Promise<RefOptions> {
  const [plantRows, subRows, typeRows, regulationRows, materialRows] = await Promise.all([
    db.select().from(plants).orderBy(asc(plants.ruName)),
    db.select().from(substances).orderBy(asc(substances.name)),
    db.select().from(materialTypes).orderBy(asc(materialTypes.name)),
    db.select().from(regulations).orderBy(asc(regulations.code)),
    db.select().from(rawMaterials).orderBy(asc(rawMaterials.name)),
  ]);

  return {
    plants: plantRows.map((p) => ({ value: p.id, label: `${p.ruName} (${p.latinName})` })),
    substances: subRows.map((s) => ({ value: s.id, label: s.name })),
    material_types: typeRows.map((t) => ({ value: t.id, label: t.name })),
    regulations: regulationRows.map((r) => ({ value: r.id, label: `${r.code} — ${r.title}` })),
    raw_materials: materialRows.map((m) => ({ value: m.id, label: m.name })),
  };
}

/** Суммарные счётчики по всем таблицам (для шапки админки). */export async function getTableCounts() {
  const counts = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(suppliers),
    db.select({ n: sql<number>`count(*)` }).from(plants),
    db.select({ n: sql<number>`count(*)` }).from(materialTypes),
    db.select({ n: sql<number>`count(*)` }).from(rawMaterials),
    db.select({ n: sql<number>`count(*)` }).from(rawMaterialSubstances),
    db.select({ n: sql<number>`count(*)` }).from(plantSources),
    db.select({ n: sql<number>`count(*)` }).from(substances),
    db.select({ n: sql<number>`count(*)` }).from(substanceEffects),
    db.select({ n: sql<number>`count(*)` }).from(regulations),
    db.select({ n: sql<number>`count(*)` }).from(regulationLimits),
    db.select({ n: sql<number>`count(*)` }).from(doseReferences),
    db.select({ n: sql<number>`count(*)` }).from(rules),
    db.select({ n: sql<number>`count(*)` }).from(products),
    db.select({ n: sql<number>`count(*)` }).from(recipeVersions),
    db.select({ n: sql<number>`count(*)` }).from(recipeItems),
    db.select({ n: sql<number>`count(*)` }).from(recipeAnalyses),
  ]);
  const keys = [
    'suppliers',
    'plants',
    'material_types',
    'raw_materials',
    'raw_material_substances',
    'plant_sources',
    'substances',
    'substance_effects',
    'regulations',
    'regulation_limits',
    'dose_references',
    'rules',
    'products',
    'recipe_versions',
    'recipe_items',
    'recipe_analyses',
  ];
  return Object.fromEntries(keys.map((k, i) => [k, counts[i][0].n]));
}
