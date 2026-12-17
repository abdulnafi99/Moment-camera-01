import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CapturedPhotoRecord } from './types/film';
import { DEFAULT_WEDDING_CONFIG, WeddingEventConfig } from './types/wedding';
import {
  deletePhotoFromGallery,
  getAllPhotosFromGallery,
  savePhotoToGallery,
} from './utils/galleryDb';
import { GalleryModal } from './components/GalleryModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { QrPrintSheet } from './components/QrPrintSheet';
import { WeddingKitModal } from './components/WeddingKitModal';
import { WeddingPolaroidView } from './components/WeddingPolaroidView';

export default function WeddingApp() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const customImageRef = useRef<HTMLImageElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(true);
  const [cameraStatus, setCameraStatus] = useState<
    'initializing' | 'ready' | 'error' | 'demo'
  >('initializing');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraAvailable, setCameraAvailable] = useState<boolean>(false);

  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [flashEnabled, setFlashEnabled] = useState<boolean>(false);
  const [usingCustomImage, setUsingCustomImage] = useState<boolean>(false);

  const [isGalleryOpen, setIsGalleryOpen] = useState<boolean>(false);
  const [isWeddingKitOpen, setIsWeddingKitOpen] = useState<boolean>(false);
  const [kitInitialTab, setKitInitialTab] = useState<'qr' | 'settings' | 'promo'>('qr');
  const [galleryPhotos, setGalleryPhotos] = useState<CapturedPhotoRecord[]>([]);

  const [weddingConfig, setWeddingConfig] = useState<WeddingEventConfig>(() => {
    let base = { ...DEFAULT_WEDDING_CONFIG };
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem('km_wedding_config');
        if (stored) {
          base = { ...base, ...JSON.parse(stored) };
        }
      } catch {
        // Ignore storage errors
      }
      const params = new URLSearchParams(window.location.search);
      const couple = params.get('couple');
      const date = params.get('date');
      const disp = params.get('disposable');
      const drive = params.get('drive');
      const hook = params.get('hook');
      if (couple) base.coupleName = couple;
      if (date) base.weddingDate = date;
      if (disp === '1' || disp === 'true') base.disposableEnabled = true;
      if (drive) base.driveFolderUrl = drive;
      if (hook) base.driveWebhookUrl = hook;
    }
    return base;
  });

  const disposableStorageKey = useMemo(() => {
    const slug = `${weddingConfig.coupleName}_${weddingConfig.weddingDate}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    return `km_wedding_disp_${slug}`;
  }, [weddingConfig.coupleName, weddingConfig.weddingDate]);

  const [disposableUsed, setDisposableUsed] = useState<number>(0);

  useEffect(() => {
    try {
      window.localStorage.setItem('km_wedding_config', JSON.stringify(weddingConfig));
    } catch {
      // Ignore storage errors
    }
  }, [weddingConfig]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(disposableStorageKey);
      setDisposableUsed(raw ? Math.max(0, Number(raw) || 0) : 0);
    } catch {
      setDisposableUsed(0);
    }
  }, [disposableStorageKey]);

  const handleConsumeDisposableShot = useCallback(() => {
    setDisposableUsed((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(disposableStorageKey, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [disposableStorageKey]);

  const handleResetDisposable = useCallback(() => {
    setDisposableUsed(0);
    try {
      window.localStorage.removeItem(disposableStorageKey);
    } catch {
      // Ignore storage errors
    }
  }, [disposableStorageKey]);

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

  const refreshGallery = useCallback(async () => {
    try {
      const items = await getAllPhotosFromGallery();
      setGalleryPhotos(items);
    } catch {
      // Ignore IndexedDB failures silently
    }
  }, []);

  useEffect(() => {
    refreshGallery();
  }, [refreshGallery]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (targetFacing: 'environment' | 'user') => {
      stopCameraStream();
      setUsingCustomImage(false);
      setCameraStatus('initializing');
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraAvailable(false);
        setCameraStatus('demo');
        setCameraError('Kamera tidak disokong oleh pelayar ini. Menggunakan mod gambar contoh.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1440 },
            height: { ideal: 1440 },
          },
          audio: false,
        });

        streamRef.current = stream;
        setCameraAvailable(true);

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
          const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
            torch?: boolean;
          };
          setTorchSupported(Boolean(caps.torch));
        } else {
          setTorchSupported(false);
        }

        if (navigator.mediaDevices.enumerateDevices) {
          navigator.mediaDevices
            .enumerateDevices()
            .then((devices) => {
              const videoInputs = devices.filter((d) => d.kind === 'videoinput');
              setHasMultipleCameras(videoInputs.length > 1);
            })
            .catch(() => {});
        }

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play();
        }
        setCameraStatus('ready');
      } catch {
        setCameraAvailable(false);
        setTorchSupported(false);
        setCameraStatus('demo');
        setCameraError('Akses kamera tidak dibenarkan atau tiada peranti kamera.');
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    startCamera('environment');
    return () => {
      stopCameraStream();
    };
  }, [startCamera, stopCameraStream]);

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

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    startCamera(nextFacing);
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

  return (
    <>
      <div className="fixed inset-0 h-[100dvh] w-full flex flex-col bg-[#FAF6EE] text-[#2C2824] overflow-hidden select-none touch-manipulation print:hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="hidden"
        />

        <OfflineIndicator />

        <WeddingPolaroidView
          videoRef={videoRef}
          streamRef={streamRef}
          customImageRef={customImageRef}
          usingCustomImage={usingCustomImage}
          cameraStatus={cameraStatus}
          cameraError={cameraError}
          cameraAvailable={cameraAvailable}
          facingMode={facingMode}
          hasMultipleCameras={hasMultipleCameras}
          flashEnabled={flashEnabled}
          torchSupported={torchSupported}
          soundEnabled={true}
          galleryCount={galleryPhotos.length}
          latestThumbUrl={latestThumbUrl}
          config={weddingConfig}
          disposableUsed={disposableUsed}
          onConsumeDisposableShot={handleConsumeDisposableShot}
          onOpenSettings={() => {
            setKitInitialTab('settings');
            setIsWeddingKitOpen(true);
          }}
          onOpenWeddingKit={() => {
            setKitInitialTab('qr');
            setIsWeddingKitOpen(true);
          }}
          onOpenGallery={() => setIsGalleryOpen(true)}
          onToggleFlash={() => setFlashEnabled((v) => !v)}
          onSwitchCamera={handleSwitchCamera}
          onRetryCamera={() => startCamera(facingMode)}
          onToggleDemoScene={handleToggleDemoScene}
          onUploadPhoto={handleUploadPhoto}
          onSaveToGallery={handleSaveToGallery}
        />

        <WeddingKitModal
          isOpen={isWeddingKitOpen}
          initialTab={kitInitialTab}
          onClose={() => setIsWeddingKitOpen(false)}
          config={weddingConfig}
          onChangeConfig={setWeddingConfig}
          disposableUsed={disposableUsed}
          onResetDisposable={handleResetDisposable}
        />

        <GalleryModal
          isOpen={isGalleryOpen}
          onClose={() => setIsGalleryOpen(false)}
          photos={galleryPhotos}
          onDeletePhoto={handleDeleteFromGallery}
        />
      </div>

      <QrPrintSheet config={weddingConfig} />
    </>
  );
}
