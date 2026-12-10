import { redirect } from 'next/navigation';
import { Panel } from '@/components/ui';
import { getCurrentUser } from '@/lib/auth/session';
import { landingPath } from '@/lib/auth/roles';
import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Вход — ФитоСинергия' };

/**
 * Страница входа. Если пользователь уже вошёл — сразу в рабочий раздел:
 * повторный вход не нужен.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, user] = await Promise.all([searchParams, getCurrentUser()]);

  if (user) redirect(landingPath(user.role));

  return (
    <main className="mx-auto w-[90%] max-w-[460px] py-16">
      <h1 className="text-section font-extralight">Вход</h1>
      <p className="mt-1 text-sm text-white/70">
        Система для технологов и экспертов-фитохимиков. Доступ выдаёт администратор.
      </p>

      <Panel className="mt-6">
        <h2 className="text-card-label">Учётная запись</h2>
        <p className="mt-1 text-sm text-ink/60">
          Три роли по ТЗ: разработчик рецептур, эксперт-фитохимик, администратор.
        </p>
        <LoginForm next={next} />
      </Panel>

      <p className="mt-6 text-xs text-white/50">
        Демонстрационная версия. Учётные записи создаются администратором; пароли
        хранятся только в виде хеша.
      </p>
    </main>
  );
}
