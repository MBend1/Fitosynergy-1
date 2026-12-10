/**
 * Роли и права доступа (раздел 4.2.11 ТЗ).
 *
 * Чистые функции без зависимостей от БД и Next.js — покрыты тестами
 * в `roles.test.ts`. Это позволяет проверить матрицу прав, не поднимая сервер.
 *
 * Три роли из раздела 4.1 ТЗ:
 *   Разработчик — собирает рецептуры, смотрит справочники;
 *   Эксперт     — плюс редактирует нормы, правила и состав (знания);
 *   Администратор — плюс управляет данными и пользователями.
 *
 * Критерий отказа по ТЗ: «запрет доступа к администрированию для
 * "Разработчика"» — это ключевая проверка `can(role, 'admin.access')`.
 */

export const ROLES = ['developer', 'expert', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  developer: 'Разработчик',
  expert: 'Эксперт',
  admin: 'Администратор',
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  developer: 'Собирает и версионирует рецептуры, смотрит справочники',
  expert: 'Ведёт нормы, правила совместимости и состав сырья',
  admin: 'Управляет данными базы, импортом и пользователями',
};

/**
 * Права системы. Намеренно крупные, а не по методам: матрица должна
 * читаться человеком и совпадать с разделами ТЗ.
 */
export const PERMISSIONS = [
  /** общие разделы: растения, сырьё, поставщики, продукты */
  'catalog.view',
  /** конструктор и сохранение рецептур (4.2.3, 4.2.8) */
  'recipe.edit',
  /** правка справочников и экспертных знаний: нормы, правила, эффекты */
  'reference.edit',
  /** раздел «Данные»: просмотр всех таблиц (4.2.10) */
  'admin.access',
  /** правка записей в разделе «Данные» */
  'admin.edit',
  /** импорт CSV (4.2.10) */
  'import.run',
  /** управление пользователями и журналом (4.2.11, 4.4) */
  'users.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/**
 * Матрица прав. Набор значений намеренно явный, а не иерархия с наследованием:
 * так права видны целиком в одном месте, и «Эксперт» не получает случайно
 * право администратора при переименовании роли.
 */
const MATRIX: Record<Role, Permission[]> = {
  developer: ['catalog.view', 'recipe.edit'],
  expert: [
    'catalog.view',
    'recipe.edit',
    'reference.edit',
    'admin.access',
    'import.run',
  ],
  admin: [
    'catalog.view',
    'recipe.edit',
    'reference.edit',
    'admin.access',
    'admin.edit',
    'import.run',
    'users.manage',
  ],
};

/** Есть ли у роли право. Неизвестная роль не имеет прав. */
export function can(role: string | null | undefined, permission: Permission): boolean {
  if (!role || !isRole(role)) return false;
  return MATRIX[role].includes(permission);
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function roleLabel(role: string): string {
  return isRole(role) ? ROLE_LABEL[role] : role;
}

/**
 * Куда отправить после входа. Разработчику нечего делать в админке,
 * поэтому его направляем туда, где он работает.
 */
export function landingPath(role: Role): string {
  if (role === 'admin' || role === 'expert') return '/admin';
  return '/products';
}

/** Требования к паролю. */
export const PASSWORD_MIN = 8;

/**
 * Проверка пароля. Требования минимальны по числу символов и не требуют
 * «спецсимволов»: правила со спецсимволами заставляют людей писать
 * предсказуемые пароли вроде `Password1!`.
 */
export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN) {
    return `Пароль должен быть не короче ${PASSWORD_MIN} символов`;
  }
  if (!/[A-Za-zА-Яа-я]/.test(password) || !/\d/.test(password)) {
    return 'Пароль должен содержать хотя бы одну букву и одну цифру';
  }
  return null;
}

/** Проверка логина: латиница, цифры, точка, дефис, подчёркивание. */
export function validateLogin(login: string): string | null {
  const value = login.trim();
  if (value.length < 3) return 'Логин должен быть не короче 3 символов';
  if (!/^[A-Za-z0-9._-]+$/.test(value)) {
    return 'Логин: только латиница, цифры, точка, дефис и подчёркивание';
  }
  return null;
}
