'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faFloppyDisk,
  faArrowLeftLong,
  faCirclePlus,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { Btn, Panel } from '@/components/ui';
import { createRawMaterial } from '@/db/actions';

type PlantOption = { id: number; ruName: string; latinName: string };
type TypeOption = { id: number; name: string; kind: string; measureUnit: string };
type SubstanceOption = { id: number; name: string; klass: string | null };

const inputCls =
  'w-full rounded-lg border border-white/40 bg-white/95 px-4 py-2 text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-white';
const innerInput =
  'rounded-md border border-ink/30 bg-white px-2.5 py-1.5 text-ink outline-none transition-colors focus:border-ink';

type CompositionDraft = {
  key: string;
  isNew: boolean;
  substanceId: number | null;
  newName: string;
  contentPercent: number;
};

function emptyRow(): CompositionDraft {
  return {
    key: Math.random().toString(36).slice(2),
    isNew: false,
    substanceId: null,
    newName: '',
    contentPercent: 1,
  };
}

/**
 * Форма партии сырья.
 * Нормы дозировок здесь не проверяются и не подставляются — концентрация
 * указывается по факту партии, а соответствие нормативам проверяется
 * при формировании продукта.
 */
export function NewMaterialForm({
  plants,
  types,
  substances,
  suppliers,
}: {
  plants: PlantOption[];
  types: TypeOption[];
  substances: SubstanceOption[];
  suppliers: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [plantId, setPlantId] = useState<number | null>(null);
  const [materialTypeId, setMaterialTypeId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [batchNumber, setBatchNumber] = useState('');
  const [assayMethod, setAssayMethod] = useState('');
  const [producedAt, setProducedAt] = useState('');
  const [description, setDescription] = useState('');
  const [rows, setRows] = useState<CompositionDraft[]>([emptyRow()]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const selectedType = types.find((t) => t.id === materialTypeId);
  const unit = selectedType?.measureUnit === 'mg-per-ml' ? 'мг/мл' : '%';

  const patchRow = (key: string, next: Partial<CompositionDraft>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...next } : r)));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    startTransition(async () => {
      const result = await createRawMaterial({
        plantId: plantId ?? 0,
        materialTypeId: materialTypeId ?? 0,
        name,
        supplierId: supplierId ?? undefined,
        batchNumber: batchNumber || undefined,
        assayMethod: assayMethod || undefined,
        producedAt: producedAt || undefined,
        description: description || undefined,
        substances: rows.map((r) => ({
          substanceId: r.isNew ? null : r.substanceId,
          newSubstanceName: r.isNew ? r.newName.trim() : null,
          contentPercent: r.contentPercent,
        })),
      });

      if (result.ok) {
        router.push(`/materials/${result.id}`);
        router.refresh();
      } else {
        setErrors(result.errors);
      }
    });
  }

  const err = (field: string) =>
    errors[field]?.[0] ? <p className="mt-1 text-xs text-red-300">{errors[field][0]}</p> : null;

  return (
    <form onSubmit={onSubmit}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/materials" className="text-sm text-white/70 transition-opacity hover:opacity-100">
          ← Ко всему сырью
        </Link>
        <Btn type="submit" disabled={pending} className="px-4 py-2">
          <FontAwesomeIcon icon={faFloppyDisk} />
          {pending ? 'Сохранение…' : 'Сохранить партию'}
        </Btn>
      </div>

      {errors._form ? (
        <p className="mt-4 border border-red-400/60 bg-red-950/50 px-4 py-2 text-sm text-red-200">
          {errors._form[0]}
        </p>
      ) : null}

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm text-white/70">Растение</label>
            <select
              value={plantId ?? ''}
              onChange={(e) => setPlantId(e.target.value ? Number(e.target.value) : null)}
              className={inputCls}
            >
              <option value="">— выберите растение —</option>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.ruName} ({p.latinName})
                </option>
              ))}
            </select>
            {err('plantId')}
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/70">Вид сырья</label>
            <select
              value={materialTypeId ?? ''}
              onChange={(e) => setMaterialTypeId(e.target.value ? Number(e.target.value) : null)}
              className={inputCls}
            >
              <option value="">— выберите вид —</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.kind})
                </option>
              ))}
            </select>
            {err('materialTypeId')}
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/70">Название партии</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Мята — трава, партия 04-2026"
              className={inputCls}
            />
            {err('name')}
          </div>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm text-white/70">Поставщик</label>
              <select
                value={supplierId ?? ''}
                onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : null)}
                className={inputCls}
              >
                <option value="">— не выбран —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <Link
                href="/suppliers/new"
                className="mt-1 inline-block text-xs text-white/50 underline hover:text-white"
              >
                добавить поставщика
              </Link>
            </div>
            <div>
              <label className="mb-1 block text-sm text-white/70">Номер партии</label>
              <input
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/70">Метод определения</label>
            <input
              value={assayMethod}
              onChange={(e) => setAssayMethod(e.target.value)}
              placeholder="ВЭЖХ, ГХ, по паспорту поставщика"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/70">Дата производства</label>
            <input
              type="date"
              value={producedAt}
              onChange={(e) => setProducedAt(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/70">Примечание</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className={`${inputCls} resize-y`}
            />
          </div>
        </div>
      </div>

      <h2 className="mt-10 border-b border-white/70 pb-2 text-[1.75rem]">
        Состав партии <span className="text-white/50">({rows.length})</span>
      </h2>
      <p className="mt-2 text-sm text-white/60">
        Укажите фактическую концентрацию в этой партии. Единица измерения: <strong>{unit}</strong>.
        Проверка на соответствие нормативам выполняется при формировании продукта.
      </p>
      {errors.substances?.[0] ? (
        <p className="mt-2 text-sm text-red-300">{errors.substances[0]}</p>
      ) : null}

      <div className="mt-4 space-y-3">
        {rows.map((row, index) => (
          <Panel key={row.key}>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[240px] flex-1">
                <label className="mb-1 block text-sm text-ink/70">
                  Вещество {index + 1}
                </label>
                <div className="mb-2 flex items-center gap-4 text-sm">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      checked={!row.isNew}
                      onChange={() => patchRow(row.key, { isNew: false })}
                    />
                    Существующее
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      checked={row.isNew}
                      onChange={() => patchRow(row.key, { isNew: true, substanceId: null })}
                    />
                    Новое
                  </label>
                </div>
                {row.isNew ? (
                  <input
                    type="text"
                    value={row.newName}
                    onChange={(e) => patchRow(row.key, { newName: e.target.value })}
                    placeholder="Название нового вещества"
                    className={`${innerInput} w-full`}
                  />
                ) : (
                  <select
                    value={row.substanceId ?? ''}
                    onChange={(e) =>
                      patchRow(row.key, {
                        substanceId: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className={`${innerInput} w-full`}
                  >
                    <option value="">— выберите вещество —</option>
                    {substances.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.klass ? ` · ${s.klass}` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm text-ink">
                Концентрация
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={row.contentPercent}
                  onChange={(e) => patchRow(row.key, { contentPercent: Number(e.target.value) })}
                  className={`${innerInput} w-24 text-right`}
                />
                {unit}
              </label>

              {rows.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                  className="mb-1.5 text-ink/40 transition-colors hover:text-danger"
                  aria-label="Удалить вещество"
                >
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              ) : null}
            </div>
          </Panel>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setRows((prev) => [...prev, emptyRow()])}
        className="mx-auto mt-4 flex flex-col items-center gap-2 text-white/85 transition-opacity hover:opacity-100"
      >
        <span className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-ink text-xl text-white">
          <FontAwesomeIcon icon={faCirclePlus} />
        </span>
        <span className="border-b border-white/50 pb-1 text-sm">Добавить вещество</span>
      </button>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Btn type="submit" disabled={pending} className="px-6 py-2.5">
          <FontAwesomeIcon icon={faFloppyDisk} />
          {pending ? 'Сохранение…' : 'Сохранить партию'}
        </Btn>
        <Btn as={Link} href="/materials" className="px-6 py-2.5">
          <FontAwesomeIcon icon={faArrowLeftLong} />
          Отмена
        </Btn>
      </div>
    </form>
  );
}
