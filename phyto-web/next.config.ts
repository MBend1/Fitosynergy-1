import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /**
   * Отключает отладочную панель Next.js.
   *
   * В Next 15.5.28 (Windows) встроенный «segment explorer» падает с ошибкой
   * `TypeError: Cannot read properties of undefined (reading 'page.tsx')`,
   * из-за чего в режиме `npm run dev` ломается гидратация клиентских страниц
   * (например, конструктор продукта показывает «Application error»).
   * Production-сборка не затронута — этих инструментов там нет.
   */
  experimental: {
    devtoolSegmentExplorer: false,
  },
};

export default nextConfig;
