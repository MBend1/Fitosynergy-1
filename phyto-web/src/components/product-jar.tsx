/**
 * Презентационная «баночка» продукта.
 *
 * Карточка растения показывает фотографию растения, а у готового продукта
 * фотографии нет — есть упаковка. Поэтому шапка карточки оформлена рисунком
 * банки БАД: тёмно-коричневый ПЕТ-пластик с глянцевыми бликами, поверх
 * которого наносится название, форма выпуска и число компонентов.
 *
 * Почему SVG, а не картинка:
 *   - название и параметры подставляются из базы, поэтому текст должен быть
 *     «живым», а не впечатанным в растр;
 *   - вектор не размывается при печати карточки и в PDF;
 *   - не нужны файлы-ассеты и загрузка изображений.
 *
 * viewBox подобран так, чтобы вертикальный центр рисунка совпадал с центром
 * корпуса (y = 198): тогда выравнивание соседней колонки по центру
 * ставит текст ровно на середину банки, а не на середину пустого поля.
 */

type ProductJarProps = {
  name: string;
  /** «БАД», «Лекарственное средство» и т. п. */
  kindLabel: string;
  form?: string | null;
  components: number;
  className?: string;
};

/**
 * Раскладка названия на банке.
 *
 * Названия бывают очень разной длины: «Успокаивающий сбор «Вечерний»» и
 * «Противовоспалительный сбор «Календула-Мелисса»». Одним кеглем их не
 * нарисовать — длинное слово вылезает за корпус, поэтому кегль подбирается
 * под самое длинное слово, а перенос строк — под полученный кегль.
 */
function layoutName(
  text: string,
  baseFont = 12,
  maxChars = 15,
  maxLines = 3,
): { lines: string[]; fontSize: number; lineHeight: number } {
  const words = text.split(/\s+/).filter(Boolean);
  const longest = words.reduce((m, w) => Math.max(m, w.length), 1);
  const fontSize =
    longest <= maxChars ? baseFont : Math.max(6.5, (baseFont * maxChars) / longest);
  const perLine = Math.max(maxChars, longest);

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= perLine) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    if (lines.length === maxLines - 1) break;
  }
  if (current && lines.length < maxLines) lines.push(current);

  // не влезло в отведённые строки — многоточие в последней
  if (lines.length > 0 && lines.join(' ').length < words.join(' ').length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.slice(0, Math.max(0, perLine - 1)).trimEnd()}…`;
  }

  return { lines: lines.slice(0, maxLines), fontSize, lineHeight: fontSize * 1.2 };
}

const CREAM = '#F4E8D2';
const CREAM_SOFT = 'rgba(244,232,210,0.72)';
const GOLD = '#C9A96B';

export function ProductJar({
  name,
  kindLabel,
  form,
  components,
  className,
}: ProductJarProps) {
  const { lines, fontSize, lineHeight } = layoutName(name);

  /**
   * Надписи на банке размещены фиксированно: плашка вида продукта сверху,
   * название под ней, ниже форма выпуска, число компонентов и бренд.
   * Блок не центрируется по корпусу — так подпись читается как этикетка,
   * наклеенная в верхней части флакона.
   */
  const blockTop = 150 - ((lines.length - 1) * lineHeight) / 2;
  const t = {
    pill: 104,
    name: blockTop,
    divider: 196,
    form: 210,
    components: 223,
    leaves: 240,
    brand: 258,
  };

  return (
    <svg
      viewBox="34 6 172 384"
      className={className}
      role="img"
      aria-label={`Упаковка продукта «${name}»`}
    >
      <defs>
        {/* корпус: тёмно-коричневый ПЕТ с боковым бликом */}
        <linearGradient id="petBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E130C" />
          <stop offset="10%" stopColor="#3E2718" />
          <stop offset="26%" stopColor="#6B4728" />
          <stop offset="38%" stopColor="#4A2F1D" />
          <stop offset="58%" stopColor="#33200F" />
          <stop offset="80%" stopColor="#4B3019" />
          <stop offset="93%" stopColor="#5E3F22" />
          <stop offset="100%" stopColor="#200F08" />
        </linearGradient>
        {/* крышка */}
        <linearGradient id="petCap" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#15100B" />
          <stop offset="30%" stopColor="#3B3026" />
          <stop offset="55%" stopColor="#241B13" />
          <stop offset="80%" stopColor="#3A2E23" />
          <stop offset="100%" stopColor="#120D09" />
        </linearGradient>
        {/* мягкая тень под надписями: глянец иначе «съедает» текст */}
        <filter id="petTextShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1" stdDeviation="1.1" floodColor="#000000" floodOpacity="0.55" />
        </filter>
        {/* затемнение книзу — объём */}
        <linearGradient id="petShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="18%" stopColor="rgba(255,255,255,0)" />
          <stop offset="82%" stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.42)" />
        </linearGradient>
      </defs>

      {/* тень под банкой */}
      <ellipse cx="120" cy="337" rx="80" ry="12" fill="rgba(0,0,0,0.42)" />
      <ellipse cx="120" cy="335" rx="62" ry="8" fill="rgba(0,0,0,0.35)" />

      {/* крышка с рёбрами */}
      <rect x="60" y="12" width="120" height="46" rx="7" fill="url(#petCap)" />
      {Array.from({ length: 11 }).map((_, i) => (
        <rect
          key={i}
          x={66 + i * 10}
          y="16"
          width="3"
          height="38"
          rx="1.5"
          fill="rgba(255,255,255,0.06)"
        />
      ))}
      <rect x="60" y="12" width="120" height="7" rx="3.5" fill="rgba(255,255,255,0.12)" />
      <rect x="60" y="52" width="120" height="7" rx="3" fill="rgba(0,0,0,0.45)" />

      {/* горловина */}
      <rect x="74" y="58" width="92" height="13" fill="#2A1B10" />
      <rect x="74" y="58" width="92" height="3" fill="rgba(0,0,0,0.5)" />

      {/* корпус */}
      <rect
        x="52"
        y="70"
        width="136"
        height="256"
        rx="15"
        fill="url(#petBody)"
        stroke="#1A0F08"
        strokeWidth="1"
      />
      <rect x="52" y="70" width="136" height="256" rx="15" fill="url(#petShade)" />

      {/* глянцевые блики */}
      <rect x="64" y="84" width="9" height="224" rx="4.5" fill="rgba(255,255,255,0.26)" />
      <rect x="77" y="92" width="4" height="206" rx="2" fill="rgba(255,255,255,0.12)" />
      <rect x="170" y="86" width="7" height="220" rx="3.5" fill="rgba(255,255,255,0.14)" />
      <rect x="182" y="96" width="3" height="200" rx="1.5" fill="rgba(255,255,255,0.07)" />
      {/* верхний блик-скругление */}
      <ellipse cx="120" cy="74" rx="64" ry="7" fill="rgba(255,255,255,0.10)" />

      {/* рёбра у дна */}
      {Array.from({ length: 4 }).map((_, i) => (
        <rect
          key={i}
          x="58"
          y={300 + i * 6}
          width="124"
          height="1.6"
          rx="0.8"
          fill="rgba(0,0,0,0.28)"
        />
      ))}

      {/* плашка вида продукта */}
      <rect
        x="98"
        y={t.pill}
        width="44"
        height="16"
        rx="8"
        fill="rgba(244,232,210,0.14)"
        stroke="rgba(244,232,210,0.38)"
        strokeWidth="0.8"
      />
      <text
        x="120"
        y={t.pill + 11.4}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="600"
        fill={CREAM}
        letterSpacing="0.4"
        filter="url(#petTextShadow)"
      >
        {kindLabel.slice(0, 4)}
      </text>

      {/* название продукта — наносится поверх корпуса */}
      {lines.map((line, i) => (
        <text
          key={line + i}
          x="120"
          y={t.name + i * lineHeight}
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight="600"
          fill={CREAM}
          filter="url(#petTextShadow)"
        >
          {line}
        </text>
      ))}

      {/* тонкая золотая линия */}
      <line
        x1="72"
        y1={t.divider}
        x2="168"
        y2={t.divider}
        stroke={GOLD}
        strokeWidth="0.9"
        opacity="0.75"
      />

      {/* форма выпуска */}
      {form ? (
        <text x="120" y={t.form} textAnchor="middle" fontSize="8.5" fill={CREAM_SOFT} filter="url(#petTextShadow)">
          {form.length > 20 ? `${form.slice(0, 19)}…` : form}
        </text>
      ) : null}

      {/* число компонентов */}
      <text x="120" y={t.components} textAnchor="middle" fontSize="8.5" fill={CREAM_SOFT} filter="url(#petTextShadow)">
        {components > 0 ? `компонентов: ${components}` : 'состав не задан'}
      </text>

      {/* декоративные листья */}
      <path d={`M94 ${t.leaves}c-7-3-10-9-9-15 6 1 10 6 11 12z`} fill="#8FB694" opacity="0.5" />
      <path d={`M146 ${t.leaves}c7-3 10-9 9-15-6 1-10 6-11 12z`} fill="#8FB694" opacity="0.5" />

      {/* бренд */}
      <text
        x="120"
        y={t.brand}
        textAnchor="middle"
        fontSize="7.5"
        fill={GOLD}
        letterSpacing="1.6"
        opacity="0.95"
        filter="url(#petTextShadow)"
      >
        ФИТОСИНЕРГИЯ
      </text>

      {/* нижняя кромка-блик */}
      <rect x="52" y="318" width="136" height="8" rx="4" fill="rgba(255,255,255,0.08)" />
    </svg>
  );
}
