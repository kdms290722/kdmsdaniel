import { ArrowDown } from 'lucide-react';
import { useEffect, useState } from 'react';

interface WelcomeAdModalProps {
  open: boolean;
  onClose: () => void;
  onInstall: () => void;
}

const AD_DURATION_SECONDS = 3;

export function WelcomeAdModal({ open, onClose, onInstall }: WelcomeAdModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(AD_DURATION_SECONDS);

  useEffect(() => {
    if (!open) return;
    let remaining = AD_DURATION_SECONDS;
    setSecondsLeft(remaining);

    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        onClose();
      } else {
        setSecondsLeft(remaining);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-ad-title"
    >
      <div
        className="w-full max-w-[360px] rounded-2xl border border-[var(--accent-border)] p-6 text-center shadow-2xl"
        style={{
          background:
            'radial-gradient(circle at 85% 95%, rgba(127, 29, 29, 0.34), transparent 58%), radial-gradient(circle at 12% 8%, var(--accent-soft), transparent 55%), rgba(9, 13, 18, 0.94)',
        }}
      >
        <div className="flex justify-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full border border-[var(--accent-border)] bg-black/55 text-xs font-semibold tracking-wide text-[var(--accent)] font-mono tabular-nums">
            Anuncio · {secondsLeft}s
          </span>
        </div>

        <h2
          id="welcome-ad-title"
          className="mt-3 text-xl font-bold tracking-tight text-white"
        >
          Patrocinado · Gestión KDMS
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
          Consulta tasas BCV, Euro y Binance P2P en tiempo real. Este aviso se cierra
          automáticamente.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onInstall}
            className="w-full min-h-[46px] px-4 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-bold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Instalar aplicación</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] px-4 rounded-xl border border-white/15 bg-black/45 hover:bg-white/10 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Cerrar ahora
          </button>
        </div>
      </div>
    </div>
  );
}
