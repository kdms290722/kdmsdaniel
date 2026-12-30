export interface ChartPoint {
  ts: number;
  time: string;
  usdt: number;
  brechaUsdPct: number | null;
  dayKey: string;
}

export interface WaContact {
  id: string;
  name: string;
  phone: string;
}

export interface ShareCardPayload {
  title: string;
  dateLabel: string;
  timeLabel: string;
  usdRate: string;
  eurRate: string;
  usdtRate: string;
  brechaUsd: string;
  brechaEur: string;
  btcPrice: string;
  amountLabel?: string;
  usdConverted?: string;
  eurConverted?: string;
  usdtConverted?: string;
  accentHex: string;
  bgCanvasHex: string;
}
