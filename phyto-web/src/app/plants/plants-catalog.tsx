'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCirclePlus, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { PageTitle } from '@/components/ui';
import { PictureCard } from '@/components/picture-card';
import { RevealPanel } from '@/components/animated-height';

export type PlantCard = {
  id: number;
  ruName: string;
  latinName: string;
  family: string | null;
  image: string | null;
};

const SELECT_ARROW = {
  backgroundImage:
    "url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23f5f5f5' d='M1.4 1.4 6 6l4.6-4.6L12 2.8 6 6.8 0 2.8z'/%3E%3C/svg%3E\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 1.1rem center',
} as const;

/** База растений с динамической фильтрацией: результаты пересчитываются при вводе. */
export function PlantsCatalog({ plants }: { plants: PlantCard[] }) {
  const [q, setQ] = useState('');
  const [family, setFamily] = useState('');

  const families = useMemo(
    () => [...new Set(plants.map((p) => p.family).filter(Boolean))] as string[],
    [plants],
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return plants.filter((p) => {
      const matchesQuery =
        !query ||
        p.ruName.toLowerCase().includes(query) ||
        p.latinName.toLowerCase().includes(query);
      const matchesFamily = !family || p.family === family;
      return matchesQuery && matchesFamily;
    });
  }, [plants, q, family]);

  return (
    <main>
      <PageTitle>База растений</PageTitle>

      {/* кнопка «Добавить растение» — как `.add-plant` в оригинале */}
      <div className="mt-6 flex justify-center">
        <Link
          href="/plants/new"
          className="flex flex-col items-center gap-2 text-white/85 transition-opacity hover:opacity-100"
          title="Добавить новое растение"
        >
          <span className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-ink text-2xl text-white">
            <FontAwesomeIcon icon={faCirclePlus} />
          </span>
          <span className="border-b border-white/50 pb-1 text-sm">Добавить растение</span>
        </Link>
      </div>

      <section className="px-5 py-8">
        {/* фон панели раскрывается из строки поиска, затем появляются карточки */}
        <RevealPanel
          trigger={`${q}|${family}`}
          className="panel mx-auto min-h-[421px] w-[1181px] max-w-full px-8 py-10 text-ink"
          head={
            <form
              onSubmit={(e) => e.preventDefault()}
              className="flex flex-wrap items-center justify-center gap-2.5"
            >
              <select
                value={family}
                onChange={(e) => setFamily(e.target.value)}
                className="h-[53px] cursor-pointer appearance-none rounded-lg border border-paper bg-ink py-0 pl-5 pr-12 text-base font-normal text-paper"
                style={SELECT_ARROW}
                aria-label="Семейство"
              >
                <option value="">Все семейства</option>
                {families.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Введите название растения"
                className="h-[53px] w-[340px] max-w-[70vw] rounded-lg border border-ink bg-paper px-5 text-ink outline-none placeholder:text-ink/50"
                aria-label="Поиск растения"
              />

              <button
                type="submit"
                className="btn h-[53px] px-6 text-base font-normal"
                title="Фильтр применяется сразу при вводе"
              >
                <FontAwesomeIcon icon={faMagnifyingGlass} />
                Поиск
              </button>

              {family || q ? (
                <button
                  type="button"
                  onClick={() => {
                    setFamily('');
                    setQ('');
                  }}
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
                Найдено: {filtered.length} из {plants.length}
              </p>
              {filtered.length === 0 ? (
                <p className="mt-8 animate-[card-in_0.6s_ease-out] text-center text-ink">
                  По запросу ничего не найдено.
                </p>
              ) : (
                // key по фильтру пересоздаёт список — анимация проигрывается заново
                <ul
                  key={`${q}|${family}`}
                  className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {filtered.map((p) => (
                    <li key={p.id}>
                      <PictureCard
                        href={`/plants/${p.id}`}
                        image={p.image}
                        title={p.ruName}
                        subtitle={<span className="italic">{p.latinName}</span>}
                        meta={p.family}
                      />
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
