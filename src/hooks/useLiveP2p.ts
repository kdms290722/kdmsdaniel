import { useEffect, useRef, useState } from 'react';
import type { PriceDirection } from '@/src/hooks/useLiveBtc';
import { fetchP2pSellAverage } from '@/src/services/ratesService';
import type { P2pRowCount } from '@/src/types/rates';

export interface LiveP2pState {
  usdtSell: number | null;
  fuenteP2P: string;
  ok: boolean;
  sampleCount: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  direction: PriceDirection;
  tickCount: number;
  isUpdating: boolean;
  lastUpdatedAt: number | null;
}

const P2P_POLL_MS = 10000;

export function useLiveP2p(
  p2pRows: P2pRowCount,
  pauseHidden: boolean,
  refreshTrigger: number
): LiveP2pState {
  const [state, setState] = useState<LiveP2pState>({
    usdtSell: null,
    fuenteP2P: `Binance P2P (top ${p2pRows})`,
    ok: false,
    sampleCount: null,
    minPrice: null,
    maxPrice: null,
    direction: 'flat',
    tickCount: 0,
    isUpdating: true,
    lastUpdatedAt: null,
  });

  const lastPriceRef = useRef<number | null>(null);
  const activeRowsRef = useRef<P2pRowCount>(p2pRows);
  activeRowsRef.current = p2pRows;

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let timer: number | null = null;
    const requestedRows = p2pRows;

    const poll = async (forceSpinner = false) => {
      if (!active || inFlight) return;
      if (document.hidden && pauseHidden) return;
      inFlight = true;
      if (forceSpinner) {
        setState((s) => ({ ...s, isUpdating: true }));
      }
      try {
        const res = await fetchP2pSellAverage(requestedRows);
        if (!active || requestedRows !== activeRowsRef.current || !res) return;

        const prev = lastPriceRef.current;
        const nextPrice = res.usdtSell;
        const changed = prev !== null && nextPrice !== prev;
        const direction: PriceDirection =
          prev === null
            ? 'flat'
            : nextPrice > prev
              ? 'up'
              : nextPrice < prev
                ? 'down'
                : 'flat';

        lastPriceRef.current = nextPrice;

        setState((s) => ({
          usdtSell: nextPrice,
          fuenteP2P: res.fuenteP2P || `Binance P2P (top ${requestedRows})`,
          ok: Boolean(res.ok),
          sampleCount: res.sampleCount ?? requestedRows,
          minPrice: res.minPrice ?? null,
          maxPrice: res.maxPrice ?? null,
          direction: changed ? direction : s.direction,
          tickCount: changed ? s.tickCount + 1 : s.tickCount,
          isUpdating: false,
          lastUpdatedAt: Date.now(),
        }));
      } finally {
        inFlight = false;
        if (active) {
          setState((s) => (s.isUpdating ? { ...s, isUpdating: false } : s));
        }
      }
    };

    const start = () => {
      if (timer !== null) return;
      void poll(true);
      timer = window.setInterval(() => {
        void poll(false);
      }, P2P_POLL_MS);
    };

    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden && pauseHidden) {
        stop();
      } else {
        start();
      }
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [p2pRows, pauseHidden, refreshTrigger]);

  return state;
}
