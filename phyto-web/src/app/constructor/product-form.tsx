'use client';

import { useEffect, useState, useTransition } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFloppyDisk } from '@fortawesome/free-solid-svg-icons';
import { Btn, Panel } from '@/components/ui';
import { saveProduct } from '@/db/actions';

const inputCls =
  'w-full rounded-lg border border-ink/30 bg-white px-3 py-2 text-ink outline-none transition-colors focus:border-ink';

type Existing = {
  productId: number;
  name: string;
  kind: 'supplement' | 'medicine';
  dosageForm: string;
  version: number;
};

/**
 * Карточка продукта в конструкторе: название, тип, форма выпуска и сохранение.
 *
 * Режимы:
 * - новый продукт — создаётся запись и версия v1;
 * - доработка (`existing`) — поля предзаполнены, сохранение добавляет
 *   следующую версию; прежняя остаётся в истории без изменений.
 */
export function ProductForm({
  items,
  existing,
  onSaved,
}: {
  items: { materialId: number; massMg: number }[];
  existing?: Existing;
  onSaved: (productId: number) => void;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<'supplement' | 'medicine'>(existing?.kind ?? 'supplement');
  const [dosageForm, setDosageForm] = useState(existing?.dosageForm ?? '');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();

  /**
   * Версия продукта грузится асинхронно (после монтирования формы),
   * поэтому поля заполняются эффектом, а не начальным значением useState.
   */
  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setKind(existing.kind);
    setDosageForm(existing.dosageForm);
    // заполняем только при загрузке другой версии, ручной ввод не перетираем
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.productId, existing?.version]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    startTransition(async () => {
      const result = await saveProduct(
        {
          name,
          kind,
          dosageForm: dosageForm || undefined,
          note: note || undefined,
          items,
        },
        existing?.productId,
      );
      if (result.ok) {
        onSaved(result.id);
      } else {
        setErrors(result.errors);
      }
    });
  }

  const disabled = items.length === 0 || pending;

  return (
    <Panel className="mt-5 print:hidden">
      <form onSubmit={onSubmit}>
        <div className="grid gap-3 md:grid-cols-[1fr_220px_220px]">
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">Название продукта</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: «Успокаивающий сбор №1»"
              className={inputCls}
            />
            {errors.name?.[0] ? (
              <span className="mt-1 block text-xs text-danger">{errors.name[0]}</span>
            ) : null}
          </label>

          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">Тип продукта</span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'supplement' | 'medicine')}
              className={inputCls}
            >
              <option value="supplement">БАД</option>
              <option value="medicine">Лекарственное средство</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">Форма выпуска</span>
            <input
              value={dosageForm}
              onChange={(e) => setDosageForm(e.target.value)}
              placeholder="капсулы, настойка…"
              className={inputCls}
            />
          </label>
        </div>

        <label className="mt-3 block">
          <span className="mb-1 block text-sm text-ink/70">
            Примечание к версии
            {existing ? ` (что изменено относительно v${existing.version})` : ''}
          </span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Что изменено в этой версии"
            className={inputCls}
          />
        </label>

        {errors.items?.[0] || errors._form?.[0] ? (
          <p className="mt-2 text-sm text-danger">{errors.items?.[0] ?? errors._form?.[0]}</p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          <Btn type="submit" disabled={disabled} className="border-ink bg-ink px-5 py-2">
            <FontAwesomeIcon icon={faFloppyDisk} />
            {pending
              ? 'Сохранение…'
              : existing
                ? `Сохранить как v${existing.version + 1}`
                : 'Сохранить продукт'}
          </Btn>
        </div>
        {items.length === 0 ? (
          <p className="mt-2 text-right text-xs text-ink/50">
            Добавьте сырьё в рецептуру, чтобы сохранить продукт
          </p>
        ) : null}
      </form>
    </Panel>
  );
}
