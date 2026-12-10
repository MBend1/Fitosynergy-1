'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCirclePlus, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { PageTitle } from '@/components/ui';
import { RevealPanel } from '@/components/animated-height';
import { formatDate } from '@/lib/dates';

export type SupplierCard = {
  id: number;
  name: string;
  inn: string | null;
  contactPerson: string | null;
  contact: string | null;
  address: string | null;
  batchCount: number;
  firstSupply: number | null;
  lastSupply: number | null;
};

/** Каталог поставщиков с мгновенным поиском по наименованию и реквизитам. */
export function SuppliersCatalog({ suppliers }: { suppliers: SupplierCard[] }) {
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(query) ||
        (s.inn ?? '').toLowerCase().includes(query) ||
        (s.contactPerson ?? '').toLowerCase().includes(query) ||
        (s.address ?? '').toLowerCase().includes(query),
    );
  }, [suppliers, q]);

  return (
    <main>
      <PageTitle>Поставщики</PageTitle>

      <div className="mt-6 flex justify-center">
        <Link
          href="/suppliers/new"
          className="flex flex-col items-center gap-2 text-white/85 transition-opacity hover:opacity-100"
        >
          <span className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-ink text-2xl text-white">
            <FontAwesomeIcon icon={faCirclePlus} />
          </span>
          <span className="border-b border-white/50 pb-1 text-sm">Добавить поставщика</span>
        </Link>
      </div>

      <section className="px-5 py-8">
        {/* фон панели раскрывается из строки поиска, затем появляются карточки */}
        <RevealPanel
          trigger={q}
          className="panel mx-auto w-[748px] max-w-full px-8 py-10 text-ink"
          head={
            <form
              onSubmit={(e) => e.preventDefault()}
              className="flex flex-wrap items-center justify-center gap-2.5"
            >
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Название, ИНН, контактное лицо"
                className="h-[53px] w-[360px] max-w-[70vw] rounded-lg border border-ink bg-paper px-5 text-ink outline-none placeholder:text-ink/50"
                aria-label="Поиск поставщика"
              />
              <button
                type="submit"
                className="btn h-[53px] px-6 text-base font-normal"
                title="Поиск выполняется сразу при вводе"
              >
                <FontAwesomeIcon icon={faMagnifyingGlass} />
                Поиск
              </button>
              {q ? (
                <button
                  type="button"
                  onClick={() => setQ('')}
                  className="btn h-[53px] px-5 text-sm font-normal"
                >
                  Сбросить
                </button>
              ) : null}
            </form>
          }
        >
          {() => (
            <>
              <p className="mt-4 text-center text-sm text-ink/60">
                Найдено: {filtered.length} из {suppliers.length}
              </p>
              {filtered.length === 0 ? (
                <p className="mt-8 animate-[card-in_0.6s_ease-out] text-center text-ink">
                  {suppliers.length === 0
                    ? 'Поставщиков пока нет. Добавьте первого.'
                    : 'По запросу ничего не найдено.'}
                </p>
              ) : (
                  // key по запросу пересоздаёт список — анимация проигрывается заново
                  <ul key={q} className="mt-6 grid gap-4 sm:grid-cols-2">
                    {filtered.map((s) => (
                      <li key={s.id}>
                  <Link
                    href={`/suppliers/${s.id}`}
                    className="flex h-full flex-col gap-1 rounded-[10px] bg-white p-5 shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="block font-medium leading-snug">{s.name}</span>
                      <span className="shrink-0 rounded bg-ink/10 px-2 py-0.5 text-xs text-ink/70">
                        партий: {s.batchCount}
                      </span>
                    </span>

                    {s.inn ? (
                      <span className="text-xs text-ink/60">ИНН {s.inn}</span>
                    ) : null}
                    {s.contactPerson || s.contact ? (
                      <span className="text-xs text-ink/60">
                        {[s.contactPerson, s.contact].filter(Boolean).join(' · ')}
                      </span>
                    ) : null}
                    {s.address ? (
                      <span className="text-xs text-ink/50">{s.address}</span>
                    ) : null}

                      <span className="mt-auto pt-2 text-xs text-ink/40">
                        {s.batchCount === 0
                          ? 'партий ещё не было'
                          : `поставки: ${formatDate(s.firstSupply)} — ${formatDate(s.lastSupply)}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              )}
            </>
          )}
        </RevealPanel>
      </section>
    </main>
  );
}
