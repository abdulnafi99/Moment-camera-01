import { DateStampFormat, FilmEffectSettings, FilterId, PlacedSticker } from '../types/film';
import { drawPlacedStickersOnCanvas } from './stickerEngine';

/**
 * Film Color Science Profile
 * Every filter has its own channel curve, shadow/highlight tint, saturation,
 * contrast, and lift so that real-time preview and exported JPEG match 100%.
 */
interface FilterColorProfile {
  rGain: number;
  gGain: number;
  bGain: number;
  rShadow: number;
  gShadow: number;
  bShadow: number;
  rHighlight: number;
  gHighlight: number;
  bHighlight: number;
  contrast: number;
  saturation: number;
  brightness: number;
  lift: number;
  monochrome: boolean;
}

const FILTER_PROFILES: Record<FilterId, FilterColorProfile> = {
  gold200: {
    rGain: 1.07,
    gGain: 1.03,
    bGain: 0.90,
    rShadow: 8,
    gShadow: 4,
    bShadow: -4,
    rHighlight: 12,
    gHighlight: 7,
    bHighlight: -10,
    contrast: 0.96,
    saturation: 1.10,
    brightness: 4,
    lift: 6,
    monochrome: false,
  },
  portra400: {
    rGain: 1.04,
    gGain: 1.01,
    bGain: 0.97,
    rShadow: 10,
    gShadow: 6,
    bShadow: 4,
    rHighlight: 8,
    gHighlight: 4,
    bHighlight: -2,
    contrast: 0.91,
    saturation: 0.95,
    brightness: 6,
    lift: 10,
    monochrome: false,
  },
  colorplus200: {
    rGain: 1.08,
    gGain: 1.01,
    bGain: 0.88,
    rShadow: 12,
    gShadow: 3,
    bShadow: -6,
    rHighlight: 10,
    gHighlight: 5,
    bHighlight: -12,
    contrast: 1.05,
    saturation: 1.18,
    brightness: 2,
    lift: 7,
    monochrome: false,
  },
  rayaWarm: {
    rGain: 1.09,
    gGain: 1.04,
    bGain: 0.89,
    rShadow: 9,
    gShadow: 5,
    bShadow: -2,
    rHighlight: 14,
    gHighlight: 9,
    bHighlight: -8,
    contrast: 0.95,
    saturation: 1.12,
    brightness: 7,
    lift: 5,
    monochrome: false,
  },
  vintage: {
    rGain: 1.03,
    gGain: 1.00,
    bGain: 0.92,
    rShadow: 16,
    gShadow: 12,
    bShadow: 6,
    rHighlight: 6,
    gHighlight: 3,
    bHighlight: -8,
    contrast: 0.88,
    saturation: 0.78,
    brightness: 3,
    lift: 16,
    monochrome: false,
  },
  disposable: {
    rGain: 1.05,
    gGain: 1.02,
    bGain: 0.92,
    rShadow: -4,
    gShadow: 4,
    bShadow: -2,
    rHighlight: 14,
    gHighlight: 10,
    bHighlight: -4,
    contrast: 1.22,
    saturation: 1.14,
    brightness: 5,
    lift: 2,
    monochrome: false,
  },
  bw: {
    rGain: 1.0,
    gGain: 1.0,
    bGain: 1.0,
    rShadow: 4,
    gShadow: 3,
    bShadow: 2,
    rHighlight: 4,
    gHighlight: 3,
    bHighlight: 0,
    contrast: 1.20,
    saturation: 0,
    brightness: 2,
    lift: 6,
    monochrome: true,
  },
  hasselblad: {
    rGain: 1.02,
    gGain: 1.01,
    bGain: 0.99,
    rShadow: -2,
    gShadow: 1,
    bShadow: 3,
    rHighlight: 6,
    gHighlight: 5,
    bHighlight: 1,
    contrast: 1.06,
    saturation: 1.03,
    brightness: 3,
    lift: 2,
    monochrome: false,
  },
  arri: {
    rGain: 1.03,
    gGain: 1.01,
    bGain: 0.95,
    rShadow: -5,
    gShadow: 3,
    bShadow: 7,
    rHighlight: 10,
    gHighlight: 5,
    bHighlight: -7,
    contrast: 0.94,
    saturation: 0.96,
    brightness: 4,
    lift: 8,
    monochrome: false,
  },
  animeSky: {
    rGain: 0.98,
    gGain: 1.03,
    bGain: 1.08,
    rShadow: 4,
    gShadow: 6,
    bShadow: 14,
    rHighlight: 4,
    gHighlight: 10,
    bHighlight: 16,
    contrast: 1.04,
    saturation: 1.24,
    brightness: 8,
    lift: 6,
    monochrome: false,
  },
  animeGhibli: {
    rGain: 1.03,
    gGain: 1.05,
    bGain: 0.96,
    rShadow: 6,
    gShadow: 10,
    bShadow: 6,
    rHighlight: 12,
    gHighlight: 10,
    bHighlight: -4,
    contrast: 0.93,
    saturation: 1.12,
    brightness: 7,
    lift: 9,
    monochrome: false,
  },
  anime90s: {
    rGain: 1.04,
    gGain: 0.99,
    bGain: 1.03,
    rShadow: 12,
    gShadow: 2,
    bShadow: 14,
    rHighlight: 12,
    gHighlight: 6,
    bHighlight: -6,
    contrast: 0.92,
    saturation: 1.08,
    brightness: 5,
    lift: 12,
    monochrome: false,
  },
  original: {
    rGain: 1.0,
    gGain: 1.0,
    bGain: 1.0,
    rShadow: 0,
    gShadow: 0,
    bShadow: 0,
    rHighlight: 0,
    gHighlight: 0,
    bHighlight: 0,
    contrast: 1.0,
    saturation: 1.0,
    brightness: 0,
    lift: 0,
    monochrome: false,
  },
};

// Reusable 256-entry RGB lookup tables + cached grain tile for smooth 30-60fps live canvas rendering
const clampByte = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

let cachedGrainTile: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement {
  if (cachedGrainTile) return cachedGrainTile;
  const size = 256;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (tctx) {
    const img = tctx.createImageData(size, size);
    const data = img.data;
    // Generate organic mid-gray centered grain (overlay-ready)
    let seed = 133742;
    for (let i = 0; i < data.length; i += 4) {
      // Box-muller-like triangular noise for film-like silver halide grain
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n1 = (seed & 0xffff) / 65535;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n2 = (seed & 0xffff) / 65535;
      const val = Math.round(128 + (n1 + n2 - 1) * 56);
      data[i] = val;
      data[i + 1] = val - 1; // subtle warm-neutral silver grain
      data[i + 2] = val - 3;
      data[i + 3] = 255;
    }
    tctx.putImageData(img, 0, 0);
  }
  cachedGrainTile = tile;
  return tile;
}

/**
 * Formats a timestamp into classic retro analog camera quartz date stamp strings.
 */
export function formatAnalogDateStamp(timestamp: number, format: DateStampFormat): string {
  const date = new Date(timestamp);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const day = String(date.getDate()).padStart(2, '0');
  const monthIdx = date.getMonth();
  const monthNum = String(monthIdx + 1).padStart(2, '0');
  const monthName = months[monthIdx];
  const yearFull = date.getFullYear();
  const yearShort = String(yearFull).slice(-2);

  switch (format) {
    case 'YY MM DD':
      return `'${yearShort} ${monthNum} ${day}`;
    case 'MMM DD YY':
      return `${monthName} ${day} '${yearShort}`;
    case 'DD MMM YYYY':
    default:
      return `${day} ${monthName} ${yearFull}`;
  }
}

/**
 * Builds precomputed 256-entry RGB channel LUTs combining the selected Kodak
 * film stock profile with user Warmth, Exposure, and Contrast adjustments.
 */
function buildChannelLuts(filterId: FilterId, effects: FilmEffectSettings) {
  const profile = FILTER_PROFILES[filterId];
  const rLut = new Uint8Array(256);
  const gLut = new Uint8Array(256);
  const bLut = new Uint8Array(256);

  const userExposure = effects.exposure * 0.92; // -59.8 to +59.8
  const userContrast = Math.max(0.32, 1 + effects.contrast / 100); // 0.35 to 1.65
  const userWarmth = effects.warmth * 0.55; // shifts R+ and B-

  const combinedContrast = profile.contrast * userContrast;
  const baseBrightness = profile.brightness + userExposure;

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    const shadowWeight = (1 - t) * (1 - t);
    const highlightWeight = t * t;

    // Soft analog film S-curve compression in highlights
    let base = i;
    base = (base - 128) * combinedContrast + 128 + baseBrightness;
    // Gentle highlight roll-off for filmic dynamic range
    if (base > 215) {
      base = 215 + (base - 215) * 0.68;
    }
    base = base * (1 - profile.lift / 255) + profile.lift;

    const rVal =
      base * profile.rGain +
      profile.rShadow * shadowWeight +
      profile.rHighlight * highlightWeight +
      userWarmth;

    const gVal =
      base * profile.gGain +
      profile.gShadow * shadowWeight +
      profile.gHighlight * highlightWeight +
      userWarmth * 0.2;

    const bVal =
      base * profile.bGain +
      profile.bShadow * shadowWeight +
      profile.bHighlight * highlightWeight -
      userWarmth * 0.9;

    rLut[i] = clampByte(rVal);
    gLut[i] = clampByte(gVal);
    bLut[i] = clampByte(bVal);
  }

  return { rLut, gLut, bLut, profile };
}

/**
 * Applies pixel-level Kodak color grading, grain, light leak, vignette,
 * and optional quartz date stamp directly onto the target 2D canvas.
 */
export function renderFilmEffectPipeline(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  filterId: FilterId,
  effects: FilmEffectSettings,
  options: {
    mirror?: boolean;
    timestamp?: number;
    animateGrain?: boolean;
    skipHeavyGrainOnLowRes?: boolean;
    zoom?: number;
  } = {}
): void {
  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const width = targetCanvas.width;
  const height = targetCanvas.height;
  if (width === 0 || height === 0) return;

  // Calculate source cover crop so aspect ratio fills cleanly without stretching
  const srcWidth =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const srcHeight =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  if (!srcWidth || !srcHeight) return;

  const srcRatio = srcWidth / srcHeight;
  const dstRatio = width / height;

  let sx = 0;
  let sy = 0;
  let sWidth = srcWidth;
  let sHeight = srcHeight;

  if (srcRatio > dstRatio) {
    sWidth = srcHeight * dstRatio;
    sx = (srcWidth - sWidth) / 2;
  } else {
    sHeight = srcWidth / dstRatio;
    sy = (srcHeight - sHeight) / 2;
  }

  const zoomFactor = Math.max(1, Math.min(4, options.zoom ?? 1));
  if (zoomFactor > 1) {
    const zoomedW = sWidth / zoomFactor;
    const zoomedH = sHeight / zoomFactor;
    sx += (sWidth - zoomedW) / 2;
    sy += (sHeight - zoomedH) / 2;
    sWidth = zoomedW;
    sHeight = zoomedH;
  }

  ctx.save();
  if (options.mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, sWidth, sHeight, 0, 0, width, height);
  ctx.restore();

  // 1. Pixel Color Grading via LUT + Saturation / Monochrome pass
  const { rLut, gLut, bLut, profile } = buildChannelLuts(filterId, effects);
  const needsPixelPass =
    filterId !== 'original' ||
    effects.warmth !== 0 ||
    effects.exposure !== 0 ||
    effects.contrast !== 0;

  if (needsPixelPass) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const len = data.length;
    const sat = profile.saturation;

    if (profile.monochrome) {
      // Classic B&W Tri-X luminance weighting (slightly elevated red sensitivity for flattering portraits)
      for (let i = 0; i < len; i += 4) {
        const lum = (data[i] * 92 + data[i + 1] * 133 + data[i + 2] * 31) >> 8;
        const graded = rLut[lum];
        data[i] = graded;
        data[i + 1] = graded;
        data[i + 2] = clampByte(graded - 2); // slight warm silver tone
      }
    } else if (Math.abs(sat - 1.0) < 0.01) {
      for (let i = 0; i < len; i += 4) {
        data[i] = rLut[data[i]];
        data[i + 1] = gLut[data[i + 1]];
        data[i + 2] = bLut[data[i + 2]];
      }
    } else {
      // LUT + fast integer saturation interpolation
      const satFixed = Math.round(sat * 256);
      const invSat = 256 - satFixed;
      for (let i = 0; i < len; i += 4) {
        const r = rLut[data[i]];
        const g = gLut[data[i + 1]];
        const b = bLut[data[i + 2]];
        const gray = (r * 77 + g * 150 + b * 29) >> 8;
        data[i] = clampByte((r * satFixed + gray * invSat) >> 8);
        data[i + 1] = clampByte((g * satFixed + gray * invSat) >> 8);
        data[i + 2] = clampByte((b * satFixed + gray * invSat) >> 8);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // 2. Organic Film Grain Overlay
  if (effects.grain > 0 && !options.skipHeavyGrainOnLowRes) {
    const grainTile = getGrainTile();
    ctx.save();
    ctx.globalAlpha = Math.min(0.45, (effects.grain / 100) * 0.36);
    ctx.globalCompositeOperation = 'overlay';
    const pattern = ctx.createPattern(grainTile, 'repeat');
    if (pattern) {
      const offsetX = options.animateGrain ? Math.floor(Math.random() * 128) : 0;
      const offsetY = options.animateGrain ? Math.floor(Math.random() * 128) : 0;
      ctx.translate(-offsetX, -offsetY);
      ctx.fillStyle = pattern;
      ctx.fillRect(offsetX, offsetY, width + 128, height + 128);
    }
    ctx.restore();
  }

  // 3. Analog Light Leak Effect
  if (effects.lightLeak > 0 && effects.lightLeakStyle !== 'none') {
    const intensity = (effects.lightLeak / 100) * 0.68;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    if (effects.lightLeakStyle === 'amber') {
      const grad1 = ctx.createRadialGradient(
        width * 0.04,
        height * 0.28,
        width * 0.02,
        width * 0.04,
        height * 0.28,
        width * 0.65
      );
      grad1.addColorStop(0, `rgba(255, 168, 56, ${intensity})`);
      grad1.addColorStop(0.45, `rgba(232, 92, 36, ${intensity * 0.45})`);
      grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, width, height);
    } else if (effects.lightLeakStyle === 'crimson') {
      const grad2 = ctx.createLinearGradient(width, 0, width * 0.45, height * 0.65);
      grad2.addColorStop(0, `rgba(255, 72, 48, ${intensity * 0.9})`);
      grad2.addColorStop(0.45, `rgba(235, 128, 42, ${intensity * 0.42})`);
      grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, width, height);
    } else {
      // Sunset dual corner wash
      const grad3 = ctx.createRadialGradient(
        width * 0.92,
        height * 0.82,
        width * 0.01,
        width * 0.92,
        height * 0.82,
        width * 0.58
      );
      grad3.addColorStop(0, `rgba(255, 194, 88, ${intensity * 0.85})`);
      grad3.addColorStop(0.5, `rgba(220, 82, 62, ${intensity * 0.35})`);
      grad3.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad3;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  // 4. Optical Lens Vignette
  if (effects.vignette > 0) {
    const vigAlpha = (effects.vignette / 100) * 0.72;
    ctx.save();
    const radius = Math.hypot(width, height) * 0.56;
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      radius * 0.42,
      width / 2,
      height / 2,
      radius
    );
    vig.addColorStop(0, 'rgba(18, 12, 8, 0)');
    vig.addColorStop(0.7, `rgba(18, 12, 8, ${vigAlpha * 0.32})`);
    vig.addColorStop(1, `rgba(14, 9, 6, ${vigAlpha})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 5. Classic 90s Kodak Quartz Date Stamp (bottom-right)
  if (effects.dateStamp) {
    const stampText = formatAnalogDateStamp(options.timestamp ?? Date.now(), effects.dateFormat);
    const fontSize = Math.max(11, Math.round(Math.min(width, height) * 0.033));
    const padX = Math.round(width * 0.048);
    const padY = Math.round(height * 0.045);

    ctx.save();
    ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';

    // Amber LED halation glow
    ctx.shadowColor = 'rgba(255, 118, 32, 0.85)';
    ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.42));
    ctx.fillStyle = 'rgba(255, 142, 48, 0.94)';
    ctx.fillText(stampText, width - padX, height - padY);

    // Crisp bright quartz core
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 198, 112, 0.88)';
    ctx.fillText(stampText, width - padX, height - padY);
    ctx.restore();
  }
}

/**
 * Exports a high-resolution JPEG Blob from a raw captured source canvas.
 */
export async function exportProcessedJpeg(
  rawSourceCanvas: HTMLCanvasElement,
  filterId: FilterId,
  effects: FilmEffectSettings,
  timestamp: number,
  quality = 0.94,
  stickers: PlacedSticker[] = []
): Promise<{ blob: Blob; thumbnailBlob: Blob; width: number; height: number }> {
  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = rawSourceCanvas.width;
  fullCanvas.height = rawSourceCanvas.height;

  renderFilmEffectPipeline(rawSourceCanvas, fullCanvas, filterId, effects, {
    mirror: false, // raw capture is already un-mirrored/oriented properly
    timestamp,
    animateGrain: false,
  });

  if (stickers.length > 0) {
    const fullCtx = fullCanvas.getContext('2d');
    if (fullCtx) {
      drawPlacedStickersOnCanvas(fullCtx, stickers, fullCanvas.width, fullCanvas.height);
    }
  }

  const thumbWidth = 360;
  const thumbHeight = Math.round((rawSourceCanvas.height / rawSourceCanvas.width) * thumbWidth);
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = thumbWidth;
  thumbCanvas.height = thumbHeight;
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(fullCanvas, 0, 0, thumbWidth, thumbHeight);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    fullCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode JPEG'))),
      'image/jpeg',
      quality
    );
  });

  const thumbnailBlob = await new Promise<Blob>((resolve, reject) => {
    thumbCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode thumbnail'))),
      'image/jpeg',
      0.82
    );
  });

  return {
    blob,
    thumbnailBlob,
    width: fullCanvas.width,
    height: fullCanvas.height,
  };
}
