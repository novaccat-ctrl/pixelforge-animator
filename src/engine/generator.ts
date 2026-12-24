import {
  CharacterConfig,
  CharacterParts,
  GRID_SIZE,
  PART_ORDER,
  PixelGrid,
} from '../types/pixel';
import { matchColorInText, shadeColor } from '../utils/color';

export function createEmptyGrid(): PixelGrid {
  return new Array<string | null>(GRID_SIZE * GRID_SIZE).fill(null);
}

export function createEmptyParts(): CharacterParts {
  return {
    cape: createEmptyGrid(),
    backArm: createEmptyGrid(),
    leftLeg: createEmptyGrid(),
    rightLeg: createEmptyGrid(),
    torso: createEmptyGrid(),
    head: createEmptyGrid(),
    frontArm: createEmptyGrid(),
    weapon: createEmptyGrid(),
  };
}

export function cloneParts(parts: CharacterParts): CharacterParts {
  const next = createEmptyParts();
  for (const key of PART_ORDER) {
    next[key] = [...parts[key]];
  }
  return next;
}

function setPx(grid: PixelGrid, x: number, y: number, color: string | null): void {
  if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;
  grid[y * GRID_SIZE + x] = color;
}

function fillRect(
  grid: PixelGrid,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      setPx(grid, px, py, color);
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
  const slice = text.slice(Math.max(0, idx - 22), Math.min(text.length, idx + 18));
  return matchColorInText(slice);
}

export function parseDescriptionToConfig(prompt: string, seedOffset = 0): CharacterConfig {
  const p = prompt.toLowerCase().trim();
  const h = hashPrompt(p || 'hero', seedOffset);

  const pick = <T,>(arr: T[], shift = 0): T => arr[(h >>> shift) % arr.length];

  let species: CharacterConfig['species'] = 'human';
  if (/гоблин|орк|тролль|goblin|orc/i.test(p)) species = 'goblin';
  else if (/скелет|нежит|лич|череп|skeleton|lich|undead/i.test(p)) species = 'skeleton';
  else if (/робот|киборг|андроид|мех|robot|cyborg|mech/i.test(p)) species = 'robot';
  else if (/кот|кошк|лис|звер|cat|fox|neko/i.test(p)) species = 'cat';

  let archetype: CharacterConfig['archetype'] = 'casual';
  if (/рыцар|паладин|брон|доспех|лат|knight|paladin|armor/i.test(p)) archetype = 'knight';
  else if (/маг|волшеб|колдун|ведьм|чарод|mage|wizard|witch/i.test(p)) archetype = 'mage';
  else if (/ниндз|разбой|вор|убийц|ассасин|кибер|rogue|ninja|assassin|cyber/i.test(p)) archetype = 'rogue';
  else if (/воин|варвар|солдат|викинг|warrior|viking|soldier/i.test(p)) archetype = 'warrior';

  let headgear: CharacterConfig['headgear'] = pick(
    ['hair_short', 'hair_long', 'hood', 'none'],
    2
  );
  if (/шлем|забрал|helmet/i.test(p)) headgear = 'helmet';
  else if (/шляп|колпак|hat/i.test(p)) headgear = 'wizard_hat';
  else if (/капюш|худи|hood|hoodie/i.test(p)) headgear = 'hood';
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
  if (/меч|катан|клинок|сабл|sword|katana|blade/i.test(p)) weapon = 'sword';
  else if (/посох|жезл|палоч|staff|wand/i.test(p)) weapon = 'staff';
  else if (/топор|молот|секир|axe|hammer/i.test(p)) weapon = 'axe';
  else if (/кинжал|нож|dagger/i.test(p)) weapon = 'dagger';
  else if (/лук|арбалет|bow/i.test(p)) weapon = 'bow';
  else if (/бластер|пушк|пистолет|лазер|gun|blaster/i.test(p)) weapon = 'blaster';
  else if (archetype === 'knight' || archetype === 'warrior') weapon = 'sword';
  else if (archetype === 'mage') weapon = 'staff';
  else if (archetype === 'rogue') weapon = 'dagger';

  const hasCape = /плащ|манти|накид|cape|cloak/i.test(p) || archetype === 'mage';
  const hasWings = /крыл|ангел|демон|wings|angel/i.test(p);
  const hasShield = /щит|shield/i.test(p);

  const defaultSkins: Record<CharacterConfig['species'], string> = {
    human: pick(['#f5cba7', '#eab68c', '#d49a6a', '#8d5524'], 4),
    goblin: '#4ade80',
    skeleton: '#e2e8f0',
    robot: '#94a3b8',
    cat: pick(['#334155', '#f97316', '#e2e8f0', '#78350f'], 5),
  };

  const skinColor =
    extractContextColor(p, /кож|лиц|кот|кошк|гоблин|орк|робот|skin|fur|goblin/i) ||
    defaultSkins[species];

  const primaryChoices = ['#2563eb', '#dc2626', '#9333ea', '#16a34a', '#475569', '#ea580c'];
  const primaryColor =
    extractContextColor(p, /брон|доспех|курт|худи|одежд|плать|рубаш|armor|robe|hoodie|suit|jacket/i) ||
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
    (headgear === 'crown' ? '#f59e0b' : pick(['#1e293b', '#92400e', '#eab308', '#dc2626', '#cbd5e1'], 8));

  const eyeColor =
    extractContextColor(p, /глаз|визор|очк|eyes|visor/i) ||
    (species === 'robot' || headgear === 'visor'
      ? '#22d3ee'
      : species === 'skeleton'
        ? '#ef4444'
        : '#0f172a');

  const secondaryColor =
    headgear === 'crown' || archetype === 'knight'
      ? '#f59e0b'
      : shadeColor(primaryColor, 0.25);

  return {
    species,
    archetype,
    headgear,
    weapon,
    hasCape,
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
      outline: '#14111c',
    },
  };
}

export function buildCharacterFromConfig(cfg: CharacterConfig): CharacterParts {
  const parts = createEmptyParts();
  const { skin, primary, secondary, hair, cape, weapon, eyes, outline } = cfg.colors;

  const skinHi = shadeColor(skin, 0.16);
  const skinSh = shadeColor(skin, -0.18);
  const priHi = shadeColor(primary, 0.18);
  const priSh = shadeColor(primary, -0.22);
  const hairHi = shadeColor(hair, 0.18);
  const hairSh = shadeColor(hair, -0.2);
  const capeSh = shadeColor(cape, -0.25);

  if (cfg.hasWings) {
    const wingBase = cape;
    const wingEdge = outline;
    for (let y = 9; y <= 16; y++) {
      const startX = y < 12 ? 3 : 4;
      setPx(parts.cape, startX - 1, y, wingEdge);
      for (let x = startX; x <= 8; x++) {
        setPx(parts.cape, x, y, y % 2 === 0 ? wingBase : shadeColor(wingBase, 0.2));
      }
    }
    setPx(parts.cape, 3, 8, wingEdge);
    setPx(parts.cape, 4, 8, wingEdge);
    setPx(parts.cape, 5, 8, wingEdge);
  } else if (cfg.hasCape) {
    for (let y = 12; y <= 20; y++) {
      const leftX = y > 17 ? 4 : 5;
      setPx(parts.cape, leftX - 1, y, outline);
      for (let x = leftX; x <= 8; x++) {
        setPx(parts.cape, x, y, x === leftX ? capeSh : cape);
      }
    }
    fillRect(parts.cape, 4, 21, 5, 1, outline);
  }

  const pants = cfg.archetype === 'knight' ? priSh : '#334155';
  const boot = '#451a03';

  setPx(parts.leftLeg, 8, 18, outline);
  setPx(parts.leftLeg, 8, 19, outline);
  setPx(parts.leftLeg, 8, 20, outline);
  setPx(parts.leftLeg, 8, 21, outline);
  fillRect(parts.leftLeg, 9, 18, 2, 2, pants);
  fillRect(parts.leftLeg, 9, 20, 2, 2, boot);
  setPx(parts.leftLeg, 11, 18, outline);
  setPx(parts.leftLeg, 11, 19, outline);
  setPx(parts.leftLeg, 11, 20, outline);
  setPx(parts.leftLeg, 11, 21, outline);
  fillRect(parts.leftLeg, 9, 22, 2, 1, outline);

  setPx(parts.rightLeg, 11, 18, outline);
  setPx(parts.rightLeg, 11, 19, outline);
  setPx(parts.rightLeg, 11, 20, outline);
  setPx(parts.rightLeg, 11, 21, outline);
  fillRect(parts.rightLeg, 12, 18, 2, 2, shadeColor(pants, 0.1));
  fillRect(parts.rightLeg, 12, 20, 2, 2, shadeColor(boot, 0.15));
  setPx(parts.rightLeg, 14, 18, outline);
  setPx(parts.rightLeg, 14, 19, outline);
  setPx(parts.rightLeg, 14, 20, outline);
  setPx(parts.rightLeg, 14, 21, outline);
  fillRect(parts.rightLeg, 12, 22, 2, 1, outline);

  fillRect(parts.torso, 9, 12, 5, 1, outline);
  fillRect(parts.torso, 9, 13, 5, 4, primary);
  fillRect(parts.torso, 9, 13, 2, 2, priHi);
  fillRect(parts.torso, 9, 16, 5, 1, '#451a03');
  setPx(parts.torso, 12, 16, secondary);
  for (let y = 13; y <= 16; y++) {
    setPx(parts.torso, 8, y, outline);
    setPx(parts.torso, 14, y, outline);
  }
  fillRect(parts.torso, 9, 17, 5, 1, outline);
  if (cfg.archetype === 'knight' || cfg.species === 'robot') {
    setPx(parts.torso, 11, 14, secondary);
    setPx(parts.torso, 12, 14, secondary);
  }

  setPx(parts.backArm, 14, 13, outline);
  setPx(parts.backArm, 15, 13, priSh);
  setPx(parts.backArm, 16, 13, outline);
  setPx(parts.backArm, 15, 14, priSh);
  setPx(parts.backArm, 16, 14, outline);
  setPx(parts.backArm, 15, 15, skinSh);
  setPx(parts.backArm, 16, 15, outline);
  setPx(parts.backArm, 15, 16, outline);

  setPx(parts.frontArm, 7, 13, outline);
  setPx(parts.frontArm, 8, 13, priHi);
  setPx(parts.frontArm, 7, 14, outline);
  setPx(parts.frontArm, 8, 14, primary);
  setPx(parts.frontArm, 7, 15, outline);
  setPx(parts.frontArm, 8, 15, skin);
  setPx(parts.frontArm, 9, 15, outline);
  setPx(parts.frontArm, 8, 16, outline);

  if (cfg.hasShield) {
    fillRect(parts.frontArm, 6, 13, 4, 5, secondary);
    fillRect(parts.frontArm, 7, 14, 2, 3, primary);
    for (let y = 13; y <= 17; y++) {
      setPx(parts.frontArm, 5, y, outline);
      setPx(parts.frontArm, 10, y, outline);
    }
    fillRect(parts.frontArm, 6, 12, 4, 1, outline);
    fillRect(parts.frontArm, 6, 18, 4, 1, outline);
  }

  fillRect(parts.head, 9, 6, 5, 1, outline);
  fillRect(parts.head, 9, 11, 5, 1, outline);
  for (let y = 7; y <= 10; y++) {
    setPx(parts.head, 8, y, outline);
    setPx(parts.head, 14, y, outline);
  }
  fillRect(parts.head, 9, 7, 5, 4, skin);
  fillRect(parts.head, 9, 7, 3, 1, skinHi);
  fillRect(parts.head, 9, 10, 5, 1, skinSh);

  if (cfg.species === 'goblin') {
    setPx(parts.head, 6, 8, outline);
    setPx(parts.head, 7, 8, skin);
    setPx(parts.head, 7, 9, outline);
    setPx(parts.head, 15, 8, skinHi);
    setPx(parts.head, 16, 8, outline);
    setPx(parts.head, 15, 9, outline);
  } else if (cfg.species === 'cat') {
    setPx(parts.head, 8, 4, outline);
    setPx(parts.head, 9, 4, outline);
    setPx(parts.head, 8, 5, outline);
    setPx(parts.head, 9, 5, skin);
    setPx(parts.head, 10, 5, outline);

    setPx(parts.head, 13, 4, outline);
    setPx(parts.head, 14, 4, outline);
    setPx(parts.head, 12, 5, outline);
    setPx(parts.head, 13, 5, skinHi);
    setPx(parts.head, 14, 5, outline);
  } else if (cfg.species === 'skeleton') {
    setPx(parts.head, 11, 10, outline);
    setPx(parts.head, 13, 10, outline);
  }

  setPx(parts.head, 10, 8, '#ffffff');
  setPx(parts.head, 10, 9, eyes);
  setPx(parts.head, 13, 8, '#ffffff');
  setPx(parts.head, 13, 9, eyes);

  if (cfg.headgear === 'hair_short' || cfg.headgear === 'hair_long') {
    fillRect(parts.head, 9, 5, 5, 1, outline);
    fillRect(parts.head, 9, 6, 5, 1, hair);
    setPx(parts.head, 10, 6, hairHi);
    setPx(parts.head, 9, 7, hair);
    setPx(parts.head, 8, 6, outline);
    setPx(parts.head, 14, 6, outline);
    setPx(parts.head, 8, 7, hairSh);
    setPx(parts.head, 7, 7, outline);
    setPx(parts.head, 7, 8, outline);
    setPx(parts.head, 8, 8, hairSh);
    if (cfg.headgear === 'hair_long') {
      for (let y = 9; y <= 14; y++) {
        setPx(parts.head, 7, y, outline);
        setPx(parts.head, 8, y, hairSh);
      }
      setPx(parts.head, 8, 15, outline);
    }
  } else if (cfg.headgear === 'mohawk') {
    fillRect(parts.head, 10, 3, 3, 1, outline);
    fillRect(parts.head, 10, 4, 3, 2, hairHi);
    setPx(parts.head, 9, 4, outline);
    setPx(parts.head, 9, 5, outline);
    setPx(parts.head, 13, 4, outline);
    setPx(parts.head, 13, 5, outline);
    fillRect(parts.head, 10, 6, 3, 1, hair);
  } else if (cfg.headgear === 'helmet') {
    const metal = hair;
    const metalHi = shadeColor(metal, 0.25);
    const metalSh = shadeColor(metal, -0.25);
    fillRect(parts.head, 9, 5, 5, 1, outline);
    fillRect(parts.head, 9, 6, 5, 2, metal);
    fillRect(parts.head, 10, 6, 2, 1, metalHi);
    fillRect(parts.head, 10, 8, 4, 2, '#0f172a');
    setPx(parts.head, 10, 9, eyes);
    setPx(parts.head, 13, 9, eyes);
    fillRect(parts.head, 9, 10, 5, 1, metalSh);
    fillRect(parts.head, 9, 3, 3, 1, outline);
    fillRect(parts.head, 9, 4, 3, 1, secondary);
  } else if (cfg.headgear === 'wizard_hat') {
    const hat = primary;
    const hatSh = priSh;
    fillRect(parts.head, 6, 6, 10, 1, outline);
    fillRect(parts.head, 7, 5, 8, 1, hat);
    fillRect(parts.head, 8, 4, 6, 1, secondary);
    fillRect(parts.head, 9, 3, 4, 1, hat);
    fillRect(parts.head, 9, 2, 3, 1, hatSh);
    setPx(parts.head, 8, 2, outline);
    setPx(parts.head, 10, 1, outline);
    setPx(parts.head, 11, 1, outline);
    setPx(parts.head, 7, 4, outline);
    setPx(parts.head, 14, 4, outline);
    setPx(parts.head, 8, 3, outline);
    setPx(parts.head, 13, 3, outline);
  } else if (cfg.headgear === 'hood') {
    fillRect(parts.head, 8, 5, 6, 1, outline);
    fillRect(parts.head, 8, 6, 6, 1, primary);
    setPx(parts.head, 9, 7, priSh);
    setPx(parts.head, 10, 7, priSh);
    for (let y = 6; y <= 11; y++) {
      setPx(parts.head, 7, y, outline);
      setPx(parts.head, 8, y, priSh);
    }
  } else if (cfg.headgear === 'crown') {
    fillRect(parts.head, 9, 5, 5, 1, '#f59e0b');
    setPx(parts.head, 9, 4, '#fbbf24');
    setPx(parts.head, 11, 4, '#fbbf24');
    setPx(parts.head, 13, 4, '#fbbf24');
    setPx(parts.head, 9, 3, outline);
    setPx(parts.head, 11, 3, outline);
    setPx(parts.head, 13, 3, outline);
    setPx(parts.head, 10, 4, outline);
    setPx(parts.head, 12, 4, outline);
  } else if (cfg.headgear === 'horns') {
    setPx(parts.head, 7, 5, '#fef3c7');
    setPx(parts.head, 7, 4, '#f59e0b');
    setPx(parts.head, 6, 4, outline);
    setPx(parts.head, 7, 3, outline);
    setPx(parts.head, 14, 5, '#fef3c7');
    setPx(parts.head, 14, 4, '#f59e0b');
    setPx(parts.head, 15, 4, outline);
    setPx(parts.head, 14, 3, outline);
  } else if (cfg.headgear === 'visor') {
    fillRect(parts.head, 10, 8, 5, 2, '#0f172a');
    fillRect(parts.head, 10, 8, 4, 1, eyes);
    setPx(parts.head, 10, 9, shadeColor(eyes, -0.2));
    setPx(parts.head, 13, 9, shadeColor(eyes, -0.2));
    if (cfg.species === 'robot') {
      setPx(parts.head, 9, 4, outline);
      setPx(parts.head, 9, 5, eyes);
    }
  }

  if (cfg.weapon === 'sword') {
    const blade = weapon;
    const bladeHi = shadeColor(blade, 0.35);
    setPx(parts.weapon, 16, 15, '#78350f');
    setPx(parts.weapon, 15, 14, secondary);
    setPx(parts.weapon, 16, 14, secondary);
    setPx(parts.weapon, 17, 14, secondary);
    for (let i = 1; i <= 5; i++) {
      const bx = 16 + i;
      const by = 14 - i;
      setPx(parts.weapon, bx, by, i % 2 === 0 ? bladeHi : blade);
      setPx(parts.weapon, bx - 1, by, outline);
      setPx(parts.weapon, bx + 1, by, outline);
      setPx(parts.weapon, bx, by - 1, outline);
    }
  } else if (cfg.weapon === 'staff') {
    for (let y = 8; y <= 17; y++) {
      setPx(parts.weapon, 17, y, '#78350f');
      setPx(parts.weapon, 16, y, outline);
      setPx(parts.weapon, 18, y, outline);
    }
    fillRect(parts.weapon, 16, 6, 3, 2, weapon);
    setPx(parts.weapon, 17, 6, '#ffffff');
    setPx(parts.weapon, 17, 5, outline);
    setPx(parts.weapon, 15, 6, outline);
    setPx(parts.weapon, 19, 6, outline);
  } else if (cfg.weapon === 'axe') {
    for (let i = 0; i <= 5; i++) {
      setPx(parts.weapon, 16 + Math.floor(i / 2), 15 - i, '#78350f');
    }
    fillRect(parts.weapon, 18, 8, 3, 4, weapon);
    setPx(parts.weapon, 20, 9, '#ffffff');
    setPx(parts.weapon, 21, 9, outline);
    setPx(parts.weapon, 21, 10, outline);
    setPx(parts.weapon, 19, 7, outline);
    setPx(parts.weapon, 20, 7, outline);
  } else if (cfg.weapon === 'dagger') {
    setPx(parts.weapon, 16, 15, '#78350f');
    setPx(parts.weapon, 17, 14, secondary);
    setPx(parts.weapon, 18, 13, weapon);
    setPx(parts.weapon, 19, 12, '#ffffff');
    setPx(parts.weapon, 20, 11, outline);
    setPx(parts.weapon, 18, 12, outline);
    setPx(parts.weapon, 19, 13, outline);
  } else if (cfg.weapon === 'bow') {
    for (let y = 10; y <= 18; y++) {
      setPx(parts.weapon, 16, y, '#cbd5e1');
    }
    setPx(parts.weapon, 17, 10, '#92400e');
    setPx(parts.weapon, 18, 11, '#92400e');
    setPx(parts.weapon, 19, 12, '#92400e');
    setPx(parts.weapon, 19, 13, '#92400e');
    setPx(parts.weapon, 19, 14, '#92400e');
    setPx(parts.weapon, 19, 15, '#92400e');
    setPx(parts.weapon, 18, 16, '#92400e');
    setPx(parts.weapon, 17, 17, '#92400e');
    setPx(parts.weapon, 17, 18, '#92400e');
  } else if (cfg.weapon === 'blaster') {
    setPx(parts.weapon, 16, 15, '#334155');
    fillRect(parts.weapon, 16, 13, 5, 2, '#475569');
    setPx(parts.weapon, 20, 13, weapon);
    setPx(parts.weapon, 18, 13, '#e2e8f0');
    fillRect(parts.weapon, 16, 12, 5, 1, outline);
  }

  return parts;
}

export function generateCharacterByPrompt(prompt: string, seedOffset = 0): CharacterParts {
  const config = parseDescriptionToConfig(prompt, seedOffset);
  return buildCharacterFromConfig(config);
}

export async function generateConfigWithAI(
  prompt: string,
  apiKey: string,
  baseUrl: string,
  model: string
): Promise<CharacterConfig> {
  const systemPrompt = `You design 24x24 pixel-art RPG characters. Reply ONLY with valid JSON matching this schema:
{
  "species": "human" | "goblin" | "skeleton" | "robot" | "cat",
  "archetype": "knight" | "mage" | "rogue" | "warrior" | "casual",
  "headgear": "none" | "hair_short" | "hair_long" | "mohawk" | "helmet" | "wizard_hat" | "hood" | "crown" | "horns" | "visor",
  "weapon": "none" | "sword" | "staff" | "axe" | "dagger" | "bow" | "blaster",
  "hasCape": boolean,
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
    "outline": "#14111c"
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
  if (!jsonMatch) {
    throw new Error('Не удалось извлечь JSON из ответа AI');
  }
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
