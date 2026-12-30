import { useEffect, useRef, useState } from 'react';
import { fetchBtcPrice } from '@/src/services/ratesService';
import { loadLastBtc, saveLastBtc } from '@/src/utils/storage';

export type PriceDirection = 'up' | 'down' | 'flat';

interface LiveBtcState {
  price: number | null;
  source: string;
  direction: PriceDirection;
  tickCount: number;
  lastTickAt: number | null;
  isLiveStream: boolean;
}

const BINANCE_WS_URL = 'wss://stream.binance.com:9443/ws/btcusdt@trade';
const FALLBACK_POLL_MS = 1000;
const WS_RECONNECT_MS = 5000;
const CACHE_SAVE_THROTTLE_MS = 3000;

export function useLiveBtc(pauseHidden: boolean): LiveBtcState {
  const [state, setState] = useState<LiveBtcState>(() => ({
    price: loadLastBtc(),
    source: loadLastBtc() ? 'Caché local' : '--',
    direction: 'flat',
    tickCount: 0,
    lastTickAt: null,
    isLiveStream: false,
  }));

  const lastPriceRef = useRef<number | null>(state.price);
  const lastSavedAtRef = useRef(0);
  const lastWsMessageAtRef = useRef(0);

  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let pollTimer: number | null = null;
    let reconnectTimer: number | null = null;
    let fetchInFlight = false;

    const applyPrice = (nextPrice: number, source: string, viaStream: boolean) => {
      if (!active || !Number.isFinite(nextPrice) || nextPrice <= 0) return;

      const prev = lastPriceRef.current;
      const now = Date.now();

      if (now - lastSavedAtRef.current >= CACHE_SAVE_THROTTLE_MS) {
        saveLastBtc(nextPrice);
        lastSavedAtRef.current = now;
      }

      if (prev === nextPrice) {
        setState((s) =>
          s.source === source && s.isLiveStream === viaStream
            ? s
            : { ...s, source, isLiveStream: viaStream }
        );
        return;
      }

      const direction: PriceDirection =
        prev === null ? 'flat' : nextPrice > prev ? 'up' : 'down';

      lastPriceRef.current = nextPrice;

      setState((s) => ({
        price: nextPrice,
        source,
        direction,
        tickCount: s.tickCount + 1,
        lastTickAt: now,
        isLiveStream: viaStream,
      }));
    };

    const pollOnce = async () => {
      if (!active || fetchInFlight) return;
      if (document.hidden && pauseHidden) return;
      // Skip polling while WebSocket stream is actively receiving recent ticks
      if (Date.now() - lastWsMessageAtRef.current < 2500) return;

      fetchInFlight = true;
      try {
        const res = await fetchBtcPrice();
        if (res && Number.isFinite(res.btc) && res.btc > 0) {
          applyPrice(res.btc, res.source || 'Spot 1s', false);
        }
      } finally {
        fetchInFlight = false;
      }
    };

    const startPolling = () => {
      if (pollTimer !== null) return;
      void pollOnce();
      pollTimer = window.setInterval(() => {
        void pollOnce();
      }, FALLBACK_POLL_MS);
    };

    const stopPolling = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const closeSocket = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        try {
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
    };

    const connectSocket = () => {
      if (!active) return;
      if (document.hidden && pauseHidden) return;
      closeSocket();

      try {
        const socket = new WebSocket(BINANCE_WS_URL);
        ws = socket;

        socket.onopen = () => {
          if (!active) return;
          setState((s) => ({ ...s, isLiveStream: true, source: 'Binance Live' }));
        };

        socket.onmessage = (event) => {
          if (!active) return;
          try {
            const data = JSON.parse(String(event.data)) as { p?: string };
            const parsed = Number(data?.p);
            if (Number.isFinite(parsed) && parsed > 0) {
              lastWsMessageAtRef.current = Date.now();
              applyPrice(parsed, 'Binance Live', true);
            }
          } catch {
            // ignore malformed frame
          }
        };

        socket.onerror = () => {
          try {
            socket.close();
          } catch {
            // ignore
          }
        };

        socket.onclose = () => {
          if (!active) return;
          setState((s) => ({ ...s, isLiveStream: false }));
          startPolling();
          if (!(document.hidden && pauseHidden)) {
            reconnectTimer = window.setTimeout(connectSocket, WS_RECONNECT_MS);
          }
        };
      } catch {
        startPolling();
      }
    };

    const handleVisibility = () => {
      if (document.hidden && pauseHidden) {
        closeSocket();
        stopPolling();
      } else {
        connectSocket();
        startPolling();
      }
    };

    connectSocket();
    // Always run 1s fallback watcher; it automatically stays idle while WS ticks arrive
    startPolling();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      closeSocket();
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [pauseHidden]);

  return state;
}
