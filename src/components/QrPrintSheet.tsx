import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { parseGoogleDriveFolderId, WeddingEventConfig } from '../types/wedding';

interface QrPrintSheetProps {
  config: WeddingEventConfig;
  eventId?: string;
}

export const QrPrintSheet: React.FC<QrPrintSheetProps> = ({ config, eventId }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const guestShareUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}/kahwin.html`
        : 'https://kodak-moments.app/kahwin.html';
    if (eventId && eventId.trim()) {
      return `${base}?event=${encodeURIComponent(eventId.trim())}`;
    }
    const params = new URLSearchParams();
    if (config.coupleName.trim()) params.set('couple', config.coupleName.trim());
    if (config.weddingDate.trim()) params.set('date', config.weddingDate.trim());
    if (config.disposableEnabled) params.set('disposable', '1');
    const folderId = parseGoogleDriveFolderId(config.driveFolderUrl || '');
    if (folderId) params.set('drive', folderId);
    if ((config.driveWebhookUrl || '').trim()) {
      params.set('hook', config.driveWebhookUrl.trim());
    }
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  }, [config, eventId]);

  useEffect(() => {
    QRCode.toDataURL(guestShareUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: '#2C2824',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [guestShareUrl]);

  return (
    <div className="hidden print:flex fixed inset-0 bg-white text-[#2C2824] items-center justify-center p-8 z-[999]">
      <div className="w-[460px] rounded-2xl border-4 border-[#C8A45D] bg-[#FAF6EE] p-8 text-center space-y-4">
        <p className="text-xs font-semibold tracking-widest text-[#5F7464] uppercase">
          Walimatul Urus
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#2C2824]">
          {config.coupleName || 'Aiman & Hana'}
        </h1>
        <p className="font-mono-tabular text-sm text-[#9C7D40]">
          {config.weddingDate || '17.12.2026'}
        </p>
        <div className="w-24 h-[1px] bg-[#C8A45D] mx-auto" />
        <p className="font-display text-2xl font-semibold text-[#2C2824]">
          Scan &amp; Snap Kenangan Kami!
        </p>
        <p className="text-xs text-[#5F7464]">
          Abadikan momen anda dalam bingkai Polaroid digital
        </p>

        <div className="mx-auto w-60 h-60 rounded-xl border-2 border-[#C8A45D] bg-white p-3 flex items-center justify-center">
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt="QR Meja Walimatul Urus"
              className="w-full h-full object-contain"
            />
          )}
        </div>

        <div className="text-xs text-[#4A453E] space-y-1 pt-2">
          <p className="font-semibold text-[#2C2824]">
            Tiada aplikasi perlu dipasang:
          </p>
          <p>1. Imbas kod QR menggunakan kamera telefon</p>
          <p>2. Tangkap gambar Polaroid 1:1 &amp; pilih penapis</p>
          <p>3. Tulis nama &amp; ucapan lalu muat turun PNG</p>
        </div>

        {config.disposableEnabled && (
          <p className="font-mono-tabular text-[11px] font-semibold text-[#5F7464] pt-1">
            MOD DISPOSABLE MAJLIS · HAD {config.disposableLimit} KEPING / TETAMU
          </p>
        )}

        <p className="font-display italic text-sm text-[#9C7D40] pt-2">
          Terima kasih kerana meraikan hari bahagia kami
        </p>
      </div>
    </div>
  );
};
