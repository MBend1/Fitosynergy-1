import { NextResponse, type NextRequest } from 'next/server';

/**
 * Защита маршрутов на уровне edge-посредника (раздел 4.2.11 ТЗ).
 *
 * Здесь проверяется только наличие cookie сессии — быстрый предварительный
 * фильтр. Настоящая проверка (срок, отзыв, статус, роль) выполняется
 * в серверных компонентах через `requireUser` / `requirePermission`:
 * посредник не ходит в базу, чтобы не замедлять каждый запрос.
 *
 * Смысл посредника — быстро увести неавторизованного пользователя на вход,
 * не отдавая даже HTML закрытой страницы.
 */

const PUBLIC_PATHS = ['/login', '/forbidden'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  const hasSession = Boolean(request.cookies.get('phyto_session')?.value);
  if (hasSession) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  /**
   * Защищаем всё, кроме статики Next.js, файлов public и API экспорта
   * (экспорт проверяет права сам, чтобы вернуть понятный текст, а не HTML входа).
   */
  matcher: ['/((?!_next/static|_next/image|favicon.ico|plants/|sections/|background/).*)'],
};
