import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  FolderUp,
  Image as ImageIcon,
  ImagePlus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Zap,
  ZapOff,
} from 'lucide-react';
import {
  CapturedPhotoRecord,
  DEFAULT_EFFECT_SETTINGS,
} from '../types/film';
import {
  parseGoogleDriveFolderId,
  WEDDING_FILTER_PRESETS,
  WEDDING_WISH_SUGGESTIONS,
  WeddingEventConfig,
  WeddingFilterPreset,
} from '../types/wedding';
import {
  exportWeddingPolaroidPng,
  renderWeddingFilteredFrame,
  uploadPolaroidToGoogleDrive,
} from '../utils/polaroidEngine';
import { playShutterClick } from '../utils/shutterAudio';

const WEDDING_SAMPLE_URL = '/src/assets/images/wedding_guest_sample_1797483906386.jpg';

interface WeddingPolaroidViewProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  streamRef: React.RefObject<MediaStream | null>;
  customImageRef: React.RefObject<HTMLImageElement | null>;
  usingCustomImage: boolean;
  cameraStatus: 'initializing' | 'ready' | 'error' | 'demo';
  cameraError: string | null;
  cameraAvailable: boolean;
  facingMode: 'environment' | 'user';
  hasMultipleCameras: boolean;
  flashEnabled: boolean;
  torchSupported: boolean;
  soundEnabled: boolean;
  galleryCount: number;
  latestThumbUrl: string | null;
  config: WeddingEventConfig;
  disposableUsed: number;
  onConsumeDisposableShot: () => void;
  onOpenSettings: () => void;
  onOpenWeddingKit: () => void;
  onOpenGallery: () => void;
  onToggleFlash: () => void;
  onSwitchCamera: () => void;
  onRetryCamera: () => void;
  onToggleDemoScene: () => void;
  onUploadPhoto: (file: File) => void;
  onSaveToGallery: (record: CapturedPhotoRecord) => Promise<void>;
}

export const WeddingPolaroidView: React.FC<WeddingPolaroidViewProps> = ({
  videoRef,
  streamRef,
  customImageRef,
  usingCustomImage,
  cameraStatus,
  cameraError,
  cameraAvailable,
  facingMode,
  hasMultipleCameras,
  flashEnabled,
  torchSupported,
  soundEnabled,
  galleryCount,
  latestThumbUrl,
  config,
  disposableUsed,
  onConsumeDisposableShot,
  onOpenSettings,
  onOpenWeddingKit,
  onOpenGallery,
  onToggleFlash,
  onSwitchCamera,
  onRetryCamera,
  onToggleDemoScene,
  onUploadPhoto,
  onSaveToGallery,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const weddingSampleImgRef = useRef<HTMLImageElement | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    WEDDING_FILTER_PRESETS[0].id
  );
  const [sampleReady, setSampleReady] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [screenFlash, setScreenFlash] = useState(false);
  const [focusPoint, setFocusPoint] = useState<{
    x: number;
    y: number;
    key: number;
  } | null>(null);

  // Post-capture ejected Polaroid state
  const [capturedRawSquare, setCapturedRawSquare] =
    useState<HTMLCanvasElement | null>(null);
  const [capturedAt, setCapturedAt] = useState<number>(Date.now());
  const [guestName, setGuestName] = useState<string>('');
  const [guestWish, setGuestWish] = useState<string>('Selamat Pengantin Baru!');
  const [isExporting, setIsExporting] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [driveUploadState, setDriveUploadState] = useState<
    'idle' | 'uploading' | 'done' | 'error'
  >('idle');
  const [driveUploadMsg, setDriveUploadMsg] = useState<string | null>(null);
  const uploadedCapturedAtRef = useRef<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const ejectedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [presetThumbs, setPresetThumbs] = useState<Record<string, string>>({});

  const activePreset = useMemo(
    () =>
      WEDDING_FILTER_PRESETS.find((p) => p.id === selectedPresetId) ??
      WEDDING_FILTER_PRESETS[0],
    [selectedPresetId]
  );

  const remainingShots = Math.max(0, config.disposableLimit - disposableUsed);
  const isLimitReached = config.disposableEnabled && remainingShots <= 0;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  // Preload romantic Walimatul Urus sample image for demo/fallback mode
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      weddingSampleImgRef.current = img;
      setSampleReady(true);
    };
    img.src = WEDDING_SAMPLE_URL;
  }, []);

  // Build 4 small romantic filter preview thumbnails from sample portrait
  useEffect(() => {
    if (!sampleReady || !weddingSampleImgRef.current) return;
    const temp = document.createElement('canvas');
    temp.width = 76;
    temp.height = 76;
    const thumbs: Record<string, string> = {};
    for (const preset of WEDDING_FILTER_PRESETS) {
      renderWeddingFilteredFrame(weddingSampleImgRef.current, temp, preset, {
        skipHeavyGrainOnLowRes: true,
      });
      thumbs[preset.id] = temp.toDataURL('image/jpeg', 0.72);
    }
    setPresetThumbs(thumbs);
  }, [sampleReady]);

  // Real-time 1:1 live viewfinder rendering loop
  useEffect(() => {
    if (capturedRawSquare) return;

    let rafId = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastDraw < 30) return;
      lastDraw = now;

      const canvas = previewCanvasRef.current;
      if (!canvas) return;

      const size = 560;
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
      }

      if (cameraStatus === 'ready' && videoRef.current) {
        const video = videoRef.current;
        if (video.readyState >= 2 && video.videoWidth > 0) {
          renderWeddingFilteredFrame(video, canvas, activePreset, {
            mirror: facingMode === 'user',
            animateGrain: true,
          });
        }
      } else if (cameraStatus === 'demo') {
        const src =
          usingCustomImage && customImageRef.current
            ? customImageRef.current
            : weddingSampleImgRef.current;
        if (src) {
          renderWeddingFilteredFrame(src, canvas, activePreset, {
            mirror: false,
            animateGrain: false,
          });
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    activePreset,
    cameraStatus,
    capturedRawSquare,
    customImageRef,
    facingMode,
    sampleReady,
    usingCustomImage,
    videoRef,
  ]);

  // Re-render ejected Polaroid 1:1 photo whenever guest changes filter post-capture
  useEffect(() => {
    if (!capturedRawSquare || !ejectedCanvasRef.current) return;
    const canvas = ejectedCanvasRef.current;
    canvas.width = 640;
    canvas.height = 640;
    renderWeddingFilteredFrame(capturedRawSquare, canvas, activePreset, {
      mirror: false,
      animateGrain: false,
    });
  }, [capturedRawSquare, activePreset]);

  const handleViewfinderFocus = (e: React.MouseEvent<HTMLDivElement>) => {
    if (cameraStatus !== 'ready' && cameraStatus !== 'demo') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = Math.min(0.9, Math.max(0.1, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.9, Math.max(0.1, (e.clientY - rect.top) / rect.height));
    setFocusPoint({ x: nx, y: ny, key: Date.now() });

    if (focusTimeoutRef.current) window.clearTimeout(focusTimeoutRef.current);
    focusTimeoutRef.current = window.setTimeout(() => {
      setFocusPoint(null);
      focusTimeoutRef.current = null;
    }, 1150);

    if (cameraStatus === 'ready' && streamRef.current) {
      const track = streamRef.current.getVideoTracks()[0];
      if (track && typeof track.getCapabilities === 'function') {
        const caps = track.getCapabilities() as MediaTrackCapabilities & {
          focusMode?: string[];
          pointsOfInterest?: boolean;
        };
        const adv: Record<string, unknown> = {};
        if (Array.isArray(caps.focusMode)) {
          if (caps.focusMode.includes('single-shot')) adv.focusMode = 'single-shot';
          else if (caps.focusMode.includes('continuous')) adv.focusMode = 'continuous';
        }
        if ('pointsOfInterest' in caps) {
          adv.pointsOfInterest = [{ x: facingMode === 'user' ? 1 - nx : nx, y: ny }];
        }
        if (Object.keys(adv).length > 0) {
          track
            .applyConstraints({ advanced: [adv as MediaTrackConstraintSet] })
            .catch(() => {});
        }
      }
    }
  };

  const handleCapturePolaroid = async () => {
    if (cameraStatus !== 'ready' && cameraStatus !== 'demo') return;
    if (isLimitReached) {
      showToast('Had 5 keping Mod Disposable telah digunakan.');
      return;
    }

    if (soundEnabled) playShutterClick();

    // Trigger screen flash if flash is enabled and device lacks torch (or front camera)
    if (flashEnabled && (!torchSupported || facingMode === 'user')) {
      setScreenFlash(true);
      await new Promise((r) => setTimeout(r, 140));
    }

    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 260);

    const rawSquare = document.createElement('canvas');
    let capturedOk = false;

    if (cameraStatus === 'ready' && videoRef.current) {
      const video = videoRef.current;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (vw && vh) {
        const side = Math.min(vw, vh, 1440);
        const cropSide = Math.min(vw, vh);
        const sx = (vw - cropSide) / 2;
        const sy = (vh - cropSide) / 2;
        rawSquare.width = side;
        rawSquare.height = side;
        const ctx = rawSquare.getContext('2d');
        if (ctx) {
          ctx.save();
          if (facingMode === 'user') {
            ctx.translate(side, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(video, sx, sy, cropSide, cropSide, 0, 0, side, side);
          ctx.restore();
          capturedOk = true;
        }
      }
    } else if (cameraStatus === 'demo') {
      const src =
        usingCustomImage && customImageRef.current
          ? customImageRef.current
          : weddingSampleImgRef.current;
      if (src) {
        const sw = src.naturalWidth || 1080;
        const sh = src.naturalHeight || 1080;
        const cropSide = Math.min(sw, sh);
        const sx = (sw - cropSide) / 2;
        const sy = (sh - cropSide) / 2;
        const outSide = Math.min(cropSide, 1280);
        rawSquare.width = outSide;
        rawSquare.height = outSide;
        const ctx = rawSquare.getContext('2d');
        if (ctx) {
          ctx.drawImage(src, sx, sy, cropSide, cropSide, 0, 0, outSide, outSide);
          capturedOk = true;
        }
      }
    }

    if (screenFlash) {
      window.setTimeout(() => setScreenFlash(false), 120);
    }

    if (!capturedOk) return;

    if (config.disposableEnabled) {
      onConsumeDisposableShot();
    }

    setCapturedAt(Date.now());
    setCapturedRawSquare(rawSquare);
    setSavedFlag(false);
    setDriveUploadState('idle');
    setDriveUploadMsg(null);
  };

  const hasDriveFolder = Boolean(parseGoogleDriveFolderId(config.driveFolderUrl || ''));
  const hasDriveWebhook = Boolean(
    (config.driveWebhookUrl || '').trim().startsWith('https://')
  );

  const tryAutoUploadToDrive = async (pngBlob: Blob) => {
    if (!hasDriveFolder || !hasDriveWebhook) return;
    if (uploadedCapturedAtRef.current === capturedAt) return;
    setDriveUploadState('uploading');
    setDriveUploadMsg(null);
    try {
      await uploadPolaroidToGoogleDrive(
        pngBlob,
        config,
        guestName,
        guestWish,
        capturedAt
      );
      uploadedCapturedAtRef.current = capturedAt;
      setDriveUploadState('done');
      setDriveUploadMsg('Foto & ucapan dimuat naik ke folder Google Drive pengantin.');
    } catch (err) {
      setDriveUploadState('error');
      setDriveUploadMsg(
        err instanceof Error ? err.message : 'Gagal muat naik ke Google Drive.'
      );
    }
  };

  const handleManualDriveUpload = async () => {
    if (!capturedRawSquare || isExporting) return;
    if (!hasDriveFolder || !hasDriveWebhook) {
      setDriveUploadState('error');
      setDriveUploadMsg('Lengkapkan Link Folder & URL Skrip Auto-Upload dalam Tetapan.');
      return;
    }
    setIsExporting(true);
    try {
      const { blob } = await exportWeddingPolaroidPng(
        capturedRawSquare,
        activePreset,
        config,
        guestName,
        guestWish
      );
      uploadedCapturedAtRef.current = null;
      await tryAutoUploadToDrive(blob);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!capturedRawSquare || isExporting) return;
    setIsExporting(true);
    try {
      const { blob } = await exportWeddingPolaroidPng(
        capturedRawSquare,
        activePreset,
        config,
        guestName,
        guestWish
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = (config.coupleName || 'walimatul-urus')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      link.href = url;
      link.download = `polaroid-${slug}-${capturedAt}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Bingkai Polaroid PNG berjaya dimuat turun.');
      void tryAutoUploadToDrive(blob);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveToGallery = async () => {
    if (!capturedRawSquare || isExporting) return;
    setIsExporting(true);
    try {
      const { blob, thumbnailBlob, width, height } = await exportWeddingPolaroidPng(
        capturedRawSquare,
        activePreset,
        config,
        guestName,
        guestWish
      );
      const record: CapturedPhotoRecord = {
        id: `wed_${capturedAt}_${Math.random().toString(36).slice(2, 7)}`,
        blob,
        thumbnailBlob,
        filterId: activePreset.filterId,
        filterName: `Polaroid · ${activePreset.name}`,
        effects: {
          ...DEFAULT_EFFECT_SETTINGS,
          grain: activePreset.grain,
          vignette: activePreset.vignette,
          dateStamp: false,
        },
        createdAt: capturedAt,
        width,
        height,
        dateLabel: config.weddingDate || '17.12.2026',
      };
      await onSaveToGallery(record);
      setSavedFlag(true);
      showToast('Disimpan ke Galeri peranti.');
      void tryAutoUploadToDrive(blob);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSharePolaroid = async () => {
    if (!capturedRawSquare || isExporting) return;
    setIsExporting(true);
    try {
      const { blob } = await exportWeddingPolaroidPng(
        capturedRawSquare,
        activePreset,
        config,
        guestName,
        guestWish
      );
      const file = new File([blob], `polaroid-walimatul-urus-${capturedAt}.png`, {
        type: 'image/png',
      });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        void tryAutoUploadToDrive(blob);
        await navigator.share({
          title: `Kenangan ${config.coupleName}`,
          text: guestWish.trim() || 'Selamat Pengantin Baru!',
          files: [file],
        });
      } else {
        await handleDownloadPng();
      }
    } catch {
      // User cancelled share
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 h-[100dvh] w-full flex flex-col bg-[#FAF6EE] text-[#2C2824] overflow-hidden select-none touch-manipulation">
      {/* Screen Flash Overlay */}
      {screenFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-[#FFF8EB]" />
      )}

      {/* Elegant Walimatul Urus Header */}
      <header className="pt-[env(safe-area-inset-top,0px)] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:px-6 border-b border-[#C8A45D]/25 bg-[#FAF6EE]/95 shrink-0 z-20">
        <div className="h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-semibold text-[#5F7464] hover:bg-[#5F7464]/10 cursor-pointer whitespace-nowrap shrink-0"
            title="Tetapan Pengantin & Mod Disposable"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Tetapan</span>
          </button>

          <div className="min-w-0 flex-1 text-center px-1">
            <h1 className="font-display text-sm sm:text-lg font-semibold text-[#2C2824] truncate">
              {config.coupleName || 'Aiman & Hana'}
              <span className="text-[#9C7D40] font-normal"> · {config.weddingDate || '17.12.2026'}</span>
            </h1>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenWeddingKit}
              className="min-h-[44px] px-2.5 flex items-center gap-1.5 rounded-lg bg-[#5F7464]/12 text-[#4A5D4E] hover:bg-[#5F7464]/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Kad QR &amp; Pakej</span>
              <span className="sm:hidden">Kad QR</span>
            </button>

            <button
              type="button"
              onClick={onOpenGallery}
              aria-label="Buka Galeri"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#C8A45D]/35 bg-[#FDFBF6] overflow-hidden cursor-pointer"
            >
              {latestThumbUrl ? (
                <img
                  src={latestThumbUrl}
                  alt="Galeri"
                  className="w-9 h-9 rounded object-cover"
                />
              ) : (
                <ImageIcon className="w-4 h-4 text-[#5F7464]" />
              )}
              {galleryCount > 0 && (
                <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-[#2C2824]/85 font-mono-tabular text-[10px] font-semibold text-[#FAF6EE]">
                  {galleryCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: Either Live Polaroid Camera OR Ejected Polaroid Editor */}
      {!capturedRawSquare ? (
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row items-center justify-center gap-4 lg:gap-10 px-3 sm:px-6 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] overflow-y-auto">
          {/* Tactile Minimalist Cream Polaroid Camera Housing */}
          <div className="w-full max-w-[390px] sm:max-w-[420px] rounded-[28px] bg-[#FDFBF6] border border-[#D8CBB4] shadow-[0_18px_45px_rgba(44,40,36,0.12)] p-3.5 sm:p-5 flex flex-col gap-3">
            {/* Top Subtle Walimatul Urus Line */}
            <div className="flex items-center justify-between text-[11px] font-medium px-1">
              <span className="tracking-wider uppercase text-[#5F7464] font-semibold">
                Walimatul Urus
              </span>
              <span className="font-mono-tabular text-[#9C7D40]">
                {config.disposableEnabled
                  ? `Baki ${remainingShots}/${config.disposableLimit} Keping`
                  : activePreset.name}
              </span>
            </div>

            {/* 1:1 Live Square Viewfinder */}
            <div
              onClick={handleViewfinderFocus}
              className="relative aspect-square w-full rounded-2xl overflow-hidden border-2 border-[#C8A45D]/45 bg-[#EFE8DA] shadow-inner"
            >
              <canvas
                ref={previewCanvasRef}
                className={`w-full h-full block object-cover ${
                  cameraStatus === 'ready' || cameraStatus === 'demo'
                    ? 'opacity-100'
                    : 'opacity-0'
                }`}
              />

              {/* Optical Touch-to-Focus Reticle */}
              {focusPoint && (
                <div
                  key={focusPoint.key}
                  aria-hidden="true"
                  style={{
                    left: `${focusPoint.x * 100}%`,
                    top: `${focusPoint.y * 100}%`,
                  }}
                  className="pointer-events-none absolute z-10 w-16 h-16 border-2 border-[#C8A45D] rounded-lg shadow-[0_0_12px_rgba(200,164,93,0.5)] animate-focus-reticle flex items-center justify-center"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C8A45D]" />
                </div>
              )}

              {/* Initializing */}
              {cameraStatus === 'initializing' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center space-y-2.5 bg-[#F4EEE1]">
                  <div className="w-9 h-9 rounded-full border-2 border-[#C8A45D]/30 border-t-[#C8A45D] animate-spin" />
                  <p className="font-display text-sm font-semibold text-[#2C2824]">
                    Menyediakan kamera Polaroid…
                  </p>
                </div>
              )}

              {/* Camera Error Fallback */}
              {cameraStatus === 'error' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center space-y-3 bg-[#F4EEE1]">
                  <Camera className="w-7 h-7 text-[#5F7464]" />
                  <p className="text-xs text-[#4A453E] max-w-xs leading-relaxed">
                    {cameraError || 'Kamera tidak tersedia pada pelayar ini.'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={onRetryCamera}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#5F7464]/30 bg-white text-xs font-semibold text-[#2C2824] cursor-pointer"
                    >
                      Cuba Semula
                    </button>
                    <button
                      type="button"
                      onClick={onToggleDemoScene}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#5F7464] text-xs font-semibold text-white cursor-pointer"
                    >
                      Guna Gambar Contoh
                    </button>
                  </div>
                </div>
              )}

              {/* Disposable 5-Shot Limit Reached Overlay */}
              {isLimitReached && (
                <div className="absolute inset-0 bg-[#FAF6EE]/92 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-3">
                  <Sparkles className="w-7 h-7 text-[#C8A45D]" />
                  <h2 className="font-display text-lg font-semibold text-[#2C2824]">
                    Gulungan Majlis Tamat ({config.disposableLimit}/{config.disposableLimit})
                  </h2>
                  <p className="text-xs text-[#5F7464] leading-relaxed max-w-xs">
                    Semua {config.disposableLimit} keping Polaroid tetamu telah digunakan supaya setiap momen lebih bermakna.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenGallery}
                    className="min-h-[44px] px-4 rounded-xl bg-[#5F7464] text-xs font-semibold text-white cursor-pointer"
                  >
                    Lihat Galeri Kenangan
                  </button>
                </div>
              )}

              {/* Shutter Flash */}
              {shutterFlash && (
                <div className="pointer-events-none absolute inset-0 bg-[#FAF6EE] animate-shutter-flash" />
              )}
            </div>

            {/* 4 Romantic/Classic Wedding Filter Pills */}
            <div className="grid grid-cols-4 gap-1.5">
              {WEDDING_FILTER_PRESETS.map((preset) => {
                const active = preset.id === activePreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPresetId(preset.id)}
                    className={`flex flex-col items-center gap-1 rounded-xl p-1.5 border cursor-pointer ${
                      active
                        ? 'border-[#C8A45D] bg-[#F5ECD8]'
                        : 'border-[#E5DEC9] bg-white/70 hover:bg-[#F5ECD8]/50'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg overflow-hidden border border-[#D8CBB4]/60 bg-[#EFE8DA]">
                      {presetThumbs[preset.id] ? (
                        <img
                          src={presetThumbs[preset.id]}
                          alt={preset.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full"
                          style={{ backgroundColor: preset.accentHex }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[10px] leading-tight text-center font-medium truncate w-full ${
                        active ? 'text-[#2C2824] font-semibold' : 'text-[#5F7464]'
                      }`}
                    >
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tactile Polaroid Shutter & Camera Controls */}
            <div className="flex items-center justify-between px-3 pt-1">
              <button
                type="button"
                onClick={onToggleFlash}
                aria-label="Tukar Flash"
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer ${
                  flashEnabled
                    ? 'border-[#C8A45D] bg-[#C8A45D]/15 text-[#9C7D40]'
                    : 'border-[#E5DEC9] bg-white text-[#5F7464]'
                }`}
              >
                {flashEnabled ? <Zap className="w-4 h-4" /> : <ZapOff className="w-4 h-4" />}
              </button>

              {/* Warm Golden Shutter Button */}
              <button
                type="button"
                onClick={handleCapturePolaroid}
                disabled={
                  (cameraStatus !== 'ready' && cameraStatus !== 'demo') ||
                  isLimitReached
                }
                aria-label="Tangkap Gambar Polaroid"
                className="w-[68px] h-[68px] rounded-full p-1 border-2 border-[#C8A45D] bg-[#FAF6EE] shadow-md flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <span className="w-full h-full rounded-full bg-gradient-to-b from-[#E5C681] to-[#C29B4D] flex items-center justify-center shadow-inner">
                  <Camera className="w-6 h-6 text-[#2C2824]" />
                </span>
              </button>

              <button
                type="button"
                onClick={onSwitchCamera}
                disabled={!hasMultipleCameras && cameraStatus === 'ready'}
                aria-label="Tukar Kamera Depan atau Belakang"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E5DEC9] bg-white text-[#5F7464] disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {/* Subtle Slot & Quick Source Actions */}
            <div className="pt-1 flex items-center justify-between text-[11px] text-[#5F7464] border-t border-[#E5DEC9]/80">
              <button
                type="button"
                onClick={onToggleDemoScene}
                className="py-1.5 font-medium hover:text-[#2C2824] cursor-pointer"
              >
                {cameraStatus === 'demo' ? 'Guna Kamera Live' : 'Gambar Contoh'}
              </button>
              <label className="py-1.5 font-medium hover:text-[#2C2824] cursor-pointer flex items-center gap-1">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Pilih Dari Galeri</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadPhoto(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {/* Desktop Side Summary Panel (only visible on lg+ so desktop has full studio balance) */}
          <aside className="hidden lg:flex lg:w-80 flex-col gap-4 rounded-3xl border border-[#D8CBB4] bg-[#FDFBF6] p-6 shadow-sm">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5F7464]">
                Edisi Tetamu Walimatul Urus
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#2C2824]">
                {config.coupleName}
              </h2>
              <p className="font-mono-tabular text-xs text-[#9C7D40]">
                {config.weddingDate}
              </p>
            </div>

            <hr className="border-[#E5DEC9]" />

            <div className="space-y-2 text-xs text-[#4A453E] leading-relaxed">
              <p className="font-semibold text-[#2C2824]">Cara Mengabadikan Memori:</p>
              <p>1. Pilih salah satu daripada 4 penapis romantik di kamera Polaroid.</p>
              <p>2. Tekan butang emas untuk menangkap bingkai 1:1.</p>
              <p>3. Tulis Nama Tetamu &amp; Ucapan Pengantin di bawah bingkai Polaroid.</p>
              <p>4. Muat turun PNG penuh bersama nama pengantin, tarikh &amp; ucapan.</p>
            </div>

            <button
              type="button"
              onClick={onOpenWeddingKit}
              className="min-h-[44px] w-full rounded-xl bg-[#5F7464] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#4E6153] cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Buka Kad Meja QR &amp; Teks Promosi</span>
            </button>
          </aside>
        </main>
      ) : (
        /* Ejected Polaroid Photo Preview + Guest Name & Wishes Editor */
        <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <div className="max-w-4xl mx-auto flex flex-col lg:flex-row items-center lg:items-start justify-center gap-6">
            {/* Live Ejected Polaroid Card Preview */}
            <div className="w-full max-w-[340px] sm:max-w-[370px] rounded-xl bg-[#FDFBF6] border border-[#C8A45D]/45 shadow-[0_18px_40px_rgba(44,40,36,0.14)] p-4 sm:p-5 animate-polaroid-eject shrink-0">
              <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#5F7464] pb-2">
                <span>WALIMATUL URUS</span>
                <span className="font-mono-tabular text-[#9C7D40]">
                  {config.weddingDate || '17.12.2026'}
                </span>
              </div>

              <div className="aspect-square w-full overflow-hidden border border-[#5F7464]/25 bg-[#EFE8DA]">
                <canvas
                  ref={ejectedCanvasRef}
                  className="w-full h-full block object-cover"
                />
              </div>

              {/* Bottom Polaroid Margin with Couple Title, Wish & Guest Name */}
              <div className="pt-4 pb-1 text-center space-y-1.5">
                <h2 className="font-display text-lg font-semibold text-[#2C2824]">
                  {config.coupleName || 'Aiman & Hana'}
                </h2>
                <div className="w-16 h-[1px] bg-[#C8A45D]/60 mx-auto" />
                <p className="font-display italic text-base sm:text-lg text-[#332E29] leading-snug break-words px-1">
                  &ldquo;{guestWish.trim() || 'Selamat Pengantin Baru!'}&rdquo;
                </p>
                {guestName.trim() && (
                  <p className="text-xs font-semibold text-[#5F7464]">
                    — {guestName.trim()}
                  </p>
                )}
              </div>
            </div>

            {/* Guest Input & Export Controls */}
            <div className="w-full max-w-[420px] rounded-2xl bg-[#FDFBF6] border border-[#D8CBB4] p-4 sm:p-5 shadow-sm space-y-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#2C2824]">
                  Lengkapkan Bingkai Polaroid
                </h3>
                <p className="text-xs text-[#5F7464]">
                  Nama pengantin, tarikh, nama anda &amp; ucapan akan disertakan dalam fail PNG.
                </p>
              </div>

              {/* Quick 4 Filter Switcher */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#4A453E]">
                  Penapis Romantik
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {WEDDING_FILTER_PRESETS.map((preset: WeddingFilterPreset) => {
                    const active = preset.id === activePreset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setSelectedPresetId(preset.id);
                          setSavedFlag(false);
                        }}
                        className={`min-h-[38px] px-2 rounded-lg text-[11px] font-medium border cursor-pointer truncate ${
                          active
                            ? 'border-[#C8A45D] bg-[#F5ECD8] text-[#2C2824] font-semibold'
                            : 'border-[#E5DEC9] bg-white text-[#5F7464]'
                        }`}
                      >
                        {preset.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Guest Name Input (16px text-base prevents iOS auto-zoom) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wedding-guest-name"
                  className="block text-xs font-semibold text-[#4A453E]"
                >
                  Nama Tetamu
                </label>
                <input
                  id="wedding-guest-name"
                  type="text"
                  maxLength={40}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Contoh: Sarah & Iskandar"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2 text-base text-[#2C2824] placeholder:text-[#9A9184] focus:outline-none focus:border-[#5F7464]"
                />
              </div>

              {/* Wedding Wish Input */}
              <div className="space-y-1.5">
                <label
                  htmlFor="wedding-guest-wish"
                  className="block text-xs font-semibold text-[#4A453E]"
                >
                  Ucapan Pengantin
                </label>
                <textarea
                  id="wedding-guest-wish"
                  rows={2}
                  maxLength={110}
                  value={guestWish}
                  onChange={(e) => setGuestWish(e.target.value)}
                  placeholder="Selamat Pengantin Baru!"
                  className="w-full rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2.5 text-base text-[#2C2824] placeholder:text-[#9A9184] focus:outline-none focus:border-[#5F7464] resize-none"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {WEDDING_WISH_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setGuestWish(s)}
                      className="px-2.5 py-1 rounded-lg border border-[#E5DEC9] bg-[#FAF6EE] text-[11px] text-[#5F7464] hover:border-[#C8A45D] hover:text-[#2C2824] cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {hasDriveFolder && (
                  <div className="rounded-xl border border-[#D8CBB4] bg-[#FAF6EE] p-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={handleManualDriveUpload}
                      disabled={isExporting || driveUploadState === 'uploading'}
                      className="w-full min-h-[42px] rounded-lg bg-[#C8A45D] hover:bg-[#b8934b] text-[#2C2824] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
                    >
                      <FolderUp className="w-4 h-4" />
                      <span>
                        {driveUploadState === 'uploading'
                          ? 'Memuat naik ke Google Drive…'
                          : driveUploadState === 'done'
                            ? 'Berjaya Dihantar ke Folder Pengantin'
                            : 'Hantar ke Folder Google Drive Pengantin'}
                      </span>
                    </button>
                    {driveUploadMsg && (
                      <p
                        className={`text-[11px] text-center ${
                          driveUploadState === 'error'
                            ? 'text-red-700'
                            : 'text-[#5F7464]'
                        }`}
                      >
                        {driveUploadMsg}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={isExporting}
                  className="w-full min-h-[46px] rounded-xl bg-[#5F7464] hover:bg-[#4E6153] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{isExporting ? 'Memproses PNG…' : 'Muat Turun Polaroid (PNG)'}</span>
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setCapturedRawSquare(null)}
                    className="min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white text-xs font-semibold text-[#4A453E] flex items-center justify-center gap-1.5 hover:bg-[#FAF6EE] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ambil Lagi</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveToGallery}
                    disabled={isExporting}
                    className="min-h-[44px] rounded-xl border border-[#C8A45D]/50 bg-[#F5ECD8]/65 text-xs font-semibold text-[#2C2824] flex items-center justify-center gap-1.5 hover:bg-[#F5ECD8] cursor-pointer"
                  >
                    {savedFlag ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#5F7464]" />
                        <span>Disimpan</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-3.5 h-3.5 text-[#9C7D40]" />
                        <span>Galeri</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSharePolaroid}
                    disabled={isExporting}
                    className="min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white text-xs font-semibold text-[#4A453E] flex items-center justify-center gap-1.5 hover:bg-[#FAF6EE] cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Kongsi</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#2C2824] text-[#FAF6EE] text-xs font-medium shadow-lg animate-gentle-pop">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
