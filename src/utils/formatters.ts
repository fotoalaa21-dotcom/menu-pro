import type { AppLanguage } from './translations';

export const EN_NUM_LOCALE = 'en-US';
export const AR_LATIN_LOCALE = 'ar-EG-u-nu-latn';
export const DEFAULT_TIMEZONE = 'Europe/Istanbul';

const ARABIC_INDIC_MAP: Record<string, string> = {
  '\u0660': '0',
  '\u0661': '1',
  '\u0662': '2',
  '\u0663': '3',
  '\u0664': '4',
  '\u0665': '5',
  '\u0666': '6',
  '\u0667': '7',
  '\u0668': '8',
  '\u0669': '9',
  '\u06F0': '0',
  '\u06F1': '1',
  '\u06F2': '2',
  '\u06F3': '3',
  '\u06F4': '4',
  '\u06F5': '5',
  '\u06F6': '6',
  '\u06F7': '7',
  '\u06F8': '8',
  '\u06F9': '9',
};

/**
 * Converts any Arabic-Indic or Persian digits to Western/English digits (0-9).
 */
export function toLatinDigits(value: string): string {
  if (!value) return '';
  return String(value).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => ARABIC_INDIC_MAP[d] || d);
}

/**
 * Returns the standardized locale guaranteed to render English (0-9) numerals.
 */
export function getLatinLocale(lang?: AppLanguage): string {
  if (lang === 'tr') return 'tr-TR';
  if (lang === 'en') return EN_NUM_LOCALE;
  return AR_LATIN_LOCALE;
}

/**
 * Formats numbers using en-US (0-9) exclusively.
 */
export function formatNumber(
  value: number | string | null | undefined,
  options?: Intl.NumberFormatOptions
): string {
  const num = typeof value === 'number' ? value : Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return toLatinDigits(num.toLocaleString(EN_NUM_LOCALE, options));
}

/**
 * Formats dates with English (0-9) numerals and unified Europe/Istanbul timezone.
 */
export function formatDate(
  value: Date | string | number | null | undefined,
  lang: AppLanguage = 'ar',
  options?: Intl.DateTimeFormatOptions
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return toLatinDigits(String(value));
  return toLatinDigits(
    date.toLocaleDateString(getLatinLocale(lang), {
      timeZone: DEFAULT_TIMEZONE,
      ...options,
    })
  );
}

/**
 * Formats time strings with English (0-9) numerals and unified Europe/Istanbul timezone.
 */
export function formatTime(
  value: Date | string | number | null | undefined,
  lang: AppLanguage = 'ar',
  options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return toLatinDigits(String(value));
  return toLatinDigits(
    date.toLocaleTimeString(getLatinLocale(lang), {
      timeZone: DEFAULT_TIMEZONE,
      ...options,
    })
  );
}

/**
 * Formats full date-time strings with English (0-9) numerals and unified Europe/Istanbul timezone.
 */
export function formatDateTime(
  value: Date | string | number | null | undefined,
  lang: AppLanguage = 'ar',
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return toLatinDigits(String(value));
  return toLatinDigits(
    date.toLocaleString(getLatinLocale(lang), {
      timeZone: DEFAULT_TIMEZONE,
      ...options,
    })
  );
}

/**
 * Strips invisible BiDi directional control characters before persisting text to Firestore.
 */
export function stripBidiChars(value: string | null | undefined): string {
  if (!value || typeof value !== 'string') return '';
  return value.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
}

/**
 * Formats a numeric price with Latin digits (0-9) and the currency symbol placed after the amount.
 */
export function formatPriceAfterAmount(
  amount: number | string | null | undefined,
  currencySymbol = 'TL'
): string {
  const num = typeof amount === 'number' ? amount : Number(amount ?? 0);
  if (!Number.isFinite(num)) return `0 ${currencySymbol}`.trim();
  const formatted = formatNumber(num, {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currencySymbol}`.trim();
}

/**
 * Strips customer-facing "Serisi" / "سلسلة" tokens from product titles
 * without mutating internal SKUs or IDs.
 */
export function sanitizeCustomerProductName(rawName?: string | null): string {
  if (!rawName || typeof rawName !== 'string') return '';
  return rawName
    .replace(/\bserisi\b/gi, '')
    .replace(/سلسلة/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/[-–—]\s*$/g, '')
    .replace(/^\s*[-–—]\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Normalizes measurement units to Menu Pro unified format:
 * 3 mm, 4 mm, 50x70 cm, 23x32x6 cm, 350gr
 */
export function normalizeMeasurementText(rawText?: string | null): string {
  if (!rawText || typeof rawText !== 'string') return '';
  return toLatinDigits(rawText)
    // Multi-dimensional sizes like 50 x 70 cm or 23 x 32 x 6 cm -> 50x70 cm / 23x32x6 cm
    .replace(
      /(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)(?:\s*[xX×]\s*(\d+(?:\.\d+)?))?\s*(mm|cm|m)\b/gi,
      (_m, d1, d2, d3, unit) => `${d1}x${d2}${d3 ? `x${d3}` : ''} ${String(unit).toLowerCase()}`
    )
    // Single millimeter/centimeter units like 3mm -> 3 mm
    .replace(/(\d+(?:\.\d+)?)\s*(mm|cm)\b/gi, (_m, n, unit) => `${n} ${String(unit).toLowerCase()}`)
    // Paper weight units like 350g / 350 g / 350 gr / 350gsm -> 350gr
    .replace(/(\d+(?:\.\d+)?)\s*(?:gr|g|gsm)\b/gi, (_m, n) => `${n}gr`);
}

/**
 * Splits a string into plain text and normalized measurement segments
 * so measurement tokens can always be rendered inside <bdi dir="ltr">.
 */
export function splitTextWithMeasurements(
  rawText?: string | null
): Array<{ text: string; isMeasurement: boolean }> {
  const normalized = normalizeMeasurementText(rawText);
  if (!normalized) return [];

  const tokenRe = /(\d+(?:\.\d+)?(?:x\d+(?:\.\d+)?){0,2}\s?(?:mm|cm|m|gr)\b)/gi;
  const parts: Array<{ text: string; isMeasurement: boolean }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: normalized.slice(lastIndex, match.index), isMeasurement: false });
    }
    parts.push({ text: match[0], isMeasurement: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < normalized.length) {
    parts.push({ text: normalized.slice(lastIndex), isMeasurement: false });
  }

  return parts;
}
