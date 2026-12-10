import { describe, it, expect } from 'vitest';
import {
  calculateDoses,
  doseStatus,
  checkCompatibility,
  calculateScore,
  findEffectAccumulation,
  balanceRecipe,
  toMilligrams,
} from './dose';

/**
 * Контрольные примеры для нормативов продукта.
 *
 * Рецептура собирается из СЫРЬЯ: у каждой партии своя концентрация,
 * поэтому расчёт идёт по составу конкретной партии, а не по растению.
 */

const MINT_DRY = {
  materialId: 1,
  substanceId: 1,
  substanceName: 'Ментол',
  contentPercent: 2.5,
};
const MINT_EXTRACT = {
  materialId: 2,
  substanceId: 1,
  substanceName: 'Ментол',
  contentPercent: 20,
};

describe('toMilligrams', () => {
  it('переводит граммы в миллиграммы', () => {
    expect(toMilligrams(1, 'g')).toBe(1000);
  });
  it('отрицательные значения обнуляются', () => {
    expect(toMilligrams(-5)).toBe(0);
  });
});

describe('calculateDoses — по партиям сырья', () => {
  it('сухая трава 2400 мг при 2,5 % даёт 60 мг ментола', () => {
    const [r] = calculateDoses([{ materialId: 1, massMg: 2400 }], [MINT_DRY]);
    expect(r.actualMg).toBe(60);
  });

  it('экстракт при 20 % даёт тот же ментол из в 8 раз меньшей массы', () => {
    const [r] = calculateDoses([{ materialId: 2, massMg: 300 }], [MINT_EXTRACT]);
    expect(r.actualMg).toBe(60);
  });

  it('две партии одного вещества суммируются', () => {
    const [r] = calculateDoses(
      [
        { materialId: 1, massMg: 2400 },
        { materialId: 2, massMg: 300 },
      ],
      [MINT_DRY, MINT_EXTRACT],
    );
    expect(r.actualMg).toBe(120);
    expect(r.contributions).toHaveLength(2);
  });

  it('нулевая масса партии игнорируется', () => {
    expect(calculateDoses([{ materialId: 1, massMg: 0 }], [MINT_DRY])).toHaveLength(0);
  });

  it('партия, отсутствующая в рецептуре, не попадает в расчёт', () => {
    const result = calculateDoses([{ materialId: 2, massMg: 300 }], [MINT_DRY]);
    expect(result).toHaveLength(0);
  });
});

describe('doseStatus — проверка при формировании продукта', () => {
  it('границы диапазона считаются нормой', () => {
    expect(doseStatus(50, 50, 150)).toBe('within');
    expect(doseStatus(150, 50, 150)).toBe('within');
    expect(doseStatus(49.9, 50, 150)).toBe('below');
    expect(doseStatus(150.1, 50, 150)).toBe('above');
  });
  it('отсутствие нормы — no-norm', () => {
    expect(doseStatus(10, null, null)).toBe('no-norm');
  });
});

const RULES = [
  {
    type: 'contraindication' as const,
    aSubstanceId: 1,
    bSubstanceId: 3,
    note: 'Эфирные масла',
    source: 'demo',
  },
  { type: 'synergy' as const, aSubstanceId: 1, bSubstanceId: 3, note: 'Синергия', source: 'demo' },
];

describe('checkCompatibility', () => {
  const rows = [
    { materialId: 1, substanceId: 1, substanceName: 'Ментол', contentPercent: 2.5 },
    { materialId: 5, substanceId: 3, substanceName: 'Тимол', contentPercent: 3 },
  ];

  it('правило срабатывает, когда оба вещества есть в продукте', () => {
    const doses = calculateDoses(
      [
        { materialId: 1, massMg: 2400 },
        { materialId: 5, massMg: 1000 },
      ],
      rows,
    );
    // оба правила относятся к одной паре (1+3), поэтому действует только
    // противопоказание — синергия уходит в пояснение и баллов не даёт
    const findings = checkCompatibility(doses, RULES);
    expect(findings).toHaveLength(1);
    expect(findings[0].type).toBe('contraindication');
    expect(findings[0].suppressed).toHaveLength(1);
  });

  it('правило не срабатывает, если второго вещества нет', () => {
    const doses = calculateDoses([{ materialId: 1, massMg: 2400 }], rows);
    expect(checkCompatibility(doses, RULES)).toHaveLength(0);
  });
});

describe('calculateScore', () => {
  it('пустая рецептура даёт базовые 50', () => {
    expect(calculateScore([], []).score).toBe(50);
  });

  it('противопоказание снижает оценку сильнее антагонизма', () => {
    const contra = calculateScore(
      [],
      [{ type: 'contraindication', aName: 'a', bName: 'b', note: '', source: 'demo' }],
    );
    const antag = calculateScore(
      [],
      [{ type: 'antagonism', aName: 'a', bName: 'b', note: '', source: 'demo' }],
    );
    expect(contra.score).toBe(35);
    expect(antag.score).toBe(45);
  });

  it('накопление эффектов снижает оценку', () => {
    const without = calculateScore([], [], []);
    const withAcc = calculateScore(
      [],
      [],
      [
        {
          name: 'Успокаивающее',
          substanceIds: [1, 2],
          substanceNames: ['a', 'b'],
          totalWeight: 2,
          hasMain: true,
        },
      ],
    );
    expect(withAcc.score).toBeLessThan(without.score);
  });

  it('штраф за накопление ограничен — оценка не обнуляется', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      name: `Эффект ${i}`,
      substanceIds: [1, 2, 3],
      substanceNames: ['a', 'b', 'c'],
      totalWeight: 3,
      hasMain: true,
    }));
    expect(calculateScore([], [], many).score).toBeGreaterThan(0);
  });

  it('накопление попадает в расшифровку оценки', () => {
    const result = calculateScore(
      [],
      [],
      [
        {
          name: 'Противовоспалительное',
          substanceIds: [1, 2],
          substanceNames: ['a', 'b'],
          totalWeight: 1.4,
          hasMain: false,
        },
      ],
    );
    const line = result.breakdown.find((b) => b.label === 'Накопление эффектов');
    expect(line).toBeDefined();
    expect(line?.count).toBe(1);
    expect(line?.delta).toBeLessThan(0);
  });
});

// ---------------------------------------------------------------------------
// Накопление однотипных эффектов (раздел 4.2.5 ТЗ)
// ---------------------------------------------------------------------------

describe('checkCompatibility — конфликт правил одной пары', () => {
  const doses = calculateDoses(
    [
      { materialId: 1, massMg: 2400 },
      { materialId: 5, massMg: 1000 },
    ],
    [
      { materialId: 1, substanceId: 1, substanceName: 'Ментол', contentPercent: 2.5 },
      { materialId: 5, substanceId: 3, substanceName: 'Тимол', contentPercent: 3 },
    ],
  );

  const pairRules = [
    { type: 'synergy' as const, aSubstanceId: 1, bSubstanceId: 3, note: 'синергия', source: 'demo' },
    {
      type: 'contraindication' as const,
      aSubstanceId: 3,
      bSubstanceId: 1,
      note: 'контроль дозы',
      source: 'demo',
    },
  ];

  it('на пару остаётся только противопоказание', () => {
    const findings = checkCompatibility(doses, pairRules);
    expect(findings).toHaveLength(1);
    expect(findings[0].type).toBe('contraindication');
  });

  it('уступленное правило сохраняется в пояснении', () => {
    const [finding] = checkCompatibility(doses, pairRules);
    expect(finding.suppressed).toHaveLength(1);
    expect(finding.suppressed?.[0].type).toBe('synergy');
    expect(finding.suppressed?.[0].note).toBe('синергия');
  });

  it('порядок соединений в правилах не важен', () => {
    const [f1] = checkCompatibility(doses, pairRules);
    const [f2] = checkCompatibility(doses, [pairRules[1], pairRules[0]]);
    expect(f1.type).toBe(f2.type);
    expect(f1.suppressed).toHaveLength(1);
    expect(f2.suppressed).toHaveLength(1);
  });

  it('синергия по конфликтной паре не начисляет баллы', () => {
    const findings = checkCompatibility(doses, pairRules);
    // противопоказание −15; синергии в списке нет, значит её +5 не применится
    expect(findings.filter((f) => f.type === 'synergy')).toHaveLength(0);
    expect(calculateScore(doses, findings).breakdown.find((b) => b.label === 'Синергии')?.count).toBe(0);
  });

  it('антагонизм сильнее синергии для той же пары', () => {
    const findings = checkCompatibility(doses, [
      { type: 'synergy', aSubstanceId: 1, bSubstanceId: 3, note: 'a', source: 'demo' },
      { type: 'antagonism', aSubstanceId: 1, bSubstanceId: 3, note: 'b', source: 'demo' },
    ]);
    expect(findings).toHaveLength(1);
    expect(findings[0].type).toBe('antagonism');
  });

  it('правила разных пар не конфликтуют', () => {
    const findings = checkCompatibility(doses, [
      { type: 'synergy', aSubstanceId: 1, bSubstanceId: 3, note: 'a', source: 'demo' },
      { type: 'contraindication', aSubstanceId: 1, bSubstanceId: 2, note: 'b', source: 'demo' },
    ]);
    // соединения 2 нет в рецептуре — срабатывает только синергия пары 1+3
    expect(findings).toHaveLength(1);
    expect(findings[0].type).toBe('synergy');
  });
});

describe('balanceRecipe (раздел 4.2.6)', () => {
  // партия с двумя веществами: масса подбирается так, чтобы оба попали в норму
  const DUAL = [
    {
      materialId: 1,
      substanceId: 1,
      substanceName: 'Цитраль',
      contentPercent: 1.2,
      minMg: 5,
      maxMg: 20,
    },
    {
      materialId: 1,
      substanceId: 2,
      substanceName: 'Розмариновая кислота',
      contentPercent: 1.5,
      minMg: 20,
      maxMg: 60,
    },
  ];

  it('подбирает массу так, что ВСЕ вещества партии в норме', () => {
    const result = balanceRecipe([{ materialId: 1, massMg: 1000 }], DUAL);
    expect(result.warning).toBeNull();
    const doses = calculateDoses(result.ingredients, DUAL);
    expect(doses.every((d) => d.status === 'within')).toBe(true);
  });

  it('не останавливается на середине диапазона, если она ломает второе вещество', () => {
    const result = balanceRecipe([{ materialId: 1, massMg: 1000 }], DUAL);
    const roz = calculateDoses(result.ingredients, DUAL).find(
      (d) => d.substanceName === 'Розмариновая кислота',
    );
    expect(roz?.status).toBe('within');
  });

  it('при несовместимых нормах возвращает явное предупреждение', () => {
    const infeasible = [
      { materialId: 1, substanceId: 1, substanceName: 'Тимол', contentPercent: 3, minMg: 10, maxMg: 40 },
      {
        materialId: 1,
        substanceId: 2,
        substanceName: 'Розмариновая кислота',
        contentPercent: 1,
        minMg: 20,
        maxMg: 60,
      },
    ];
    const result = balanceRecipe([{ materialId: 1, massMg: 1000 }], infeasible);
    expect(result.warning).not.toBeNull();
    expect(result.warning).toContain('Не удалось привести все дозы в норму');
    expect(result.unresolved.length).toBeGreaterThan(0);
  });

  it('не изменяет входной массив (изменения обратимы)', () => {
    const items = [{ materialId: 1, massMg: 1000 }];
    balanceRecipe(items, DUAL);
    expect(items[0].massMg).toBe(1000);
  });

  it('пустая рецептура не даёт предупреждений', () => {
    const result = balanceRecipe([], DUAL);
    expect(result.ingredients).toEqual([]);
    expect(result.warning).toBeNull();
  });

  it('вещества без нормы не мешают балансировке', () => {
    const rows = [
      ...DUAL,
      {
        materialId: 1,
        substanceId: 9,
        substanceName: 'Без нормы',
        contentPercent: 5,
        minMg: null,
        maxMg: null,
      },
    ];
    const result = balanceRecipe([{ materialId: 1, massMg: 1000 }], rows);
    expect(result.warning).toBeNull();
    const doses = calculateDoses(result.ingredients, rows);
    expect(doses.every((d) => d.status === 'within' || d.status === 'no-norm')).toBe(true);
  });
});

describe('findEffectAccumulation', () => {
  const dosesAt = (ids: number[]) =>
    ids.map((id) => ({
      substanceId: id,
      substanceName: `Вещество ${id}`,
      actualMg: 10,
      minMg: null,
      maxMg: null,
      status: 'no-norm' as const,
      contributions: [],
    }));

  it('два соединения с одним эффектом дают предупреждение', () => {
    const acc = findEffectAccumulation(dosesAt([1, 2]), [
      { substanceId: 1, name: 'Успокаивающее', rank: 'main' },
      { substanceId: 2, name: 'Успокаивающее', rank: 'additional' },
    ]);
    expect(acc).toHaveLength(1);
    expect(acc[0].name).toBe('Успокаивающее');
    expect(acc[0].substanceIds).toEqual([1, 2]);
  });

  it('один эффект одного соединения накоплением не считается', () => {
    const acc = findEffectAccumulation(dosesAt([1]), [
      { substanceId: 1, name: 'Успокаивающее', rank: 'main' },
    ]);
    expect(acc).toEqual([]);
  });

  it('эффект соединения вне рецептуры не учитывается', () => {
    const acc = findEffectAccumulation(dosesAt([1]), [
      { substanceId: 1, name: 'Успокаивающее', rank: 'main' },
      { substanceId: 99, name: 'Успокаивающее', rank: 'main' },
    ]);
    expect(acc).toEqual([]);
  });

  it('вес 1,0 у ключевого и 0,4 у дополнительного (раздел 4.3.1)', () => {
    const acc = findEffectAccumulation(dosesAt([1, 2]), [
      { substanceId: 1, name: 'Противовоспалительное', rank: 'main' },
      { substanceId: 2, name: 'Противовоспалительное', rank: 'additional' },
    ]);
    expect(acc[0].totalWeight).toBe(1.4);
    expect(acc[0].hasMain).toBe(true);
  });

  it('только дополнительные эффекты дают вес 0,8 и hasMain=false', () => {
    const acc = findEffectAccumulation(dosesAt([1, 2]), [
      { substanceId: 1, name: 'Антисептическое', rank: 'additional' },
      { substanceId: 2, name: 'Антисептическое', rank: 'additional' },
    ]);
    expect(acc[0].totalWeight).toBe(0.8);
    expect(acc[0].hasMain).toBe(false);
  });

  it('несколько разных накоплений сортируются по весу', () => {
    const acc = findEffectAccumulation(dosesAt([1, 2, 3]), [
      { substanceId: 1, name: 'Слабый', rank: 'additional' },
      { substanceId: 2, name: 'Слабый', rank: 'additional' },
      { substanceId: 1, name: 'Сильный', rank: 'main' },
      { substanceId: 3, name: 'Сильный', rank: 'main' },
    ]);
    expect(acc.map((a) => a.name)).toEqual(['Сильный', 'Слабый']);
  });

  it('вещества с нулевой массой не участвуют', () => {
    const doses = dosesAt([1, 2]).map((d, i) => ({ ...d, actualMg: i === 0 ? 10 : 0 }));
    const acc = findEffectAccumulation(doses, [
      { substanceId: 1, name: 'Успокаивающее', rank: 'main' },
      { substanceId: 2, name: 'Успокаивающее', rank: 'main' },
    ]);
    expect(acc).toEqual([]);
  });

  it('пустой справочник эффектов не даёт предупреждений', () => {
    expect(findEffectAccumulation(dosesAt([1, 2]), [])).toEqual([]);
  });
});
