import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCirclePlus } from '@fortawesome/free-solid-svg-icons';
import { getProducts } from '@/db/queries';
import { PageTitle } from '@/components/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Продукты — ФитоСинергия' };

function scoreTone(score: number | null) {
  if (score === null) return 'bg-ink/10 text-ink/60';
  if (score >= 70) return 'bg-green-100 text-green-900';
  if (score >= 40) return 'bg-amber-100 text-amber-900';
  return 'bg-red-100 text-red-900';
}

/** Список разработанных продуктов — БАД и лекарственных средств. */
export default async function ProductsPage() {
  const products = await getProducts();

  return (
    <main>
      <PageTitle>Продукты</PageTitle>

      <div className="mt-6 flex justify-center">
        <Link
          href="/constructor"
          className="flex flex-col items-center gap-2 text-white/85 transition-opacity hover:opacity-100"
        >
          <span className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-ink text-2xl text-white">
            <FontAwesomeIcon icon={faCirclePlus} />
          </span>
          <span className="border-b border-white/50 pb-1 text-sm">Создать продукт</span>
        </Link>
      </div>

      <section className="px-5 py-8">
        <div className="panel mx-auto w-fit max-w-full px-8 py-10 text-ink">
          {products.length === 0 ? (
            <p className="px-4 text-center text-ink/70">
              Продуктов пока нет. Соберите рецептуру в{' '}
              <Link href="/constructor" className="underline">
                конструкторе
              </Link>{' '}
              и сохраните её.
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/products/${p.id}`}
                    className="flex h-full flex-col gap-2 rounded-[10px] bg-white p-4 shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-medium leading-snug">{p.name}</span>
                        <span className="mt-1 block text-xs text-ink/60">
                          {p.kindLabel}
                          {p.dosageForm ? ` · ${p.dosageForm}` : ''}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded px-2 py-1 text-sm tabular-nums ${scoreTone(p.score)}`}
                        title="Итоговая оценка рецептуры"
                      >
                        {p.score ?? '—'}
                      </span>
                    </span>

                    <span className="mt-auto block text-xs text-ink/45">
                      версий: {p.versionCount}
                      {p.lastVersion ? ` · последняя v${p.lastVersion}` : ''}
                      {p.itemCount ? ` · компонентов: ${p.itemCount}` : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
