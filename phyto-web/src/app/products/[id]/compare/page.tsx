import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductById, PRODUCT_KIND } from '@/db/queries';
import { formatDate } from '@/lib/dates';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  within: 'в норме',
  below: 'ниже нормы',
  above: 'выше нормы',
  'no-norm': 'норма не задана',
};

/**
 * Сравнение двух версий рецептуры (F-08 ТЗ).
 * Показывает, как изменились состав и показатели между версиями.
 */
export default async function ComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const [{ id }, { a, b }] = await Promise.all([params, searchParams]);
  const detail = await getProductById(Number(id));
  if (!detail) notFound();

  const { product, versions } = detail;
  if (versions.length < 2) {
    return (
      <main className="mx-auto w-[90%] max-w-[1000px] py-8">
        <Link href={`/products/${product.id}`} className="text-sm text-white/70 underline">
          ← К продукту
        </Link>
        <p className="mt-6 text-white/80">
          У продукта одна версия — сравнивать не с чем. Доработайте рецептуру, чтобы появилась
          вторая версия.
        </p>
      </main>
    );
  }

  // по умолчанию — две последние версии: предыдущая и текущая
  const ordered = [...versions].sort((x, y) => x.version.version - y.version.version);
  const from = a
    ? ordered.find((v) => v.version.version === Number(a)) ?? ordered[0]
    : ordered[ordered.length - 2];
  const to = b
    ? ordered.find((v) => v.version.version === Number(b)) ?? ordered[ordered.length - 1]
    : ordered[ordered.length - 1];

  // сопоставление по массе компонентов
  const massOf = (v: typeof from) =>
    new Map(v.items.map((i) => [i.materialId, { name: i.materialName, mass: i.massMg }]));

  const fromMass = massOf(from);
  const toMass = massOf(to);
  const allIds = [...new Set([...fromMass.keys(), ...toMass.keys()])].sort();

  const rows = allIds.map((mid) => {
    const prev = fromMass.get(mid);
    const next = toMass.get(mid);
    return {
      id: mid,
      name: prev?.name ?? next?.name ?? '—',
      prev: prev?.mass ?? null,
      next: next?.mass ?? null,
      delta: (next?.mass ?? 0) - (prev?.mass ?? 0),
    };
  });

  // сопоставление по статусу веществ
  const doseMap = (v: typeof from) => new Map(v.doses.map((d) => [d.substanceName, d]));
  const fromDose = doseMap(from);
  const toDose = doseMap(to);
  const allSubs = [...new Set([...fromDose.keys(), ...toDose.keys()])].sort();

  const totalPrev = from.items.reduce((s, i) => s + i.massMg, 0);
  const totalNext = to.items.reduce((s, i) => s + i.massMg, 0);

  return (
    <main className="mx-auto w-[90%] max-w-[1100px] py-8">
      <Link
        href={`/products/${product.id}`}
        className="text-sm text-white/70 transition-opacity hover:opacity-100"
      >
        ← К продукту
      </Link>

      <h1 className="mt-4 text-[2rem] font-extralight leading-tight">
        Сравнение версий: «{product.name}»
      </h1>
      <p className="mt-1 text-white/60">{PRODUCT_KIND[product.kind] ?? product.kind}</p>

      {/* переключатель версий */}
      <form method="get" className="mt-4 flex flex-wrap items-center gap-2.5">
        <label className="flex items-center gap-2 text-sm text-white/70">
          было
          <select
            name="a"
            defaultValue={String(from.version.version)}
            className="h-[46px] rounded-lg border border-paper bg-ink px-4 text-paper"
          >
            {ordered.map((v) => (
              <option key={v.version.id} value={v.version.version}>
                v{v.version.version} · {formatDate(v.version.createdAt) ?? 'без даты'}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-white/70">
          стало
          <select
            name="b"
            defaultValue={String(to.version.version)}
            className="h-[46px] rounded-lg border border-paper bg-ink px-4 text-paper"
          >
            {ordered.map((v) => (
              <option key={v.version.id} value={v.version.version}>
                v{v.version.version} · {formatDate(v.version.createdAt) ?? 'без даты'}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn h-[46px] px-5 text-sm font-normal">
          Сравнить
        </button>
      </form>

      {/* сводка */}
      <section className="mt-6 rounded-[10px] bg-paper p-5 text-ink shadow-lg">
        <h2 className="border-b border-ink pb-2 text-card-label">Сводка</h2>
        <div className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-ink/50">Итоговая оценка</p>
            <p className="mt-1 text-lg">
              {from.score ?? '—'} → <strong>{to.score ?? '—'}</strong>
              {from.score !== null && to.score !== null ? (
                <Delta value={to.score - from.score} suffix=" б." />
              ) : null}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink/50">Общая масса</p>
            <p className="mt-1 text-lg">
              {totalPrev} → <strong>{totalNext}</strong> мг
              <Delta value={totalNext - totalPrev} suffix=" мг" />
            </p>
          </div>
          <div>
            <p className="text-xs text-ink/50">Компонентов / находок</p>
            <p className="mt-1 text-lg">
              {from.items.length}/{from.findings.length} →{' '}
              <strong>
                {to.items.length}/{to.findings.length}
              </strong>
            </p>
          </div>
        </div>
        {from.version.note || to.version.note ? (
          <p className="mt-3 border-t border-ink/15 pt-3 text-sm text-ink/60">
            {to.version.note ? `v${to.version.version}: ${to.version.note}` : ''}
          </p>
        ) : null}
      </section>

      {/* изменения состава */}
      <section className="mt-6 rounded-[10px] bg-paper p-5 text-ink shadow-lg">
        <h2 className="border-b border-ink pb-2 text-card-label">
          Изменения состава (v{from.version.version} → v{to.version.version})
        </h2>
        <table className="mt-3 w-full border-collapse text-sm">
          <thead>
            <tr className="bg-ink text-paper">
              <th className="px-3 py-2 text-left font-medium">Сырьё</th>
              <th className="px-3 py-2 text-right font-medium">Было, мг</th>
              <th className="px-3 py-2 text-right font-medium">Стало, мг</th>
              <th className="px-3 py-2 text-right font-medium">Изменение</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-ink/15">
                <td className="px-3 py-2">
                  <Link href={`/materials/${r.id}`} className="underline">
                    {r.name}
                  </Link>
                  {r.prev === null ? (
                    <span className="ml-2 rounded bg-green-100 px-1.5 text-xs text-green-900">
                      добавлено
                    </span>
                  ) : null}
                  {r.next === null ? (
                    <span className="ml-2 rounded bg-red-100 px-1.5 text-xs text-red-900">
                      убрано
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.prev ?? '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.next ?? '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {r.delta === 0 ? <span className="text-ink/40">без изменений</span> : <Delta value={r.delta} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* изменения по веществам */}
      <section className="mt-6 rounded-[10px] bg-paper p-5 text-ink shadow-lg">
        <h2 className="border-b border-ink pb-2 text-card-label">Активные вещества</h2>
        <table className="mt-3 w-full border-collapse text-sm">
          <thead>
            <tr className="bg-ink text-paper">
              <th className="px-3 py-2 text-left font-medium">Соединение</th>
              <th className="px-3 py-2 text-right font-medium">Было, мг</th>
              <th className="px-3 py-2 text-right font-medium">Стало, мг</th>
              <th className="px-3 py-2 text-left font-medium">Статус</th>
            </tr>
          </thead>
          <tbody>
            {allSubs.map((name) => {
              const p = fromDose.get(name);
              const n = toDose.get(name);
              const changed = p?.status !== n?.status;
              return (
                <tr key={name} className="border-b border-ink/15">
                  <td className="px-3 py-2">{name}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{p?.actualMg ?? '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{n?.actualMg ?? '—'}</td>
                  <td className="px-3 py-2 text-xs">
                    <span className={changed ? 'font-medium' : 'text-ink/60'}>
                      {p ? (STATUS_LABEL[p.status] ?? p.status) : '—'} →{' '}
                      {n ? (STATUS_LABEL[n.status] ?? n.status) : '—'}
                    </span>
                    {changed ? (
                      <span className="ml-1 rounded bg-amber-100 px-1.5 text-amber-900">
                        изменение
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </main>
  );
}

/** Приращение со знаком и цветом. */
function Delta({ value, suffix = '' }: { value: number; suffix?: string }) {
  if (value === 0) return <span className="ml-2 text-xs text-ink/40">без изменений</span>;
  const positive = value > 0;
  return (
    <span
      className={`ml-2 text-xs tabular-nums ${positive ? 'text-amber-800' : 'text-green-800'}`}
    >
      {positive ? '+' : ''}
      {Math.round(value * 100) / 100}
      {suffix}
    </span>
  );
}
