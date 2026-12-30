import { DEFAULT_CONFIG, MAX_HISTORY_ITEMS, STORAGE_KEYS } from '@/src/config/constants';
import type { BcvCutMode, BcvOverride, HistoryEntry, MonitorConfig, UsageMetrics } from '@/src/types/rates';
import { normalizeWhatsAppPhone } from '@/src/utils/format';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore quota or privacy mode errors
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

const THEME_RESET_FLAG = 'kdms_theme_reset_emerald_v1';

export function loadConfig(): MonitorConfig {
  try {
    const raw = safeGet(STORAGE_KEYS.config);
    if (!raw) {
      safeSet(THEME_RESET_FLAG, '1');
      return { ...DEFAULT_CONFIG };
    }
    const parsed = JSON.parse(raw) as Partial<MonitorConfig>;
    const merged: MonitorConfig = {
      ...DEFAULT_CONFIG,
      ...parsed,
      decimals: parsed.decimals === 4 ? 4 : 2,
      p2pRows: parsed.p2pRows === 5 || parsed.p2pRows === 15 ? parsed.p2pRows : 10,
      intervalMs: [10000, 15000, 30000, 60000].includes(Number(parsed.intervalMs))
        ? Number(parsed.intervalMs)
        : DEFAULT_CONFIG.intervalMs,
    };
    if (safeGet(THEME_RESET_FLAG) !== '1') {
      merged.theme = DEFAULT_CONFIG.theme;
      merged.accent = DEFAULT_CONFIG.accent;
      merged.cardTint = DEFAULT_CONFIG.cardTint;
      saveConfig(merged);
      safeSet(THEME_RESET_FLAG, '1');
    }
    return merged;
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(cfg: MonitorConfig): void {
  safeSet(STORAGE_KEYS.config, JSON.stringify(cfg));
}

export function resetConfigAndOverride(): void {
  safeRemove(STORAGE_KEYS.config);
  safeRemove(STORAGE_KEYS.override);
  safeSet(STORAGE_KEYS.corteMode, DEFAULT_CONFIG.defaultCorte);
}

export function loadBcvOverride(): BcvOverride | null {
  try {
    const raw = safeGet(STORAGE_KEYS.override);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BcvOverride>;
    const usd = Number(parsed?.usd);
    const eur = Number(parsed?.eur);
    if (Number.isFinite(usd) && usd > 0 && Number.isFinite(eur) && eur > 0) {
      return { usd, eur };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveBcvOverride(override: BcvOverride): void {
  safeSet(STORAGE_KEYS.override, JSON.stringify(override));
}

export function clearBcvOverride(): void {
  safeRemove(STORAGE_KEYS.override);
}

export function loadCorteMode(fallback: Exclude<BcvCutMode, 'live'>): Exclude<BcvCutMode, 'live'> {
  const saved = safeGet(STORAGE_KEYS.corteMode);
  return saved === 'actual' || saved === 'futuro' ? saved : fallback;
}

export function saveCorteMode(mode: Exclude<BcvCutMode, 'live'>): void {
  safeSet(STORAGE_KEYS.corteMode, mode);
}

export function loadLastBtc(): number | null {
  const num = Number(safeGet(STORAGE_KEYS.lastBtc));
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function saveLastBtc(price: number): void {
  safeSet(STORAGE_KEYS.lastBtc, String(price));
}

export function clearLocalCacheAndHistory(): void {
  safeRemove(STORAGE_KEYS.history);
  safeRemove(STORAGE_KEYS.legacyHistory);
  safeRemove(STORAGE_KEYS.lastBtc);
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = safeGet(STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed.slice(0, MAX_HISTORY_ITEMS) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  safeSet(STORAGE_KEYS.history, JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)));
}

export function clearHistory(): void {
  safeRemove(STORAGE_KEYS.history);
  safeRemove(STORAGE_KEYS.legacyHistory);
}

export function loadWaPhone(): string {
  return normalizeWhatsAppPhone(safeGet(STORAGE_KEYS.waPhone) || '');
}

export function saveWaPhone(digits: string): void {
  safeSet(STORAGE_KEYS.waPhone, digits);
}

export function clearWaPhone(): void {
  safeRemove(STORAGE_KEYS.waPhone);
}

export function loadMetrics(): UsageMetrics {
  try {
    const raw = safeGet(STORAGE_KEYS.metrics);
    if (!raw) return { visits: 0, calcOpens: 0 };
    const parsed = JSON.parse(raw) as Partial<UsageMetrics>;
    return {
      visits: Number.isFinite(parsed.visits) ? Math.max(0, Math.floor(Number(parsed.visits))) : 0,
      calcOpens: Number.isFinite(parsed.calcOpens) ? Math.max(0, Math.floor(Number(parsed.calcOpens))) : 0,
    };
  } catch {
    return { visits: 0, calcOpens: 0 };
  }
}

export function saveMetrics(metrics: UsageMetrics): void {
  safeSet(STORAGE_KEYS.metrics, JSON.stringify(metrics));
}

export interface CachedLiveBcv {
  usd: number;
  eur: number;
  fechaTexto?: string;
  fechaCorta?: string;
  source?: string;
}

const LIVE_BCV_CACHE_KEY = 'kdms_last_live_bcv';

export function loadCachedLiveBcv(): CachedLiveBcv | null {
  try {
    const raw = safeGet(LIVE_BCV_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedLiveBcv>;
    const usd = Number(parsed?.usd);
    const eur = Number(parsed?.eur);
    if (Number.isFinite(usd) && usd > 0 && Number.isFinite(eur) && eur > 0) {
      return {
        usd,
        eur,
        fechaTexto: typeof parsed.fechaTexto === 'string' ? parsed.fechaTexto : undefined,
        fechaCorta: typeof parsed.fechaCorta === 'string' ? parsed.fechaCorta : undefined,
        source: typeof parsed.source === 'string' ? parsed.source : undefined,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveCachedLiveBcv(data: CachedLiveBcv): void {
  safeSet(LIVE_BCV_CACHE_KEY, JSON.stringify(data));
}

const PREV_LIVE_BCV_CACHE_KEY = 'kdms_prev_live_bcv';

export function loadPreviousLiveBcv(): CachedLiveBcv | null {
  try {
    const raw = safeGet(PREV_LIVE_BCV_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedLiveBcv>;
    const usd = Number(parsed?.usd);
    const eur = Number(parsed?.eur);
    if (Number.isFinite(usd) && usd > 0 && Number.isFinite(eur) && eur > 0) {
      return {
        usd,
        eur,
        fechaTexto: typeof parsed.fechaTexto === 'string' ? parsed.fechaTexto : undefined,
        fechaCorta: typeof parsed.fechaCorta === 'string' ? parsed.fechaCorta : undefined,
        source: typeof parsed.source === 'string' ? parsed.source : undefined,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function savePreviousLiveBcv(data: CachedLiveBcv): void {
  safeSet(PREV_LIVE_BCV_CACHE_KEY, JSON.stringify(data));
}
