import { getDynamicBcvCut } from '@/src/config/constants';
import type {
  BcvRateResponse,
  BtcRateResponse,
  LocalRateSnapshot,
  P2pRateResponse,
  P2pRowCount,
} from '@/src/types/rates';
import { loadLastBtc, saveLastBtc } from '@/src/utils/storage';

const FETCH_TIMEOUT_MS = 7500;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
      ...init,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLocalSnapshot(): Promise<LocalRateSnapshot | null> {
  try {
    return await fetchJson<LocalRateSnapshot>(`/data/ultima_tasa.json?_ts=${Date.now()}`);
  } catch {
    return null;
  }
}

export async function fetchP2pSellAverage(rows: P2pRowCount): Promise<P2pRateResponse | null> {
  // 1. Primary: server-side proxy (avoids CORS for Binance P2P)
  try {
    const data = await fetchJson<P2pRateResponse>(`/api/rates/p2p?rows=${rows}&_ts=${Date.now()}`);
    if (Number.isFinite(data?.usdtSell) && data.usdtSell > 0) {
      return data;
    }
  } catch {
    // Fallback below
  }

  // 2. Client-side fallback: DolarApi parallel rate
  try {
    const data = await fetchJson<{ promedio?: number }>(
      `https://ve.dolarapi.com/v1/dolares/paralelo?_ts=${Date.now()}`
    );
    const avg = Number(data?.promedio);
    if (Number.isFinite(avg) && avg > 0) {
      return {
        ok: true,
        usdtSell: avg,
        fuenteP2P: 'Respaldo DolarApi',
        sampleCount: 1,
        updatedAt: new Date().toISOString(),
      };
    }
  } catch {
    // Snapshot fallback below
  }

  // 3. Offline snapshot fallback
  const snapshot = await fetchLocalSnapshot();
  const snapPrice = Number(snapshot?.binance_venta);
  if (Number.isFinite(snapPrice) && snapPrice > 0) {
    return {
      ok: false,
      usdtSell: snapPrice,
      fuenteP2P: 'Snapshot local',
      sampleCount: 1,
      updatedAt: new Date().toISOString(),
    };
  }

  return null;
}

export async function fetchBtcPrice(): Promise<BtcRateResponse | null> {
  // 1. Primary: direct public spot endpoints (avoids consuming preview proxy rate limits)
  const sources: Array<{ name: string; fn: () => Promise<number> }> = [
    {
      name: 'Binance Spot',
      fn: async () =>
        Number(
          (
            await fetchJson<{ price?: string }>(
              `https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT&_ts=${Date.now()}`
            )
          )?.price
        ),
    },
    {
      name: 'Coinbase Spot',
      fn: async () =>
        Number(
          (
            await fetchJson<{ data?: { amount?: string } }>(
              `https://api.coinbase.com/v2/prices/BTC-USD/spot?_ts=${Date.now()}`
            )
          )?.data?.amount
        ),
    },
    {
      name: 'CoinGecko',
      fn: async () =>
        Number(
          (
            await fetchJson<{ bitcoin?: { usd?: number } }>(
              `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&_ts=${Date.now()}`
            )
          )?.bitcoin?.usd
        ),
    },
  ];

  for (const source of sources) {
    try {
      const price = await source.fn();
      if (Number.isFinite(price) && price > 0) {
        saveLastBtc(price);
        return {
          ok: true,
          btc: price,
          source: source.name,
          updatedAt: new Date().toISOString(),
        };
      }
    } catch {
      // try next source
    }
  }

  // 2. Fallback: server proxy
  try {
    const data = await fetchJson<BtcRateResponse>(`/api/rates/btc?_ts=${Date.now()}`);
    if (Number.isFinite(data?.btc) && data.btc > 0) {
      saveLastBtc(data.btc);
      return data;
    }
  } catch {
    // Fallback to cache
  }

  // 3. Cached fallback
  const cached = loadLastBtc();
  if (cached !== null) {
    return {
      ok: false,
      btc: cached,
      source: 'Caché local',
    };
  }

  return null;
}

export async function fetchLiveBcv(force = false): Promise<BcvRateResponse | null> {
  // 1. Primary: server-side official bcv.org.ve scraper (returns next-day fecha valor!)
  try {
    const forceQuery = force ? '&force=1' : '';
    const data = await fetchJson<BcvRateResponse>(`/api/rates/bcv?_ts=${Date.now()}${forceQuery}`);
    if (
      Number.isFinite(data?.usd) &&
      data.usd > 0 &&
      Number.isFinite(data?.eur) &&
      data.eur > 0
    ) {
      return data;
    }
  } catch {
    // Fallback below
  }

  // 2. Direct browser fallback to DolarApi Oficial
  try {
    const [usdRes, eurRes] = await Promise.all([
      fetchJson<{ promedio?: number; fechaActualizacion?: string }>(
        `https://ve.dolarapi.com/v1/dolares/oficial?_ts=${Date.now()}`
      ),
      fetchJson<{ promedio?: number }>(
        `https://ve.dolarapi.com/v1/euros/oficial?_ts=${Date.now()}`
      ),
    ]);
    const usd = Number(usdRes?.promedio);
    const eur = Number(eurRes?.promedio);
    if (Number.isFinite(usd) && usd > 0 && Number.isFinite(eur) && eur > 0) {
      const iso = usdRes?.fechaActualizacion;
      const dateMatch = typeof iso === 'string' ? iso.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
      const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const mon = dateMatch ? months[Number(dateMatch[2]) - 1] : undefined;
      return {
        ok: true,
        usd,
        eur,
        fechaValor: iso,
        fechaTexto: dateMatch && mon ? `${Number(dateMatch[3])} ${mon}` : undefined,
        fechaCorta: dateMatch ? `BCV ${dateMatch[3]}/${dateMatch[2]}` : undefined,
        source: 'DolarApi Oficial',
      };
    }
  } catch {
    // ignore
  }

  return null;
}

export function getBcvCut(mode: 'actual' | 'futuro', baseDate: Date = new Date()) {
  return getDynamicBcvCut(mode, baseDate);
}
