const REQUEST_TIMEOUT_MS = 7000;

function parsePositiveNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MonitorDeTasas/1.0', Accept: 'application/json' },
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

export async function handler() {
  const sources = [
    {
      name: 'Binance Spot',
      run: async () => {
        const data = await fetchJsonWithTimeout(
          `https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT&_ts=${Date.now()}`
        );
        return parsePositiveNumber(data?.price);
      },
    },
    {
      name: 'Coinbase Spot',
      run: async () => {
        const data = await fetchJsonWithTimeout(
          `https://api.coinbase.com/v2/prices/BTC-USD/spot?_ts=${Date.now()}`
        );
        return parsePositiveNumber(data?.data?.amount);
      },
    },
    {
      name: 'CoinGecko',
      run: async () => {
        const data = await fetchJsonWithTimeout(
          `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&_ts=${Date.now()}`
        );
        return parsePositiveNumber(data?.bitcoin?.usd);
      },
    },
  ];

  for (const source of sources) {
    try {
      const btc = await source.run();
      if (btc !== null) {
        return jsonResponse(200, {
          ok: true,
          btc,
          source: source.name,
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      // try next source
    }
  }

  return jsonResponse(502, {
    ok: false,
    error: 'No se pudo consultar el precio de BTC.',
  });
}
