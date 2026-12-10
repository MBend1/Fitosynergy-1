import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faSeedling,
  faBoxesStacked,
  faTruckField,
  faPills,
  faDatabase,
  faRightFromBracket,
} from '@fortawesome/free-solid-svg-icons';
import { getCurrentUser } from '@/lib/auth/session';
import { can, roleLabel } from '@/lib/auth/roles';
import { logout } from '@/lib/auth/actions';

/**
 * Шапка сайта.
 *
 * Пункт «Данные» показывается только тем, у кого есть право на
 * администрирование (раздел 4.2.11 ТЗ: «запрет доступа к администрированию
 * для Разработчика»). Скрытие пункта — удобство, а не защита: сама страница
 * всё равно проверяет право на сервере.
 */
export async function SiteHeader() {
  const navItem = 'flex items-center gap-2 text-base text-white transition-opacity hover:opacity-70';
  const user = await getCurrentUser();
  const showAdmin = can(user?.role, 'admin.access');

  return (
    <header className="w-full bg-[#262626]/68 py-6 print:hidden">
      <div className="mx-auto flex w-[90%] max-w-[1400px] items-center justify-between">
        <div className="transition-transform duration-500 hover:scale-110">
          <Link href="/" className="text-[1.38rem] font-bold text-white">
            ФитоСинергия
          </Link>
        </div>

        <nav>
          <ul className="flex list-none items-center gap-6 p-0">
            <li>
              <Link href="/plants" className={navItem}>
                <FontAwesomeIcon icon={faSeedling} className="w-4" />
                Растения
              </Link>
            </li>
            <li>
              <Link href="/materials" className={navItem}>
                <FontAwesomeIcon icon={faBoxesStacked} className="w-4" />
                Сырьё
              </Link>
            </li>
            <li>
              <Link href="/suppliers" className={navItem}>
                <FontAwesomeIcon icon={faTruckField} className="w-4" />
                Поставщики
              </Link>
            </li>
            <li>
              <Link href="/products" className={navItem}>
                <FontAwesomeIcon icon={faPills} className="w-4" />
                Продукты
              </Link>
            </li>
            {showAdmin ? (
              <li>
                <Link href="/admin" className={navItem} title="Данные и импорт базы">
                  <FontAwesomeIcon icon={faDatabase} className="w-4" />
                  Данные
                </Link>
              </li>
            ) : null}

            <li className="ml-2 flex items-center gap-3 border-l border-white/25 pl-4">
              {user ? (
                <>
                  <span className="text-sm leading-tight">
                    <span className="block text-white">{user.displayName}</span>
                    <span className="block text-xs text-white/55">{roleLabel(user.role)}</span>
                  </span>
                  <form action={logout}>
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 text-sm text-white/70 transition-opacity hover:opacity-100"
                      title="Выйти из системы"
                    >
                      <FontAwesomeIcon icon={faRightFromBracket} className="w-4" />
                      Выйти
                    </button>
                  </form>
                </>
              ) : (
                <Link href="/login" className={navItem}>
                  Войти
                </Link>
              )}
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
