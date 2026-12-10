'use client';

import { useActionState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRightToBracket } from '@fortawesome/free-solid-svg-icons';
import { login, type LoginResult } from '@/lib/auth/actions';

/**
 * Форма входа (раздел 4.2.11 ТЗ).
 *
 * Время входа по ТЗ ≤ 1 с: проверка пароля bcrypt с cost 10 занимает
 * порядка 60–80 мс, остальное — время одного запроса к локальной SQLite.
 */

const inputCls =
  'w-full rounded-lg border border-ink/55 bg-white px-4 py-2.5 text-ink outline-none placeholder:text-ink/40 transition-colors focus:border-ink focus:ring-2 focus:ring-ink/20';

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState<LoginResult | null, FormData>(
    async (prev, formData) => {
      const result = await login(prev, formData);
      return result;
    },
    null,
  );

  return (
    <form action={formAction} className="mt-6">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <label className="mb-1 block text-sm text-ink/75">Логин</label>
      <input
        name="login"
        autoComplete="username"
        required
        autoFocus
        placeholder="technologist"
        className={inputCls}
      />

      <label className="mt-4 mb-1 block text-sm text-ink/75">Пароль</label>
      <input
        name="password"
        type="password"
        autoComplete="current-password"
        required
        placeholder="••••••••"
        className={inputCls}
      />

      {state && !state.ok ? (
        <p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">
          {state.error}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className="btn mt-5 w-full justify-center px-5 py-2.5">
        <FontAwesomeIcon icon={faRightToBracket} />
        {pending ? 'Проверка…' : 'Войти'}
      </button>
    </form>
  );
}
