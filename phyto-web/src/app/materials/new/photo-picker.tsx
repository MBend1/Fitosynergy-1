'use client';

import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCirclePlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { MAX_IMAGE_BYTES, ALLOWED_IMAGE_TYPES } from '@/lib/validation/plant';

export type PhotoValue = {
  mime: (typeof ALLOWED_IMAGE_TYPES)[number];
  base64: string;
  size: number;
} | null;

/** Сжатие изображения в браузере: уменьшает фото до 900 px и перекодирует в JPEG. */
async function compress(
  file: File,
): Promise<{ mime: (typeof ALLOWED_IMAGE_TYPES)[number]; base64: string; size: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas недоступен');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  const base64 = dataUrl.split(',')[1];
  return {
    mime: 'image/jpeg',
    base64,
    size: Math.round((base64.length * 3) / 4),
  };
}

/**
 * Загрузка фото растения.
 * Кружок того же вида, что и контейнер «Добавить растение» в каталоге;
 * выбранное изображение сразу показывается в круге.
 */
export function PhotoPicker({
  value,
  onChange,
  error,
}: {
  value: PhotoValue;
  onChange: (next: PhotoValue) => void;
  error?: string;
}) {
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = value ? `data:${value.mime};base64,${value.base64}` : null;

  async function handleFile(file: File | undefined) {
    setLocalError(null);
    if (!file) return;

    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      setLocalError('Допустимы JPEG, PNG и WebP');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setLocalError('Исходный файл больше 15 МБ');
      return;
    }

    setBusy(true);
    try {
      const compressed = await compress(file);
      if (compressed.size > MAX_IMAGE_BYTES) {
        setLocalError('После сжатия файл превышает 2 МБ');
        return;
      }
      onChange(compressed);
    } catch {
      setLocalError('Не удалось обработать изображение');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <label className="relative block cursor-pointer">
        <span
          className="flex h-[300px] w-[300px] items-center justify-center rounded-full bg-cover bg-center ring-1 ring-white/20"
          style={
            preview
              ? { backgroundImage: `url(${preview})` }
              : { backgroundColor: 'rgba(37,37,37,0.6)' }
          }
        >
          {preview || busy ? null : (
            <span className="flex flex-col items-center gap-3 px-6 text-center text-white/90">
              <span className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-paper text-2xl text-ink">
                <FontAwesomeIcon icon={faCirclePlus} />
              </span>
              <span className="border-b border-white/50 pb-1 text-sm">Добавить фотографию</span>
            </span>
          )}
          {busy ? <span className="text-sm text-white/80">Обработка…</span> : null}
        </span>
        <input
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </label>

      {preview ? (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="flex items-center gap-1.5 text-xs text-white/60 transition-colors hover:text-white"
        >
          <FontAwesomeIcon icon={faXmark} />
          Удалить фотографию
        </button>
      ) : (
        <p className="text-xs text-white/50">JPEG, PNG или WebP — сожмётся автоматически</p>
      )}

      {localError || error ? <p className="text-xs text-red-300">{localError ?? error}</p> : null}
    </div>
  );
}
