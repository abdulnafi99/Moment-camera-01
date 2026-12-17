export type FilterId =
  | 'gold200'
  | 'portra400'
  | 'colorplus200'
  | 'vintage'
  | 'disposable'
  | 'bw'
  | 'rayaWarm'
  | 'hasselblad'
  | 'arri'
  | 'animeSky'
  | 'animeGhibli'
  | 'anime90s'
  | 'original';

export type LightLeakStyle = 'none' | 'amber' | 'crimson' | 'sunset';

export type DateStampFormat = 'DD MMM YYYY' | 'YY MM DD' | 'MMM DD YY';

export type TimerDuration = 0 | 3 | 5 | 10;

export type AspectRatioMode = '4:3' | '3:4' | '1:1' | 'full';

export interface FilmFilterDefinition {
  id: FilterId;
  name: string;
  shortCode: string;
  iso: string;
  tagline: string;
  accentHex: string;
  defaultGrain: number;
  defaultVignette: number;
}

export interface FilmEffectSettings {
  grain: number; // 0 to 100
  lightLeak: number; // 0 to 100
  lightLeakStyle: LightLeakStyle;
  vignette: number; // 0 to 100
  warmth: number; // -50 to 50
  exposure: number; // -50 to 50
  contrast: number; // -50 to 50
  dateStamp: boolean;
  dateFormat: DateStampFormat;
}

export type StickerId =
  | 'hariRaya2027'
  | 'maafZahirBatin'
  | 'happyBirthday'
  | 'pengantinBaru'
  | 'openHouse2027'
  | 'familyGathering'
  | 'syukurBahagia'
  | 'kodakMoment27';

export interface PlacedSticker {
  uid: string;
  stickerId: StickerId;
  x: number; // Normalized 0..1 relative to canvas width
  y: number; // Normalized 0..1 relative to canvas height
  scale: number; // 0.5..2.0
  rotation: number; // Degrees -45..45
}

export interface CapturedPhotoRecord {
  id: string;
  blob: Blob;
  thumbnailBlob: Blob;
  filterId: FilterId;
  filterName: string;
  effects: FilmEffectSettings;
  createdAt: number;
  width: number;
  height: number;
  dateLabel: string;
}

export const DEFAULT_EFFECT_SETTINGS: FilmEffectSettings = {
  grain: 22,
  lightLeak: 0,
  lightLeakStyle: 'amber',
  vignette: 24,
  warmth: 0,
  exposure: 0,
  contrast: 0,
  dateStamp: true,
  dateFormat: 'DD MMM YYYY',
};

export const FILM_FILTERS: FilmFilterDefinition[] = [
  {
    id: 'gold200',
    name: 'Kodak Gold 200',
    shortCode: 'GOLD 200',
    iso: 'ISO 200',
    tagline: 'Warm yellow tone, golden highlights & natural skin',
    accentHex: '#E8B94F',
    defaultGrain: 24,
    defaultVignette: 22,
  },
  {
    id: 'portra400',
    name: 'Kodak Portra 400',
    shortCode: 'PORTRA 400',
    iso: 'ISO 400',
    tagline: 'Soft pastel hues, creamy skin & cinematic warmth',
    accentHex: '#E2A98F',
    defaultGrain: 18,
    defaultVignette: 16,
  },
  {
    id: 'colorplus200',
    name: 'Kodak ColorPlus 200',
    shortCode: 'COLOR+ 200',
    iso: 'ISO 200',
    tagline: 'Rich warm saturation & slightly faded shadows',
    accentHex: '#D88D48',
    defaultGrain: 26,
    defaultVignette: 24,
  },
  {
    id: 'rayaWarm',
    name: 'Raya Warm',
    shortCode: 'RAYA WARM',
    iso: 'ISO 250',
    tagline: 'Radiant golden warmth for Aidilfitri & Kenduri',
    accentHex: '#E8B94F',
    defaultGrain: 18,
    defaultVignette: 20,
  },
  {
    id: 'vintage',
    name: 'Vintage Film',
    shortCode: 'VINTAGE 78',
    iso: 'ISO 100',
    tagline: 'Muted nostalgic tones & classic analog grain',
    accentHex: '#C5AD8C',
    defaultGrain: 38,
    defaultVignette: 34,
  },
  {
    id: 'disposable',
    name: 'Disposable Camera',
    shortCode: 'FUN SAVER',
    iso: 'ISO 800',
    tagline: 'Punchy flash aesthetic, high contrast & warm edge',
    accentHex: '#D7A54E',
    defaultGrain: 34,
    defaultVignette: 36,
  },
  {
    id: 'bw',
    name: 'Classic B&W',
    shortCode: 'TRI-X 400',
    iso: 'ISO 400',
    tagline: 'Timeless monochrome silver-gelatin contrast',
    accentHex: '#D8C8AD',
    defaultGrain: 32,
    defaultVignette: 28,
  },
  {
    id: 'hasselblad',
    name: 'Hasselblad HNCS',
    shortCode: 'HASSY PRO',
    iso: 'MF 100',
    tagline: 'Medium-format clarity, true color & sculpted tones',
    accentHex: '#E0C896',
    defaultGrain: 8,
    defaultVignette: 14,
  },
  {
    id: 'arri',
    name: 'ARRI Alexa Cinema',
    shortCode: 'ARRI CINE',
    iso: 'EI 800',
    tagline: 'Velvety shadow roll-off & warm cinema highlights',
    accentHex: '#8FB2B8',
    defaultGrain: 14,
    defaultVignette: 22,
  },
  {
    id: 'animeSky',
    name: 'Pro Anime: Shinkai Sky',
    shortCode: 'ANIME SKY',
    iso: 'PRO ANIME',
    tagline: 'Luminous azure highlights & vivid cinematic anime sky',
    accentHex: '#7CC6FE',
    defaultGrain: 6,
    defaultVignette: 12,
  },
  {
    id: 'animeGhibli',
    name: 'Pro Anime: Pastoral Cel',
    shortCode: 'ANIME CEL',
    iso: 'PRO ANIME',
    tagline: 'Soft painted sunlight, lush greens & storybook warmth',
    accentHex: '#9FD38A',
    defaultGrain: 12,
    defaultVignette: 16,
  },
  {
    id: 'anime90s',
    name: 'Pro Anime: 90s Theatrical',
    shortCode: 'ANIME 90s',
    iso: 'PRO ANIME',
    tagline: 'Retro 35mm cel halation with dreamy twilight tones',
    accentHex: '#E09CC4',
    defaultGrain: 20,
    defaultVignette: 24,
  },
  {
    id: 'original',
    name: 'Original',
    shortCode: 'NATURAL',
    iso: 'RAW',
    tagline: 'Clean ungraded digital frame',
    accentHex: '#F4EBDD',
    defaultGrain: 0,
    defaultVignette: 0,
  },
];
