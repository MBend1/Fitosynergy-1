/** Типы данных конструктора — общие для страницы и её блоков. */

/**
 * Партия сырья — единица рецептуры.
 * Состав указан для конкретной партии, поэтому содержание веществ у разных
 * видов сырья одного растения различается.
 */
export type Material = {
  id: number;
  name: string;
  supplier: string | null;
  plantName: string;
  typeName: string;
  measureUnit: 'percent' | 'mg-per-ml';
  substances: {
    substanceId: number;
    substanceName: string;
    contentPercent: number;
    /** Норма по паре «растение + вещество» либо рамка нормативного документа */
    minMg: number | null;
    maxMg: number | null;
    /** plant — норма растения, regulation — норма документа, none — нормы нет */
    normSource?: 'plant' | 'regulation' | 'none';
  }[];
};

export type Rule = {
  type: 'synergy' | 'antagonism' | 'contraindication';
  aSubstanceId: number;
  bSubstanceId: number;
  note: string;
  source: string;
};

/** Фармакологический эффект соединения — для обнаружения накопления (4.2.5). */
export type Effect = {
  substanceId: number;
  name: string;
  rank: 'main' | 'additional';
};
