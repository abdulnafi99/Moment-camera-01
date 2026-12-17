import React, { useState } from 'react';
import {
  Calendar,
  Camera,
  ChevronDown,
  ChevronUp,
  Grid3X3,
  ImagePlus,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AspectRatioMode,
  DateStampFormat,
  DEFAULT_EFFECT_SETTINGS,
  FilmEffectSettings,
  LightLeakStyle,
} from '../types/film';
import { formatAnalogDateStamp } from '../utils/filmEngine';
import { PWAInstallButton } from './PWAInstallButton';

interface FilmEffectsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  effects: FilmEffectSettings;
  onChangeEffects: (next: FilmEffectSettings) => void;
  aspectRatio: AspectRatioMode;
  onChangeAspectRatio: (ratio: AspectRatioMode) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  usingDemoScene: boolean;
  onToggleDemoScene: () => void;
  onUploadPhoto: (file: File) => void;
  cameraAvailable: boolean;
}

const LIGHT_LEAK_OPTIONS: { id: LightLeakStyle; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'amber', label: 'Amber' },
  { id: 'crimson', label: 'Crimson' },
  { id: 'sunset', label: 'Sunset' },
];

const DATE_FORMATS: DateStampFormat[] = ['DD MMM YYYY', 'YY MM DD', 'MMM DD YY'];
const ASPECT_RATIOS: { id: AspectRatioMode; label: string }[] = [
  { id: '3:4', label: '3:4 Portrait' },
  { id: '4:3', label: '4:3 Classic' },
  { id: '1:1', label: '1:1 Square' },
];

export const FilmEffectsSheet: React.FC<FilmEffectsSheetProps> = ({
  isOpen,
  onClose,
  effects,
  onChangeEffects,
  aspectRatio,
  onChangeAspectRatio,
  showGrid,
  onToggleGrid,
  soundEnabled,
  onToggleSound,
  usingDemoScene,
  onToggleDemoScene,
  onUploadPhoto,
  cameraAvailable,
}) => {
  const [showDeployGuide, setShowDeployGuide] = useState(false);

  if (!isOpen) return null;

  const updateField = <K extends keyof FilmEffectSettings>(
    key: K,
    value: FilmEffectSettings[K]
  ) => {
    onChangeEffects({ ...effects, [key]: value });
  };

  const handleLightLeakSelect = (style: LightLeakStyle) => {
    if (style === 'none') {
      onChangeEffects({ ...effects, lightLeakStyle: 'none', lightLeak: 0 });
    } else {
      onChangeEffects({
        ...effects,
        lightLeakStyle: style,
        lightLeak: effects.lightLeak === 0 ? 48 : effects.lightLeak,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center lg:justify-end bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label="Film Effects and Camera Settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full lg:w-[420px] lg:h-full max-h-[86dvh] lg:max-h-full lg:pt-[env(safe-area-inset-top,0px)] flex flex-col rounded-t-3xl lg:rounded-none lg:rounded-l-2xl border-t lg:border-t-0 lg:border-l border-[#D8C8AD]/18 bg-[#1F1A17] text-[#F4EBDD] shadow-2xl animate-tray-enter touch-manipulation"
      >
        {/* Mobile grab handle */}
        <div className="lg:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-[#D8C8AD]/30" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D8C8AD]/12">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#F4EBDD]">
              Film Lab &amp; Camera
            </h2>
            <p className="text-xs text-[#D8C8AD]/75">
              Customize analog optics, grain &amp; quartz date stamp
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeEffects({ ...DEFAULT_EFFECT_SETTINGS })}
              title="Reset effects to defaults"
              className="min-h-[44px] px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-medium text-[#D8C8AD] hover:text-[#F4EBDD] hover:bg-[#30251F]/70 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#D8C8AD] hover:text-[#F4EBDD] hover:bg-[#30251F]/70 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-6">
          {/* Quick Camera Controls */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D8C8AD]/70">
              Frame &amp; Shutter
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {ASPECT_RATIOS.map((ratio) => {
                const active = aspectRatio === ratio.id;
                return (
                  <button
                    key={ratio.id}
                    type="button"
                    onClick={() => onChangeAspectRatio(ratio.id)}
                    className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#E8B94F] text-[#171513] font-semibold'
                        : 'bg-[#30251F]/65 text-[#F4EBDD]/85 hover:bg-[#30251F]'
                    }`}
                  >
                    {ratio.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleGrid}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium border transition cursor-pointer ${
                  showGrid
                    ? 'border-[#E8B94F]/60 bg-[#E8B94F]/15 text-[#E8B94F]'
                    : 'border-[#D8C8AD]/15 bg-[#30251F]/40 text-[#D8C8AD]'
                }`}
              >
                <Grid3X3 className="w-4 h-4" />
                <span>Rule of Thirds</span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium border transition cursor-pointer ${
                  soundEnabled
                    ? 'border-[#E8B94F]/60 bg-[#E8B94F]/15 text-[#E8B94F]'
                    : 'border-[#D8C8AD]/15 bg-[#30251F]/40 text-[#D8C8AD]'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>Shutter Sound</span>
              </button>
            </div>
          </section>

          <hr className="border-[#D8C8AD]/10" />

          {/* Analog Film Effects */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D8C8AD]/70">
              Optical &amp; Film Grain
            </h3>

            <SliderRow
              label="Film Grain"
              valueDisplay={`${effects.grain}%`}
              min={0}
              max={100}
              value={effects.grain}
              onChange={(v) => updateField('grain', v)}
            />

            <SliderRow
              label="Vintage Vignette"
              valueDisplay={`${effects.vignette}%`}
              min={0}
              max={100}
              value={effects.vignette}
              onChange={(v) => updateField('vignette', v)}
            />

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#F4EBDD]">Light Leak</span>
                <span className="font-mono-tabular text-[#D8C8AD]/80">
                  {effects.lightLeakStyle === 'none' ? 'Off' : `${effects.lightLeak}%`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#171513] p-1">
                {LIGHT_LEAK_OPTIONS.map((opt) => {
                  const active =
                    opt.id === 'none'
                      ? effects.lightLeakStyle === 'none' || effects.lightLeak === 0
                      : effects.lightLeakStyle === opt.id && effects.lightLeak > 0;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleLightLeakSelect(opt.id)}
                      className={`min-h-[38px] rounded-lg text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'bg-[#E8B94F] text-[#171513] font-semibold'
                          : 'text-[#D8C8AD] hover:text-[#F4EBDD]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {effects.lightLeakStyle !== 'none' && effects.lightLeak > 0 && (
                <input
                  type="range"
                  aria-label="Light leak intensity"
                  className="analog-slider"
                  min={10}
                  max={100}
                  value={effects.lightLeak}
                  onChange={(e) => updateField('lightLeak', Number(e.target.value))}
                />
              )}
            </div>
          </section>

          <hr className="border-[#D8C8AD]/10" />

          {/* Tone & Exposure */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D8C8AD]/70">
              Tone &amp; Color Balance
            </h3>

            <SliderRow
              label="Warmth"
              valueDisplay={effects.warmth > 0 ? `+${effects.warmth}` : `${effects.warmth}`}
              min={-50}
              max={50}
              value={effects.warmth}
              onChange={(v) => updateField('warmth', v)}
            />

            <SliderRow
              label="Lighting (Exposure)"
              valueDisplay={effects.exposure > 0 ? `+${effects.exposure}` : `${effects.exposure}`}
              min={-65}
              max={65}
              value={effects.exposure}
              onChange={(v) => updateField('exposure', v)}
            />

            <SliderRow
              label="Contrast"
              valueDisplay={effects.contrast > 0 ? `+${effects.contrast}` : `${effects.contrast}`}
              min={-65}
              max={65}
              value={effects.contrast}
              onChange={(v) => updateField('contrast', v)}
            />
          </section>

          <hr className="border-[#D8C8AD]/10" />

          {/* Quartz Date Stamp */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#E8B94F]" />
                <span className="text-sm font-medium text-[#F4EBDD]">Quartz Date Stamp</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={effects.dateStamp}
                onClick={() => updateField('dateStamp', !effects.dateStamp)}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer ${
                  effects.dateStamp ? 'bg-[#E8B94F]' : 'bg-[#30251F]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-[#171513] transition-transform ${
                    effects.dateStamp ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {effects.dateStamp && (
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#171513] p-1">
                {DATE_FORMATS.map((fmt) => {
                  const active = effects.dateFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => updateField('dateFormat', fmt)}
                      className={`min-h-[38px] rounded-lg px-1.5 text-[11px] font-mono-tabular transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#30251F] text-[#E8B94F] font-semibold'
                          : 'text-[#D8C8AD]/80 hover:text-[#F4EBDD]'
                      }`}
                    >
                      {formatAnalogDateStamp(Date.now(), fmt)}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <hr className="border-[#D8C8AD]/10" />

          {/* Input Source & Import Photo */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D8C8AD]/70">
              Source &amp; Film Development
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleDemoScene}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#D8C8AD]/20 bg-[#30251F]/60 px-3 py-2 text-xs font-medium text-[#F4EBDD] hover:bg-[#30251F] transition cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#E8B94F]" />
                <span>
                  {usingDemoScene && cameraAvailable ? 'Switch to Live Camera' : usingDemoScene ? 'Live Camera' : 'Use Sample Scene'}
                </span>
              </button>

              <label className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#D8C8AD]/20 bg-[#30251F]/60 px-3 py-2 text-xs font-medium text-[#F4EBDD] hover:bg-[#30251F] transition cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#E8B94F]" />
                <span>Develop Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onUploadPhoto(file);
                      onClose();
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </section>

          {/* Install & Vercel HTTPS Deployment Guide */}
          <section className="space-y-3 pt-1">
            <PWAInstallButton variant="settings" />

            <div className="rounded-xl border border-[#D8C8AD]/15 bg-[#171513]/70">
              <button
                type="button"
                onClick={() => setShowDeployGuide((s) => !s)}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 text-xs font-medium text-[#D8C8AD] hover:text-[#F4EBDD] cursor-pointer"
              >
                <span>Vercel HTTPS Deployment Guide</span>
                {showDeployGuide ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
              {showDeployGuide && (
                <div className="px-4 pb-4 text-xs text-[#D8C8AD]/85 space-y-2 leading-relaxed border-t border-[#D8C8AD]/10 pt-3">
                  <p>
                    Camera API (<code className="text-[#E8B94F]">getUserMedia</code>) requires HTTPS
                    or <code className="text-[#E8B94F]">localhost</code>.
                  </p>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>Push repository to GitHub or run <code className="text-[#E8B94F]">npx vercel --prod</code>.</li>
                    <li>Framework Preset: <strong>Vite</strong> (Build: <code className="text-[#E8B94F]">npm run build</code>, Output: <code className="text-[#E8B94F]">dist</code>).</li>
                    <li>Included <code className="text-[#E8B94F]">vercel.json</code> handles PWA headers &amp; SPA routes automatically over HTTPS.</li>
                  </ol>
                </div>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  valueDisplay,
  min,
  max,
  value,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-[#F4EBDD]">{label}</span>
      <span className="font-mono-tabular text-[#E8B94F]">{valueDisplay}</span>
    </div>
    <input
      type="range"
      aria-label={label}
      className="analog-slider"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </div>
);
