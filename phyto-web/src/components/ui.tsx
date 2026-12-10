import type { ComponentProps, ElementType, ReactNode } from 'react';

/**
 * Переиспользуемые элементы интерфейса.
 * Собраны здесь, чтобы одинаковые наборы классов не копировались по страницам
 * и не расходились (раньше инверсия button/link дублировалась 7 раз).
 */

type Tone = 'primary' | 'ghost';

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

/** Кнопка или ссылка в стиле прототипа: тёмная с инверсией при наведении. */
export function Btn<T extends ElementType = 'button'>({
  as,
  tone = 'primary',
  className,
  children,
  ...rest
}: {
  as?: T;
  tone?: Tone;
  className?: string;
  children: ReactNode;
} & Omit<ComponentProps<T>, 'as' | 'children' | 'className'>) {
  const Tag = (as ?? 'button') as ElementType;
  return (
    <Tag
      className={cx(
        'btn',
        tone === 'ghost' && 'border-ink/40 bg-transparent text-ink hover:bg-ink hover:text-paper',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Светлая панель на тёмном фоне. */
export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <section className={cx('panel p-5', className)}>{children}</section>;
}

/** Заголовок панели: линия под заголовком и дополнительная подпись справа. */
export function PanelTitle({
  children,
  aside,
}: {
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink pb-2">
      <h3 className="text-card-label">{children}</h3>
      {aside}
    </div>
  );
}

/**
 * Заголовок страницы.
 *
 * Варианты:
 * - `rule` (по умолчанию) — текст с линиями по бокам. Цвет берётся из
 *   переменной `--rt-color`: на тёмном фоне белый, а внутри панели
 *   с классом `.panel` (светлый фон) автоматически становится тёмным.
 * - `plate` — старый вариант на полупрозрачной плашке.
 *
 * Тёмный цвет можно задать и вручную: `<PageTitle tone="dark">`.
 */
export function PageTitle({
  children,
  variant = 'rule',
  tone,
  className,
}: {
  children: ReactNode;
  variant?: 'rule' | 'plate';
  /** dark — принудительно тёмный текст и линии на светлом фоне */
  tone?: 'light' | 'dark';
  className?: string;
}) {
  if (variant === 'plate') {
    return (
      <h2 className={`mx-auto my-0 w-fit plate px-20 py-4 text-center text-section ${className ?? ''}`}>
        {children}
      </h2>
    );
  }
  return (
    <div className={`mx-auto w-[88%] max-w-[1200px] ${className ?? ''}`}>
      <h2
        className={`rule-title my-0 text-center text-section font-extralight ${
          tone === 'dark' ? 'rule-title-dark' : ''
        }`}
      >
        {children}
      </h2>
    </div>
  );
}

export { cx };
