import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductById, PRODUCT_KIND, type AnalysisDose } from '@/db/queries';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  within: 'в норме',
  below: 'ниже нормы',
  above: 'выше нормы',
  'no-norm': 'норма не задана',
};

const FINDING_LABEL: Record<string, string> = {
  contraindication: 'ПРОТИВОПОКАЗАНИЕ',
  antagonism: 'АНТАГОНИЗМ',
  synergy: 'СИНЕРГИЯ',
};

/**
 * Печатная карточка продукта (F-09 ТЗ).
 * Отдельная страница с белым фоном — печатается в PDF через диалог браузера
 * («Печать» → «Сохранить как PDF»), без сторонних библиотек.
 */
export default async function ProductPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const [{ id }, { v }] = await Promise.all([params, searchParams]);
  const detail = await getProductById(Number(id));
  if (!detail) notFound();

  const { product, versions } = detail;
  // конкретная версия из ?v=, иначе последняя
  const version = (v ? versions.find((x) => x.version.version === Number(v)) : versions[0]) ?? null;
  if (!version) notFound();

  const date = version.version.createdAt
    ? new Date(version.version.createdAt).toLocaleDateString('ru-RU')
    : '—';
  const totalMass = version.items.reduce((sum, i) => sum + i.massMg, 0);

  return (
    <main className="min-h-screen bg-white text-black">
      {/* панель действий — не печатается */}
      <div className="mx-auto flex max-w-[800px] flex-wrap items-center justify-between gap-3 px-8 pt-6 print:hidden">
        <Link
          href={`/products/${product.id}`}
          className="text-sm text-ink/60 underline hover:text-ink"
        >
          ← К продукту
        </Link>
        <div className="flex gap-2">
          <a
            href={`/api/products/${product.id}/export?v=${version.version.version}`}
            className="rounded-lg border border-ink bg-ink px-4 py-2 text-sm text-white hover:bg-white hover:text-ink"
            download
          >
            Скачать CSV
          </a>
          <span className="rounded-lg border border-ink/30 px-4 py-2 text-sm text-ink/50">
            Печать → Ctrl+P
          </span>
        </div>
      </div>

      {/* сам документ */}
      <article className="mx-auto max-w-[800px] px-8 py-8 font-sans text-[13px] leading-relaxed print:px-0 print:py-0">
        <header className="border-b-2 border-black pb-3">
          <p className="text-[11px] uppercase tracking-wider text-gray-500">
            ФитоСинергия · карточка продукта
          </p>
          <h1 className="mt-1 text-[22px] font-semibold leading-tight">{product.name}</h1>
          <p className="mt-1 text-[13px]">
            {PRODUCT_KIND[product.kind] ?? product.kind}
            {product.dosageForm ? ` · форма выпуска: ${product.dosageForm}` : ''}
          </p>
        </header>

        <section className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1 text-[12px]">
          <p>
            <span className="text-gray-500">Версия рецептуры:</span> v{version.version.version}
          </p>
          <p>
            <span className="text-gray-500">Дата:</span> {date}
          </p>
          <p>
            <span className="text-gray-500">Общая масса</span> {totalMass} мг
          </p>
          <p>
            <span className="text-gray-500">Итоговая оценка:</span>{' '}
            <strong>{version.score ?? '—'} / 100</strong>
          </p>
          {version.version.note ? (
            <p className="col-span-2">
              <span className="text-gray-500">Примечание:</span> {version.version.note}
            </p>
          ) : null}
        </section>

        <h2 className="mt-6 border-b border-black pb-1 text-[15px] font-semibold">Состав</h2>
        <table className="mt-2 w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-gray-400 text-left">
              <th className="py-1 pr-2 font-semibold">№</th>
              <th className="py-1 pr-2 font-semibold">Сырьё</th>
              <th className="py-1 pr-2 font-semibold">Растение</th>
              <th className="py-1 pr-2 font-semibold">Вид сырья</th>
              <th className="py-1 text-right font-semibold">Масса, мг</th>
            </tr>
          </thead>
          <tbody>
            {version.items.map((item, i) => (
              <tr key={item.id} className="border-b border-gray-200">
                <td className="py-1 pr-2">{i + 1}</td>
                <td className="py-1 pr-2">{item.materialName}</td>
                <td className="py-1 pr-2">{item.plantName}</td>
                <td className="py-1 pr-2">{item.typeName}</td>
                <td className="py-1 text-right tabular-nums">{item.massMg}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={4} className="py-1 pr-2 text-right font-semibold">
                Итого
              </td>
              <td className="py-1 text-right font-semibold tabular-nums">{totalMass}</td>
            </tr>
          </tbody>
        </table>

        <h2 className="mt-6 border-b border-black pb-1 text-[15px] font-semibold">
          Содержание активных веществ
        </h2>
        {version.doses.length === 0 ? (
          <p className="mt-2 text-gray-500">Соединения не рассчитаны.</p>
        ) : (
          <table className="mt-2 w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-gray-400 text-left">
                <th className="py-1 pr-2 font-semibold">Соединение</th>
                <th className="py-1 pr-2 text-right font-semibold">Факт, мг</th>
                <th className="py-1 pr-2 text-right font-semibold">Норма, мг</th>
                <th className="py-1 font-semibold">Статус</th>
              </tr>
            </thead>
            <tbody>
              {version.doses.map((d: AnalysisDose, i: number) => (
                <tr key={i} className="border-b border-gray-200">
                  <td className="py-1 pr-2">{d.substanceName}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">{d.actualMg}</td>
                  <td className="py-1 pr-2 text-right tabular-nums">
                    {d.minMg !== null && d.maxMg !== null ? `${d.minMg}–${d.maxMg}` : '—'}
                  </td>
                  <td className="py-1">{STATUS_LABEL[d.status] ?? d.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h2 className="mt-6 border-b border-black pb-1 text-[15px] font-semibold">
          Синергия и совместимость
        </h2>
        {version.findings.length === 0 ? (
          <p className="mt-2 text-gray-500">Сработавших правил нет.</p>
        ) : (
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {version.findings.map((f, i) => (
              <li key={i}>
                <strong>{FINDING_LABEL[f.type] ?? f.type}:</strong> {f.aName} + {f.bName} — {f.note}
              </li>
            ))}
          </ol>
        )}

        <footer className="mt-8 border-t border-gray-400 pt-3 text-[11px] text-gray-600">
          <p>
            <strong>Демонстрационные данные.</strong> Значения дозировок и правила совместимости
            носят иллюстративный характер, не являются медицинской рекомендацией и требуют
            проверки экспертом-фитохимиком.
          </p>
          <p className="mt-2">
            Документ сформирован автоматизированной системой «ФитоСинергия». Версия анализа
            зафиксирована в базе и неизменяема.
          </p>
        </footer>
      </article>
    </main>
  );
}
