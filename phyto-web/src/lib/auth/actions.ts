'use server';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { users } from '@/db/schema';
import { can, landingPath, isRole, type Permission } from '@/lib/auth/roles';
import {
  createSession,
  destroySession,
  getCurrentUser,
  purgeExpiredSessions,
  verifyPassword,
  writeAudit,
  type CurrentUser,
} from '@/lib/auth/session';

/**
 * Действия входа и выхода (раздел 4.2.11 ТЗ).
 *
 * Для формы входа нужен понятный отказ: «неверный логин или пароль» —
 * без уточнения, что именно неверно, чтобы не подсказывать перебору,
 * какие логины существуют.
 */

export type LoginResult = { ok: false; error: string };

export async function login(
  _prev: LoginResult | null,
  formData: FormData,
): Promise<LoginResult> {
  const loginValue = String(formData.get('login') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!loginValue || !password) {
    return { ok: false, error: 'Введите логин и пароль' };
  }

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.login, loginValue))
    .limit(1);
  const user = rows[0];

  // Проверяем пароль всегда, даже если пользователь не найден: иначе по
  // времени ответа можно определить, существует ли логин.
  const dummyHash = '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
  const okPassword = await verifyPassword(password, user?.passwordHash ?? dummyHash);

  if (!user || !okPassword) {
    await writeAudit('login.failed', {
      userId: user?.id ?? null,
      details: `login=${loginValue}`,
    });
    return { ok: false, error: 'Неверный логин или пароль' };
  }

  if (user.status !== 'active') {
    await writeAudit('login.blocked', { userId: user.id, details: 'status=disabled' });
    return { ok: false, error: 'Учётная запись отключена. Обратитесь к администратору.' };
  }

  if (!isRole(user.role)) {
    await writeAudit('login.failed', { userId: user.id, details: `bad role=${user.role}` });
    return { ok: false, error: 'Неверный логин или пароль' };
  }

  await purgeExpiredSessions();
  await createSession(user.id);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await writeAudit('login.success', { userId: user.id, details: `role=${user.role}` });

  redirect(landingPath(user.role));
}

export async function logout(): Promise<void> {
  const user = await getCurrentUser();
  if (user) await writeAudit('logout', { userId: user.id });
  await destroySession();
  redirect('/login');
}

// ---------------------------------------------------------------------------
// Проверки доступа для серверных компонентов и действий
// ---------------------------------------------------------------------------

/**
 * Текущий пользователь или редирект на вход.
 * Используется в разделах, которые нельзя смотреть без авторизации.
 */
export async function requireUser(nextPath = '/'): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** Как `requireUser`, но с проверкой права; при отказе — на главную. */
export async function requirePermission(
  permission: Permission,
  nextPath = '/',
): Promise<CurrentUser> {
  const user = await requireUser(nextPath);
  if (!can(user.role, permission)) redirect('/forbidden');
  return user;
}
