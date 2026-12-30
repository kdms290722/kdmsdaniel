import { Download, RefreshCw } from 'lucide-react';

interface TopBarProps {
  onOpenCalculator: () => void;
  onOpenSettings: () => void;
  onRefresh: () => void;
  isSyncing: boolean;
  showInstallAction: boolean;
  installLabel: string;
  onInstallClick: () => void;
}

export function TopBar({
  onOpenCalculator,
  onOpenSettings,
  onRefresh,
  isSyncing,
  showInstallAction,
  installLabel,
  onInstallClick,
}: TopBarProps) {
  return (
    <header className="w-full border-b border-white/10 bg-[var(--bg-canvas)]/80 backdrop-blur-md sticky top-0 z-30">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <a
          href="#resumen"
          className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-md"
        >
          Monitor de Tasas
        </a>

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

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {showInstallAction ? (
            <button
              type="button"
              onClick={onInstallClick}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] focus-visible:ring-[var(--accent)]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{installLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] focus-visible:ring-[var(--accent)]"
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
