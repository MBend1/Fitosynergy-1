import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getRawMaterialById } from '@/db/queries';

export const dynamic = 'force-dynamic';

const TYPE_KIND: Record<string, string> = {
  dry: 'сухое сырьё',
  liquid: 'жидкое извлечение',
  extract: 'экстракт',
  concentrate: 'концентрат',
  oil: 'эфирное масло',
  other: 'прочее',
};

/**
 * Карточка сырья: состав конкретной партии.
 * Нормы дозировок здесь не проверяются — проверка выполняется при
 * формировании продукта в конструкторе.
 */
export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getRawMaterialById(Number(id));
  if (!detail) notFound();

  const { material, plant, type, supplier, items } = detail;
  const unit = type.measureUnit === 'mg-per-ml' ? 'мг/мл' : '%';

  return (
    <main className="mx-auto w-[90%] max-w-[1200px] py-8">
      <Link href="/materials" className="text-sm text-white/70 transition-opacity hover:opacity-100">
        ← Ко всему сырью
      </Link>

      <div className="mt-4 grid items-start gap-8 md:grid-cols-[300px_1fr]">
        <div
          className="h-[300px] w-[300px] rounded-full bg-cover bg-center shadow-[0_10px_30px_rgba(0,0,0,0.35)] ring-1 ring-white/20"
          style={
            plant.image
              ? { backgroundImage: `url(${plant.image})`, backgroundPosition: '40% 60%' }
              : { backgroundColor: '#8a8f80' }
          }
        />

        <div>
          <h1 className="text-[2rem] font-extralight leading-tight">{material.name}</h1>
          <p className="mt-1 text-[1.38rem] text-white/80">
            {plant.ruName} · {type.name}
          </p>
          <p className="mt-1 text-sm text-white/60">
            <Link href={`/plants/${plant.id}`} className="underline">
              карточка растения
            </Link>{' '}
            · {TYPE_KIND[type.kind] ?? type.kind}
          </p>

          <dl className="mt-4 grid max-w-[560px] gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-white/50">Поставщик</dt>
              <dd className="mt-0.5">
                {supplier ? (
                  <Link href={`/suppliers/${supplier.id}`} className="underline">
                    {supplier.name}
                  </Link>
                ) : (
                  (material.supplier ?? '—')
                )}
              </dd>
            </div>
            <Row label="Партия" value={material.batchNumber} />
            <Row label="Метод оценки" value={material.assayMethod} />
            <Row label="Единица состава" value={unit} />
          </dl>

          {material.description ? (
            <p className="mt-4 max-w-[640px] leading-relaxed text-white/90">
              {material.description}
            </p>
          ) : null}
        </div>
      </div>

      <h2 className="mt-10 border-b border-white/70 pb-2 text-[1.75rem]">
        Состав партии <span className="text-white/50">({items.length})</span>
      </h2>
      <p className="mt-2 text-sm text-white/60">
        Концентрация указана для этой партии. Соответствие нормативам проверяется
        в конструкторе при формировании продукта.
      </p>

      <div className="mt-4 space-y-4">
        {items.map((item) => {
          const main = item.effects.filter((e) => e.rank === 'main');
          const additional = item.effects.filter((e) => e.rank === 'additional');

          return (
            <article
              key={item.substance.id}
              className="rounded-[10px] bg-paper p-5 text-ink shadow-lg"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink pb-2">
                <h3 className="text-[1.5rem] font-normal">{item.substance.name}</h3>
                <p className="text-sm text-ink/60">
                  Содержание: <strong>{item.contentPercent} {unit}</strong>
                  {item.substance.substanceClass ? <> · {item.substance.substanceClass}</> : null}
                  {item.substance.casNumber ? <> · CAS {item.substance.casNumber}</> : null}
                </p>
              </div>

              <div className="mt-4 grid gap-5 md:grid-cols-2">
                <div>
                  <h4 className="mb-2 italic text-ink/80">🟢 Основные эффекты</h4>
                  <ul className="space-y-1 text-sm">
                    {main.map((e) => (
                      <li key={e.id} className="rounded bg-ink/5 px-3 py-1.5">
                        {e.name}
                      </li>
                    ))}
                    {main.length === 0 ? <li className="text-ink/50">—</li> : null}
                  </ul>
                </div>

                <div>
                  <h4 className="mb-2 italic text-ink/80">🟠 Дополнительные эффекты</h4>
                  <ul className="space-y-1 text-sm">
                    {additional.map((e) => (
                      <li key={e.id} className="rounded bg-ink/5 px-3 py-1.5">
                        {e.name}
                      </li>
                    ))}
                    {additional.length === 0 ? <li className="text-ink/50">—</li> : null}
                  </ul>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex gap-2">
      <dt className="text-white/50">{label}:</dt>
      <dd className="text-white/90">{value ?? '—'}</dd>
    </div>
  );
}
