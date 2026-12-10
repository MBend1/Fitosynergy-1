import { getPlants } from '@/db/queries';
import { PlantsCatalog, type PlantCard } from './plants-catalog';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'База растений — ФитоСинергия' };

/** База растений: данные читаются на сервере, фильтрация — на клиенте. */
export default async function PlantsPage() {
  const rows = await getPlants();

  const plants: PlantCard[] = rows.map((p) => ({
    id: p.id,
    ruName: p.ruName,
    latinName: p.latinName,
    family: p.family,
    image: p.image,
  }));

  return <PlantsCatalog plants={plants} />;
}
