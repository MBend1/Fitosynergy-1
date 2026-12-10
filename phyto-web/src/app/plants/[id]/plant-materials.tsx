'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FilterBar, type FilterValues } from '@/components/filter-bar';
import { RevealPanel } from '@/components/animated-height';
import { formatDate, toTimestamp } from '@/lib/dates';

export type PlantMaterial = {
  id: number;
  name: string;
  supplier: string | null;
  batchNumber: string | null;
  producedAt: Date | number | string | null;
  typeName: string;
  typeKind: string;
  assayMethod: string | null;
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
 * Сырьё конкретного растения с динамической фильтрацией:
 * фильтры применяются сразу при вводе, без перезагрузки.
 */
export function PlantMaterials({ materials }: { materials: PlantMaterial[] }) {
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
        (m.supplier ?? '').toLowerCase().includes(query) ||
        (m.batchNumber ?? '').toLowerCase().includes(query);
      const produced = toTimestamp(m.producedAt);
      const matchesFrom = fromTs === null || (produced !== null && produced >= fromTs);
      const matchesTo = toTs === null || (produced !== null && produced <= toTs);
      return matchesQuery && (!filters.kind || m.typeKind === filters.kind) && matchesFrom && matchesTo;
    });
  }, [materials, filters]);

  if (materials.length === 0) {
    return (
      <p className="mt-4 text-sm text-white/70">
        Партий сырья пока нет.{' '}
        <Link href="/materials/new" className="underline">
          Добавить партию сырья
        </Link>
      </p>
    );
  }

  return (
    <>
      <div className="mt-4">
        <FilterBar
          kinds={kinds}
          onChange={setFilters}
          variant="dark"
          searchPlaceholder="Название партии или поставщик"
        />
        <p className="mt-3 text-sm text-white/60">
          Найдено: {filtered.length} из {materials.length}
        </p>
      </div>

      {/* высота области перетекает плавно при смене числа карточек */}
      <RevealPanel
        minSpinnerMs={0}
        trigger={`${filters.kind ?? ''}|${filters.q ?? ''}|${filters.from ?? ''}|${filters.to ?? ''}`}
      >
        {() =>
          filtered.length === 0 ? (
            <p className="mt-6 animate-[card-in_0.6s_ease-out] text-sm text-white/70">
              По заданным условиям партий нет.
            </p>
          ) : (
            // key по фильтрам пересоздаёт список — анимация проигрывается заново
            <ul
              key={`${filters.kind ?? ''}|${filters.q ?? ''}|${filters.from ?? ''}|${filters.to ?? ''}`}
              className="mt-6 grid gap-4 md:grid-cols-2"
            >
              {filtered.map((m, i) => (
                <li
                  key={m.id}
                  className="card-enter"
                  style={{ '--stagger': `${Math.min(i, 12) * 110}ms` } as React.CSSProperties}
                >
                  <Link
                    href={`/materials/${m.id}`}
                    className="block rounded-[10px] bg-paper p-5 text-ink shadow-lg transition-transform duration-300 hover:-translate-y-0.5"
                  >
                    <p className="text-card-label">{m.name}</p>
                    <p className="mt-1 text-sm text-ink/60">
                      {m.typeName} · {TYPE_KIND[m.typeKind] ?? m.typeKind}
                    </p>
                    <p className="mt-2 text-xs text-ink/50">
                      {m.supplier ?? 'поставщик не указан'}
                      {m.batchNumber ? ` · партия ${m.batchNumber}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-ink/45">
                      {formatDate(m.producedAt)
                        ? `дата производства: ${formatDate(m.producedAt)}`
                        : 'дата производства не указана'}
                      {m.assayMethod ? ` · ${m.assayMethod}` : ''}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </RevealPanel>
    </>
  );
}
