'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCircleCheck,
  faCircleExclamation,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { Panel, PanelTitle } from '@/components/ui';
import type { DoseResult, DoseStatus } from '@/lib/domain/dose';

const STATUS: Record<DoseStatus, { label: string; cls: string; icon: typeof faCircleCheck }> = {
  within: { label: 'в норме', cls: 'bg-green-100 text-green-900', icon: faCircleCheck },
  below: { label: 'ниже нормы', cls: 'bg-amber-100 text-amber-900', icon: faCircleExclamation },
  above: { label: 'выше нормы', cls: 'bg-red-100 text-red-900', icon: faTriangleExclamation },
  'no-norm': {
    label: 'норма не задана',
    cls: 'bg-gray-100 text-gray-700',
    icon: faCircleExclamation,
  },
};

/** Подпись источника нормы: откуда взята рамка min–max. */
function normSourceLabel(source: DoseResult['normSource']): string {
  if (source === 'regulation') return 'норма документа';
  if (source === 'none') return 'нормы нет';
  return 'рекомендация для растения';
}

/** Таблица фактического содержания соединений и их соответствия нормам. */
export function DosesTable({ doses }: { doses: DoseResult[] }) {
  return (
    <Panel>
      <PanelTitle>Расчёт активных веществ</PanelTitle>

      {doses.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">Пока соединений нет.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-ink text-paper">
                <th className="px-3 py-2 text-left font-medium">Соединение</th>
                <th className="px-3 py-2 text-right font-medium">Факт, мг</th>
                <th className="px-3 py-2 text-right font-medium">Норма, мг</th>
                <th className="px-3 py-2 text-left font-medium">Источник нормы</th>
                <th className="px-3 py-2 text-left font-medium">Статус</th>
              </tr>
            </thead>
            <tbody>
              {doses.map((d) => {
                const st = STATUS[d.status];
                return (
                  <tr key={d.substanceId} className="border-b border-ink/15">
                    <td className="px-3 py-2">{d.substanceName}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{d.actualMg}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-ink/60">
                      {d.minMg !== null && d.maxMg !== null ? `${d.minMg}–${d.maxMg}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-xs text-ink/50">
                      {normSourceLabel(d.normSource)}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs ${st.cls}`}>
                        <FontAwesomeIcon icon={st.icon} />
                        {st.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
