(() => {
    const CORTES_BCV = {
        actual: {
            etiqueta: 'Actual (28 Dic)',
            fechaCorta: 'BCV 28/12',
            usd: 949.22,
            eur: 1012.83
        },
        futuro: {
            etiqueta: 'Futuro (29 Dic)',
            fechaCorta: 'BCV 29/12',
            usd: 950.0484,
            eur: 1013.55913554
        }
    };

    // Opcional: endpoint propio (proxy/Worker) que lea bcv.org.ve y devuelva { usd, eur, fechaValor, fechaCorta }
    const BCV_PROXY_URL = '';

    window.CORTES_BCV = CORTES_BCV;

    async function fetchSinCache(url, init) {
        const sep = url.includes('?') ? '&' : '?';
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 7000);
        try {
            const res = await fetch(`${url}${sep}_ts=${Date.now()}`, {
                cache: 'no-store',
                signal: ctrl.signal,
                ...(init || {})
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        } finally {
            clearTimeout(timer);
        }
    }

    async function consultarProxyBCV() {
        if (!BCV_PROXY_URL) return null;
        try {
            const data = await fetchSinCache(BCV_PROXY_URL);
            const usd = Number(data?.usd);
            const eur = Number(data?.eur);
            if (Number.isFinite(usd) && usd > 0 && Number.isFinite(eur) && eur > 0) {
                return {
                    etiqueta: data?.fechaValor ? `BCV (${data.fechaValor})` : 'Futuro (BCV)',
                    fechaCorta: data?.fechaCorta || 'BCV WEB',
                    usd,
                    eur
                };
            }
        } catch (_) {}
        return null;
    }

    async function obtenerBinanceP2PSellTop10() {
        try {
            const res = await fetch('https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search', {
                method: 'POST',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    asset: 'USDT',
                    fiat: 'VES',
                    tradeType: 'SELL',
                    page: 1,
                    rows: 10,
                    payTypes: []
                })
            });
            if (res.ok) {
                const json = await res.json();
                const anuncios = Array.isArray(json?.data) ? json.data : [];
                const precios = anuncios
                    .map((item) => Number(item?.adv?.price))
                    .filter((n) => Number.isFinite(n) && n > 0)
                    .slice(0, 10);
                if (precios.length) {
                    const promedio = precios.reduce((acc, n) => acc + n, 0) / precios.length;
                    return {
                        usdtSell: promedio,
                        fuenteP2P: `Binance P2P (top ${precios.length})`,
                        ok: true
                    };
                }
            }
        } catch (_) {}

        try {
            const d = await fetchSinCache('https://ve.dolarapi.com/v1/dolares/paralelo');
            const promedio = Number(d?.promedio);
            if (Number.isFinite(promedio) && promedio > 0) {
                return {
                    usdtSell: promedio,
                    fuenteP2P: 'Respaldo DolarApi',
                    ok: true
                };
            }
        } catch (_) {}

        return null;
    }

    async function obtenerBtcUsd() {
        const fuentes = [
            async () => {
                const d = await fetchSinCache('https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT');
                return Number(d?.price);
            },
            async () => {
                const d = await fetchSinCache('https://api.coinbase.com/v2/prices/BTC-USD/spot');
                return Number(d?.data?.amount);
            },
            async () => {
                const d = await fetchSinCache('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd');
                return Number(d?.bitcoin?.usd);
            }
        ];

        for (const fn of fuentes) {
            try {
                const price = await fn();
                if (Number.isFinite(price) && price > 0) {
                    localStorage.setItem('ultimoBtcUsd', String(price));
                    return price;
                }
            } catch (_) {}
        }

        const cacheado = Number(localStorage.getItem('ultimoBtcUsd'));
        return Number.isFinite(cacheado) && cacheado > 0 ? cacheado : null;
    }

    async function cargarTasas(modoForzado) {
        const modo = modoForzado || localStorage.getItem('modoTasaBCV') || 'futuro';
        const proxyCorte = modo === 'futuro' ? await consultarProxyBCV() : null;
        const corte = proxyCorte || CORTES_BCV[modo] || CORTES_BCV.futuro;

        const payload = {
            usd: corte.usd,
            eur: corte.eur,
            modoBCV: modo,
            etiquetaBCV: corte.etiqueta,
            fechaCortaBCV: corte.fechaCorta,
            hora: new Date().toLocaleTimeString('es-VE', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            })
        };

        const [p2p, btc] = await Promise.all([
            obtenerBinanceP2PSellTop10(),
            obtenerBtcUsd()
        ]);

        if (p2p) {
            payload.usdtSell = p2p.usdtSell;
            payload.fuenteP2P = p2p.fuenteP2P;
            payload.ok = p2p.ok;
        }
        if (typeof btc === 'number') {
            payload.btc = btc;
        }

        window.actualizarMonitorTasas?.(payload);
    }

    window.cargarTasas = cargarTasas;
})();