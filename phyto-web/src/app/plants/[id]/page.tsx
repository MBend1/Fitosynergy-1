import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPlantById, getPlantNorms } from '@/db/queries';
import { PlantMaterials } from './plant-materials';

export const dynamic = 'force-dynamic';

const CONFIDENCE_LABEL: Record<string, string> = {
  high: 'высокая',
  medium: 'средняя',
  low: 'низкая',
};

/**
 * Карточка растения — справочная. Содержание активных веществ у растения
 * не хранится: оно зависит от вида сырья и партии, поэтому здесь показывается
 * список видов сырья, которые из этого растения производятся.
 *
 * Здесь же показаны рекомендуемые нормы по паре «растение + вещество»:
 * технолог видит рамку, в которую нужно уложиться, ещё до сборки рецептуры.
 */
export default async function PlantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getPlantById(Number(id));
  if (!detail) notFound();

  const { plant, materials } = detail;
  const norms = await getPlantNorms(plant.id);

  return (
    <main className="mx-auto w-[90%] max-w-[1200px] py-8">
      <Link href="/plants" className="text-sm text-white/70 transition-opacity hover:opacity-100">
        ← К базе растений
      </Link>

      <div className="mt-4 grid items-start gap-8 md:grid-cols-[300px_1fr]">
        <div
          className="h-[300px] w-[300px] rounded-full bg-cover bg-center shadow-[0_10px_30px_rgba(0,0,0,0.35)] ring-1 ring-white/20"
          style={{
            backgroundImage: plant.image ? `url(${plant.image})` : undefined,
            backgroundColor: plant.image ? undefined : '#8a8f80',
            backgroundPosition: '40% 60%',
          }}
        />

        <div>
          <h1 className="text-[2.25rem] font-extralight leading-tight">{plant.ruName}</h1>
          <p className="text-[1.38rem] italic text-white/80">{plant.latinName}</p>
          {plant.family ? <p className="mt-1 text-white/60">{plant.family}</p> : null}
          {plant.description ? (
            <p className="mt-4 max-w-[640px] leading-relaxed text-white/90">{plant.description}</p>
          ) : null}
          <p className="mt-4 max-w-[640px] text-sm text-white/60">
            Карточка растения — справочная. Содержание активных веществ определяется
            видом сырья и партией, поэтому оно указано в карточках сырья.
          </p>
        </div>
      </div>

      <h2 className="panel-enter mt-10 border-b border-white/70 pb-2 text-[1.75rem]">
        Рекомендуемые нормы <span className="text-white/50">({norms.length})</span>
      </h2>
      <p className="mt-2 max-w-[820px] text-sm text-white/60">
        Рамка, в которую должен уложиться готовый продукт. Сравнение с нормами выполняется
        в конструкторе при сборке рецептуры, а не при заведении растения.
      </p>

      {norms.length === 0 ? (
        <p className="mt-4 text-sm text-white/60">
          Для этого растения нормы не заданы.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-[10px] bg-paper p-4 text-ink">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-ink text-paper">
                <th className="px-3 py-2 text-left font-medium">Активное вещество</th>
                <th className="px-3 py-2 text-right font-medium">Норма, мг/приём</th>
                <th className="px-3 py-2 text-left font-medium">Основание</th>
                <th className="px-3 py-2 text-left font-medium">Достоверность</th>
              </tr>
            </thead>
            <tbody>
              {norms.map((n) => (
                <tr key={n.substanceId} className="border-b border-ink/15">
                  <td className="px-3 py-2">{n.substanceName}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {n.minMg}–{n.maxMg}
                  </td>
                  <td className="px-3 py-2 text-xs text-ink/60">
                    {n.regulationCode ?? n.source}
                  </td>
                  <td className="px-3 py-2 text-xs text-ink/60">
                    {CONFIDENCE_LABEL[n.confidence] ?? n.confidence}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="panel-enter mt-10 border-b border-white/70 pb-2 text-[1.75rem]">
        Сырьё из этого растения <span className="text-white/50">({materials.length})</span>
      </h2>

      <PlantMaterials materials={materials} />
    </main>
  );
}
