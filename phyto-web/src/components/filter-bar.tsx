'use client';

import { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMagnifyingGlass, faXmark } from '@fortawesome/free-solid-svg-icons';

/**
 * Панель поиска и фильтров.
 *
 * Фильтрация динамическая: значения хранятся в состоянии и применяются сразу,
 * без нажатия «Поиск». Кнопка остаётся для явного применения (и как fallback
 * без JavaScript), «Сбросить» возвращает пустые значения.
 */
export type FilterValues = {
  kind?: string;
  q?: string;
  from?: string;
  to?: string;
};

const selectCls =
  'h-[53px] cursor-pointer appearance-none rounded-lg border border-paper bg-ink py-0 pl-5 pr-12 text-base font-normal text-paper';

/** Собственная стрелка: нативную в Chromium нельзя отодвинуть от края. */
const SELECT_ARROW = {
  backgroundImage:
    "url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%23f5f5f5' d='M1.4 1.4 6 6l4.6-4.6L12 2.8 6 6.8 0 2.8z'/%3E%3C/svg%3E\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 1.1rem center',
} as const;

export function FilterBar({
  kinds,
  initial,
  onChange,
  variant = 'light',
  kindsLabel = 'Все виды',
  searchPlaceholder,
}: {
  kinds: { value: string; label: string }[];
  initial?: FilterValues;
  /** вызывается при каждом изменении любого поля */
  onChange: (values: FilterValues) => void;
  /** light — панель на светлом фоне, dark — на тёмном */
  variant?: 'light' | 'dark';
  kindsLabel?: string;
  searchPlaceholder: string;
}) {
  const [kind, setKind] = useState(initial?.kind ?? '');
  const [q, setQ] = useState(initial?.q ?? '');
  const [from, setFrom] = useState(initial?.from ?? '');
  const [to, setTo] = useState(initial?.to ?? '');

  const dark = variant === 'dark';

  // любое изменение — сразу наружу
  const values = useMemo<FilterValues>(() => ({ kind, q, from, to }), [kind, q, from, to]);
  useEffect(() => {
    onChange(values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values]);

  const hasValues = Boolean(kind || q || from || to);

  const inputCls = dark
    ? 'h-[53px] rounded-lg border border-white/40 bg-white/95 px-5 text-ink outline-none placeholder:text-ink/50'
    : 'h-[53px] rounded-lg border border-ink bg-paper px-5 text-ink outline-none placeholder:text-ink/50';
  const dateCls = dark
    ? 'h-[53px] rounded-lg border border-white/40 bg-white/95 px-4 text-ink'
    : 'h-[53px] rounded-lg border border-ink/40 bg-white px-4 text-ink';
  const labelCls = dark ? 'flex items-center gap-2 text-sm text-white/70' : 'flex items-center gap-2 text-sm text-ink/70';

  function reset() {
    setKind('');
    setQ('');
    setFrom('');
    setTo('');
  }

  return (
    // submit не перезагружает страницу: фильтр уже применён, форма нужна
    // лишь как семантическое поле ввода
    <form
      onSubmit={(e) => e.preventDefault()}
      className="flex flex-wrap items-center justify-center gap-2.5"
    >
      <select
        value={kind}
        onChange={(e) => setKind(e.target.value)}
        className={selectCls}
        style={SELECT_ARROW}
        aria-label="Вид сырья"
      >
        <option value="">{kindsLabel}</option>
        {kinds.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </select>

      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={searchPlaceholder}
        // ширина с запасом: подсказка не должна обрезаться на «…или п»
        className={`${inputCls} w-[420px] max-w-[70vw]`}
        aria-label="Поиск"
      />

      <label className={labelCls}>
        с
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className={dateCls}
        />
      </label>
      <label className={labelCls}>
        по
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={dateCls}
        />
      </label>

      <button
        type="submit"
        className="btn h-[53px] px-6 text-base font-normal"
        title="Фильтр применяется сразу при вводе"
      >
        <FontAwesomeIcon icon={faMagnifyingGlass} />
        Поиск
      </button>

      {hasValues ? (
        <button
          type="button"
          onClick={reset}
          className="btn h-[53px] px-5 text-sm font-normal"
          title="Очистить фильтры"
        >
          <FontAwesomeIcon icon={faXmark} />
          Сбросить
        </button>
      ) : null}
    </form>
  );
}
