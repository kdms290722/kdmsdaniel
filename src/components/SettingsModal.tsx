import { Check, Copy, Download, RotateCcw, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ACCENT_SWATCHES,
  DEFAULT_CONFIG,
  P2P_ROW_OPTIONS,
  REFRESH_INTERVAL_OPTIONS,
  THEME_BASES,
  getDynamicBcvCut,
} from '@/src/config/constants';
import type {
  BcvOverride,
  MonitorConfig,
  P2pRowCount,
  RatesState,
  SettingsTab,
  ThemeMode,
} from '@/src/types/rates';
import { deriveCardTintFromAccent } from '@/src/utils/format';
import { loadLastBtc } from '@/src/utils/storage';

interface SettingsModalProps {
  open: boolean;
  config: MonitorConfig;
  override: BcvOverride | null;
  rates: RatesState;
  historyCount: number;
  corteMode: 'actual' | 'futuro';
  onClose: () => void;
  onUpdateConfig: (partial: Partial<MonitorConfig>) => void;
  onApplyOverride: (usd: number, eur: number) => boolean;
  onClearOverride: () => void;
  onImportJson: (raw: string) => void;
  onClearCache: () => void;
  onResetAll: () => void;
  onCopy: (label: string, text: string) => void;
  onNotify: (msg: string) => void;
}

export function SettingsModal({
  open,
  config,
  override,
  rates,
  historyCount,
  corteMode,
  onClose,
  onUpdateConfig,
  onApplyOverride,
  onClearOverride,
  onImportJson,
  onClearCache,
  onResetAll,
  onCopy,
  onNotify,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('ui');
  const [overrideUsd, setOverrideUsd] = useState('');
  const [overrideEur, setOverrideEur] = useState('');
  const [importText, setImportText] = useState('');
  const [showImportArea, setShowImportArea] = useState(false);

  useEffect(() => {
    if (open) {
      setOverrideUsd(override ? String(override.usd) : '');
      setOverrideEur(override ? String(override.eur) : '');
      setShowImportArea(false);
      setImportText('');
    }
  }, [open, override]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const exportPayload = JSON.stringify({ config, overrideBCV: override }, null, 2);

  const handleDownloadJson = () => {
    const blob = new Blob([exportPayload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'monitor-tasas-config.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Archivo JSON descargado');
  };

  const handleApplyOverride = () => {
    const usd = Number(overrideUsd);
    const eur = Number(overrideEur);
    onApplyOverride(usd, eur);
  };

  const btcCache = loadLastBtc();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--accent-border)] bg-[var(--surface-modal)] shadow-2xl overflow-hidden my-auto max-h-[90dvh] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 shrink-0">
          <h2 id="settings-modal-title" className="text-lg font-semibold text-slate-100">
            Configuración
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración"
            className="w-10 h-10 rounded-lg border border-white/12 bg-[var(--surface-input)] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-5 pt-4 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-input)] border border-white/10" role="tablist">
            {(
              [
                ['ui', 'Interfaz'],
                ['market', 'Mercado'],
                ['data', 'Datos'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`h-9 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === key
                    ? 'bg-[var(--accent-soft)] text-white border border-[var(--accent-border)]'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-5 text-sm">
          {tab === 'ui' && (
            <>
              <div className="flex flex-col gap-3">
                <p className="text-xs font-semibold text-slate-400">Apariencia</p>

                <label className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                  <span className="text-slate-200">Tema de fondo</span>
                  <select
                    value={config.theme}
                    onChange={(e) => {
                      const nextTheme = e.target.value as ThemeMode;
                      const updates: Partial<MonitorConfig> = {
                        theme: nextTheme,
                        cardTint: THEME_BASES[nextTheme].cardTint,
                      };
                      if (nextTheme === 'monochrome') {
                        updates.accent = '#f4f4f5';
                      } else if (config.theme === 'monochrome' && config.accent.toLowerCase() === '#f4f4f5') {
                        updates.accent = '#10b981';
                      }
                      onUpdateConfig(updates);
                    }}
                    className="h-9 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 text-xs font-medium text-white outline-none focus:border-[var(--accent)]"
                  >
                    {(Object.keys(THEME_BASES) as ThemeMode[]).map((k) => (
                      <option key={k} value={k}>
                        {THEME_BASES[k].label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center justify-between gap-4 py-2 border-b border-white/10 flex-wrap">
                  <span className="text-slate-200">Color de acento</span>
                  <div className="flex items-center gap-2">
                    {ACCENT_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        aria-label={`Color ${s.label}`}
                        onClick={() => onUpdateConfig({ accent: s.hex })}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                          config.accent.toLowerCase() === s.hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={config.accent}
                      onChange={(e) => onUpdateConfig({ accent: e.target.value })}
                      aria-label="Selector de color personalizado"
                      className="w-7 h-7 rounded-md border border-white/15 bg-transparent cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                  <span className="text-slate-200">Tinte de tarjetas</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateConfig({ cardTint: deriveCardTintFromAccent(config.accent) })
                      }
                      className="h-8 px-2.5 rounded-lg border border-white/12 bg-[var(--surface-input)] text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      Igualar
                    </button>
                    <input
                      type="color"
                      value={config.cardTint}
                      onChange={(e) => onUpdateConfig({ cardTint: e.target.value })}
                      aria-label="Selector de tinte de tarjetas"
                      className="w-7 h-7 rounded-md border border-white/15 bg-transparent cursor-pointer"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                  <span className="text-slate-200">Densidad de tarjetas</span>
                  <select
                    value={config.density}
                    onChange={(e) =>
                      onUpdateConfig({ density: e.target.value as 'normal' | 'compact' })
                    }
                    className="h-9 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 text-xs font-medium text-white outline-none focus:border-[var(--accent)]"
                  >
                    <option value="normal">Normal</option>
                    <option value="compact">Compacta</option>
                  </select>
                </label>

                <label className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                  <span className="text-slate-200">Decimales en Bolívares</span>
                  <select
                    value={String(config.decimals)}
                    onChange={(e) =>
                      onUpdateConfig({ decimals: Number(e.target.value) === 4 ? 4 : 2 })
                    }
                    className="h-9 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 text-xs font-medium text-white outline-none focus:border-[var(--accent)]"
                  >
                    <option value="2">2 decimales</option>
                    <option value="4">4 decimales</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-xs font-semibold text-slate-400 mb-1">Módulos y feedback</p>
                {(
                  [
                    ['stars', 'Fondo de estrellas animado'],
                    ['brecha', 'Panel de Brecha Binance vs BCV'],
                    ['history', 'Historial de cambios'],
                    ['flash', 'Destello suave al actualizar'],
                    ['vibrate', 'Vibración suave al copiar'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-4 py-2.5 border-b border-white/5 cursor-pointer"
                  >
                    <span className="text-slate-200">{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config[key])}
                      onChange={(e) => onUpdateConfig({ [key]: e.target.checked })}
                      className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </>
          )}

          {tab === 'market' && (
            <>
              <div className="flex flex-col gap-3">
                <p className="text-xs font-semibold text-slate-400">Sincronización</p>

                <label className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                  <span className="text-slate-200">Intervalo automático</span>
                  <select
                    value={String(config.intervalMs)}
                    onChange={(e) => onUpdateConfig({ intervalMs: Number(e.target.value) })}
                    className="h-9 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 text-xs font-medium text-white outline-none focus:border-[var(--accent)]"
                  >
                    {REFRESH_INTERVAL_OPTIONS.map((ms) => (
                      <option key={ms} value={String(ms)}>
                        {ms / 1000} segundos
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                  <span className="text-slate-200">Anuncios P2P (SELL)</span>
                  <select
                    value={String(config.p2pRows)}
                    onChange={(e) => {
                      const nextRows = Number(e.target.value) as P2pRowCount;
                      onUpdateConfig({ p2pRows: nextRows });
                      onNotify(`Promedio P2P: Top ${nextRows} anuncios`);
                    }}
                    className="h-9 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 text-xs font-medium text-white outline-none focus:border-[var(--accent)]"
                  >
                    {P2P_ROW_OPTIONS.map((count) => (
                      <option key={count} value={String(count)}>
                        Top {count}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                  <span className="text-slate-200">Corte BCV inicial</span>
                  <select
                    value={config.defaultCorte}
                    onChange={(e) =>
                      onUpdateConfig({
                        defaultCorte: e.target.value === 'actual' ? 'actual' : 'futuro',
                      })
                    }
                    className="h-9 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 text-xs font-medium text-white outline-none focus:border-[var(--accent)]"
                  >
                    <option value="futuro">Hoy ({getDynamicBcvCut('futuro').etiqueta})</option>
                    <option value="actual">Ayer ({getDynamicBcvCut('actual').etiqueta})</option>
                  </select>
                </label>

                <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                  <span className="text-slate-200">Pausar al ocultar pestaña</span>
                  <input
                    type="checkbox"
                    checked={config.pauseHidden}
                    onChange={(e) => onUpdateConfig({ pauseHidden: e.target.checked })}
                    className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-white/10 flex flex-col gap-3">
                <p className="text-xs font-semibold text-slate-400">Override manual BCV</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs text-slate-400">BCV Dólar (USD)</span>
                    <input
                      type="number"
                      step="0.0001"
                      value={overrideUsd}
                      onChange={(e) => setOverrideUsd(e.target.value)}
                      placeholder="950.0484"
                      className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 font-mono tabular-nums text-sm text-white outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs text-slate-400">BCV Euro (EUR)</span>
                    <input
                      type="number"
                      step="0.0001"
                      value={overrideEur}
                      onChange={(e) => setOverrideEur(e.target.value)}
                      placeholder="1013.5591"
                      className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] px-3 font-mono tabular-nums text-sm text-white outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleApplyOverride}
                    className="h-10 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Aplicar override</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearOverride}
                    className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] text-xs font-semibold text-slate-200 hover:border-white/30 cursor-pointer"
                  >
                    Restaurar corte
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'data' && (
            <>
              <div className="flex flex-col gap-3">
                <p className="text-xs font-semibold text-slate-400">Respaldo de configuración</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onCopy('configuración JSON', exportPayload)}
                    className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] text-xs font-semibold text-slate-200 hover:border-[var(--accent-border)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] text-xs font-semibold text-slate-200 hover:border-[var(--accent-border)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImportArea((v) => !v)}
                    className="h-10 rounded-lg border border-white/15 bg-[var(--surface-input)] text-xs font-semibold text-slate-200 hover:border-[var(--accent-border)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importar</span>
                  </button>
                </div>

                {showImportArea && (
                  <div className="flex flex-col gap-2 pt-1">
                    <textarea
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      rows={4}
                      placeholder='Pega aquí el JSON exportado (ej. {"config": {...}})'
                      className="w-full rounded-lg border border-white/15 bg-[var(--surface-input)] p-3 font-mono text-xs text-slate-100 outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onImportJson(importText);
                        setShowImportArea(false);
                        setImportText('');
                      }}
                      className="h-9 self-end px-4 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      Cargar JSON
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 py-3 border-t border-white/10">
                  <span className="text-slate-200">Limpiar historial y caché BTC</span>
                  <button
                    type="button"
                    onClick={onClearCache}
                    className="h-9 px-3 rounded-lg border border-white/15 bg-[var(--surface-input)] text-xs font-semibold text-slate-200 hover:border-white/30 whitespace-nowrap cursor-pointer"
                  >
                    Limpiar
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
                <p className="text-xs font-semibold text-slate-400">Resumen actual</p>
                <div className="rounded-xl border border-white/10 bg-[var(--surface-input)] p-3.5 text-xs font-mono tabular-nums text-slate-300 space-y-1.5">
                  <div>
                    Estado: <span className="text-white">{rates.statusText}</span> · {rates.timestamp}
                  </div>
                  <div>
                    Fuente P2P: <span className="text-white">{rates.fuenteP2P}</span> (top {config.p2pRows})
                  </div>
                  <div>
                    Intervalo: <span className="text-white">{config.intervalMs / 1000}s</span> · Corte:{' '}
                    <span className="text-white">{corteMode}</span>
                  </div>
                  <div>
                    Override:{' '}
                    <span className="text-white">
                      {override ? `${override.usd} / ${override.eur}` : 'Inactivo'}
                    </span>{' '}
                    · BTC caché: <span className="text-white">{btcCache ?? '--'}</span> · Historial:{' '}
                    <span className="text-white">{historyCount}/8</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => {
              onResetAll();
              onUpdateConfig(DEFAULT_CONFIG);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar valores</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-lg text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
