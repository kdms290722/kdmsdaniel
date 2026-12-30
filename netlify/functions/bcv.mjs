import https from 'node:https';

const REQUEST_TIMEOUT_MS = 7000;
const SPANISH_MONTHS_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

function parsePositiveNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseBcvFormattedNumber(raw) {
  if (!raw) return null;
  const normalized = raw.replace(/\./g, '').replace(',', '.').trim();
  return parsePositiveNumber(normalized);
}

function formatDateBadgeFromIso(iso) {
  if (!iso) return null;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const mon = SPANISH_MONTHS_SHORT[Number(match[2]) - 1];
  const dayNum = Number(match[3]);
  if (!mon || !Number.isFinite(dayNum)) return null;
  return {
    fechaTexto: `${dayNum} ${mon}`,
    fechaCorta: `BCV ${match[3]}/${match[2]}`,
  };
}

function fetchBcvHtml() {
  return new Promise((resolve, reject) => {
    const req = https.get(
      'https://www.bcv.org.ve/',
      {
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
    req.on('timeout', () => req.destroy(new Error('BCV timeout')));
    req.on('error', reject);
  });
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
  try {
    const html = await fetchBcvHtml();
    const usdMatch = html.match(/id=["']dolar["'][\s\S]{0,900}?<strong[^>]*>\s*([\d.,]+)\s*<\/strong>/i);
    const eurMatch = html.match(/id=["']euro["'][\s\S]{0,900}?<strong[^>]*>\s*([\d.,]+)\s*<\/strong>/i);
    const dateContentMatch = html.match(/content=["'](\d{4}-\d{2}-\d{2}[^"']*)["'][^>]*class=["']date-display-single["']/i);
    const dateTextMatch = html.match(/class=["']date-display-single["'][^>]*>([^<]+)</i);

    const usd = parseBcvFormattedNumber(usdMatch?.[1]);
    const eur = parseBcvFormattedNumber(eurMatch?.[1]);
    if (usd !== null && eur !== null) {
      const fechaValor = dateContentMatch?.[1] ?? dateTextMatch?.[1]?.trim() ?? new Date().toISOString();
      const badges = formatDateBadgeFromIso(dateContentMatch?.[1]);
      return jsonResponse(200, {
        ok: true,
        usd,
        eur,
        fechaValor,
        fechaTexto: badges?.fechaTexto,
        fechaCorta: badges?.fechaCorta,
        source: 'bcv.org.ve',
      });
    }
  } catch {
    // Fallback below
  }

  try {
    const [usdData, eurData] = await Promise.all([
      fetchJsonWithTimeout(`https://ve.dolarapi.com/v1/dolares/oficial?_ts=${Date.now()}`),
      fetchJsonWithTimeout(`https://ve.dolarapi.com/v1/euros/oficial?_ts=${Date.now()}`).catch(() => null),
    ]);
    const usd = parsePositiveNumber(usdData?.promedio);
    const eur = parsePositiveNumber(eurData?.promedio);
    if (usd !== null && eur !== null) {
      const fechaValor = usdData?.fechaActualizacion ?? new Date().toISOString();
      const badges = formatDateBadgeFromIso(fechaValor);
      return jsonResponse(200, {
        ok: true,
        usd,
        eur,
        fechaValor,
        fechaTexto: badges?.fechaTexto,
        fechaCorta: badges?.fechaCorta,
        source: 'DolarApi Oficial',
      });
    }
  } catch {
    // Error below
  }

  return jsonResponse(502, {
    ok: false,
    error: 'No se pudo consultar BCV en vivo.',
  });
}
