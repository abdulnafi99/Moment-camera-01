import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'settings' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'settings'
            ? 'w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#E8B94F] px-4 py-2.5 text-sm font-semibold text-[#171513] hover:bg-[#f0c563] active:scale-[0.98] transition cursor-pointer whitespace-nowrap'
            : 'min-h-[40px] flex items-center gap-1.5 rounded-lg bg-[#E8B94F] px-3 py-1.5 text-xs font-semibold text-[#171513] hover:bg-[#f0c563] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'settings'
              ? 'w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#D8C8AD]/30 bg-[#30251F]/60 px-4 py-2.5 text-sm font-medium text-[#F4EBDD] hover:bg-[#30251F] transition cursor-pointer whitespace-nowrap'
              : 'min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#D8C8AD]/30 bg-[#30251F]/70 px-3 py-1.5 text-xs font-medium text-[#F4EBDD] hover:bg-[#30251F] transition cursor-pointer whitespace-nowrap shrink-0'
          }
        >
          <Share className="w-3.5 h-3.5 shrink-0 text-[#E8B94F]" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[#D8C8AD]/20 bg-[#211D1A] p-6 text-[#F4EBDD] shadow-2xl animate-gentle-pop"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#F4EBDD]">
                    Install on iPhone &amp; iPad
                  </h3>
                  <p className="mt-1 text-xs text-[#D8C8AD]/80">
                    Use KODAK MOMENTS fullscreen from your home screen.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#D8C8AD] hover:text-[#F4EBDD]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[#F4EBDD]/90">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold text-[#E8B94F] mt-0.5">01</span>
                  <span>
                    Tap the <strong>Share</strong> icon in your Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold text-[#E8B94F] mt-0.5">02</span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold text-[#E8B94F] mt-0.5">03</span>
                  <span>
                    Tap <strong>Add</strong> to launch KODAK MOMENTS offline.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#E8B94F] py-2.5 text-sm font-semibold text-[#171513] hover:bg-[#f0c563] transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
