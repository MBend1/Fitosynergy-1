import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFileImport } from '@fortawesome/free-solid-svg-icons';
import { getAllTables, getTableCounts, getTableRawValues, getRefOptions } from '@/db/tables';
import { getTableMeta, isReadOnlyTable } from '@/db/table-meta';
import { Panel } from '@/components/ui';
import { requirePermission } from '@/lib/auth/actions';
import { can } from '@/lib/auth/roles';
import { TableEditor } from './table-editor';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Данные — ФитоСинергия' };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  // «Данные» — только для Эксперта и Администратора (ТЗ 4.2.11):
  // у Разработчика права администратора нет, его уводит на отказ.
  const user = await requirePermission('admin.access', '/admin');

  const [{ table }, tables, counts] = await Promise.all([
    searchParams,
    getAllTables(),
    getTableCounts(),
  ]);

  const active = tables.find((t) => t.key === table) ?? tables[0];

  // править записи вправе только администратор; эксперт видит раздел только для чтения
  const canEdit = can(user.role, 'admin.edit');
  const tableMeta =
    isReadOnlyTable(active.key) || !canEdit ? null : getTableMeta(active.key);
  const [raw, refOptions] = await Promise.all([
    getTableRawValues(active.key),
    getRefOptions(),
  ]);

  return (
    <main className="mx-auto w-[94%] max-w-[1400px] py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-section font-extralight">Данные базы</h1>
        <Link
          href="/admin/import"
          className="btn rounded-lg px-4 py-2"
          title="Загрузка справочников из CSV-файла"
        >
          <FontAwesomeIcon icon={faFileImport} />
          Импорт CSV
        </Link>
      </div>
      <p className="mt-1 text-white/70">
        Просмотр содержимого SQLite-базы <code>data/app.db</code>. Файл лежит в каталоге проекта,
        его можно открыть любым SQLite-клиентом или пересоздать командой{' '}
        <code>npm run db:seed</code>.
      </p>

      {/* вкладки таблиц: скругление как у кнопки «Печать» (rounded-lg, 8px) */}
      <nav className="mt-6 flex flex-wrap gap-2">
        {tables.map((t) => {
          const isActive = t.key === active.key;
          return (
            <Link
              key={t.key}
              href={`/admin?table=${t.key}`}
              className={
                isActive
                  ? 'flex items-center gap-1.5 rounded-lg border border-ink bg-paper px-4 py-2 text-ink'
                  : 'btn rounded-lg border px-4 py-2'
              }
            >
              {t.label}{' '}
              <span className="text-sm opacity-60">
                {counts[t.key as keyof typeof counts] ?? 0}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Панель по ширине содержимого: w-fit + max-w не даёт выйти за экран,
          mx-auto центрирует, rounded-* скругляет углы */}
      <div className="mt-6 flex justify-center">
        <Panel className="w-fit max-w-full rounded-xl">
          <header className="border-b border-ink/40 pb-2">
            <h2 className="text-xl">{active.label}</h2>
            <p className="text-sm text-ink/60">
              {active.description} · записей: <strong>{active.rows.length}</strong>
            </p>
          </header>

          <div className="mt-4 max-w-full">
            <TableEditor
              meta={tableMeta}
              columns={active.columns}
              rows={active.rows as (string | number | null)[][]}
              rowKeys={raw.rowKeys}
              initialValues={raw.initialValues}
              refOptions={refOptions}
            />
          </div>
        </Panel>
      </div>
    </main>
  );
}
