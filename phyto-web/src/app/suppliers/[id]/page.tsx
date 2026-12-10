import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupplierById, plantImageSrc } from '@/db/queries';
import { formatDate } from '@/lib/dates';

export const dynamic = 'force-dynamic';

const TYPE_KIND: Record<string, string> = {
  dry: 'сухое',
  liquid: 'жидкое',
  extract: 'экстракт',
  concentrate: 'концентрат',
  oil: 'масло',
  other: 'прочее',
};

/** Карточка поставщика: реквизиты и все партии, которые он поставил. */
export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getSupplierById(Number(id));
  if (!detail) notFound();

  const { supplier, materials } = detail;

  const rows: { label: string; value: string | null }[] = [
    { label: 'ИНН / ОГРН', value: supplier.inn },
    { label: 'Контактное лицо', value: supplier.contactPerson },
    { label: 'Телефон или e-mail', value: supplier.contact },
    { label: 'Адрес', value: supplier.address },
  ];

  return (
    <main className="mx-auto w-[90%] max-w-[1200px] py-8">
      <Link href="/suppliers" className="text-sm text-white/70 transition-opacity hover:opacity-100">
        ← Ко всем поставщикам
      </Link>

      <div className="mt-4">
        <h1 className="text-[2.25rem] font-extralight leading-tight">{supplier.name}</h1>
        <p className="mt-1 text-white/60">
          Партий сырья: {materials.length}
          {supplier.origin === 'demo' ? ' · запись из демо-набора' : ''}
        </p>
      </div>

      <section className="mt-6 rounded-[10px] bg-paper p-5 text-ink shadow-lg">
        <h2 className="border-b border-ink pb-2 text-card-label">Реквизиты</h2>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.label}>
              <dt className="text-xs text-ink/50">{r.label}</dt>
              <dd className="mt-0.5">{r.value || '—'}</dd>
            </div>
          ))}
        </dl>
        {supplier.notes ? (
          <p className="mt-4 border-t border-ink/15 pt-3 text-sm text-ink/70">{supplier.notes}</p>
        ) : null}
      </section>

      <h2 className="mt-10 border-b border-white/70 pb-2 text-[1.75rem]">
        Поставленные партии <span className="text-white/50">({materials.length})</span>
      </h2>

      {materials.length === 0 ? (
        <p className="mt-4 text-sm text-white/70">
          Партий пока нет.{' '}
          <Link href="/materials/new" className="underline">
            Добавить партию сырья
          </Link>{' '}
          и выбрать этого поставщика.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {materials.map((m) => {
            const image = plantImageSrc({
              imageUrl: m.plantImageUrl,
              imageData: m.plantImageData,
              imageMime: m.plantImageMime,
            });
            return (
              <li key={m.id}>
                <Link
                  href={`/materials/${m.id}`}
                  className="flex h-full gap-4 rounded-[10px] bg-white p-4 text-ink shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <span
                    className="h-14 w-14 shrink-0 rounded-full bg-cover bg-center ring-1 ring-ink/10"
                    style={
                      image
                        ? { backgroundImage: `url(${image})`, backgroundPosition: '40% 60%' }
                        : { backgroundColor: '#8a8f80' }
                    }
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className="block font-medium leading-snug">{m.name}</span>
                    <span className="mt-1 block text-xs text-ink/60">
                      {m.plantName} · {m.typeName} · {TYPE_KIND[m.typeKind] ?? m.typeKind}
                    </span>
                    <span className="mt-1 block text-xs text-ink/45">
                      {m.batchNumber ? `партия ${m.batchNumber} · ` : ''}
                      {formatDate(m.producedAt) ? `от ${formatDate(m.producedAt)}` : 'дата не указана'}
                      {m.assayMethod ? ` · ${m.assayMethod}` : ''}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
