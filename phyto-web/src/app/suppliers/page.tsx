import { getSuppliers } from '@/db/queries';
import { SuppliersCatalog, type SupplierCard } from './suppliers-catalog';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Поставщики — ФитоСинергия' };

/** Справочник поставщиков сырья. */
export default async function SuppliersPage() {
  const rows = await getSuppliers();

  const suppliers: SupplierCard[] = rows.map((s) => ({
    id: s.id,
    name: s.name,
    inn: s.inn,
    contactPerson: s.contactPerson,
    contact: s.contact,
    address: s.address,
    batchCount: s.batchCount,
    firstSupply: s.firstSupply ? s.firstSupply.getTime() : null,
    lastSupply: s.lastSupply ? s.lastSupply.getTime() : null,
  }));

  return <SuppliersCatalog suppliers={suppliers} />;
}
