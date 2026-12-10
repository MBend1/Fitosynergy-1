'use client';

import { Panel, PanelTitle } from '@/components/ui';
import type { EffectAccumulation, Finding } from '@/lib/domain/dose';

const FINDING_STYLE: Record<Finding['type'], { label: string; cls: string }> = {
  contraindication: { label: 'Противопоказание', cls: 'border-red-300 bg-red-50 text-red-900' },
  antagonism: { label: 'Антагонизм', cls: 'border-amber-300 bg-amber-50 text-amber-900' },
  synergy: { label: 'Синергия', cls: 'border-green-300 bg-green-50 text-green-900' },
};

/**
 * Сработавшие правила совместимости и накопление однотипных эффектов.
 *
 * Два раздела в одной панели, потому что это один вид анализа (п. 4.2.5 ТЗ):
 * правила описывают пары соединений, накопление — совпадение эффектов у
 * нескольких соединений. Пользователю важно увидеть и то, и другое, указав
 * источник: у правила источник берётся из базы, у накопления — из справочника
 * эффектов.
 */
export function CompatibilityPanel({
  findings,
  accumulations,
  itemCount,
}: {
  findings: Finding[];
  accumulations: EffectAccumulation[];
  itemCount: number;
}) {
  const total = findings.length + accumulations.length;

  return (
    <Panel>
      <PanelTitle aside={<span className="text-ink/40">({total})</span>}>
        Синергия и совместимость
      </PanelTitle>

      {findings.length === 0 && accumulations.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">
          {itemCount < 2
            ? 'Добавьте второе растение — правила проверяют пары соединений.'
            : 'Сработавших правил нет: в рецептуре нет пар соединений, для которых заданы правила, и нет совпадающих эффектов.'}
        </p>
      ) : (
        <>
          {findings.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {findings.map((f, i) => {
                const style = FINDING_STYLE[f.type];
                return (
                  <li
                    key={`${f.type}-${f.aName}-${f.bName}-${i}`}
                    className={`rounded border px-3 py-2 text-sm ${style.cls}`}
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <strong>{style.label}</strong>
                      <span>
                        {f.aName} + {f.bName}
                      </span>
                      <span className="ml-auto text-xs opacity-60">источник: {f.source}</span>
                    </div>
                    <p className="mt-1 text-xs opacity-80">{f.note}</p>
                    {f.suppressed?.length ? (
                      <p className="mt-1 border-t border-current/20 pt-1 text-[0.7rem] opacity-70">
                        Для этой пары в базе есть и другие правила, но действует более строгое:{' '}
                        {f.suppressed
                          .map((s) => `${FINDING_STYLE[s.type].label.toLowerCase()} — «${s.note}»`)
                          .join('; ')}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {accumulations.length > 0 ? (
            <div className="mt-4">
              <h4 className="text-sm text-ink/70">
                Накопление однотипных эффектов ({accumulations.length})
              </h4>
              <p className="mt-1 text-xs text-ink/50">
                Несколько соединений дают один и тот же эффект — действие складывается.
              </p>
              <ul className="mt-2 space-y-2">
                {accumulations.map((a) => (
                  <li
                    key={a.name}
                    className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <strong>Накопление</strong>
                      <span>{a.name}</span>
                      <span className="ml-auto text-xs opacity-60">
                        соединений: {a.substanceIds.length} · вес{' '}
                        {a.totalWeight.toFixed(2).replace(/\.?0+$/, '')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs opacity-80">{a.substanceNames.join(' + ')}</p>
                    <p className="mt-0.5 text-[0.7rem] opacity-60">
                      {a.hasMain
                        ? 'есть ключевой эффект (вес 1,0)'
                        : 'только дополнительные эффекты (вес 0,4)'}{' '}
                      · источник: справочник эффектов соединений
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}
