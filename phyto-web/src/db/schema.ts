import { sqliteTable, text, integer, real, primaryKey } from 'drizzle-orm/sqlite-core';

/**
 * Модель данных MVP.
 * Демонстрационный набор: `source = 'demo'`, `confidence = 'low'` у всех записей.
 * Рецептура на MVP живёт в браузере (localStorage), в БД не хранится.
 *
 * Ключевое разделение:
 *   растение  — справочный источник (ботаническая карточка, фото, описание);
 *   сырьё     — то, с чем реально работает технолог: конкретный вид заготовки
 *               (сухая трава, настойка, экстракт, концентрат) со своим составом.
 * Содержание веществ в одном растении сильно различается по видам сырья,
 * поэтому состав хранится у сырья, а не у растения.
 */

/** Лекарственное растение — справочник, общий источник */
export const plants = sqliteTable('plants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  latinName: text('latin_name').notNull(),
  ruName: text('ru_name').notNull(),
  family: text('family'),
  description: text('description'),
  /**
   * Фото. Растения из демо-набора ссылаются на файл в `public`,
   * добавленные пользователем хранятся прямо в БД в base64-строке.
   */
  imageUrl: text('image_url'),
  imageData: text('image_data'),
  imageMime: text('image_mime'),
  /** demo | user — кто и как добавил запись */
  origin: text('origin', { enum: ['demo', 'user'] })
    .notNull()
    .default('demo'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }),
});

/** Активное соединение */
export const substances = sqliteTable('substances', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  substanceClass: text('substance_class'),
  casNumber: text('cas_number'),
  description: text('description'),
  origin: text('origin', { enum: ['demo', 'user'] })
    .notNull()
    .default('demo'),
});

/**
 * Вид сырья — то, что реально идёт в производство.
 * Одно растение даёт несколько видов сырья, и концентрация действующих
 * веществ у них различается (сухая трава, настойка, CO₂-экстракт, концентрат).
 */
export const materialTypes = sqliteTable('material_types', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** Краткое название: «Сухая трава», «Настойка», «Экстракт сухой» */
  name: text('name').notNull(),
  /** dry | liquid | extract | concentrate | oil | other */
  kind: text('kind', {
    enum: ['dry', 'liquid', 'extract', 'concentrate', 'oil', 'other'],
  })
    .notNull()
    .default('other'),
  /** Единица измерения состава: % или мг/мл */
  measureUnit: text('measure_unit', { enum: ['percent', 'mg-per-ml'] })
    .notNull()
    .default('percent'),
  description: text('description'),
});

/**
 * Партия сырья конкретного растения: пользователь указывает концентрацию
 * активных веществ сам, потому что она плавает от партии к партии.
 */
/**
 * Поставщик сырья — справочник организаций.
 * Партия ссылается на поставщика; наименование хранится один раз,
 * чтобы не расходилось в разных написаниях.
 */
export const suppliers = sqliteTable('suppliers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  /** ИНН или ОГРН — реквизиты для документов */
  inn: text('inn'),
  /** Контактное лицо */
  contactPerson: text('contact_person'),
  /** Телефон или e-mail */
  contact: text('contact'),
  /** Адрес или регион */
  address: text('address'),
  notes: text('notes'),
  origin: text('origin', { enum: ['demo', 'user'] })
    .notNull()
    .default('demo'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }),
});

export const rawMaterials = sqliteTable('raw_materials', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  plantId: integer('plant_id')
    .notNull()
    .references(() => plants.id, { onDelete: 'restrict' }),
  materialTypeId: integer('material_type_id')
    .notNull()
    .references(() => materialTypes.id, { onDelete: 'restrict' }),
  /** Название партии: «Мята, трава, партия 02-2026» */
  name: text('name').notNull(),
  /** Поставщик — из справочника `suppliers` */
  supplierId: integer('supplier_id').references(() => suppliers.id, {
    onDelete: 'set null',
  }),
  /** Текст поставщика для старых записей при миграции */
  supplier: text('supplier'),
  description: text('description'),
  /** Серия или номер партии */
  batchNumber: text('batch_number'),
  /** Дата производства партии */
  producedAt: integer('produced_at', { mode: 'timestamp_ms' }),
  /** Метод оценки содержания: «ВЭЖХ», «Титриметрия», «по паспорту поставщика» */
  assayMethod: text('assay_method'),
  origin: text('origin', { enum: ['demo', 'user'] })
    .notNull()
    .default('demo'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }),
});

/** Содержание соединения в партии сырья — задаёт пользователь */
export const rawMaterialSubstances = sqliteTable(
  'raw_material_substances',
  {
    rawMaterialId: integer('raw_material_id')
      .notNull()
      .references(() => rawMaterials.id, { onDelete: 'cascade' }),
    substanceId: integer('substance_id')
      .notNull()
      .references(() => substances.id, { onDelete: 'cascade' }),
    /** Доля, % (или мг/мл, если так измеряет вид сырья) */
    contentPercent: real('content_percent').notNull(),
  },
  (t) => [primaryKey({ columns: [t.rawMaterialId, t.substanceId] })],
);

/**
 * Растение-источник соединения (раздел 4.2.2 ТЗ: «каждое соединение связано
 * с растением-источником»).
 *
 * Зачем отдельная таблица, если состав есть у партии: состав партии описывает
 * КОНКРЕТНУЮ заготовку и меняется от партии к партии, а здесь — ботаническая
 * связь «это вещество встречается в этом растении». Первая отвечает на вопрос
 * «сколько ментола в этой партии мяты», вторая — «из чего вообще берётся
 * ментол». Норматив `dose_references` привязан к паре «растение + вещество»,
 * поэтому источником нормы должно быть растение, а не случайная партия.
 *
 * `share` — типичное содержание в сырье растения, %; справочная величина.
 */
export const plantSources = sqliteTable(
  'plant_sources',
  {
    plantId: integer('plant_id')
      .notNull()
      .references(() => plants.id, { onDelete: 'cascade' }),
    substanceId: integer('substance_id')
      .notNull()
      .references(() => substances.id, { onDelete: 'cascade' }),
    /** Типичная доля содержания в сырье растения, % */
    share: real('share'),
  },
  (t) => [primaryKey({ columns: [t.plantId, t.substanceId] })],
);

/** Фармакологический эффект соединения */
export const substanceEffects = sqliteTable('substance_effects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  substanceId: integer('substance_id')
    .notNull()
    .references(() => substances.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  /** main | additional */
  rank: text('rank', { enum: ['main', 'additional'] }).notNull(),
});

/**
 * Справочник нормативных документов — основание для дозировок
 * (ГОСТ, ТР ТС, фармакопейная статья и т. п.).
 */
export const regulations = sqliteTable('regulations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** Краткое обозначение: «ГОСТ 33222-2015», «ГФ XIV» */
  code: text('code').notNull(),
  title: text('title'),
  kind: text('kind', { enum: ['gost', 'tr-ts', 'pharmacopoeia', 'guideline', 'other'] })
    .notNull()
    .default('other'),
});

/**
 * Нормы, установленные нормативным документом для конкретного вещества.
 *
 * Справочные пределы самого документа (ГОСТ / ТР ТС / фармакопея).
 * ВАЖНО: это не проверка безопасности сырья. Норма применяется только при
 * формировании продукта — когда из сырья собрана рецептура БАД или
 * лекарственного средства и посчитано фактическое содержание соединения.
 * На этапе создания растения или партии сырья нормы не проверяются.
 */
export const regulationLimits = sqliteTable(
  'regulation_limits',
  {
    regulationId: integer('regulation_id')
      .notNull()
      .references(() => regulations.id, { onDelete: 'cascade' }),
    substanceId: integer('substance_id')
      .notNull()
      .references(() => substances.id, { onDelete: 'cascade' }),
    minMg: real('min_mg').notNull(),
    maxMg: real('max_mg').notNull(),
    standardPercent: real('standard_percent'),
    /** Статья/пункт документа, по которому установлена норма */
    article: text('article'),
    note: text('note'),
  },
  (t) => [primaryKey({ columns: [t.regulationId, t.substanceId] })],
);

/**
 * Рекомендуемая дозировка вещества в готовом продукте.
 * Привязана к паре «растение + вещество» и ссылается на документ-основание.
 * Проверяется только при расчёте продукта в конструкторе рецептур,
 * а не при создании растения или партии сырья.
 */
export const doseReferences = sqliteTable('dose_references', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  plantId: integer('plant_id')
    .notNull()
    .references(() => plants.id, { onDelete: 'cascade' }),
  substanceId: integer('substance_id')
    .notNull()
    .references(() => substances.id, { onDelete: 'cascade' }),
  minMg: real('min_mg').notNull(),
  maxMg: real('max_mg').notNull(),
  standardPercent: real('standard_percent'),
  regulationId: integer('regulation_id').references(() => regulations.id, {
    onDelete: 'set null',
  }),
  /** Текстовая ссылка на источник, если документ не выбран из справочника */
  source: text('source').notNull().default('demo'),
  /** high | medium | low */
  confidence: text('confidence', { enum: ['high', 'medium', 'low'] })
    .notNull()
    .default('low'),
});

/**
 * Продукт — БАД или лекарственное средство, который разрабатывает технолог.
 * Рецептура хранится версиями: каждая фиксация создаёт неизменяемый снимок
 * состава и результата анализа, чтобы можно было доказать, что показывала
 * система в конкретный момент.
 */
export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  /** supplement | medicine — БАД или лекарственное средство */
  kind: text('kind', { enum: ['supplement', 'medicine'] }).notNull().default('supplement'),
  /** Итоговая форма выпуска: капсулы, настойка, порошок */
  dosageForm: text('dosage_form'),
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }),
});

/** Версия рецептуры продукта */
export const recipeVersions = sqliteTable('recipe_versions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  /** draft — редактировалась, fixed — зафиксирована со снимком */
  status: text('status', { enum: ['draft', 'fixed'] }).notNull().default('fixed'),
  note: text('note'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }),
});

/** Сырьё в версии рецептуры с массой на единицу продукции */
export const recipeItems = sqliteTable('recipe_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  versionId: integer('version_id')
    .notNull()
    .references(() => recipeVersions.id, { onDelete: 'cascade' }),
  rawMaterialId: integer('raw_material_id')
    .notNull()
    .references(() => rawMaterials.id, { onDelete: 'restrict' }),
  massMg: real('mass_mg').notNull(),
});

/** Снимок анализа версии: балл и находки на момент фиксации */
export const recipeAnalyses = sqliteTable('recipe_analyses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  versionId: integer('version_id')
    .notNull()
    .references(() => recipeVersions.id, { onDelete: 'cascade' }),
  score: integer('score').notNull(),
  /** within | below | above | no-norm — по каждому веществу */
  dosesJson: text('doses_json').notNull(),
  findingsJson: text('findings_json').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }),
});

/** Правило взаимодействия пары соединений */
export const rules = sqliteTable('rules', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** synergy | antagonism | contraindication */
  type: text('type', { enum: ['synergy', 'antagonism', 'contraindication'] }).notNull(),
  aSubstanceId: integer('a_substance_id')
    .notNull()
    .references(() => substances.id, { onDelete: 'cascade' }),
  bSubstanceId: integer('b_substance_id')
    .notNull()
    .references(() => substances.id, { onDelete: 'cascade' }),
  note: text('note').notNull(),
  source: text('source').notNull().default('demo'),
  confidence: text('confidence', { enum: ['high', 'medium', 'low'] })
    .notNull()
    .default('low'),
});

/**
 * Пользователь системы (раздел 4.2.11 ТЗ).
 *
 * Три роли из §4.1: «Разработчик» собирает рецептуры, «Эксперт» ведёт
 * справочники и правила, «Администратор» управляет пользователями и данными.
 * Пароль хранится ТОЛЬКО как bcrypt-хеш — открытый пароль не сохраняется
 * нигде, поэтому при утечке базы восстановить его нельзя.
 */
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** логин, по которому входят; уникален */
  login: text('login').notNull().unique(),
  displayName: text('display_name').notNull(),
  /** bcrypt-хеш пароля, никогда не открытый текст */
  passwordHash: text('password_hash').notNull(),
  /** developer | expert | admin — см. ROLES */
  role: text('role', { enum: ['developer', 'expert', 'admin'] })
    .notNull()
    .default('developer'),
  /** active | disabled — отключённый пользователь не может войти */
  status: text('status', { enum: ['active', 'disabled'] })
    .notNull()
    .default('active'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }),
  lastLoginAt: integer('last_login_at', { mode: 'timestamp_ms' }),
});

/**
 * Сессия — случайный токен в cookie, связывающий браузер с пользователем.
 *
 * Хранится в базе, а не в подписанной cookie (JWT), по двум причинам:
 *   - сессию можно отозвать немедленно (выход, отключение пользователя),
 *     с JWT отозвать её до истечения срока нельзя;
 *   - роль проверяется на каждом запросе, поэтому её изменение действует
 *     сразу, а не после перевыпуска токена.
 * В cookie лежит только сам токен; его хеш хранится здесь, поэтому по
 * украденной копии базы войти нельзя.
 */
export const sessions = sqliteTable('sessions', {
  /** sha256 от токена из cookie */
  tokenHash: text('token_hash').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
});

/**
 * Журнал операций (раздел 4.4 ТЗ: «журналирование операций»).
 * Пишутся вход, выход, неудачные попытки входа и изменения данных.
 */
export const auditLog = sqliteTable('audit_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** кто выполнил — null для неудачных попыток входа */
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  /** login.success | login.failed | logout | import | ... */
  action: text('action').notNull(),
  /** что затронуто: имя таблицы, продукт и т. п. */
  entity: text('entity'),
  /** подробности в свободной форме */
  details: text('details'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export type Plant = typeof plants.$inferSelect;
export type Substance = typeof substances.$inferSelect;
export type MaterialType = typeof materialTypes.$inferSelect;
export type Supplier = typeof suppliers.$inferSelect;
export type RawMaterial = typeof rawMaterials.$inferSelect;
export type RawMaterialSubstance = typeof rawMaterialSubstances.$inferSelect;
export type PlantSource = typeof plantSources.$inferSelect;
export type SubstanceEffect = typeof substanceEffects.$inferSelect;
export type DoseReference = typeof doseReferences.$inferSelect;
export type Regulation = typeof regulations.$inferSelect;
export type RegulationLimit = typeof regulationLimits.$inferSelect;
export type Rule = typeof rules.$inferSelect;
export type Product = typeof products.$inferSelect;
export type RecipeVersion = typeof recipeVersions.$inferSelect;
export type RecipeItem = typeof recipeItems.$inferSelect;
export type RecipeAnalysis = typeof recipeAnalyses.$inferSelect;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type AuditEntry = typeof auditLog.$inferSelect;
