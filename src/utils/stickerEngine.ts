import { PlacedSticker, StickerId } from '../types/film';

export interface StickerTemplate {
  id: StickerId;
  label: string;
  occasion: string;
  aspectRatio: number; // width / height
}

export const STICKER_TEMPLATES: StickerTemplate[] = [
  {
    id: 'hariRaya2027',
    label: 'Selamat Hari Raya 2027',
    occasion: 'Aidilfitri',
    aspectRatio: 2.35,
  },
  {
    id: 'maafZahirBatin',
    label: 'Maaf Zahir & Batin',
    occasion: 'Aidilfitri',
    aspectRatio: 2.25,
  },
  {
    id: 'happyBirthday',
    label: 'Happy Birthday',
    occasion: 'Birthday',
    aspectRatio: 2.2,
  },
  {
    id: 'pengantinBaru',
    label: 'Selamat Pengantin Baru',
    occasion: 'Kenduri',
    aspectRatio: 2.4,
  },
  {
    id: 'openHouse2027',
    label: 'Open House 2027',
    occasion: 'Majlis',
    aspectRatio: 2.25,
  },
  {
    id: 'familyGathering',
    label: 'Family Gathering',
    occasion: 'Keluarga',
    aspectRatio: 2.3,
  },
  {
    id: 'syukurBahagia',
    label: 'Syukur & Bahagia',
    occasion: 'Kesyukuran',
    aspectRatio: 2.2,
  },
  {
    id: 'kodakMoment27',
    label: "Kodak Moment '27",
    occasion: 'Klasik',
    aspectRatio: 2.3,
  },
];

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawCrescent(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(cx + r * 0.36, cy - r * 0.14, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKetupatDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  const half = size * 0.5;
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(1.5, size * 0.1);
  ctx.fillRect(-half, -half, size, size);
  ctx.strokeRect(-half, -half, size, size);
  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.lineTo(half, 0);
  ctx.moveTo(0, -half);
  ctx.lineTo(0, half);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a crisp retro-analog sticker centered at (0, 0) in a 360px-wide coordinate space,
 * then scales cleanly to `targetWidth`.
 */
export function drawStickerArtwork(
  ctx: CanvasRenderingContext2D,
  stickerId: StickerId,
  targetWidth: number
): void {
  const tpl = STICKER_TEMPLATES.find((t) => t.id === stickerId) ?? STICKER_TEMPLATES[0];
  const baseW = 360;
  const baseH = Math.round(baseW / tpl.aspectRatio);
  const scale = targetWidth / baseW;

  ctx.save();
  ctx.scale(scale, scale);

  // Subtle retro print shadow
  ctx.shadowColor = 'rgba(15, 11, 8, 0.38)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  const x = -baseW / 2;
  const y = -baseH / 2;

  switch (stickerId) {
    case 'hariRaya2027': {
      // Deep emerald-brown stamp with vintage gold rim
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 24);
      ctx.fillStyle = '#1D3327';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#E8B94F';
      ctx.stroke();

      drawRoundedRectPath(ctx, x + 13, y + 13, baseW - 26, baseH - 26, 18);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(244, 235, 221, 0.35)';
      ctx.stroke();

      // Crescent & star accent on left (drawn via offscreen layer so destination-out doesn't punch bg)
      const iconCanvas = document.createElement('canvas');
      iconCanvas.width = 64;
      iconCanvas.height = 64;
      const ictx = iconCanvas.getContext('2d');
      if (ictx) {
        drawCrescent(ictx, 28, 32, 17, '#E8B94F');
        ictx.fillStyle = '#F4EBDD';
        drawStar(ictx, 45, 23, 6.5, 3, 5);
        ictx.fill();
        ctx.drawImage(iconCanvas, x + 22, y + baseH / 2 - 32, 60, 60);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#E8B94F';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText('AIDILFITRI · 1448H', x + 90, -22);

      ctx.fillStyle = '#F4EBDD';
      ctx.font = '700 26px "Fraunces", Georgia, serif';
      ctx.fillText('Selamat Hari Raya', x + 90, 9);

      ctx.fillStyle = '#E8B94F';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText('2027', x + 90, 40);
      break;
    }

    case 'maafZahirBatin': {
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 22);
      ctx.fillStyle = '#F4EBDD';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#30251F';
      ctx.stroke();

      drawRoundedRectPath(ctx, x + 13, y + 13, baseW - 26, baseH - 26, 16);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#C99634';
      ctx.stroke();

      drawKetupatDiamond(ctx, x + 52, 0, 28, '#E8B94F', '#30251F');

      ctx.textAlign = 'left';
      ctx.fillStyle = '#8F6422';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText('SALAM SYAWAL', x + 88, -18);

      ctx.fillStyle = '#30251F';
      ctx.font = '700 25px "Fraunces", Georgia, serif';
      ctx.fillText('Maaf Zahir & Batin', x + 88, 13);

      ctx.fillStyle = '#5C483D';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Kosong-kosong · Raya 2027', x + 88, 36);
      break;
    }

    case 'happyBirthday': {
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 26);
      ctx.fillStyle = '#E8B94F';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#171513';
      ctx.stroke();

      // Retro starburst left & right
      ctx.fillStyle = '#171513';
      drawStar(ctx, x + 46, 0, 18, 8, 8);
      ctx.fill();
      drawStar(ctx, -x - 46, 0, 12, 5, 8);
      ctx.fill();

      ctx.fillStyle = '#F4EBDD';
      drawStar(ctx, x + 46, 0, 7, 3, 4);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#30251F';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText('MAKE A WISH · CELEBRATE', 4, -22);

      ctx.fillStyle = '#171513';
      ctx.font = '700 30px "Fraunces", Georgia, serif';
      ctx.fillText('Happy Birthday!', 4, 14);

      ctx.fillStyle = '#30251F';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Captured on Kodak Moments', 4, 38);
      break;
    }

    case 'pengantinBaru': {
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 24);
      ctx.fillStyle = '#F4EBDD';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#B8893A';
      ctx.stroke();

      drawRoundedRectPath(ctx, x + 13, y + 13, baseW - 26, baseH - 26, 18);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(48, 37, 31, 0.28)';
      ctx.stroke();

      // Double gold rings motif
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#C99634';
      ctx.beginPath();
      ctx.arc(-14, -30, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-2, -30, 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#30251F';
      ctx.font = '700 25px "Fraunces", Georgia, serif';
      ctx.fillText('Selamat Pengantin Baru', 0, 10);

      ctx.fillStyle = '#7A5F4D';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText('WALIMATULURUS · FOREVER BEGINS', 0, 34);
      break;
    }

    case 'openHouse2027': {
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 20);
      ctx.fillStyle = '#30251F';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#E8B94F';
      ctx.stroke();

      // Ticket notches
      ctx.fillStyle = '#E8B94F';
      ctx.fillRect(x + 22, y + 20, baseW - 44, 2);
      ctx.fillRect(x + 22, -y - 22, baseW - 44, 2);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#E8B94F';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText('RUMAH TERBUKA · JOM SINGGAH', 0, -20);

      ctx.fillStyle = '#F4EBDD';
      ctx.font = '700 28px "Fraunces", Georgia, serif';
      ctx.fillText('Open House 2027', 0, 14);

      ctx.fillStyle = '#D8C8AD';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Good Food · Warm Company', 0, 37);
      break;
    }

    case 'familyGathering': {
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 22);
      ctx.fillStyle = '#EFE3CF';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#5D4032';
      ctx.stroke();

      ctx.fillStyle = '#C86D44';
      drawStar(ctx, x + 36, -4, 11, 5, 5);
      ctx.fill();
      drawStar(ctx, -x - 36, -4, 11, 5, 5);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#7A5442';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText('TOGETHER IS OUR FAVORITE PLACE', 0, -22);

      ctx.fillStyle = '#30251F';
      ctx.font = '700 27px "Fraunces", Georgia, serif';
      ctx.fillText('Family Gathering', 0, 12);

      ctx.fillStyle = '#5D4032';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Memories Worth Keeping', 0, 36);
      break;
    }

    case 'syukurBahagia': {
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 24);
      ctx.fillStyle = '#231C18';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#E8B94F';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#E8B94F';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText('ALHAMDULILLAH · BLESSED DAY', 0, -20);

      ctx.fillStyle = '#F4EBDD';
      ctx.font = '700 27px "Fraunces", Georgia, serif';
      ctx.fillText('Syukur & Bahagia', 0, 13);

      ctx.fillStyle = '#D8C8AD';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Majlis Kesyukuran & Doa Selamat', 0, 36);
      break;
    }

    case 'kodakMoment27':
    default: {
      drawRoundedRectPath(ctx, x + 6, y + 6, baseW - 12, baseH - 12, 16);
      ctx.fillStyle = '#171513';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#E8B94F';
      ctx.stroke();

      // Sprocket holes top & bottom
      ctx.fillStyle = '#E8B94F';
      for (let i = -5; i <= 5; i++) {
        drawRoundedRectPath(ctx, i * 28 - 7, y + 14, 14, 9, 2);
        ctx.fill();
        drawRoundedRectPath(ctx, i * 28 - 7, -y - 23, 14, 9, 2);
        ctx.fill();
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#E8B94F';
      ctx.font = '700 24px "Fraunces", Georgia, serif';
      ctx.fillText("Kodak Moment '27", 0, 6);

      ctx.fillStyle = '#F4EBDD';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText('35MM ANALOG MEMORY', 0, 27);
      break;
    }
  }

  ctx.restore();
}

const previewCache = new Map<StickerId, string>();

/**
 * Generates and caches a crisp transparent PNG data URL for live preview and dragging.
 */
export function getStickerPreviewDataUrl(stickerId: StickerId): string {
  const cached = previewCache.get(stickerId);
  if (cached) return cached;

  const tpl = STICKER_TEMPLATES.find((t) => t.id === stickerId) ?? STICKER_TEMPLATES[0];
  const width = 420;
  const height = Math.round(width / tpl.aspectRatio) + 28; // +28 padding for drop shadow
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.translate(width / 2, height / 2);
    drawStickerArtwork(ctx, stickerId, width - 24);
  }
  const url = canvas.toDataURL('image/png');
  previewCache.set(stickerId, url);
  return url;
}

/**
 * Bakes all placed stickers into the final exported Canvas at full resolution.
 */
export function drawPlacedStickersOnCanvas(
  ctx: CanvasRenderingContext2D,
  stickers: PlacedSticker[],
  canvasWidth: number,
  canvasHeight: number
): void {
  if (!stickers.length) return;
  const baseStickerWidth = canvasWidth * 0.38;

  for (const sticker of stickers) {
    ctx.save();
    ctx.translate(sticker.x * canvasWidth, sticker.y * canvasHeight);
    ctx.rotate((sticker.rotation * Math.PI) / 180);
    drawStickerArtwork(ctx, sticker.stickerId, baseStickerWidth * sticker.scale);
    ctx.restore();
  }
}
