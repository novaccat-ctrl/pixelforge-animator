import {
  AnimationMap,
  CharacterParts,
  GRID_SIZE,
  PART_ORDER,
  PartName,
  PixelGrid,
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
  transform: PartTransform = {}
): void {
  const dx = transform.dx ?? 0;
  const dy = transform.dy ?? 0;
  const px = transform.pivotX ?? 16;
  const py = transform.pivotY ?? 15;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const color = source[y * GRID_SIZE + x];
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
      if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
        target[ny * GRID_SIZE + nx] = color;
      }
    }
  }
}

export function flattenParts(parts: CharacterParts, rig: FrameRig = {}): PixelGrid {
  const grid = createEmptyGrid();
  for (const partName of PART_ORDER) {
    stampPart(grid, parts[partName], rig[partName]);
  }
  return grid;
}

function drawSlashArc(grid: PixelGrid, bright: boolean): void {
  const core = bright ? '#ffffff' : '#bae6fd';
  const glow = bright ? '#38bdf8' : '#0284c7';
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
    [21, 12, glow],
    [21, 13, glow],
    [21, 14, glow],
  ];
  for (const [x, y, c] of arcCoords) {
    if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
      grid[y * GRID_SIZE + x] = c;
    }
  }
}

export function generateAnimations(parts: CharacterParts): AnimationMap {
  const idle: PixelGrid[] = [
    flattenParts(parts, {}),
    flattenParts(parts, {
      head: { dy: 1 },
      torso: { dy: 1 },
      frontArm: { dy: 1 },
      backArm: { dy: 1 },
      weapon: { dy: 1 },
      cape: { dy: 1 },
    }),
    flattenParts(parts, {
      head: { dy: 1 },
      torso: { dy: 1 },
      frontArm: { dy: 1 },
      backArm: { dy: 1 },
      weapon: { dy: 1 },
      cape: { dx: -1, dy: 1 },
    }),
    flattenParts(parts, {
      cape: { dx: -1 },
    }),
  ];

  const walk: PixelGrid[] = [
    flattenParts(parts, {
      leftLeg: { dx: -1, dy: 0 },
      rightLeg: { dx: 2, dy: -1 },
      frontArm: { dx: 1, dy: 0 },
      backArm: { dx: -1, dy: 0 },
      weapon: { dx: -1, dy: 0 },
      cape: { dx: -1, dy: 0 },
    }),
    flattenParts(parts, {
      head: { dy: -1 },
      torso: { dy: -1 },
      frontArm: { dy: -1 },
      backArm: { dy: -1 },
      weapon: { dy: -1 },
      cape: { dx: -2, dy: -1 },
      rightLeg: { dy: -1 },
    }),
    flattenParts(parts, {
      leftLeg: { dx: 2, dy: -1 },
      rightLeg: { dx: -1, dy: 0 },
      frontArm: { dx: -1, dy: 0 },
      backArm: { dx: 1, dy: 0 },
      weapon: { dx: 1, dy: 0 },
      cape: { dx: -1, dy: 0 },
    }),
    flattenParts(parts, {
      head: { dy: -1 },
      torso: { dy: -1 },
      frontArm: { dy: -1 },
      backArm: { dy: -1 },
      weapon: { dy: -1 },
      cape: { dx: -2, dy: -1 },
      leftLeg: { dy: -1 },
    }),
  ];

  const attackStrike = flattenParts(parts, {
    head: { dx: 2 },
    torso: { dx: 2 },
    frontArm: { dx: 1 },
    backArm: { dx: 2 },
    rightLeg: { dx: 2 },
    leftLeg: { dx: 0 },
    cape: { dx: -1 },
    weapon: { dx: 2, rotate90: 'cw', pivotX: 16, pivotY: 15 },
  });
  drawSlashArc(attackStrike, true);

  const attackFollow = flattenParts(parts, {
    head: { dx: 1 },
    torso: { dx: 1 },
    frontArm: { dx: 1 },
    backArm: { dx: 1 },
    rightLeg: { dx: 1 },
    cape: { dx: -1 },
    weapon: { dx: 1, dy: 1, rotate90: 'cw', pivotX: 16, pivotY: 15 },
  });
  drawSlashArc(attackFollow, false);

  const attack: PixelGrid[] = [
    flattenParts(parts, {
      head: { dx: -1 },
      torso: { dx: -1 },
      frontArm: { dx: -1 },
      backArm: { dx: -1 },
      leftLeg: { dx: -1 },
      cape: { dx: -1 },
      weapon: { dx: -1, rotate90: 'ccw', pivotX: 16, pivotY: 15 },
    }),
    attackStrike,
    attackFollow,
    flattenParts(parts, {
      cape: { dx: -1 },
    }),
  ];

  const jump: PixelGrid[] = [
    flattenParts(parts, {
      head: { dy: 1 },
      torso: { dy: 1 },
      frontArm: { dy: 1 },
      backArm: { dy: 1 },
      weapon: { dy: 1 },
      cape: { dx: -1, dy: 1 },
    }),
    flattenParts(parts, {
      head: { dy: -1 },
      torso: { dy: -1 },
      frontArm: { dy: -2 },
      backArm: { dy: -1 },
      weapon: { dy: -1 },
      leftLeg: { dy: -2 },
      rightLeg: { dy: -1 },
      cape: { dx: -1 },
    }),
    flattenParts(parts, {
      head: { dy: -2 },
      torso: { dy: -2 },
      frontArm: { dy: -3 },
      backArm: { dy: -2 },
      weapon: { dy: -2 },
      leftLeg: { dy: -3 },
      rightLeg: { dy: -3 },
      cape: { dx: -1, dy: -1 },
    }),
    flattenParts(parts, {
      head: { dy: 1 },
      torso: { dy: 1 },
      frontArm: { dy: 1 },
      backArm: { dy: 1 },
      weapon: { dy: 1 },
      cape: { dx: -1, dy: 1 },
    }),
  ];

  return { idle, walk, attack, jump };
}
