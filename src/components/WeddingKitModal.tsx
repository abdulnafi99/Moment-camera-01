import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  FolderUp,
  Heart,
  Lock,
  LogIn,
  LogOut,
  Printer,
  QrCode,
  RotateCcw,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  parseGoogleDriveFolderId,
  WEDDING_SALES_COPY,
  WeddingEventConfig,
} from '../types/wedding';
import { exportQrTableCardPng } from '../utils/polaroidEngine';
import { CloudWeddingEventRecord, sanitizeEventId } from '../utils/weddingCloud';

const UI_MOCKUP_URL = '/src/assets/images/walimatul_urus_mockup_1797483906000.jpg';

interface WeddingKitModalProps {
  isOpen: boolean;
  initialTab?: KitTab;
  onClose: () => void;
  config: WeddingEventConfig;
  onChangeConfig: (next: WeddingEventConfig) => void;
  disposableUsed: number;
  onResetDisposable: () => void;
  activeEventId: string;
  cloudUser: User | null;
  ownerEvents: CloudWeddingEventRecord[];
  cloudBusy: boolean;
  cloudStatusMsg: string | null;
  cloudErrorMsg: string | null;
  onSignInCloud: () => void;
  onSignOutCloud: () => void;
  onSaveToCloud: (eventId: string) => void;
  onSelectCloudEvent: (eventId: string) => void;
}

type KitTab = 'qr' | 'settings' | 'promo';

export const WeddingKitModal: React.FC<WeddingKitModalProps> = ({
  isOpen,
  initialTab = 'qr',
  onClose,
  config,
  onChangeConfig,
  disposableUsed,
  onResetDisposable,
  activeEventId,
  cloudUser,
  ownerEvents,
  cloudBusy,
  cloudStatusMsg,
  cloudErrorMsg,
  onSignInCloud,
  onSignOutCloud,
  onSaveToCloud,
  onSelectCloudEvent,
}) => {
  const [activeTab, setActiveTab] = useState<KitTab>(initialTab);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingCard, setDownloadingCard] = useState(false);

  // PIN Lock (1234) state for Tetapan & Disposable
  const [isSettingsUnlocked, setIsSettingsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [showDriveScriptGuide, setShowDriveScriptGuide] = useState(false);
  const [eventCodeDraft, setEventCodeDraft] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setPinError(null);
      setEventCodeDraft(
        activeEventId || sanitizeEventId(config.coupleName || 'walimatul-urus')
      );
    }
  }, [isOpen, initialTab, activeEventId]);

  const parsedDriveFolderId = useMemo(
    () => parseGoogleDriveFolderId(config.driveFolderUrl || ''),
    [config.driveFolderUrl]
  );

  const guestShareUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}/kahwin.html`
        : 'https://kodak-moments.app/kahwin.html';
    if (activeEventId && activeEventId.trim()) {
      return `${base}?event=${encodeURIComponent(activeEventId.trim())}`;
    }
    const params = new URLSearchParams();
    if (config.coupleName.trim()) params.set('couple', config.coupleName.trim());
    if (config.weddingDate.trim()) params.set('date', config.weddingDate.trim());
    if (config.disposableEnabled) params.set('disposable', '1');
    if (parsedDriveFolderId) params.set('drive', parsedDriveFolderId);
    if ((config.driveWebhookUrl || '').trim()) {
      params.set('hook', config.driveWebhookUrl.trim());
    }
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  }, [config, parsedDriveFolderId, activeEventId]);

  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(guestShareUrl, {
      width: 360,
      margin: 2,
      color: {
        dark: '#2C2824',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [isOpen, guestShareUrl]);

  if (!isOpen) return null;

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 2200);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  const handleDownloadQrCardPng = async () => {
    if (downloadingCard) return;
    setDownloadingCard(true);
    try {
      const blob = await exportQrTableCardPng(config, guestShareUrl);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = (config.coupleName || 'walimatul-urus')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      link.href = url;
      link.download = `kad-meja-qr-${slug}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally {
      setDownloadingCard(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleUnlockPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === '1234') {
      setIsSettingsUnlocked(true);
      setPinInput('');
      setPinError(null);
    } else {
      setPinError('PIN salah. Sila masukkan PIN 1234 untuk membuka tetapan.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Kit Walimatul Urus, Kad Meja QR dan Promosi"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#C8A45D]/35 bg-[#FAF6EE] text-[#2C2824] shadow-2xl animate-modal-enter overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D8CBB4] bg-[#FDFBF6]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#5F7464]/15 flex items-center justify-center text-[#5F7464] shrink-0">
              <Heart className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#2C2824] truncate">
                Kit Walimatul Urus &amp; Kad Meja QR
              </h2>
              <p className="text-xs text-[#5F7464] truncate">
                {config.coupleName} · {config.weddingDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#5F7464] hover:bg-[#5F7464]/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 pb-2 bg-[#FDFBF6] border-b border-[#E5DEC9] grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('qr')}
            className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'qr'
                ? 'bg-[#5F7464] text-white'
                : 'bg-[#FAF6EE] text-[#5F7464] border border-[#D8CBB4]'
            }`}
          >
            Kad Meja QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#5F7464] text-white'
                : 'bg-[#FAF6EE] text-[#5F7464] border border-[#D8CBB4]'
            }`}
          >
            Tetapan &amp; Disposable
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('promo')}
            className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'promo'
                ? 'bg-[#5F7464] text-white'
                : 'bg-[#FAF6EE] text-[#5F7464] border border-[#D8CBB4]'
            }`}
          >
            Promosi RM49 &amp; Mockup
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-5">
          {activeTab === 'qr' && (
            <div className="space-y-4">
              {/* Live Printable QR Table Card Preview */}
              <div className="max-w-sm mx-auto rounded-2xl border-2 border-[#C8A45D] bg-[#FAF6EE] p-5 text-center shadow-sm space-y-3">
                <p className="text-[11px] font-semibold tracking-widest text-[#5F7464] uppercase">
                  Walimatul Urus
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#2C2824]">
                  {config.coupleName || 'Aiman & Hana'}
                </h3>
                <p className="font-mono-tabular text-xs text-[#9C7D40]">
                  {config.weddingDate || '17.12.2026'}
                </p>
                <div className="w-20 h-[1px] bg-[#C8A45D]/60 mx-auto" />
                <p className="font-display text-lg font-semibold text-[#2C2824]">
                  Scan &amp; Snap Kenangan Kami!
                </p>
                <div className="mx-auto w-44 h-44 rounded-xl border-2 border-[#C8A45D] bg-white p-2 flex items-center justify-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Kod QR Meja Tetamu"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode className="w-12 h-12 text-[#5F7464]" />
                  )}
                </div>
                <p className="text-[11px] text-[#4A453E] leading-relaxed">
                  Imbas QR guna kamera telefon · Tangkap Polaroid 1:1 · Tulis ucapan &amp; simpan PNG
                </p>
                {config.disposableEnabled && (
                  <p className="font-mono-tabular text-[11px] font-semibold text-[#5F7464]">
                    MOD DISPOSABLE · HAD {config.disposableLimit} KEPING / TETAMU
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadQrCardPng}
                  disabled={downloadingCard}
                  className="min-h-[46px] rounded-xl bg-[#5F7464] hover:bg-[#4E6153] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{downloadingCard ? 'Menjana PNG…' : 'Muat Turun Kad QR (PNG)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="min-h-[46px] rounded-xl border border-[#C8A45D] bg-[#F5ECD8] hover:bg-[#ede1c7] text-[#2C2824] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#9C7D40]" />
                  <span>Cetak / Simpan PDF</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#D8CBB4] bg-[#FDFBF6] p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#5F7464]">Pautan Terus Tetamu</p>
                  <p className="font-mono-tabular text-[11px] text-[#4A453E] truncate">
                    {guestShareUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('qr-link', guestShareUrl)}
                  className="min-h-[38px] px-3 rounded-lg border border-[#D8CBB4] bg-white text-xs font-semibold text-[#2C2824] flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'qr-link' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#5F7464]" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            !isSettingsUnlocked ? (
              <form
                onSubmit={handleUnlockPin}
                className="max-w-sm mx-auto my-4 rounded-2xl border border-[#D8CBB4] bg-[#FDFBF6] p-5 text-center space-y-4 shadow-sm"
              >
                <div className="w-11 h-11 rounded-full bg-[#5F7464]/12 text-[#5F7464] flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-semibold text-[#2C2824]">
                    Kunci PIN Tetapan Pengantin
                  </h3>
                  <p className="text-xs text-[#5F7464]">
                    Masukkan PIN 4 digit untuk ubah nama pengantin, Mod Disposable, dan folder Google Drive.
                  </p>
                </div>

                <div className="space-y-1.5 text-left">
                  <label
                    htmlFor="kit-pin-input"
                    className="block text-xs font-semibold text-[#4A453E]"
                  >
                    Kod PIN
                  </label>
                  <input
                    id="kit-pin-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      if (pinError) setPinError(null);
                    }}
                    placeholder="Masukkan PIN"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2 text-base text-center tracking-widest text-[#2C2824] focus:outline-none focus:border-[#5F7464]"
                  />
                  {pinError && (
                    <p className="text-xs text-red-700 font-medium">{pinError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#5F7464] hover:bg-[#4E6153] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Buka Tetapan</span>
                </button>
              </form>
            ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5F7464]">
                  Tetapan Dibuka
                </span>
                <button
                  type="button"
                  onClick={() => setIsSettingsUnlocked(false)}
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#D8CBB4] bg-white text-[11px] font-semibold text-[#4A453E] flex items-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>Kunci Semula</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="kit-couple-name"
                  className="block text-xs font-semibold text-[#4A453E]"
                >
                  Tajuk Nama Pengantin
                </label>
                <input
                  id="kit-couple-name"
                  type="text"
                  maxLength={40}
                  value={config.coupleName}
                  onChange={(e) =>
                    onChangeConfig({ ...config, coupleName: e.target.value })
                  }
                  placeholder="Aiman & Hana"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2 text-base text-[#2C2824] focus:outline-none focus:border-[#5F7464]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="kit-wedding-date"
                  className="block text-xs font-semibold text-[#4A453E]"
                >
                  Tarikh Majlis
                </label>
                <input
                  id="kit-wedding-date"
                  type="text"
                  maxLength={24}
                  value={config.weddingDate}
                  onChange={(e) =>
                    onChangeConfig({ ...config, weddingDate: e.target.value })
                  }
                  placeholder="17.12.2026"
                  className="w-full min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2 text-base text-[#2C2824] focus:outline-none focus:border-[#5F7464]"
                />
              </div>

              <div className="rounded-2xl border border-[#D8CBB4] bg-[#FDFBF6] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#2C2824]">
                      Mod &ldquo;Disposable&rdquo; Majlis
                    </h3>
                    <p className="text-xs text-[#5F7464] leading-relaxed">
                      Hadkan 5 keping gambar per tetamu supaya setiap tangkapan lebih bermakna.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.disposableEnabled}
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        disposableEnabled: !config.disposableEnabled,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full cursor-pointer ${
                      config.disposableEnabled ? 'bg-[#5F7464]' : 'bg-[#D8CBB4]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                        config.disposableEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {config.disposableEnabled && (
                  <div className="pt-2 border-t border-[#E5DEC9] flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular text-[#4A453E]">
                      Digunakan: {disposableUsed} / {config.disposableLimit} keping
                    </span>
                    <button
                      type="button"
                      onClick={onResetDisposable}
                      className="min-h-[36px] px-3 rounded-lg border border-[#D8CBB4] bg-white text-xs font-semibold text-[#5F7464] flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Gulungan</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Google Drive Folder Auto-Upload Form */}
              <div className="rounded-2xl border border-[#D8CBB4] bg-[#FDFBF6] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#5F7464]/12 text-[#5F7464] flex items-center justify-center shrink-0">
                    <FolderUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#2C2824]">
                      Folder Google Drive Pengantin (Auto-Upload)
                    </h3>
                    <p className="text-xs text-[#5F7464] leading-relaxed">
                      Tampal pautan folder Google Drive supaya gambar tetamu boleh dimuat naik terus ke folder tersebut.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="kit-drive-folder"
                    className="block text-xs font-semibold text-[#4A453E]"
                  >
                    Link Folder Google Drive
                  </label>
                  <input
                    id="kit-drive-folder"
                    type="url"
                    value={config.driveFolderUrl || ''}
                    onChange={(e) =>
                      onChangeConfig({ ...config, driveFolderUrl: e.target.value })
                    }
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2 text-base text-[#2C2824] placeholder:text-[#9A9184] focus:outline-none focus:border-[#5F7464]"
                  />
                  {config.driveFolderUrl.trim() && (
                    <p
                      className={`text-[11px] font-mono-tabular ${
                        parsedDriveFolderId ? 'text-[#5F7464]' : 'text-red-700'
                      }`}
                    >
                      {parsedDriveFolderId
                        ? `ID Folder sah: ${parsedDriveFolderId}`
                        : 'Format pautan folder Google Drive tidak sah.'}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="kit-drive-webhook"
                    className="block text-xs font-semibold text-[#4A453E]"
                  >
                    URL Skrip Muat Naik Auto (Google Apps Script)
                  </label>
                  <input
                    id="kit-drive-webhook"
                    type="url"
                    value={config.driveWebhookUrl || ''}
                    onChange={(e) =>
                      onChangeConfig({ ...config, driveWebhookUrl: e.target.value })
                    }
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2 text-base text-[#2C2824] placeholder:text-[#9A9184] focus:outline-none focus:border-[#5F7464]"
                  />
                </div>

                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE]">
                  <button
                    type="button"
                    onClick={() => setShowDriveScriptGuide((v) => !v)}
                    className="w-full min-h-[40px] px-3 flex items-center justify-between text-xs font-semibold text-[#4A453E] cursor-pointer"
                  >
                    <span>Panduan &amp; Kod Apps Script (Upload Tanpa Login Tetamu)</span>
                    {showDriveScriptGuide ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  {showDriveScriptGuide && (
                    <div className="px-3 pb-3 pt-1 border-t border-[#E5DEC9] space-y-2 text-[11px] text-[#4A453E]">
                      <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                        <li>Buka <strong>script.google.com</strong> (guna akaun pemilik folder) &rarr; <strong>New Project</strong>.</li>
                        <li>Tampal kod di bawah, klik <strong>Deploy &rarr; New deployment &rarr; Web app</strong>.</li>
                        <li>Pilih <em>Who has access: Anyone</em>, salin URL Web App &amp; tampal di atas.</li>
                      </ol>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleCopy('apps-script', GOOGLE_APPS_SCRIPT_TEMPLATE)}
                          className="min-h-[34px] px-3 rounded-lg border border-[#C8A45D] bg-[#F5ECD8] text-[11px] font-semibold text-[#2C2824] flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedKey === 'apps-script' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#5F7464]" />
                              <span>Kod Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin Kod Skrip</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="overflow-x-auto rounded-lg bg-white border border-[#E5DEC9] p-2.5 font-mono-tabular text-[10px] text-[#2C2824]">
                        {GOOGLE_APPS_SCRIPT_TEMPLATE}
                      </pre>
                    </div>
                  )}
                </div>
              </div>

              {/* Cloud Sync (Firebase Firestore) */}
              <div className="rounded-2xl border border-[#C8A45D]/60 bg-[#FDFBF6] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#C8A45D]/20 text-[#9C7D40] flex items-center justify-center shrink-0">
                      <Cloud className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#2C2824]">
                        Simpanan Awan (Cloud Sync)
                      </h3>
                      <p className="text-xs text-[#5F7464] leading-relaxed">
                        Simpan pautan Drive, Apps Script &amp; tetapan ke awan supaya terus kekal apabila dibuka di telefon atau melalui kod QR.
                      </p>
                    </div>
                  </div>
                </div>

                {!cloudUser ? (
                  <button
                    type="button"
                    onClick={onSignInCloud}
                    disabled={cloudBusy}
                    className="w-full min-h-[44px] rounded-xl bg-[#5F7464] hover:bg-[#4E6153] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {cloudBusy ? 'Menyambung…' : 'Log Masuk Google untuk Simpan ke Awan'}
                    </span>
                  </button>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#5F7464]">Akaun Awan Aktif</p>
                        <p className="text-xs text-[#2C2824] truncate">
                          {cloudUser.email || cloudUser.displayName || 'Akaun Google'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onSignOutCloud}
                        disabled={cloudBusy}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[#D8CBB4] bg-white text-[11px] font-semibold text-[#4A453E] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" />
                        <span>Log Keluar</span>
                      </button>
                    </div>

                    {ownerEvents.length > 0 && (
                      <div className="space-y-1">
                        <label
                          htmlFor="kit-cloud-select"
                          className="block text-xs font-semibold text-[#4A453E]"
                        >
                          Muatkan Majlis Tersimpan di Awan
                        </label>
                        <select
                          id="kit-cloud-select"
                          value={activeEventId || ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              setEventCodeDraft(e.target.value);
                              onSelectCloudEvent(e.target.value);
                            }
                          }}
                          className="w-full min-h-[42px] rounded-xl border border-[#D8CBB4] bg-white px-3 text-sm text-[#2C2824] focus:outline-none focus:border-[#5F7464]"
                        >
                          <option value="">-- Pilih majlis tersimpan --</option>
                          {ownerEvents.map((ev) => (
                            <option key={ev.eventId} value={ev.eventId}>
                              {ev.config.coupleName} ({ev.eventId})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="kit-event-code"
                        className="block text-xs font-semibold text-[#4A453E]"
                      >
                        Kod Majlis (Pautan QR Ringkas)
                      </label>
                      <input
                        id="kit-event-code"
                        type="text"
                        maxLength={64}
                        value={eventCodeDraft}
                        onChange={(e) => setEventCodeDraft(e.target.value)}
                        placeholder="aiman-hana"
                        className="w-full min-h-[44px] rounded-xl border border-[#D8CBB4] bg-white px-3.5 py-2 text-base font-mono-tabular text-[#2C2824] focus:outline-none focus:border-[#5F7464]"
                      />
                      <p className="text-[11px] text-[#5F7464]">
                        Digunakan dalam URL QR: ?event={sanitizeEventId(eventCodeDraft || config.coupleName)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSaveToCloud(eventCodeDraft)}
                      disabled={cloudBusy}
                      className="w-full min-h-[44px] rounded-xl bg-[#C8A45D] hover:bg-[#b5924d] text-[#2C2824] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <CloudUpload className="w-4 h-4" />
                      <span>
                        {cloudBusy ? 'Menyimpan ke Awan…' : 'Simpan Tetapan ke Awan'}
                      </span>
                    </button>
                  </div>
                )}

                {cloudStatusMsg && (
                  <p className="text-xs font-medium text-[#5F7464] leading-relaxed">
                    {cloudStatusMsg}
                  </p>
                )}
                {cloudErrorMsg && (
                  <p className="text-xs font-medium text-red-700 leading-relaxed">
                    {cloudErrorMsg}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[46px] rounded-xl bg-[#5F7464] hover:bg-[#4E6153] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Kembali ke Kamera Polaroid</span>
              </button>
            </div>
            )
          )}

          {activeTab === 'promo' && (
            <div className="space-y-5">
              {/* Prompt 2 UI Mockup Showcase */}
              <div className="rounded-2xl border border-[#D8CBB4] bg-[#FDFBF6] p-4 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={UI_MOCKUP_URL}
                  alt="Mockup UI Aplikasi Wedding Guest Polaroid Camera"
                  className="w-36 rounded-xl border border-[#C8A45D]/45 shadow-md shrink-0 object-cover"
                />
                <div className="space-y-2.5 text-center sm:text-left">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F7464]">
                    Pakej Sekali Bayar · Bermula RM49
                  </span>
                  <h3 className="font-display text-lg font-semibold text-[#2C2824]">
                    Visual Mockup Promosi &amp; Poster
                  </h3>
                  <p className="text-xs text-[#4A453E] leading-relaxed">
                    Gunakan imej mockup 9:16 tema Walimatul Urus (Ivory, Sage Green &amp; Champagne Gold) di bawah bersama skrip jualan untuk bakal pengantin di Malaysia.
                  </p>
                  <a
                    href={UI_MOCKUP_URL}
                    download="mockup-wedding-polaroid-walimatul-urus.jpg"
                    className="inline-flex min-h-[40px] px-4 rounded-xl bg-[#5F7464] text-white text-xs font-semibold items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Muat Turun Mockup</span>
                  </a>
                </div>
              </div>

              {/* Prompt 3 Sales Copywriting Cards */}
              <div className="space-y-3">
                {WEDDING_SALES_COPY.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#D8CBB4] bg-[#FDFBF6] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#2C2824]">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#5F7464]">{item.channel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.id, item.body)}
                        className="min-h-[38px] px-3 rounded-lg border border-[#C8A45D]/50 bg-[#F5ECD8] text-xs font-semibold text-[#2C2824] flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedKey === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#5F7464]" />
                            <span>Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin Teks</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-[#4A453E] leading-relaxed bg-[#FAF6EE] rounded-xl p-3 border border-[#E5DEC9]">
                      {item.body}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
