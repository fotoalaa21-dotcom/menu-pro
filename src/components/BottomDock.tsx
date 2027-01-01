import React, { useState } from 'react';
import { ShoppingBasket, Info, Utensils, Bell, ChevronLeft, CheckCircle2 } from 'lucide-react';
import { SiteSettings } from '../types';
import { AppLanguage, t } from '../utils/translations';

interface BottomDockProps {
  currentView: string;
  activeTab?: string;
  onTabChange?: (tab: 'menu' | 'cart' | 'info' | 'orders' | 'payment' | 'offers') => void;
  onNavigate: (view: string) => void;
  onTriggerWaiterCall: () => void;
  onToggleCart: () => void;
  cartQty: number;
  cartTotal: number;
  siteSettings: SiteSettings;
  activeOrdersCount?: number;
  activeOrderPrepStatus?: string;
  hasQRTableContext?: boolean;
  selectedTable?: string;
  language?: AppLanguage;
  isEmbeddedInPreview?: boolean;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  currentView,
  activeTab = 'menu',
  onTabChange,
  onNavigate,
  onTriggerWaiterCall,
  cartQty,
  cartTotal,
  siteSettings,
  hasQRTableContext = false,
  language = 'ar',
  isEmbeddedInPreview = false,
}) => {
  const safeLang: AppLanguage = (language === 'en' || language === 'tr' || language === 'ar') ? language : 'ar';
  const [waiterToast, setWaiterToast] = useState(false);

  if (!isEmbeddedInPreview && !['qr-menu', 'restaurant-info'].includes(currentView)) {
    return null;
  }

  const handleTabClick = (tab: 'menu' | 'cart' | 'info' | 'orders' | 'payment' | 'offers') => {
    if (currentView !== 'qr-menu') {
      onNavigate('qr-menu');
    }
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  const showWaiterButton = hasQRTableContext || isEmbeddedInPreview;

  return (
    <div
      className={`z-40 pointer-events-none flex flex-col items-center px-3 max-w-lg mx-auto ${
        isEmbeddedInPreview
          ? 'absolute bottom-0 inset-x-0 w-full bg-gradient-to-t from-white via-white/95 to-transparent pt-3 pb-1.5'
          : 'fixed bottom-0 inset-x-0 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:pb-4'
      }`}
    >
      {/* Toast Notification for Waiter Call */}
      {waiterToast && (
        <div className="pointer-events-auto mb-2 bg-slate-900 text-amber-300 font-bold text-xs px-4 py-2.5 rounded-2xl shadow-2xl border border-amber-400/50 flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>
            {safeLang === 'tr' ? 'Garson çağrısı iletildi!' : safeLang === 'en' ? 'Waiter request sent!' : 'تم إرسال تنبيه النادل بنجاح!'}
          </span>
        </div>
      )}

      {/* Quick Floating Cart Checkout Banner */}
      {cartQty > 0 && activeTab !== 'cart' && (
        <div className="pointer-events-auto w-full mb-2 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-2.5 sm:p-3 shadow-2xl border border-indigo-500/30 flex items-center justify-between gap-2 animate-slideUp">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 font-black flex items-center justify-center shrink-0">
              <ShoppingBasket className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xs text-white truncate tabular-nums">
                  {cartQty} {safeLang === 'tr' ? 'ürün sepette' : safeLang === 'en' ? 'items in cart' : 'أصناف في قائمة طلباتي'}
                </span>
                <span className="bg-white/10 text-amber-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-white/15 tabular-nums">
                  <bdi dir="ltr">{cartTotal.toFixed(2)} {siteSettings.currency}</bdi>
                </span>
              </div>
              <p className="text-[10px] text-slate-200 truncate font-medium mt-0.5">
                {safeLang === 'tr' ? 'Siparişi tamamlamak için tıklayın' : safeLang === 'en' ? 'Tap to view and checkout' : 'انقر هنا لإكمال الطلب وتأكيد الاستلام'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleTabClick('cart')}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3.5 py-2 min-h-[40px] rounded-xl transition shadow-md flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <span>{t('checkout', safeLang)}</span>
            <ChevronLeft className="w-4 h-4 stroke-[2.6] ltr:rotate-180" />
          </button>
        </div>
      )}

      {/* Main Floating Caramel-Gold Notched Dock */}
      <div className="pointer-events-auto w-full max-w-md h-[68px] select-none flex items-center justify-around px-2 relative font-cairo">
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_-6px_20px_rgba(126,52,27,0.22)]"
          viewBox="0 0 390 70"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="menuproCaramelDock" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E5BC85" />
              <stop offset="55%" stopColor="#DAAC74" />
              <stop offset="100%" stopColor="#BF8D52" />
            </linearGradient>
          </defs>
          {showWaiterButton ? (
            <path
              d="M 0,24 C 0,10 11,0 25,0 L 142,0 C 160,0 168,14 174,23 C 181,35 187,41 195,41 C 203,41 209,35 216,23 C 222,14 230,0 248,0 L 365,0 C 379,0 390,10 390,24 L 390,70 L 0,70 Z"
              fill="url(#menuproCaramelDock)"
              stroke="#9C6934"
              strokeWidth="1"
            />
          ) : (
            <path
              d="M 0,24 C 0,10 11,0 25,0 L 365,0 C 379,0 390,10 390,24 L 390,70 L 0,70 Z"
              fill="url(#menuproCaramelDock)"
              stroke="#9C6934"
              strokeWidth="1"
            />
          )}
        </svg>

        {/* 1. Menu / Home */}
        <button
          type="button"
          onClick={() => handleTabClick('menu')}
          className="relative z-10 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer transition active:scale-90"
          title={safeLang === 'tr' ? 'Ana Sayfa' : safeLang === 'en' ? 'Home' : 'الرئيسية'}
          aria-label={safeLang === 'tr' ? 'Ana Sayfa' : safeLang === 'en' ? 'Home' : 'الرئيسية'}
        >
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center transition ${
              activeTab === 'menu' && currentView === 'qr-menu'
                ? 'bg-[#7E341B] text-[#FFFBEB] shadow-md'
                : 'text-[#5A2411] hover:text-[#3A1407] hover:bg-white/25'
            }`}
          >
            <Utensils className="w-5 h-5 stroke-[2.2]" />
          </div>
        </button>

        {/* 2. Offers */}
        <button
          type="button"
          onClick={() => handleTabClick('offers')}
          className="relative z-10 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer transition active:scale-90"
          title={safeLang === 'tr' ? 'Fırsatlar' : safeLang === 'en' ? 'Offers' : 'العروض الخاصة'}
          aria-label={safeLang === 'tr' ? 'Fırsatlar' : safeLang === 'en' ? 'Offers' : 'العروض الخاصة'}
        >
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center font-black transition ${
              activeTab === 'offers'
                ? 'bg-[#7E341B] text-[#FFFBEB] shadow-md'
                : 'text-[#5A2411] hover:text-[#3A1407] hover:bg-white/25'
            }`}
          >
            <span className="text-lg font-black leading-none">%</span>
          </div>
        </button>

        {/* 3. Center Waiter Call Action Button (only when seated at a QR table or preview) */}
        {showWaiterButton && (
          <div className="relative -top-4 z-20 flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                onTriggerWaiterCall();
                setWaiterToast(true);
                setTimeout(() => setWaiterToast(false), 2500);
              }}
              className="w-[54px] h-[54px] rounded-full bg-[#7E341B] hover:bg-[#612510] text-[#FFFBEB] flex items-center justify-center shadow-[0_8px_20px_rgba(126,52,27,0.4)] border-[3px] border-[#F8E2BF] active:scale-90 transition transform cursor-pointer"
              title={safeLang === 'tr' ? 'Garson Çağır' : safeLang === 'en' ? 'Call Waiter' : 'استدعاء النادل'}
              aria-label={safeLang === 'tr' ? 'Garson Çağır' : safeLang === 'en' ? 'Call Waiter' : 'استدعاء النادل'}
            >
              <Bell className="w-6 h-6 stroke-[2.2]" />
            </button>
          </div>
        )}

        {/* 4. Cart */}
        <button
          type="button"
          onClick={() => handleTabClick('cart')}
          className="relative z-10 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer transition active:scale-90"
          title={safeLang === 'tr' ? 'Sepetim' : safeLang === 'en' ? 'Cart' : 'السلة'}
          aria-label={safeLang === 'tr' ? 'Sepetim' : safeLang === 'en' ? 'Cart' : 'السلة'}
        >
          <div
            className={`relative w-11 h-11 rounded-full flex items-center justify-center transition ${
              activeTab === 'cart'
                ? 'bg-[#7E341B] text-[#FFFBEB] shadow-md'
                : 'text-[#5A2411] hover:text-[#3A1407] hover:bg-white/25'
            }`}
          >
            <ShoppingBasket className="w-5 h-5 stroke-[2.2]" />
            {cartQty > 0 && (
              <span className="absolute -top-0.5 -end-0.5 bg-emerald-600 text-white text-[9px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border border-white tabular-nums">
                {cartQty}
              </span>
            )}
          </div>
        </button>

        {/* 5. Restaurant Info */}
        <button
          type="button"
          onClick={() => handleTabClick('info')}
          className="relative z-10 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer transition active:scale-90"
          title={t('about', safeLang)}
          aria-label={t('about', safeLang)}
        >
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center transition ${
              activeTab === 'info' || currentView === 'restaurant-info'
                ? 'bg-[#7E341B] text-[#FFFBEB] shadow-md'
                : 'text-[#5A2411] hover:text-[#3A1407] hover:bg-white/25'
            }`}
          >
            <Info className="w-5 h-5 stroke-[2.2]" />
          </div>
        </button>
      </div>
    </div>
  );
};
