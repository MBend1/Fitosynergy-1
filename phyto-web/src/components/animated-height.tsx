'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Панель каталога с фиксированными размерами и индикатором загрузки.
 *
 * Размеры окна не анимируются и не меняются: ширина задаётся сеткой карточек,
 * высота — тоже. Чтобы окно сразу было нужной высоты, карточки рендерятся
 * с первого кадра, но невидимыми, а поверх них по центру крутится индикатор.
 * Так загрузка и готовый результат совпадают по габаритам — нет рывка
 * нижней границы окна.
 *
 * При фильтрации высота плавно подстраивается под новый список.
 */
export function RevealPanel({
  head,
  children,
  className = '',
  /** длительность плавного изменения высоты при фильтрации, мс */
  resizeDuration = 450,
  /** ключ: при его изменении высота пересчитывается плавно */
  trigger,
  /** сколько минимально показывать индикатор, мс */
  minSpinnerMs = 350,
}: {
  /** строка поиска и фильтров */
  head?: ReactNode;
  children: (ready: boolean) => ReactNode;
  className?: string;
  resizeDuration?: number;
  trigger?: unknown;
  minSpinnerMs?: number;
}) {
  const body = useRef<HTMLDivElement>(null);
  const lastHeight = useRef<number | null>(null);

  // загрузка: пока данные «не пришли», карточки прозрачны, спиннер виден
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setLoaded(true), minSpinnerMs);
    return () => window.clearTimeout(id);
  }, [minSpinnerMs]);

  // Плавное изменение высоты — только при фильтрации,
  // при первой загрузке высоту не трогаем: окно уже верного размера
  const firstRun = useRef(true);

  useLayoutEffect(() => {
    if (!loaded) return;
    const el = body.current;
    if (!el) return;

    if (firstRun.current) {
      firstRun.current = false;
      el.style.height = '';
      el.style.overflow = '';
      return;
    }

    const from = lastHeight.current ?? el.getBoundingClientRect().height;
    el.style.height = `${from}px`;
    el.style.overflow = 'hidden';

    const raf = requestAnimationFrame(() => {
      const to = el.scrollHeight;
      lastHeight.current = to;
      if (Math.abs(to - from) < 1) {
        el.style.height = '';
        el.style.overflow = '';
        return;
      }
      el.style.transition = `height ${resizeDuration}ms ${EASE}`;
      el.style.height = `${to}px`;
    });

    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, loaded]);

  return (
    <div className={className}>
      {head}

      <div
        ref={body}
        // относительное позиционирование для наложения индикатора
        className="relative"
        onTransitionEnd={(e) => {
          if (e.propertyName !== 'height') return;
          const el = body.current;
          if (!el) return;
          el.style.height = '';
          el.style.overflow = '';
          el.style.transition = '';
          lastHeight.current = null;
        }}
      >
        {/* Карточки в разметке всегда — они задают высоту окна,
            пока данные грузятся, просто прозрачны */}
        <div
          style={{
            transition: 'opacity 400ms ease-out',
            opacity: loaded ? 1 : 0,
          }}
          aria-hidden={!loaded}
        >
          {children(true)}
        </div>

        {/* Индикатор поверх карточек, по центру — габариты окна не меняет */}
        {!loaded ? (
          <div
            className="absolute inset-0 flex items-center justify-center"
            aria-busy="true"
          >
            <span className="sr-only">Загрузка данных</span>
            <span
              className="h-11 w-11 animate-spin rounded-full border-[3px] border-ink/20 border-t-ink"
              aria-hidden="true"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
