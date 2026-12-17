import QRCode from 'qrcode';
import { DEFAULT_EFFECT_SETTINGS } from '../types/film';
import { WeddingEventConfig, WeddingFilterPreset } from '../types/wedding';
import { renderFilmEffectPipeline } from './filmEngine';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 3);
}

/**
 * Renders the filtered 1:1 raw wedding frame onto a target canvas using the selected
 * romantic Polaroid preset.
 */
export function renderWeddingFilteredFrame(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  preset: WeddingFilterPreset,
  options: {
    mirror?: boolean;
    zoom?: number;
    animateGrain?: boolean;
    skipHeavyGrainOnLowRes?: boolean;
  } = {}
): void {
  renderFilmEffectPipeline(
    source,
    targetCanvas,
    preset.filterId,
    {
      ...DEFAULT_EFFECT_SETTINGS,
      grain: preset.grain,
      vignette: preset.vignette,
      warmth: preset.warmthOffset,
      exposure: preset.exposureOffset,
      contrast: preset.contrastOffset,
      dateStamp: false,
      lightLeak: 0,
    },
    {
      mirror: options.mirror,
      zoom: options.zoom,
      animateGrain: options.animateGrain,
      skipHeavyGrainOnLowRes: options.skipHeavyGrainOnLowRes,
    }
  );
}

/**
 * Exports a high-resolution PNG Blob containing the complete Ivory Polaroid frame,
 * champagne hairline border, filtered 1:1 photo, couple name, wedding date,
 * guest wish, and guest name.
 */
export async function exportWeddingPolaroidPng(
  rawSquareCanvas: HTMLCanvasElement,
  preset: WeddingFilterPreset,
  config: WeddingEventConfig,
  guestName: string,
  guestWish: string
): Promise<{ blob: Blob; thumbnailBlob: Blob; width: number; height: number }> {
  const cardWidth = 1080;
  const cardHeight = 1380;
  const sidePad = 68;
  const topPad = 76;
  const photoSize = cardWidth - sidePad * 2; // 944x944 1:1 square

  // Filter full-resolution square photo first
  const filteredPhotoCanvas = document.createElement('canvas');
  filteredPhotoCanvas.width = photoSize;
  filteredPhotoCanvas.height = photoSize;
  renderWeddingFilteredFrame(rawSquareCanvas, filteredPhotoCanvas, preset, {
    mirror: false,
    animateGrain: false,
  });

  const canvas = document.createElement('canvas');
  canvas.width = cardWidth;
  canvas.height = cardHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context');
  }

  // 1. Soft Ivory Polaroid Card Base
  ctx.fillStyle = '#FDFBF6';
  ctx.fillRect(0, 0, cardWidth, cardHeight);

  // Subtle top/bottom warm ivory paper gradient sheen
  const paperGrad = ctx.createLinearGradient(0, 0, cardWidth, cardHeight);
  paperGrad.addColorStop(0, 'rgba(255, 252, 245, 0.5)');
  paperGrad.addColorStop(1, 'rgba(241, 232, 214, 0.45)');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, cardWidth, cardHeight);

  // Subtle outer champagne gold hairline frame
  ctx.strokeStyle = 'rgba(200, 164, 93, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, cardWidth - 40, cardHeight - 40);

  // Small Walimatul Urus top header above photo
  const coupleText = config.coupleName.trim() || 'Aiman & Hana';
  const dateText = config.weddingDate.trim() || '17.12.2026';

  ctx.fillStyle = '#5F7464';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WALIMATUL URUS', sidePad, 48);

  ctx.fillStyle = '#9C7D40';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(dateText, cardWidth - sidePad, 48);

  // 2. Draw filtered 1:1 wedding photo with crisp sage/champagne inner hairline
  ctx.drawImage(filteredPhotoCanvas, sidePad, topPad, photoSize, photoSize);
  ctx.strokeStyle = 'rgba(95, 116, 100, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(sidePad, topPad, photoSize, photoSize);

  // 3. Bottom Polaroid Margin — Couple title, guest wish & guest signature
  const marginTop = topPad + photoSize;
  const centerX = cardWidth / 2;

  // Couple Title
  ctx.fillStyle = '#2C2824';
  ctx.font = '600 34px "Fraunces", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(coupleText, centerX, marginTop + 26);

  // Champagne decorative divider line
  ctx.strokeStyle = 'rgba(200, 164, 93, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX - 75, marginTop + 74);
  ctx.lineTo(centerX + 75, marginTop + 74);
  ctx.stroke();

  // Guest Wish (handwritten italic editorial look)
  const cleanWish = guestWish.trim() || 'Selamat Pengantin Baru!';
  ctx.fillStyle = '#332E29';
  ctx.font = 'italic 500 38px "Fraunces", Georgia, serif';
  const wishLines = wrapCanvasText(ctx, `"${cleanWish}"`, photoSize - 40);
  const lineHeight = 48;
  let wishY = marginTop + 98;
  for (const line of wishLines) {
    ctx.fillText(line, centerX, wishY);
    wishY += lineHeight;
  }

  // Guest Name signature
  const cleanGuest = guestName.trim();
  if (cleanGuest) {
    ctx.fillStyle = '#5F7464';
    ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`— ${cleanGuest}`, centerX, Math.min(cardHeight - 78, wishY + 14));
  }

  // Quiet bottom Polaroid footer mark
  ctx.fillStyle = 'rgba(125, 114, 98, 0.72)';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${coupleText} · ${dateText} · KENANGAN TETAMU`, centerX, cardHeight - 44);

  // Encode PNG Blob
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode Polaroid PNG'))),
      'image/png'
    );
  });

  // Thumbnail JPEG for Gallery grid
  const thumbWidth = 360;
  const thumbHeight = Math.round((cardHeight / cardWidth) * thumbWidth);
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = thumbWidth;
  thumbCanvas.height = thumbHeight;
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(canvas, 0, 0, thumbWidth, thumbHeight);
  }
  const thumbnailBlob = await new Promise<Blob>((resolve, reject) => {
    thumbCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode thumbnail'))),
      'image/jpeg',
      0.85
    );
  });

  return { blob, thumbnailBlob, width: cardWidth, height: cardHeight };
}

/**
 * Generates a print-ready Walimatul Urus QR Table Card PNG ("Scan & Snap Kenangan Kami!")
 * complete with a real scannable QR code pointing to the guest camera link.
 */
export async function exportQrTableCardPng(
  config: WeddingEventConfig,
  qrUrl: string
): Promise<Blob> {
  const cardWidth = 1200;
  const cardHeight = 1680;
  const canvas = document.createElement('canvas');
  canvas.width = cardWidth;
  canvas.height = cardHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create QR card canvas');
  }

  // 1. Ivory background
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, cardWidth, cardHeight);

  // Soft sage header & footer botanical bands
  ctx.fillStyle = 'rgba(95, 116, 100, 0.08)';
  ctx.fillRect(54, 54, cardWidth - 108, cardHeight - 108);

  // Double Champagne Gold & Sage borders
  ctx.strokeStyle = '#C8A45D';
  ctx.lineWidth = 4;
  ctx.strokeRect(54, 54, cardWidth - 108, cardHeight - 108);

  ctx.strokeStyle = 'rgba(95, 116, 100, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, cardWidth - 144, cardHeight - 144);

  const centerX = cardWidth / 2;

  // Header Kicker
  ctx.fillStyle = '#5F7464';
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('WALIMATUL URUS', centerX, 138);

  // Couple Name
  const coupleText = config.coupleName.trim() || 'Aiman & Hana';
  const dateText = config.weddingDate.trim() || '17.12.2026';

  ctx.fillStyle = '#2C2824';
  ctx.font = '600 72px "Fraunces", Georgia, serif';
  ctx.fillText(coupleText, centerX, 192);

  // Date
  ctx.fillStyle = '#9C7D40';
  ctx.font = '500 28px "JetBrains Mono", monospace';
  ctx.fillText(dateText, centerX, 290);

  // Divider
  ctx.strokeStyle = 'rgba(200, 164, 93, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX - 150, 355);
  ctx.lineTo(centerX + 150, 355);
  ctx.stroke();

  // Headline
  ctx.fillStyle = '#2C2824';
  ctx.font = '600 46px "Fraunces", Georgia, serif';
  ctx.fillText('Scan & Snap Kenangan Kami!', centerX, 402);

  ctx.fillStyle = '#5F7464';
  ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Abadikan momen anda dalam bingkai Polaroid digital', centerX, 470);

  // QR Code Box (White ivory frame)
  const qrSize = 560;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, qrUrl, {
    width: qrSize,
    margin: 2,
    color: {
      dark: '#2C2824',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });

  const boxPad = 38;
  const boxSize = qrSize + boxPad * 2;
  const boxX = centerX - boxSize / 2;
  const boxY = 548;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(boxX, boxY, boxSize, boxSize);
  ctx.strokeStyle = '#C8A45D';
  ctx.lineWidth = 3;
  ctx.strokeRect(boxX, boxY, boxSize, boxSize);

  ctx.drawImage(qrCanvas, boxX + boxPad, boxY + boxPad, qrSize, qrSize);

  // Instructions
  const stepY = boxY + boxSize + 64;
  ctx.fillStyle = '#2C2824';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Cara Guna (Tiada Aplikasi Perlu Dimuat Turun):', centerX, stepY);

  ctx.fillStyle = '#4A453E';
  ctx.font = '500 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('1. Imbas kod QR di atas menggunakan kamera telefon', centerX, stepY + 56);
  ctx.fillText('2. Tangkap gambar Polaroid & pilih penapis romantik', centerX, stepY + 102);
  ctx.fillText('3. Tulis nama & ucapan untuk pengantin lalu simpan PNG', centerX, stepY + 148);

  if (config.disposableEnabled) {
    ctx.fillStyle = '#5F7464';
    ctx.font = '600 23px "JetBrains Mono", monospace';
    ctx.fillText(
      `MOD DISPOSABLE MAJLIS · HAD ${config.disposableLimit} KEPING / TETAMU`,
      centerX,
      stepY + 224
    );
  }

  ctx.fillStyle = '#9C7D40';
  ctx.font = 'italic 500 28px "Fraunces", Georgia, serif';
  ctx.fillText('Terima kasih kerana meraikan hari bahagia kami', centerX, cardHeight - 135);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode QR card PNG'))),
      'image/png'
    );
  });
}

function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Gagal menukar fail gambar'));
        return;
      }
      const commaIdx = reader.result.indexOf(',');
      resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca fail gambar'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Automatically uploads a rendered Polaroid PNG to the host's configured Google Drive folder
 * via the host's Google Apps Script Web App webhook (zero guest login required).
 */
export async function uploadPolaroidToGoogleDrive(
  pngBlob: Blob,
  config: WeddingEventConfig,
  guestName: string,
  guestWish: string,
  capturedAt: number
): Promise<void> {
  const folderIdMatch = (() => {
    const raw = (config.driveFolderUrl || '').trim();
    if (!raw) return null;
    if (/^[a-zA-Z0-9_-]{15,}$/.test(raw)) return raw;
    try {
      const u = new URL(raw);
      if (!u.hostname.includes('google.com')) return null;
      const m = u.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
      if (m?.[1]) return m[1];
      const id = u.searchParams.get('id');
      return id && /^[a-zA-Z0-9_-]{10,}$/.test(id) ? id : null;
    } catch {
      return null;
    }
  })();

  const webhook = (config.driveWebhookUrl || '').trim();
  if (!folderIdMatch) {
    throw new Error('Link folder Google Drive tidak sah.');
  }
  if (!webhook || !webhook.startsWith('https://')) {
    throw new Error('URL Skrip Auto-Upload Google Drive belum diisi.');
  }

  const imageBase64 = await blobToBase64Data(pngBlob);
  const safeGuest = (guestName.trim() || 'tetamu')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  const fileName = `polaroid-${safeGuest}-${capturedAt}.png`;

  const response = await fetch(webhook, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      folderId: folderIdMatch,
      fileName,
      mimeType: 'image/png',
      imageBase64,
      coupleName: config.coupleName,
      weddingDate: config.weddingDate,
      guestName: guestName.trim(),
      guestWish: guestWish.trim(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Muat naik gagal (${response.status})`);
  }

  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as { ok?: boolean; error?: string };
    if (parsed.ok === false) {
      throw new Error(parsed.error || 'Muat naik ke Google Drive gagal.');
    }
  } catch (err) {
    if (err instanceof Error && err.message !== 'Unexpected token' && !text.trim().startsWith('{')) {
      return;
    }
    if (err instanceof SyntaxError) {
      return;
    }
    throw err;
  }
}
