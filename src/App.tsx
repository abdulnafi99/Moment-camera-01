import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Image as ImageIcon,
  RefreshCw,
  SlidersHorizontal,
  SunMedium,
  Timer,
  Zap,
  ZapOff,
} from 'lucide-react';
import {
  AspectRatioMode,
  CapturedPhotoRecord,
  DEFAULT_EFFECT_SETTINGS,
  FILM_FILTERS,
  FilmEffectSettings,
  FilterId,
  TimerDuration,
} from './types/film';
import { renderFilmEffectPipeline } from './utils/filmEngine';
import {
  deletePhotoFromGallery,
  getAllPhotosFromGallery,
  savePhotoToGallery,
} from './utils/galleryDb';
import { playShutterClick, playTimerBeep } from './utils/shutterAudio';
import { FilmEffectsSheet } from './components/FilmEffectsSheet';
import { GalleryModal } from './components/GalleryModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhotoEditorModal } from './components/PhotoEditorModal';
import { PWAInstallButton } from './components/PWAInstallButton';

const DEMO_SCENE_URL = '/src/assets/images/demo_raya_gathering_1797475111943.jpg';
const TIMER_CYCLE: TimerDuration[] = [0, 3, 5, 10];

interface CapturedFrameState {
  rawCanvas: HTMLCanvasElement;
  capturedAt: number;
}

function getPreviewDimensions(ratio: AspectRatioMode): { width: number; height: number } {
  switch (ratio) {
    case '4:3':
      return { width: 640, height: 480 };
    case '1:1':
      return { width: 540, height: 540 };
    case '3:4':
    default:
      return { width: 480, height: 640 };
  }
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const demoImageRef = useRef<HTMLImageElement | null>(null);
  const customImageRef = useRef<HTMLImageElement | null>(null);
  const timerIntervalRef = useRef<number | null>(null);

  // Camera state
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(true);
  const [cameraStatus, setCameraStatus] = useState<
    'initializing' | 'ready' | 'error' | 'demo'
  >('initializing');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraAvailable, setCameraAvailable] = useState<boolean>(false);

  // Flash / Torch state
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [flashEnabled, setFlashEnabled] = useState<boolean>(false);
  const [screenFlashActive, setScreenFlashActive] = useState<boolean>(false);
  const [shutterCurtainActive, setShutterCurtainActive] = useState<boolean>(false);

  // Film & Effects state
  const [selectedFilter, setSelectedFilter] = useState<FilterId>('gold200');
  const [effects, setEffects] = useState<FilmEffectSettings>(DEFAULT_EFFECT_SETTINGS);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('3:4');
  const [timerDuration, setTimerDuration] = useState<TimerDuration>(0);
  const [countdownRemaining, setCountdownRemaining] = useState<number | null>(null);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showQuickToneBar, setShowQuickToneBar] = useState<boolean>(false);
  const [focusPoint, setFocusPoint] = useState<{
    x: number;
    y: number;
    key: number;
  } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);

  // Modals & Gallery state
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isGalleryOpen, setIsGalleryOpen] = useState<boolean>(false);
  const [capturedFrame, setCapturedFrame] = useState<CapturedFrameState | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<CapturedPhotoRecord[]>([]);
  const [filterThumbs, setFilterThumbs] = useState<Partial<Record<FilterId, string>>>({});
  const [usingCustomImage, setUsingCustomImage] = useState<boolean>(false);

  const activeFilterDef = useMemo(
    () => FILM_FILTERS.find((f) => f.id === selectedFilter) ?? FILM_FILTERS[0],
    [selectedFilter]
  );

  // Latest photo thumbnail URL for gallery shortcut
  const latestThumbUrl = useMemo(() => {
    const first = galleryPhotos[0];
    if (!first) return null;
    return URL.createObjectURL(first.thumbnailBlob || first.blob);
  }, [galleryPhotos]);

  useEffect(() => {
    return () => {
      if (latestThumbUrl) URL.revokeObjectURL(latestThumbUrl);
    };
  }, [latestThumbUrl]);

  // Load IndexedDB gallery on startup
  const refreshGallery = useCallback(async () => {
    try {
      const items = await getAllPhotosFromGallery();
      setGalleryPhotos(items);
    } catch {
      // Ignore IndexedDB read failures silently
    }
  }, []);

  useEffect(() => {
    refreshGallery();
  }, [refreshGallery]);

  // Preload Hari Raya demo roll image for fallback & sample testing
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      demoImageRef.current = img;
    };
    img.src = DEMO_SCENE_URL;
  }, []);

  // Stop active camera stream helper
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Initialize HTML5 Camera API (getUserMedia)
  const startCamera = useCallback(
    async (targetFacing: 'environment' | 'user') => {
      stopCameraStream();
      setUsingCustomImage(false);
      setCameraStatus('initializing');
      setCameraError(null);
      setTorchSupported(false);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraAvailable(false);
        setCameraStatus('error');
        setCameraError(
          'Camera API is unavailable. Ensure you are running over HTTPS or localhost.'
        );
        return;
      }

      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1920 },
            height: { ideal: 1440 },
          },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});
        }

        // Check hardware capabilities (torch & device count)
        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as MediaTrackCapabilities & {
            torch?: boolean;
          };
          setTorchSupported(Boolean(caps.torch));
        }

        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setHasMultipleCameras(videoInputs.length > 1 || targetFacing === 'user');
        } catch {
          setHasMultipleCameras(true);
        }

        setCameraAvailable(true);
        setCameraStatus('ready');
      } catch (err) {
        const errorName = (err as Error)?.name || '';
        setCameraAvailable(false);
        setCameraStatus('error');
        if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission was declined. Allow camera access in your browser settings or try the sample film roll below.'
          );
        } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
          setCameraError(
            'No camera hardware was detected on this device. You can still test all Kodak film stocks using the sample film roll.'
          );
        } else {
          setCameraError(
            'Could not access the camera stream. Make sure no other app is using it or try the sample film roll.'
          );
        }
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    startCamera(facingMode);
    return () => {
      stopCameraStream();
    };
  }, [facingMode, startCamera, stopCameraStream]);

  // Apply real hardware torch when toggled on supported rear cameras
  useEffect(() => {
    const stream = streamRef.current;
    if (!stream || !torchSupported) return;
    const track = stream.getVideoTracks()[0];
    if (!track) return;
    track
      .applyConstraints({
        advanced: [{ torch: flashEnabled } as MediaTrackConstraintSet],
      })
      .catch(() => {});
  }, [flashEnabled, torchSupported]);

  // Real-time Canvas API Viewfinder Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = 0;
    const targetIntervalMs = 1000 / 30; // Smooth 30fps live grading without overheating mobile batteries

    const renderLoop = (now: number) => {
      rafId = window.requestAnimationFrame(renderLoop);

      // Pause live viewfinder rendering while editing or browsing gallery
      if (capturedFrame || isGalleryOpen) return;
      if (now - lastFrameTime < targetIntervalMs) return;
      lastFrameTime = now;

      const canvas = previewCanvasRef.current;
      if (!canvas) return;

      const dims = getPreviewDimensions(aspectRatio);
      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.width = dims.width;
        canvas.height = dims.height;
      }

      if (cameraStatus === 'ready') {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          renderFilmEffectPipeline(video, canvas, selectedFilter, effects, {
            mirror: facingMode === 'user',
            animateGrain: true,
            zoom: zoomLevel,
          });
        }
      } else if (cameraStatus === 'demo') {
        const img = usingCustomImage ? customImageRef.current : demoImageRef.current;
        if (img && img.complete && img.naturalWidth > 0) {
          renderFilmEffectPipeline(img, canvas, selectedFilter, effects, {
            mirror: false,
            animateGrain: false,
            zoom: zoomLevel,
          });
        }
      }
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    aspectRatio,
    cameraStatus,
    capturedFrame,
    effects,
    facingMode,
    isGalleryOpen,
    selectedFilter,
    usingCustomImage,
    zoomLevel,
  ]);

  // Generate live filter preview thumbnails from the active video/sample source
  const generateLiveThumbnails = useCallback(() => {
    let source: HTMLVideoElement | HTMLImageElement | null = null;
    if (cameraStatus === 'ready' && videoRef.current && videoRef.current.readyState >= 2) {
      source = videoRef.current;
    } else if (cameraStatus === 'demo') {
      source = usingCustomImage ? customImageRef.current : demoImageRef.current;
    }
    if (!source) return;

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 76;
    thumbCanvas.height = 76;

    const nextThumbs: Partial<Record<FilterId, string>> = {};
    for (const f of FILM_FILTERS) {
      renderFilmEffectPipeline(
        source,
        thumbCanvas,
        f.id,
        {
          ...DEFAULT_EFFECT_SETTINGS,
          grain: 0,
          lightLeak: 0,
          vignette: f.defaultVignette,
          dateStamp: false,
        },
        {
          mirror: cameraStatus === 'ready' && facingMode === 'user',
          skipHeavyGrainOnLowRes: true,
        }
      );
      nextThumbs[f.id] = thumbCanvas.toDataURL('image/jpeg', 0.68);
    }
    setFilterThumbs(nextThumbs);
  }, [cameraStatus, facingMode, usingCustomImage]);

  // Refresh filter thumbnails shortly after source starts, and every 2.5s when camera is active
  useEffect(() => {
    if (cameraStatus !== 'ready' && cameraStatus !== 'demo') return;
    const initTimeout = window.setTimeout(generateLiveThumbnails, 320);
    const interval =
      cameraStatus === 'ready'
        ? window.setInterval(generateLiveThumbnails, 2500)
        : undefined;
    return () => {
      window.clearTimeout(initTimeout);
      if (interval) window.clearInterval(interval);
    };
  }, [cameraStatus, generateLiveThumbnails]);

  const handleSelectFilter = (id: FilterId) => {
    const def = FILM_FILTERS.find((f) => f.id === id);
    setSelectedFilter(id);
    if (def) {
      setEffects((prev) => ({
        ...prev,
        grain: def.defaultGrain,
        vignette: def.defaultVignette,
      }));
    }
  };

  // Capture high-resolution ungraded source frame to rawCanvas & open PhotoEditorModal
  const executeCapture = useCallback(() => {
    let source: HTMLVideoElement | HTMLImageElement | null = null;
    let srcW = 0;
    let srcH = 0;

    if (cameraStatus === 'ready' && videoRef.current && videoRef.current.readyState >= 2) {
      source = videoRef.current;
      srcW = videoRef.current.videoWidth;
      srcH = videoRef.current.videoHeight;
    } else if (cameraStatus === 'demo') {
      const img = usingCustomImage ? customImageRef.current : demoImageRef.current;
      if (img && img.naturalWidth > 0) {
        source = img;
        srcW = img.naturalWidth;
        srcH = img.naturalHeight;
      }
    }

    if (!source || !srcW || !srcH) return;

    const triggerActualSnap = () => {
      if (soundEnabled) {
        playShutterClick();
      }
      setShutterCurtainActive(true);
      window.setTimeout(() => setShutterCurtainActive(false), 260);

      // Compute full-res target dimensions matching selected aspectRatio
      const ratioParts = getPreviewDimensions(aspectRatio);
      const targetRatio = ratioParts.width / ratioParts.height;
      const maxOutputEdge = 1600;

      let outW: number;
      let outH: number;
      if (targetRatio >= 1) {
        outW = Math.min(maxOutputEdge, Math.max(srcW, 1200));
        outH = Math.round(outW / targetRatio);
      } else {
        outH = Math.min(maxOutputEdge, Math.max(srcH, 1200));
        outW = Math.round(outH * targetRatio);
      }

      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = outW;
      rawCanvas.height = outH;
      const ctx = rawCanvas.getContext('2d');
      if (!ctx) return;

      const srcRatio = srcW / srcH;
      let sx = 0;
      let sy = 0;
      let sWidth = srcW;
      let sHeight = srcH;

      if (srcRatio > targetRatio) {
        sWidth = srcH * targetRatio;
        sx = (srcW - sWidth) / 2;
      } else {
        sHeight = srcW / targetRatio;
        sy = (srcH - sHeight) / 2;
      }

      const zoomFactor = Math.max(1, Math.min(4, zoomLevel));
      if (zoomFactor > 1) {
        const zoomedW = sWidth / zoomFactor;
        const zoomedH = sHeight / zoomFactor;
        sx += (sWidth - zoomedW) / 2;
        sy += (sHeight - zoomedH) / 2;
        sWidth = zoomedW;
        sHeight = zoomedH;
      }

      ctx.save();
      if (cameraStatus === 'ready' && facingMode === 'user') {
        ctx.translate(outW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(source!, sx, sy, sWidth, sHeight, 0, 0, outW, outH);
      ctx.restore();

      setCapturedFrame({
        rawCanvas,
        capturedAt: Date.now(),
      });
    };

    // If Flash is enabled without hardware torch (e.g., selfie camera), fire bright screen flash pulse
    if (flashEnabled && !torchSupported) {
      setScreenFlashActive(true);
      window.setTimeout(() => {
        triggerActualSnap();
        window.setTimeout(() => setScreenFlashActive(false), 220);
      }, 180);
    } else {
      triggerActualSnap();
    }
  }, [
    aspectRatio,
    cameraStatus,
    facingMode,
    flashEnabled,
    soundEnabled,
    torchSupported,
    usingCustomImage,
    zoomLevel,
  ]);

  // Handle Shutter Button (supports instant capture or 3s / 5s / 10s countdown)
  const handleShutterPress = useCallback(() => {
    if (cameraStatus !== 'ready' && cameraStatus !== 'demo') return;

    // Cancel active countdown if tapped again
    if (countdownRemaining !== null) {
      if (timerIntervalRef.current) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      setCountdownRemaining(null);
      return;
    }

    if (timerDuration === 0) {
      executeCapture();
      return;
    }

    let remaining = timerDuration;
    setCountdownRemaining(remaining);
    if (soundEnabled) playTimerBeep(false);

    timerIntervalRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (timerIntervalRef.current) {
          window.clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        setCountdownRemaining(null);
        executeCapture();
      } else {
        setCountdownRemaining(remaining);
        if (soundEnabled) playTimerBeep(remaining === 1);
      }
    }, 1000);
  }, [cameraStatus, countdownRemaining, executeCapture, soundEnabled, timerDuration]);

  // Spacebar shortcut for desktop capture
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !capturedFrame &&
        !isGalleryOpen &&
        !isSettingsOpen &&
        document.activeElement?.tagName !== 'BUTTON' &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
        handleShutterPress();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [capturedFrame, handleShutterPress, isGalleryOpen, isSettingsOpen]);

  const handleCycleTimer = () => {
    const idx = TIMER_CYCLE.indexOf(timerDuration);
    const next = TIMER_CYCLE[(idx + 1) % TIMER_CYCLE.length];
    setTimerDuration(next);
  };

  const handleSwitchCamera = () => {
    setZoomLevel(1);
    if (cameraStatus === 'demo') {
      startCamera(facingMode);
      return;
    }
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleViewfinderTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), zoom: zoomLevel };
    }
  };

  const handleViewfinderTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchStartRef.current.dist > 0) {
        const nextZoom = Math.min(
          4,
          Math.max(1, Number((pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)).toFixed(2)))
        );
        setZoomLevel(nextZoom);
      }
    }
  };

  const handleViewfinderTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
  };

  const handleViewfinderFocus = (e: React.MouseEvent<HTMLDivElement>) => {
    if (cameraStatus !== 'ready' && cameraStatus !== 'demo') return;
    if (countdownRemaining !== null) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, [data-no-focus="true"]')) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = Math.min(0.92, Math.max(0.08, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.92, Math.max(0.08, (e.clientY - rect.top) / rect.height));

    setFocusPoint({ x: nx, y: ny, key: Date.now() });
    if (focusTimeoutRef.current) {
      window.clearTimeout(focusTimeoutRef.current);
    }
    focusTimeoutRef.current = window.setTimeout(() => {
      setFocusPoint(null);
      focusTimeoutRef.current = null;
    }, 1150);

    // Apply real hardware autofocus point of interest when supported by device camera
    if (cameraStatus === 'ready' && streamRef.current) {
      const track = streamRef.current.getVideoTracks()[0];
      if (track && typeof track.getCapabilities === 'function') {
        const caps = track.getCapabilities() as MediaTrackCapabilities & {
          focusMode?: string[];
          pointsOfInterest?: boolean;
        };
        const poiX = facingMode === 'user' ? 1 - nx : nx;
        const advancedConstraint: Record<string, unknown> = {};
        if (Array.isArray(caps.focusMode)) {
          if (caps.focusMode.includes('single-shot')) {
            advancedConstraint.focusMode = 'single-shot';
          } else if (caps.focusMode.includes('continuous')) {
            advancedConstraint.focusMode = 'continuous';
          }
        }
        if ('pointsOfInterest' in caps) {
          advancedConstraint.pointsOfInterest = [{ x: poiX, y: ny }];
        }
        if (Object.keys(advancedConstraint).length > 0) {
          track
            .applyConstraints({
              advanced: [advancedConstraint as MediaTrackConstraintSet],
            })
            .catch(() => {});
        }
      }
    }
  };

  const handleToggleDemoScene = () => {
    if (cameraStatus === 'demo') {
      startCamera(facingMode);
    } else {
      stopCameraStream();
      setUsingCustomImage(false);
      setCameraStatus('demo');
      setCameraError(null);
    }
  };

  const handleUploadPhoto = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        customImageRef.current = img;
        stopCameraStream();
        setUsingCustomImage(true);
        setCameraStatus('demo');
        setCameraError(null);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveToGallery = async (record: CapturedPhotoRecord) => {
    await savePhotoToGallery(record);
    await refreshGallery();
  };

  const handleDeleteFromGallery = async (id: string) => {
    await deletePhotoFromGallery(id);
    await refreshGallery();
  };

  const viewfinderFrameSizeClass =
    aspectRatio === '4:3'
      ? 'w-[min(100cqw,calc(100cqh*1.333333))] h-[min(100cqh,calc(100cqw*0.75))]'
      : aspectRatio === '1:1'
        ? 'w-[min(100cqw,100cqh)] h-[min(100cqw,100cqh)]'
        : 'w-[min(100cqw,calc(100cqh*0.75))] h-[min(100cqh,calc(100cqw*1.333333))]';

  return (
    <div className="fixed inset-0 h-[100dvh] w-full flex flex-col bg-[#171513] text-[#F4EBDD] overflow-hidden select-none touch-manipulation">
      {/* Hidden native video feed for Canvas processing */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="hidden"
      />

      <OfflineIndicator />

      {/* Top Camera Bar (Compact <= 56px + Safe Area Top) */}
      <header className="pt-[env(safe-area-inset-top,0px)] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:px-6 border-b border-[#D8C8AD]/12 bg-[#171513]/95 shrink-0 z-20">
        <div className="h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-[#E8B94F] flex items-center justify-center shrink-0">
            <span className="font-display text-sm font-bold text-[#171513] leading-none">
              K
            </span>
          </div>
          <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#F4EBDD] whitespace-nowrap truncate">
            KODAK MOMENTS
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <PWAInstallButton variant="compact" />

          {/* Flash Toggle */}
          <button
            type="button"
            onClick={() => setFlashEnabled((v) => !v)}
            aria-label={flashEnabled ? 'Disable flash' : 'Enable flash'}
            title={
              torchSupported
                ? 'Toggle Camera Flash'
                : 'Toggle Screen / Disposable Flash'
            }
            className={`min-h-[44px] px-2.5 flex items-center gap-1 rounded-lg btn-tactile cursor-pointer whitespace-nowrap ${
              flashEnabled
                ? 'text-[#E8B94F] bg-[#E8B94F]/14'
                : 'text-[#D8C8AD] hover:text-[#F4EBDD]'
            }`}
          >
            {flashEnabled ? <Zap className="w-4 h-4 shrink-0" /> : <ZapOff className="w-4 h-4 shrink-0" />}
            <span className="font-mono-tabular text-[11px] font-semibold">
              {flashEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Quick Lighting & Contrast Toggle */}
          <button
            type="button"
            onClick={() => setShowQuickToneBar((v) => !v)}
            aria-label="Quick Lighting and Contrast"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg btn-tactile cursor-pointer ${
              showQuickToneBar || effects.exposure !== 0 || effects.contrast !== 0
                ? 'text-[#E8B94F] bg-[#E8B94F]/14'
                : 'text-[#D8C8AD] hover:text-[#F4EBDD]'
            }`}
          >
            <SunMedium className="w-4 h-4" />
          </button>

          {/* Timer Toggle (Off / 3s / 5s / 10s) */}
          <button
            type="button"
            onClick={handleCycleTimer}
            aria-label="Cycle countdown timer"
            className={`min-h-[44px] px-2.5 flex items-center gap-1 rounded-lg btn-tactile cursor-pointer whitespace-nowrap ${
              timerDuration > 0
                ? 'text-[#E8B94F] bg-[#E8B94F]/12'
                : 'text-[#D8C8AD] hover:text-[#F4EBDD]'
            }`}
          >
            <Timer className="w-4 h-4 shrink-0" />
            <span className="font-mono-tabular text-xs font-semibold">
              {timerDuration === 0 ? 'OFF' : `${timerDuration}s`}
            </span>
          </button>

          {/* Film Lab & Camera Settings */}
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            aria-label="Open film effects and camera settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#D8C8AD] hover:text-[#F4EBDD] hover:bg-[#30251F]/60 btn-tactile cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
        </div>
      </header>

      {/* Main Studio Area: Full-Screen Mobile Viewfinder + Balanced Desktop Studio */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Desktop Left Film Stock Column (visible on lg+ for full 1440px studio presence) */}
        <aside className="hidden lg:flex lg:w-72 xl:w-80 flex-col justify-between border-r border-[#D8C8AD]/12 bg-[#1A1715] p-5 overflow-y-auto">
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-xl font-semibold text-[#F4EBDD] leading-snug">
                Every Moment Deserves a Film.
              </h1>
              <p className="mt-1 text-xs text-[#D8C8AD]/75 leading-relaxed">
                Select a classic Kodak emulsion below. Every frame is graded in real time on Canvas.
              </p>
            </div>

            <div className="space-y-1.5 pt-2">
              {FILM_FILTERS.map((f) => {
                const selected = f.id === selectedFilter;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSelectFilter(f.id)}
                    className={`w-full flex items-center gap-3 rounded-xl p-2 text-left transition cursor-pointer border ${
                      selected
                        ? 'bg-[#30251F] border-[#E8B94F]/60'
                        : 'bg-transparent border-transparent hover:bg-[#30251F]/40'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#12100E] shrink-0 border border-[#D8C8AD]/15">
                      {filterThumbs[f.id] ? (
                        <img
                          src={filterThumbs[f.id]}
                          alt={f.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full"
                          style={{ backgroundColor: f.accentHex, opacity: 0.25 }}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-medium truncate ${
                            selected ? 'text-[#E8B94F]' : 'text-[#F4EBDD]'
                          }`}
                        >
                          {f.name}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#D8C8AD]/70 shrink-0">
                          {f.iso}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#D8C8AD]/70 truncate mt-0.5">
                        {f.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#D8C8AD]/10 flex items-center justify-between text-xs text-[#D8C8AD]/70">
            <span>{cameraStatus === 'demo' ? 'Sample Film Roll' : 'Live Optical Feed'}</span>
            <button
              type="button"
              onClick={handleToggleDemoScene}
              className="text-[#E8B94F] hover:underline cursor-pointer font-medium"
            >
              {cameraStatus === 'demo' ? 'Use Camera' : 'Sample Roll'}
            </button>
          </div>
        </aside>

        {/* Center Camera Viewfinder + Bottom Control Deck */}
        <section className="flex-1 min-h-0 flex flex-col justify-between bg-[#12100E]">
          {/* Optical Viewfinder Stage */}
          <div className="relative flex-1 min-h-0 flex p-2 sm:p-5 overflow-hidden">
            <div className="w-full h-full [container-type:size] flex items-center justify-center">
              <div
                onClick={handleViewfinderFocus}
                onTouchStart={handleViewfinderTouchStart}
                onTouchMove={handleViewfinderTouchMove}
                onTouchEnd={handleViewfinderTouchEnd}
                className={`relative ${viewfinderFrameSizeClass} flex items-center justify-center rounded-2xl overflow-hidden bg-[#171513] border border-[#D8C8AD]/16 shadow-2xl`}
              >
                {/* Real-Time Graded Canvas */}
                <canvas
                  ref={previewCanvasRef}
                  className={`w-full h-full block object-cover ${
                    cameraStatus === 'ready' || cameraStatus === 'demo'
                      ? 'opacity-100'
                      : 'opacity-0'
                  } transition-opacity duration-200`}
                />

              {/* Subtle Optical Rule-of-Thirds Grid */}
              {showGrid && (cameraStatus === 'ready' || cameraStatus === 'demo') && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
                >
                  <div className="border-r border-b border-[#F4EBDD]/18" />
                  <div className="border-r border-b border-[#F4EBDD]/18" />
                  <div className="border-b border-[#F4EBDD]/18" />
                  <div className="border-r border-b border-[#F4EBDD]/18" />
                  <div className="border-r border-b border-[#F4EBDD]/18" />
                  <div className="border-b border-[#F4EBDD]/18" />
                  <div className="border-r border-[#F4EBDD]/18" />
                  <div className="border-r border-[#F4EBDD]/18" />
                  <div />
                </div>
              )}

              {/* Touch-to-Focus Optical Reticle */}
              {focusPoint && (
                <div
                  key={focusPoint.key}
                  aria-hidden="true"
                  style={{
                    left: `${focusPoint.x * 100}%`,
                    top: `${focusPoint.y * 100}%`,
                  }}
                  className="pointer-events-none absolute z-10 w-16 h-16 border-2 border-[#E8B94F] rounded-lg shadow-[0_0_12px_rgba(232,185,79,0.45)] animate-focus-reticle flex items-center justify-center"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E8B94F]" />
                  <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 font-mono-tabular text-[10px] font-semibold tracking-wider text-[#E8B94F] drop-shadow">
                    AF
                  </span>
                </div>
              )}

              {/* Active Film Stock Readout Overlay (unboxed clean typography) */}
              {(cameraStatus === 'ready' || cameraStatus === 'demo') && (
                <div className="pointer-events-none absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-mono-tabular text-[#F4EBDD]/90 drop-shadow">
                  <span>{activeFilterDef.shortCode}</span>
                  <span>
                    {cameraStatus === 'demo'
                      ? 'SAMPLE ROLL'
                      : facingMode === 'user'
                        ? 'FRONT'
                        : 'REAR'}
                  </span>
                </div>
              )}

              {/* Quick Lighting & Contrast Adjustment Bar */}
              {showQuickToneBar && (cameraStatus === 'ready' || cameraStatus === 'demo') && (
                <div
                  data-no-focus="true"
                  className="absolute top-10 left-3 right-3 sm:left-auto sm:right-3 sm:w-72 z-10 rounded-2xl border border-[#D8C8AD]/20 bg-[#171513]/92 backdrop-blur-md p-3.5 shadow-2xl space-y-2.5 animate-tray-enter"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#F4EBDD]">Lighting &amp; Contrast</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEffects((prev) => ({ ...prev, exposure: 0, contrast: 0 }))
                      }
                      className="text-[#E8B94F] font-medium cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#D8C8AD]">Lighting</span>
                      <span className="font-mono-tabular text-[#E8B94F]">
                        {effects.exposure > 0 ? `+${effects.exposure}` : effects.exposure}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Lighting"
                      className="analog-slider"
                      min={-65}
                      max={65}
                      value={effects.exposure}
                      onChange={(e) =>
                        setEffects((prev) => ({ ...prev, exposure: Number(e.target.value) }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#D8C8AD]">Contrast</span>
                      <span className="font-mono-tabular text-[#E8B94F]">
                        {effects.contrast > 0 ? `+${effects.contrast}` : effects.contrast}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Contrast"
                      className="analog-slider"
                      min={-65}
                      max={65}
                      value={effects.contrast}
                      onChange={(e) =>
                        setEffects((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                      }
                    />
                  </div>
                </div>
              )}

              {/* Optical Zoom Control Strip inside Bottom of Viewfinder */}
              {(cameraStatus === 'ready' || cameraStatus === 'demo') && (
                <div
                  data-no-focus="true"
                  className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 rounded-full bg-[#171513]/78 backdrop-blur-md border border-[#D8C8AD]/18 px-1.5 py-1 shadow-lg"
                >
                  {[1, 1.5, 2, 3].map((preset) => {
                    const isPresetActive = Math.abs(zoomLevel - preset) < 0.08;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setZoomLevel(preset)}
                        className={`min-w-[36px] min-h-[30px] px-2 rounded-full font-mono-tabular text-[11px] font-semibold btn-tactile cursor-pointer ${
                          isPresetActive
                            ? 'bg-[#E8B94F] text-[#171513]'
                            : 'text-[#F4EBDD]/85 hover:text-[#E8B94F]'
                        }`}
                      >
                        {preset}x
                      </button>
                    );
                  })}
                  {![1, 1.5, 2, 3].some((p) => Math.abs(zoomLevel - p) < 0.08) && (
                    <span className="px-2 font-mono-tabular text-[11px] font-semibold text-[#E8B94F]">
                      {zoomLevel.toFixed(1)}x
                    </span>
                  )}
                </div>
              )}

              {/* Initializing Loading State */}
              {cameraStatus === 'initializing' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3 bg-[#171513]">
                  <div className="w-10 h-10 rounded-full border-2 border-[#E8B94F]/30 border-t-[#E8B94F] animate-spin" />
                  <p className="font-display text-base text-[#F4EBDD]">
                    Warming up lens &amp; film shutter…
                  </p>
                  <p className="text-xs text-[#D8C8AD]/70 max-w-xs">
                    Please allow camera permission if prompted by your browser.
                  </p>
                </div>
              )}

              {/* Camera Error / Permission Fallback */}
              {cameraStatus === 'error' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-[#191614]">
                  <div className="w-14 h-14 rounded-2xl border border-[#D8C8AD]/20 bg-[#25201C] flex items-center justify-center text-[#E8B94F]">
                    <Camera className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5 max-w-xs">
                    <h2 className="font-display text-lg font-semibold text-[#F4EBDD]">
                      Camera Unavailable
                    </h2>
                    <p className="text-xs text-[#D8C8AD]/80 leading-relaxed">
                      {cameraError}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#D8C8AD]/25 bg-[#30251F] text-xs font-semibold text-[#F4EBDD] hover:bg-[#3d2f28] transition cursor-pointer"
                    >
                      Retry Camera
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleDemoScene}
                      className="min-h-[44px] px-4 rounded-xl bg-[#E8B94F] text-xs font-semibold text-[#171513] hover:bg-[#f0c563] transition cursor-pointer"
                    >
                      Try Sample Scene
                    </button>
                  </div>
                </div>
              )}

              {/* Countdown Overlay */}
              {countdownRemaining !== null && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30 backdrop-blur-[1px]">
                  <span className="font-display text-7xl font-bold text-[#F4EBDD] drop-shadow-lg animate-gentle-pop">
                    {countdownRemaining}
                  </span>
                  <span className="mt-2 font-mono-tabular text-xs text-[#E8B94F]">
                    TAP SHUTTER TO CANCEL
                  </span>
                </div>
              )}

              {/* Shutter Curtain Flash */}
              {shutterCurtainActive && (
                <div className="pointer-events-none absolute inset-0 bg-[#F4EBDD] animate-shutter-flash" />
              )}
              </div>
            </div>
          </div>

          {/* Mobile Screen Flash Full-Viewport Illumination */}
          {screenFlashActive && (
            <div className="pointer-events-none fixed inset-0 z-50 bg-[#FFF5E4]" />
          )}

          {/* Bottom Thumb-Zone Camera Control Deck */}
          <div className="border-t border-[#D8C8AD]/12 bg-[#171513] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:px-6 pt-2 sm:pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shrink-0 space-y-2.5 sm:space-y-3">
            {/* Mobile / Tablet Horizontal Film Strip (hidden on lg+ since desktop shows left rail) */}
            <div className="lg:hidden flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
              {FILM_FILTERS.map((f) => {
                const selected = f.id === selectedFilter;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSelectFilter(f.id)}
                    className="flex flex-col items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <div
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition ${
                        selected
                          ? 'border-[#E8B94F] scale-105'
                          : 'border-[#D8C8AD]/20 opacity-80'
                      }`}
                    >
                      {filterThumbs[f.id] ? (
                        <img
                          src={filterThumbs[f.id]}
                          alt={f.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full"
                          style={{ backgroundColor: f.accentHex, opacity: 0.25 }}
                        />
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

            {/* Primary Shutter Row */}
            <div className="max-w-md mx-auto flex items-center justify-between px-3">
              {/* Gallery Shortcut */}
              <button
                type="button"
                onClick={() => setIsGalleryOpen(true)}
                aria-label="Open Photo Gallery"
                className="relative w-12 h-12 rounded-xl overflow-hidden border border-[#D8C8AD]/30 bg-[#211D1A] flex items-center justify-center hover:border-[#E8B94F] transition cursor-pointer shrink-0"
              >
                {latestThumbUrl ? (
                  <img
                    src={latestThumbUrl}
                    alt="Latest film roll photo"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-[#D8C8AD]" />
                )}
                {galleryPhotos.length > 0 && (
                  <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-[#171513]/85 font-mono-tabular text-[10px] font-semibold text-[#E8B94F]">
                    {galleryPhotos.length}
                  </span>
                )}
              </button>

              {/* Signature Kodak Mechanical Shutter Button */}
              <button
                type="button"
                onClick={handleShutterPress}
                disabled={cameraStatus !== 'ready' && cameraStatus !== 'demo'}
                aria-label={countdownRemaining !== null ? 'Cancel timer' : 'Capture photo'}
                className="relative w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full border-4 border-[#E8B94F] p-1 flex items-center justify-center transition active:scale-95 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <span
                  className={`w-full h-full rounded-full transition-colors flex items-center justify-center ${
                    countdownRemaining !== null
                      ? 'bg-[#E8B94F] text-[#171513]'
                      : 'bg-[#F4EBDD] hover:bg-white'
                  }`}
                >
                  {countdownRemaining !== null && (
                    <span className="font-mono-tabular text-lg font-bold">
                      {countdownRemaining}
                    </span>
                  )}
                </span>
              </button>

              {/* Switch Front / Back Camera */}
              <button
                type="button"
                onClick={handleSwitchCamera}
                disabled={!hasMultipleCameras && cameraStatus === 'ready'}
                aria-label="Switch front or back camera"
                title={
                  cameraStatus === 'demo'
                    ? 'Switch to Live Camera'
                    : 'Switch Front / Back Camera'
                }
                className="w-12 h-12 rounded-xl border border-[#D8C8AD]/25 bg-[#211D1A] flex items-center justify-center text-[#F4EBDD] hover:border-[#E8B94F] hover:text-[#E8B94F] disabled:opacity-40 transition cursor-pointer shrink-0"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Film Lab & Camera Settings Drawer */}
      <FilmEffectsSheet
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        effects={effects}
        onChangeEffects={setEffects}
        aspectRatio={aspectRatio}
        onChangeAspectRatio={setAspectRatio}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((g) => !g)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        usingDemoScene={cameraStatus === 'demo'}
        onToggleDemoScene={handleToggleDemoScene}
        onUploadPhoto={handleUploadPhoto}
        cameraAvailable={cameraAvailable}
      />

      {/* Post-Capture Editor Modal */}
      {capturedFrame && (
        <PhotoEditorModal
          rawCanvas={capturedFrame.rawCanvas}
          initialFilterId={selectedFilter}
          initialEffects={effects}
          capturedAt={capturedFrame.capturedAt}
          onRetake={() => setCapturedFrame(null)}
          onSaveToGallery={handleSaveToGallery}
        />
      )}

      {/* IndexedDB Photo Gallery & Viewer */}
      <GalleryModal
        isOpen={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
        photos={galleryPhotos}
        onDeletePhoto={handleDeleteFromGallery}
      />
    </div>
  );
}
