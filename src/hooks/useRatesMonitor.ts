import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_HISTORY_ITEMS } from '@/src/config/constants';
import { fetchLiveBcv, fetchP2pSellAverage, getBcvCut } from '@/src/services/ratesService';
import type {
  BcvCutMode,
  BcvOverride,
  HistoryEntry,
  MonitorConfig,
  P2pRowCount,
  RatesState,
} from '@/src/types/rates';
import { fmtTimeVE } from '@/src/utils/format';
import {
  clearBcvOverride,
  clearHistory,
  clearLocalCacheAndHistory,
  loadBcvOverride,
  loadCachedLiveBcv,
  loadCorteMode,
  loadHistory,
  loadLastBtc,
  loadPreviousLiveBcv,
  saveBcvOverride,
  saveCachedLiveBcv,
  saveCorteMode,
  saveHistory,
  savePreviousLiveBcv,
} from '@/src/utils/storage';

interface UseRatesMonitorOptions {
  config: MonitorConfig;
  onNotify: (msg: string) => void;
}

export function useRatesMonitor({ config, onNotify }: UseRatesMonitorOptions) {
  const [corteMode, setCorteMode] = useState<Exclude<BcvCutMode, 'live'>>(() =>
    loadCorteMode(config.defaultCorte)
  );
  const [override, setOverride] = useState<BcvOverride | null>(() => loadBcvOverride());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [isSyncing, setIsSyncing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [flashUsdt, setFlashUsdt] = useState(0);
  const [flashBcv, setFlashBcv] = useState(0);
  const [useLiveBcv, setUseLiveBcv] = useState(() => loadCorteMode(config.defaultCorte) !== 'actual');
  const [yesterdayLabel, setYesterdayLabel] = useState(() => {
    const prev = loadPreviousLiveBcv();
    return prev?.fechaTexto || getBcvCut('actual').etiqueta;
  });
  const [todayLabel, setTodayLabel] = useState(() => {
    const cached = loadCachedLiveBcv();
    return cached?.fechaTexto || getBcvCut('futuro').etiqueta;
  });

  const lastSignatureRef = useRef('');
  const syncInFlightRef = useRef(false);
  const pendingResyncRef = useRef<{
    manual?: boolean;
    includeLiveBcv?: boolean;
    forcedCorte?: Exclude<BcvCutMode, 'live'>;
    forcedRows?: P2pRowCount;
  } | null>(null);
  const latestRowsRef = useRef<P2pRowCount>(config.p2pRows);
  latestRowsRef.current = config.p2pRows;
  const lastBcvFetchRef = useRef(0);

  const [rates, setRates] = useState<RatesState>(() => {
    const initialMode = loadCorteMode(config.defaultCorte);
    const initialShowToday = initialMode !== 'actual';
    const initialCut = getBcvCut(initialMode);
    const ov = loadBcvOverride();
    const cachedLive = loadCachedLiveBcv();
    const savedPrev = loadPreviousLiveBcv();
    const baseUsd = initialShowToday
      ? (cachedLive?.usd ?? getBcvCut('futuro').usd)
      : (savedPrev?.usd ?? getBcvCut('actual').usd);
    const baseEur = initialShowToday
      ? (cachedLive?.eur ?? getBcvCut('futuro').eur)
      : (savedPrev?.eur ?? getBcvCut('actual').eur);
    const baseLabel = initialShowToday
      ? (cachedLive?.fechaTexto ?? getBcvCut('futuro').etiqueta)
      : (savedPrev?.fechaTexto ?? getBcvCut('actual').etiqueta);
    const baseShort = initialShowToday
      ? (cachedLive?.fechaCorta ?? getBcvCut('futuro').fechaCorta)
      : (savedPrev?.fechaCorta ?? getBcvCut('actual').fechaCorta);

    return {
      usdtSell: null,
      usd: ov ? ov.usd : baseUsd,
      eur: ov ? ov.eur : baseEur,
      btc: loadLastBtc(),
      fuenteP2P: 'Binance P2P',
      ok: false,
      modoBCV: ov ? initialCut.id : initialShowToday ? 'live' : 'actual',
      etiquetaBCV: ov ? 'Manual (Override)' : baseLabel,
      fechaCortaBCV: ov ? 'BCV MANUAL' : baseShort,
      statusText: 'Sincronizando',
      timestamp: 'Act: --:--:--',
      p2pSampleCount: null,
      p2pMinPrice: null,
      p2pMaxPrice: null,
      btcSource: '--',
      lastUpdatedIso: null,
    };
  });

  const recordHistoryIfChanged = useCallback(
    (next: RatesState) => {
      if (!next.usdtSell && !next.usd) return;
      const sig = `${next.etiquetaBCV}|${typeof next.usdtSell === 'number' ? next.usdtSell.toFixed(2) : '--'}|${next.usd}|${next.eur}`;
      if (sig === lastSignatureRef.current) return;
      lastSignatureRef.current = sig;

      const entry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: fmtTimeVE(),
        corte: next.etiquetaBCV,
        usdtSell: next.usdtSell,
        usd: next.usd,
        eur: next.eur,
      };
      setHistory((prev) => {
        const updated = [entry, ...prev].slice(0, MAX_HISTORY_ITEMS);
        saveHistory(updated);
        return updated;
      });
    },
    []
  );

  const syncRates = useCallback(
    async (options?: {
      manual?: boolean;
      includeLiveBcv?: boolean;
      forcedCorte?: Exclude<BcvCutMode, 'live'>;
      forcedRows?: P2pRowCount;
    }) => {
      if (syncInFlightRef.current) {
        pendingResyncRef.current = {
          manual: Boolean(options?.manual || pendingResyncRef.current?.manual),
          includeLiveBcv: options?.includeLiveBcv ?? pendingResyncRef.current?.includeLiveBcv,
          forcedCorte: options?.forcedCorte ?? pendingResyncRef.current?.forcedCorte,
          forcedRows: options?.forcedRows ?? pendingResyncRef.current?.forcedRows,
        };
        return;
      }
      syncInFlightRef.current = true;
      setIsSyncing(true);

      try {
        const activeCorte = options?.forcedCorte ?? corteMode;
        const activeRows = options?.forcedRows ?? latestRowsRef.current;
        const activeOverride = loadBcvOverride();
        const shouldFetchLiveBcv = Boolean(options?.includeLiveBcv ?? useLiveBcv);

        const isManual = Boolean(options?.manual);
        const now = Date.now();
        const bcvDue = isManual || now - lastBcvFetchRef.current >= 60_000;
        const shouldFetchP2pHere = isManual || options?.forcedRows !== undefined || !lastSignatureRef.current;

        const [p2p, liveBcv] = await Promise.all([
          shouldFetchP2pHere ? fetchP2pSellAverage(activeRows) : Promise.resolve(null),
          !activeOverride && bcvDue ? fetchLiveBcv(isManual) : Promise.resolve(null),
        ]);
        if (!activeOverride && bcvDue) {
          lastBcvFetchRef.current = now;
        }

        if (liveBcv && !activeOverride) {
          const prevCached = loadCachedLiveBcv();
          const changedDateOrRate =
            prevCached &&
            ((liveBcv.fechaTexto && prevCached.fechaTexto && liveBcv.fechaTexto !== prevCached.fechaTexto) ||
              (prevCached.usd !== liveBcv.usd && prevCached.eur !== liveBcv.eur));

          if (changedDateOrRate && prevCached) {
            savePreviousLiveBcv(prevCached);
            setYesterdayLabel(prevCached.fechaTexto || getBcvCut('actual').etiqueta);
          }

          saveCachedLiveBcv({
            usd: liveBcv.usd,
            eur: liveBcv.eur,
            fechaTexto: liveBcv.fechaTexto,
            fechaCorta: liveBcv.fechaCorta,
            source: liveBcv.source,
          });
          if (liveBcv.fechaTexto) {
            setTodayLabel(liveBcv.fechaTexto);
          }
        }

        const cutInfo = getBcvCut(activeCorte);
        const savedYesterday = loadPreviousLiveBcv();
        const yesterdayUsd = savedYesterday?.usd ?? getBcvCut('actual').usd;
        const yesterdayEur = savedYesterday?.eur ?? getBcvCut('actual').eur;
        const yesterdayFechaTexto = savedYesterday?.fechaTexto ?? getBcvCut('actual').etiqueta;
        const yesterdayFechaCorta = savedYesterday?.fechaCorta ?? getBcvCut('actual').fechaCorta;
        const nowStr = fmtTimeVE();

        setRates((prev) => {
          const cachedTodayAfter = loadCachedLiveBcv();
          const todayFallbackUsd = cachedTodayAfter?.usd ?? getBcvCut('futuro').usd;
          const todayFallbackEur = cachedTodayAfter?.eur ?? getBcvCut('futuro').eur;

          const nextUsd = activeOverride
            ? activeOverride.usd
            : shouldFetchLiveBcv
              ? liveBcv?.usd ?? todayFallbackUsd
              : yesterdayUsd;
          const nextEur = activeOverride
            ? activeOverride.eur
            : shouldFetchLiveBcv
              ? liveBcv?.eur ?? todayFallbackEur
              : yesterdayEur;

          const nextUsdt = p2p ? p2p.usdtSell : prev.usdtSell;

          if (p2p && prev.usdtSell !== nextUsdt) {
            setFlashUsdt((n) => n + 1);
          }
          if (prev.usd !== nextUsd || prev.eur !== nextEur) {
            setFlashBcv((n) => n + 1);
          }

          const liveLabel = liveBcv?.fechaTexto || cachedTodayAfter?.fechaTexto || getBcvCut('futuro').etiqueta;
          const liveShort = liveBcv?.fechaCorta || cachedTodayAfter?.fechaCorta || getBcvCut('futuro').fechaCorta;

          const nextState: RatesState = {
            usdtSell: nextUsdt,
            usd: nextUsd,
            eur: nextEur,
            btc: prev.btc,
            fuenteP2P: p2p?.fuenteP2P ?? prev.fuenteP2P,
            ok: Boolean(p2p?.ok),
            modoBCV: shouldFetchLiveBcv && !activeOverride ? 'live' : 'actual',
            etiquetaBCV: activeOverride
              ? 'Manual (Override)'
              : shouldFetchLiveBcv
                ? liveLabel
                : yesterdayFechaTexto,
            fechaCortaBCV: activeOverride
              ? 'BCV MANUAL'
              : shouldFetchLiveBcv
                ? liveShort
                : yesterdayFechaCorta,
            statusText: p2p?.ok ? 'En vivo' : 'Respaldo',
            timestamp: `Act: ${nowStr}`,
            p2pSampleCount: p2p?.sampleCount ?? prev.p2pSampleCount,
            p2pMinPrice: p2p?.minPrice ?? prev.p2pMinPrice,
            p2pMaxPrice: p2p?.maxPrice ?? prev.p2pMaxPrice,
            btcSource: prev.btcSource,
            lastUpdatedIso: new Date().toISOString(),
          };

          recordHistoryIfChanged(nextState);
          return nextState;
        });

        if (options?.manual) {
          onNotify(
            p2p?.ok || liveBcv?.ok ? 'Tasas actualizadas en vivo' : 'Usando datos de respaldo'
          );
        }
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
        setIsInitialLoading(false);

        const pending = pendingResyncRef.current;
        if (pending) {
          pendingResyncRef.current = null;
          void syncRates(pending);
        }
      }
    },
    [corteMode, onNotify, recordHistoryIfChanged, useLiveBcv]
  );

  // Initial sync & polling interval (useLiveP2p handles live P2P updates separately)
  useEffect(() => {
    void syncRates();
    const timer = window.setInterval(() => {
      if (document.hidden && config.pauseHidden) return;
      void syncRates();
    }, Math.max(config.intervalMs, 30_000));

    return () => window.clearInterval(timer);
  }, [config.intervalMs, config.pauseHidden, syncRates]);

  // Visibility & pageshow resume
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) {
        void syncRates();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onVisibility);
    };
  }, [syncRates]);

  const toggleCorteBCV = useCallback((desiredShowToday?: boolean) => {
    const nextShowingToday =
      typeof desiredShowToday === 'boolean' ? desiredShowToday : !useLiveBcv;
    if (nextShowingToday === useLiveBcv) return;
    const nextMode: Exclude<BcvCutMode, 'live'> = nextShowingToday ? 'futuro' : 'actual';

    setUseLiveBcv(nextShowingToday);
    setCorteMode(nextMode);
    saveCorteMode(nextMode);

    const activeOverride = loadBcvOverride();
    const cachedToday = loadCachedLiveBcv();
    const cachedPrev = loadPreviousLiveBcv();
    const fallbackCut = getBcvCut(nextMode);
    const nowStr = fmtTimeVE();

    const targetUsd = nextShowingToday
      ? (cachedToday?.usd ?? fallbackCut.usd)
      : (cachedPrev?.usd ?? fallbackCut.usd);
    const targetEur = nextShowingToday
      ? (cachedToday?.eur ?? fallbackCut.eur)
      : (cachedPrev?.eur ?? fallbackCut.eur);
    const targetLabel = nextShowingToday
      ? (cachedToday?.fechaTexto ?? fallbackCut.etiqueta)
      : (cachedPrev?.fechaTexto ?? fallbackCut.etiqueta);
    const targetShort = nextShowingToday
      ? (cachedToday?.fechaCorta ?? fallbackCut.fechaCorta)
      : (cachedPrev?.fechaCorta ?? fallbackCut.fechaCorta);

    setRates((prev) => {
      const next: RatesState = {
        ...prev,
        usd: activeOverride ? activeOverride.usd : targetUsd,
        eur: activeOverride ? activeOverride.eur : targetEur,
        modoBCV: nextShowingToday ? 'live' : 'actual',
        etiquetaBCV: activeOverride ? 'Manual (Override)' : targetLabel,
        fechaCortaBCV: activeOverride ? 'BCV MANUAL' : targetShort,
        timestamp: `Act: ${nowStr}`,
      };
      recordHistoryIfChanged(next);
      return next;
    });

    onNotify(
      activeOverride
        ? 'Usando override BCV'
        : nextShowingToday
          ? `Mostrando hoy (${targetLabel})`
          : `Mostrando ayer (${targetLabel})`
    );
  }, [onNotify, recordHistoryIfChanged, useLiveBcv]);

  const toggleLiveBcv = useCallback(async () => {
    const nextLive = !useLiveBcv;
    setUseLiveBcv(nextLive);
    if (nextLive) {
      await syncRates({ manual: true, includeLiveBcv: true });
    } else {
      const cut = getBcvCut(corteMode);
      setRates((prev) => ({
        ...prev,
        usd: override ? override.usd : cut.usd,
        eur: override ? override.eur : cut.eur,
        modoBCV: corteMode,
        etiquetaBCV: override ? 'Manual (Override)' : cut.etiqueta,
        fechaCortaBCV: override ? 'BCV MANUAL' : cut.fechaCorta,
      }));
      onNotify(`Volviendo a ${cut.etiqueta}`);
    }
  }, [corteMode, onNotify, override, syncRates, useLiveBcv]);

  const applyManualOverride = useCallback(
    (usd: number, eur: number) => {
      if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(eur) || eur <= 0) {
        onNotify('Ingresa USD y EUR válidos');
        return false;
      }
      const nextOv: BcvOverride = { usd, eur };
      saveBcvOverride(nextOv);
      setOverride(nextOv);
      setRates((prev) => {
        const next: RatesState = {
          ...prev,
          usd,
          eur,
          etiquetaBCV: 'Manual (Override)',
          fechaCortaBCV: 'BCV MANUAL',
          timestamp: `Act: ${fmtTimeVE()}`,
        };
        recordHistoryIfChanged(next);
        return next;
      });
      onNotify('Override BCV aplicado');
      return true;
    },
    [onNotify, recordHistoryIfChanged]
  );

  const removeManualOverride = useCallback(() => {
    clearBcvOverride();
    setOverride(null);
    setUseLiveBcv(true);
    onNotify('Override eliminado · volviendo a BCV en vivo');
    void syncRates({ manual: true, includeLiveBcv: true });
  }, [onNotify, syncRates]);

  const handleClearHistory = useCallback(() => {
    clearHistory();
    lastSignatureRef.current = '';
    setHistory([]);
    onNotify('Historial limpiado');
  }, [onNotify]);

  const handleClearCacheAndHistory = useCallback(() => {
    clearLocalCacheAndHistory();
    lastSignatureRef.current = '';
    setHistory([]);
    onNotify('Historial y caché BTC limpiados');
  }, [onNotify]);

  const resetCorte = useCallback((mode: Exclude<BcvCutMode, 'live'>) => {
    setUseLiveBcv(true);
    setOverride(null);
    setCorteMode(mode);
    saveCorteMode(mode);
    void syncRates({ manual: true, includeLiveBcv: true, forcedCorte: mode });
  }, [syncRates]);

  return {
    rates,
    corteMode,
    override,
    history,
    isSyncing,
    isInitialLoading,
    flashUsdt,
    flashBcv,
    useLiveBcv,
    todayLabel,
    yesterdayLabel,
    syncRates,
    toggleCorteBCV,
    toggleLiveBcv,
    applyManualOverride,
    removeManualOverride,
    handleClearHistory,
    handleClearCacheAndHistory,
    resetCorte,
  };
}
