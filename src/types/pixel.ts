export type GridSize = 24 | 64;

export type GenerationFormat = 'rpg64' | 'retro24' | 'image' | 'ai_horde';

/** Flat array of length size*size: null = transparent, string = hex (#rrggbb) */
export type PixelGrid = (string | null)[];

export function getGridSize(grid: PixelGrid): number {
  const s = Math.round(Math.sqrt(grid.length));
  return s > 0 ? s : 24;
}

export type PartName =
  | 'cape'
  | 'backArm'
  | 'leftLeg'
  | 'rightLeg'
  | 'torso'
  | 'head'
  | 'frontArm'
  | 'weapon';

export const PART_ORDER: PartName[] = [
  'cape',
  'backArm',
  'leftLeg',
  'rightLeg',
  'torso',
  'head',
  'frontArm',
  'weapon',
];

export const PART_LABELS: Record<PartName, string> = {
  head: 'Голова',
  torso: 'Торс',
  cape: 'Плащ / Хвост / Крылья',
  weapon: 'Оружие',
  frontArm: 'Передняя рука',
  backArm: 'Задняя рука',
  leftLeg: 'Левая нога',
  rightLeg: 'Правая нога',
};

export type CharacterParts = Record<PartName, PixelGrid>;

export type AnimationType = 'idle' | 'walk' | 'attack' | 'jump';

export const ANIMATION_LABELS: Record<AnimationType, string> = {
  idle: 'Покой',
  walk: 'Ходьба',
  attack: 'Атака',
  jump: 'Прыжок',
};

export type AnimationMap = Record<AnimationType, PixelGrid[]>;

export type ToolType = 'pencil' | 'eraser' | 'fill' | 'picker';

export type EditMode = 'rig' | 'frame';

export interface CharacterConfig {
  species: 'human' | 'goblin' | 'skeleton' | 'robot' | 'cat' | 'demon';
  archetype: 'knight' | 'mage' | 'rogue' | 'warrior' | 'casual';
  headgear:
    | 'none'
    | 'hair_short'
    | 'hair_long'
    | 'mohawk'
    | 'helmet'
    | 'wizard_hat'
    | 'hood'
    | 'crown'
    | 'horns'
    | 'visor';
  weapon: 'none' | 'sword' | 'staff' | 'axe' | 'dagger' | 'bow' | 'blaster' | 'whip';
  hasCape: boolean;
  hasTail: boolean;
  hasWings: boolean;
  hasShield: boolean;
  colors: {
    skin: string;
    primary: string;
    secondary: string;
    hair: string;
    cape: string;
    weapon: string;
    eyes: string;
    outline: string;
  };
}
