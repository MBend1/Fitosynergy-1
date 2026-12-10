import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBan } from '@fortawesome/free-solid-svg-icons';
import { Panel } from '@/components/ui';
import { getCurrentUser } from '@/lib/auth/session';
import { roleLabel } from '@/lib/auth/roles';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Доступ закрыт — ФитоСинергия' };

/**
 * Отказ в доступе (раздел 4.2.11 ТЗ).
 * Показывается, когда у пользователя нет нужного права — например,
 * разработчик открыл администрирование.
 */
export default async function ForbiddenPage() {
  const user = await getCurrentUser();

  return (
    <main className="mx-auto w-[90%] max-w-[560px] py-16">
      <h1 className="flex items-center gap-3 text-section font-extralight">
        <FontAwesomeIcon icon={faBan} className="text-3xl" />
        Доступ закрыт
      </h1>

      <Panel className="mt-6">
        <p className="text-ink/80">
          {user
            ? `Роль «${roleLabel(user.role)}» не даёт доступа к этому разделу.`
            : 'Для доступа к этому разделу нужно войти.'}
        </p>
        <p className="mt-2 text-sm text-ink/60">
          Права выдаёт администратор. Если доступ нужен для работы — обратитесь к нему.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/" className="btn px-4 py-2 text-sm">
            На главную
          </Link>
          <Link
            href="/products"
            className="btn border-ink/30 bg-transparent px-4 py-2 text-sm text-ink hover:bg-ink hover:text-paper"
          >
            К продуктам
          </Link>
        </div>
      </Panel>
    </main>
  );
}
