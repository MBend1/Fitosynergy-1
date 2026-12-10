import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { IMPORT_TABLES, getImportTable } from '@/lib/csv/meta';
import { Panel } from '@/components/ui';
import { getTableCounts } from '@/db/tables';
import { previewImport, runImport } from '@/db/import-actions';
import { requirePermission } from '@/lib/auth/actions';
import { ImportForm } from './import-form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Импорт CSV — ФитоСинергия' };

/**
 * Импорт CSV (F-10 ТЗ).
 *
 * Таблицы идут в порядке «сначала справочники»: поставщики и растения нужны
 * для партий, партии — для их состава. Если загрузить зависимый файл раньше,
 * импорт честно откажется со ссылкой на отсутствующую запись.
 *
 * Доступ — по праву `import.run` (Эксперт и Администратор, ТЗ 4.2.10).
 */
export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  await requirePermission('import.run', '/admin/import');

  const [{ table }, counts] = await Promise.all([searchParams, getTableCounts()]);
  const active = getImportTable(table ?? '') ?? IMPORT_TABLES[0];

  return (
    <main className="mx-auto w-[94%] max-w-[1200px] py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-section font-extralight">Импорт CSV</h1>
        <Link href="/admin" className="flex items-center gap-1.5 text-white/80 hover:text-white">
          <FontAwesomeIcon icon={faArrowLeft} />
          К данным базы
        </Link>
      </div>

      <p className="mt-1 max-w-3xl text-white/70">
        Загрузка справочников из внешних систем. Файл сначала проверяется целиком, и только
        затем пишется в базу <strong>одной транзакцией</strong>: если хотя бы одна строка
        неверна, не применяется ничего.
      </p>

      <nav className="mt-6 flex flex-wrap gap-2">
        {IMPORT_TABLES.map((t) => {
          const isActive = t.table === active.table;
          return (
            <Link
              key={t.table}
              href={`/admin/import?table=${t.table}`}
              className={
                isActive
                  ? 'flex items-center gap-1.5 rounded-lg border border-ink bg-paper px-4 py-2 text-ink'
                  : 'btn rounded-lg border px-4 py-2'
              }
            >
              {t.label}{' '}
              <span className="text-sm opacity-60">
                {counts[t.table as keyof typeof counts] ?? 0}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-6">
        <Panel className="rounded-xl">
          <header className="border-b border-ink/40 pb-2">
            <h2 className="text-xl">{active.label}</h2>
            <p className="text-sm text-ink/60">{active.description}</p>
          </header>

          <div className="mt-4 max-w-3xl">
            <ImportForm
              key={active.table}
              spec={active}
              preview={previewImport}
              run={runImport}
            />
          </div>
        </Panel>
      </div>

      <p className="mt-6 max-w-3xl text-sm text-white/60">
        Демонстрационные данные помечены в базе и не предназначены для медицинского применения.
        Импортированные записи сохраняются с отметкой «добавлено пользователем».
      </p>
    </main>
  );
}
