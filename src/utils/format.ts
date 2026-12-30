import { THEME_BASES } from '@/src/config/constants';
import type { DecimalPlaces, ThemeMode } from '@/src/types/rates';

export function fmtBs(value: number | null | undefined, decimals: DecimalPlaces = 2): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--';
  return value.toLocaleString('es-VE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtUsd(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--';
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function fmtTimeVE(date: Date = new Date()): string {
  return date.toLocaleTimeString('es-VE', {
    timeZone: 'America/Caracas',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const SPANISH_MONTHS_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

function getCaracasYmd(date: Date = new Date()): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === 'year')?.value) || date.getFullYear();
  const month = Number(parts.find((p) => p.type === 'month')?.value) || date.getMonth() + 1;
  const day = Number(parts.find((p) => p.type === 'day')?.value) || date.getDate();
  return { year, month, day };
}

export function getCaracasDayKey(date: Date = new Date()): string {
  const { year, month, day } = getCaracasYmd(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getDayByOffset(
  offsetDays: number,
  baseDate: Date = new Date()
): { dayLabel: string; shortDate: string; dateKey: string } {
  const { year, month, day } = getCaracasYmd(baseDate);
  const target = new Date(Date.UTC(year, month - 1, day + offsetDays, 12, 0, 0));
  const dd = String(target.getUTCDate()).padStart(2, '0');
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = target.getUTCFullYear();
  const mon = SPANISH_MONTHS_SHORT[target.getUTCMonth()];

  return {
    dayLabel: `${target.getUTCDate()} ${mon}`,
    shortDate: `${dd}/${mm}`,
    dateKey: `${yyyy}-${mm}-${dd}`,
  };
}

export function fmtDateTimeVE(date: Date = new Date()): string {
  const fecha = date.toLocaleDateString('es-VE', {
    timeZone: 'America/Caracas',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return `${fecha} · ${fmtTimeVE(date)}`;
}

export function fmtPct(diffRatio: number | null, digits = 2): string {
  if (typeof diffRatio !== 'number' || !Number.isFinite(diffRatio)) return '--';
  const pct = diffRatio * 100;
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(digits)}%`;
}

export function normalizeWhatsAppPhone(raw: string): string {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith('4')) {
    digits = `58${digits}`;
  } else if (digits.length === 11 && digits.startsWith('04')) {
    digits = `58${digits.slice(1)}`;
  }
  return digits;
}

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex);
}

export function hexToRgb(hex: string): [number, number, number] {
  const safe = isValidHexColor(hex) ? hex.slice(1) : '10b981';
  const num = parseInt(safe, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function deriveCardTintFromAccent(accentHex: string): string {
  const [r, g, b] = hexToRgb(accentHex);
  return `#${[r, g, b]
    .map((v) => Math.max(10, Math.round(v * 0.16)).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function applyThemeCssVars(theme: ThemeMode, accentHex: string, tintHex: string): [number, number, number] {
  const accent = isValidHexColor(accentHex) ? accentHex : '#10b981';
  const base = THEME_BASES[theme] ?? THEME_BASES.emerald;
  const tint = isValidHexColor(tintHex) ? tintHex : base.cardTint;

  const [ar, ag, ab] = hexToRgb(accent);
  const [tr, tg, tb] = hexToRgb(tint);
  const root = document.documentElement.style;

  root.setProperty('--accent', accent);
  if (theme === 'monochrome') {
    root.setProperty('--accent-soft', 'rgba(255, 255, 255, 0.05)');
    root.setProperty('--accent-soft-strong', 'rgba(255, 255, 255, 0.14)');
    root.setProperty('--accent-border', 'rgba(255, 255, 255, 0.28)');
    root.setProperty('--bg-canvas', '#000000');
    root.setProperty('--bg-card', 'rgba(0, 0, 0, 0.94)');
    root.setProperty('--bg-hero-end', 'rgba(0, 0, 0, 0.98)');
    root.setProperty('--surface-item', 'rgba(8, 8, 8, 0.96)');
    root.setProperty('--surface-input', 'rgba(3, 3, 3, 0.98)');
    root.setProperty('--surface-modal', '#050505');
  } else {
    root.setProperty('--accent-soft', `rgba(${ar}, ${ag}, ${ab}, 0.14)`);
    root.setProperty('--accent-soft-strong', `rgba(${ar}, ${ag}, ${ab}, 0.22)`);
    root.setProperty('--accent-border', `rgba(${ar}, ${ag}, ${ab}, 0.34)`);
    root.setProperty('--bg-canvas', base.canvas);
    root.setProperty('--bg-card', `rgba(${tr}, ${tg}, ${tb}, 0.86)`);
    root.setProperty('--bg-hero-end', `rgba(${Math.round(tr * 0.45)}, ${Math.round(tg * 0.45)}, ${Math.round(tb * 0.45)}, 0.94)`);
    root.setProperty('--surface-item', `rgba(${Math.round(tr * 0.6)}, ${Math.round(tg * 0.6)}, ${Math.round(tb * 0.6)}, 0.9)`);
    root.setProperty('--surface-input', `rgba(${Math.round(tr * 0.35)}, ${Math.round(tg * 0.35)}, ${Math.round(tb * 0.35)}, 0.94)`);
    root.setProperty('--surface-modal', `rgb(${Math.round(tr * 0.9)}, ${Math.round(tg * 0.9)}, ${Math.round(tb * 0.9)})`);
  }

  // Ensure accessible dark text on bright accents
  const luminance = (0.299 * ar + 0.587 * ag + 0.114 * ab) / 255;
  root.setProperty('--accent-contrast', luminance > 0.48 ? '#04130e' : '#f8fafc');

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', theme === 'monochrome' ? '#000000' : accent);
  }

  return [ar, ag, ab];
}

export function buildWhatsAppSummary(usdTxt: string, eurTxt: string, usdtTxt: string): string {
  return `Resumen!!\nBCV: ${usdTxt}\nEuro: ${eurTxt}\nBinance: ${usdtTxt}`;
}
