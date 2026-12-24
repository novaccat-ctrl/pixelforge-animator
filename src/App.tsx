import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Film,
  FlipHorizontal,
  Grid,
  Image as ImageIcon,
  Layers,
  PaintBucket,
  Pause,
  Pencil,
  Pipette,
  Play,
  Redo2,
  RefreshCw,
  Settings,
  Share2,
  Sparkles,
  Undo2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ANIMATION_LABELS,
  AnimationType,
  CharacterParts,
  EditMode,
  GenerationFormat,
  GridSize,
  JointId,
  PART_LABELS,
  PART_ORDER,
  PartName,
  PixelGrid,
  SkeletonPose,
  ToolType,
  VIEW_LABELS,
  VIEW_ORDER,
  ViewAnimationsMap,
  ViewAngle,
  ViewPartsMap,
  ViewSkeletonMap,
  getGridSize,
} from './types/pixel';
import { RETRO_PALETTE } from './utils/color';
import {
  buildCharacterByConfig,
  cloneParts,
  generateAllViewsByPrompt,
  generateConfigWithAI,
  generateImageWithAIHorde,
  generateImageWithPollinations,
  imageToCharacterParts,
  mirrorPartsX,
} from './engine/generator';
import { flattenParts, generateAnimations } from './engine/animator';
import {
  BONE_DEFS,
  JOINT_LABELS,
  cloneSkeleton,
  createAutoSkeleton,
  generateSkeletonAnimations,
} from './engine/skeleton';
import {
  exportAnimatedGif,
  exportJsonData,
  exportSingleFramePng,
  exportSpriteSheetPng,
} from './utils/exporter';

const PRESETS = [
  'Разбойник в темном капюшоне с ремнями, подсумком и кинжалом',
  'Рыцарь в синей броне с золотым шлемом, красным плащом и мечом',
  'Красный демон воин с рогами, хвостом и кнутом',
  'Маг в фиолетовой мантии со шляпой и сияющим посохом',
  'Киберпанк ниндзя с неоновым визором и катаной',
  'Зеленый гоблин воин с топором и щитом',
];

interface HistorySnapshot {
  viewsParts: ViewPartsMap;
  viewsAnims: ViewAnimationsMap;
  viewsSkels: ViewSkeletonMap;
}

function buildAllViewAnimations(viewsParts: ViewPartsMap): ViewAnimationsMap {
  return {
    front: generateAnimations(viewsParts.front, 'front'),
    right: generateAnimations(viewsParts.right, 'right'),
    left: generateAnimations(viewsParts.left, 'left'),
    back: generateAnimations(viewsParts.back, 'back'),
  };
}

function cloneViewParts(vp: ViewPartsMap): ViewPartsMap {
  return {
    front: cloneParts(vp.front),
    right: cloneParts(vp.right),
    left: cloneParts(vp.left),
    back: cloneParts(vp.back),
  };
}

function cloneViewSkels(vs: ViewSkeletonMap): ViewSkeletonMap {
  return {
    front: vs.front ? cloneSkeleton(vs.front) : null,
    right: vs.right ? cloneSkeleton(vs.right) : null,
    left: vs.left ? cloneSkeleton(vs.left) : null,
    back: vs.back ? cloneSkeleton(vs.back) : null,
  };
}

function FrameThumb({
  grid,
  label,
  selected,
  onClick,
}: {
  grid: PixelGrid;
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const gridSize = getGridSize(grid);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, gridSize, gridSize);
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const c = grid[y * gridSize + x];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }, [grid, gridSize]);

  return (
    <button className={`frame-thumb ${selected ? 'selected' : ''}`} onClick={onClick} type="button">
      <canvas ref={ref} width={gridSize} height={gridSize} />
      <span>{label}</span>
    </button>
  );
}

export function App() {
  const [format, setFormat] = useState<GenerationFormat>('rpg64');
  const [view, setView] = useState<ViewAngle>('front');
  const [targetRes, setTargetRes] = useState<GridSize>(96);
  const [prompt, setPrompt] = useState(PRESETS[0]);
  const [seedOffset, setSeedOffset] = useState(0);

  const [bgTolerance, setBgTolerance] = useState(36);
  const [maxColors, setMaxColors] = useState(48);
  const uploadedPerViewRef = useRef<Partial<Record<ViewAngle, HTMLImageElement>>>({});

  const initialViewsParts = useMemo(() => generateAllViewsByPrompt(PRESETS[0], 0, 64), []);
  const initialViewsAnims = useMemo(
    () => buildAllViewAnimations(initialViewsParts),
    [initialViewsParts]
  );
  const initialViewsSkels: ViewSkeletonMap = { front: null, right: null, left: null, back: null };

  const [viewsParts, setViewsParts] = useState<ViewPartsMap>(initialViewsParts);
  const [viewsAnims, setViewsAnims] = useState<ViewAnimationsMap>(initialViewsAnims);
  const [viewsSkels, setViewsSkels] = useState<ViewSkeletonMap>(initialViewsSkels);

  const parts = viewsParts[view];
  const animations = viewsAnims[view];
  const activeSkel = viewsSkels[view];
  const frameCount = animations[activeAnim].length;

  const gridSize = getGridSize(parts.head);
  const cellPx = Math.max(4, Math.floor(512 / gridSize));
  const canvasPx = gridSize * cellPx;

  const [history, setHistory] = useState<HistorySnapshot[]>([
    {
      viewsParts: initialViewsParts,
      viewsAnims: initialViewsAnims,
      viewsSkels: initialViewsSkels,
    },
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [editMode, setEditMode] = useState<EditMode>('rig');
  const [activePart, setActivePart] = useState<PartName>('head');
  const [tool, setTool] = useState<ToolType>('pencil');
  const [color, setColor] = useState('#2563eb');
  const [showGrid, setShowGrid] = useState(false);
  const [onionSkin, setOnionSkin] = useState(true);
  const [mirrorX, setMirrorX] = useState(false);
  const [hoveredJoint, setHoveredJoint] = useState<JointId | null>(null);

  const [activeAnim, setActiveAnim] = useState<AnimationType>('walk');
  const [selectedFrameIdx, setSelectedFrameIdx] = useState(0);
  const [playFrameIdx, setPlayFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [fps, setFps] = useState(8);
  const [previewBg, setPreviewBg] = useState<'transparent' | 'dark' | 'grass'>('dark');

  const [showAiModal, setShowAiModal] = useState(false);
  const [imageApiKey, setImageApiKey] = useState('');
  const [aiKey, setAiKey] = useState('');
  const [aiBaseUrl, setAiBaseUrl] = useState('https://api.openai.com/v1');
  const [aiModel, setAiModel] = useState('gpt-4o-mini');
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const isDrawingRef = useRef(false);
  const dirtyStrokeRef = useRef(false);
  const draggingJointRef = useRef<JointId | null>(null);

  const pushHistory = useCallback(
    (nextVP: ViewPartsMap, nextVA: ViewAnimationsMap, nextVS: ViewSkeletonMap) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [
          ...sliced,
          {
            viewsParts: cloneViewParts(nextVP),
            viewsAnims: nextVA,
            viewsSkels: cloneViewSkels(nextVS),
          },
        ].slice(-25);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const rebuildViewAnim = (
    targetParts: CharacterParts,
    targetView: ViewAngle,
    skel: SkeletonPose | null
  ) => {
    if (skel) {
      return generateSkeletonAnimations(flattenParts(targetParts), skel, targetView);
    }
    return generateAnimations(targetParts, targetView);
  };

  const applyNewAllViews = (nextVP: ViewPartsMap) => {
    const emptySkels: ViewSkeletonMap = { front: null, right: null, left: null, back: null };
    const nextVA = buildAllViewAnimations(nextVP);
    setViewsParts(nextVP);
    setViewsAnims(nextVA);
    setViewsSkels(emptySkels);
    setEditMode('rig');
    setSelectedFrameIdx(0);
    setPlayFrameIdx(0);
    pushHistory(nextVP, nextVA, emptySkels);
  };

  const applySingleViewWithSkeleton = (
    targetView: ViewAngle,
    nextParts: CharacterParts,
    poseViewHint: ViewAngle = targetView
  ) => {
    const flat = flattenParts(nextParts);
    const sz = getGridSize(flat);
    const skel = createAutoSkeleton(flat, sz, poseViewHint);
    const nextVP: ViewPartsMap = { ...viewsParts, [targetView]: nextParts };
    const nextVS: ViewSkeletonMap = { ...viewsSkels, [targetView]: skel };
    const nextVA: ViewAnimationsMap = {
      ...viewsAnims,
      [targetView]: generateSkeletonAnimations(flat, skel, targetView),
    };
    setViewsParts(nextVP);
    setViewsSkels(nextVS);
    setViewsAnims(nextVA);
    setEditMode('skeleton');
    setSelectedFrameIdx(0);
    setPlayFrameIdx(0);
    pushHistory(nextVP, nextVA, nextVS);
  };

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const prev = history[historyIdx - 1];
    setViewsParts(cloneViewParts(prev.viewsParts));
    setViewsAnims(prev.viewsAnims);
    setViewsSkels(cloneViewSkels(prev.viewsSkels));
    setHistoryIdx(historyIdx - 1);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const next = history[historyIdx + 1];
    setViewsParts(cloneViewParts(next.viewsParts));
    setViewsAnims(next.viewsAnims);
    setViewsSkels(cloneViewSkels(next.viewsSkels));
    setHistoryIdx(historyIdx + 1);
  };

  const handleGenerate = async (
    customPrompt?: string,
    nextSeed?: number,
    overrideFormat?: GenerationFormat
  ) => {
    const text = (customPrompt ?? prompt).trim() || 'герой';
    const seed = nextSeed ?? seedOffset;
    const activeFmt = overrideFormat ?? format;

    if (activeFmt === 'image') {
      const existing = uploadedPerViewRef.current[view];
      if (existing) {
        const nextParts = imageToCharacterParts(existing, targetRes, bgTolerance, maxColors);
        applySingleViewWithSkeleton(view, nextParts);
      } else {
        imageInputRef.current?.click();
      }
      return;
    }

    if (activeFmt === 'ai_horde') {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        setIsBusy(true);
        const viewHint =
          view === 'right'
            ? ', side view profile facing right'
            : view === 'left'
              ? ', side view profile facing left'
              : view === 'back'
                ? ', back view from behind'
                : ', front view';
        const trimmedImgKey = imageApiKey.trim();
        let img: HTMLImageElement;
        if (trimmedImgKey.startsWith('pk_') || trimmedImgKey.startsWith('sk_')) {
          setAiStatus('Генерация через Pollinations (3–10 сек)...');
          img = await generateImageWithPollinations(text + viewHint, trimmedImgKey, ctrl.signal);
        } else {
          setAiStatus('Подключение к AI Horde...');
          img = await generateImageWithAIHorde(
            text + viewHint,
            setAiStatus,
            ctrl.signal,
            trimmedImgKey || '0000000000'
          );
        }
        uploadedPerViewRef.current[view] = img;
        const nextParts = imageToCharacterParts(img, targetRes, bgTolerance, maxColors);
        applySingleViewWithSkeleton(view, nextParts);
        setAiStatus(null);
      } catch (err) {
        setAiStatus(err instanceof Error ? err.message : 'Ошибка нейросети');
      } finally {
        setIsBusy(false);
      }
      return;
    }

    const resSize: GridSize = activeFmt === 'retro24' ? 24 : 64;

    if (aiKey.trim() && customPrompt === undefined) {
      try {
        setIsBusy(true);
        setAiStatus('Запрос к AI API...');
        const cfg = await generateConfigWithAI(text, aiKey.trim(), aiBaseUrl, aiModel);
        const nextVP: ViewPartsMap = {
          front: buildCharacterByConfig(cfg, resSize, 'front'),
          right: buildCharacterByConfig(cfg, resSize, 'right'),
          left: buildCharacterByConfig(cfg, resSize, 'left'),
          back: buildCharacterByConfig(cfg, resSize, 'back'),
        };
        applyNewAllViews(nextVP);
        setAiStatus(null);
        setIsBusy(false);
        return;
      } catch (err) {
        setIsBusy(false);
        setAiStatus(err instanceof Error ? err.message : 'Ошибка AI, применён локальный движок');
      }
    }

    setAiStatus(null);
    const nextVP = generateAllViewsByPrompt(text, seed, resSize);
    applyNewAllViews(nextVP);
  };

  const handleUploadSourceImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        uploadedPerViewRef.current[view] = img;
        setFormat('image');
        const nextParts = imageToCharacterParts(img, targetRes, bgTolerance, maxColors);
        applySingleViewWithSkeleton(view, nextParts);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleReprocessImage = (nextTol: number, nextColors: number, nextRes: GridSize) => {
    setBgTolerance(nextTol);
    setMaxColors(nextColors);
    setTargetRes(nextRes);
    const existing = uploadedPerViewRef.current[view];
    if (existing) {
      const nextParts = imageToCharacterParts(existing, nextRes, nextTol, nextColors);
      applySingleViewWithSkeleton(view, nextParts);
    }
  };

  const handleResetSkeletonPose = (poseAngle: ViewAngle) => {
    const flat = flattenParts(parts);
    const nextSkel = createAutoSkeleton(flat, gridSize, poseAngle);
    const nextVS: ViewSkeletonMap = { ...viewsSkels, [view]: nextSkel };
    const nextVA: ViewAnimationsMap = {
      ...viewsAnims,
      [view]: generateSkeletonAnimations(flat, nextSkel, poseAngle),
    };
    setViewsSkels(nextVS);
    setViewsAnims(nextVA);
    pushHistory(viewsParts, nextVA, nextVS);
  };

  const handleEnableSkeletonMode = () => {
    if (!activeSkel) {
      const flat = flattenParts(parts);
      const nextSkel = createAutoSkeleton(flat, gridSize, view);
      const nextVS: ViewSkeletonMap = { ...viewsSkels, [view]: nextSkel };
      const nextVA: ViewAnimationsMap = {
        ...viewsAnims,
        [view]: generateSkeletonAnimations(flat, nextSkel, view),
      };
      setViewsSkels(nextVS);
      setViewsAnims(nextVA);
    }
    setEditMode('skeleton');
  };

  const handleMirrorRightToLeft = () => {
    const source = view === 'left' ? viewsParts.right : viewsParts.left;
    const target: ViewAngle = view === 'left' ? 'left' : 'right';
    const mirrored = mirrorPartsX(source);
    applySingleViewWithSkeleton(target, mirrored, target);
    setView(target);
  };

  const handleRebuildAnimations = () => {
    const rebuilt: ViewAnimationsMap = {
      ...viewsAnims,
      [view]: rebuildViewAnim(parts, view, activeSkel),
    };
    setViewsAnims(rebuilt);
    pushHistory(viewsParts, rebuilt, viewsSkels);
  };

  const characterPalette = useMemo(() => {
    const set = new Set<string>();
    const currentGrid = flattenParts(parts);
    for (const c of currentGrid) {
      if (c) set.add(c.toLowerCase());
    }
    return Array.from(set).slice(0, 16);
  }, [parts]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setPlayFrameIdx((f) => (f + 1) % frameCount);
    }, Math.round(1000 / fps));
    return () => window.clearInterval(id);
  }, [isPlaying, fps, frameCount]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const scale = size / gridSize;
    ctx.clearRect(0, 0, size, size);

    if (previewBg === 'dark') {
      ctx.fillStyle = '#0b0d14';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, size - Math.max(8, scale * 2), size, Math.max(8, scale * 2));
    } else if (previewBg === 'grass') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, size - Math.max(10, scale * 2), size, Math.max(10, scale * 2));
      ctx.fillStyle = '#451a03';
      ctx.fillRect(0, size - Math.max(5, scale), size, Math.max(5, scale));
    }

    const frames = animations[activeAnim];
    const safeIdx = (isPlaying ? playFrameIdx : selectedFrameIdx) % frames.length;
    const frameGrid = frames[safeIdx] ?? frames[0];
    const fSize = getGridSize(frameGrid);
    const fScale = size / fSize;

    for (let y = 0; y < fSize; y++) {
      for (let x = 0; x < fSize; x++) {
        const c = frameGrid[y * fSize + x];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(x * fScale, y * fScale, Math.ceil(fScale), Math.ceil(fScale));
        }
      }
    }
  }, [animations, activeAnim, isPlaying, playFrameIdx, selectedFrameIdx, previewBg, gridSize]);

  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasPx, canvasPx);

    if (editMode === 'rig') {
      for (const partName of PART_ORDER) {
        const grid = parts[partName];
        ctx.globalAlpha = partName === activePart ? 1 : 0.45;
        for (let y = 0; y < gridSize; y++) {
          for (let x = 0; x < gridSize; x++) {
            const c = grid[y * gridSize + x];
            if (c) {
              ctx.fillStyle = c;
              ctx.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    } else if (editMode === 'skeleton') {
      const flat = flattenParts(parts);
      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const c = flat[y * gridSize + x];
          if (c) {
            ctx.fillStyle = c;
            ctx.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
          }
        }
      }

      if (activeSkel) {
        ctx.lineCap = 'round';
        for (const bone of BONE_DEFS) {
          const a = activeSkel[bone.start];
          const b = activeSkel[bone.end];
          ctx.strokeStyle = 'rgba(0,0,0,0.65)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(a.x * cellPx, a.y * cellPx);
          ctx.lineTo(b.x * cellPx, b.y * cellPx);
          ctx.stroke();

          ctx.strokeStyle = bone.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(a.x * cellPx, a.y * cellPx);
          ctx.lineTo(b.x * cellPx, b.y * cellPx);
          ctx.stroke();
        }

        (Object.keys(activeSkel) as JointId[]).forEach((jId) => {
          const pt = activeSkel[jId];
          const isHov = hoveredJoint === jId;
          ctx.beginPath();
          ctx.arc(pt.x * cellPx, pt.y * cellPx, isHov ? 8 : 6, 0, Math.PI * 2);
          ctx.fillStyle = isHov ? '#fbbf24' : '#ffffff';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#0f172a';
          ctx.stroke();
        });
      }
    } else {
      const frames = animations[activeAnim];
      const safeIdx = selectedFrameIdx % frames.length;
      if (onionSkin) {
        const prevIdx = (safeIdx + frames.length - 1) % frames.length;
        const prevFrame = frames[prevIdx];
        ctx.globalAlpha = 0.25;
        for (let y = 0; y < gridSize; y++) {
          for (let x = 0; x < gridSize; x++) {
            const c = prevFrame[y * gridSize + x];
            if (c) {
              ctx.fillStyle = c;
              ctx.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
            }
          }
        }
        ctx.globalAlpha = 1;
      }

      const frame = frames[safeIdx];
      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const c = frame[y * gridSize + x];
          if (c) {
            ctx.fillStyle = c;
            ctx.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
          }
        }
      }
    }

    if (showGrid) {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < gridSize; i++) {
        const pos = i * cellPx + 0.5;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, canvasPx);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(canvasPx, pos);
        ctx.stroke();
      }
    }
  }, [
    parts,
    animations,
    activeSkel,
    hoveredJoint,
    editMode,
    activePart,
    activeAnim,
    selectedFrameIdx,
    showGrid,
    onionSkin,
    gridSize,
    cellPx,
    canvasPx,
  ]);

  const floodFill = (grid: PixelGrid, startX: number, startY: number, fillColor: string | null) => {
    const target = grid[startY * gridSize + startX];
    if (target === fillColor) return grid;
    const next = [...grid];
    const stack: Array<[number, number]> = [[startX, startY]];
    while (stack.length > 0) {
      const [cx, cy] = stack.pop()!;
      const idx = cy * gridSize + cx;
      if (cx < 0 || cx >= gridSize || cy < 0 || cy >= gridSize) continue;
      if (next[idx] !== target) continue;
      next[idx] = fillColor;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    return next;
  };

  const applyToolAt = (x: number, y: number, overrideErase = false) => {
    if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) return;
    const idx = y * gridSize + x;
    const effectiveTool: ToolType = overrideErase ? 'eraser' : tool;

    if (effectiveTool === 'picker') {
      const sourceGrid =
        editMode === 'rig' ? flattenParts(parts) : animations[activeAnim][selectedFrameIdx % frameCount];
      const picked = sourceGrid[idx];
      if (picked) {
        setColor(picked);
        setTool('pencil');
      }
      return;
    }

    const paintVal = effectiveTool === 'eraser' ? null : color;

    if (editMode === 'rig') {
      const currentLayer = parts[activePart];
      let updatedLayer: PixelGrid;
      if (effectiveTool === 'fill') {
        updatedLayer = floodFill(currentLayer, x, y, paintVal);
      } else {
        updatedLayer = [...currentLayer];
        updatedLayer[idx] = paintVal;
        if (mirrorX) {
          const mx = gridSize - 1 - x;
          updatedLayer[y * gridSize + mx] = paintVal;
        }
      }
      const nextParts = { ...parts, [activePart]: updatedLayer };
      const nextVP = { ...viewsParts, [view]: nextParts };
      const nextVA = { ...viewsAnims, [view]: rebuildViewAnim(nextParts, view, activeSkel) };
      setViewsParts(nextVP);
      setViewsAnims(nextVA);
      dirtyStrokeRef.current = true;
    } else if (editMode === 'frame') {
      const frames = animations[activeAnim];
      const safeIdx = selectedFrameIdx % frames.length;
      const currentFrame = frames[safeIdx];
      let updatedFrame: PixelGrid;
      if (effectiveTool === 'fill') {
        updatedFrame = floodFill(currentFrame, x, y, paintVal);
      } else {
        updatedFrame = [...currentFrame];
        updatedFrame[idx] = paintVal;
        if (mirrorX) {
          const mx = gridSize - 1 - x;
          updatedFrame[y * gridSize + mx] = paintVal;
        }
      }
      const nextAnimFrames = frames.map((f, i) => (i === safeIdx ? updatedFrame : f));
      setViewsAnims({
        ...viewsAnims,
        [view]: { ...animations, [activeAnim]: nextAnimFrames },
      });
      dirtyStrokeRef.current = true;
    }
  };

  const getFloatCoordFromPointer = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    const gx = ((e.clientX - rect.left) / rect.width) * gridSize;
    const gy = ((e.clientY - rect.top) / rect.height) * gridSize;
    return [gx, gy];
  };

  const findNearestJoint = (gx: number, gy: number): JointId | null => {
    if (!activeSkel) return null;
    const maxR = Math.max(3.5, gridSize * 0.065);
    let best: JointId | null = null;
    let bestD = maxR;
    (Object.keys(activeSkel) as JointId[]).forEach((jId) => {
      const d = Math.hypot(activeSkel[jId].x - gx, activeSkel[jId].y - gy);
      if (d < bestD) {
        bestD = d;
        best = jId;
      }
    });
    return best;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const [gx, gy] = getFloatCoordFromPointer(e);

    if (editMode === 'skeleton') {
      const hit = findNearestJoint(gx, gy);
      if (hit) {
        draggingJointRef.current = hit;
        setHoveredJoint(hit);
      }
      return;
    }

    isDrawingRef.current = true;
    applyToolAt(Math.floor(gx), Math.floor(gy), e.button === 2);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const [gx, gy] = getFloatCoordFromPointer(e);

    if (editMode === 'skeleton') {
      if (draggingJointRef.current && activeSkel) {
        const clampedX = Math.max(1, Math.min(gridSize - 2, gx));
        const clampedY = Math.max(1, Math.min(gridSize - 2, gy));
        const nextSkel: SkeletonPose = {
          ...activeSkel,
          [draggingJointRef.current]: { x: clampedX, y: clampedY },
        };
        const nextVS: ViewSkeletonMap = { ...viewsSkels, [view]: nextSkel };
        const nextVA: ViewAnimationsMap = {
          ...viewsAnims,
          [view]: generateSkeletonAnimations(flattenParts(parts), nextSkel, view),
        };
        setViewsSkels(nextVS);
        setViewsAnims(nextVA);
        dirtyStrokeRef.current = true;
      } else {
        setHoveredJoint(findNearestJoint(gx, gy));
      }
      return;
    }

    if (!isDrawingRef.current || tool === 'fill' || tool === 'picker') return;
    applyToolAt(Math.floor(gx), Math.floor(gy), (e.buttons & 2) === 2);
  };

  const onPointerUp = () => {
    if (draggingJointRef.current) {
      draggingJointRef.current = null;
      if (dirtyStrokeRef.current) {
        pushHistory(viewsParts, viewsAnims, viewsSkels);
      }
      dirtyStrokeRef.current = false;
      return;
    }

    if (isDrawingRef.current && dirtyStrokeRef.current) {
      pushHistory(viewsParts, viewsAnims, viewsSkels);
    }
    isDrawingRef.current = false;
    dirtyStrokeRef.current = false;
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.viewsParts && parsed.viewsAnims) {
          const skels: ViewSkeletonMap = parsed.viewsSkels ?? {
            front: null,
            right: null,
            left: null,
            back: null,
          };
          setViewsParts(parsed.viewsParts);
          setViewsAnims(parsed.viewsAnims);
          setViewsSkels(skels);
          if (parsed.prompt) setPrompt(parsed.prompt);
          pushHistory(parsed.viewsParts, parsed.viewsAnims, skels);
        } else if (parsed.parts && parsed.animations) {
          const nextVP = { ...viewsParts, [view]: parsed.parts };
          const nextVA = { ...viewsAnims, [view]: parsed.animations };
          setViewsParts(nextVP);
          setViewsAnims(nextVA);
          if (parsed.prompt) setPrompt(parsed.prompt);
          pushHistory(nextVP, nextVA, viewsSkels);
        }
      } catch {
        alert('Некорректный JSON-файл проекта');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-row">
          <div className="brand">
            <Sparkles size={20} />
            <span>PixelForge Animator</span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              className={`btn ${format === 'rpg64' ? 'btn-active' : ''}`}
              onClick={() => {
                setFormat('rpg64');
                handleGenerate(prompt, seedOffset, 'rpg64');
              }}
              type="button"
            >
              RPG 64×64
            </button>
            <button
              className={`btn ${format === 'retro24' ? 'btn-active' : ''}`}
              onClick={() => {
                setFormat('retro24');
                handleGenerate(prompt, seedOffset, 'retro24');
              }}
              type="button"
            >
              Ретро 24×24
            </button>
            <button
              className={`btn ${format === 'image' ? 'btn-active' : ''}`}
              onClick={() => {
                setFormat('image');
                imageInputRef.current?.click();
              }}
              type="button"
            >
              <ImageIcon size={14} />
              Из картинки (Скелет)
            </button>
            <button
              className={`btn ${format === 'ai_horde' ? 'btn-active' : ''}`}
              onClick={() => setFormat('ai_horde')}
              type="button"
            >
              <Wand2 size={14} />
              {imageApiKey.trim().startsWith('pk_') || imageApiKey.trim().startsWith('sk_')
                ? 'Нейросеть (Pollinations)'
                : 'Нейросеть (Бесплатно)'}
            </button>
          </div>
        </div>

        <div className="topbar-row">
          <input
            className="prompt-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            placeholder="Опишите персонажа (или загрузите картинку и расставьте точки суставов)..."
          />

          {isBusy && format === 'ai_horde' ? (
            <button
              className="btn"
              style={{ borderColor: '#ef4444', color: '#fca5a5' }}
              onClick={() => abortRef.current?.abort()}
              type="button"
            >
              Отменить
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={() => handleGenerate()}
              disabled={isBusy}
              type="button"
            >
              <Sparkles size={15} />
              {isBusy
                ? 'Генерация...'
                : format === 'image'
                  ? `Загрузить (${VIEW_LABELS[view]})`
                  : 'Сгенерировать'}
            </button>
          )}

          {(format === 'rpg64' || format === 'retro24') && (
            <button
              className="btn"
              onClick={() => {
                const nextSeed = seedOffset + 1;
                setSeedOffset(nextSeed);
                handleGenerate(prompt, nextSeed);
              }}
              title="Случайный вариант по тому же описанию"
              type="button"
            >
              <RefreshCw size={15} />
              Вариант
            </button>
          )}

          <button
            className={`btn ${aiKey || imageApiKey ? 'btn-active' : ''}`}
            onClick={() => setShowAiModal(true)}
            title="Вставить API ключ"
            type="button"
          >
            <Settings size={15} />
            Ключи API
          </button>

          <button
            className="btn"
            onClick={() => jsonInputRef.current?.click()}
            title="Открыть проект JSON"
            type="button"
          >
            <Upload size={15} />
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json"
            hidden
            onChange={handleImportJson}
          />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleUploadSourceImage}
          />
        </div>

        <div className="topbar-row" style={{ gap: 6 }}>
          <span className="hint-text">Ракурс:</span>
          {VIEW_ORDER.map((v) => (
            <button
              key={v}
              className={`btn ${view === v ? 'btn-active' : ''}`}
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => setView(v)}
              type="button"
            >
              {VIEW_LABELS[v]}
            </button>
          ))}
          {(view === 'left' || view === 'right') && (
            <button
              className="btn"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={handleMirrorRightToLeft}
              title="Скопировать и отзеркалить противоположный профиль"
              type="button"
            >
              <FlipHorizontal size={13} />
              {view === 'left' ? 'Отразить из Профиль →' : 'Отразить из Профиль ←'}
            </button>
          )}
        </div>

        {(format === 'image' || format === 'ai_horde') && (
          <div className="topbar-row" style={{ gap: 16 }}>
            <label className="hint-text" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Сетка:</span>
              <select
                className="btn"
                style={{ padding: '4px 8px' }}
                value={targetRes}
                onChange={(e) =>
                  handleReprocessImage(bgTolerance, maxColors, Number(e.target.value) as GridSize)
                }
              >
                <option value={128}>128×128 (Макс. чёткость)</option>
                <option value={96}>96×96 (Чёткий, без каши)</option>
                <option value={64}>64×64 (Средний)</option>
                <option value={24}>24×24 (Ретро)</option>
              </select>
            </label>

            <label className="hint-text" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Удаление фона ({bgTolerance}):</span>
              <input
                type="range"
                min={0}
                max={80}
                value={bgTolerance}
                onChange={(e) =>
                  handleReprocessImage(Number(e.target.value), maxColors, targetRes)
                }
              />
            </label>

            <label className="hint-text" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Палитра:</span>
              <select
                className="btn"
                style={{ padding: '4px 8px' }}
                value={maxColors}
                onChange={(e) =>
                  handleReprocessImage(bgTolerance, Number(e.target.value), targetRes)
                }
              >
                <option value={24}>24 цвета</option>
                <option value={48}>48 цветов</option>
                <option value={0}>Все цвета</option>
              </select>
            </label>
          </div>
        )}

        <div className="presets-row">
          <span className="hint-text">Пресеты:</span>
          {PRESETS.map((p) => (
            <button
              key={p}
              className="preset-chip"
              onClick={() => {
                setPrompt(p);
                const fmt = format === 'image' ? 'rpg64' : format;
                if (format === 'image') setFormat('rpg64');
                handleGenerate(p, 0, fmt);
              }}
              type="button"
            >
              {p.split(' ').slice(0, 3).join(' ')}…
            </button>
          ))}
        </div>

        {aiStatus && (
          <span className="hint-text" style={{ color: '#38bdf8' }}>
            {aiStatus}
          </span>
        )}
      </header>

      <main className="workspace">
        <aside className="panel">
          <div>
            <div className="section-title">Режим редактирования</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              <button
                className={`btn ${editMode === 'rig' ? 'btn-active' : ''}`}
                style={{ padding: '7px 6px', fontSize: 12 }}
                onClick={() => setEditMode('rig')}
                type="button"
              >
                <Layers size={13} />
                База
              </button>
              <button
                className={`btn ${editMode === 'skeleton' ? 'btn-active' : ''}`}
                style={{ padding: '7px 6px', fontSize: 12 }}
                onClick={handleEnableSkeletonMode}
                type="button"
              >
                <Share2 size={13} />
                Скелет
              </button>
              <button
                className={`btn ${editMode === 'frame' ? 'btn-active' : ''}`}
                style={{ padding: '7px 6px', fontSize: 12 }}
                onClick={() => setEditMode('frame')}
                type="button"
              >
                <Film size={13} />
                Кадр
              </button>
            </div>
            <p className="hint-text" style={{ marginTop: 6 }}>
              {editMode === 'skeleton'
                ? hoveredJoint
                  ? `Сустав: ${JOINT_LABELS[hoveredJoint]} (перетащите мышкой)`
                  : 'Перетащите кружки суставов точно на голову, локти, колени и стопы.'
                : editMode === 'rig'
                  ? 'Правки части тела обновляют все анимации этого ракурса.'
                  : `Кадр #${(selectedFrameIdx % frameCount) + 1} («${ANIMATION_LABELS[activeAnim]}»).`}
            </p>
          </div>

          {editMode === 'skeleton' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="section-title">Быстрая расстановка костей</div>
              <button
                className="btn"
                onClick={() => handleResetSkeletonPose('front')}
                type="button"
              >
                Авто-скелет: Анфас
              </button>
              <button
                className="btn"
                onClick={() => handleResetSkeletonPose('right')}
                type="button"
              >
                Авто-скелет: Профиль →
              </button>
              <button
                className="btn"
                onClick={() => handleResetSkeletonPose('left')}
                type="button"
              >
                Авто-скелет: Профиль ←
              </button>
              <p className="hint-text" style={{ marginTop: 4 }}>
                Совет: выберите профиль, если персонаж смотрит вбок — тогда в ходьбе ноги будут
                сгибаться и зашагивать друг за друга!
              </p>
            </div>
          ) : (
            <>
              <div>
                <div className="section-title">Инструменты</div>
                <div className="tools-grid">
                  <button
                    className={`btn ${tool === 'pencil' ? 'btn-active' : ''}`}
                    onClick={() => setTool('pencil')}
                    title="Карандаш"
                    type="button"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    className={`btn ${tool === 'eraser' ? 'btn-active' : ''}`}
                    onClick={() => setTool('eraser')}
                    title="Ластик (или ПКМ)"
                    type="button"
                  >
                    <Eraser size={15} />
                  </button>
                  <button
                    className={`btn ${tool === 'fill' ? 'btn-active' : ''}`}
                    onClick={() => setTool('fill')}
                    title="Заливка"
                    type="button"
                  >
                    <PaintBucket size={15} />
                  </button>
                  <button
                    className={`btn ${tool === 'picker' ? 'btn-active' : ''}`}
                    onClick={() => setTool('picker')}
                    title="Пипетка"
                    type="button"
                  >
                    <Pipette size={15} />
                  </button>
                </div>
              </div>

              <div>
                <div
                  className="section-title"
                  style={{ display: 'flex', justifyContent: 'space-between' }}
                >
                  <span>Цвет</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    style={{
                      width: 28,
                      height: 20,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </div>
                {characterPalette.length > 0 && (
                  <>
                    <div className="hint-text" style={{ marginBottom: 4 }}>
                      Палитра персонажа:
                    </div>
                    <div className="palette-grid" style={{ marginBottom: 8 }}>
                      {characterPalette.map((c) => (
                        <button
                          key={c}
                          className={`swatch ${color.toLowerCase() === c ? 'selected' : ''}`}
                          style={{ background: c }}
                          onClick={() => setColor(c)}
                          type="button"
                        />
                      ))}
                    </div>
                  </>
                )}
                <div className="hint-text" style={{ marginBottom: 4 }}>
                  Базовая палитра:
                </div>
                <div className="palette-grid">
                  {RETRO_PALETTE.map((c) => (
                    <button
                      key={c}
                      className={`swatch ${color.toLowerCase() === c ? 'selected' : ''}`}
                      style={{ background: c }}
                      onClick={() => setColor(c)}
                      type="button"
                    />
                  ))}
                </div>
              </div>

              {editMode === 'rig' ? (
                <div>
                  <div className="section-title">Слои (Части тела)</div>
                  <div className="layers-list">
                    {(
                      [
                        'head',
                        'torso',
                        'cape',
                        'weapon',
                        'frontArm',
                        'backArm',
                        'leftLeg',
                        'rightLeg',
                      ] as PartName[]
                    ).map((p) => (
                      <button
                        key={p}
                        className={`layer-btn ${activePart === p ? 'selected' : ''}`}
                        onClick={() => setActivePart(p)}
                        type="button"
                      >
                        <span>{PART_LABELS[p]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <button className="btn" onClick={handleRebuildAnimations} type="button">
                  <RefreshCw size={14} />
                  Пересобрать кадры из базы
                </button>
              )}
            </>
          )}
        </aside>

        <section className="canvas-stage">
          <div className="canvas-toolbar">
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className="btn"
                onClick={handleUndo}
                disabled={historyIdx <= 0}
                title="Отменить"
                type="button"
              >
                <Undo2 size={15} />
              </button>
              <button
                className="btn"
                onClick={handleRedo}
                disabled={historyIdx >= history.length - 1}
                title="Повторить"
                type="button"
              >
                <Redo2 size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className={`btn ${showGrid ? 'btn-active' : ''}`}
                onClick={() => setShowGrid(!showGrid)}
                type="button"
              >
                <Grid size={14} />
                Сетка
              </button>
              {editMode !== 'skeleton' && (
                <button
                  className={`btn ${mirrorX ? 'btn-active' : ''}`}
                  onClick={() => setMirrorX(!mirrorX)}
                  type="button"
                >
                  Зеркало X
                </button>
              )}
              {editMode === 'frame' && (
                <button
                  className={`btn ${onionSkin ? 'btn-active' : ''}`}
                  onClick={() => setOnionSkin(!onionSkin)}
                  type="button"
                >
                  Шлейф
                </button>
              )}
            </div>
          </div>

          <div className="pixel-canvas-wrap">
            <canvas
              ref={mainCanvasRef}
              width={canvasPx}
              height={canvasPx}
              className="pixel-canvas"
              style={{
                width: '100%',
                maxWidth: 512,
                aspectRatio: '1 / 1',
                cursor: editMode === 'skeleton' ? (hoveredJoint ? 'grab' : 'default') : 'crosshair',
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onContextMenu={(e) => e.preventDefault()}
            />
          </div>

          <span className="hint-text">
            Холст {gridSize}×{gridSize} • Ракурс: {VIEW_LABELS[view]}
            {editMode === 'skeleton' && hoveredJoint ? ` • ${JOINT_LABELS[hoveredJoint]}` : ''}
          </span>
        </section>

        <aside className="panel">
          <div>
            <div className="section-title">Предпросмотр ({VIEW_LABELS[view]})</div>
            <div className="preview-box">
              <canvas
                ref={previewCanvasRef}
                width={192}
                height={192}
                className="preview-canvas"
              />

              <div style={{ display: 'flex', gap: 6, width: '100%' }}>
                <button
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => setIsPlaying(!isPlaying)}
                  type="button"
                >
                  {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  {isPlaying ? 'Пауза' : 'Играть'}
                </button>
                <select
                  className="btn"
                  value={previewBg}
                  onChange={(e) => setPreviewBg(e.target.value as 'transparent' | 'dark' | 'grass')}
                >
                  <option value="dark">Тёмный фон</option>
                  <option value="grass">Трава</option>
                  <option value="transparent">Прозрачный</option>
                </select>
              </div>

              <label className="field-label" style={{ width: '100%' }}>
                <span>Скорость: {fps} FPS</span>
                <input
                  type="range"
                  min={2}
                  max={16}
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                />
              </label>
            </div>
          </div>

          <div>
            <div className="section-title">Действие</div>
            <div className="anim-tabs">
              {(['idle', 'walk', 'attack', 'jump'] as AnimationType[]).map((anim) => (
                <button
                  key={anim}
                  className={`btn ${activeAnim === anim ? 'btn-active' : ''}`}
                  onClick={() => setActiveAnim(anim)}
                  type="button"
                >
                  {ANIMATION_LABELS[anim]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="section-title">Кадры (нажмите для правки)</div>
            <div
              className="frames-strip"
              style={{
                gridTemplateColumns: `repeat(${Math.min(3, frameCount)}, 1fr)`,
              }}
            >
              {animations[activeAnim].map((grid, idx) => (
                <FrameThumb
                  key={idx}
                  grid={grid}
                  label={`#${idx + 1}`}
                  selected={selectedFrameIdx % frameCount === idx}
                  onClick={() => {
                    setSelectedFrameIdx(idx);
                    setIsPlaying(false);
                    setEditMode('frame');
                  }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="section-title">Экспорт</div>
            <div className="export-stack">
              <button
                className="btn btn-success"
                onClick={() =>
                  exportAnimatedGif(
                    animations[activeAnim],
                    fps,
                    previewBg === 'dark' ? '#0b0d14' : previewBg === 'grass' ? '#1e293b' : null,
                    `character-${view}-${activeAnim}.gif`
                  )
                }
                type="button"
              >
                <Download size={15} />
                Скачать GIF ({ANIMATION_LABELS[activeAnim]})
              </button>

              <button
                className="btn"
                onClick={() =>
                  exportSpriteSheetPng(animations, `spritesheet-${view}.png`)
                }
                type="button"
              >
                <Download size={15} />
                Sprite Sheet PNG ({frameCount}×4)
              </button>

              <button
                className="btn"
                onClick={() =>
                  exportSingleFramePng(
                    animations[activeAnim][selectedFrameIdx % frameCount],
                    `character-${view}.png`
                  )
                }
                type="button"
              >
                <Download size={15} />
                Текущий кадр PNG
              </button>

              <button
                className="btn"
                onClick={() =>
                  exportJsonData(
                    { prompt, viewsParts, viewsAnims, viewsSkels },
                    'pixelforge-project.json'
                  )
                }
                type="button"
              >
                <Download size={15} />
                Сохранить проект (.json)
              </button>
            </div>
          </div>
        </aside>
      </main>

      {showAiModal && (
        <div className="modal-backdrop" onClick={() => setShowAiModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 16 }}>Ключи API для нейросети</h3>
            <p className="hint-text">
              Вставьте ключ от <b>aihorde.net/register</b> или <b>enter.pollinations.ai</b> (<code>sk_...</code>).
            </p>
            <label className="field-label">
              Ключ генерации картинок
              <input
                className="prompt-input"
                type="password"
                value={imageApiKey}
                onChange={(e) => setImageApiKey(e.target.value)}
                placeholder="sk_... или ключ AI Horde"
              />
            </label>
            <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />
            <label className="field-label">
              OpenAI API Base URL
              <input
                className="prompt-input"
                value={aiBaseUrl}
                onChange={(e) => setAiBaseUrl(e.target.value)}
              />
            </label>
            <label className="field-label">
              Модель
              <input
                className="prompt-input"
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
              />
            </label>
            <label className="field-label">
              OpenAI API Key
              <input
                className="prompt-input"
                type="password"
                value={aiKey}
                onChange={(e) => setAiKey(e.target.value)}
                placeholder="sk-..."
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button
                className="btn"
                onClick={() => {
                  setAiKey('');
                  setImageApiKey('');
                }}
                type="button"
              >
                Сбросить ключи
              </button>
              <button className="btn btn-primary" onClick={() => setShowAiModal(false)} type="button">
                Готово
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
