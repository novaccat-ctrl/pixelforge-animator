export function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function shadeColor(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  if (factor < 0) {
    const k = 1 + factor;
    return rgbToHex(r * k, g * k, b * k);
  }
  return rgbToHex(r + (255 - r) * factor, g + (255 - g) * factor, b + (255 - b) * factor);
}

const COLOR_DICT: Array<[RegExp, string]> = [
  [/красн|алый|бордов|рубин|red|crimson|ruby/i, '#dc2626'],
  [/син(ий|яя|ее|ем|его)|голуб|лазур|небес|blue|azure|cobalt/i, '#2563eb'],
  [/бирюз|циан|неон|cyan|teal|aqua/i, '#06b6d4'],
  [/зелен|зелён|изумруд|лайм|салат|green|emerald|lime/i, '#16a34a'],
  [/желт|жёлт|лимон|yellow/i, '#eab308'],
  [/золот|янтар|gold|amber/i, '#f59e0b'],
  [/оранж|рыж|медн|orange|ginger/i, '#ea580c'],
  [/фиолет|пурпур|лилов|сирен|магент|purple|violet|magenta/i, '#9333ea'],
  [/розов|pink|rose/i, '#ec4899'],
  [/бел(ый|ая|ое|ом)|снеж|серебр|сталь|бело|white|silver|steel/i, '#e2e8f0'],
  [/черн|чёрн|тьм|мрач|ноч|уголь|black|dark|obsidian/i, '#1e293b'],
  [/сер(ый|ая|ое|ом)|пепел|желез|gray|grey|iron/i, '#64748b'],
  [/коричнев|бурый|шоколад|кожан|дерев|brown|leather|wood/i, '#854d0e'],
  [/бежев|кремов|светл|peach|beige/i, '#f5cba7'],
];

export function matchColorInText(text: string): string | null {
  for (const [regex, hex] of COLOR_DICT) {
    if (regex.test(text)) {
      if (/темн|тёмн|dark/i.test(text)) return shadeColor(hex, -0.25);
      if (/светл|ярк|неон|light|bright|neon/i.test(text)) return shadeColor(hex, 0.2);
      return hex;
    }
  }
  return null;
}

export const RETRO_PALETTE = [
  '#161421',
  '#334155',
  '#64748b',
  '#e2e8f0',
  '#dc2626',
  '#ea580c',
  '#f59e0b',
  '#eab308',
  '#16a34a',
  '#06b6d4',
  '#2563eb',
  '#9333ea',
  '#ec4899',
  '#854d0e',
  '#f5cba7',
  '#38bdf8',
];
