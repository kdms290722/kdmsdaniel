import { Check, Copy, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { P2P_ROW_OPTIONS } from '@/src/config/constants';
import type { PriceDirection } from '@/src/hooks/useLiveBtc';
import type { DecimalPlaces, P2pRowCount, RatesState } from '@/src/types/rates';
import { fmtBs, fmtUsd } from '@/src/utils/format';

interface MarketSectionProps {
  rates: RatesState;
  btcPrice: number | null;
  btcDirection: PriceDirection;
  btcTickCount: number;
  btcSource: string;
  decimals: DecimalPlaces;
  p2pRows: P2pRowCount;
  compact: boolean;
  isLoading: boolean;
  flashEnabled: boolean;
  flashUsdt: number;
  usdtDirection: PriceDirection;
  flashBcv: number;
  onCopy: (label: string, text: string) => void;
  onRefresh: () => void;
  onChangeP2pRows: (rows: P2pRowCount) => void;
  isSyncing: boolean;
}

export function MarketSection({
  rates,
  btcPrice,
  btcDirection,
  btcTickCount,
  btcSource,
  decimals,
  p2pRows,
  compact,
  isLoading,
  flashEnabled,
  flashUsdt,
  usdtDirection,
  flashBcv,
  onCopy,
  onRefresh,
  onChangeP2pRows,
  isSyncing,
}: MarketSectionProps) {
  const [copiedKey, setCopiedKey] = useState<'USDT' | 'USD' | 'EUR' | null>(null);

  const handleCopy = (key: 'USDT' | 'USD' | 'EUR', label: string, value: number | null) => {
    if (!value) {
      onCopy(label, '');
      return;
    }
    const formatted = `${fmtBs(value, decimals)} Bs`;
    onCopy(label, formatted);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
  };

  const pad = compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';
  const eurUsdRatio =
    rates.eur && rates.usd ? (rates.eur / rates.usd).toFixed(4) : '--';
  const hasRange =
    typeof rates.p2pMinPrice === 'number' &&
    typeof rates.p2pMaxPrice === 'number' &&
    rates.p2pMaxPrice > rates.p2pMinPrice;

  return (
    <section
      id="resumen"
      aria-label="Resumen de tasas principales"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
    >
      {/* Dominant focal anchor: Binance P2P USDT/VES */}
      <article
        className={`lg:col-span-7 rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-card)] ${pad} flex flex-col justify-between gap-6`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Binance P2P</span>
              <span aria-hidden="true">·</span>
              <span>Venta (SELL)</span>
              <span aria-hidden="true">·</span>
              <span
                key={`btc-${btcTickCount}`}
                title={`Fuente BTC: ${btcSource}`}
                className={`font-mono tabular-nums font-medium inline-flex items-center gap-1 ${
                  btcDirection === 'up'
                    ? 'text-[var(--accent)]'
                    : btcDirection === 'down'
                      ? 'text-rose-400'
                      : 'text-slate-200'
                } ${flashEnabled && btcTickCount > 0 ? 'btc-tick-flash' : ''}`}
              >
                <span>BTC {fmtUsd(btcPrice)}</span>
                {btcDirection === 'up' && <span aria-label="Subió">▲</span>}
                {btcDirection === 'down' && <span aria-label="Bajó">▼</span>}
              </span>
            </p>
            <h2 className="mt-2 text-lg font-semibold text-slate-100">
              USDT/VES
            </h2>
          </div>

          <button
            type="button"
            onClick={() => handleCopy('USDT', 'USDT Venta', rates.usdtSell)}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg border border-[var(--accent-border)] bg-[var(--surface-item)] text-slate-100 text-xs font-semibold hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            aria-label="Copiar valor USDT Venta"
          >
            {copiedKey === 'USDT' ? (
              <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            )}
            <span>{copiedKey === 'USDT' ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>

        <div>
          {isLoading && !rates.usdtSell ? (
            <div className="h-12 w-56 rounded-lg bg-white/5 animate-pulse" aria-label="Cargando tasa USDT" />
          ) : (
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span
                key={`usdt-${flashUsdt}`}
                className={`font-mono tabular-nums text-4xl sm:text-5xl font-semibold tracking-tight text-white ${
                  flashEnabled && flashUsdt > 0 ? 'rate-flash' : ''
                }`}
              >
                {fmtBs(rates.usdtSell, decimals)}
              </span>
              <span className="font-mono text-xl font-medium text-[var(--accent)]">Bs</span>
              {usdtDirection === 'up' && (
                <span className="font-mono text-sm font-semibold text-[var(--accent)]" aria-label="Subió">
                  ▲
                </span>
              )}
              {usdtDirection === 'down' && (
                <span className="font-mono text-sm font-semibold text-rose-400" aria-label="Bajó">
                  ▼
                </span>
              )}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
              <span className="text-slate-200">{rates.fuenteP2P || `Binance P2P (top ${p2pRows})`}</span>
              {hasRange && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Rango {fmtBs(rates.p2pMinPrice, 2)} – {fmtBs(rates.p2pMaxPrice, 2)} Bs
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--surface-input)] border border-white/10"
                role="group"
                aria-label="Cantidad de anuncios P2P a promediar"
              >
                {P2P_ROW_OPTIONS.map((count) => {
                  const active = p2pRows === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => onChangeP2pRows(count)}
                      aria-pressed={active}
                      className={`px-2 py-1 rounded-md font-mono tabular-nums text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-soft-strong)] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Top {count}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer font-medium"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Sincronizar</span>
              </button>
            </div>
          </div>
        </div>
      </article>

      {/* Right column: BCV Official Reference Rates */}
      <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
        <article
          className={`rounded-2xl border border-white/12 bg-[var(--bg-card)] ${pad} flex flex-col justify-between gap-4`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400">
                {rates.usd ? rates.fechaCortaBCV : 'Sin dato'} · Oficial
              </p>
              <h3 className="mt-1 text-base font-semibold text-slate-100">BCV Dólar (USD)</h3>
            </div>
            <span className="font-mono text-sm font-semibold text-[var(--accent)]">$</span>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span
                key={`usd-${flashBcv}`}
                className={`font-mono tabular-nums text-3xl font-semibold tracking-tight text-white ${
                  flashEnabled && flashBcv > 0 ? 'rate-flash' : ''
                }`}
              >
                {fmtBs(rates.usd, decimals)}
              </span>
              <span className="font-mono text-sm font-medium text-slate-400">Bs</span>
            </div>

            <button
              type="button"
              onClick={() => handleCopy('USD', 'BCV Dólar', rates.usd)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 text-xs font-semibold hover:border-[var(--accent-border)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {copiedKey === 'USD' ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              )}
              <span>{copiedKey === 'USD' ? 'Copiado' : 'Copiar USD'}</span>
            </button>
          </div>
        </article>

        <article
          className={`rounded-2xl border border-white/12 bg-[var(--bg-card)] ${pad} flex flex-col justify-between gap-4`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400">
                {rates.eur ? rates.fechaCortaBCV : 'Sin dato'} · EUR/USD{' '}
                <span className="font-mono tabular-nums text-slate-300">{eurUsdRatio}</span>
              </p>
              <h3 className="mt-1 text-base font-semibold text-slate-100">BCV Euro (EUR)</h3>
            </div>
            <span className="font-mono text-sm font-semibold text-[var(--accent)]">€</span>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span
                key={`eur-${flashBcv}`}
                className={`font-mono tabular-nums text-3xl font-semibold tracking-tight text-white ${
                  flashEnabled && flashBcv > 0 ? 'rate-flash' : ''
                }`}
              >
                {fmtBs(rates.eur, decimals)}
              </span>
              <span className="font-mono text-sm font-medium text-slate-400">Bs</span>
            </div>

            <button
              type="button"
              onClick={() => handleCopy('EUR', 'BCV Euro', rates.eur)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 text-xs font-semibold hover:border-[var(--accent-border)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {copiedKey === 'EUR' ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              )}
              <span>{copiedKey === 'EUR' ? 'Copiado' : 'Copiar EUR'}</span>
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
