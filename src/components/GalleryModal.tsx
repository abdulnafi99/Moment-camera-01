import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { CapturedPhotoRecord } from '../types/film';

interface GalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  photos: CapturedPhotoRecord[];
  onDeletePhoto: (id: string) => Promise<void>;
}

export const GalleryModal: React.FC<GalleryModalProps> = ({
  isOpen,
  onClose,
  photos,
  onDeletePhoto,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create & revoke object URLs cleanly for thumbnails
  const thumbUrls = useMemo(() => {
    return photos.map((p) => URL.createObjectURL(p.thumbnailBlob || p.blob));
  }, [photos]);

  useEffect(() => {
    return () => {
      thumbUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [thumbUrls]);

  // Fullscreen image URL for selected photo
  const activePhoto = selectedIndex !== null ? photos[selectedIndex] ?? null : null;
  const activeFullUrl = useMemo(() => {
    if (!activePhoto) return null;
    return URL.createObjectURL(activePhoto.blob);
  }, [activePhoto]);

  useEffect(() => {
    return () => {
      if (activeFullUrl) URL.revokeObjectURL(activeFullUrl);
    };
  }, [activeFullUrl]);

  // Keyboard navigation inside lightbox
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedIndex !== null) {
          setSelectedIndex(null);
          setConfirmDeleteId(null);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight' && selectedIndex !== null) {
        setSelectedIndex((idx) =>
          idx !== null && idx < photos.length - 1 ? idx + 1 : idx
        );
        setConfirmDeleteId(null);
      } else if (e.key === 'ArrowLeft' && selectedIndex !== null) {
        setSelectedIndex((idx) => (idx !== null && idx > 0 ? idx - 1 : idx));
        setConfirmDeleteId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, selectedIndex, photos.length, onClose]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 2500);
  };

  const handleDownload = (photo: CapturedPhotoRecord) => {
    const url = URL.createObjectURL(photo.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `KODAK-MOMENTS-${photo.filterId.toUpperCase()}-${photo.createdAt}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('JPEG downloaded');
  };

  const handleShare = async (photo: CapturedPhotoRecord) => {
    const filename = `KODAK-MOMENTS-${photo.filterId.toUpperCase()}-${photo.createdAt}.jpg`;
    const file = new File([photo.blob], filename, { type: 'image/jpeg' });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'KODAK MOMENTS',
          text: `${photo.filterName} · ${photo.dateLabel}`,
        });
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          showToast('Share failed');
        }
      }
    } else {
      handleDownload(photo);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    await onDeletePhoto(id);
    setConfirmDeleteId(null);
    if (selectedIndex !== null) {
      if (photos.length <= 1) {
        setSelectedIndex(null);
      } else if (selectedIndex >= photos.length - 1) {
        setSelectedIndex(photos.length - 2);
      }
    }
    showToast('Photo deleted');
  };

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] flex flex-col bg-[#171513] text-[#F4EBDD] overflow-hidden touch-manipulation animate-modal-enter">
      {/* Header */}
      <header className="pt-[env(safe-area-inset-top,0px)] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] sm:px-6 border-b border-[#D8C8AD]/12 shrink-0">
        <div className="h-14 flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-lg font-semibold text-[#F4EBDD]">
            Film Roll
          </h2>
          <span className="font-mono-tabular text-xs text-[#D8C8AD]/75">
            {photos.length} {photos.length === 1 ? 'frame' : 'frames'}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-lg text-sm font-medium text-[#E8B94F] hover:bg-[#30251F]/70 transition cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          <span>Camera</span>
        </button>
        </div>
      </header>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        {photos.length === 0 ? (
          <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-4">
            <div className="w-16 h-16 rounded-2xl border border-[#D8C8AD]/20 bg-[#211D1A] flex items-center justify-center text-[#E8B94F]">
              <Camera className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-[#F4EBDD]">
                Your Film Roll is Empty
              </h3>
              <p className="mt-1.5 text-sm text-[#D8C8AD]/75">
                Capture kenduri, Hari Raya, and family memories — every shot is developed locally onto your device.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-xl bg-[#E8B94F] text-sm font-semibold text-[#171513] hover:bg-[#f0c563] transition cursor-pointer"
            >
              Take First Photo
            </button>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => {
                  setSelectedIndex(index);
                  setConfirmDeleteId(null);
                }}
                className="group text-left rounded-xl overflow-hidden bg-[#211D1A] border border-[#D8C8AD]/12 hover:border-[#E8B94F]/50 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E8B94F]"
              >
                <div className="aspect-3/4 w-full overflow-hidden bg-[#12100E]">
                  <img
                    src={thumbUrls[index]}
                    alt={`${photo.filterName} captured on ${photo.dateLabel}`}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </div>
                <div className="px-3 py-2.5 flex items-center justify-between gap-2 text-[11px] text-[#D8C8AD]/85">
                  <span className="truncate font-medium text-[#F4EBDD]">
                    {photo.filterName}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-[#D8C8AD]/70">
                    {photo.dateLabel}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Full-Screen Photo Viewer Lightbox */}
      {activePhoto && activeFullUrl && selectedIndex !== null && (
        <div className="fixed inset-0 z-50 h-[100dvh] flex flex-col bg-[#0F0D0C]/98 backdrop-blur-md overflow-hidden">
          {/* Lightbox Top Bar */}
          <div className="pt-[env(safe-area-inset-top,0px)] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] border-b border-[#D8C8AD]/10 shrink-0">
            <div className="h-14 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-[#D8C8AD]">
              <span className="font-semibold text-[#F4EBDD]">{activePhoto.filterName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{activePhoto.dateLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedIndex(null);
                setConfirmDeleteId(null);
              }}
              aria-label="Close photo viewer"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#D8C8AD] hover:text-[#F4EBDD] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            </div>
          </div>

          {/* Lightbox Image Stage */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8">
            {selectedIndex > 0 && (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => {
                  setSelectedIndex(selectedIndex - 1);
                  setConfirmDeleteId(null);
                }}
                className="absolute left-3 sm:left-5 z-10 min-h-[44px] min-w-[44px] rounded-full bg-[#171513]/80 border border-[#D8C8AD]/20 flex items-center justify-center text-[#F4EBDD] hover:border-[#E8B94F] cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={activeFullUrl}
              alt={`${activePhoto.filterName} photo`}
              className="max-w-full max-h-full rounded-lg object-contain shadow-2xl"
            />

            {selectedIndex < photos.length - 1 && (
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => {
                  setSelectedIndex(selectedIndex + 1);
                  setConfirmDeleteId(null);
                }}
                className="absolute right-3 sm:right-5 z-10 min-h-[44px] min-w-[44px] rounded-full bg-[#171513]/80 border border-[#D8C8AD]/20 flex items-center justify-center text-[#F4EBDD] hover:border-[#E8B94F] cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Lightbox Bottom Controls */}
          <div className="border-t border-[#D8C8AD]/10 bg-[#171513] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shrink-0">
            <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleDownload(activePhoto)}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#E8B94F] px-3 text-sm font-semibold text-[#171513] hover:bg-[#f0c563] transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={() => handleShare(activePhoto)}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#D8C8AD]/25 bg-[#30251F]/65 px-3 text-sm font-medium text-[#F4EBDD] hover:bg-[#30251F] transition cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#E8B94F]" />
                <span>Share</span>
              </button>

              {confirmDeleteId === activePhoto.id ? (
                <button
                  type="button"
                  onClick={() => handleConfirmDelete(activePhoto.id)}
                  className="min-h-[44px] px-4 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-500 transition cursor-pointer whitespace-nowrap"
                >
                  Confirm Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activePhoto.id)}
                  aria-label="Delete photo"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#D8C8AD]/20 text-[#D8C8AD] hover:text-red-400 hover:border-red-400/40 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-[#30251F] border border-[#E8B94F]/40 px-3.5 py-2 text-xs font-medium text-[#F4EBDD] shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
