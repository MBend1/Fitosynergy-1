'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFloppyDisk, faArrowLeftLong } from '@fortawesome/free-solid-svg-icons';
import { Btn } from '@/components/ui';
import { createPlant } from '@/db/actions';
import { PhotoPicker, type PhotoValue } from '../../materials/new/photo-picker';

const inputCls =
  'w-full rounded-lg border border-white/40 bg-white/95 px-4 py-2 text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-white';

/**
 * Форма растения — только справочная карточка.
 * Состав активных веществ вводится в разделе «Сырьё»: у одного растения
 * много видов сырья, и концентрация у них разная.
 */
export function NewPlantForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [ruName, setRuName] = useState('');
  const [latinName, setLatinName] = useState('');
  const [family, setFamily] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<PhotoValue>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    startTransition(async () => {
      const result = await createPlant({
        ruName,
        latinName,
        family: family || undefined,
        description: description || undefined,
        image: photo,
      });
      if (result.ok) {
        router.push(`/plants/${result.id}`);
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
        <Link href="/plants" className="text-sm text-white/70 transition-opacity hover:opacity-100">
          ← К базе растений
        </Link>
        <Btn type="submit" disabled={pending} className="px-4 py-2">
          <FontAwesomeIcon icon={faFloppyDisk} />
          {pending ? 'Сохранение…' : 'Сохранить растение'}
        </Btn>
      </div>

      {errors._form ? (
        <p className="mt-4 border border-red-400/60 bg-red-950/50 px-4 py-2 text-sm text-red-200">
          {errors._form[0]}
        </p>
      ) : null}

      <div className="mt-4 grid items-start gap-8 md:grid-cols-[300px_1fr]">
        <PhotoPicker value={photo} onChange={setPhoto} error={errors.image?.[0]} />

        <div className="space-y-3">
          <div>
            <input
              value={ruName}
              onChange={(e) => setRuName(e.target.value)}
              placeholder="Название растения"
              className={`${inputCls} text-[2.25rem] font-extralight leading-tight`}
            />
            {err('ruName')}
          </div>
          <div>
            <input
              value={latinName}
              onChange={(e) => setLatinName(e.target.value)}
              placeholder="Латинское название"
              className={`${inputCls} text-[1.38rem] italic`}
            />
            {err('latinName')}
          </div>
          <div>
            <input
              value={family}
              onChange={(e) => setFamily(e.target.value)}
              placeholder="Семейство (необязательно)"
              className={inputCls}
            />
          </div>
          <div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Краткое описание"
              rows={5}
              className={`${inputCls} resize-y leading-relaxed`}
            />
            {err('description')}
          </div>

          <p className="rounded-md border border-white/25 bg-white/10 px-4 py-3 text-sm text-white/80">
            Активные вещества здесь не вводятся. Содержание веществ зависит от вида сырья
            (трава, настойка, экстракт) и партии — оно указывается в разделе{' '}
            <Link href="/materials/new" className="underline">
              «Сырьё»
            </Link>{' '}
            после сохранения растения.
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Btn type="submit" disabled={pending} className="px-6 py-2.5">
          <FontAwesomeIcon icon={faFloppyDisk} />
          {pending ? 'Сохранение…' : 'Сохранить растение'}
        </Btn>
        <Btn as={Link} href="/plants" className="px-6 py-2.5">
          <FontAwesomeIcon icon={faArrowLeftLong} />
          Отмена
        </Btn>
      </div>
    </form>
  );
}
