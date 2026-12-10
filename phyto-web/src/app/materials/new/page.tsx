import {
  getMaterialTypeOptions,
  getPlantOptions,
  getSubstanceOptions,
  getSuppliers,
} from '@/db/queries';
import { PageTitle } from '@/components/ui';
import { NewMaterialForm } from './new-material-form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Добавить сырьё — ФитоСинергия' };

export default async function NewMaterialPage() {
  const [plants, types, substances, supplierRows] = await Promise.all([
    getPlantOptions(),
    getMaterialTypeOptions(),
    getSubstanceOptions(),
    getSuppliers(),
  ]);

  const suppliers = supplierRows.map((s) => ({ id: s.id, name: s.name }));

  return (
    <main className="mx-auto w-[90%] max-w-[1100px] py-8">
      <PageTitle>Новое сырьё</PageTitle>
      <p className="mx-auto mt-3 max-w-[760px] text-center text-sm text-white/70">
        Партия сырья из конкретного растения. Концентрацию активных веществ вы указываете сами —
        она зависит от вида сырья (трава, настойка, экстракт) и колеблется от партии к партии.
      </p>

      <div className="mt-6">
        <NewMaterialForm
          plants={plants}
          types={types}
          substances={substances}
          suppliers={suppliers}
        />
      </div>
    </main>
  );
}
