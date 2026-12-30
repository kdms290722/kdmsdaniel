import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ChartPoint } from '@/src/types/extras';
import type { DecimalPlaces } from '@/src/types/rates';
import { fmtBs } from '@/src/utils/format';

interface LiveChartPanelProps {
  points: ChartPoint[];
  decimals: DecimalPlaces;
  compact: boolean;
  onClear: () => void;
}

type ChartMode = 'usdt' | 'brecha';

export function LiveChartPanel({ points, decimals, compact, onClear }: LiveChartPanelProps) {
  const [mode, setMode] = useState<ChartMode>('usdt');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    return points
      .map((p) => ({
        time: p.time,
        value: mode === 'usdt' ? p.usdt : p.brechaUsdPct,
      }))
      .filter((item): item is { time: string; value: number } => typeof item.value === 'number' && Number.isFinite(item.value));
  }, [points, mode]);

  const stats = useMemo(() => {
    if (series.length === 0) return null;
    const values = series.map((s) => s.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const first = values[0];
    const last = values[values.length - 1];
    const delta = last - first;
    return { min, max, first, last, delta };
  }, [series]);

  const formatVal = (val: number) =>
    mode === 'usdt'
      ? `${fmtBs(val, decimals)} Bs`
      : `${val >= 0 ? '+' : ''}${val.toFixed(2)}%`;

  const pad = compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  // SVG coordinate system
  const svgW = 800;
  const svgH = 220;
  const mLeft = 12;
  const mRight = 12;
  const mTop = 20;
  const mBottom = 24;
  const plotW = svgW - mLeft - mRight;
  const plotH = svgH - mTop - mBottom;

  const chartData = useMemo(() => {
    if (series.length < 2 || !stats) return null;
    const span = stats.max - stats.min;
    const safeSpan = span === 0 ? Math.max(Math.abs(stats.max) * 0.002, 0.2) : span;
    const padMin = stats.min - safeSpan * 0.15;
    const padMax = stats.max + safeSpan * 0.15;
    const totalRange = padMax - padMin || 1;

    const coords = series.map((pt, i) => {
      const x = mLeft + (i / (series.length - 1)) * plotW;
      const y = mTop + plotH - ((pt.value - padMin) / totalRange) * plotH;
      return { x, y, ...pt };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
      .join(' ');
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(mTop + plotH).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(mTop + plotH).toFixed(2)} Z`;

    return { coords, linePath, areaPath };
  }, [series, stats, plotH, plotW]);

  const activePoint =
    chartData && hoverIdx !== null && chartData.coords[hoverIdx]
      ? chartData.coords[hoverIdx]
      : null;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!chartData) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgW;
    let closest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < chartData.coords.length; i++) {
      const d = Math.abs(chartData.coords[i].x - relX);
      if (d < bestDist) {
        bestDist = d;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  return (
    <section
      id="grafica"
      aria-label="Gráfica en vivo"
      className={`rounded-2xl border border-white/12 bg-[var(--bg-card)] ${pad}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Gráfica en vivo</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Evolución de la sesión del día · {series.length} lecturas
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--surface-input)] border border-white/10"
            role="tablist"
            aria-label="Serie de la gráfica"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'usdt'}
              onClick={() => {
                setMode('usdt');
                setHoverIdx(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'usdt'
                  ? 'bg-[var(--accent-soft-strong)] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              USDT/VES
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'brecha'}
              onClick={() => {
                setMode('brecha');
                setHoverIdx(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'brecha'
                  ? 'bg-[var(--accent-soft-strong)] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Brecha BCV %
            </button>
          </div>

          {points.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setHoverIdx(null);
                onClear();
              }}
              aria-label="Limpiar gráfica"
              className="h-9 w-9 rounded-lg border border-white/12 bg-[var(--surface-input)] text-slate-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Summary metrics row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-white/10 text-xs">
          <div>
            <p className="text-slate-400">Mostrando</p>
            <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-white">
              {formatVal(activePoint ? activePoint.value : stats.last)}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Mínimo</p>
            <p className="mt-1 font-mono tabular-nums text-sm font-medium text-slate-200">
              {formatVal(stats.min)}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Máximo</p>
            <p className="mt-1 font-mono tabular-nums text-sm font-medium text-slate-200">
              {formatVal(stats.max)}
            </p>
          </div>
          <div>
            <p className="text-slate-400">
              {activePoint ? `Hora ${activePoint.time}` : 'Variación'}
            </p>
            <p
              className={`mt-1 font-mono tabular-nums text-sm font-semibold ${
                activePoint
                  ? 'text-slate-200'
                  : stats.delta > 0
                    ? 'text-[var(--accent)]'
                    : stats.delta < 0
                      ? 'text-rose-400'
                      : 'text-slate-300'
              }`}
            >
              {activePoint
                ? formatVal(activePoint.value)
                : mode === 'usdt'
                  ? `${stats.delta >= 0 ? '+' : ''}${fmtBs(stats.delta, decimals)} Bs`
                  : `${stats.delta >= 0 ? '+' : ''}${stats.delta.toFixed(2)}%`}
            </p>
          </div>
        </div>
      )}

      {/* Chart canvas */}
      <div className="pt-4">
        {!chartData ? (
          <div className="h-[180px] flex flex-col items-center justify-center text-center text-sm text-slate-400 gap-1">
            <p>Recopilando lecturas en vivo…</p>
            <p className="text-xs text-slate-500">
              La curva se dibuja automáticamente en cuanto haya al menos 2 actualizaciones.
            </p>
          </div>
        ) : (
          <div className="relative w-full">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-[200px] sm:h-[220px] select-none touch-none overflow-visible"
              role="img"
              aria-label={`Gráfica de ${mode === 'usdt' ? 'USDT/VES' : 'Brecha BCV'}`}
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id={`liveChartFill-${mode}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Subtle horizontal gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = mTop + plotH * t;
                return (
                  <line
                    key={t}
                    x1={mLeft}
                    x2={svgW - mRight}
                    y1={y}
                    y2={y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="1"
                  />
                );
              })}

              <path d={chartData.areaPath} fill={`url(#liveChartFill-${mode})`} />
              <path
                d={chartData.linePath}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* End dot */}
              {(() => {
                const last = chartData.coords[chartData.coords.length - 1];
                return (
                  <circle
                    cx={last.x}
                    cy={last.y}
                    r="4"
                    fill="var(--accent)"
                    stroke="var(--bg-canvas)"
                    strokeWidth="2"
                  />
                );
              })()}

              {/* Hover crosshair */}
              {activePoint && (
                <>
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={mTop}
                    y2={mTop + plotH}
                    stroke="rgba(255,255,255,0.28)"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="5.5"
                    fill="#ffffff"
                    stroke="var(--accent)"
                    strokeWidth="2.5"
                  />
                </>
              )}

              {/* X-axis start/end labels */}
              <text
                x={mLeft}
                y={svgH - 4}
                fill="#94a3b8"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {series[0].time}
              </text>
              <text
                x={svgW - mRight}
                y={svgH - 4}
                fill="#94a3b8"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                textAnchor="end"
              >
                {series[series.length - 1].time}
              </text>
            </svg>
          </div>
        )}
      </div>
    </section>
  );
}
