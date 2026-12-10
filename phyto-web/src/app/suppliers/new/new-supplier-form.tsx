'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFloppyDisk } from '@fortawesome/free-solid-svg-icons';
import { Btn, Panel } from '@/components/ui';
import { createSupplier } from '@/db/actions';

// Поля на светлой панели: белая рамка и белая подсветка фокуса на светлом
// фоне не видны, поэтому границы тёмные и контрастные (не ниже 3:1 по WCAG
// к фону панели), а фокус дополнительно выделяется кольцом.
const inputCls =
  'w-full rounded-lg border border-ink/55 bg-white px-4 py-2.5 text-ink outline-none placeholder:text-ink/40 transition-colors focus:border-ink focus:ring-2 focus:ring-ink/20';

/** Форма добавления поставщика сырья. */
export function NewSupplierForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    inn: '',
    contactPerson: '',
    contact: '',
    address: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();

  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    startTransition(async () => {
      const result = await createSupplier(form);
      if (result.ok) {
        router.push(`/suppliers/${result.id}`);
        router.refresh();
      } else {
        setErrors(result.errors);
      }
    });
  }

  const field = (
    key: keyof typeof form,
    label: string,
    placeholder = '',
    hint = '',
    required = false,
  ) => (
    <div>
      {/* Поля лежат на светлой панели (.panel, bg-paper), поэтому подписи
          и подсказки тёмные: белый текст на светлом фоне не читался. */}
      <label className="mb-1 block text-sm text-ink/75">
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      <input
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
        placeholder={placeholder}
        className={inputCls}
      />
      {hint && !errors[key] ? (
        <p className="mt-1 text-xs text-ink/55">{hint}</p>
      ) : null}
      {errors[key]?.[0] ? (
        <p className="mt-1 text-xs text-danger">{errors[key][0]}</p>
      ) : null}
    </div>
  );

  return (
    <main className="mx-auto w-[90%] max-w-[900px] py-8">
      <Link
        href="/suppliers"
        className="text-sm text-white/70 transition-opacity hover:opacity-100"
      >
        ← Ко всем поставщикам
      </Link>

      <h1 className="mt-4 text-section font-extralight">Новый поставщик</h1>
      <p className="mt-1 text-sm text-white/60">
        Организация, у которой закупается сырьё. После создания её можно будет
        выбрать в форме партии сырья.
      </p>

      <Panel className="mt-6">
        <form onSubmit={onSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              {field('name', 'Наименование организации', 'ООО «Фитосырьё»', '', true)}
            </div>
            {field('inn', 'ИНН', '7701234567', '10 знаков у организации, 12 — у ИП')}
            {field('contactPerson', 'Контактное лицо', 'Смирнова А. В.')}
            {field('contact', 'Телефон или e-mail', '+7 (495) 123-45-67')}
            {field('address', 'Адрес', 'г. Москва')}
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-sm text-ink/70">Примечание</label>
            <textarea
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              rows={3}
              placeholder="Условия поставки, специализация, комментарии"
              className={`${inputCls} resize-y`}
            />
          </div>

          {errors._form?.[0] ? (
            <p className="mt-3 text-sm text-danger">{errors._form[0]}</p>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Btn
              as={Link}
              href="/suppliers"
              tone="ghost"
              className="border-ink/40 bg-transparent px-4 py-2 text-sm text-ink hover:bg-ink hover:text-paper"
            >
              Отмена
            </Btn>
            <Btn type="submit" disabled={pending} className="px-5 py-2 text-sm">
              <FontAwesomeIcon icon={faFloppyDisk} />
              {pending ? 'Сохранение…' : 'Сохранить поставщика'}
            </Btn>
          </div>
        </form>
      </Panel>
    </main>
  );
}
