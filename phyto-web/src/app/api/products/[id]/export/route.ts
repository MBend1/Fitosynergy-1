import { NextResponse } from 'next/server';
import { getProductById, PRODUCT_KIND } from '@/db/queries';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  within: 'в норме',
  below: 'ниже нормы',
  above: 'выше нормы',
  'no-norm': 'норма не задана',
};

/** Экранирование поля CSV: кавычки, разделители и переводы строк. */
function cell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Экспорт карточки продукта в CSV (F-09 ТЗ).
 * Разделитель «;» и BOM — чтобы Excel открыл русский текст без «кракозябр».
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const detail = await getProductById(Number(id));

  if (!detail) {
    return NextResponse.json({ error: 'Продукт не найден' }, { status: 404 });
  }

  const { product, versions } = detail;
  const wanted = new URL(request.url).searchParams.get('v');
  const version =
    (wanted ? versions.find((x) => x.version.version === Number(wanted)) : versions[0]) ?? null;

  if (!version) {
    return NextResponse.json({ error: 'У продукта нет версий рецептуры' }, { status: 404 });
  }

  const date = version.version.createdAt
    ? new Date(version.version.createdAt).toLocaleDateString('ru-RU')
    : '';

  const lines: string[] = [];

  // шапка документа
  lines.push(['Карточка продукта', 'ФитоСинергия'].map(cell).join(';'));
  lines.push(['Продукт', product.name].map(cell).join(';'));
  lines.push(['Тип', PRODUCT_KIND[product.kind] ?? product.kind].map(cell).join(';'));
  lines.push(['Форма выпуска', product.dosageForm ?? 'не указана'].map(cell).join(';'));
  lines.push(['Версия', `v${version.version.version}`].map(cell).join(';'));
  lines.push(['Дата', date].map(cell).join(';'));
  lines.push(['Итоговая оценка', `${version.score ?? ''} / 100`].map(cell).join(';'));
  if (version.version.note) lines.push(['Примечание', version.version.note].map(cell).join(';'));
  lines.push('');

  // состав
  lines.push('СОСТАВ');
  lines.push(['№', 'Сырьё', 'Растение', 'Вид сырья', 'Масса, мг'].map(cell).join(';'));
  version.items.forEach((item, i) => {
    lines.push(
      [i + 1, item.materialName, item.plantName, item.typeName, item.massMg].map(cell).join(';'),
    );
  });
  const totalMass = version.items.reduce((sum, i) => sum + i.massMg, 0);
  lines.push(['', 'Итого', '', '', totalMass].map(cell).join(';'));
  lines.push('');

  // активные вещества
  lines.push('АКТИВНЫЕ ВЕЩЕСТВА');
  lines.push(['Соединение', 'Факт, мг', 'Норма, мг', 'Статус'].map(cell).join(';'));
  version.doses.forEach((d) => {
    const norm = d.minMg !== null && d.maxMg !== null ? `${d.minMg}–${d.maxMg}` : '—';
    lines.push(
      [d.substanceName, d.actualMg, norm, STATUS_LABEL[d.status] ?? d.status].map(cell).join(';'),
    );
  });
  lines.push('');

  // совместимость
  lines.push('СИНЕРГИЯ И СОВМЕСТИМОСТЬ');
  lines.push(['Тип', 'Соединение А', 'Соединение Б', 'Пояснение'].map(cell).join(';'));
  if (version.findings.length === 0) {
    lines.push(['', 'Сработавших правил нет'].map(cell).join(';'));
  } else {
    version.findings.forEach((f) => {
      const typeLabel =
        f.type === 'contraindication'
          ? 'Противопоказание'
          : f.type === 'antagonism'
            ? 'Антагонизм'
            : 'Синергия';
      lines.push([typeLabel, f.aName, f.bName, f.note].map(cell).join(';'));
    });
  }
  lines.push('');

  lines.push(
    [
      'Демонстрационные данные — не для медицинского применения.',
      'Дозировки и правила совместимости иллюстративны и требуют проверки экспертом.',
    ]
      .map(cell)
      .join(';'),
  );

  const body = '\uFEFF' + lines.join('\r\n');
  const safeName = product.name.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="product-${product.id}-v${version.version.version}.csv"; filename*=UTF-8''${encodeURIComponent(`${safeName} v${version.version.version}.csv`)}`,
    },
  });
}
