import {
  AnimationMap,
  CharacterParts,
  PART_ORDER,
  PartName,
  PixelGrid,
  getGridSize,
} from '../types/pixel';
import { createEmptyGrid } from './generator';

interface PartTransform {
  dx?: number;
  dy?: number;
  rotate90?: 'cw' | 'ccw';
  pivotX?: number;
  pivotY?: number;
}

type FrameRig = Partial<Record<PartName, PartTransform>>;

function stampPart(
  target: PixelGrid,
  source: PixelGrid,
  size: number,
  transform: PartTransform = {}
): void {
  const dx = transform.dx ?? 0;
  const dy = transform.dy ?? 0;
  const px = transform.pivotX ?? Math.round(size * 0.67);
  const py = transform.pivotY ?? Math.round(size * 0.54);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const color = source[y * size + x];
      if (!color) continue;

      let rx = x;
      let ry = y;
      if (transform.rotate90 === 'cw') {
        rx = px - (y - py);
        ry = py + (x - px);
      } else if (transform.rotate90 === 'ccw') {
        rx = px + (y - py);
        ry = py - (x - px);
      }

      const nx = rx + dx;
      const ny = ry + dy;
      if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
        target[ny * size + nx] = color;
      }
    }
  }
}

export function flattenParts(parts: CharacterParts, rig: FrameRig = {}): PixelGrid {
  const size = getGridSize(parts.head);
  const grid = createEmptyGrid(size);
  for (const partName of PART_ORDER) {
    stampPart(grid, parts[partName], size, rig[partName]);
  }
  return grid;
}

function drawSlashArc(grid: PixelGrid, size: number, bright: boolean): void {
  const core = bright ? '#ffffff' : '#bae6fd';
  const glow = bright ? '#38bdf8' : '#0284c7';

  if (size <= 24) {
    const arcCoords: Array<[number, number, string]> = [
      [19, 9, glow],
      [20, 10, core],
      [21, 11, core],
      [22, 12, core],
      [22, 13, core],
      [22, 14, core],
      [22, 15, core],
      [21, 16, core],
      [20, 17, glow],
      [19, 18, glow],
    ];
    for (const [x, y, c] of arcCoords) {
      if (x >= 0 && x < size && y >= 0 && y < size) grid[y * size + x] = c;
    }
    return;
  }

  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const angle = -Math.PI * 0.36 + t * Math.PI * 0.74;
    const cx = Math.round(size * 0.72 + Math.cos(angle) * (size * 0.22));
    const cy = Math.round(size * 0.5 + Math.sin(angle) * (size * 0.24));
    const col = i > 4 && i < 22 ? core : glow;
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
          grid[ny * size + nx] = dx === 0 ? col : glow;
        }
      }
    }
  }
}

function generateFlatSpriteAnimations(parts: CharacterParts, size: number): AnimationMap {
  const k = size >= 64 ? 2 : 1;

  // 1. Idle: smooth breathing overlap (downward into torso/hips -> zero gaps!)
  const idle: PixelGrid[] = [
    flattenParts(parts, {}),
    flattenParts(parts, { head: { dy: k }, torso: { dy: 1 } }),
    flattenParts(parts, { head: { dy: k }, torso: { dy: k } }),
    flattenParts(parts, { head: { dy: 1 }, torso: { dy: 1 } }),
  ];

  // 2. Walk: alternating leg lifts UP into torso overlap + gentle body bounce
  const walk: PixelGrid[] = [
    flattenParts(parts, { leftLeg: { dy: -k }, head: { dy: 1 }, torso: { dy: 1 } }),
    flattenParts(parts, {
      head: { dy: -1 },
      torso: { dy: -1 },
      leftLeg: { dy: -1 },
      rightLeg: { dy: -1 },
    }),
    flattenParts(parts, { rightLeg: { dy: -k }, head: { dy: 1 }, torso: { dy: 1 } }),
    flattenParts(parts, {
      head: { dy: -1 },
      torso: { dy: -1 },
      leftLeg: { dy: -1 },
      rightLeg: { dy: -1 },
    }),
  ];

  // 3. Attack: unified windup -> punchy forward lunge + clean outer slash
  const strike = flattenParts(parts, {
    head: { dx: 2 * k, dy: 1 },
    torso: { dx: 2 * k, dy: 1 },
    leftLeg: { dx: k },
    rightLeg: { dx: 2 * k },
  });
  drawSlashArc(strike, size, true);

  const follow = flattenParts(parts, {
    head: { dx: k },
    torso: { dx: k },
    leftLeg: { dx: k },
    rightLeg: { dx: k },
  });
  drawSlashArc(follow, size, false);

  const attack: PixelGrid[] = [
    flattenParts(parts, {
      head: { dx: -k },
      torso: { dx: -k },
      leftLeg: { dx: -k },
      rightLeg: { dx: -k },
    }),
    strike,
    follow,
    flattenParts(parts, {}),
  ];

  // 4. Jump: crouch -> rise -> apex -> land
  const jump: PixelGrid[] = [
    flattenParts(parts, { head: { dy: k }, torso: { dy: k } }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      leftLeg: { dy: -2 * k },
      rightLeg: { dy: -2 * k },
    }),
    flattenParts(parts, {
      head: { dy: -2 * k },
      torso: { dy: -2 * k },
      leftLeg: { dy: -3 * k },
      rightLeg: { dy: -3 * k },
    }),
    flattenParts(parts, { head: { dy: k }, torso: { dy: k } }),
  ];

  return { idle, walk, attack, jump };
}

export function generateAnimations(parts: CharacterParts): AnimationMap {
  const size = getGridSize(parts.head);

  // Imported images leave frontArm & backArm empty -> use tear-free sprite animation
  const isFlatSprite =
    parts.frontArm.every((c) => !c) && parts.backArm.every((c) => !c);
  if (isFlatSprite) {
    return generateFlatSpriteAnimations(parts, size);
  }

  const k = size >= 64 ? 2 : 1;
  const pivotX = size >= 64 ? 43 : 16;
  const pivotY = size >= 64 ? 34 : 15;

  const idle: PixelGrid[] = [
    flattenParts(parts, {}),
    flattenParts(parts, {
      head: { dy: k },
      torso: { dy: k },
      frontArm: { dy: k },
      backArm: { dy: k },
      weapon: { dy: k },
      cape: { dy: k },
    }),
    flattenParts(parts, {
      head: { dy: k },
      torso: { dy: k },
      frontArm: { dy: k },
      backArm: { dy: k },
      weapon: { dy: k },
      cape: { dx: -k, dy: k },
    }),
    flattenParts(parts, {
      cape: { dx: -k },
    }),
  ];

  const walk: PixelGrid[] = [
    flattenParts(parts, {
      leftLeg: { dx: -k, dy: 0 },
      rightLeg: { dx: 2 * k, dy: -k },
      frontArm: { dx: k, dy: 0 },
      backArm: { dx: -k, dy: 0 },
      weapon: { dx: -k, dy: 0 },
      cape: { dx: -k, dy: 0 },
    }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      frontArm: { dy: -k },
      backArm: { dy: -k },
      weapon: { dy: -k },
      cape: { dx: -2 * k, dy: -k },
      rightLeg: { dy: -k },
    }),
    flattenParts(parts, {
      leftLeg: { dx: 2 * k, dy: -k },
      rightLeg: { dx: -k, dy: 0 },
      frontArm: { dx: -k, dy: 0 },
      backArm: { dx: k, dy: 0 },
      weapon: { dx: k, dy: 0 },
      cape: { dx: -k, dy: 0 },
    }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      frontArm: { dy: -k },
      backArm: { dy: -k },
      weapon: { dy: -k },
      cape: { dx: -2 * k, dy: -k },
      leftLeg: { dy: -k },
    }),
  ];

  const attackStrike = flattenParts(parts, {
    head: { dx: 2 * k },
    torso: { dx: 2 * k },
    frontArm: { dx: k },
    backArm: { dx: 2 * k },
    rightLeg: { dx: 2 * k },
    leftLeg: { dx: 0 },
    cape: { dx: -k },
    weapon: { dx: 2 * k, rotate90: 'cw', pivotX, pivotY },
  });
  drawSlashArc(attackStrike, size, true);

  const attackFollow = flattenParts(parts, {
    head: { dx: k },
    torso: { dx: k },
    frontArm: { dx: k },
    backArm: { dx: k },
    rightLeg: { dx: k },
    cape: { dx: -k },
    weapon: { dx: k, dy: k, rotate90: 'cw', pivotX, pivotY },
  });
  drawSlashArc(attackFollow, size, false);

  const attack: PixelGrid[] = [
    flattenParts(parts, {
      head: { dx: -k },
      torso: { dx: -k },
      frontArm: { dx: -k },
      backArm: { dx: -k },
      leftLeg: { dx: -k },
      cape: { dx: -k },
      weapon: { dx: -k, rotate90: 'ccw', pivotX, pivotY },
    }),
    attackStrike,
    attackFollow,
    flattenParts(parts, {
      cape: { dx: -k },
    }),
  ];

  const jump: PixelGrid[] = [
    flattenParts(parts, {
      head: { dy: k },
      torso: { dy: k },
      frontArm: { dy: k },
      backArm: { dy: k },
      weapon: { dy: k },
      cape: { dx: -k, dy: k },
    }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      frontArm: { dy: -2 * k },
      backArm: { dy: -k },
      weapon: { dy: -k },
      leftLeg: { dy: -2 * k },
      rightLeg: { dy: -k },
      cape: { dx: -k },
    }),
    flattenParts(parts, {
      head: { dy: -2 * k },
      torso: { dy: -2 * k },
      frontArm: { dy: -3 * k },
      backArm: { dy: -2 * k },
      weapon: { dy: -2 * k },
      leftLeg: { dy: -3 * k },
      rightLeg: { dy: -3 * k },
      cape: { dx: -k, dy: -k },
    }),
    flattenParts(parts, {
      head: { dy: k },
      torso: { dy: k },
      frontArm: { dy: k },
      backArm: { dy: k },
      weapon: { dy: k },
      cape: { dx: -k, dy: k },
    }),
  ];

  return { idle, walk, attack, jump };
}
