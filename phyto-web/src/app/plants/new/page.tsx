import { PageTitle } from '@/components/ui';
import { NewPlantForm } from './new-plant-form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Добавить растение — ФитоСинергия' };

/**
 * Страница добавления растения.
 * Это справочная карточка: состав веществ вводится отдельно, в разделе «Сырьё».
 */
export default function NewPlantPage() {
  return (
    <main className="mx-auto w-[90%] max-w-[1200px] py-8">
      <PageTitle>Новое растение</PageTitle>
      <div className="mt-6">
        <NewPlantForm />
      </div>
    </main>
  );
}
