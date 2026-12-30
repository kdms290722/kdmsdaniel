import { Check, Copy, Download, Share2, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { generateQrShareCardBlob, shareQrCardPng } from '@/src/utils/shareQrCard';

interface QrShareModalProps {
  open: boolean;
  url: string;
  accentHex: string;
  bgCanvasHex: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function QrShareModal({
  open,
  url,
  accentHex,
  bgCanvasHex,
  onClose,
  onNotify,
}: QrShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, url, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#030b09',
        light: '#ffffff',
      },
    }).catch(() => {
      onNotify('No se pudo generar el código QR');
    });
  }, [open, url, onNotify]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      onNotify('Enlace copiado');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('No se pudo copiar el enlace');
    }
  };

  const handleDownload = async () => {
    try {
      const blob = await generateQrShareCardBlob(url, { accentHex, bgCanvasHex });
      if (!blob) return;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = 'qr-monitor-tasas.png';
      link.href = objectUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      onNotify('Tarjeta QR descargada');
    } catch {
      onNotify('No se pudo descargar el QR');
    }
  };

  const handleShare = async () => {
    const result = await shareQrCardPng(url, { accentHex, bgCanvasHex });
    if (result === 'shared') {
      onNotify('Tarjeta QR lista para compartir');
    } else if (result === 'downloaded') {
      onNotify('Tarjeta QR descargada · Enlace copiado');
    } else if (result === 'error') {
      onNotify('No se pudo compartir el QR');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-[var(--accent-border)] bg-[var(--surface-modal)] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div>
            <h2 id="qr-modal-title" className="text-base font-semibold text-white">
              Código QR
            </h2>
            <p className="text-xs text-slate-400">
              Escanéalo con tu cámara para abrir la app
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar código QR"
            className="w-9 h-9 rounded-lg border border-white/12 bg-[var(--surface-input)] text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4">
          <div className="rounded-2xl bg-white p-3 shadow-lg">
            <canvas
              ref={canvasRef}
              width={240}
              height={240}
              aria-label={`Código QR hacia ${url}`}
              className="block w-[220px] h-[220px] sm:w-[240px] sm:h-[240px]"
            />
          </div>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-xs text-[var(--accent)] hover:underline break-all text-center"
          >
            {url}
          </a>

          <div className="w-full grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="h-10 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Descargar</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="h-10 px-2.5 rounded-lg border border-white/15 bg-[var(--surface-input)] text-slate-200 hover:border-[var(--accent-border)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="h-10 px-2.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-white hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span>Compartir</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
