/**
 * Расчётное ядро (раздел 4.3.1 ТЗ). Чистые функции без зависимостей от БД и React,
 * покрыты тестами в `dose.test.ts`.
 *
 * Терминология:
 *   сырьё (material) — партия заготовки с известной концентрацией;
 *   продукт  — рецептура БАД или лекарственного средства, собранная из сырья.
 *
 * Расчёт содержания веществ и проверка соответствия нормативам (ГОСТ / ТР ТС /
 * фармакопея) выполняются ТОЛЬКО при формировании продукта. При добавлении
 * растения или партии сырья нормы не проверяются — концентрация сырья плавает
 * и сама по себе не является нарушением.
 */

/** Ингредиент рецептуры: партия сырья и её масса в продукте */
export type Ingredient = { materialId: number; massMg: number };

/** Состав партии сырья: сколько вещества в процентах содержится в этой партии */
export type MaterialSubstanceRow = {
  materialId: number;
  substanceId: number;
  substanceName: string;
  contentPercent: number;
  /** Норма документа подставляется только при расчёте продукта */
  minMg?: number | null;
  maxMg?: number | null;
  /**
   * Откуда взята норма (нужно для расшифровки пользователю):
   * `plant` — рекомендация для пары «растение + вещество»;
   * `regulation` — рамка нормативного документа;
   * `none` — нормы нет.
   */
  normSource?: 'plant' | 'regulation' | 'none';
};

export type DoseStatus = 'below' | 'within' | 'above' | 'no-norm';

export type DoseResult = {
  substanceId: number;
  substanceName: string;
  /** Фактическая масса соединения в продукте, мг */
  actualMg: number;
  minMg: number | null;
  maxMg: number | null;
  status: DoseStatus;
  /** Откуда взята норма: растение, нормативный документ или нет нормы */
  normSource?: 'plant' | 'regulation' | 'none';
  /** Вклад каждой партии сырья: сколько мг вещества даёт партия */
  contributions: { materialId: number; mg: number }[];
};

/** Перевод единиц в миллиграммы (раздел 4.3.1). На MVP масса вводится в мг. */
const MG_PER_UNIT: Record<'mg' | 'g', number> = { mg: 1, g: 1000 };

export function toMilligrams(value: number, unit: 'mg' | 'g' = 'mg'): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value * MG_PER_UNIT[unit];
}

/**
 * Фактическая масса каждого соединения в продукте: Σ(масса сырья × доля содержания).
 * Доля в базе хранится в процентах, поэтому делим на 100.
 */
export function calculateDoses(
  ingredients: Ingredient[],
  rows: MaterialSubstanceRow[],
): DoseResult[] {
  const bySubstance = new Map<number, DoseResult>();

  for (const row of rows) {
    const ingredient = ingredients.find((i) => i.materialId === row.materialId);
    if (!ingredient || ingredient.massMg <= 0) continue;

    const mg = (toMilligrams(ingredient.massMg) * row.contentPercent) / 100;

    let entry = bySubstance.get(row.substanceId);
    if (!entry) {
      entry = {
        substanceId: row.substanceId,
        substanceName: row.substanceName,
        actualMg: 0,
        minMg: row.minMg ?? null,
        maxMg: row.maxMg ?? null,
        status: 'no-norm',
        // источник нормы берётся из первой строки: у всех партий вещества
        // норма одна и та же, потому что привязана к паре «растение + вещество»
        normSource: row.normSource ?? (row.minMg !== null || row.maxMg !== null ? 'plant' : 'none'),
        contributions: [],
      };
      bySubstance.set(row.substanceId, entry);
    }

    entry.actualMg += mg;
    entry.contributions.push({ materialId: row.materialId, mg });
  }

  for (const entry of bySubstance.values()) {
    entry.actualMg = round(entry.actualMg, 3);
    entry.status = doseStatus(entry.actualMg, entry.minMg, entry.maxMg);
  }

  return [...bySubstance.values()].sort((a, b) => b.actualMg - a.actualMg);
}

export function doseStatus(actual: number, min: number | null, max: number | null): DoseStatus {
  if (min === null && max === null) return 'no-norm';
  if (max !== null && actual > max) return 'above';
  if (min !== null && actual < min) return 'below';
  return 'within';
}

// ---------------------------------------------------------------------------
// Автосбалансирование рецептуры (раздел 4.2.6 ТЗ)
// ---------------------------------------------------------------------------

export type BalanceResult = {
  /** новые массы ингредиентов */
  ingredients: Ingredient[];
  /** сколько масс изменилось */
  changed: number;
  /**
   * Явное сообщение о невозможности привести все дозы в норму.
   * ТЗ: «Все итоговые дозы приходят в диапазон нормы либо явное сообщение
   * о невозможности» — пусто, если всё сошлось.
   */
  warning: string | null;
  /** вещества, которые после подбора остались вне нормы */
  unresolved: { substanceName: string; status: DoseStatus; actualMg: number }[];
};

/**
 * Подбор массы сырья так, чтобы дозы попали в нормативы.
 *
 * Почему не «середина диапазона по первому веществу»: у одной партии обычно
 * несколько веществ с нормами (мята — ментол и розмариновая кислота), и масса,
 * идеальная для одного, выталкивает другое за пределы нормы. Поэтому для
 * каждой партии ищется такое увеличение массы, после которого ВСЕ её вещества
 * с нормами оказываются внутри допустимого диапазона.
 *
 * Алгоритм: для каждой партии перебираем вещества с нормами и вычисляем
 * массу, при которой это вещество попадает в середину своего диапазона
 * (с учётом вклада остальных партий). Из полученных вариантов берём самый
 * большой, при котором ни одно вещество партии не выходит за норму.
 * Если такого нет — партия остаётся как была, и это попадает в `warning`.
 *
 * Функция чистая и не изменяет входные данные, поэтому результат легко
 * отменить — просто вернуть прежнее состояние (требование ТЗ «изменения
 * обратимы» обеспечивается на уровне вызывающего кода).
 */
export function balanceRecipe(
  ingredients: Ingredient[],
  rows: MaterialSubstanceRow[],
): BalanceResult {
  if (ingredients.length === 0) {
    return { ingredients: [], changed: 0, warning: null, unresolved: [] };
  }

  // содержание вещества в процентах по паре «партия + вещество»
  const contentOf = new Map<string, number>();
  for (const row of rows) {
    contentOf.set(`${row.materialId}:${row.substanceId}`, row.contentPercent);
  }

  // норма по веществу (одинакова для всех партий рецептуры)
  const normOf = new Map<number, { min: number | null; max: number | null }>();
  for (const row of rows) {
    if (row.minMg === null && row.maxMg === null) continue;
    normOf.set(row.substanceId, { min: row.minMg ?? null, max: row.maxMg ?? null });
  }

  /** мг вещества, которое даёт конкретная партия при данной массе */
  const mgFrom = (materialId: number, substanceId: number, massMg: number): number => {
    const percent = contentOf.get(`${materialId}:${substanceId}`) ?? 0;
    return (massMg * percent) / 100;
  };

  /** масса партии, при которой вещество попадает в цель, с учётом прочих партий */
  const massForTarget = (
    materialId: number,
    substanceId: number,
    targetMg: number,
    working: Ingredient[],
  ): number | null => {
    const percent = contentOf.get(`${materialId}:${substanceId}`) ?? 0;
    if (percent <= 0) return null;

    const fromOthers = working
      .filter((i) => i.materialId !== materialId)
      .reduce((sum, i) => sum + mgFrom(i.materialId, substanceId, i.massMg), 0);

    const need = targetMg - fromOthers;
    if (need <= 0) return null; // вклад прочих партий уже перекрывает цель
    return round((need * 100) / percent, 1);
  };

  /** все ли вещества партии при данной массе в норме */
  const isAcceptable = (materialId: number, massMg: number, working: Ingredient[]): boolean => {
    const trial = working.map((i) =>
      i.materialId === materialId ? { ...i, massMg } : i,
    );
    const doses = calculateDoses(trial, rows);
    return doses
      .filter((d) => d.contributions.some((c) => c.materialId === materialId))
      .every((d) => d.status === 'within' || d.status === 'no-norm');
  };

  let working = ingredients.map((i) => ({ ...i }));
  let changed = 0;

  for (const item of ingredients) {
    const materialRows = rows.filter((r) => r.materialId === item.materialId);

    // Кандидаты — массы, при которых каждое вещество партии попадает
    // на верхнюю и на нижнюю границу своей нормы. Середина диапазона
    // кандидатом НЕ является: при двух веществах у одной партии масса,
    // идеальная для первого, обычно выталкивает второе за верхнюю границу,
    // а годное решение лежит у края диапазона (пример: мелисса — Цитраль
    // 5–20 мг и Розмариновая кислота 20–60 мг укладываются в 1360 мг,
    // а середина диапазона ментолового типа даёт Цитраль выше нормы).
    const candidates: number[] = [];
    for (const row of materialRows) {
      const norm = normOf.get(row.substanceId);
      if (!norm) continue;
      for (const target of [norm.min, norm.max]) {
        if (target === null) continue;
        const mass = massForTarget(item.materialId, row.substanceId, target, working);
        if (mass !== null && mass > 0) candidates.push(mass);
      }
    }

    if (candidates.length === 0) continue;

    // самая большая масса, при которой партия целиком в норме
    const sorted = [...new Set(candidates)].sort((a, b) => b - a);
    const chosen = sorted.find((mass) => isAcceptable(item.materialId, mass, working));
    if (chosen === undefined) continue;

    if (chosen !== item.massMg) changed += 1;
    working = working.map((i) => (i.materialId === item.materialId ? { ...i, massMg: chosen } : i));
  }

  // что осталось вне нормы
  const finalDoses = calculateDoses(working, rows);
  const unresolved = finalDoses
    .filter((d) => d.status === 'below' || d.status === 'above')
    .map((d) => ({ substanceName: d.substanceName, status: d.status, actualMg: d.actualMg }));

  let warning: string | null = null;
  if (unresolved.length > 0) {
    const names = unresolved.map((u) => `${u.substanceName} (${u.actualMg} мг)`).join(', ');
    warning =
      `Не удалось привести все дозы в норму: ${names}. ` +
      'Одно и то же сырьё даёт несколько веществ сразу — изменение массы ' +
      'поправляет одно вещество и выводит из нормы другое. Уберите часть компонентов ' +
      'или измените их вручную.';
  }

  return { ingredients: working, changed, warning, unresolved };
}


// ---------------------------------------------------------------------------
// Совместимость
// ---------------------------------------------------------------------------

export type RuleRow = {
  type: 'synergy' | 'antagonism' | 'contraindication';
  aSubstanceId: number;
  bSubstanceId: number;
  note: string;
  source: string;
};

export type Finding = {
  type: RuleRow['type'];
  aName: string;
  bName: string;
  note: string;
  source: string;
  /**
   * Для пары, у которой в базе есть несколько правил разного типа:
   * правила, уступившие противопоказанию. Они не участвуют в оценке
   * и показываются только как пояснение.
   */
  suppressed?: { type: RuleRow['type']; note: string }[];
};

/**
 * Приоритет правил для одной и той же пары соединений.
 *
 * Если эксперт завёл для пары и противопоказание, и синергию, они не должны
 * складываться: синергия (+5) гасила бы противопоказание (−15), и опасная
 * комбинация выглядела бы почти безобидной. Поэтому на пару остаётся самое
 * строгое правило — противопоказание, затем антагонизм; более мягкое
 * показывается в пояснении, но баллов не начисляет.
 */
const RULE_PRIORITY: Record<RuleRow['type'], number> = {
  contraindication: 0,
  antagonism: 1,
  synergy: 2,
};

/** Правила, сработавшие для рецептуры, с разрешением конфликтов по паре. */
export function checkCompatibilityRules(doses: DoseResult[], ruleRows: RuleRow[]): Finding[] {
  const present = new Map(
    doses.filter((d) => d.actualMg > 0).map((d) => [d.substanceId, d]),
  );

  const findings: Finding[] = [];
  // ключ пары не зависит от порядка — «Ментол+Тимол» и «Тимол+Ментол» одно и то же
  const byPair = new Map<string, Finding>();

  for (const rule of ruleRows) {
    const a = present.get(rule.aSubstanceId);
    const b = present.get(rule.bSubstanceId);
    if (!a || !b) continue;

    const key = [rule.aSubstanceId, rule.bSubstanceId].sort((x, y) => x - y).join(':');
    const finding: Finding = {
      type: rule.type,
      aName: a.substanceName,
      bName: b.substanceName,
      note: rule.note,
      source: rule.source,
    };

    const existing = byPair.get(key);
    if (!existing) {
      byPair.set(key, finding);
      findings.push(finding);
      continue;
    }

    // на пару остаётся самое строгое правило, слабое уходит в пояснение
    if (RULE_PRIORITY[finding.type] < RULE_PRIORITY[existing.type]) {
      finding.suppressed = [
        ...(existing.suppressed ?? []),
        { type: existing.type, note: existing.note },
      ];
      byPair.set(key, finding);
      const index = findings.indexOf(existing);
      findings[index] = finding;
    } else {
      existing.suppressed = [
        ...(existing.suppressed ?? []),
        { type: finding.type, note: finding.note },
      ];
    }
  }

  return findings.sort((x, y) => RULE_PRIORITY[x.type] - RULE_PRIORITY[y.type]);
}

/**
 * Срабатывание правил совместимости.
 * Отличается от «правило есть в базе»: правило срабатывает, только если
 * ОБА соединения реально присутствуют в рецептуре (раздел 4.2.5 — «все правила
 * экспертной базы срабатывают» проверяется на наборе контрольных примеров).
 *
 * Конфликтующие правила одной пары сводятся к самому строгому — см.
 * `checkCompatibilityRules`.
 */
export function checkCompatibility(doses: DoseResult[], ruleRows: RuleRow[]): Finding[] {
  return checkCompatibilityRules(doses, ruleRows);
}

// ---------------------------------------------------------------------------
// Накопление однотипных эффектов (раздел 4.2.5 ТЗ)
// ---------------------------------------------------------------------------

/** Эффект соединения с признаком значимости (раздел 4.3.1, веса 1,0 / 0,4). */
export type EffectRow = {
  substanceId: number;
  name: string;
  rank: 'main' | 'additional';
};

/**
 * Вес эффекта в бальной оценке (раздел 4.3.1 ТЗ):
 * ключевые (основные) эффекты — 1,0, дополнительные — 0,4.
 */
export const EFFECT_WEIGHT: Record<EffectRow['rank'], number> = {
  main: 1.0,
  additional: 0.4,
};

export type EffectAccumulation = {
  /** название однотипного эффекта */
  name: string;
  /** сколько соединений рецептуры его дают */
  substanceIds: number[];
  substanceNames: string[];
  /** суммарный вес: Σ весов эффектов всех соединений */
  totalWeight: number;
  /** есть ли среди них ключевой (основной) эффект */
  hasMain: boolean;
};

/**
 * Накопление однотипных эффектов (раздел 4.2.5 ТЗ).
 *
 * Если несколько соединений рецептуры дают ОДИН И ТОТ ЖЕ эффект, действие
 * складывается — это отдельный вид предупреждения наряду с правилами
 * синергии, антагонизма и противопоказаний.
 *
 * Почему это отдельная функция, а не запись в таблице `rules`:
 * таблица правил описывает пары соединений, а накопление — свойство
 * эффекта как такового. Если бы накопление задавалось правилами, при
 * добавлении каждого нового соединения с эффектом «успокаивающее»
 * пришлось бы вручную заводить пару со всеми прежними — база правил
 * росла бы квадратично. Здесь набор пар получается автоматически из
 * справочника эффектов.
 *
 * Порог срабатывания — 2 соединения: один эффект одного соединения
 * накоплением не является.
 */
export function findEffectAccumulation(
  doses: DoseResult[],
  effectRows: EffectRow[],
): EffectAccumulation[] {
  const present = new Map(
    doses.filter((d) => d.actualMg > 0).map((d) => [d.substanceId, d.substanceName]),
  );

  const byEffect = new Map<string, { ids: number[]; names: string[]; weight: number; hasMain: boolean }>();

  for (const effect of effectRows) {
    const substanceName = present.get(effect.substanceId);
    if (substanceName === undefined) continue;

    const entry = byEffect.get(effect.name) ?? { ids: [], names: [], weight: 0, hasMain: false };
    if (!entry.ids.includes(effect.substanceId)) {
      entry.ids.push(effect.substanceId);
      entry.names.push(substanceName);
      entry.weight += EFFECT_WEIGHT[effect.rank] ?? EFFECT_WEIGHT.additional;
      if (effect.rank === 'main') entry.hasMain = true;
    }
    byEffect.set(effect.name, entry);
  }

  const result: EffectAccumulation[] = [];
  for (const [name, entry] of byEffect) {
    if (entry.ids.length < 2) continue;
    result.push({
      name,
      substanceIds: entry.ids,
      substanceNames: entry.names,
      totalWeight: round(entry.weight, 2),
      hasMain: entry.hasMain,
    });
  }

  // сначала самые «тяжёлые» накопления — они сильнее влияют на риск
  return result.sort((a, b) => b.totalWeight - a.totalWeight || b.substanceIds.length - a.substanceIds.length);
}


export type ScoreResult = {
  score: number;
  breakdown: { label: string; delta: number; count: number }[];
};

/**
 * Штрафы за нарушения доз и конфликты (раздел 4.3.1 ТЗ).
 *
 * Это НЕ веса эффектов: штрафы снимают баллы за конкретные нарушения.
 * Веса эффектов (1,0 ключевой / 0,4 дополнительный) заданы в `EFFECT_WEIGHT`
 * и применяются к эффектам при оценке накопления — раздел 4.3.1 требует
 * «ключевые эффекты — вес 1,0, дополнительные — 0,4; штрафы за нарушение
 * норм и конфликты».
 */
const WEIGHTS = {
  within: 5,
  below: -5,
  above: -10,
  contraindication: -15,
  antagonism: -5,
  synergy: 5,
} as const;

/**
 * Максимальный штраф за накопление эффектов.
 *
 * Ограничение общее на все накопления, а не на каждое: иначе рецептура
 * из пяти растений с десятком общих эффектов обнулила бы оценку, хотя
 * нарушения доз и противопоказаний в ней может не быть. Накопление —
 * предупреждение о риске, а не приговор, поэтому оно не может снять
 * больше, чем штраф за одно противопоказание, умноженный на 2.
 */
const ACCUMULATION_CAP = -30;

/**
 * Счёт 0–100 (раздел 4.2.7 ТЗ): базово 50, плюс/минус за статусы доз,
 * найденные правила и накопление однотипных эффектов.
 *
 * Накопление учитывается взвешенно: чем больше соединений дают один и тот же
 * эффект и чем значимее этот эффект (ключевой весит 1,0, дополнительный 0,4),
 * тем сильнее штраф. Вклад одного накопления — (суммарный вес − 1) × 3,
 * общий штраф ограничен `ACCUMULATION_CAP`.
 */
export function calculateScore(
  doses: DoseResult[],
  findings: Finding[],
  accumulations: EffectAccumulation[] = [],
): ScoreResult {
  const within = doses.filter((d) => d.status === 'within').length;
  const below = doses.filter((d) => d.status === 'below').length;
  const above = doses.filter((d) => d.status === 'above').length;
  const contra = findings.filter((f) => f.type === 'contraindication').length;
  const antag = findings.filter((f) => f.type === 'antagonism').length;
  const syn = findings.filter((f) => f.type === 'synergy').length;

  // каждое накопление даёт (суммарный вес − 1): 1 — уровень одного соединения
  const rawAccumulation = -Math.round(
    accumulations.reduce((acc, a) => acc + (a.totalWeight - 1), 0) * 3,
  );
  const accumulationTotal = Math.max(ACCUMULATION_CAP, rawAccumulation);

  const breakdown = [
    { label: 'В норме', delta: WEIGHTS.within, count: within },
    { label: 'Ниже нормы', delta: WEIGHTS.below, count: below },
    { label: 'Выше нормы', delta: WEIGHTS.above, count: above },
    { label: 'Противопоказания', delta: WEIGHTS.contraindication, count: contra },
    { label: 'Антагонизмы', delta: WEIGHTS.antagonism, count: antag },
    { label: 'Синергии', delta: WEIGHTS.synergy, count: syn },
  ];

  const base = 50 + breakdown.reduce((acc, b) => acc + b.delta * b.count, 0);

  // штраф за накопление — уже итоговая величина по всем накоплениям,
  // поэтому в расшифровке он входит один раз, а не умножается на количество
  const raw = base + accumulationTotal;
  return {
    score: Math.max(0, Math.min(100, Math.round(raw))),
    breakdown: [
      ...breakdown,
      {
        label: 'Накопление эффектов',
        delta: accumulationTotal,
        count: accumulations.length,
      },
    ],
  };
}

function round(value: number, digits: number): number {
  const k = 10 ** digits;
  return Math.round(value * k) / k;
}
