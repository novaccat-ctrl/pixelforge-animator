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

  // Seed points: outer border corners + 6px inset corners (to bypass screenshot frames)
  const seedCoords: Array<[number, number]> = [
    [0, 0],
    [workW - 1, 0],
    [0, workH - 1],
    [workW - 1, workH - 1],
  ];
  if (workW > 20 && workH > 20) {
    seedCoords.push(
      [6, 6],
      [workW - 7, 6],
      [6, workH - 7],
      [workW - 7, workH - 7]
    );
  }

  const opaqueSeeds = seedCoords.filter(([sx, sy]) => d[(sy * workW + sx) * 4 + 3] > 180);

  if (opaqueSeeds.length > 0 && bgTolerance > 0) {
    const refColors = opaqueSeeds.map(([sx, sy]) => {
      const off = (sy * workW + sx) * 4;
      return [d[off], d[off + 1], d[off + 2]];
    });

    const visited = new Uint8Array(workW * workH);
    const stack: number[] = [];

    for (let x = 0; x < workW; x++) {
      stack.push(x, (workH - 1) * workW + x);
    }
    for (let y = 0; y < workH; y++) {
      stack.push(y * workW, y * workW + (workW - 1));
    }
    for (const [sx, sy] of opaqueSeeds) {
      stack.push(sy * workW + sx);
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
  const margin = Math.max(2, Math.floor(targetSize * 0.08));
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

  // Segment with 2px overlap and unified torso+arms (prevents tearing gaps!)
  const parts = createEmptyParts(targetSize);
  const headEnd = offY + Math.round(drawH * 0.27);
  const legsStart = offY + Math.round(drawH * 0.6);
  const midX = Math.floor(targetSize / 2);
  const overlap = targetSize >= 64 ? 2 : 1;

  for (let y = 0; y < targetSize; y++) {
    for (let x = 0; x < targetSize; x++) {
      const c = flat[y * targetSize + x];
      if (!c) continue;
      if (y < headEnd) {
        parts.head[y * targetSize + x] = c;
      }
      if (y >= headEnd - overlap && y < legsStart + overlap) {
        parts.torso[y * targetSize + x] = c;
      }
      if (y >= legsStart) {
        if (x < midX) parts.leftLeg[y * targetSize + x] = c;
        else parts.rightLeg[y * targetSize + x] = c;
      }
    }
  }

  for (const key of PART_ORDER) {
    parts[key] = parts[key].map((c) => {
      if (!c) return null;
      const [r, g, b] = hexToRgb(c);
      return rgbToHex(r, g, b);
    });
  }

  return parts;
}
