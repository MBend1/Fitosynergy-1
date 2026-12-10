'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCirclePlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import Link from 'next/link';
import { Panel, PanelTitle } from '@/components/ui';
import type { Material } from './types';

export type RecipeItem = { materialId: number; massMg: number };

/** Левая колонка конструктора: состав продукта из партий сырья. */
export function RecipeContent({
  materials,
  items,
  onAdd,
  onRemove,
  onMassChange,
}: {
  materials: Material[];
  items: RecipeItem[];
  onAdd: (materialId: number) => void;
  onRemove: (materialId: number) => void;
  onMassChange: (materialId: number, massMg: number) => void;
}) {
  const available = materials.filter((m) => !items.some((i) => i.materialId === m.id));
  const totalMass = items.reduce((sum, i) => sum + i.massMg, 0);

  return (
    <Panel>
      <PanelTitle>Содержимое продукта</PanelTitle>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">
          Рецептура пуста. Добавьте сырьё из списка ниже.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => {
            const material = materials.find((m) => m.id === item.materialId);
            return (
              <li key={item.materialId} className="rounded border border-ink/15 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{material?.name}</p>
                    <p className="text-xs text-ink/50">
                      {material?.plantName} · {material?.typeName}
                      {material?.supplier ? ` · ${material.supplier}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(item.materialId)}
                    className="text-ink/40 transition-colors hover:text-red-700 print:hidden"
                    aria-label={`Убрать ${material?.name}`}
                  >
                    <FontAwesomeIcon icon={faXmark} className="text-base" />
                  </button>
                </div>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  Масса
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={item.massMg}
                    onChange={(e) =>
                      onMassChange(item.materialId, Math.max(0, Number(e.target.value)))
                    }
                    className="w-24 rounded-md border border-ink/30 px-2 py-1 text-right"
                  />
                  мг
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-4 border-t border-ink/20 pt-2 text-sm">
        Общая масса продукта: <strong>{totalMass} мг</strong>
      </p>

      <h4 className="mt-5 border-b border-ink/30 pb-1 text-sm font-medium">Добавить сырьё</h4>
      <ul className="mt-3 space-y-2 print:hidden">
        {available.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onAdd(m.id)}
              className="flex w-full items-start gap-2 rounded border border-ink/15 px-3 py-2 text-left text-sm transition-colors hover:bg-ink hover:text-white"
            >
              <FontAwesomeIcon icon={faCirclePlus} className="mt-0.5 text-ink/50" />
              <span className="flex-1">
                <span className="block">{m.name}</span>
                <span className="block text-xs opacity-60">
                  {m.plantName} · {m.typeName}
                </span>
              </span>
            </button>
          </li>
        ))}
        {available.length === 0 ? (
          <li className="text-sm text-ink/50">
            Всё сырьё уже добавлено.{' '}
            <Link href="/materials/new" className="underline">
              Добавить партию
            </Link>
          </li>
        ) : null}
      </ul>
    </Panel>
  );
}
