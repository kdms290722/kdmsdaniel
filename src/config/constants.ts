import type { BcvCut, MonitorConfig, ThemeMode } from '@/src/types/rates';
import { getDayByOffset } from '@/src/utils/format';

export const STORAGE_KEYS = {
  config: 'monitorTasasConfig',
  override: 'overrideBCV',
  history: 'historialTasasV2',
  legacyHistory: 'historialTasas',
  corteMode: 'modoTasaBCV',
  lastBtc: 'ultimoBtcUsd',
  waPhone: 'kdms_calc_wa_phone',
  metrics: 'kdms_usage_metrics',
} as const;

export const DEFAULT_CONFIG: MonitorConfig = {
  theme: 'emerald',
  accent: '#10b981',
  cardTint: '#061612',
  density: 'normal',
  decimals: 2,
  stars: true,
  brecha: true,
  history: true,
  flash: true,
  vibrate: false,
  intervalMs: 30000,
  p2pRows: 10,
  defaultCorte: 'futuro',
  pauseHidden: true,
};

export const BCV_CUT_RATES: Record<'actual' | 'futuro', { usd: number; eur: number; dayOffset: number }> = {
  // Ayer (previous day fallback until replaced automatically by cached previous live BCV rate)
  actual: {
    usd: 950.0484,
    eur: 1013.55913554,
    dayOffset: -1,
  },
  // Hoy (current live published rate fallback)
  futuro: {
    usd: 950.6469,
    eur: 1014.42580052,
    dayOffset: 0,
  },
};

export function getDynamicBcvCut(mode: 'actual' | 'futuro', baseDate: Date = new Date()): BcvCut {
  const entry = BCV_CUT_RATES[mode] ?? BCV_CUT_RATES.futuro;
  const { dayLabel, shortDate } = getDayByOffset(entry.dayOffset, baseDate);
  return {
    id: mode,
    etiqueta: dayLabel,
    fechaCorta: `BCV ${shortDate}`,
    usd: entry.usd,
    eur: entry.eur,
  };
}

export const ACCENT_SWATCHES = [
  { label: 'Esmeralda', hex: '#10b981' },
  { label: 'Celeste', hex: '#38bdf8' },
  { label: 'Ámbar', hex: '#f59e0b' },
  { label: 'Violeta', hex: '#a855f7' },
  { label: 'Coral', hex: '#f43f5e' },
  { label: 'Blanco', hex: '#f4f4f5' },
] as const;

export const CALC_PRESETS = [1, 5, 10, 50, 100, 500] as const;

export const THEME_BASES: Record<ThemeMode, { canvas: string; cardTint: string; modal: string; label: string }> = {
  emerald: {
    label: 'Esmeralda',
    canvas: '#030b09',
    cardTint: '#061612',
    modal: '#081a16',
  },
  midnight: {
    label: 'Midnight',
    canvas: '#03060c',
    cardTint: '#071122',
    modal: '#091324',
  },
  graphite: {
    label: 'Grafito',
    canvas: '#090b0d',
    cardTint: '#111519',
    modal: '#151a1e',
  },
  monochrome: {
    label: 'Blanco y negro',
    canvas: '#000000',
    cardTint: '#030303',
    modal: '#050505',
  },
};

export const MAX_HISTORY_ITEMS = 8;
export const REFRESH_INTERVAL_OPTIONS = [10000, 15000, 30000, 60000] as const;
export const P2P_ROW_OPTIONS = [5, 10, 15] as const;
