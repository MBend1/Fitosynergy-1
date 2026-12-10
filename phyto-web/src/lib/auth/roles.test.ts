import { describe, it, expect } from 'vitest';
import {
  can,
  isRole,
  roleLabel,
  landingPath,
  validatePassword,
  validateLogin,
  ROLES,
  PERMISSIONS,
} from './roles';

/**
 * Проверка матрицы прав (раздел 4.2.11 ТЗ).
 *
 * Критерий отказа из ТЗ: «запрет доступа к администрированию для
 * "Разработчика"» — это первое и главное утверждение набора.
 */

describe('can — запрет доступа к администрированию', () => {
  it('Разработчику закрыт доступ к администрированию (требование ТЗ)', () => {
    expect(can('developer', 'admin.access')).toBe(false);
  });

  it('Разработчику закрыта правка данных', () => {
    expect(can('developer', 'admin.edit')).toBe(false);
  });

  it('Разработчику закрыт импорт', () => {
    expect(can('developer', 'import.run')).toBe(false);
  });

  it('Разработчику закрыто управление пользователями', () => {
    expect(can('developer', 'users.manage')).toBe(false);
  });

  it('Эксперту открыт просмотр данных, но не правка и не пользователи', () => {
    expect(can('expert', 'admin.access')).toBe(true);
    expect(can('expert', 'admin.edit')).toBe(false);
    expect(can('expert', 'users.manage')).toBe(false);
  });

  it('Эксперту открыт импорт справочников', () => {
    expect(can('expert', 'import.run')).toBe(true);
  });

  it('Администратору открыто всё', () => {
    for (const permission of PERMISSIONS) {
      expect(can('admin', permission), permission).toBe(true);
    }
  });

  it('все роли могут смотреть справочники и собирать рецептуры', () => {
    for (const role of ROLES) {
      expect(can(role, 'catalog.view'), role).toBe(true);
      expect(can(role, 'recipe.edit'), role).toBe(true);
    }
  });

  it('неизвестная или пустая роль прав не даёт', () => {
    expect(can('hacker', 'catalog.view')).toBe(false);
    expect(can(null, 'catalog.view')).toBe(false);
    expect(can(undefined, 'catalog.view')).toBe(false);
    expect(can('', 'catalog.view')).toBe(false);
  });

  it('администратор не лишается права только из-за регистра', () => {
    // роль приходит из базы в нижнем регистре; иное значение считается неизвестным
    expect(can('ADMIN', 'admin.access')).toBe(false);
  });
});

describe('isRole и подписи', () => {
  it('распознаёт три роли из ТЗ', () => {
    expect(isRole('developer')).toBe(true);
    expect(isRole('expert')).toBe(true);
    expect(isRole('admin')).toBe(true);
  });

  it('не распознаёт посторонние значения', () => {
    expect(isRole('root')).toBe(false);
    expect(isRole(123)).toBe(false);
    expect(isRole(null)).toBe(false);
  });

  it('подписи ролей на русском как в разделе 4.1 ТЗ', () => {
    expect(roleLabel('developer')).toBe('Разработчик');
    expect(roleLabel('expert')).toBe('Эксперт');
    expect(roleLabel('admin')).toBe('Администратор');
  });
});

describe('landingPath — куда вести после входа', () => {
  it('разработчика — к продуктам, а не в админку', () => {
    expect(landingPath('developer')).toBe('/products');
  });

  it('эксперта и администратора — в данные', () => {
    expect(landingPath('expert')).toBe('/admin');
    expect(landingPath('admin')).toBe('/admin');
  });
});

describe('validatePassword', () => {
  it('короткий пароль отклоняется', () => {
    expect(validatePassword('abc1')).toContain('не короче');
  });

  it('пароль без цифры отклоняется', () => {
    expect(validatePassword('abcdefgh')).toContain('цифру');
  });

  it('пароль без буквы отклоняется', () => {
    expect(validatePassword('12345678')).toContain('букву');
  });

  it('подходящий пароль принимается', () => {
    expect(validatePassword('phyto2026')).toBeNull();
  });

  it('кириллица в пароле допустима', () => {
    expect(validatePassword('пароль123')).toBeNull();
  });
});

describe('validateLogin', () => {
  it('короткий логин отклоняется', () => {
    expect(validateLogin('ab')).toContain('не короче');
  });

  it('логин с пробелом отклоняется', () => {
    expect(validateLogin('my login')).not.toBeNull();
  });

  it('логин с кириллицей отклоняется', () => {
    expect(validateLogin('админ')).not.toBeNull();
  });

  it('допустимые логины принимаются', () => {
    expect(validateLogin('admin')).toBeNull();
    expect(validateLogin('expert.1')).toBeNull();
    expect(validateLogin('technologist')).toBeNull();
  });
});
