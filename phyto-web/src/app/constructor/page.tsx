import { getConstructorData } from '@/db/constructor-data';
import { getCurrentUser } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { Constructor } from './constructor';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Конструктор продукта — ФитоСинергия' };

export default async function ConstructorPage() {
  const [{ materials, rules, effects }, user] = await Promise.all([
    getConstructorData(),
    getCurrentUser(),
  ]);
  // ссылка в раздел «Данные» показывается только тем, кому он открыт
  const canSeeAdmin = can(user?.role, 'admin.access');

  return (
    <Constructor
      materials={materials}
      rules={rules}
      effects={effects}
      canSeeAdmin={canSeeAdmin}
    />
  );
}
