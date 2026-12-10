import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/site-header';
import { DemoBanner } from '@/components/demo-banner';

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin', 'cyrillic'],
  weight: ['200', '400', '500', '700', '800'],
});

export const metadata: Metadata = {
  title: 'ФитоСинергия',
  description: 'Модульная цифровая система разработки фитопрепаратов и БАД',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Переменная шрифта должна быть на <html>: --font-sans вычисляется на :root,
    // а если объявить её на <body>, на :root она пустая и Tailwind подставляет
    // системный шрифт — из-за этого «плыли» размеры кнопок.
    <html lang="ru" className={manrope.variable}>
      <body className="antialiased">
        <SiteHeader />
        <DemoBanner />
        {children}
      </body>
    </html>
  );
}
