export type GridSize = 24 | 64 | 96 | 128;

export type GenerationFormat = 'rpg64' | 'retro24' | 'image' | 'ai_horde';

export type ViewAngle = 'front' | 'right' | 'left' | 'back';

export const VIEW_ORDER: ViewAngle[] = ['front', 'right', 'left', 'back'];

export const VIEW_LABELS: Record<ViewAngle, string> = {
  front: 'Спереди',
  right: 'Профиль →',
  left: 'Профиль ←',
  back: 'Спина',
};

export type PixelGrid = (string | null)[];

export function getGridSize(grid: PixelGrid): number {
  const s = Math.round(Math.sqrt(grid.length));
  return s > 0 ? s : 64;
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

export type ViewPartsMap = Record<ViewAngle, CharacterParts>;

export type AnimationType = 'idle' | 'walk' | 'attack' | 'jump';

export const ANIMATION_LABELS: Record<AnimationType, string> = {
  idle: 'Покой',
  walk: 'Ходьба',
  attack: 'Атака',
  jump: 'Прыжок',
};

export type AnimationMap = Record<AnimationType, PixelGrid[]>;

export type ViewAnimationsMap = Record<ViewAngle, AnimationMap>;

export type JointId =
  | 'pelvis'
  | 'chest'
  | 'head'
  | 'lShoulder'
  | 'lElbow'
  | 'lHand'
  | 'rShoulder'
  | 'rElbow'
  | 'rHand'
  | 'lHip'
  | 'lKnee'
  | 'lFoot'
  | 'rHip'
  | 'rKnee'
  | 'rFoot';

export interface Point2D {
  x: number;
  y: number;
}

export type SkeletonPose = Record<JointId, Point2D>;

export type ViewSkeletonMap = Record<ViewAngle, SkeletonPose | null>;

export type ToolType = 'pencil' | 'eraser' | 'fill' | 'picker';

export type EditMode = 'rig' | 'skeleton' | 'frame';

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
