import { CheckCircle2, Download, ExternalLink, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export type InstallModalStage = 'downloading' | 'ready' | 'installed' | 'unavailable';

interface InstallProgressModalProps {
  open: boolean;
  isIOS?: boolean;
  isInIframe?: boolean;
  isNativeReady: boolean;
  stage: InstallModalStage;
  onStageChange: (stage: InstallModalStage) => void;
  onConfirmInstall: () => void;
  onClose: () => void;
}

const PROGRESS_STEPS = [
  { max: 35, label: 'Conectando con el instalador...' },
  { max: 75, label: 'Preparando aplicación...' },
  { max: 100, label: 'Finalizando preparación...' },
];

export function InstallProgressModal({
  open,
  isIOS = false,
  isInIframe = false,
  isNativeReady,
  stage,
  onStageChange,
  onConfirmInstall,
  onClose,
}: InstallProgressModalProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!open || stage !== 'downloading') return;

    setProgress(10);
    let current = 10;
    let transitionTimer: number | null = null;

    const timer = window.setInterval(() => {
      current = Math.min(100, current + (current < 60 ? 12 : current < 88 ? 8 : 6));
      setProgress(current);

      if (current >= 100) {
        window.clearInterval(timer);
        if (!isNativeReady) {
          transitionTimer = window.setTimeout(() => {
            onStageChange(window.__deferredInstallPrompt ? 'ready' : 'unavailable');
          }, 220);
        }
      }
    }, 130);

    return () => {
      window.clearInterval(timer);
      if (transitionTimer !== null) window.clearTimeout(transitionTimer);
    };
  }, [open, stage, isNativeReady, onStageChange]);

  // If the native install prompt becomes ready while in 'unavailable', promote to 'ready'
  useEffect(() => {
    if (open && stage === 'unavailable' && isNativeReady) {
      onStageChange('ready');
    }
  }, [open, stage, isNativeReady, onStageChange]);

  if (!open) return null;

  const statusText =
    PROGRESS_STEPS.find((step) => progress <= step.max)?.label ?? 'Preparando instalación...';

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-progress-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && stage !== 'downloading') onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-[var(--accent-border)] bg-[var(--surface-modal)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {stage === 'installed' ? (
              <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
            ) : (
              <Download
                className={`w-5 h-5 text-[var(--accent)] shrink-0 ${stage === 'downloading' ? 'animate-bounce' : ''}`}
                aria-hidden="true"
              />
            )}
            <h2 id="install-progress-title" className="text-base font-semibold text-white">
              {stage === 'downloading'
                ? 'Descargando aplicación...'
                : stage === 'ready'
                  ? 'Instalador listo'
                  : stage === 'installed'
                    ? 'Aplicación instalada'
                    : isInIframe
                      ? 'Abrir para instalar'
                      : 'Instalación directa'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-lg border border-white/12 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {stage === 'downloading' && (
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
              <span>{statusText}</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--accent)]">
                {progress}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150 ease-out"
                style={{
                  width: `${progress}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <p className="mt-3 text-xs text-slate-400">
              {isNativeReady
                ? 'Confirma la instalación en el aviso de tu navegador.'
                : 'Preparando instalación directa para tu dispositivo.'}
            </p>
          </div>
        )}

        {stage === 'ready' && (
          <div className="mt-4">
            <p className="text-sm text-slate-300">
              La descarga está lista. Toca el botón para iniciar la instalación automática.
            </p>
            <button
              type="button"
              onClick={onConfirmInstall}
              className="mt-5 w-full min-h-[44px] rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Instalar ahora</span>
            </button>
          </div>
        )}

        {stage === 'installed' && (
          <div className="mt-4">
            <p className="text-sm text-slate-300">
              Monitor de Tasas ya está instalado en tu dispositivo. Puedes abrirlo directo desde tu
              pantalla de inicio.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full min-h-[42px] rounded-xl text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Listo
            </button>
          </div>
        )}

        {stage === 'unavailable' && (
          <div className="mt-4">
            {isInIframe ? (
              <>
                <p className="text-sm text-slate-300">
                  La vista previa integrada bloquea el instalador automático. Ábrelo en una pestaña
                  nueva para instalarlo con un toque.
                </p>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="mt-5 w-full min-h-[44px] rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Abrir para instalar</span>
                </a>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-300">
                  {isIOS
                    ? 'Safari en iPhone no permite instalar apps automáticamente desde un botón.'
                    : 'Este navegador no abrió el instalador automático porque aún no hay un archivo .apk directo cargado en la app.'}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 w-full min-h-[42px] rounded-xl text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  Entendido
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
