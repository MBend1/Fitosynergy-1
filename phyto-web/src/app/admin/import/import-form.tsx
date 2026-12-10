'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUpload,
  faCircleCheck,
  faCircleExclamation,
  faFileArrowDown,
  faArrowRotateLeft,
} from '@fortawesome/free-solid-svg-icons';
import { buildTemplate, type ImportTable } from '@/lib/csv/meta';
import type { ImportSummary, ImportResult } from '@/db/import-actions';

/**
 * Экран импорта CSV (F-10 ТЗ).
 *
 * Работает в две ступени, как и требует ТЗ:
 *   1. файл разбирается и проверяется целиком, показывается отчёт —
 *      ни одна запись при этом не создаётся;
 *   2. сохранение запускается только после успешной проверки и выполняется
 *      одной транзакцией на сервере.
 *
 * Предпросмотр на клиенте — для скорости, отправка — та же проверка на
 * сервере: клиенту не доверяем, он может придержать старый файл или
 * подправить отчёт в инструментах разработчика.
 */

const inputCls =
  'w-full rounded-lg border border-ink/30 bg-white px-3 py-2 text-ink outline-none transition-colors focus:border-ink';

type Mode = 'merge' | 'skip';

export function ImportForm({
  spec,
  preview,
  run,
}: {
  spec: ImportTable;
  preview: (table: string, text: string) => Promise<ImportSummary>;
  run: (table: string, text: string, mode: Mode) => Promise<ImportResult>;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [mode, setMode] = useState<Mode>('merge');
  const [checking, setChecking] = useState(false);
  const [pending, startTransition] = useTransition();

  const template = useMemo(() => buildTemplate(spec), [spec]);

  const reset = () => {
    setText('');
    setFileName('');
    setSummary(null);
    setResult(null);
    if (fileInput.current) fileInput.current.value = '';
  };

  async function onFile(file: File | undefined) {
    reset();
    if (!file) return;
    setFileName(file.name);

    // браузер читает файл как UTF-8; невалидные байты дадут символ замены,
    // который серверная проверка не пропустит
    const content = await file.text();
    setText(content);
    setChecking(true);
    try {
      setSummary(await preview(spec.table, content));
    } finally {
      setChecking(false);
    }
  }

  function save() {
    startTransition(async () => {
      const r = await run(spec.table, text, mode);
      setResult(r);
      setSummary(r.summary);
      if (r.ok) router.refresh();
    });
  }

  function downloadTemplate() {
    // BOM — чтобы Excel открыл русские заголовки без «кракозябр»
    const blob = new Blob(['\uFEFF' + template], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `шаблон-${spec.table}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const canSave =
    Boolean(text) &&
    summary !== null &&
    summary.valid > 0 &&
    summary.errors.length === 0 &&
    !summary.fileError &&
    !checking &&
    !pending &&
    !result?.ok;

  return (
    <div className="grid gap-5">
      {/* Загрузка файла */}
      <div className="grid gap-3">
        <label className="block">
          <span className="mb-1 block text-sm text-ink/70">Файл CSV</span>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void onFile(e.target.files?.[0])}
            className={inputCls}
          />
        </label>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" onClick={downloadTemplate} className="btn px-3 py-1.5 text-sm">
            <FontAwesomeIcon icon={faFileArrowDown} />
            Скачать шаблон
          </button>
          <span className="text-ink/50">
            разделитель «;» или «,», кодировка UTF-8, первая строка — заголовки
          </span>
        </div>
      </div>

      {/* Режим повторной загрузки */}
      <fieldset className="rounded-lg border border-ink/20 p-3">
        <legend className="px-1 text-sm text-ink/70">
          Если запись с таким ключом уже есть в базе
        </legend>
        <div className="grid gap-2 text-sm">
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="mode"
              checked={mode === 'merge'}
              onChange={() => setMode('merge')}
              className="mt-1"
            />
            <span>
              <strong>Обновить</strong> — значения из файла заменят текущие. Так исправляют
              концентрации партий.
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="mode"
              checked={mode === 'skip'}
              onChange={() => setMode('skip')}
              className="mt-1"
            />
            <span>
              <strong>Пропустить</strong> — существующие записи останутся как есть, добавятся
              только новые.
            </span>
          </label>
        </div>
        <p className="mt-2 text-xs text-ink/50">
          Ключ таблицы «{spec.label}»: {spec.keyColumns.map((c) => labelOf(spec, c)).join(' + ')}
        </p>
      </fieldset>

      {/* Проверка */}
      {checking ? (
        <p className="text-sm text-ink/60">
          <span className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-ink/30 border-t-ink align-middle" />
          Проверка файла…
        </p>
      ) : null}

      {summary ? <SummaryView summary={summary} fileName={fileName} /> : null}

      {/* Итог записи */}
      {result?.ok ? (
        <div className="rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900">
          <p className="flex items-center gap-2 font-medium">
            <FontAwesomeIcon icon={faCircleCheck} />
            Импорт выполнен
          </p>
          <ul className="mt-1 list-inside list-disc">
            <li>
              добавлено записей: <strong>{result.inserted}</strong>
            </li>
            <li>
              {result.mode === 'merge' ? 'обновлено' : 'уже было (пропущено)'}:{' '}
              <strong>{result.updated}</strong>
            </li>
            <li>
              всего в таблице «{result.summary.label}»: {result.before} → <strong>{result.after}</strong>
            </li>
          </ul>
        </div>
      ) : null}

      {result && !result.ok ? (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          <p className="flex items-center gap-2 font-medium">
            <FontAwesomeIcon icon={faCircleExclamation} />
            Импорт не выполнен
          </p>
          <p className="mt-1">{result.error}</p>
          <p className="mt-1 text-xs">База осталась в прежнем состоянии: изменения отменены целиком.</p>
        </div>
      ) : null}

      {/* Кнопки */}
      <div className="flex flex-wrap items-center gap-2 border-t border-ink/20 pt-4">
        <button type="button" onClick={save} disabled={!canSave} className="btn px-5 py-2 text-sm">
          <FontAwesomeIcon icon={faUpload} />
          {pending ? 'Сохранение…' : `Импортировать ${summary?.valid ?? 0} строк`}
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={!text && !summary && !result}
          className="btn border-ink/30 bg-transparent px-4 py-2 text-sm text-ink hover:bg-ink hover:text-paper"
        >
          <FontAwesomeIcon icon={faArrowRotateLeft} />
          Выбрать другой файл
        </button>
      </div>
    </div>
  );
}

/** Подпись колонки по имени из схемы. */
function labelOf(spec: ImportTable, column: string): string {
  return spec.fields.find((f) => f.column === column)?.label ?? column;
}

/** Отчёт о проверке: общая ошибка файла или список ошибок по строкам. */
function SummaryView({ summary, fileName }: { summary: ImportSummary; fileName: string }) {
  const ok = !summary.fileError && summary.errors.length === 0 && summary.valid > 0;

  return (
    <div
      className={
        ok
          ? 'rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900'
          : 'rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900'
      }
    >
      <p className="flex items-center gap-2 font-medium">
        <FontAwesomeIcon icon={ok ? faCircleCheck : faCircleExclamation} />
        {ok
          ? `Файл проверен: ${summary.valid} строк готовы к импорту`
          : summary.fileError ?? `Найдено ошибок: ${summary.errors.length}`}
      </p>
      {fileName ? <p className="mt-1 text-xs opacity-70">Файл: {fileName}</p> : null}

      {summary.fileError && summary.errors.length > 0 ? (
        <p className="mt-1 text-xs opacity-70">{summary.fileError}</p>
      ) : null}

      {summary.errors.length > 0 ? (
        <div className="mt-2 max-h-64 overflow-y-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="text-left">
                <th className="pr-2 font-medium">Строка</th>
                <th className="pr-2 font-medium">Колонка</th>
                <th className="pr-2 font-medium">Значение</th>
                <th className="font-medium">Что не так</th>
              </tr>
            </thead>
            <tbody>
              {summary.errors.map((e, i) => (
                <tr key={i} className="border-t border-red-200 align-top">
                  <td className="py-1 pr-2">{e.row}</td>
                  <td className="py-1 pr-2">{e.column}</td>
                  <td className="py-1 pr-2">
                    {e.value ? <code className="bg-white/60 px-1">{e.value}</code> : '—'}
                  </td>
                  <td className="py-1">{e.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
