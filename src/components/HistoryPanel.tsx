import { Trash2 } from 'lucide-react';
import type { DecimalPlaces, HistoryEntry } from '@/src/types/rates';
import { fmtBs } from '@/src/utils/format';

interface HistoryPanelProps {
  entries: HistoryEntry[];
  decimals: DecimalPlaces;
  compact: boolean;
  onClear: () => void;
}

export function HistoryPanel({ entries, decimals, compact, onClear }: HistoryPanelProps) {
  const pad = compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  return (
    <section
      id="historial"
      aria-label="Historial de cambios"
      className={`rounded-2xl border border-white/12 bg-[var(--bg-card)] ${pad}`}
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Historial de cambios</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Últimas {entries.length} de 8 variaciones guardadas localmente
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-300 hover:text-white border border-white/12 hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Limpiar</span>
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-400">
          Sin cambios registrados aún. Cada variación nueva de tasas aparecerá aquí automáticamente.
        </div>
      ) : (
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-medium text-slate-400">
                <th className="py-3 pr-4 font-medium">Hora</th>
                <th className="py-3 pr-4 font-medium">Corte</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">USDT SELL</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">BCV USD</th>
                <th className="py-3 pl-3 text-right font-medium whitespace-nowrap">BCV EUR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                    {entry.time}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-200 whitespace-nowrap text-xs sm:text-sm">
                    {entry.corte}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                    {fmtBs(entry.usdtSell, decimals)} Bs
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    {fmtBs(entry.usd, decimals)} Bs
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    {fmtBs(entry.eur, decimals)} Bs
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
