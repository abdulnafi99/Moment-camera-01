import { FilterId } from './film';

export type AppExperienceMode = 'kodak' | 'wedding';

export interface WeddingFilterPreset {
  id: string;
  filterId: FilterId;
  name: string;
  subtitle: string;
  accentHex: string;
  warmthOffset: number;
  exposureOffset: number;
  contrastOffset: number;
  grain: number;
  vignette: number;
}

export interface WeddingEventConfig {
  coupleName: string;
  weddingDate: string;
  disposableEnabled: boolean;
  disposableLimit: number;
  driveFolderUrl: string;
  driveWebhookUrl: string;
}

export const DEFAULT_WEDDING_CONFIG: WeddingEventConfig = {
  coupleName: 'Aiman & Hana',
  weddingDate: '17.12.2026',
  disposableEnabled: false,
  disposableLimit: 5,
  driveFolderUrl: '',
  driveWebhookUrl: '',
};

export function parseGoogleDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (!url.hostname.includes('google.com')) return null;
    const folderMatch = url.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch?.[1]) return folderMatch[1];
    const idParam = url.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam;
  } catch {
    return null;
  }
  return null;
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var folderId = data.folderId;
    var folder = DriveApp.getFolderById(folderId);
    var bytes = Utilities.base64Decode(data.imageBase64);
    var blob = Utilities.newBlob(bytes, data.mimeType || 'image/png', data.fileName || 'polaroid.png');
    var file = folder.createFile(blob);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, fileId: file.getId() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export const WEDDING_FILTER_PRESETS: WeddingFilterPreset[] = [
  {
    id: 'ivory-soft',
    filterId: 'portra400',
    name: 'Ivory Soft',
    subtitle: 'Pastel lembut & kulit berseri',
    accentHex: '#E8DFCF',
    warmthOffset: 4,
    exposureOffset: 6,
    contrastOffset: -4,
    grain: 12,
    vignette: 12,
  },
  {
    id: 'akad-gold',
    filterId: 'gold200',
    name: 'Akad Gold',
    subtitle: 'Cahaya keemasan romantik',
    accentHex: '#D4AF6A',
    warmthOffset: 10,
    exposureOffset: 4,
    contrastOffset: 2,
    grain: 16,
    vignette: 16,
  },
  {
    id: 'sage-nostalgia',
    filterId: 'vintage',
    name: 'Sage Nostalgia',
    subtitle: 'Tona filem klasik elegan',
    accentHex: '#6B7F6E',
    warmthOffset: -2,
    exposureOffset: 0,
    contrastOffset: 0,
    grain: 24,
    vignette: 22,
  },
  {
    id: 'timeless-bw',
    filterId: 'bw',
    name: 'Timeless B&W',
    subtitle: 'Hitam putih abadi majlis',
    accentHex: '#4A4640',
    warmthOffset: 0,
    exposureOffset: 2,
    contrastOffset: 8,
    grain: 22,
    vignette: 20,
  },
];

export const WEDDING_WISH_SUGGESTIONS: string[] = [
  'Selamat Pengantin Baru!',
  'Semoga berkekalan hingga ke Jannah',
  'Barakallahu lakuma wa baraka alaikuma',
  'Tahniah & selamat melayari bahtera rumah tangga',
];

export interface WeddingSalesCopyItem {
  id: string;
  title: string;
  channel: string;
  body: string;
}

export const WEDDING_SALES_COPY: WeddingSalesCopyItem[] = [
  {
    id: 'whatsapp',
    title: 'Skrip Santai WhatsApp / DM Pengantin',
    channel: 'WhatsApp & Telegram',
    body: `Assalamualaikum bakal pengantin! Nak majlis nampak lagi unik & penuh kenangan candid dari sudut pandang tetamu?\n\nKenalkan QR Wedding Polaroid Camera edisi Walimatul Urus!\n\nTetamu tak perlu install aplikasi berat langsung — cuma imbas (scan) QR di meja makan guna kamera phone, terus boleh tangkap gambar aesthetic gaya Polaroid dengan filter romantik, tulis nama & ucapan khas untuk pengantin, dan muat turun PNG terus!\n\nBonus untuk pengantin:\n- Kad Meja QR sedia cetak ("Scan & Snap Kenangan Kami!")\n- Mod Disposable Majlis (had 5 keping gambar setiap tetamu supaya setiap momen lebih bermakna)\n\nSemua ni pakej sekali bayar per majlis bermula RM49 sahaja! Jom tempah slot tarikh majlis anda hari ini.`,
  },
  {
    id: 'social',
    title: 'Kapsyen TikTok / Instagram Reels',
    channel: 'Instagram & TikTok',
    body: `Majlis kahwin moden wajib ada kat setiap meja makan: QR Wedding Polaroid Camera!\n\nTetamu tak payah susah-susah download app berat — scan je QR atas meja, pilih filter romantik, snap gambar Polaroid 1:1 terus dari browser, dan tinggal ucapan manis untuk pengantin!\n\nSiap ada Mod Disposable (had 5 keping gambar per tetamu) + Kad Meja QR "Scan & Snap Kenangan Kami!" yang terus boleh print.\n\nSekali bayar bermula RM49 je untuk satu majlis. Memori kenduri confirm kekal aesthetic!`,
  },
  {
    id: 'poster',
    title: 'Teks Poster Promosi & Halaman Jualan',
    channel: 'Poster & Landing Page',
    body: `ABADIKAN SETIAP DETIK WALIMATUL URUS DALAM BINGKAI POLAROID\n\nBiarkan tetamu anda jadi jurugambar memori paling manis di hari bahagia anda:\n• Tanpa Muat Turun Aplikasi — Tetamu hanya imbas QR di meja makan terus guna pelayar telefon\n• Bingkai Polaroid Eksklusif — Paparan nama pengantin, tarikh majlis & 4 penapis romantik\n• Ruang Ucapan Tetamu — Setiap tetamu boleh tulis nama & doa ringkas terus di atas foto Polaroid\n• Templat Kad Meja QR — Sedia cetak (PNG & PDF) bertulis "Scan & Snap Kenangan Kami!"\n• Mod Disposable Majlis — Had 5 keping gambar per tetamu supaya setiap tangkapan lebih bernilai\n\nPakej Sekali Bayar Bermula RM49 / Majlis`,
  },
];
