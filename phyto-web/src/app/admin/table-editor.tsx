'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPenToSquare, faPlus } from '@fortawesome/free-solid-svg-icons';
import type { TableMeta } from '@/db/table-meta';
import { RecordEditor, type EditingRow } from './record-editor';

type RefOptions = Record<string, { value: number; label: string }[]>;

/**
 * Таблица базы с возможностью редактирования.
 *
 * Строки приходят с сервера расшифрованными: в колонке «id» лежит
 * идентификатор записи, остальные колонки — значения полей в порядке
 * перечисления из метаданных таблицы.
 */
export function TableEditor({
  meta,
  columns,
  rows,
  rowKeys,
  initialValues,
  refOptions,
}: {
  meta: TableMeta | null;
  columns: string[];
  rows: (string | number | null)[][];
  /** ключ записи: {id} либо {a, b} для связок; пустой объект — только просмотр */
  rowKeys: Record<string, number>[];
  /** значения полей по meta.fields для каждой строки (порядок совпадает) */
  initialValues: Record<string, string>[];
  refOptions: RefOptions;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<EditingRow | null>(null);
  const [saved, setSaved] = useState(false);

  const close = () => setEditing(null);

  const handleSaved = () => {
    setEditing(null);
    setSaved(true);
    router.refresh();
    setTimeout(() => setSaved(false), 2500);
  };

  const openNew = () => {
    if (!meta) return;
    setEditing({ key: null, values: {} });
  };

  const openEdit = (index: number) => {
    if (!meta) return;
    const key = rowKeys[index];
    if (!key || Object.keys(key).length === 0) return;
    setEditing({ key, values: initialValues[index] ?? {} });
  };

  const keyLabel = (key: Record<string, number> | undefined) =>
    key ? Object.values(key).join('-') : '';

  return (
    <>
      {meta ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button type="button" onClick={openNew} className="btn px-4 py-2 text-sm">
            <FontAwesomeIcon icon={faPlus} />
            Добавить в «{meta.label}»
          </button>
          {saved ? <span className="text-sm text-green-800">Изменения сохранены</span> : null}
        </div>
      ) : (
        <p className="mb-4 text-sm text-ink/50">
          Эта таблица доступна только для просмотра: версии рецептур и их анализы
          создаются в конструкторе и защищены от ручного изменения.
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-ink text-paper">
              {columns.map((c) => (
                <th key={c} className="whitespace-nowrap px-3 py-2 text-left font-medium">
                  {c}
                </th>
              ))}
              {meta ? <th className="px-3 py-2 text-right font-medium print:hidden" /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (meta ? 1 : 0)}
                  className="px-3 py-6 text-center text-ink/50"
                >
                  Записей нет
                </td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr key={keyLabel(rowKeys[i]) || i} className="border-b border-ink/15 align-top">
                  {row.map((cellValue, ci) => (
                    <td key={ci} className="px-3 py-2">
                      {cellValue === null || cellValue === '' ? (
                        <span className="text-ink/30">—</span>
                      ) : (
                        cellValue
                      )}
                    </td>
                  ))}
                  {meta ? (
                    <td className="px-3 py-2 text-right print:hidden">
                      {rowKeys[i] && Object.keys(rowKeys[i]).length > 0 ? (
                        <button
                          type="button"
                          onClick={() => openEdit(i)}
                          className="rounded-lg p-1.5 text-ink/50 transition-colors hover:bg-ink hover:text-paper"
                          title="Редактировать запись"
                          aria-label={`Редактировать запись ${keyLabel(rowKeys[i])}`}
                        >
                          <FontAwesomeIcon icon={faPenToSquare} />
                        </button>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && meta ? (
        <RecordEditor
          meta={meta}
          row={editing}
          refOptions={refOptions}
          onClose={close}
          onSaved={handleSaved}
        />
      ) : null}
    </>
  );
}
