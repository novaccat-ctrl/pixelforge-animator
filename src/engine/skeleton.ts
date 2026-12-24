import { GridSize, JointId, PixelGrid, SkeletonPose, ViewAngle } from '../types/pixel';

export const JOINT_LABELS: Record<JointId, string> = {
  pelvis: 'Таз (центр)',
  chest: 'Грудь',
  head: 'Голова',
  lShoulder: 'Л. плечо',
  lElbow: 'Л. локоть',
  lHand: 'Л. кисть',
  rShoulder: 'П. плечо',
  rElbow: 'П. локоть',
  rHand: 'П. кисть',
  lHip: 'Л. бедро',
  lKnee: 'Л. колено',
  lFoot: 'Л. стопа',
  rHip: 'П. бедро',
  rKnee: 'П. колено',
  rFoot: 'П. стопа',
};

export interface BoneDef {
  id: number;
  start: JointId;
  end: JointId;
  parent: number;
  color: string;
}

export const BONE_DEFS: BoneDef[] = [
  { id: 0, start: 'pelvis', end: 'chest', parent: -1, color: '#f59e0b' },
  { id: 1, start: 'chest', end: 'head', parent: 0, color: '#fbbf24' },
  { id: 2, start: 'lShoulder', end: 'lElbow', parent: 0, color: '#38bdf8' },
  { id: 3, start: 'lElbow', end: 'lHand', parent: 2, color: '#0ea5e9' },
  { id: 4, start: 'rShoulder', end: 'rElbow', parent: 0, color: '#f472b6' },
  { id: 5, start: 'rElbow', end: 'rHand', parent: 4, color: '#ec4899' },
  { id: 6, start: 'lHip', end: 'lKnee', parent: 0, color: '#34d399' },
  { id: 7, start: 'lKnee', end: 'lFoot', parent: 6, color: '#10b981' },
  { id: 8, start: 'rHip', end: 'rKnee', parent: 0, color: '#a78bfa' },
  { id: 9, start: 'rKnee', end: 'rFoot', parent: 8, color: '#8b5cf6' },
];

const DRAW_ORDER = [4, 5, 8, 9, 0, 1, 6, 7, 2, 3];

export function cloneSkeleton(skel: SkeletonPose): SkeletonPose {
  const copy = {} as SkeletonPose;
  (Object.keys(skel) as JointId[]).forEach((k) => {
    copy[k] = { x: skel[k].x, y: skel[k].y };
  });
  return copy;
}

export function createAutoSkeleton(
  grid: PixelGrid,
  size: number,
  view: ViewAngle = 'front'
): SkeletonPose {
  let minX = size;
  let minY = size;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (grid[y * size + x]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    minX = Math.round(size * 0.25);
    maxX = Math.round(size * 0.75);
    minY = Math.round(size * 0.1);
    maxY = Math.round(size * 0.94);
  }

  const w = Math.max(10, maxX - minX);
  const h = Math.max(16, maxY - minY);
  const cx = (minX + maxX) / 2;

  if (view === 'right' || view === 'left') {
    const dir = view === 'left' ? -1 : 1;
    return {
      head: { x: cx + dir * w * 0.04, y: minY + h * 0.11 },
      chest: { x: cx, y: minY + h * 0.28 },
      pelvis: { x: cx, y: minY + h * 0.5 },
      lShoulder: { x: cx - dir * w * 0.06, y: minY + h * 0.29 },
      lElbow: { x: cx - dir * w * 0.1, y: minY + h * 0.42 },
      lHand: { x: cx - dir * w * 0.04, y: minY + h * 0.55 },
      rShoulder: { x: cx + dir * w * 0.08, y: minY + h * 0.29 },
      rElbow: { x: cx + dir * w * 0.14, y: minY + h * 0.42 },
      rHand: { x: cx + dir * w * 0.16, y: minY + h * 0.54 },
      lHip: { x: cx - dir * w * 0.06, y: minY + h * 0.52 },
      lKnee: { x: cx - dir * w * 0.08, y: minY + h * 0.73 },
      lFoot: { x: cx - dir * w * 0.1, y: minY + h * 0.95 },
      rHip: { x: cx + dir * w * 0.06, y: minY + h * 0.52 },
      rKnee: { x: cx + dir * w * 0.1, y: minY + h * 0.73 },
      rFoot: { x: cx + dir * w * 0.14, y: minY + h * 0.95 },
    };
  }

  return {
    head: { x: cx, y: minY + h * 0.12 },
    chest: { x: cx, y: minY + h * 0.29 },
    pelvis: { x: cx, y: minY + h * 0.5 },
    lShoulder: { x: cx - w * 0.22, y: minY + h * 0.28 },
    lElbow: { x: cx - w * 0.31, y: minY + h * 0.41 },
    lHand: { x: cx - w * 0.34, y: minY + h * 0.54 },
    rShoulder: { x: cx + w * 0.22, y: minY + h * 0.28 },
    rElbow: { x: cx + w * 0.31, y: minY + h * 0.41 },
    rHand: { x: cx + w * 0.34, y: minY + h * 0.54 },
    lHip: { x: cx - w * 0.13, y: minY + h * 0.52 },
    lKnee: { x: cx - w * 0.17, y: minY + h * 0.73 },
    lFoot: { x: cx - w * 0.2, y: minY + h * 0.95 },
    rHip: { x: cx + w * 0.13, y: minY + h * 0.52 },
    rKnee: { x: cx + w * 0.17, y: minY + h * 0.73 },
    rFoot: { x: cx + w * 0.2, y: minY + h * 0.95 },
  };
}

function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function assignBoneOwners(grid: PixelGrid, size: number, rest: SkeletonPose): Int8Array {
  const owners = new Int8Array(size * size).fill(-1);
  const hipLeftX = Math.min(rest.lHip.x, rest.rHip.x);
  const hipRightX = Math.max(rest.lHip.x, rest.rHip.x);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!grid[y * size + x]) continue;

      let bestBone = 0;
      let bestDist = Infinity;

      for (const bone of BONE_DEFS) {
        const a = rest[bone.start];
        const b = rest[bone.end];
        let d = distToSegment(x, y, a.x, a.y, b.x, b.y);

        // Keep core torso & head stable against adjacent limbs
        if (bone.id === 0 && x >= hipLeftX - 2 && x <= hipRightX + 2 && y <= rest.pelvis.y + 3) {
          d *= 0.72;
        } else if (bone.id === 1 && y <= rest.chest.y) {
          d *= 0.75;
        }

        if (d < bestDist) {
          bestDist = d;
          bestBone = bone.id;
        }
      }

      owners[y * size + x] = bestBone;
    }
  }

  return owners;
}

interface PoseAngles {
  rootDx?: number;
  rootDy?: number;
  torso?: number;
  head?: number;
  lUpperArm?: number;
  lForearm?: number;
  rUpperArm?: number;
  rForearm?: number;
  lThigh?: number;
  lShin?: number;
  rThigh?: number;
  rShin?: number;
}

function rotateOffset(
  from: { x: number; y: number },
  to: { x: number; y: number },
  origin: { x: number; y: number },
  deg: number
): { x: number; y: number } {
  const vx = to.x - from.x;
  const vy = to.y - from.y;
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: origin.x + vx * cos - vy * sin,
    y: origin.y + vx * sin + vy * cos,
  };
}

function buildFkPose(rest: SkeletonPose, a: PoseAngles): SkeletonPose {
  const torsoA = a.torso ?? 0;
  const headA = torsoA + (a.head ?? 0);
  const lUpperA = torsoA + (a.lUpperArm ?? 0);
  const lForeA = lUpperA + (a.lForearm ?? 0);
  const rUpperA = torsoA + (a.rUpperArm ?? 0);
  const rForeA = rUpperA + (a.rForearm ?? 0);
  const lThighA = a.lThigh ?? 0;
  const lShinA = lThighA + (a.lShin ?? 0);
  const rThighA = a.rThigh ?? 0;
  const rShinA = rThighA + (a.rShin ?? 0);

  const pelvis = {
    x: rest.pelvis.x + (a.rootDx ?? 0),
    y: rest.pelvis.y + (a.rootDy ?? 0),
  };
  const chest = rotateOffset(rest.pelvis, rest.chest, pelvis, torsoA);
  const head = rotateOffset(rest.chest, rest.head, chest, headA);

  const lShoulder = rotateOffset(rest.chest, rest.lShoulder, chest, torsoA);
  const lElbow = rotateOffset(rest.lShoulder, rest.lElbow, lShoulder, lUpperA);
  const lHand = rotateOffset(rest.lElbow, rest.lHand, lElbow, lForeA);

  const rShoulder = rotateOffset(rest.chest, rest.rShoulder, chest, torsoA);
  const rElbow = rotateOffset(rest.rShoulder, rest.rElbow, rShoulder, rUpperA);
  const rHand = rotateOffset(rest.rElbow, rest.rHand, rElbow, rForeA);

  const lHip = rotateOffset(rest.pelvis, rest.lHip, pelvis, 0);
  const lKnee = rotateOffset(rest.lHip, rest.lKnee, lHip, lThighA);
  const lFoot = rotateOffset(rest.lKnee, rest.lFoot, lKnee, lShinA);

  const rHip = rotateOffset(rest.pelvis, rest.rHip, pelvis, 0);
  const rKnee = rotateOffset(rest.rHip, rest.rKnee, rHip, rThighA);
  const rFoot = rotateOffset(rest.rKnee, rest.rFoot, rKnee, rShinA);

  return {
    pelvis,
    chest,
    head,
    lShoulder,
    lElbow,
    lHand,
    rShoulder,
    rElbow,
    rHand,
    lHip,
    lKnee,
    lFoot,
    rHip,
    rKnee,
    rFoot,
  };
}

function renderSkeletonFrame(
  source: PixelGrid,
  size: number,
  rest: SkeletonPose,
  pose: SkeletonPose,
  owners: Int8Array
): PixelGrid {
  const out = new Array<string | null>(size * size).fill(null);
  const rCap = size >= 96 ? 4 : size >= 64 ? 3 : 2;

  for (const boneId of DRAW_ORDER) {
    const bone = BONE_DEFS[boneId];
    const ra = rest[bone.start];
    const rb = rest[bone.end];
    const pa = pose[bone.start];
    const pb = pose[bone.end];

    const restAng = Math.atan2(rb.y - ra.y, rb.x - ra.x);
    const poseAng = Math.atan2(pb.y - pa.y, pb.x - pa.x);
    const dTheta = poseAng - restAng;
    const cos = Math.cos(-dTheta);
    const sin = Math.sin(-dTheta);

    for (let ty = 0; ty < size; ty++) {
      for (let tx = 0; tx < size; tx++) {
        const dx = tx - pa.x;
        const dy = ty - pa.y;
        const sx = Math.round(ra.x + dx * cos - dy * sin);
        const sy = Math.round(ra.y + dx * sin + dy * cos);

        if (sx < 0 || sx >= size || sy < 0 || sy >= size) continue;
        const owner = owners[sy * size + sx];
        if (owner === -1) continue;

        const isOwn = owner === boneId;
        const isJointCap =
          owner === bone.parent && Math.hypot(sx - ra.x, sy - ra.y) <= rCap;

        if (isOwn || isJointCap) {
          const c = source[sy * size + sx];
          if (c) out[ty * size + tx] = c;
        }
      }
    }
  }

  return out;
}

function drawSkeletonSlash(grid: PixelGrid, size: number, bright: boolean, left: boolean): void {
  const core = bright ? '#ffffff' : '#bae6fd';
  const glow = bright ? '#38bdf8' : '#0284c7';
  const thick = size >= 64 ? 2 : 1;

  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const ang = -Math.PI * 0.36 + t * Math.PI * 0.74;
    const cxRaw = Math.round(size * 0.74 + Math.cos(ang) * (size * 0.2));
    const cx = left ? size - 1 - cxRaw : cxRaw;
    const cy = Math.round(size * 0.48 + Math.sin(ang) * (size * 0.22));
    const col = i > 4 && i < 20 ? core : glow;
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

export function generateSkeletonAnimations(
  source: PixelGrid,
  rest: SkeletonPose,
  view: ViewAngle = 'front'
): Record<'idle' | 'walk' | 'attack' | 'jump', PixelGrid[]> {
  const size = (Math.round(Math.sqrt(source.length)) || 64) as GridSize;
  const owners = assignBoneOwners(source, size, rest);
  const k = Math.max(1, Math.round(size / 48));
  const isSide = view === 'right' || view === 'left';
  const dir = view === 'left' ? -1 : 1;

  const render = (angles: PoseAngles) =>
    renderSkeletonFrame(source, size, rest, buildFkPose(rest, angles), owners);

  // 1. IDLE (6 smooth breathing frames)
  const idle: PixelGrid[] = [
    render({}),
    render({ rootDy: k, torso: 1 * dir, lUpperArm: 3, rUpperArm: -3 }),
    render({ rootDy: Math.round(k * 1.4), torso: 2 * dir, head: -1 * dir, lUpperArm: 5, rUpperArm: -5 }),
    render({ rootDy: Math.round(k * 1.4), torso: 2 * dir, head: -1 * dir, lUpperArm: 5, rUpperArm: -5 }),
    render({ rootDy: k, torso: 1 * dir, lUpperArm: 3, rUpperArm: -3 }),
    render({}),
  ];

  // 2. WALK (6 frames with genuine knee & elbow bending)
  const walk: PixelGrid[] = isSide
    ? [
        render({
          rootDy: k,
          torso: 5 * dir,
          head: -3 * dir,
          lThigh: -26 * dir,
          lShin: 10 * dir,
          rThigh: 22 * dir,
          rShin: 14 * dir,
          lUpperArm: 22 * dir,
          lForearm: -14 * dir,
          rUpperArm: -24 * dir,
          rForearm: -20 * dir,
        }),
        render({
          rootDy: -k,
          torso: 4 * dir,
          head: -2 * dir,
          lThigh: -6 * dir,
          lShin: 6 * dir,
          rThigh: 8 * dir,
          rShin: 34 * dir,
          lUpperArm: 6 * dir,
          rUpperArm: -6 * dir,
        }),
        render({
          rootDy: 0,
          torso: 5 * dir,
          head: -3 * dir,
          lThigh: 12 * dir,
          lShin: 10 * dir,
          rThigh: -18 * dir,
          rShin: 24 * dir,
          lUpperArm: -12 * dir,
          lForearm: -18 * dir,
          rUpperArm: 14 * dir,
          rForearm: -12 * dir,
        }),
        render({
          rootDy: k,
          torso: 5 * dir,
          head: -3 * dir,
          lThigh: 22 * dir,
          lShin: 14 * dir,
          rThigh: -26 * dir,
          rShin: 10 * dir,
          lUpperArm: -24 * dir,
          lForearm: -20 * dir,
          rUpperArm: 22 * dir,
          rForearm: -14 * dir,
        }),
        render({
          rootDy: -k,
          torso: 4 * dir,
          head: -2 * dir,
          lThigh: 8 * dir,
          lShin: 34 * dir,
          rThigh: -6 * dir,
          rShin: 6 * dir,
          lUpperArm: -6 * dir,
          rUpperArm: 6 * dir,
        }),
        render({
          rootDy: 0,
          torso: 5 * dir,
          head: -3 * dir,
          lThigh: -18 * dir,
          lShin: 24 * dir,
          rThigh: 12 * dir,
          rShin: 10 * dir,
          lUpperArm: 14 * dir,
          lForearm: -12 * dir,
          rUpperArm: -12 * dir,
          rForearm: -18 * dir,
        }),
      ]
    : [
        render({
          rootDy: k,
          rootDx: -k,
          torso: -2,
          lThigh: -18,
          lShin: 28,
          rThigh: 8,
          rShin: 0,
          lUpperArm: 16,
          lForearm: -16,
          rUpperArm: -16,
          rForearm: 20,
        }),
        render({
          rootDy: -k,
          torso: 0,
          lThigh: -8,
          lShin: 14,
          rThigh: 0,
          lUpperArm: 6,
          rUpperArm: -6,
        }),
        render({
          rootDy: 0,
          rootDx: k,
          torso: 2,
          lThigh: 6,
          rThigh: 10,
          rShin: -18,
          lUpperArm: -10,
          rUpperArm: 10,
        }),
        render({
          rootDy: k,
          rootDx: k,
          torso: 2,
          lThigh: -8,
          rThigh: 18,
          rShin: -28,
          lUpperArm: -16,
          lForearm: -20,
          rUpperArm: 16,
          rForearm: 16,
        }),
        render({
          rootDy: -k,
          torso: 0,
          lThigh: 0,
          rThigh: 8,
          rShin: -14,
          lUpperArm: -6,
          rUpperArm: 6,
        }),
        render({
          rootDy: 0,
          rootDx: -k,
          torso: -2,
          lThigh: -10,
          lShin: 18,
          rThigh: -6,
          lUpperArm: 10,
          rUpperArm: -10,
        }),
      ];

  // 3. ATTACK (6 frames: windup -> lunge + arm swing + slash -> follow -> recover)
  const strike = render({
    rootDx: 2 * k * dir,
    rootDy: k,
    torso: 12 * dir,
    head: -6 * dir,
    rUpperArm: -42 * dir,
    rForearm: -18 * dir,
    lUpperArm: 22 * dir,
    lThigh: 16 * dir,
    rThigh: -20 * dir,
    rShin: 16 * dir,
  });
  drawSkeletonSlash(strike, size, true, view === 'left');

  const follow = render({
    rootDx: k * dir,
    rootDy: k,
    torso: 8 * dir,
    rUpperArm: -22 * dir,
    rForearm: -10 * dir,
    lUpperArm: 14 * dir,
    lThigh: 10 * dir,
    rThigh: -12 * dir,
  });
  drawSkeletonSlash(follow, size, false, view === 'left');

  const attack: PixelGrid[] = [
    render({
      rootDx: -k * dir,
      torso: -10 * dir,
      rUpperArm: 46 * dir,
      rForearm: -32 * dir,
      lUpperArm: -16 * dir,
      lThigh: -12 * dir,
      rThigh: 12 * dir,
    }),
    render({
      rootDx: -k * dir,
      torso: -12 * dir,
      rUpperArm: 55 * dir,
      rForearm: -40 * dir,
      lUpperArm: -20 * dir,
    }),
    strike,
    follow,
    render({ torso: 4 * dir, rUpperArm: -10 * dir }),
    render({}),
  ];

  // 4. JUMP (6 frames: crouch -> launch -> apex tuck -> land)
  const jump: PixelGrid[] = [
    render({
      rootDy: 2 * k,
      torso: 6 * dir,
      lThigh: -14,
      lShin: 24,
      rThigh: 14,
      rShin: -24,
      lUpperArm: 22,
      rUpperArm: -22,
    }),
    render({
      rootDy: -2 * k,
      torso: -3 * dir,
      lThigh: -10,
      lShin: 18,
      rThigh: 10,
      rShin: -18,
      lUpperArm: 55,
      rUpperArm: -55,
    }),
    render({
      rootDy: -4 * k,
      torso: 2 * dir,
      lThigh: -22,
      lShin: 42,
      rThigh: 22,
      rShin: -42,
      lUpperArm: 75,
      rUpperArm: -75,
    }),
    render({
      rootDy: -4 * k,
      torso: 2 * dir,
      lThigh: -18,
      lShin: 36,
      rThigh: 18,
      rShin: -36,
      lUpperArm: 65,
      rUpperArm: -65,
    }),
    render({
      rootDy: -k,
      lThigh: -8,
      lShin: 14,
      rThigh: 8,
      rShin: -14,
      lUpperArm: 30,
      rUpperArm: -30,
    }),
    render({
      rootDy: 2 * k,
      torso: 5 * dir,
      lThigh: -12,
      lShin: 22,
      rThigh: 12,
      rShin: -22,
    }),
  ];

  return { idle, walk, attack, jump };
}
