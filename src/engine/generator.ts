import {
  CharacterConfig,
  CharacterParts,
  GridSize,
  PART_ORDER,
  PixelGrid,
} from '../types/pixel';
import { hexToRgb, matchColorInText, quantizePixelGrid, rgbToHex, shadeColor } from '../utils/color';

export function createEmptyGrid(size = 64): PixelGrid {
  return new Array<string | null>(size * size).fill(null);
}

export function createEmptyParts(size = 64): CharacterParts {
  return {
    cape: createEmptyGrid(size),
    backArm: createEmptyGrid(size),
    leftLeg: createEmptyGrid(size),
    rightLeg: createEmptyGrid(size),
    torso: createEmptyGrid(size),
    head: createEmptyGrid(size),
    frontArm: createEmptyGrid(size),
    weapon: createEmptyGrid(size),
  };
}

export function cloneParts(parts: CharacterParts): CharacterParts {
  const size = Math.round(Math.sqrt(parts.head.length)) || 64;
  const next = createEmptyParts(size);
  for (const key of PART_ORDER) {
    next[key] = [...parts[key]];
  }
  return next;
}

function setPx(grid: PixelGrid, size: number, x: number, y: number, color: string | null): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= size || iy < 0 || iy >= size) return;
  grid[iy * size + ix] = color;
}

function fillRect(
  grid: PixelGrid,
  size: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      setPx(grid, size, px, py, color);
    }
  }
}

function drawSpan(
  grid: PixelGrid,
  size: number,
  y: number,
  x1: number,
  x2: number,
  base: string,
  hi: string,
  sh: string,
  edge: string
): void {
  if (x2 < x1) return;
  const width = x2 - x1 + 1;
  for (let x = x1; x <= x2; x++) {
    if (x === x1 || x === x2) {
      setPx(grid, size, x, y, edge);
    } else if (x <= x1 + Math.max(1, Math.floor(width * 0.25))) {
      setPx(grid, size, x, y, hi);
    } else if (x >= x2 - Math.max(1, Math.floor(width * 0.28))) {
      setPx(grid, size, x, y, sh);
    } else {
      setPx(grid, size, x, y, base);
    }
  }
}

function drawLine(
  grid: PixelGrid,
  size: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    for (let dy = 0; dy < thickness; dy++) {
      for (let dx = 0; dx < thickness; dx++) {
        setPx(grid, size, cx + dx, cy + dy, color);
      }
    }
  }
}

function hashPrompt(text: string, seedOffset: number): number {
  let h = 2166136261 ^ seedOffset;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function extractContextColor(text: string, contextRegex: RegExp): string | null {
  const match = text.match(contextRegex);
  if (!match) return null;
  const idx = match.index ?? 0;
  const start = Math.max(0, idx - 22);
  const end = Math.min(text.length, idx + 18);
  const slice = text.slice(start, end);
  return matchColorInText(slice, idx - start);
}

export function parseDescriptionToConfig(prompt: string, seedOffset = 0): CharacterConfig {
  const p = prompt.toLowerCase().trim();
  const h = hashPrompt(p || 'hero', seedOffset);

  const pick = <T,>(arr: T[], shift = 0): T => arr[(h >>> shift) % arr.length];

  let species: CharacterConfig['species'] = 'human';
  if (/демон|дьявол|черт|тифлинг|demon|devil|tiefling/i.test(p)) species = 'demon';
  else if (/гоблин|орк|тролль|goblin|orc/i.test(p)) species = 'goblin';
  else if (/скелет|нежит|лич|череп|skeleton|lich|undead/i.test(p)) species = 'skeleton';
  else if (/робот|киборг|андроид|мех|robot|cyborg|mech/i.test(p)) species = 'robot';
  else if (/кот|кошк|лис|звер|cat|fox|neko/i.test(p)) species = 'cat';

  let archetype: CharacterConfig['archetype'] = 'casual';
  if (/рыцар|паладин|брон|доспех|лат|knight|paladin|armor/i.test(p)) archetype = 'knight';
  else if (/маг|волшеб|колдун|ведьм|чарод|mage|wizard|witch/i.test(p)) archetype = 'mage';
  else if (/ниндз|разбой|вор|убийц|ассасин|следопыт|кибер|rogue|ninja|assassin|ranger/i.test(p))
    archetype = 'rogue';
  else if (/воин|варвар|солдат|викинг|берсерк|warrior|viking|soldier/i.test(p) || species === 'demon')
    archetype = 'warrior';

  let headgear: CharacterConfig['headgear'] = pick(
    ['hair_short', 'hair_long', 'hood', 'none'],
    2
  );
  if (/шлем|забрал|helmet/i.test(p)) headgear = 'helmet';
  else if (/шляп|колпак|hat/i.test(p)) headgear = 'wizard_hat';
  else if (/капюш|худи|манти|hood|hoodie/i.test(p)) headgear = 'hood';
  else if (/корон|цар|корол|принц|crown|king/i.test(p)) headgear = 'crown';
  else if (/рог|демон|дьявол|черт|horns|demon/i.test(p)) headgear = 'horns';
  else if (/визор|очк|visor|glasses/i.test(p)) headgear = 'visor';
  else if (/ирокез|панк|mohawk|punk/i.test(p)) headgear = 'mohawk';
  else if (/длинн.*волос|коса|long hair/i.test(p)) headgear = 'hair_long';
  else if (/лыс|без волос|bald/i.test(p)) headgear = 'none';
  else if (archetype === 'knight') headgear = 'helmet';
  else if (archetype === 'mage') headgear = 'wizard_hat';
  else if (archetype === 'rogue') headgear = 'hood';
  else if (species === 'robot') headgear = 'visor';

  let weapon: CharacterConfig['weapon'] = 'none';
  if (/кнут|плеть|хлыст|whip/i.test(p)) weapon = 'whip';
  else if (/меч|катан|клинок|сабл|sword|katana|blade/i.test(p)) weapon = 'sword';
  else if (/посох|жезл|палоч|staff|wand/i.test(p)) weapon = 'staff';
  else if (/топор|молот|секир|axe|hammer/i.test(p)) weapon = 'axe';
  else if (/кинжал|нож|dagger/i.test(p)) weapon = 'dagger';
  else if (/лук|арбалет|bow/i.test(p)) weapon = 'bow';
  else if (/бластер|пушк|пистолет|лазер|gun|blaster/i.test(p)) weapon = 'blaster';
  else if (archetype === 'knight' || archetype === 'warrior') weapon = species === 'demon' ? 'whip' : 'sword';
  else if (archetype === 'mage') weapon = 'staff';
  else if (archetype === 'rogue') weapon = 'dagger';

  const hasCape = /плащ|манти|накид|cape|cloak/i.test(p) || archetype === 'mage';
  const hasTail = /хвост|демон|дьявол|кот|кошк|лис|tail|demon|cat/i.test(p);
  const hasWings = /крыл|ангел|демон|wings|angel/i.test(p) && /крыл|ангел|wings|angel/i.test(p);
  const hasShield = /щит|shield/i.test(p);

  const defaultSkins: Record<CharacterConfig['species'], string> = {
    human: pick(['#f5cba7', '#eab68c', '#d49a6a', '#8d5524'], 4),
    demon: '#dc2626',
    goblin: '#4ade80',
    skeleton: '#e2e8f0',
    robot: '#94a3b8',
    cat: pick(['#334155', '#f97316', '#e2e8f0', '#78350f'], 5),
  };

  const skinColor =
    extractContextColor(p, /кож|лиц|демон|кот|кошк|гоблин|орк|робот|skin|fur|goblin|demon/i) ||
    defaultSkins[species];

  const primaryChoices = ['#2563eb', '#1e293b', '#9333ea', '#16a34a', '#475569', '#991b1b'];
  const primaryColor =
    extractContextColor(p, /брон|доспех|курт|худи|одежд|плать|рубаш|манти|armor|robe|hoodie|suit|jacket/i) ||
    matchColorInText(p) ||
    pick(primaryChoices, 6);

  const capeColor =
    extractContextColor(p, /плащ|манти|крыл|шарф|cape|cloak|wings/i) ||
    shadeColor(primaryColor, -0.2);

  const weaponColor =
    extractContextColor(p, /меч|катан|посох|топор|кинжал|лазер|sword|staff|blade/i) ||
    (weapon === 'staff' ? '#a855f7' : '#cbd5e1');

  const hairColor =
    extractContextColor(p, /волос|шлем|шляп|корон|бород|hair|helmet|hat|crown/i) ||
    (headgear === 'crown' ? '#f59e0b' : pick(['#1e293b', '#78350f', '#eab308', '#dc2626', '#cbd5e1'], 8));

  const eyeColor =
    extractContextColor(p, /глаз|визор|очк|eyes|visor/i) ||
    (species === 'robot' || headgear === 'visor'
      ? '#22d3ee'
      : species === 'skeleton' || species === 'demon'
        ? '#facc15'
        : '#0f172a');

  const secondaryColor =
    headgear === 'crown' || archetype === 'knight'
      ? '#f59e0b'
      : '#92400e';

  return {
    species,
    archetype,
    headgear,
    weapon,
    hasCape,
    hasTail,
    hasWings,
    hasShield,
    colors: {
      skin: skinColor,
      primary: primaryColor,
      secondary: secondaryColor,
      hair: hairColor,
      cape: capeColor,
      weapon: weaponColor,
      eyes: eyeColor,
      outline: '#12101a',
    },
  };
}

/** High-detail 64x64 tall RPG character builder (inspired by realistic pixel sprites) */
export function buildRpg64Character(cfg: CharacterConfig): CharacterParts {
  const S = 64;
  const parts = createEmptyParts(S);
  const { skin, primary, secondary, hair, cape, weapon, eyes, outline } = cfg.colors;

  const skinHi = shadeColor(skin, 0.2);
  const skinSh = shadeColor(skin, -0.22);
  const skinEdge = shadeColor(skin, -0.48);

  const priHi = shadeColor(primary, 0.22);
  const priSh = shadeColor(primary, -0.25);
  const priEdge = shadeColor(primary, -0.5);

  const leather = '#78350f';
  const leatherHi = '#b45309';
  const leatherSh = '#451a03';
  const leatherEdge = '#271002';

  const hairHi = shadeColor(hair, 0.2);
  const hairSh = shadeColor(hair, -0.25);
  const hairEdge = shadeColor(hair, -0.5);

  const capeHi = shadeColor(cape, 0.16);
  const capeSh = shadeColor(cape, -0.25);
  const capeEdge = shadeColor(cape, -0.5);

  // --- 1. CAPE / WINGS / TAIL ---
  if (cfg.hasWings) {
    for (let y = 11; y <= 34; y++) {
      const spanW = y < 20 ? 11 : Math.max(4, 15 - Math.floor((y - 20) * 0.7));
      drawSpan(parts.cape, S, y, 25 - spanW, 25, cape, capeHi, capeSh, capeEdge);
      drawSpan(parts.cape, S, y, 38, 38 + spanW, cape, capeHi, capeSh, capeEdge);
    }
  } else if (cfg.hasCape) {
    for (let y = 17; y <= 50; y++) {
      const flare = Math.floor((y - 17) * 0.16);
      drawSpan(parts.cape, S, y, 22 - flare, 38 + Math.floor(flare * 0.4), cape, capeHi, capeSh, capeEdge);
    }
  }

  if (cfg.hasTail) {
    const tailC = cfg.species === 'demon' ? skinEdge : hairSh;
    const tailHi = cfg.species === 'demon' ? skinSh : hair;
    // S-curve tail looping behind left side and pointing down-right
    drawLine(parts.cape, S, 27, 34, 18, 30, tailC, 2);
    drawLine(parts.cape, S, 18, 30, 14, 38, tailHi, 2);
    drawLine(parts.cape, S, 14, 38, 22, 46, tailC, 2);
    // Spade tip
    fillRect(parts.cape, 21, 45, 4, 3, tailC);
    setPx(parts.cape, 25, 47, tailHi);
  }

  // --- 2. LEGS (athletic stance: left x=24..30, right x=33..39, y=35..59) ---
  const pants = cfg.archetype === 'knight' ? priSh : '#1e293b';
  const pantsHi = shadeColor(pants, 0.2);
  const pantsSh = shadeColor(pants, -0.25);
  const pantsEdge = shadeColor(pants, -0.5);

  const bareLegs = cfg.species === 'demon' && cfg.archetype === 'warrior';
  const legBase = bareLegs ? skin : pants;
  const legHi = bareLegs ? skinHi : pantsHi;
  const legSh = bareLegs ? skinSh : pantsSh;
  const legEdge = bareLegs ? skinEdge : pantsEdge;

  for (let y = 35; y <= 51; y++) {
    const knee = y >= 43 && y <= 46;
    const lx1 = y < 44 ? 25 : 24;
    const lx2 = y < 44 ? 30 : 29;
    drawSpan(parts.leftLeg, S, y, lx1, lx2, knee ? legSh : legBase, legHi, legSh, legEdge);

    const rx1 = y < 44 ? 33 : 34;
    const rx2 = y < 44 ? 38 : 39;
    drawSpan(parts.rightLeg, S, y, rx1, rx2, knee ? legSh : legBase, legHi, legSh, legEdge);
  }

  // Boots (y=50..59)
  for (let y = 50; y <= 59; y++) {
    const cuff = y <= 52;
    const sole = y >= 57;
    const lx1 = sole ? 22 : cuff ? 23 : 24;
    const lx2 = cuff ? 30 : 29;
    drawSpan(parts.leftLeg, S, y, lx1, lx2, leather, leatherHi, leatherSh, leatherEdge);

    const rx1 = cuff ? 33 : 34;
    const rx2 = sole ? 41 : cuff ? 40 : 39;
    drawSpan(parts.rightLeg, S, y, rx1, rx2, leather, leatherHi, leatherSh, leatherEdge);
  }

  // --- 3. TORSO (y=16..36, anatomical shoulders -> chest -> tapered waist -> belt) ---
  const bareChest = cfg.species === 'demon' && cfg.archetype === 'warrior';
  const tBase = bareChest ? skin : primary;
  const tHi = bareChest ? skinHi : priHi;
  const tSh = bareChest ? skinSh : priSh;
  const tEdge = bareChest ? skinEdge : priEdge;

  // Neck
  drawSpan(parts.torso, S, 15, 29, 34, skin, skinHi, skinSh, skinEdge);
  drawSpan(parts.torso, S, 16, 28, 35, skinSh, skin, skinSh, skinEdge);

  for (let y = 17; y <= 36; y++) {
    let halfW = 6;
    if (y <= 19) halfW = 8;
    else if (y <= 23) halfW = 7;
    else if (y <= 26) halfW = 6;
    else if (y <= 31) halfW = 5;
    else halfW = 6;

    const x1 = 31 - halfW;
    const x2 = 32 + halfW;
    drawSpan(parts.torso, S, y, x1, x2, tBase, tHi, tSh, tEdge);
  }

  if (bareChest) {
    // Muscular pectoral & ab shading
    fillRect(parts.torso, 26, 20, 4, 2, skinHi);
    fillRect(parts.torso, 33, 20, 4, 2, skin);
    fillRect(parts.torso, 26, 22, 5, 1, skinSh);
    fillRect(parts.torso, 32, 22, 5, 1, skinEdge);
    setPx(parts.torso, 31, 24, skinSh);
    setPx(parts.torso, 31, 26, skinSh);
    setPx(parts.torso, 31, 28, skinSh);
  }

  // Belt (y=30..32) + metal buckle + side pouch
  for (let y = 30; y <= 32; y++) {
    drawSpan(parts.torso, S, y, 26, 37, leather, leatherHi, leatherSh, leatherEdge);
  }
  fillRect(parts.torso, 30, 30, 4, 3, '#94a3b8');
  fillRect(parts.torso, 31, 31, 2, 1, '#475569');

  // Archetype details
  if (cfg.archetype === 'rogue') {
    // Crossed chest straps + side pouch (like Screenshot #1)
    drawLine(parts.torso, S, 25, 18, 36, 30, leatherHi, 2);
    drawLine(parts.torso, S, 37, 18, 26, 30, leather, 2);
    // Belt pouch on left hip
    for (let y = 32; y <= 37; y++) {
      drawSpan(parts.torso, S, y, 23, 27, leather, leatherHi, leatherSh, leatherEdge);
    }
    setPx(parts.torso, 25, 34, '#94a3b8');
  } else if (cfg.archetype === 'knight') {
    // Pauldrons + breastplate highlight
    for (let y = 17; y <= 21; y++) {
      drawSpan(parts.torso, S, y, 22, 26, priHi, '#ffffff', primary, priEdge);
      drawSpan(parts.torso, S, y, 37, 41, priHi, priHi, priSh, priEdge);
    }
    fillRect(parts.torso, 30, 20, 3, 7, secondary);
  } else if (cfg.archetype === 'mage') {
    // Long robe skirt + gold trim
    for (let y = 33; y <= 49; y++) {
      const flare = Math.floor((y - 33) * 0.2);
      drawSpan(parts.torso, S, y, 25 - flare, 38 + flare, primary, priHi, priSh, priEdge);
      setPx(parts.torso, 31, y, '#f59e0b');
      setPx(parts.torso, 32, y, '#d97706');
    }
  } else if (cfg.archetype === 'warrior') {
    // Loincloth / skirt over belt
    for (let y = 33; y <= 39; y++) {
      drawSpan(parts.torso, S, y, 28, 35, '#e2e8f0', '#ffffff', '#94a3b8', '#334155');
    }
  }

  // --- 4. ARMS (natural A-pose with cuffed bracers and pixel fingers) ---
  const armBase = bareChest ? skin : primary;
  const armHi = bareChest ? skinHi : priHi;
  const armSh = bareChest ? skinSh : priSh;
  const armEdge = bareChest ? skinEdge : priEdge;

  for (let y = 18; y <= 36; y++) {
    const offset = Math.floor((y - 18) * 0.28);
    const isGlove = y >= 26 && y <= 32;
    const isHand = y >= 33;

    const cBase = isHand ? skin : isGlove ? leather : armBase;
    const cHi = isHand ? skinHi : isGlove ? leatherHi : armHi;
    const cSh = isHand ? skinSh : isGlove ? leatherSh : armSh;
    const cEdge = isHand ? skinEdge : isGlove ? leatherEdge : armEdge;

    // Front (left) arm
    const fx1 = 22 - offset - (y === 26 || y === 27 ? 1 : 0);
    const fx2 = fx1 + (isHand ? 2 : isGlove ? 4 : 3);
    if (y < 36) {
      drawSpan(parts.frontArm, S, y, fx1, fx2, cBase, cHi, cSh, cEdge);
    } else {
      setPx(parts.frontArm, fx1, y, skinHi);
      setPx(parts.frontArm, fx1 + 2, y, skin);
    }

    // Back (right) arm
    const bx2 = 41 + offset + (y === 26 || y === 27 ? 1 : 0);
    const bx1 = bx2 - (isHand ? 2 : isGlove ? 4 : 3);
    if (y < 36) {
      drawSpan(parts.backArm, S, y, bx1, bx2, cBase, cHi, cSh, cEdge);
    } else {
      setPx(parts.backArm, bx1, y, skin);
      setPx(parts.backArm, bx2, y, skinSh);
    }
  }

  if (cfg.hasShield) {
    for (let y = 21; y <= 36; y++) {
      const w = y < 24 || y > 33 ? 4 : 6;
      drawSpan(parts.frontArm, S, y, 16, 16 + w, secondary, '#fde68a', leather, outline);
      if (y >= 24 && y <= 33) {
        drawSpan(parts.frontArm, S, y, 17, 15 + w, primary, priHi, priSh, outline);
      }
    }
  }

  // --- 5. HEAD (y=5..16, x=27..36) ---
  for (let y = 7; y <= 15; y++) {
    const x1 = y === 7 || y === 15 ? 29 : 28;
    const x2 = y === 7 || y === 15 ? 34 : 35;
    drawSpan(parts.head, S, y, x1, x2, skin, skinHi, skinSh, skinEdge);
  }
  // Brow shadow + eyes
  fillRect(parts.head, 29, 9, 6, 1, skinSh);
  setPx(parts.head, 29, 11, '#ffffff');
  setPx(parts.head, 30, 11, eyes);
  setPx(parts.head, 33, 11, '#ffffff');
  setPx(parts.head, 34, 11, eyes);

  if (cfg.species === 'goblin' || cfg.species === 'demon') {
    // Pointed ears
    fillRect(parts.head, 25, 10, 3, 2, skinEdge);
    setPx(parts.head, 26, 10, skin);
    fillRect(parts.head, 36, 10, 3, 2, skinEdge);
    setPx(parts.head, 37, 10, skinHi);
  } else if (cfg.species === 'cat') {
    fillRect(parts.head, 27, 4, 3, 3, skinEdge);
    setPx(parts.head, 28, 5, skinHi);
    fillRect(parts.head, 34, 4, 3, 3, skinEdge);
    setPx(parts.head, 35, 5, skinHi);
  }

  // Headgear
  if (cfg.headgear === 'hood') {
    // Deep pointed cowl + thick wrapped neck scarf (like Screenshot #1!)
    for (let y = 4; y <= 12; y++) {
      const w = y < 7 ? y - 2 : 5;
      drawSpan(parts.head, S, y, 31 - w, 32 + w, primary, priHi, priSh, priEdge);
    }
    // Shadowed face opening inside hood
    fillRect(parts.head, 29, 9, 6, 5, skinSh);
    fillRect(parts.head, 30, 10, 4, 2, skinHi);
    fillRect(parts.head, 29, 8, 6, 1, priEdge);
    // Draped scarf collar
    for (let y = 13; y <= 18; y++) {
      const w = y <= 16 ? 7 : 5;
      drawSpan(parts.head, S, y, 31 - w, 32 + w, priSh, primary, priEdge, outline);
    }
  } else if (cfg.headgear === 'helmet') {
    for (let y = 5; y <= 15; y++) {
      const x1 = y <= 6 ? 28 : 27;
      const x2 = y <= 6 ? 35 : 36;
      drawSpan(parts.head, S, y, x1, x2, hair, hairHi, hairSh, hairEdge);
    }
    // Visor slit
    fillRect(parts.head, 29, 10, 6, 2, '#0f172a');
    setPx(parts.head, 30, 11, eyes);
    setPx(parts.head, 33, 11, eyes);
    // Plume crest
    for (let y = 2; y <= 5; y++) {
      drawSpan(parts.head, S, y, 28, 33, secondary, '#fde68a', leather, outline);
    }
  } else if (cfg.headgear === 'wizard_hat') {
    drawSpan(parts.head, S, 7, 23, 40, primary, priHi, priSh, priEdge);
    drawSpan(parts.head, S, 6, 25, 38, secondary, '#fde68a', leather, outline);
    for (let y = 1; y <= 5; y++) {
      drawSpan(parts.head, S, y, 27 + (5 - y), 36 - (5 - y), primary, priHi, priSh, priEdge);
    }
  } else if (cfg.headgear === 'horns' || cfg.species === 'demon') {
    // Messy dark hair + curved horns (like Screenshot #2!)
    for (let y = 5; y <= 8; y++) {
      drawSpan(parts.head, S, y, 27, 36, hair, hairHi, hairSh, hairEdge);
    }
    setPx(parts.head, 29, 9, hairEdge);
    setPx(parts.head, 32, 9, hairEdge);
    // Left curved horn
    drawLine(parts.head, S, 28, 6, 25, 2, '#78350f', 2);
    setPx(parts.head, 26, 1, '#451a03');
    // Right curved horn
    drawLine(parts.head, S, 35, 6, 38, 2, '#b45309', 2);
    setPx(parts.head, 37, 1, '#451a03');
  } else if (cfg.headgear === 'hair_short' || cfg.headgear === 'hair_long') {
    for (let y = 5; y <= 8; y++) {
      drawSpan(parts.head, S, y, 27, 36, hair, hairHi, hairSh, hairEdge);
    }
    if (cfg.headgear === 'hair_long') {
      for (let y = 9; y <= 20; y++) {
        drawSpan(parts.head, S, y, 25, 27, hair, hairHi, hairSh, hairEdge);
        drawSpan(parts.head, S, y, 36, 38, hair, hairHi, hairSh, hairEdge);
      }
    }
  } else if (cfg.headgear === 'crown') {
    fillRect(parts.head, 28, 5, 8, 2, '#f59e0b');
    fillRect(parts.head, 28, 3, 2, 2, '#fbbf24');
    fillRect(parts.head, 31, 3, 2, 2, '#fbbf24');
    fillRect(parts.head, 34, 3, 2, 2, '#fbbf24');
  } else if (cfg.headgear === 'visor') {
    fillRect(parts.head, 28, 9, 8, 3, '#0f172a');
    fillRect(parts.head, 29, 10, 6, 1, eyes);
  } else if (cfg.headgear === 'mohawk') {
    for (let y = 2; y <= 6; y++) {
      drawSpan(parts.head, S, y, 30, 33, hair, hairHi, hairSh, hairEdge);
    }
  }

  // --- 6. WEAPON (anchored near right hand x=43, y=34) ---
  if (cfg.weapon === 'sword') {
    drawLine(parts.weapon, S, 41, 36, 45, 32, leatherEdge, 2);
    drawLine(parts.weapon, S, 41, 30, 47, 36, secondary, 2);
    drawLine(parts.weapon, S, 45, 32, 58, 15, shadeColor(weapon, -0.3), 2);
    drawLine(parts.weapon, S, 45, 31, 58, 14, shadeColor(weapon, 0.3), 1);
  } else if (cfg.weapon === 'staff') {
    drawLine(parts.weapon, S, 44, 52, 48, 14, leatherEdge, 2);
    drawLine(parts.weapon, S, 44, 52, 48, 14, leatherHi, 1);
    for (let y = 9; y <= 14; y++) {
      drawSpan(parts.weapon, S, y, 45, 51, weapon, '#ffffff', shadeColor(weapon, -0.25), outline);
    }
  } else if (cfg.weapon === 'axe') {
    drawLine(parts.weapon, S, 43, 44, 49, 16, leather, 2);
    for (let y = 14; y <= 23; y++) {
      drawSpan(parts.weapon, S, y, 47, 55, weapon, '#ffffff', shadeColor(weapon, -0.3), outline);
    }
  } else if (cfg.weapon === 'dagger') {
    drawLine(parts.weapon, S, 42, 35, 45, 32, leather, 2);
    drawLine(parts.weapon, S, 45, 32, 52, 23, weapon, 2);
    drawLine(parts.weapon, S, 45, 31, 52, 22, '#ffffff', 1);
  } else if (cfg.weapon === 'bow') {
    drawLine(parts.weapon, S, 44, 18, 44, 48, '#cbd5e1', 1);
    drawLine(parts.weapon, S, 44, 18, 50, 26, leatherHi, 2);
    drawLine(parts.weapon, S, 50, 26, 50, 40, leather, 2);
    drawLine(parts.weapon, S, 50, 40, 44, 48, leatherHi, 2);
  } else if (cfg.weapon === 'blaster') {
    fillRect(parts.weapon, 42, 32, 12, 4, '#334155');
    fillRect(parts.weapon, 43, 32, 9, 2, '#64748b');
    fillRect(parts.weapon, 52, 32, 3, 2, weapon);
  } else if (cfg.weapon === 'whip') {
    // Coiled dark whip like Screenshot #2
    drawLine(parts.weapon, S, 42, 35, 48, 38, leatherHi, 2);
    drawLine(parts.weapon, S, 48, 38, 52, 46, outline, 1);
    drawLine(parts.weapon, S, 52, 46, 44, 52, outline, 1);
    drawLine(parts.weapon, S, 44, 52, 54, 56, outline, 1);
  }

  return parts;
}

/** Compact 24x24 retro chibi builder */
export function buildRetro24Character(cfg: CharacterConfig): CharacterParts {
  const S = 24;
  const parts = createEmptyParts(S);
  const { skin, primary, secondary, hair, cape, weapon, eyes, outline } = cfg.colors;

  const skinHi = shadeColor(skin, 0.16);
  const skinSh = shadeColor(skin, -0.18);
  const priHi = shadeColor(primary, 0.18);
  const priSh = shadeColor(primary, -0.22);
  const hairHi = shadeColor(hair, 0.18);
  const hairSh = shadeColor(hair, -0.2);
  const capeSh = shadeColor(cape, -0.25);

  if (cfg.hasWings) {
    for (let y = 9; y <= 16; y++) {
      const startX = y < 12 ? 3 : 4;
      setPx(parts.cape, S, startX - 1, y, outline);
      for (let x = startX; x <= 8; x++) {
        setPx(parts.cape, S, x, y, y % 2 === 0 ? cape : shadeColor(cape, 0.2));
      }
    }
  } else if (cfg.hasCape) {
    for (let y = 12; y <= 20; y++) {
      const leftX = y > 17 ? 4 : 5;
      setPx(parts.cape, S, leftX - 1, y, outline);
      for (let x = leftX; x <= 8; x++) {
        setPx(parts.cape, S, x, y, x === leftX ? capeSh : cape);
      }
    }
    fillRect(parts.cape, S, 4, 21, 5, 1, outline);
  }

  const pants = cfg.archetype === 'knight' ? priSh : '#334155';
  const boot = '#451a03';

  for (let y = 18; y <= 21; y++) {
    setPx(parts.leftLeg, S, 8, y, outline);
    setPx(parts.leftLeg, S, 11, y, outline);
    setPx(parts.rightLeg, S, 11, y, outline);
    setPx(parts.rightLeg, S, 14, y, outline);
  }
  fillRect(parts.leftLeg, S, 9, 18, 2, 2, pants);
  fillRect(parts.leftLeg, S, 9, 20, 2, 2, boot);
  fillRect(parts.leftLeg, S, 9, 22, 2, 1, outline);

  fillRect(parts.rightLeg, S, 12, 18, 2, 2, shadeColor(pants, 0.1));
  fillRect(parts.rightLeg, S, 12, 20, 2, 2, shadeColor(boot, 0.15));
  fillRect(parts.rightLeg, S, 12, 22, 2, 1, outline);

  fillRect(parts.torso, S, 9, 12, 5, 1, outline);
  fillRect(parts.torso, S, 9, 13, 5, 4, primary);
  fillRect(parts.torso, S, 9, 13, 2, 2, priHi);
  fillRect(parts.torso, S, 9, 16, 5, 1, '#451a03');
  setPx(parts.torso, S, 12, 16, secondary);
  for (let y = 13; y <= 16; y++) {
    setPx(parts.torso, S, 8, y, outline);
    setPx(parts.torso, S, 14, y, outline);
  }
  fillRect(parts.torso, S, 9, 17, 5, 1, outline);

  setPx(parts.backArm, S, 14, 13, outline);
  setPx(parts.backArm, S, 15, 13, priSh);
  setPx(parts.backArm, S, 16, 13, outline);
  setPx(parts.backArm, S, 15, 14, priSh);
  setPx(parts.backArm, S, 16, 14, outline);
  setPx(parts.backArm, S, 15, 15, skinSh);
  setPx(parts.backArm, S, 16, 15, outline);
  setPx(parts.backArm, S, 15, 16, outline);

  setPx(parts.frontArm, S, 7, 13, outline);
  setPx(parts.frontArm, S, 8, 13, priHi);
  setPx(parts.frontArm, S, 7, 14, outline);
  setPx(parts.frontArm, S, 8, 14, primary);
  setPx(parts.frontArm, S, 7, 15, outline);
  setPx(parts.frontArm, S, 8, 15, skin);
  setPx(parts.frontArm, S, 9, 15, outline);
  setPx(parts.frontArm, S, 8, 16, outline);

  fillRect(parts.head, S, 9, 6, 5, 1, outline);
  fillRect(parts.head, S, 9, 11, 5, 1, outline);
  for (let y = 7; y <= 10; y++) {
    setPx(parts.head, S, 8, y, outline);
    setPx(parts.head, S, 14, y, outline);
  }
  fillRect(parts.head, S, 9, 7, 5, 4, skin);
  fillRect(parts.head, S, 9, 7, 3, 1, skinHi);
  fillRect(parts.head, S, 9, 10, 5, 1, skinSh);

  setPx(parts.head, S, 10, 8, '#ffffff');
  setPx(parts.head, S, 10, 9, eyes);
  setPx(parts.head, S, 13, 8, '#ffffff');
  setPx(parts.head, S, 13, 9, eyes);

  if (cfg.headgear === 'helmet') {
    fillRect(parts.head, S, 9, 5, 5, 1, outline);
    fillRect(parts.head, S, 9, 6, 5, 2, hair);
    fillRect(parts.head, S, 10, 8, 4, 2, '#0f172a');
    setPx(parts.head, S, 10, 9, eyes);
    setPx(parts.head, S, 13, 9, eyes);
    fillRect(parts.head, S, 9, 4, 3, 1, secondary);
  } else if (cfg.headgear === 'wizard_hat') {
    fillRect(parts.head, S, 6, 6, 10, 1, outline);
    fillRect(parts.head, S, 7, 5, 8, 1, primary);
    fillRect(parts.head, S, 8, 4, 6, 1, secondary);
    fillRect(parts.head, S, 9, 3, 4, 1, primary);
  } else if (cfg.headgear === 'hood') {
    fillRect(parts.head, S, 8, 5, 6, 1, outline);
    fillRect(parts.head, S, 8, 6, 6, 1, primary);
    for (let y = 6; y <= 11; y++) {
      setPx(parts.head, S, 7, y, outline);
      setPx(parts.head, S, 8, y, priSh);
    }
  } else if (cfg.headgear === 'horns') {
    setPx(parts.head, S, 7, 5, '#fef3c7');
    setPx(parts.head, S, 7, 4, '#f59e0b');
    setPx(parts.head, S, 14, 5, '#fef3c7');
    setPx(parts.head, S, 14, 4, '#f59e0b');
  } else if (cfg.headgear !== 'none') {
    fillRect(parts.head, S, 9, 5, 5, 1, outline);
    fillRect(parts.head, S, 9, 6, 5, 1, hair);
    setPx(parts.head, S, 10, 6, hairHi);
    setPx(parts.head, S, 8, 7, hairSh);
  }

  if (cfg.weapon === 'sword' || cfg.weapon === 'dagger' || cfg.weapon === 'whip') {
    setPx(parts.weapon, S, 16, 15, '#78350f');
    setPx(parts.weapon, S, 16, 14, secondary);
    for (let i = 1; i <= 5; i++) {
      setPx(parts.weapon, S, 16 + i, 14 - i, weapon);
    }
  } else if (cfg.weapon === 'staff') {
    for (let y = 8; y <= 17; y++) setPx(parts.weapon, S, 17, y, '#78350f');
    fillRect(parts.weapon, S, 16, 6, 3, 2, weapon);
  } else if (cfg.weapon === 'axe') {
    for (let i = 0; i <= 5; i++) setPx(parts.weapon, S, 16 + Math.floor(i / 2), 15 - i, '#78350f');
    fillRect(parts.weapon, S, 18, 8, 3, 4, weapon);
  } else if (cfg.weapon === 'bow') {
    for (let y = 10; y <= 18; y++) setPx(parts.weapon, S, 16, y, '#cbd5e1');
  } else if (cfg.weapon === 'blaster') {
    fillRect(parts.weapon, S, 16, 13, 5, 2, '#475569');
  }

  return parts;
}

export function generateCharacterByPrompt(
  prompt: string,
  seedOffset = 0,
  gridSize: GridSize = 64
): CharacterParts {
  const config = parseDescriptionToConfig(prompt, seedOffset);
  return gridSize === 64 ? buildRpg64Character(config) : buildRetro24Character(config);
}

/** Convert any uploaded/AI image into a background-free, quantized PixelGrid auto-sliced into parts */
export function imageToCharacterParts(
  img: HTMLImageElement,
  targetSize: GridSize,
  bgTolerance = 36,
  maxColors = 24
): CharacterParts {
  const workW = Math.min(256, img.naturalWidth || img.width || 256);
  const workH = Math.min(256, img.naturalHeight || img.height || 256);

  const canvas = document.createElement('canvas');
  canvas.width = workW;
  canvas.height = workH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return createEmptyParts(targetSize);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, workW, workH);
  const imgData = ctx.getImageData(0, 0, workW, workH);
  const d = imgData.data;

  // Check if corners are opaque -> flood-fill remove background from borders
  const corners = [
    0,
    (workW - 1) * 4,
    (workH - 1) * workW * 4,
    ((workH - 1) * workW + (workW - 1)) * 4,
  ];
  const hasOpaqueCorner = corners.some((idx) => d[idx + 3] > 200);

  if (hasOpaqueCorner && bgTolerance > 0) {
    const refColors = corners.map((idx) => [d[idx], d[idx + 1], d[idx + 2]]);
    const visited = new Uint8Array(workW * workH);
    const stack: number[] = [];

    for (let x = 0; x < workW; x++) {
      stack.push(x, (workH - 1) * workW + x);
    }
    for (let y = 0; y < workH; y++) {
      stack.push(y * workW, y * workW + (workW - 1));
    }

    while (stack.length > 0) {
      const pIdx = stack.pop()!;
      if (visited[pIdx]) continue;
      visited[pIdx] = 1;
      const off = pIdx * 4;
      if (d[off + 3] < 20) continue;

      const r = d[off];
      const g = d[off + 1];
      const b = d[off + 2];
      const matchesBg = refColors.some(
        (rc) =>
          Math.abs(r - rc[0]) + Math.abs(g - rc[1]) + Math.abs(b - rc[2]) <= bgTolerance * 3
      );
      if (!matchesBg) continue;

      d[off + 3] = 0;
      const x = pIdx % workW;
      const y = Math.floor(pIdx / workW);
      if (x > 0) stack.push(pIdx - 1);
      if (x < workW - 1) stack.push(pIdx + 1);
      if (y > 0) stack.push(pIdx - workW);
      if (y < workH - 1) stack.push(pIdx + workW);
    }
  }

  // Tight crop bounding box
  let minX = workW;
  let minY = workH;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < workH; y++) {
    for (let x = 0; x < workW; x++) {
      if (d[(y * workW + x) * 4 + 3] > 60) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return createEmptyParts(targetSize);

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const margin = Math.max(2, Math.floor(targetSize * 0.06));
  const avail = targetSize - margin * 2;
  const scale = Math.min(avail / cropW, avail / cropH);
  const drawW = Math.max(1, Math.round(cropW * scale));
  const drawH = Math.max(1, Math.round(cropH * scale));
  const offX = Math.floor((targetSize - drawW) / 2);
  const offY = targetSize - margin - drawH;

  let flat = createEmptyGrid(targetSize);
  for (let ty = 0; ty < drawH; ty++) {
    const sy = Math.min(maxY, minY + Math.floor((ty + 0.5) / scale));
    for (let tx = 0; tx < drawW; tx++) {
      const sx = Math.min(maxX, minX + Math.floor((tx + 0.5) / scale));
      const off = (sy * workW + sx) * 4;
      if (d[off + 3] > 100) {
        flat[(offY + ty) * targetSize + (offX + tx)] = rgbToHex(d[off], d[off + 1], d[off + 2]);
      }
    }
  }

  if (maxColors > 0) {
    flat = quantizePixelGrid(flat, maxColors);
  }

  // Auto-segment into anatomical zones so imported art animates cleanly!
  const parts = createEmptyParts(targetSize);
  const headEnd = offY + Math.round(drawH * 0.28);
  const legsStart = offY + Math.round(drawH * 0.62);
  const midX = Math.floor(targetSize / 2);
  const armLeftX = offX + Math.round(drawW * 0.28);
  const armRightX = offX + Math.round(drawW * 0.72);

  for (let y = 0; y < targetSize; y++) {
    for (let x = 0; x < targetSize; x++) {
      const c = flat[y * targetSize + x];
      if (!c) continue;
      if (y < headEnd) {
        parts.head[y * targetSize + x] = c;
      } else if (y >= legsStart) {
        if (x < midX) parts.leftLeg[y * targetSize + x] = c;
        else parts.rightLeg[y * targetSize + x] = c;
      } else {
        if (x < armLeftX) parts.frontArm[y * targetSize + x] = c;
        else if (x > armRightX) parts.backArm[y * targetSize + x] = c;
        else parts.torso[y * targetSize + x] = c;
      }
    }
  }

  // Ensure hex color strings are normalized
  for (const key of PART_ORDER) {
    parts[key] = parts[key].map((c) => {
      if (!c) return null;
      const [r, g, b] = hexToRgb(c);
      return rgbToHex(r, g, b);
    });
  }

  return parts;
}

/** Free anonymous AI Horde generator (no key required) */
export async function generateImageWithAIHorde(
  prompt: string,
  onProgress: (msg: string) => void,
  signal?: AbortSignal
): Promise<HTMLImageElement> {
  const fullPrompt = `${prompt}, full body RPG character sprite, crisp pixel art, centered standing pose, plain solid white background, no text, no shadow on floor`;

  onProgress('Отправка запроса в бесплатную очередь AI Horde...');
  const submitRes = await fetch('https://aihorde.net/api/v2/generate/async', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      apikey: '0000000000',
    },
    body: JSON.stringify({
      prompt: fullPrompt,
      r2: false,
      params: {
        width: 512,
        height: 512,
        steps: 25,
        n: 1,
      },
    }),
  });

  if (!submitRes.ok) {
    throw new Error(`AI Horde error: ${submitRes.status}`);
  }

  const { id } = (await submitRes.json()) as { id: string };
  if (!id) throw new Error('AI Horde не вернул ID задачи');

  while (true) {
    if (signal?.aborted) throw new Error('Отменено');
    await new Promise((r) => setTimeout(r, 3000));

    const checkRes = await fetch(`https://aihorde.net/api/v2/generate/status/${id}`, {
      signal,
      headers: { apikey: '0000000000' },
    });
    if (!checkRes.ok) continue;

    const status = (await checkRes.json()) as {
      done?: boolean;
      faulted?: boolean;
      queue_position?: number;
      wait_time?: number;
      generations?: Array<{ img?: string }>;
    };

    if (status.faulted) throw new Error('Ошибка генерации на стороне AI Horde');

    if (status.done && status.generations?.[0]?.img) {
      const raw = status.generations[0].img;
      const src = raw.startsWith('http') || raw.startsWith('data:')
        ? raw
        : `data:image/webp;base64,${raw}`;

      return await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Не удалось загрузить сгенерированное изображение'));
        img.src = src;
      });
    }

    const q = status.queue_position ?? '?';
    const w = status.wait_time ?? '?';
    onProgress(`Ожидание AI Horde: позиция ${q}, ~${w} сек...`);
  }
}

export async function generateConfigWithAI(
  prompt: string,
  apiKey: string,
  baseUrl: string,
  model: string
): Promise<CharacterConfig> {
  const systemPrompt = `You design RPG pixel-art characters. Reply ONLY with valid JSON matching this schema:
{
  "species": "human" | "demon" | "goblin" | "skeleton" | "robot" | "cat",
  "archetype": "knight" | "mage" | "rogue" | "warrior" | "casual",
  "headgear": "none" | "hair_short" | "hair_long" | "mohawk" | "helmet" | "wizard_hat" | "hood" | "crown" | "horns" | "visor",
  "weapon": "none" | "sword" | "staff" | "axe" | "dagger" | "bow" | "blaster" | "whip",
  "hasCape": boolean,
  "hasTail": boolean,
  "hasWings": boolean,
  "hasShield": boolean,
  "colors": {
    "skin": "#rrggbb",
    "primary": "#rrggbb",
    "secondary": "#rrggbb",
    "hair": "#rrggbb",
    "cape": "#rrggbb",
    "weapon": "#rrggbb",
    "eyes": "#rrggbb",
    "outline": "#12101a"
  }
}`;

  const cleanBase = baseUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanBase}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Character description: ${prompt}` },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`AI API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  const content: string = data?.choices?.[0]?.message?.content ?? '';
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Не удалось извлечь JSON из ответа AI');
  const parsed = JSON.parse(jsonMatch[0]) as Partial<CharacterConfig>;
  const fallback = parseDescriptionToConfig(prompt);
  return {
    ...fallback,
    ...parsed,
    colors: {
      ...fallback.colors,
      ...(parsed.colors ?? {}),
    },
  };
}
