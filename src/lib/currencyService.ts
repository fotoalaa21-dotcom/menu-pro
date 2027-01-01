/**
 * ============================================================================
 * 💱 LIVE CURRENCY EXCHANGE SERVICE (Menu Pro Hub)
 * مصدر واحد موحّد: أسعار الصرف الرسمية من الموقع الرئيسي (Base: TRY)
 * ============================================================================
 */

export interface CurrencyInfo {
  code: string;
  symbol: string;
  nameAr: string;
  nameTr: string;
  nameEn: string;
  flag: string;
}

export const DEFAULT_MARKET_CURRENCY = 'USD';

export const SUPPORTED_CURRENCIES: Record<string, CurrencyInfo> = {
  USD: {
    code: 'USD',
    symbol: '$',
    nameAr: 'دولار أمريكي',
    nameTr: 'Amerikan Doları',
    nameEn: 'US Dollar',
    flag: '🇺🇸',
  },
  TRY: {
    code: 'TRY',
    symbol: '₺',
    nameAr: 'ليرة تركية',
    nameTr: 'Türk Lirası',
    nameEn: 'Turkish Lira',
    flag: '🇹🇷',
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    nameAr: 'يورو أوروبي',
    nameTr: 'Euro',
    nameEn: 'Euro',
    flag: '🇪🇺',
  },
  SYP: {
    code: 'SYP',
    symbol: 'ل.س',
    nameAr: 'ليرة سورية',
    nameTr: 'Suriye Lirası',
    nameEn: 'Syrian Pound',
    flag: '🇸🇾',
  },
  SAR: {
    code: 'SAR',
    symbol: 'ر.س',
    nameAr: 'ريال سعودي',
    nameTr: 'Suudi Riyali',
    nameEn: 'Saudi Riyal',
    flag: '🇸🇦',
  },
  AED: {
    code: 'AED',
    symbol: 'د.إ',
    nameAr: 'درهم إماراتي',
    nameTr: 'BAE Dirhemi',
    nameEn: 'UAE Dirham',
    flag: '🇦🇪',
  },
  KWD: {
    code: 'KWD',
    symbol: 'د.ك',
    nameAr: 'دينار كويتي',
    nameTr: 'Kuveyt Dinarı',
    nameEn: 'Kuwaiti Dinar',
    flag: '🇰🇼',
  },
  QAR: {
    code: 'QAR',
    symbol: 'ر.ق',
    nameAr: 'ريال قطري',
    nameTr: 'Katar Riyali',
    nameEn: 'Qatari Riyal',
    flag: '🇶🇦',
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    nameAr: 'جنيه إسترليني',
    nameTr: 'İngiliz Sterlini',
    nameEn: 'British Pound',
    flag: '🇬🇧',
  },
};

export interface ExchangeRatesData {
  base: string;
  rates: Record<string, number>;
  tryPerUnit?: Record<string, number>;
  usdToTry?: number;
  eurToTry?: number;
  /** Exact fractional SYP per 1 TRY (never rounded to integer) */
  tryToSyp?: number;
  lastUpdated: string;
  provider: string;
  isLive: boolean;
}

export const FALLBACK_RATES: ExchangeRatesData = {
  base: 'TRY',
  rates: {
    TRY: 1,
    USD: 0.029,
    EUR: 0.0265,
    SYP: 345.0,
    SAR: 0.1087,
    AED: 0.1065,
    KWD: 0.00885,
    QAR: 0.1056,
    GBP: 0.0222,
  },
  tryPerUnit: {
    TRY: 1,
    USD: 34.48,
    EUR: 37.73,
    SYP: 0.002899,
    SAR: 9.20,
    AED: 9.39,
    KWD: 113.0,
    QAR: 9.47,
    GBP: 45.04,
  },
  usdToTry: 34.48,
  eurToTry: 37.73,
  tryToSyp: 345.0,
  lastUpdated: new Date().toISOString(),
  provider: 'Menu Pro Main Site',
  isLive: false,
};

let memoryRates: ExchangeRatesData = FALLBACK_RATES;
const STORAGE_KEY = 'menupro_live_exchange_rates_v2';
const SELECTED_CURRENCY_KEY = 'menupro_selected_menu_currency';
const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes unified cache

function parseExactPositiveNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

/**
 * جلب أسعار الصرف الرسمية من الموقع الرئيسي (كاش 15 دقيقة، مع حفظ الكسور الدقيقة لـ tryToSyp)
 */
export async function getLiveExchangeRates(forceRefresh = false): Promise<ExchangeRatesData> {
  if (typeof window !== 'undefined' && !forceRefresh) {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        const age = Date.now() - (parsed.cachedAt || 0);
        if (age < CLIENT_CACHE_TTL_MS && parsed.rates) {
          memoryRates = parsed;
          return parsed;
        }
      }
    } catch {}
  }

  try {
    // 1. Fetch unified server route (which pulls directly from {MAIN_SITE_URL}/api/currency-rates)
    const res = await fetch(`/api/currency/rates${forceRefresh ? '?refresh=1' : ''}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates) {
        const usdToTry = parseExactPositiveNumber(data.usdToTry);
        const eurToTry = parseExactPositiveNumber(data.eurToTry);
        const tryToSyp = parseExactPositiveNumber(data.tryToSyp) ?? parseExactPositiveNumber(data.rates.SYP);

        const mergedRates: Record<string, number> = {
          ...FALLBACK_RATES.rates,
          ...data.rates,
          TRY: 1,
        };
        if (tryToSyp !== undefined) {
          mergedRates.SYP = tryToSyp;
        }

        const result: ExchangeRatesData = {
          base: 'TRY',
          rates: mergedRates,
          tryPerUnit: data.tryPerUnit,
          usdToTry,
          eurToTry,
          tryToSyp,
          lastUpdated: data.lastUpdated || new Date().toISOString(),
          provider: data.provider || 'Menu Pro Main Site',
          isLive: Boolean(data.isLive),
        };
        memoryRates = result;
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...result, cachedAt: Date.now() }));
          } catch {}
        }
        return result;
      }
    }
  } catch (err) {
    console.warn('[CurrencyService] Unified fetch note:', err);
  }

  // 2. Direct fallback to /api/main-site/currency-rates if /api/currency/rates failed
  try {
    const mainRes = await fetch(`/api/main-site/currency-rates${forceRefresh ? '?refresh=1' : ''}`);
    if (mainRes.ok) {
      const mainData = await mainRes.json();
      if (mainData?.success !== false) {
        const usdToTry = parseExactPositiveNumber(mainData.usdToTry);
        const eurToTry = parseExactPositiveNumber(mainData.eurToTry);
        const tryToSyp = parseExactPositiveNumber(mainData.tryToSyp);
        const rates: Record<string, number> = { ...FALLBACK_RATES.rates, TRY: 1 };
        if (usdToTry) {
          rates.USD = 1 / usdToTry;
          rates.SAR = (1 / usdToTry) * 3.75;
          rates.AED = (1 / usdToTry) * 3.6725;
          rates.QAR = (1 / usdToTry) * 3.64;
        }
        if (eurToTry) rates.EUR = 1 / eurToTry;
        if (tryToSyp !== undefined) rates.SYP = tryToSyp;

        const result: ExchangeRatesData = {
          base: 'TRY',
          rates,
          usdToTry,
          eurToTry,
          tryToSyp,
          lastUpdated: mainData.lastUpdated || new Date().toISOString(),
          provider: 'Menu Pro Main Site',
          isLive: true,
        };
        memoryRates = result;
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...result, cachedAt: Date.now() }));
          } catch {}
        }
        return result;
      }
    }
  } catch {}

  return memoryRates;
}

/**
 * تحويل مبلغ من عملة إلى أخرى (العملة الأساسية: TRY)
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string = 'TRY',
  toCurrency: string = 'TRY',
  ratesData?: ExchangeRatesData
): number {
  if (!amount || isNaN(amount)) return 0;

  const from = normalizeCurrencyCode(fromCurrency);
  const to = normalizeCurrencyCode(toCurrency);
  if (from === to) return amount;

  const currentRates = ratesData?.rates || memoryRates.rates;

  const fromRate = currentRates[from] || (from === 'TRY' ? 1 : 1);
  const amountInTRY = from === 'TRY' ? amount : amount / fromRate;

  const toRate = currentRates[to] || (to === 'TRY' ? 1 : 1);
  const finalAmount = to === 'TRY' ? amountInTRY : amountInTRY * toRate;

  return Number(finalAmount.toFixed(2));
}

/**
 * توحيد رموز العملات
 */
export function normalizeCurrencyCode(raw: string = 'TRY'): string {
  const clean = raw.trim().toUpperCase();
  if (clean === '₺' || clean === 'TL' || clean === 'TRY' || clean.includes('ليرة تركية')) return 'TRY';
  if (clean === 'ل.س' || clean === 'SYP' || clean.includes('سورية')) return 'SYP';
  if (clean === '$' || clean === 'USD' || clean.includes('دولار')) return 'USD';
  if (clean === '€' || clean === 'EUR' || clean.includes('يورو')) return 'EUR';
  if (clean === 'ر.س' || clean === 'SAR' || clean.includes('ريال')) return 'SAR';
  if (clean === 'د.إ' || clean === 'AED' || clean.includes('درهم')) return 'AED';
  if (clean === 'د.ك' || clean === 'KWD' || clean.includes('دينار')) return 'KWD';
  if (clean === 'ر.ق' || clean === 'QAR') return 'QAR';
  if (clean === '£' || clean === 'GBP' || clean.includes('جنيه')) return 'GBP';
  if (clean.includes('ليرة')) return 'TRY';
  return clean;
}

/**
 * جلب العملة المختارة للمنيو حالياً من قبل المستخدم (الافتراضي: USD مع تسعير السوق الحي)
 */
export function getSelectedMenuCurrency(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(SELECTED_CURRENCY_KEY);
      if (saved && SUPPORTED_CURRENCIES[saved]) return saved;
    } catch {}
  }
  return DEFAULT_MARKET_CURRENCY;
}

/**
 * حفظ العملة المختارة للمنيو (تفضيل واجهة)
 */
export function setSelectedMenuCurrency(code: string): void {
  const norm = normalizeCurrencyCode(code);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SELECTED_CURRENCY_KEY, norm);
      window.dispatchEvent(new CustomEvent('menupro-currency-changed', { detail: { currency: norm } }));
    } catch {}
  }
}

/**
 * تنسيق السعر بالأرقام الإنجليزية (0-9) مع رمز العملة
 */
export function formatCurrencyPrice(amount: number, currencyCode: string = DEFAULT_MARKET_CURRENCY): string {
  const norm = normalizeCurrencyCode(currencyCode);
  const info = SUPPORTED_CURRENCIES[norm] || { symbol: norm };
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });

  return `${formatted} ${info.symbol}`;
}
