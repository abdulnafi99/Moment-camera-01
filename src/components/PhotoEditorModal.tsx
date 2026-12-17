import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Download,
  RotateCcw,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CapturedPhotoRecord,
  FILM_FILTERS,
  FilmEffectSettings,
  FilterId,
} from '../types/film';
import {
  exportProcessedJpeg,
  formatAnalogDateStamp,
  renderFilmEffectPipeline,
} from '../utils/filmEngine';

interface PhotoEditorModalProps {
  rawCanvas: HTMLCanvasElement;
  initialFilterId: FilterId;
  initialEffects: FilmEffectSettings;
  capturedAt: number;
  onRetake: () => void;
  onSaveToGallery: (record: CapturedPhotoRecord) => Promise<void>;
}

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  rawCanvas,
  initialFilterId,
  initialEffects,
  capturedAt,
  onRetake,
  onSaveToGallery,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [filterId, setFilterId] = useState<FilterId>(initialFilterId);
  const [effects, setEffects] = useState<FilmEffectSettings>(initialEffects);
  const [showEffectsDrawer, setShowEffectsDrawer] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [thumbnails, setThumbnails] = useState<Partial<Record<FilterId, string>>>({});

  const activeFilter = useMemo(
    () => FILM_FILTERS.find((f) => f.id === filterId) ?? FILM_FILTERS[0],
    [filterId]
  );

  // Generate live filter preview thumbnails from the captured raw frame
  useEffect(() => {
    const thumbSize = 84;
    const ratio = rawCanvas.height / rawCanvas.width;
    const thumbW = thumbSize;
    const thumbH = Math.max(64, Math.round(thumbSize * ratio));

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = thumbW;
    tempCanvas.height = thumbH;

    const map: Partial<Record<FilterId, string>> = {};
    for (const f of FILM_FILTERS) {
      renderFilmEffectPipeline(
        rawCanvas,
        tempCanvas,
        f.id,
        {
          ...effects,
          dateStamp: false,
          lightLeak: 0,
        },
        { skipHeavyGrainOnLowRes: true }
      );
      map[f.id] = tempCanvas.toDataURL('image/jpeg', 0.72);
    }
    setThumbnails(map);
  }, [rawCanvas]);

  // Re-render full-canvas preview whenever filter or effects change
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    // Keep preview snappy up to 1200px max dimension, export uses full raw resolution
    const maxPreviewDim = 1100;
    const scale = Math.min(1, maxPreviewDim / Math.max(rawCanvas.width, rawCanvas.height));
    canvas.width = Math.round(rawCanvas.width * scale);
    canvas.height = Math.round(rawCanvas.height * scale);

    renderFilmEffectPipeline(rawCanvas, canvas, filterId, effects, {
      timestamp: capturedAt,
      animateGrain: false,
    });
  }, [rawCanvas, filterId, effects, capturedAt]);

  // Reset saved flag if user edits filter/effects after saving
  const handleSelectFilter = (id: FilterId) => {
    const def = FILM_FILTERS.find((f) => f.id === id);
    setFilterId(id);
    setSavedRecordId(null);
    if (def) {
      setEffects((prev) => ({
        ...prev,
        grain: def.defaultGrain,
        vignette: def.defaultVignette,
      }));
    }
  };

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  const buildProcessedExport = async () => {
    return exportProcessedJpeg(rawCanvas, filterId, effects, capturedAt, 0.94);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const { blob, thumbnailBlob, width, height } = await buildProcessedExport();
      const id = `km_${capturedAt}_${Math.random().toString(36).slice(2, 8)}`;
      const record: CapturedPhotoRecord = {
        id,
        blob,
        thumbnailBlob,
        filterId,
        filterName: activeFilter.name,
        effects: { ...effects },
        createdAt: capturedAt,
        width,
        height,
        dateLabel: formatAnalogDateStamp(capturedAt, effects.dateFormat),
      };
      await onSaveToGallery(record);
      setSavedRecordId(id);
      showToast('Saved to Film Roll');
    } catch {
      showToast('Could not save photo');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const { blob } = await buildProcessedExport();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `KODAK-MOMENTS-${filterId.toUpperCase()}-${capturedAt}.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('JPEG downloaded');
    } catch {
      showToast('Download failed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleShare = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const { blob } = await buildProcessedExport();
      const filename = `KODAK-MOMENTS-${filterId.toUpperCase()}-${capturedAt}.jpg`;
      const file = new File([blob], filename, { type: 'image/jpeg' });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'KODAK MOMENTS',
          text: `${activeFilter.name} · Every Moment Deserves a Film.`,
        });
        showToast('Shared');
      } else {
        // Clean download fallback when Web Share with files isn't available
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast('Sharing unavailable — JPEG downloaded');
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        showToast('Share cancelled');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] flex flex-col bg-[#171513] text-[#F4EBDD] overflow-hidden touch-manipulation">
      {/* Top Bar */}
      <header className="pt-[env(safe-area-inset-top,0px)] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] border-b border-[#D8C8AD]/12 bg-[#171513]/95 shrink-0">
        <div className="h-14 flex items-center justify-between">
        <button
          type="button"
          onClick={onRetake}
          className="min-h-[44px] px-3 -ml-2 flex items-center gap-1.5 rounded-lg text-sm font-medium text-[#D8C8AD] hover:text-[#F4EBDD] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Retake</span>
        </button>

        <div className="text-center">
          <span className="font-mono-tabular text-xs font-semibold tracking-wider text-[#E8B94F]">
            {activeFilter.shortCode}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEffects((prev) => ({ ...prev, dateStamp: !prev.dateStamp }));
              setSavedRecordId(null);
            }}
            aria-label="Toggle Date Stamp"
            className={`min-h-[44px] px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              effects.dateStamp
                ? 'text-[#E8B94F] bg-[#E8B94F]/12'
                : 'text-[#D8C8AD] hover:text-[#F4EBDD]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span className="hidden sm:inline">Date Stamp</span>
          </button>

          <button
            type="button"
            onClick={() => setShowEffectsDrawer((v) => !v)}
            aria-label="Adjust Film Effects"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition cursor-pointer ${
              showEffectsDrawer
                ? 'text-[#171513] bg-[#E8B94F]'
                : 'text-[#D8C8AD] hover:text-[#F4EBDD]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
        </div>
      </header>

      {/* Captured Photo Canvas Stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-6 bg-[#12100E] overflow-hidden">
        <canvas
          ref={previewCanvasRef}
          className="max-w-full max-h-full w-auto h-auto rounded-xl shadow-2xl object-contain border border-[#D8C8AD]/15"
        />

        {statusMessage && (
          <div
            role="status"
            className="absolute top-5 left-1/2 -translate-x-1/2 rounded-lg bg-[#30251F]/95 border border-[#E8B94F]/40 px-3.5 py-2 text-xs font-medium text-[#F4EBDD] shadow-lg backdrop-blur-md whitespace-nowrap animate-gentle-pop"
          >
            {statusMessage}
          </div>
        )}

        {/* Quick Inline Effects Overlay Drawer */}
        {showEffectsDrawer && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-6 sm:w-80 rounded-2xl border border-[#D8C8AD]/20 bg-[#1F1A17]/95 backdrop-blur-md p-4 shadow-2xl space-y-3 animate-gentle-pop">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F4EBDD]">Darkroom Adjustments</span>
              <button
                type="button"
                onClick={() => setShowEffectsDrawer(false)}
                className="text-[#E8B94F] font-medium cursor-pointer"
              >
                Done
              </button>
            </div>

            <EditorSlider
              label="Grain"
              val={effects.grain}
              min={0}
              max={100}
              onChange={(v) => {
                setEffects((p) => ({ ...p, grain: v }));
                setSavedRecordId(null);
              }}
            />
            <EditorSlider
              label="Vignette"
              val={effects.vignette}
              min={0}
              max={100}
              onChange={(v) => {
                setEffects((p) => ({ ...p, vignette: v }));
                setSavedRecordId(null);
              }}
            />
            <EditorSlider
              label="Warmth"
              val={effects.warmth}
              min={-50}
              max={50}
              onChange={(v) => {
                setEffects((p) => ({ ...p, warmth: v }));
                setSavedRecordId(null);
              }}
            />
            <EditorSlider
              label="Exposure"
              val={effects.exposure}
              min={-50}
              max={50}
              onChange={(v) => {
                setEffects((p) => ({ ...p, exposure: v }));
                setSavedRecordId(null);
              }}
            />
            <EditorSlider
              label="Contrast"
              val={effects.contrast}
              min={-50}
              max={50}
              onChange={(v) => {
                setEffects((p) => ({ ...p, contrast: v }));
                setSavedRecordId(null);
              }}
            />
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[#D8C8AD]">Light Leak</span>
              <div className="flex gap-1">
                {(['none', 'amber', 'crimson', 'sunset'] as const).map((style) => {
                  const active =
                    style === 'none'
                      ? effects.lightLeakStyle === 'none' || effects.lightLeak === 0
                      : effects.lightLeakStyle === style && effects.lightLeak > 0;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => {
                        setEffects((p) => ({
                          ...p,
                          lightLeakStyle: style,
                          lightLeak: style === 'none' ? 0 : Math.max(40, p.lightLeak),
                        }));
                        setSavedRecordId(null);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-medium capitalize cursor-pointer ${
                        active
                          ? 'bg-[#E8B94F] text-[#171513]'
                          : 'bg-[#30251F] text-[#D8C8AD]'
                      }`}
                    >
                      {style === 'none' ? 'Off' : style}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Filter Strip + Save/Download/Share Actions */}
      <div className="border-t border-[#D8C8AD]/12 bg-[#1A1715] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:px-4 pt-2.5 sm:pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] shrink-0 space-y-2.5 sm:space-y-3">
        {/* Apply Another Filter strip */}
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {FILM_FILTERS.map((f) => {
            const selected = f.id === filterId;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => handleSelectFilter(f.id)}
                className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group"
              >
                <div
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition ${
                    selected
                      ? 'border-[#E8B94F] scale-105'
                      : 'border-[#D8C8AD]/20 opacity-80 group-hover:opacity-100'
                  }`}
                >
                  {thumbnails[f.id] ? (
                    <img
                      src={thumbnails[f.id]}
                      alt={f.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#30251F]" />
                  )}
                </div>
                <span
                  className={`text-[10px] font-mono-tabular whitespace-nowrap ${
                    selected ? 'text-[#E8B94F] font-semibold' : 'text-[#D8C8AD]/75'
                  }`}
                >
                  {f.shortCode}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="max-w-xl mx-auto grid grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className={`min-h-[46px] flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
              savedRecordId
                ? 'bg-[#30251F] text-[#E8B94F] border border-[#E8B94F]/50'
                : 'bg-[#E8B94F] text-[#171513] hover:bg-[#f0c563]'
            }`}
          >
            {savedRecordId ? <Check className="w-4 h-4" /> : null}
            <span>{savedRecordId ? 'Saved' : 'Save Photo'}</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleDownload}
            className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-[#D8C8AD]/25 bg-[#30251F]/65 px-3 text-sm font-medium text-[#F4EBDD] hover:bg-[#30251F] transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#E8B94F]" />
            <span>JPEG</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleShare}
            className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-[#D8C8AD]/25 bg-[#30251F]/65 px-3 text-sm font-medium text-[#F4EBDD] hover:bg-[#30251F] transition cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 text-[#E8B94F]" />
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const EditorSlider: React.FC<{
  label: string;
  val: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}> = ({ label, val, min, max, onChange }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-[11px]">
      <span className="text-[#D8C8AD]">{label}</span>
      <span className="font-mono-tabular text-[#E8B94F]">{val}</span>
    </div>
    <input
      type="range"
      className="analog-slider"
      min={min}
      max={max}
      value={val}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </div>
);
