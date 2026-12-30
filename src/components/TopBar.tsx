import { Download, RefreshCw, Settings, Share2 } from 'lucide-react';

interface TopBarProps {
  onOpenCalculator: () => void;
  onRefresh: () => void;
  onShare: () => void;
  onOpenSettings: () => void;
  isSyncing: boolean;
  showInstallAction: boolean;
  installLabel: string;
  onInstallClick: () => void;
}

export function TopBar({
  onOpenCalculator,
  onRefresh,
  onShare,
  onOpenSettings,
  isSyncing,
  showInstallAction,
  installLabel,
  onInstallClick,
}: TopBarProps) {
  return (
    <header className="w-full border-b border-white/10 bg-[var(--bg-canvas)]/80 backdrop-blur-md sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto max-w-6xl px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single-line Brand wordmark + mobile refresh button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          <a
            href="#resumen"
            className="text-[15px] sm:text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-md"
          >
            Monitor KDMS
          </a>
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Sincronizar tasas ahora"
            title="Sincronizar tasas ahora"
            className="sm:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 hover:border-[var(--accent-border)] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[var(--accent)]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Secciones principales"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
        >
          <a
            href="#resumen"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[var(--accent)]"
          >
            Resumen
          </a>
          <a
            href="#grafica"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[var(--accent)]"
          >
            Gráfica
          </a>
          <a
            href="#brecha"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[var(--accent)]"
          >
            Brecha
          </a>
          <button
            type="button"
            onClick={onOpenCalculator}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[var(--accent)] cursor-pointer"
          >
            Calculadora
          </button>
        </nav>

        {/* Zone 3: Mobile compact actions (Share, Settings, APK) / Desktop primary action */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onShare}
            aria-label="Enviar imagen a mi WhatsApp"
            title="Enviar imagen a mi WhatsApp"
            className="sm:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 hover:border-[var(--accent-border)] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <Share2 className="w-[18px] h-[18px] text-[var(--accent)]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir configuración"
            title="Configuración"
            className="sm:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 hover:border-[var(--accent-border)] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          {showInstallAction ? (
            <button
              type="button"
              onClick={onInstallClick}
              aria-label={installLabel}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 h-8 sm:min-h-[40px] px-2.5 sm:px-4 rounded-lg text-[11px] sm:text-sm font-semibold transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] focus-visible:ring-[var(--accent)]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">APK</span>
              <span className="hidden sm:inline">{installLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] focus-visible:ring-[var(--accent)]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Actualizar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

