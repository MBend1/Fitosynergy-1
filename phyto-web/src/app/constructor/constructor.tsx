'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeftLong,
  faArrowRightLong,
  faArrowRotateLeft,
  faPrint,
  faWandMagicSparkles,
} from '@fortawesome/free-solid-svg-icons';
import { Btn, Panel, PanelTitle, PageTitle } from '@/components/ui';
import {
  calculateDoses,
  checkCompatibility,
  calculateScore,
  findEffectAccumulation,
  balanceRecipe,
  type MaterialSubstanceRow,
} from '@/lib/domain/dose';
import type { Effect, Material, Rule } from './types';
import { RecipeContent, type RecipeItem } from './recipe-content';
import { ProductForm } from './product-form';
import { loadVersionForEditing } from '@/db/actions';
import { DosesTable } from './doses-table';
import { CompatibilityPanel } from './compatibility-panel';

const DEFAULT_MASS_MG = 1000;

/**
 * Конструктор продукта (БАД / лекарственное средство).
 *
 * Продукт собирается из партий сырья. Именно здесь — и только здесь —
 * содержание веществ сравнивается с нормативами: на этапе создания растения
 * или партии сырья концентрация не проверяется.
 */
export function Constructor({
  materials,
  rules,
  effects,
  canSeeAdmin,
}: {
  materials: Material[];
  rules: Rule[];
  effects: Effect[];
  /** открыт ли пользователю раздел «Данные» — от этого зависит нижняя ссылка */
  canSeeAdmin: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<RecipeItem[]>([]);

  // доработка существующего продукта: ?edit=<id>&v=<версия>
  const editId = searchParams.get('edit');
  const editVersion = searchParams.get('v');
  const [loaded, setLoaded] = useState<{
    productId: number;
    name: string;
    kind: 'supplement' | 'medicine';
    dosageForm: string;
    version: number;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    loadVersionForEditing(Number(editId), editVersion ? Number(editVersion) : undefined).then(
      (result) => {
        if (cancelled) return;
        if (result.ok) {
          setItems(result.items);
          setLoaded({
            productId: result.productId,
            name: result.name,
            kind: result.kind,
            dosageForm: result.dosageForm,
            version: result.version,
          });
        } else {
          setLoadError(result.error);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [editId, editVersion]);

  const rows: MaterialSubstanceRow[] = useMemo(
    () =>
      materials.flatMap((m) =>
        m.substances.map((s) => ({
          materialId: m.id,
          substanceId: s.substanceId,
          substanceName: s.substanceName,
          contentPercent: s.contentPercent,
          minMg: s.minMg,
          maxMg: s.maxMg,
          normSource: s.normSource ?? 'none',
        })),
      ),
    [materials],
  );

  const doses = useMemo(() => calculateDoses(items, rows), [items, rows]);
  const findings = useMemo(() => checkCompatibility(doses, rules), [doses, rules]);
  // накопление однотипных эффектов — отдельный вид предупреждения (4.2.5)
  const accumulations = useMemo(
    () => findEffectAccumulation(doses, effects),
    [doses, effects],
  );
  const score = useMemo(
    () => calculateScore(doses, findings, accumulations),
    [doses, findings, accumulations],
  );
  const warningsCount = findings.length + accumulations.length;

  const add = (materialId: number) =>
    setItems((prev) => [...prev, { materialId, massMg: DEFAULT_MASS_MG }]);
  const remove = (materialId: number) =>
    setItems((prev) => prev.filter((i) => i.materialId !== materialId));
  const setMass = (materialId: number, massMg: number) =>
    setItems((prev) => prev.map((i) => (i.materialId === materialId ? { ...i, massMg } : i)));

  /**
   * Автосбалансирование (раздел 4.2.6 ТЗ): подбирается масса каждой партии,
   * чтобы все её вещества попали в нормативы. Прежнее состояние запоминается —
   * ТЗ требует обратимости, поэтому кнопка «Отменить балансировку» возвращает
   * массы как было.
   */
  const [beforeBalance, setBeforeBalance] = useState<RecipeItem[] | null>(null);
  const [balanceWarning, setBalanceWarning] = useState<string | null>(null);

  const balance = () => {
    const result = balanceRecipe(items, rows);
    setBeforeBalance(items);
    setItems(result.ingredients);
    setBalanceWarning(result.warning);
  };

  const undoBalance = () => {
    if (beforeBalance) setItems(beforeBalance);
    setBeforeBalance(null);
    setBalanceWarning(null);
  };

  return (
    <div className="mx-auto w-[94%] max-w-[1300px] pb-16">
      <div className="mt-4">
        <PageTitle className="w-full max-w-none">Конструктор продукта</PageTitle>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 print:hidden">
        <Btn
          type="button"
          onClick={balance}
          disabled={items.length === 0}
          className="px-4 py-2 text-sm"
          title="Подобрать массу сырья так, чтобы все дозы попали в норматив"
        >
          <FontAwesomeIcon icon={faWandMagicSparkles} />
          Автоматически сбалансировать
        </Btn>
        {beforeBalance ? (
          <Btn
            type="button"
            onClick={undoBalance}
            className="border-ink/30 bg-transparent px-4 py-2 text-sm text-ink hover:bg-ink hover:text-paper"
            title="Вернуть массы, которые были до балансировки"
          >
            <FontAwesomeIcon icon={faArrowRotateLeft} />
            Отменить балансировку
          </Btn>
        ) : null}
        <Btn type="button" onClick={() => window.print()} className="px-4 py-2 text-sm">
          <FontAwesomeIcon icon={faPrint} />
          Печать
        </Btn>
      </div>

      <p className="mt-3 max-w-[900px] text-sm text-white/70">
        Проверка соответствия дозировок нормативам выполняется здесь — при формировании
        продукта. Концентрация сырья сама по себе не проверяется: она плавает от партии к партии.
      </p>

      {/* §4.2.6: если все дозы в норму привести нельзя — явное сообщение */}
      {balanceWarning ? (
        <div
          role="status"
          className="mt-3 flex flex-wrap items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 print:hidden"
        >
          <span className="flex-1">{balanceWarning}</span>
          <button
            type="button"
            onClick={undoBalance}
            className="rounded-lg border border-amber-700/40 px-3 py-1 text-xs hover:bg-amber-100"
          >
            Вернуть прежние массы
          </button>
        </div>
      ) : null}

      {/* доработка существующего продукта: загружена версия из истории */}
      {loaded ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm">
          <span>
            Доработка продукта <strong>«{loaded.name}»</strong> на основе версии v
            {loaded.version}
            <span className="text-white/60"> — сохранение создаст версию v{loaded.version + 1}</span>
          </span>
          <Link
            href={`/products/${loaded.productId}`}
            className="ml-auto text-white/70 underline hover:text-white"
          >
            Открыть карточку
          </Link>
        </div>
      ) : null}

      {loadError ? (
        <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900">
          Не удалось загрузить версию: {loadError}
        </p>
      ) : null}

      <ProductForm
        items={items}
        existing={loaded ?? undefined}
        onSaved={(id) => {
          router.push(`/products/${id}`);
          router.refresh();
        }}
      />

      <div className="mt-5 grid gap-6 lg:grid-cols-[340px_1fr]">
        <RecipeContent
          materials={materials}
          items={items}
          onAdd={add}
          onRemove={remove}
          onMassChange={setMass}
        />

        <div className="space-y-6">
          <Panel>
            <PanelTitle
              aside={
                <div className="flex items-baseline gap-2">
                  <span className="text-[2.5rem] font-extralight leading-none">{score.score}</span>
                  <span className="text-sm text-ink/50">/ 100</span>
                </div>
              }
            >
              Итог продукта
            </PanelTitle>

            {items.length === 0 ? (
              <p className="mt-4 text-sm text-ink/60">
                Добавьте сырьё, чтобы увидеть расчёт дозировок и предупреждения.
              </p>
            ) : (
              <>
                <p className="mt-3 text-sm text-ink/70">
                  Веществ в продукте: <strong>{doses.length}</strong> · предупреждений:{' '}
                  <strong>{warningsCount}</strong>
                  {accumulations.length > 0 ? (
                    <span className="text-ink/50">
                      {' '}
                      (в т. ч. накоплений эффектов: {accumulations.length})
                    </span>
                  ) : null}
                </p>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink/60">
                  {score.breakdown
                    .filter((b) => b.count > 0)
                    .map((b) => {
                      // штраф за накопление — уже итоговая сумма по всем
                      // накоплениям, умножать его на количество нельзя
                      const total =
                        b.label === 'Накопление эффектов' ? b.delta : b.delta * b.count;
                      return (
                        <li key={b.label}>
                          {b.label}:{' '}
                          {b.label === 'Накопление эффектов' ? `${b.count} шт.` : `${b.count} × ${b.delta}`}{' '}
                          ={' '}
                          <strong className={total < 0 ? 'text-red-700' : 'text-green-700'}>
                            {total > 0 ? '+' : ''}
                            {total}
                          </strong>
                        </li>
                      );
                    })}
                </ul>
              </>
            )}
          </Panel>

          <DosesTable doses={doses} />
          <CompatibilityPanel
            findings={findings}
            accumulations={accumulations}
            itemCount={items.length}
          />
        </div>
      </div>

      <nav className="mt-8 flex flex-wrap items-center justify-center gap-3 print:hidden">
        <Btn as={Link} href="/materials" className="px-4 py-2">
          <FontAwesomeIcon icon={faArrowLeftLong} />
          Сырьё
        </Btn>
        {/* «Данные» есть не у всех ролей: ссылка ведёт в раздел, закрытый
            для разработчика, поэтому показываем её только тем, кому он открыт */}
        {canSeeAdmin ? (
          <Btn as={Link} href="/admin" className="px-4 py-2">
            Данные базы
            <FontAwesomeIcon icon={faArrowRightLong} />
          </Btn>
        ) : (
          <Btn as={Link} href="/products" className="px-4 py-2">
            Мои продукты
            <FontAwesomeIcon icon={faArrowRightLong} />
          </Btn>
        )}
      </nav>
    </div>
  );
}
