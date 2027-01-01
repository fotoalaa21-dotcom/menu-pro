import React, { useState, useEffect, useRef } from 'react';
import { 
  SUPPORTED_CURRENCIES, 
  ExchangeRatesData, 
  getLiveExchangeRates, 
  getSelectedMenuCurrency, 
  setSelectedMenuCurrency, 
  normalizeCurrencyCode 
} from '../lib/currencyService';
import { ChevronDown, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { formatTime } from '../utils/formatters';

interface CurrencySwitcherProps {
  variant?: 'menu-header' | 'admin-card' | 'compact-pill';
  onCurrencyChange?: (newCurrency: string) => void;
  className?: string;
}

export const CurrencySwitcher: React.FC<CurrencySwitcherProps> = ({
  variant = 'menu-header',
  onCurrencyChange,
  className = '',
}) => {
  const [selectedCurrency, setSelectedCurrency] = useState<string>(() => getSelectedMenuCurrency());
  const [ratesData, setRatesData] = useState<ExchangeRatesData | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load live rates on mount
  useEffect(() => {
    let isMounted = true;
    getLiveExchangeRates().then((data) => {
      if (isMounted) setRatesData(data);
    });

    const handleExternalChange = (e: any) => {
      if (e?.detail?.currency) {
        setSelectedCurrency(e.detail.currency);
      }
    };
    window.addEventListener('menupro-currency-changed', handleExternalChange);

    return () => {
      isMounted = false;
      window.removeEventListener('menupro-currency-changed', handleExternalChange);
    };
  }, []);

  // Handle outside click to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSelect = (code: string) => {
    const norm = normalizeCurrencyCode(code);
    setSelectedCurrency(norm);
    setSelectedMenuCurrency(norm);
    setIsOpen(false);
    if (onCurrencyChange) onCurrencyChange(norm);
  };

  const handleRefresh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsRefreshing(true);
    const updated = await getLiveExchangeRates(true);
    setRatesData(updated);
    setIsRefreshing(false);
  };

  const activeInfo = SUPPORTED_CURRENCIES[selectedCurrency] || SUPPORTED_CURRENCIES['USD'];

  // Admin Card Variant (detailed view for Settings / SaaS Admin)
  if (variant === 'admin-card') {
    return (
      <div className={`bg-slate-900 border border-slate-800 rounded-3xl p-5 text-white space-y-4 shadow-xl ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center text-xl font-black">
              💱
            </div>
            <div>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <span>أسعار الصرف الحية للعملات</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{ratesData?.isLive ? 'الموقع الرئيسي متزامن' : 'محدث تلقائياً'}</span>
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                متزامن 100% مع الموقع الرئيسي لمنصة Menu Pro (تسعير السوق بالدولار USD — كاش 15 دقيقة).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
            title="تحديث أسعار الصرف الآن"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
          </button>
        </div>

        {/* Live Rates Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          {Object.entries(SUPPORTED_CURRENCIES).map(([code, info]) => {
            const isPrimaryMarket = code === 'USD';
            const rateVal = ratesData?.rates?.[code] || 1;
            const tryPerUnit = ratesData?.tryPerUnit?.[code] || (rateVal > 0 ? Number((1 / rateVal).toFixed(2)) : '-');
            const isSelected = selectedCurrency === code;
            const rateLabel = isPrimaryMarket
              ? `العملة الأساسية (1 $ = ${ratesData?.usdToTry ?? tryPerUnit} ₺)`
              : code === 'TRY'
              ? 'تسوية محلية (1.00 ₺)'
              : code === 'SYP'
              ? `1 ₺ = ${ratesData?.tryToSyp ?? rateVal} ل.س`
              : `1 ${code} = ${tryPerUnit} ₺`;

            return (
              <button
                key={code}
                type="button"
                onClick={() => handleSelect(code)}
                className={`p-3 rounded-2xl border text-start transition cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500/15 border-amber-500/50 ring-1 ring-amber-500/30'
                    : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-base">{info.flag}</span>
                  <span className="text-xs font-mono font-black text-amber-300">{info.symbol}</span>
                </div>
                <div className="font-bold text-xs text-white truncate">{info.nameAr}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">
                  <bdi dir="ltr">{rateLabel}</bdi>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800">
          <span>العملة المعتمدة الحالية للمنيو: <strong className="text-amber-400">{activeInfo.nameAr} ({activeInfo.symbol})</strong></span>
          <span>آخر تحديث: {ratesData?.lastUpdated ? formatTime(ratesData.lastUpdated, 'ar') : 'لحظي'}</span>
        </div>
      </div>
    );
  }

  // Menu Header Capsule Button Variant (Elegant, compact pill)
  return (
    <div className={`relative inline-block ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="bg-[#F8F3ED] hover:bg-white text-stone-800 font-black px-2.5 py-1.5 rounded-full flex items-center gap-1.5 text-[11px] sm:text-xs shadow-sm border border-amber-900/15 transition cursor-pointer active:scale-95"
        title="تغيير عملة عرض الأسعار في المنيو (أسعار الصرف اللحظية)"
        aria-label="تغيير العملة"
      >
        <ChevronDown className="w-2.5 h-2.5 text-stone-500" />
        <span className="font-mono font-black">{activeInfo.symbol}</span>
        <span className="tracking-wide font-black text-[10px]">{activeInfo.code}</span>
        <span className="text-xs">{activeInfo.flag}</span>
      </button>

      {isOpen && (
        <div className="absolute end-0 mt-2 w-56 bg-white border border-[#e7dfd5] rounded-2xl shadow-2xl p-2 z-50 animate-fadeIn space-y-1 text-[#1c1917] font-cairo">
          <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between text-[11px]">
            <span className="font-black text-slate-800 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-amber-600" />
              <span>عملة عرض الأسعار</span>
            </span>
            <span className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-md font-bold">
              صرف لحظي 🟢
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-1 py-1">
            {Object.entries(SUPPORTED_CURRENCIES).map(([code, info]) => {
              const isSelected = selectedCurrency === code;
              const rateVal = ratesData?.rates?.[code] || 1;
              const tryPerUnit = ratesData?.tryPerUnit?.[code] || (rateVal > 0 ? Number((1 / rateVal).toFixed(2)) : '-');

              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSelect(code)}
                  className={`w-full px-2.5 py-2 rounded-xl text-xs transition flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-[#782f16] text-white font-black shadow-xs'
                      : 'text-[#1c1917] hover:bg-[#f2ece2] font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{info.flag}</span>
                    <div className="text-start">
                      <div className="leading-tight">{info.nameAr}</div>
                      <div className={`text-[9px] font-mono leading-none ${isSelected ? 'text-amber-200' : 'text-slate-400'}`}>
                        {code === 'USD'
                          ? `العملة الأساسية (1 $ ≈ ${ratesData?.usdToTry ?? tryPerUnit} ₺)`
                          : code === 'TRY'
                          ? 'الليرة التركية (تسوية)'
                          : code === 'SYP'
                          ? `1 ₺ = ${ratesData?.tryToSyp ?? rateVal} ل.س`
                          : `1 ${code} ≈ ${tryPerUnit} ₺`}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-black text-xs">{info.symbol}</span>
                </button>
              );
            })}
          </div>

          <div className="p-1.5 bg-amber-50/60 rounded-xl text-[9.5px] text-amber-900 border border-amber-200/40 text-center">
            <span>✨ يتم تحويل الأسعار تلقائياً بأسعار الصرف الحية</span>
          </div>
        </div>
      )}
    </div>
  );
};
