import express, { type Request, type Response } from 'express';
import fs from 'fs';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REQUEST_TIMEOUT_MS = 7000;

async function fetchJsonWithTimeout(url: string, init?: RequestInit): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'MonitorDeTasas/1.0',
        Accept: 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function readLocalSnapshot(): Record<string, unknown> | null {
  try {
    const snapshotPath = path.resolve(__dirname, 'public/data/ultima_tasa.json');
    if (fs.existsSync(snapshotPath)) {
      const content = fs.readFileSync(snapshotPath, 'utf-8');
      return JSON.parse(content) as Record<string, unknown>;
    }
  } catch {
    // ignore snapshot read errors
  }
  return null;
}

function parsePositiveNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseBcvFormattedNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const normalized = raw.replace(/\./g, '').replace(',', '.').trim();
  return parsePositiveNumber(normalized);
}

const SPANISH_MONTHS_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
] as const;

function formatDateBadgeFromIso(iso: string | undefined): { fechaTexto: string; fechaCorta: string } | null {
  if (!iso) return null;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const monthIdx = Number(match[2]) - 1;
  const dayNum = Number(match[3]);
  const mon = SPANISH_MONTHS_SHORT[monthIdx];
  if (!mon || !Number.isFinite(dayNum)) return null;
  return {
    fechaTexto: `${dayNum} ${mon}`,
    fechaCorta: `BCV ${match[3]}/${match[2]}`,
  };
}

interface CachedBcvResult {
  fetchedAt: number;
  payload: {
    ok: boolean;
    usd: number;
    eur: number;
    fechaValor: string;
    fechaTexto?: string;
    fechaCorta?: string;
    source: string;
  };
}

let bcvCache: CachedBcvResult | null = null;
const BCV_CACHE_TTL_MS = 60_000;

function fetchBcvHtml(): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      'https://www.bcv.org.ve/',
      {
        // bcv.org.ve frequently serves an incomplete intermediate certificate chain in Node.
        rejectUnauthorized: false,
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; MonitorDeTasas/1.0)',
          Accept: 'text/html,application/xhtml+xml',
        },
      },
      (res) => {
        if ((res.statusCode ?? 0) >= 400) {
          res.resume();
          reject(new Error(`BCV HTTP ${res.statusCode}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve(body));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('BCV timeout'));
    });
    req.on('error', reject);
  });
}

async function fetchOfficialBcvFromWeb() {
  const html = await fetchBcvHtml();
  const usdMatch = html.match(/id=["']dolar["'][\s\S]{0,900}?<strong[^>]*>\s*([\d.,]+)\s*<\/strong>/i);
  const eurMatch = html.match(/id=["']euro["'][\s\S]{0,900}?<strong[^>]*>\s*([\d.,]+)\s*<\/strong>/i);
  const dateContentMatch = html.match(/content=["'](\d{4}-\d{2}-\d{2}[^"']*)["'][^>]*class=["']date-display-single["']/i);
  const dateTextMatch = html.match(/class=["']date-display-single["'][^>]*>([^<]+)</i);

  const usd = parseBcvFormattedNumber(usdMatch?.[1]);
  const eur = parseBcvFormattedNumber(eurMatch?.[1]);
  if (usd === null || eur === null) {
    throw new Error('Could not parse BCV USD/EUR from HTML');
  }

  const fechaValor = dateContentMatch?.[1] ?? dateTextMatch?.[1]?.trim() ?? new Date().toISOString();
  const badges = formatDateBadgeFromIso(dateContentMatch?.[1]);

  return {
    ok: true,
    usd,
    eur,
    fechaValor,
    fechaTexto: badges?.fechaTexto,
    fechaCorta: badges?.fechaCorta,
    source: 'bcv.org.ve',
  };
}

function createApiRouter() {
  const router = express.Router();

  // Binance P2P SELL top N with DolarApi fallback
  const p2pCache = new Map<number, { fetchedAt: number; payload: Record<string, unknown> }>();
  const P2P_CACHE_TTL_MS = 5000;

  router.get('/rates/p2p', async (req: Request, res: Response) => {
    const rawRows = Number(req.query.rows);
    const allowedRows = [5, 10, 15];
    const rows = allowedRows.includes(rawRows) ? rawRows : 10;

    const cached = p2pCache.get(rows);
    if (cached && Date.now() - cached.fetchedAt < P2P_CACHE_TTL_MS) {
      res.json(cached.payload);
      return;
    }

    try {
      const fetchBinanceAds = async (publisherType?: 'merchant') => {
        const body: Record<string, unknown> = {
          asset: 'USDT',
          fiat: 'VES',
          tradeType: 'SELL',
          page: 1,
          rows: 20,
          payTypes: [],
          ...(publisherType ? { publisherType } : {}),
        };
        const data = (await fetchJsonWithTimeout(
          'https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }
        )) as { data?: Array<{ adv?: { price?: string | number }; privilegeType?: unknown }> };
        return Array.isArray(data?.data) ? data.data : [];
      };

      const filterOutliers = (rawPrices: number[]): number[] => {
        if (rawPrices.length < 3) return rawPrices;
        const sorted = [...rawPrices].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        const median =
          sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
        const filtered = rawPrices.filter((p) => Math.abs(p - median) / median <= 0.035);
        return filtered.length > 0 ? filtered : rawPrices;
      };

      let ads = await fetchBinanceAds('merchant');
      let rawPrices = ads
        .filter((item) => item?.privilegeType == null)
        .map((item) => parsePositiveNumber(item?.adv?.price))
        .filter((n): n is number => n !== null);

      if (rawPrices.length === 0) {
        ads = await fetchBinanceAds();
        rawPrices = ads
          .filter((item) => item?.privilegeType == null)
          .map((item) => parsePositiveNumber(item?.adv?.price))
          .filter((n): n is number => n !== null);
      }

      const prices = filterOutliers(rawPrices).slice(0, rows);

      if (prices.length > 0) {
        const average = prices.reduce((acc, n) => acc + n, 0) / prices.length;
        const payload = {
          ok: true,
          usdtSell: average,
          fuenteP2P: `Binance P2P (top ${prices.length})`,
          sampleCount: prices.length,
          minPrice: Math.min(...prices),
          maxPrice: Math.max(...prices),
          updatedAt: new Date().toISOString(),
        };
        p2pCache.set(rows, { fetchedAt: Date.now(), payload });
        res.json(payload);
        return;
      }
    } catch {
      // Fallback below
    }

    try {
      const fallback = (await fetchJsonWithTimeout(
        `https://ve.dolarapi.com/v1/dolares/paralelo?_ts=${Date.now()}`
      )) as { promedio?: number };
      const average = parsePositiveNumber(fallback?.promedio);
      if (average !== null) {
        res.json({
          ok: true,
          usdtSell: average,
          fuenteP2P: 'Respaldo DolarApi',
          sampleCount: 1,
          updatedAt: new Date().toISOString(),
        });
        return;
      }
    } catch {
      // Snapshot fallback below
    }

    const snapshot = readLocalSnapshot();
    const snapPrice = parsePositiveNumber(snapshot?.binance_venta);
    if (snapPrice !== null) {
      res.json({
        ok: false,
        usdtSell: snapPrice,
        fuenteP2P: 'Snapshot local (ultima_tasa.json)',
        sampleCount: 1,
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    res.status(502).json({
      ok: false,
      error: 'No se pudo obtener el promedio P2P en este momento.',
    });
  });

  // BTC / USD spot price from Binance, Coinbase, or CoinGecko
  router.get('/rates/btc', async (_req: Request, res: Response) => {
    const sources: Array<{ name: string; run: () => Promise<number | null> }> = [
      {
        name: 'Binance Spot',
        run: async () => {
          const data = (await fetchJsonWithTimeout(
            `https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT&_ts=${Date.now()}`
          )) as { price?: string };
          return parsePositiveNumber(data?.price);
        },
      },
      {
        name: 'Coinbase Spot',
        run: async () => {
          const data = (await fetchJsonWithTimeout(
            `https://api.coinbase.com/v2/prices/BTC-USD/spot?_ts=${Date.now()}`
          )) as { data?: { amount?: string } };
          return parsePositiveNumber(data?.data?.amount);
        },
      },
      {
        name: 'CoinGecko',
        run: async () => {
          const data = (await fetchJsonWithTimeout(
            `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&_ts=${Date.now()}`
          )) as { bitcoin?: { usd?: number } };
          return parsePositiveNumber(data?.bitcoin?.usd);
        },
      },
    ];

    for (const source of sources) {
      try {
        const btc = await source.run();
        if (btc !== null) {
          res.json({
            ok: true,
            btc,
            source: source.name,
            updatedAt: new Date().toISOString(),
          });
          return;
        }
      } catch {
        // try next source
      }
    }

    res.status(502).json({
      ok: false,
      error: 'No se pudo consultar el precio de BTC.',
    });
  });

  // Live official / next-day (fecha valor) BCV USD & EUR directly from bcv.org.ve with DolarApi fallback
  router.get('/rates/bcv', async (req: Request, res: Response) => {
    const force = req.query.force === '1';

    if (!force && bcvCache && Date.now() - bcvCache.fetchedAt < BCV_CACHE_TTL_MS) {
      res.json(bcvCache.payload);
      return;
    }

    try {
      const liveOfficial = await fetchOfficialBcvFromWeb();
      bcvCache = { fetchedAt: Date.now(), payload: liveOfficial };
      res.json(liveOfficial);
      return;
    } catch {
      // Fallback to DolarApi below
    }

    try {
      const [usdData, eurData] = (await Promise.all([
        fetchJsonWithTimeout(`https://ve.dolarapi.com/v1/dolares/oficial?_ts=${Date.now()}`),
        fetchJsonWithTimeout(`https://ve.dolarapi.com/v1/euros/oficial?_ts=${Date.now()}`).catch(
          () => null
        ),
      ])) as [
        { promedio?: number; fechaActualizacion?: string },
        { promedio?: number; fechaActualizacion?: string } | null
      ];

      const usd = parsePositiveNumber(usdData?.promedio);
      const eur = parsePositiveNumber(eurData?.promedio);
      if (usd !== null && eur !== null) {
        const fechaValor = usdData?.fechaActualizacion ?? new Date().toISOString();
        const badges = formatDateBadgeFromIso(fechaValor);
        const payload = {
          ok: true,
          usd,
          eur,
          fechaValor,
          fechaTexto: badges?.fechaTexto,
          fechaCorta: badges?.fechaCorta,
          source: 'DolarApi Oficial',
        };
        bcvCache = { fetchedAt: Date.now(), payload };
        res.json(payload);
        return;
      }
    } catch {
      // Fallback below
    }

    const snapshot = readLocalSnapshot();
    const usd = parsePositiveNumber(snapshot?.bcv);
    const eur = parsePositiveNumber(snapshot?.euro);
    if (usd !== null && eur !== null) {
      res.json({
        ok: false,
        usd,
        eur,
        fechaValor: typeof snapshot?.hora === 'string' ? snapshot.hora : 'Snapshot local',
        source: 'ultima_tasa.json',
      });
      return;
    }

    res.status(502).json({
      ok: false,
      error: 'No se pudo consultar BCV en vivo.',
    });
  });

  return router;
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Monitor de Tasas running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
