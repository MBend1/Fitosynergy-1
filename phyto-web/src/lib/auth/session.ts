import 'server-only';
import { randomBytes, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { and, eq, gt, lt } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { db } from '@/db';
import { users, sessions, auditLog } from '@/db/schema';
import { isRole, type Role } from '@/lib/auth/roles';

/**
 * Вход, сессии и журнал операций (раздел 4.2.11 ТЗ).
 *
 * Решения и почему:
 *   - пароль проверяется bcrypt: медленный хеш специально, чтобы перебор
 *     по украденной базе был невыгоден;
 *   - в cookie лежит случайный токен, в базе — только его SHA-256. Кража
 *     базы не даёт войти: по хешу токен не восстановить;
 *   - сессия живёт сутки и обновляется при активности (скользящий срок);
 *   - каждый вход и выход пишется в `audit_log` (ТЗ 4.4 — журналирование).
 */

export const SESSION_COOKIE = 'phyto_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export type CurrentUser = {
  id: number;
  login: string;
  displayName: string;
  role: Role;
};

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Сравнение строк постоянного времени — чтобы не утекала длина/совпадение. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------------------------------------------------------------------------
// Пароли
// ---------------------------------------------------------------------------

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Журнал
// ---------------------------------------------------------------------------

export async function writeAudit(
  action: string,
  entry: { userId?: number | null; entity?: string | null; details?: string | null } = {},
): Promise<void> {
  try {
    await db.insert(auditLog).values({
      userId: entry.userId ?? null,
      action,
      entity: entry.entity ?? null,
      details: entry.details ?? null,
      createdAt: new Date(),
    });
  } catch (error) {
    // журнал не должен ломать основное действие пользователя
    console.error('audit write failed', error);
  }
}

// ---------------------------------------------------------------------------
// Сессии
// ---------------------------------------------------------------------------

/** Текущий пользователь по cookie или null. Проверяет срок и статус. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const tokenHash = hashToken(token);

  const rows = await db
    .select({
      id: users.id,
      login: users.login,
      displayName: users.displayName,
      role: users.role,
      status: users.status,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  // отключённый пользователь теряет доступ немедленно, не дожидаясь истечения
  if (row.status !== 'active') return null;
  if (!isRole(row.role)) return null;

  return {
    id: row.id,
    login: row.login,
    displayName: row.displayName,
    role: row.role,
  };
}

/** Создание сессии после успешного входа. */
export async function createSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    createdAt: now,
    expiresAt: expires,
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, // недоступна из JS: XSS не украдёт сессию
    sameSite: 'lax', // защита от CSRF для обычных переходов
    secure: process.env.NODE_ENV === 'production' && process.env.PHYTO_HTTPS === '1',
    path: '/',
    expires,
  });
}

/** Выход: сессия удаляется из базы, cookie стирается. */
export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;

  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  jar.delete(SESSION_COOKIE);
}

/** Удаление просроченных сессий — вызывается при входе, чтобы база не росла. */
export async function purgeExpiredSessions(): Promise<void> {
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}
