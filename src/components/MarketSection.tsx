import { Check, Copy, RefreshCw, X } from 'lucide-react';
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
  const [quickAmountInput, setQuickAmountInput] = useState('');

  const normalizedAmount = quickAmountInput.trim().replace(',', '.');
  const parsedAmount = normalizedAmount === '' ? 1 : Number(normalizedAmount);
  const hasValidAmount = normalizedAmount !== '' && Number.isFinite(parsedAmount) && parsedAmount >= 0;
  const multiplier = hasValidAmount ? parsedAmount : 1;
  const showBaseHint = hasValidAmount && parsedAmount !== 1;

  const usdtDisplayVal = rates.usdtSell !== null ? rates.usdtSell * multiplier : null;
  const usdDisplayVal = rates.usd !== null ? rates.usd * multiplier : null;
  const eurDisplayVal = rates.eur !== null ? rates.eur * multiplier : null;

  const handleCopy = (key: 'USDT' | 'USD' | 'EUR', label: string, value: number | null) => {
    if (value === null || !Number.isFinite(value)) {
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
    <section id="resumen" aria-label="Resumen de tasas principales">
      {/* Mobile unified block: inline amount box + Binance USDT + BCV USD + BCV EUR together */}
      <article className="lg:hidden -mt-3 rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-card)] overflow-hidden divide-y divide-white/10">
        {/* Inline quick multiplier input box */}
        <div className="px-4 py-3 bg-[var(--surface-input)]/80 flex items-center gap-3">
          <label
            htmlFor="mobile-quick-amount"
            className="text-xs font-semibold text-slate-300 whitespace-nowrap shrink-0"
          >
            Monto
          </label>
          <div className="relative flex-1 min-w-0">
            <input
              id="mobile-quick-amount"
              type="text"
              inputMode="decimal"
              value={quickAmountInput}
              onChange={(e) => {
                const raw = e.target.value;
                if (/^[0-9.,]*$/.test(raw)) {
                  setQuickAmountInput(raw);
                }
              }}
              placeholder="1 (escribe un número)"
              className="w-full h-10 rounded-lg border border-white/15 bg-[var(--bg-canvas)]/70 pl-3 pr-9 font-mono tabular-nums text-base font-semibold text-white placeholder:text-xs placeholder:font-sans placeholder:font-normal placeholder:text-slate-500 outline-none focus:border-[var(--accent)]"
            />
            {quickAmountInput && (
              <button
                type="button"
                onClick={() => setQuickAmountInput('')}
                aria-label="Limpiar monto"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <span className="font-mono tabular-nums text-xs font-semibold text-[var(--accent)] whitespace-nowrap shrink-0">
            × {multiplier.toLocaleString('es-VE', { maximumFractionDigits: 2 })}
          </span>
        </div>

        {/* Row 1: Binance P2P USDT/VES */}
        <div className="p-4 bg-[var(--accent-soft)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold text-[var(--accent)]">Binance P2P</span>
              <span aria-hidden="true">·</span>
              <span
                key={`btc-m-${btcTickCount}`}
                title={`Fuente BTC: ${btcSource}`}
                className={`font-mono tabular-nums inline-flex items-center gap-1 ${
                  btcDirection === 'up'
                    ? 'text-[var(--accent)]'
                    : btcDirection === 'down'
                      ? 'text-rose-400'
                      : 'text-slate-300'
                } ${flashEnabled && btcTickCount > 0 ? 'btc-tick-flash' : ''}`}
              >
                <span>BTC {fmtUsd(btcPrice)}</span>
                {btcDirection === 'up' && <span aria-label="Subió">▲</span>}
                {btcDirection === 'down' && <span aria-label="Bajó">▼</span>}
              </span>
            </p>
            {isLoading && !rates.usdtSell ? (
              <div className="mt-1.5 h-8 w-36 rounded-md bg-white/10 animate-pulse" aria-label="Cargando tasa USDT" />
            ) : (
              <>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span
                    key={`usdt-m-${flashUsdt}`}
                    className={`font-mono tabular-nums text-2xl font-bold tracking-tight text-white ${
                      flashEnabled && flashUsdt > 0 ? 'rate-flash' : ''
                    }`}
                  >
                    {fmtBs(usdtDisplayVal, decimals)}
                  </span>
                  <span className="font-mono text-sm font-semibold text-[var(--accent)]">Bs</span>
                  {usdtDirection === 'up' && (
                    <span className="font-mono text-xs font-semibold text-[var(--accent)]" aria-label="Subió">
                      ▲
                    </span>
                  )}
                  {usdtDirection === 'down' && (
                    <span className="font-mono text-xs font-semibold text-rose-400" aria-label="Bajó">
                      ▼
                    </span>
                  )}
                </div>
                {showBaseHint && (
                  <p className="mt-0.5 text-[10px] font-mono tabular-nums text-slate-400">
                    Tasa {fmtBs(rates.usdtSell, decimals)} Bs
                  </p>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleCopy('USDT', 'USDT Venta', usdtDisplayVal)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[var(--accent-border)] bg-[var(--surface-item)] text-slate-100 text-xs font-semibold hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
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

        {/* Row 2: BCV Dólar (USD) */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <span className="font-semibold text-slate-200">BCV Dólar (USD)</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{rates.usd ? rates.fechaCortaBCV : 'Sin dato'}</span>
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                key={`usd-m-${flashBcv}`}
                className={`font-mono tabular-nums text-xl font-semibold tracking-tight text-white ${
                  flashEnabled && flashBcv > 0 ? 'rate-flash' : ''
                }`}
              >
                {fmtBs(usdDisplayVal, decimals)}
              </span>
              <span className="font-mono text-xs font-medium text-slate-400">Bs</span>
            </div>
            {showBaseHint && (
              <p className="mt-0.5 text-[10px] font-mono tabular-nums text-slate-500">
                Tasa {fmtBs(rates.usd, decimals)} Bs
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleCopy('USD', 'BCV Dólar', usdDisplayVal)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 text-xs font-semibold hover:border-[var(--accent-border)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            aria-label="Copiar BCV Dólar"
          >
            {copiedKey === 'USD' ? (
              <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{copiedKey === 'USD' ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>

        {/* Row 3: BCV Euro (EUR) */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <span className="font-semibold text-slate-200">BCV Euro (EUR)</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">EUR/USD {eurUsdRatio}</span>
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                key={`eur-m-${flashBcv}`}
                className={`font-mono tabular-nums text-xl font-semibold tracking-tight text-white ${
                  flashEnabled && flashBcv > 0 ? 'rate-flash' : ''
                }`}
              >
                {fmtBs(eurDisplayVal, decimals)}
              </span>
              <span className="font-mono text-xs font-medium text-slate-400">Bs</span>
            </div>
            {showBaseHint && (
              <p className="mt-0.5 text-[10px] font-mono tabular-nums text-slate-500">
                Tasa {fmtBs(rates.eur, decimals)} Bs
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleCopy('EUR', 'BCV Euro', eurDisplayVal)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-white/15 bg-[var(--surface-item)] text-slate-200 text-xs font-semibold hover:border-[var(--accent-border)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            aria-label="Copiar BCV Euro"
          >
            {copiedKey === 'EUR' ? (
              <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{copiedKey === 'EUR' ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>

        {/* Footer controls for P2P average */}
        <div className="pl-5 pr-2.5 py-2.5 bg-[var(--surface-input)]/70 flex items-center justify-end gap-2.5 text-[11px] text-slate-400">
          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--surface-input)] border border-white/10 shrink-0"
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

          <span className="font-mono tabular-nums text-[10.5px] whitespace-nowrap truncate text-right">
            {hasRange
              ? `${fmtBs(rates.p2pMinPrice, 2)} – ${fmtBs(rates.p2pMaxPrice, 2)}`
              : rates.fuenteP2P || `Binance P2P (top ${p2pRows})`}
          </span>
        </div>
      </article>

      {/* Desktop layout (preserved unchanged) */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-4 items-stretch">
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
        <div className="lg:col-span-5 grid grid-cols-1 gap-4">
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
      </div>
    </section>
  );
}
