'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCirclePlus } from '@fortawesome/free-solid-svg-icons';
import { PageTitle } from '@/components/ui';
import { PictureCard } from '@/components/picture-card';
import { FilterBar, type FilterValues } from '@/components/filter-bar';
import { RevealPanel } from '@/components/animated-height';
import { formatDate, toTimestamp } from '@/lib/dates';

export type MaterialCard = {
  id: number;
  name: string;
  plantName: string;
  latin: string;
  supplier: string | null;
  batchNumber: string | null;
  producedAt: Date | number | string | null;
  typeName: string;
  typeKind: string;
  image: string | null;
  /** действующие вещества партии — главное отличие партий одного растения */
  substances: { substanceName: string; contentPercent: number }[];
};

const TYPE_KIND: Record<string, string> = {
  dry: 'сухое',
  liquid: 'жидкое',
  extract: 'экстракт',
  concentrate: 'концентрат',
  oil: 'масло',
  other: 'прочее',
};

/**
 * Каталог сырья с динамической фильтрацией: результаты пересчитываются
 * на клиенте при каждом вводе, без перезагрузки страницы.
 */
export function MaterialsCatalog({ materials }: { materials: MaterialCard[] }) {
  const [filters, setFilters] = useState<FilterValues>({});

  const kinds = useMemo(
    () =>
      [...new Set(materials.map((m) => m.typeKind))].map((k) => ({
        value: k,
        label: TYPE_KIND[k] ?? k,
      })),
    [materials],
  );

  const filtered = useMemo(() => {
    const query = (filters.q ?? '').trim().toLowerCase();
    const fromTs = filters.from ? new Date(`${filters.from}T00:00:00`).getTime() : null;
    const toTs = filters.to ? new Date(`${filters.to}T23:59:59`).getTime() : null;

    return materials.filter((m) => {
      const matchesQuery =
        !query ||
        m.name.toLowerCase().includes(query) ||
        m.plantName.toLowerCase().includes(query) ||
        m.latin.toLowerCase().includes(query) ||
        (m.supplier ?? '').toLowerCase().includes(query) ||
        (m.batchNumber ?? '').toLowerCase().includes(query);

      const produced = toTimestamp(m.producedAt);
      const matchesFrom = fromTs === null || (produced !== null && produced >= fromTs);
      const matchesTo = toTs === null || (produced !== null && produced <= toTs);

      return (
        matchesQuery && (!filters.kind || m.typeKind === filters.kind) && matchesFrom && matchesTo
      );
    });
  }, [materials, filters]);

  return (
    <main>
      <PageTitle>Сырьё</PageTitle>

      <div className="mt-6 flex justify-center">
        <Link
          href="/materials/new"
          className="flex flex-col items-center gap-2 text-white/85 transition-opacity hover:opacity-100"
        >
          <span className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-ink text-2xl text-white">
            <FontAwesomeIcon icon={faCirclePlus} />
          </span>
          <span className="border-b border-white/50 pb-1 text-sm">Добавить сырьё</span>
        </Link>
      </div>

      <section className="px-5 py-8">
        {/* фон панели раскрывается из строки поиска, затем появляются карточки */}
        <RevealPanel
          trigger={`${filters.kind ?? ''}|${filters.q ?? ''}|${filters.from ?? ''}|${filters.to ?? ''}`}
          className="panel mx-auto w-[1376px] max-w-full px-8 py-10 text-ink"
          head={
            <FilterBar
              kinds={kinds}
              onChange={setFilters}
              searchPlaceholder="Партия, растение или поставщик"
            />
          }
        >
          {() => (
            <>
              <p className="mt-4 text-center text-sm text-ink/60">
                Найдено: {filtered.length} из {materials.length}
              </p>
              <div className="mt-8">
                {filtered.length === 0 ? (
                  <p className="animate-[card-in_0.6s_ease-out] text-center text-ink">
                    По заданным условиям партий нет.
                  </p>
                ) : (
                  // key по фильтрам пересоздаёт список — анимация проигрывается заново
                  <ul
                    key={`${filters.kind ?? ''}|${filters.q ?? ''}|${filters.from ?? ''}|${filters.to ?? ''}`}
                    className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {filtered.map((m) => {
                      const produced = formatDate(m.producedAt);
                      return (
                        <li key={m.id}>
                          <PictureCard
                            href={`/materials/${m.id}`}
                            image={m.image}
                            title={m.name}
                            subtitle={`${m.plantName} · ${m.typeName}`}
                            meta={
                              <>
                                {m.supplier ?? 'поставщик не указан'}
                                {produced ? ` · от ${produced}` : ''}
                                {/* состав — главное отличие партий одного растения */}
                                {m.substances.length > 0 ? (
                                  <>
                                    <br />
                                    {m.substances
                                      .slice(0, 2)
                                      .map((s) => `${s.substanceName} ${s.contentPercent} %`)
                                      .join(' · ')}
                                    {m.substances.length > 2 ? ' …' : ''}
                                  </>
                                ) : null}
                              </>
                            }
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </RevealPanel>
      </section>
    </main>
  );
}
