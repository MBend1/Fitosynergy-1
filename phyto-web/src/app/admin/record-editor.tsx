'use client';

import { useEffect, useState, useTransition } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faTrashCan, faFloppyDisk } from '@fortawesome/free-solid-svg-icons';
import { createRow, updateRow, deleteRow } from '@/db/admin-actions';
import type { FieldMeta, TableMeta } from '@/db/table-meta';

const inputCls =
  'w-full rounded-lg border border-ink/30 bg-white px-3 py-2 text-ink outline-none transition-colors focus:border-ink';

/** Текущие значения строки и её ключ (id или составной ключ связки). */
export type EditingRow = {
  /** null — новая запись */
  key: Record<string, number> | null;
  values: Record<string, string>;
};

/**
 * Модальная панель редактирования записи.
 *
 * Поля строятся из метаданных таблицы: текстовые, числовые, выпадающие списки
 * и ссылки на другие справочники. Для новой записи id отсутствует,
 * для существующей известен.
 */
export function RecordEditor({
  meta,
  row,
  refOptions,
  onClose,
  onSaved,
}: {
  meta: TableMeta;
  row: EditingRow;
  refOptions: Record<string, { value: number; label: string }[]>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = row.key === null;
  const [values, setValues] = useState<Record<string, string>>(row.values);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  // блокируем прокрутку страницы и закрытие по Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const set = (column: string, value: string) => {
    setValues((prev) => ({ ...prev, [column]: value }));
    setErrors((prev) => ({ ...prev, [column]: [] }));
    setFormError(null);
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);

    startTransition(async () => {
      const result =
        row.key === null
          ? await createRow(meta.key, values)
          : await updateRow(meta.key, row.key, values);

      if (result.ok) {
        onSaved();
      } else {
        setErrors(result.errors);
        setFormError(result.formError ?? null);
      }
    });
  }

  function remove() {
    if (row.key === null) return;
    startTransition(async () => {
      const result = await deleteRow(meta.key, row.key!);
      if (result.ok) {
        onSaved();
      } else {
        setFormError(result.formError ?? null);
        setConfirmDelete(false);
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Новая запись' : 'Редактирование записи'}
    >
      <div className="max-h-[90vh] w-full max-w-[560px] overflow-y-auto rounded-[10px] bg-paper p-6 text-ink shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-ink pb-3">
          <div>
            <h2 className="text-xl font-extralight">
              {isNew ? 'Новая запись' : 'Редактирование'}
            </h2>
            <p className="mt-0.5 text-sm text-ink/60">
              {meta.label}
              {row.key
                ? ` · ${Object.entries(row.key)
                    .map(([k, v]) => `${k}=${v}`)
                    .join(', ')}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink/50 transition-colors hover:bg-ink/10 hover:text-ink"
            aria-label="Закрыть"
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>

        <form onSubmit={submit} className="mt-4">
          <div className="grid gap-3">
            {meta.fields.map((field) => (
              <FieldInput
                key={field.column}
                field={field}
                value={values[field.column] ?? ''}
                error={errors[field.column]?.[0]}
                options={field.ref ? (refOptions[field.ref] ?? []) : undefined}
                onChange={(v) => set(field.column, v)}
              />
            ))}
          </div>

          {formError ? (
            <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">
              {formError}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/20 pt-4">
            <div>
              {row.key !== null ? (
                confirmDelete ? (
                  <span className="flex items-center gap-2 text-sm">
                    Удалить запись?
                    <button
                      type="button"
                      onClick={remove}
                      disabled={pending}
                      className="rounded-lg bg-red-700 px-3 py-1.5 text-white hover:bg-red-800"
                    >
                      Да, удалить
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-ink/30 px-3 py-1.5 hover:bg-ink hover:text-paper"
                    >
                      Отмена
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-sm text-red-800 transition-colors hover:bg-red-50"
                  >
                    <FontAwesomeIcon icon={faTrashCan} />
                    Удалить
                  </button>
                )
              ) : null}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn border-ink/30 bg-transparent px-4 py-2 text-sm text-ink hover:bg-ink hover:text-paper"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={pending}
                className="btn px-5 py-2 text-sm"
              >
                <FontAwesomeIcon icon={faFloppyDisk} />
                {pending ? 'Сохранение…' : 'Сохранить'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Поле формы, отрисованное по метаданным. */
function FieldInput({
  field,
  value,
  error,
  options,
  onChange,
}: {
  field: FieldMeta;
  value: string;
  error?: string;
  options?: { value: number; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-ink/70">
        {field.label}
        {field.required ? <span className="text-danger"> *</span> : null}
      </span>

      {field.type === 'textarea' ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          placeholder={field.placeholder}
          className={`${inputCls} resize-y`}
        />
      ) : field.type === 'select' ? (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
          <option value="">— не задано —</option>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : field.type === 'ref' ? (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
          <option value="">— выберите —</option>
          {options?.map((o) => (
            <option key={o.value} value={String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.type === 'number' ? 'number' : 'text'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={field.placeholder}
          className={inputCls}
        />
      )}

      {field.hint && !error ? (
        <span className="mt-1 block text-xs text-ink/45">{field.hint}</span>
      ) : null}
      {error ? <span className="mt-1 block text-xs text-danger">{error}</span> : null}
    </label>
  );
}
