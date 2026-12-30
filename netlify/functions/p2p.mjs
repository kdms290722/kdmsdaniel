const REQUEST_TIMEOUT_MS = 7000;

function parsePositiveNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function fetchJsonWithTimeout(url, init) {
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
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

export async function handler(event) {
  const rawRows = Number(event?.queryStringParameters?.rows);
  const rows = [5, 10, 15].includes(rawRows) ? rawRows : 10;

  try {
    const fetchBinanceAds = async (publisherType) => {
      const body = {
        asset: 'USDT',
        fiat: 'VES',
        tradeType: 'SELL',
        page: 1,
        rows: 20,
        payTypes: [],
        ...(publisherType ? { publisherType } : {}),
      };
      const data = await fetchJsonWithTimeout(
        'https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      return Array.isArray(data?.data) ? data.data : [];
    };

    const filterOutliers = (rawPrices) => {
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
      .filter((n) => n !== null);

    if (rawPrices.length === 0) {
      ads = await fetchBinanceAds();
      rawPrices = ads
        .filter((item) => item?.privilegeType == null)
        .map((item) => parsePositiveNumber(item?.adv?.price))
        .filter((n) => n !== null);
    }

    const prices = filterOutliers(rawPrices).slice(0, rows);

    if (prices.length > 0) {
      const average = prices.reduce((acc, n) => acc + n, 0) / prices.length;
      return jsonResponse(200, {
        ok: true,
        usdtSell: average,
        fuenteP2P: `Binance P2P (top ${prices.length})`,
        sampleCount: prices.length,
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
        updatedAt: new Date().toISOString(),
      });
    }
  } catch {
    // Fallback below
  }

  try {
    const fallback = await fetchJsonWithTimeout(
      `https://ve.dolarapi.com/v1/dolares/paralelo?_ts=${Date.now()}`
    );
    const average = parsePositiveNumber(fallback?.promedio);
    if (average !== null) {
      return jsonResponse(200, {
        ok: true,
        usdtSell: average,
        fuenteP2P: 'Respaldo DolarApi',
        sampleCount: 1,
        updatedAt: new Date().toISOString(),
      });
    }
  } catch {
    // Error below
  }

  return jsonResponse(502, {
    ok: false,
    error: 'No se pudo obtener el promedio P2P en este momento.',
  });
}
