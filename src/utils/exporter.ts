import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { AnimationMap, AnimationType, PixelGrid, getGridSize } from '../types/pixel';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function drawGridToContext(
  ctx: CanvasRenderingContext2D,
  grid: PixelGrid,
  offsetX: number,
  offsetY: number,
  scale: number
): void {
  const gridSize = getGridSize(grid);
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const color = grid[y * gridSize + x];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(offsetX + x * scale, offsetY + y * scale, scale, scale);
    }
  }
}

export function exportAnimatedGif(
  frames: PixelGrid[],
  fps: number,
  bgColor: string | null = null,
  filename = 'character-animation.gif'
): void {
  const gridSize = getGridSize(frames[0] ?? []);
  const scale = gridSize >= 128 ? 2 : gridSize >= 96 ? 3 : gridSize >= 64 ? 4 : 8;
  const size = gridSize * scale;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const encoder = GIFEncoder();
  const delay = Math.max(20, Math.round(1000 / fps));

  for (const frame of frames) {
    ctx.clearRect(0, 0, size, size);
    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);
    }
    drawGridToContext(ctx, frame, 0, 0, scale);

    const { data } = ctx.getImageData(0, 0, size, size);
    const palette = quantize(data, 256, { format: 'rgba4444', oneBitAlpha: true });
    const index = applyPalette(data, palette, 'rgba4444');
    const transparentIndex = palette.findIndex((c) => c[3] === 0);

    encoder.writeFrame(index, size, size, {
      palette,
      delay,
      repeat: 0,
      dispose: 2,
      ...(transparentIndex >= 0 ? { transparent: true, transparentIndex } : {}),
    });
  }

  encoder.finish();
  const bytes = encoder.bytes();
  const safeCopy = new Uint8Array(bytes.length);
  safeCopy.set(bytes);
  downloadBlob(new Blob([safeCopy.buffer], { type: 'image/gif' }), filename);
}

export function exportSpriteSheetPng(
  animations: AnimationMap,
  filename = 'spritesheet.png'
): void {
  const order: AnimationType[] = ['idle', 'walk', 'attack', 'jump'];
  const gridSize = getGridSize(animations.idle[0] ?? []);
  const scale = gridSize >= 64 ? 2 : 4;
  const cols = Math.max(1, ...order.map((a) => animations[a].length));
  const rows = order.length;
  const cellSize = gridSize * scale;

  const canvas = document.createElement('canvas');
  canvas.width = cols * cellSize;
  canvas.height = rows * cellSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  order.forEach((animName, rowIdx) => {
    const frames = animations[animName];
    frames.forEach((frame, colIdx) => {
      drawGridToContext(ctx, frame, colIdx * cellSize, rowIdx * cellSize, scale);
    });
  });

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, filename);
  }, 'image/png');
}

export function exportSingleFramePng(
  grid: PixelGrid,
  filename = 'character.png'
): void {
  const gridSize = getGridSize(grid);
  const scale = gridSize >= 128 ? 2 : gridSize >= 96 ? 3 : gridSize >= 64 ? 4 : 8;
  const size = gridSize * scale;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawGridToContext(ctx, grid, 0, 0, scale);
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, filename);
  }, 'image/png');
}

export function exportJsonData(data: unknown, filename = 'pixelforge-project.json'): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  downloadBlob(blob, filename);
}
