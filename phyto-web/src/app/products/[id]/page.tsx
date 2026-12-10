import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPrint, faFileCsv, faPenToSquare } from '@fortawesome/free-solid-svg-icons';
import { getProductById, PRODUCT_KIND, type AnalysisDose } from '@/db/queries';
import { Btn } from '@/components/ui';
import { ProductJar } from '@/components/product-jar';

export const dynamic = 'force-dynamic';

const STATUS: Record<string, { label: string; cls: string }> = {
  within: { label: 'в норме', cls: 'bg-green-100 text-green-900' },
  below: { label: 'ниже нормы', cls: 'bg-amber-100 text-amber-900' },
  above: { label: 'выше нормы', cls: 'bg-red-100 text-red-900' },
  'no-norm': { label: 'норма не задана', cls: 'bg-gray-100 text-gray-700' },
};

const FINDING: Record<string, { label: string; cls: string }> = {
  contraindication: { label: 'Противопоказание', cls: 'border-red-300 bg-red-50 text-red-900' },
  antagonism: { label: 'Антагонизм', cls: 'border-amber-300 bg-amber-50 text-amber-900' },
  synergy: { label: 'Синергия', cls: 'border-green-300 bg-green-50 text-green-900' },
};

/** Карточка продукта: текущая версия, состав, дозировки, история. */
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getProductById(Number(id));
  if (!detail) notFound();

  const { product, versions } = detail;
  const current = versions[0] ?? null;

  return (
    <main className="mx-auto w-[90%] max-w-[1200px] py-8">
      <Link href="/products" className="text-sm text-white/70 transition-opacity hover:opacity-100">
        ← Ко всем продуктам
      </Link>

      <div className="mt-4 grid items-center gap-8 md:grid-cols-[320px_1fr]">
        {/* Упаковка: у готового продукта вместо фотографии — банка с этикеткой.
            Подпись под банкой на широком экране выведена из потока: иначе она
            входит в высоту колонки, и правая часть встаёт выше середины банки. */}
        <div className="relative flex flex-col items-center">
          <ProductJar
            name={product.name}
            kindLabel={PRODUCT_KIND[product.kind] ?? product.kind}
            form={product.dosageForm}
            components={current?.items.length ?? 0}
            className="h-auto w-[290px] drop-shadow-[0_12px_30px_rgba(0,0,0,0.38)]"
          />
          {current ? (
            <p className="mt-1 text-sm text-white/70 md:absolute md:top-full md:mt-2">
              версия {current.version.version}
              {current.score !== null ? ` · оценка ${current.score} / 100` : ''}
            </p>
          ) : null}
        </div>

        <div>
          <h1 className="text-[2rem] font-extralight leading-tight">{product.name}</h1>
          <p className="mt-1 text-[1.38rem] text-white/80">
            {PRODUCT_KIND[product.kind] ?? product.kind}
            {product.dosageForm ? ` · ${product.dosageForm}` : ''}
          </p>
          {product.description ? (
            <p className="mt-3 max-w-[720px] leading-relaxed text-white/90">{product.description}</p>
          ) : null}
          {current ? (
            <p className="mt-3 text-sm text-white/60">
              В составе {current.items.length}{' '}
              {current.items.length === 1 ? 'компонент' : 'компонента'}, найдено правил
              совместимости: {current.findings.length}.
            </p>
          ) : null}

          {/* Экспорт (F-09 ТЗ): печатная карточка и CSV для заказчика */}
          <div className="mt-4 flex shrink-0 flex-wrap gap-2 print:hidden">
            <Btn
              as={Link}
              href={`/products/${product.id}/print${current ? `?v=${current.version.version}` : ''}`}
              className="text-sm"
            >
              <FontAwesomeIcon icon={faPrint} />
              Печать / PDF
            </Btn>
            {current ? (
              <a
                href={`/api/products/${product.id}/export?v=${current.version.version}`}
                download
                className="btn text-sm"
              >
                <FontAwesomeIcon icon={faFileCsv} />
                CSV
              </a>
          ) : null}
          </div>
        </div>
      </div>

      {!current ? (
        <p className="mt-8 text-white/70">У продукта пока нет версий рецептуры.</p>
      ) : (
        <>
          {/* Итог текущей версии */}
          <section className="mt-8 rounded-[10px] bg-paper p-5 text-ink shadow-lg">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-ink pb-2">
              <h2 className="text-card-label">
                Версия {current.version.version} <span className="text-ink/40">· текущая</span>
              </h2>
              <div className="flex items-baseline gap-2">
                <span className="text-[2.5rem] font-extralight leading-none">
                  {current.score ?? '—'}
                </span>
                <span className="text-sm text-ink/50">/ 100</span>
              </div>
            </div>
            {current.version.note ? (
              <p className="mt-2 text-sm italic text-ink/60">{current.version.note}</p>
            ) : null}

            <h3 className="mt-5 text-sm font-medium text-ink/80">Состав</h3>
            <ul className="mt-2 divide-y divide-ink/10">
              {current.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-baseline gap-2 py-2 text-sm">
                  <Link href={`/materials/${item.materialId}`} className="underline">
                    {item.materialName}
                  </Link>
                  <span className="text-xs text-ink/50">
                    {item.plantName} · {item.typeName}
                  </span>
                  <span className="ml-auto tabular-nums">{item.massMg} мг</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Дозировки */}
          <section className="mt-6 rounded-[10px] bg-paper p-5 text-ink shadow-lg">
            <h2 className="border-b border-ink pb-2 text-card-label">Расчёт активных веществ</h2>
            {current.doses.length === 0 ? (
              <p className="mt-3 text-sm text-ink/60">Соединений нет.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-ink text-paper">
                      <th className="px-3 py-2 text-left font-medium">Соединение</th>
                      <th className="px-3 py-2 text-right font-medium">Факт, мг</th>
                      <th className="px-3 py-2 text-right font-medium">Норма, мг</th>
                      <th className="px-3 py-2 text-left font-medium">Статус</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.doses.map((d: AnalysisDose, i: number) => {
                      const st = STATUS[d.status] ?? STATUS['no-norm'];
                      return (
                        <tr key={i} className="border-b border-ink/15">
                          <td className="px-3 py-2">{d.substanceName}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{d.actualMg}</td>
                          <td className="px-3 py-2 text-right tabular-nums text-ink/60">
                            {d.minMg !== null && d.maxMg !== null ? `${d.minMg}–${d.maxMg}` : '—'}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`inline-block px-2 py-0.5 text-xs ${st.cls}`}>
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
          </section>

          {/* Совместимость */}
          <section className="mt-6 rounded-[10px] bg-paper p-5 text-ink shadow-lg">
            <h2 className="border-b border-ink pb-2 text-card-label">
              Синергия и совместимость <span className="text-ink/40">({current.findings.length})</span>
            </h2>
            {current.findings.length === 0 ? (
              <p className="mt-3 text-sm text-ink/60">Сработавших правил нет.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {current.findings.map((f, i) => {
                  const t = FINDING[f.type] ?? FINDING.synergy;
                  return (
                    <li key={i} className={`rounded border px-3 py-2 text-sm ${t.cls}`}>
                      <strong>{t.label}</strong> {f.aName} + {f.bName}
                      <p className="mt-1 text-xs opacity-80">{f.note}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* История версий */}
          {versions.length > 1 ? (
            <section className="mt-6 rounded-[10px] bg-paper p-5 text-ink shadow-lg print:hidden">
              <h2 className="border-b border-ink pb-2 text-card-label">История версий</h2>
              <p className="mt-2 text-xs text-ink/50">
                <Link href={`/products/${product.id}/compare`} className="underline">
                  Сравнить версии
                </Link>{' '}
                — что изменилось в составе и показателях
              </p>
              <ul className="mt-3 divide-y divide-ink/10 text-sm">
                {versions.map((v) => (
                  <li
                    key={v.version.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
                  >
                    <span className="font-medium">v{v.version.version}</span>
                    <span className="text-ink/50">
                      {v.version.createdAt
                        ? new Date(v.version.createdAt).toLocaleDateString('ru-RU')
                        : ''}
                    </span>
                    <span className="text-ink/60">компонентов: {v.items.length}</span>
                    <span className="tabular-nums text-ink/70">оценка: {v.score ?? '—'}</span>
                    {v.version.note ? (
                      <span className="italic text-ink/50">{v.version.note}</span>
                    ) : null}
                    <span className="ml-auto flex gap-3">
                      <Link
                        href={`/products/${product.id}/print?v=${v.version.version}`}
                        className="text-xs underline hover:no-underline"
                      >
                        печать
                      </Link>
                      <a
                        href={`/api/products/${product.id}/export?v=${v.version.version}`}
                        download
                        className="text-xs underline hover:no-underline"
                      >
                        CSV
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <Btn
                  as={Link}
                  href={`/constructor?edit=${product.id}`}
                  className="px-4 py-2 text-sm"
                >
                  <FontAwesomeIcon icon={faPenToSquare} />
                  Доработать рецептуру (новая версия)
                </Btn>
              </div>
            </section>
          ) : (
            <div className="mt-6 print:hidden">
              <Btn
                as={Link}
                href={`/constructor?edit=${product.id}`}
                className="px-4 py-2 text-sm"
              >
                <FontAwesomeIcon icon={faPenToSquare} />
                Доработать рецептуру (новая версия)
              </Btn>
            </div>
          )}
        </>
      )}
    </main>
  );
}
