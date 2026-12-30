import type { ChartPoint, WaContact } from '@/src/types/extras';
import { getCaracasDayKey } from '@/src/utils/format';

const KEYS = {
  chartPoints: 'kdms_live_chart_points',
  waContacts: 'kdms_wa_contacts',
  waTemplate: 'kdms_wa_template',
} as const;

export const DEFAULT_WA_TEMPLATE = `Resumen {fecha}
BCV: {bcv}
Euro: {euro}
Binance: {usdt}`;

const MAX_CHART_POINTS = 180;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, val: string): void {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // ignore storage errors
  }
}

export function loadChartPoints(): ChartPoint[] {
  try {
    const raw = safeGet(KEYS.chartPoints);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const todayKey = getCaracasDayKey();
    return (parsed as ChartPoint[])
      .filter((p) => p && typeof p.usdt === 'number' && Number.isFinite(p.usdt) && p.dayKey === todayKey)
      .slice(-MAX_CHART_POINTS);
  } catch {
    return [];
  }
}

export function saveChartPoints(points: ChartPoint[]): void {
  const todayKey = getCaracasDayKey();
  const trimmed = points
    .filter((p) => p.dayKey === todayKey)
    .slice(-MAX_CHART_POINTS);
  safeSet(KEYS.chartPoints, JSON.stringify(trimmed));
}

export function clearChartPoints(): void {
  try {
    window.localStorage.removeItem(KEYS.chartPoints);
  } catch {
    // ignore
  }
}

export function loadWaContacts(): WaContact[] {
  try {
    const raw = safeGet(KEYS.waContacts);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WaContact[]) : [];
  } catch {
    return [];
  }
}

export function saveWaContacts(contacts: WaContact[]): void {
  safeSet(KEYS.waContacts, JSON.stringify(contacts));
}

export function loadWaTemplate(): string {
  const raw = safeGet(KEYS.waTemplate);
  return raw && raw.trim().length > 0 ? raw : DEFAULT_WA_TEMPLATE;
}

export function saveWaTemplate(template: string): void {
  safeSet(KEYS.waTemplate, template);
}

export function renderWaTemplate(
  template: string,
  vars: {
    fecha: string;
    bcv: string;
    euro: string;
    usdt: string;
    btc: string;
    brecha: string;
    monto: string;
  }
): string {
  return template
    .replaceAll('{fecha}', vars.fecha)
    .replaceAll('{bcv}', vars.bcv)
    .replaceAll('{euro}', vars.euro)
    .replaceAll('{usdt}', vars.usdt)
    .replaceAll('{btc}', vars.btc)
    .replaceAll('{brecha}', vars.brecha)
    .replaceAll('{monto}', vars.monto);
}
