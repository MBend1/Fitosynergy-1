import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Горизонтальная карточка со скруглённым фото слева.
 * Используется в разделах «Растения» и «Сырьё»: круглый снимок,
 * справа название и подписи (латинское имя, вид сырья, поставщик).
 */
export function PictureCard({
  href,
  image,
  title,
  subtitle,
  meta,
  fallbackColor = '#8a8f80',
}: {
  href: string;
  image: string | null;
  title: string;
  subtitle?: ReactNode;
  meta?: ReactNode;
  fallbackColor?: string;
}) {
  return (
    <Link
      href={href}
      className="flex gap-4 rounded-[10px] bg-white p-4 shadow-md transition-transform duration-300 hover:-translate-y-0.5"
    >
      <span
        className="h-16 w-16 shrink-0 rounded-full bg-cover bg-center ring-1 ring-ink/10"
        style={
          image
            ? { backgroundImage: `url(${image})`, backgroundPosition: '40% 60%' }
            : { backgroundColor: fallbackColor }
        }
        aria-hidden
      />
      <span className="min-w-0 text-ink">
        <span className="block font-medium leading-snug">{title}</span>
        {subtitle ? (
          <span className="mt-1 block text-xs text-ink/60">{subtitle}</span>
        ) : null}
        {meta ? <span className="mt-1 block text-xs text-ink/45">{meta}</span> : null}
      </span>
    </Link>
  );
}
