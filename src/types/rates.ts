export type ThemeMode = 'emerald' | 'midnight' | 'graphite' | 'monochrome';
export type CardDensity = 'normal' | 'compact';
export type DecimalPlaces = 2 | 4;
export type P2pRowCount = 5 | 10 | 15;
export type BcvCutMode = 'actual' | 'futuro' | 'live';
export type SettingsTab = 'ui' | 'market' | 'data';

export interface BcvCut {
  id: Exclude<BcvCutMode, 'live'>;
  etiqueta: string;
  fechaCorta: string;
  usd: number;
  eur: number;
}

export interface BcvOverride {
  usd: number;
  eur: number;
}

export interface MonitorConfig {
  theme: ThemeMode;
  accent: string;
  cardTint: string;
  density: CardDensity;
  decimals: DecimalPlaces;
  stars: boolean;
  brecha: boolean;
  history: boolean;
  flash: boolean;
  vibrate: boolean;
  intervalMs: number;
  p2pRows: P2pRowCount;
  defaultCorte: Exclude<BcvCutMode, 'live'>;
  pauseHidden: boolean;
}

export interface RatesState {
  usdtSell: number | null;
  usd: number | null;
  eur: number | null;
  btc: number | null;
  fuenteP2P: string;
  ok: boolean;
  modoBCV: BcvCutMode;
  etiquetaBCV: string;
  fechaCortaBCV: string;
  statusText: string;
  timestamp: string;
  p2pSampleCount: number | null;
  p2pMinPrice: number | null;
  p2pMaxPrice: number | null;
  btcSource: string;
  lastUpdatedIso: string | null;
}

export interface HistoryEntry {
  id: string;
  time: string;
  corte: string;
  usdtSell: number | null;
  usd: number | null;
  eur: number | null;
}

export interface UsageMetrics {
  visits: number;
  calcOpens: number;
}

export interface LocalRateSnapshot {
  bcv?: number;
  euro?: number;
  binance_venta?: number;
  compra?: number;
  dfr_1?: string;
  dfr_2?: string;
  hora?: string;
}

export interface P2pRateResponse {
  ok: boolean;
  usdtSell: number;
  fuenteP2P: string;
  sampleCount?: number;
  minPrice?: number;
  maxPrice?: number;
  updatedAt?: string;
}

export interface BtcRateResponse {
  ok: boolean;
  btc: number;
  source?: string;
  updatedAt?: string;
}

export interface BcvRateResponse {
  ok: boolean;
  usd: number;
  eur: number;
  fechaValor?: string;
  fechaTexto?: string;
  fechaCorta?: string;
  source?: string;
}
