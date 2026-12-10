import { getRawMaterials } from '@/db/queries';
import { MaterialsCatalog, type MaterialCard } from './materials-catalog';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Сырьё — ФитоСинергия' };

/**
 * Каталог сырья: данные читаются на сервере, фильтрация выполняется
 * на клиенте мгновенно (см. MaterialsCatalog).
 */
export default async function MaterialsPage() {
  const rows = await getRawMaterials();

  const materials: MaterialCard[] = rows.map((m) => ({
    id: m.id,
    name: m.name,
    plantName: m.plantName,
    latin: m.latin,
    supplier: m.supplier,
    batchNumber: m.batchNumber,
    producedAt: m.producedAt,
    typeName: m.typeName,
    typeKind: m.typeKind,
    image: m.image,
    substances: m.substances,
  }));

  return <MaterialsCatalog materials={materials} />;
}
