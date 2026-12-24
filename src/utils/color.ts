export function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function hexToRgb(hex: string): [number, number, number] {
  if (!hex || typeof hex !== 'string') return [100, 116, 139];
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [100, 116, 139];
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

const COLOR_DICT: Array<[string, string]> = [
  ['красн|алый|бордов|рубин|red|crimson|ruby', '#dc2626'],
  ['син(?:ий|яя|ее|ем|его|ей)|голуб|лазур|небес|blue|azure|cobalt', '#2563eb'],
  ['бирюз|циан|неон|cyan|teal|aqua', '#06b6d4'],
  ['зелен|зелён|изумруд|лайм|салат|green|emerald|lime', '#16a34a'],
  ['желт|жёлт|лимон|yellow', '#eab308'],
  ['золот|янтар|gold|amber', '#f59e0b'],
  ['оранж|рыж|медн|orange|ginger', '#ea580c'],
  ['фиолет|пурпур|лилов|сирен|магент|purple|violet|magenta', '#9333ea'],
  ['розов|pink|rose', '#ec4899'],
  ['бел(?:ый|ая|ое|ом|ой)|снеж|серебр|сталь|white|silver|steel', '#e2e8f0'],
  ['черн|чёрн|тьм|мрач|ноч|уголь|black|dark|obsidian', '#1e293b'],
  ['сер(?:ый|ая|ое|ом|ой)|пепел|желез|gray|grey|iron', '#64748b'],
  ['коричнев|бурый|шоколад|кожан|дерев|brown|leather|wood', '#854d0e'],
  ['бежев|кремов|peach|beige', '#f5cba7'],
];

export function matchColorInText(text: string, targetOffset?: number): string | null {
  let bestHex: string | null = null;
  let bestScore = Infinity;

  for (const [pattern, hex] of COLOR_DICT) {
    const regex = new RegExp(pattern, 'gi');
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const idx = m.index;
      let score = idx;
      if (targetOffset !== undefined) {
        const diff = targetOffset - idx;
        // Prefer color words immediately preceding the noun
        score = diff >= 0 ? diff : Math.abs(diff) * 2.2;
      }
      if (score < bestScore) {
        bestScore = score;
        let finalHex = hex;
        const prefix = text.slice(Math.max(0, idx - 8), idx);
        if (/темн|тёмн|dark/i.test(prefix)) finalHex = shadeColor(hex, -0.25);
        else if (/светл|ярк|неон|light|bright/i.test(prefix)) finalHex = shadeColor(hex, 0.2);
        bestHex = finalHex;
      }
    }
  }
  return bestHex;
}

export function quantizePixelGrid(grid: (string | null)[], maxColors: number): (string | null)[] {
  if (maxColors <= 0) return grid;

  const counts = new Map<string, number>();
  for (const c of grid) {
    if (!c) continue;
    const [r, g, b] = hexToRgb(c);
    // Bucket into 5-bit per channel for crisp palette clustering
    const bucket = rgbToHex((r >> 3) << 3, (g >> 3) << 3, (b >> 3) << 3);
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }

  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hexToRgb(hex));

  const palette: [number, number, number][] = [];
  for (const rgb of sorted) {
    if (palette.length >= maxColors) break;
    const tooClose = palette.some(
      (p) =>
        Math.abs(p[0] - rgb[0]) + Math.abs(p[1] - rgb[1]) + Math.abs(p[2] - rgb[2]) < 28
    );
    if (!tooClose) palette.push(rgb);
  }
  if (palette.length === 0) return grid;

  return grid.map((c) => {
    if (!c) return null;
    const [r, g, b] = hexToRgb(c);
    let best = palette[0];
    let bestDist = Infinity;
    for (const p of palette) {
      const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return rgbToHex(best[0], best[1], best[2]);
  });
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
