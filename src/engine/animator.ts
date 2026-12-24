import {
  AnimationMap,
  CharacterParts,
  PART_ORDER,
  PartName,
  PixelGrid,
  ViewAngle,
  getGridSize,
} from '../types/pixel';
import { createEmptyGrid } from './generator';

interface PartTransform {
  dx?: number;
  dy?: number;
  angleDeg?: number;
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
  const px = transform.pivotX ?? Math.round(size * 0.5);
  const py = transform.pivotY ?? Math.round(size * 0.54);

  if (transform.angleDeg && Math.abs(transform.angleDeg) > 0.1) {
    const rad = (transform.angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const rx = x - dx - px;
        const ry = y - dy - py;
        const sx = Math.round(px + rx * cos + ry * sin);
        const sy = Math.round(py - rx * sin + ry * cos);
        if (sx >= 0 && sx < size && sy >= 0 && sy < size) {
          const color = source[sy * size + sx];
          if (color) target[y * size + x] = color;
        }
      }
    }
    return;
  }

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

function drawSlashArc(
  grid: PixelGrid,
  size: number,
  bright: boolean,
  facingLeft = false
): void {
  const core = bright ? '#ffffff' : '#bae6fd';
  const glow = bright ? '#38bdf8' : '#0284c7';

  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const angle = -Math.PI * 0.36 + t * Math.PI * 0.74;
    const cxRaw = Math.round(size * 0.72 + Math.cos(angle) * (size * 0.22));
    const cx = facingLeft ? size - 1 - cxRaw : cxRaw;
    const cy = Math.round(size * 0.5 + Math.sin(angle) * (size * 0.24));
    const col = i > 4 && i < 20 ? core : glow;
    const thick = size >= 64 ? 2 : 1;
    for (let dy = 0; dy < thick; dy++) {
      for (let dx = 0; dx < thick; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
          grid[ny * size + nx] = dx === 0 ? col : glow;
        }
      }
    }
  }
}

function generateFlatSpriteAnimations(
  parts: CharacterParts,
  size: number,
  view: ViewAngle
): AnimationMap {
  const k = Math.max(1, Math.round(size / 40));
  const hipY = Math.round(size * 0.6);
  const leftHipX = Math.round(size * 0.42);
  const rightHipX = Math.round(size * 0.58);
  const waistX = Math.round(size * 0.5);
  const waistY = Math.round(size * 0.56);
  const dir = view === 'left' ? -1 : 1;

  const idle: PixelGrid[] = [
    flattenParts(parts, {}),
    flattenParts(parts, { head: { dy: k }, torso: { dy: Math.max(1, Math.floor(k * 0.6)) } }),
    flattenParts(parts, { head: { dy: k }, torso: { dy: k } }),
    flattenParts(parts, { head: { dy: 1 }, torso: { dy: 1 } }),
  ];

  const walk: PixelGrid[] = [
    flattenParts(parts, {
      leftLeg: { angleDeg: 14 * dir, pivotX: leftHipX, pivotY: hipY },
      rightLeg: { angleDeg: -14 * dir, pivotX: rightHipX, pivotY: hipY },
      head: { dy: k, angleDeg: 2 * dir, pivotX: waistX, pivotY: waistY },
      torso: { dy: k, angleDeg: 2 * dir, pivotX: waistX, pivotY: waistY },
    }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      leftLeg: { dy: -k },
      rightLeg: { dy: -k },
    }),
    flattenParts(parts, {
      leftLeg: { angleDeg: -14 * dir, pivotX: leftHipX, pivotY: hipY },
      rightLeg: { angleDeg: 14 * dir, pivotX: rightHipX, pivotY: hipY },
      head: { dy: k, angleDeg: -2 * dir, pivotX: waistX, pivotY: waistY },
      torso: { dy: k, angleDeg: -2 * dir, pivotX: waistX, pivotY: waistY },
    }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      leftLeg: { dy: -k },
      rightLeg: { dy: -k },
    }),
  ];

  const strike = flattenParts(parts, {
    head: { dx: 2 * k * dir, dy: k, angleDeg: 6 * dir, pivotX: waistX, pivotY: waistY },
    torso: { dx: 2 * k * dir, dy: k, angleDeg: 6 * dir, pivotX: waistX, pivotY: waistY },
    leftLeg: { dx: k * dir },
    rightLeg: { dx: 2 * k * dir },
  });
  drawSlashArc(strike, size, true, view === 'left');

  const follow = flattenParts(parts, {
    head: { dx: k * dir },
    torso: { dx: k * dir },
    leftLeg: { dx: k * dir },
    rightLeg: { dx: k * dir },
  });
  drawSlashArc(follow, size, false, view === 'left');

  const attack: PixelGrid[] = [
    flattenParts(parts, {
      head: { dx: -k * dir, angleDeg: -5 * dir, pivotX: waistX, pivotY: waistY },
      torso: { dx: -k * dir, angleDeg: -5 * dir, pivotX: waistX, pivotY: waistY },
      leftLeg: { dx: -k * dir },
      rightLeg: { dx: -k * dir },
    }),
    strike,
    follow,
    flattenParts(parts, {}),
  ];

  const jump: PixelGrid[] = [
    flattenParts(parts, { head: { dy: k }, torso: { dy: k } }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      leftLeg: { dy: -2 * k, angleDeg: 10 * dir, pivotX: leftHipX, pivotY: hipY },
      rightLeg: { dy: -2 * k, angleDeg: -10 * dir, pivotX: rightHipX, pivotY: hipY },
    }),
    flattenParts(parts, {
      head: { dy: -2 * k },
      torso: { dy: -2 * k },
      leftLeg: { dy: -3 * k, angleDeg: 14 * dir, pivotX: leftHipX, pivotY: hipY },
      rightLeg: { dy: -3 * k, angleDeg: -14 * dir, pivotX: rightHipX, pivotY: hipY },
    }),
    flattenParts(parts, { head: { dy: k }, torso: { dy: k } }),
  ];

  return { idle, walk, attack, jump };
}

export function generateAnimations(parts: CharacterParts, view: ViewAngle = 'front'): AnimationMap {
  const size = getGridSize(parts.head);

  const isFlatSprite =
    parts.frontArm.every((c) => !c) && parts.backArm.every((c) => !c);
  if (isFlatSprite) {
    return generateFlatSpriteAnimations(parts, size, view);
  }

  const k = size >= 64 ? 2 : 1;
  const isSide = view === 'right' || view === 'left';
  const dir = view === 'left' ? -1 : 1;

  const hipX = Math.round(size * 0.5);
  const hipY = Math.round(size * 0.55);
  const shoulderX = Math.round(size * 0.5);
  const shoulderY = Math.round(size * 0.28);
  const pivotX = view === 'left' ? size - 1 - (size >= 64 ? 43 : 16) : size >= 64 ? 43 : 16;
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
      cape: { dx: -k * dir, dy: k },
    }),
    flattenParts(parts, { cape: { dx: -k * dir } }),
  ];

  const walk: PixelGrid[] = isSide
    ? [
        flattenParts(parts, {
          leftLeg: { angleDeg: 18 * dir, pivotX: hipX, pivotY: hipY },
          rightLeg: { angleDeg: -18 * dir, pivotX: hipX, pivotY: hipY },
          frontArm: { angleDeg: -16 * dir, pivotX: shoulderX, pivotY: shoulderY },
          backArm: { angleDeg: 16 * dir, pivotX: shoulderX, pivotY: shoulderY },
          weapon: { dx: 2 * k * dir, dy: k },
          cape: { dx: -2 * k * dir },
          head: { dy: k },
          torso: { dy: k },
        }),
        flattenParts(parts, {
          head: { dy: -k },
          torso: { dy: -k },
          frontArm: { dy: -k },
          backArm: { dy: -k },
          weapon: { dy: -k },
          cape: { dx: -2 * k * dir, dy: -k },
        }),
        flattenParts(parts, {
          leftLeg: { angleDeg: -18 * dir, pivotX: hipX, pivotY: hipY },
          rightLeg: { angleDeg: 18 * dir, pivotX: hipX, pivotY: hipY },
          frontArm: { angleDeg: 16 * dir, pivotX: shoulderX, pivotY: shoulderY },
          backArm: { angleDeg: -16 * dir, pivotX: shoulderX, pivotY: shoulderY },
          weapon: { dx: -k * dir, dy: k },
          cape: { dx: -k * dir },
          head: { dy: k },
          torso: { dy: k },
        }),
        flattenParts(parts, {
          head: { dy: -k },
          torso: { dy: -k },
          frontArm: { dy: -k },
          backArm: { dy: -k },
          weapon: { dy: -k },
          cape: { dx: -2 * k * dir, dy: -k },
        }),
      ]
    : [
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
    head: { dx: 2 * k * dir },
    torso: { dx: 2 * k * dir },
    frontArm: { dx: k * dir },
    backArm: { dx: 2 * k * dir },
    rightLeg: { dx: 2 * k * dir },
    leftLeg: { dx: 0 },
    cape: { dx: -k * dir },
    weapon: { dx: 2 * k * dir, rotate90: view === 'left' ? 'ccw' : 'cw', pivotX, pivotY },
  });
  drawSlashArc(attackStrike, size, true, view === 'left');

  const attackFollow = flattenParts(parts, {
    head: { dx: k * dir },
    torso: { dx: k * dir },
    frontArm: { dx: k * dir },
    backArm: { dx: k * dir },
    rightLeg: { dx: k * dir },
    cape: { dx: -k * dir },
    weapon: { dx: k * dir, dy: k, rotate90: view === 'left' ? 'ccw' : 'cw', pivotX, pivotY },
  });
  drawSlashArc(attackFollow, size, false, view === 'left');

  const attack: PixelGrid[] = [
    flattenParts(parts, {
      head: { dx: -k * dir },
      torso: { dx: -k * dir },
      frontArm: { dx: -k * dir },
      backArm: { dx: -k * dir },
      leftLeg: { dx: -k * dir },
      cape: { dx: -k * dir },
      weapon: { dx: -k * dir, rotate90: view === 'left' ? 'cw' : 'ccw', pivotX, pivotY },
    }),
    attackStrike,
    attackFollow,
    flattenParts(parts, { cape: { dx: -k * dir } }),
  ];

  const jump: PixelGrid[] = [
    flattenParts(parts, {
      head: { dy: k },
      torso: { dy: k },
      frontArm: { dy: k },
      backArm: { dy: k },
      weapon: { dy: k },
      cape: { dx: -k * dir, dy: k },
    }),
    flattenParts(parts, {
      head: { dy: -k },
      torso: { dy: -k },
      frontArm: { dy: -2 * k },
      backArm: { dy: -k },
      weapon: { dy: -k },
      leftLeg: { dy: -2 * k },
      rightLeg: { dy: -k },
      cape: { dx: -k * dir },
    }),
    flattenParts(parts, {
      head: { dy: -2 * k },
      torso: { dy: -2 * k },
      frontArm: { dy: -3 * k },
      backArm: { dy: -2 * k },
      weapon: { dy: -2 * k },
      leftLeg: { dy: -3 * k },
      rightLeg: { dy: -3 * k },
      cape: { dx: -k * dir, dy: -k },
    }),
    flattenParts(parts, {
      head: { dy: k },
      torso: { dy: k },
      frontArm: { dy: k },
      backArm: { dy: k },
      weapon: { dy: k },
      cape: { dx: -k * dir, dy: k },
    }),
  ];

  return { idle, walk, attack, jump };
}
