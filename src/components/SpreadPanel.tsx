import type { DecimalPlaces, RatesState } from '@/src/types/rates';
import { fmtBs, fmtPct } from '@/src/utils/format';

interface SpreadPanelProps {
  rates: RatesState;
  decimals: DecimalPlaces;
  compact: boolean;
}

export function SpreadPanel({ rates, decimals, compact }: SpreadPanelProps) {
  const pad = compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  const calcSpread = (reference: number | null) => {
    if (!rates.usdtSell || !reference || reference <= 0) {
      return { diff: null, ratio: null, direction: 'Sin dato' };
    }
    const diff = rates.usdtSell - reference;
    const ratio = diff / reference;
    return {
      diff,
      ratio,
      direction: diff >= 0 ? 'Por encima' : 'Por debajo',
    };
  };

  const vsUsd = calcSpread(rates.usd);
  const vsEur = calcSpread(rates.eur);
  const eurUsdRatio = rates.eur && rates.usd ? (rates.eur / rates.usd).toFixed(4) : '--';

  return (
    <section
      id="brecha"
      aria-label="Brecha Binance vs BCV"
      className={`rounded-2xl border border-white/12 bg-[var(--bg-card)] ${pad}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-white/10">
        <h2 className="text-base font-semibold text-slate-100">Brecha Binance vs BCV</h2>
        <p className="text-xs font-mono tabular-nums text-slate-400">
          Paridad EUR/USD {eurUsdRatio}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10">
        <div className="pt-4 md:pt-5 md:pr-6 flex flex-col gap-1.5">
          <p className="text-sm text-slate-400">vs BCV Dólar</p>
          <div className="flex items-baseline gap-3 flex-wrap">
            <span
              className={`font-mono tabular-nums text-3xl font-semibold ${
                vsUsd.diff === null
                  ? 'text-slate-400'
                  : vsUsd.diff >= 0
                    ? 'text-[var(--accent)]'
                    : 'text-amber-400'
              }`}
            >
              {fmtPct(vsUsd.ratio)}
            </span>
            <span className="text-xs font-medium text-slate-400">{vsUsd.direction}</span>
          </div>
          <p className="font-mono tabular-nums text-sm text-slate-300">
            {vsUsd.diff === null
              ? '--'
              : `${vsUsd.diff >= 0 ? '+' : ''}${fmtBs(vsUsd.diff, decimals)} Bs`}
          </p>
        </div>

        <div className="pt-4 mt-4 md:mt-0 md:pt-5 md:pl-6 flex flex-col gap-1.5">
          <p className="text-sm text-slate-400">vs BCV Euro</p>
          <div className="flex items-baseline gap-3 flex-wrap">
            <span
              className={`font-mono tabular-nums text-3xl font-semibold ${
                vsEur.diff === null
                  ? 'text-slate-400'
                  : vsEur.diff >= 0
                    ? 'text-[var(--accent)]'
                    : 'text-amber-400'
              }`}
            >
              {fmtPct(vsEur.ratio)}
            </span>
            <span className="text-xs font-medium text-slate-400">{vsEur.direction}</span>
          </div>
          <p className="font-mono tabular-nums text-sm text-slate-300">
            {vsEur.diff === null
              ? '--'
              : `${vsEur.diff >= 0 ? '+' : ''}${fmtBs(vsEur.diff, decimals)} Bs`}
          </p>
        </div>
      </div>
    </section>
  );
}
