import React, { useState, Suspense, lazy } from 'react';
import { SiteSettings, MenuItem, Category, Order, CustomerReview, SpecialOffer } from '../types';
const QRMenuView = lazy(() => import('./QRMenuView').then((m) => ({ default: m.QRMenuView })));
import { BottomDock } from './BottomDock';
import { 
  Smartphone, Tablet, RefreshCw, ExternalLink, 
  CheckCircle2, Maximize2, Minimize2 
} from 'lucide-react';
import { AppLanguage } from '../utils/translations';

export interface LiveMenuPreviewProps {
  siteSettings: SiteSettings;
  menuItems: MenuItem[];
  categories: Category[];
  orders?: Order[];
  reviews?: CustomerReview[];
  offers?: SpecialOffer[];
  onNavigateView?: (view: string) => void;
  hideHeaderControls?: boolean;
  compactMode?: boolean;
  isSubscriptionActive?: boolean;
  subscriptionPlan?: 'trial' | 'monthly' | 'yearly';
  subscriptionEndDate?: string;
  printShopPaymentUrl?: string;
}

/**
 * LiveMenuPreview is a wrapper around the real customer QRMenuView component.
 * It embeds QRMenuView inside an interactive smartphone/tablet mockup frame for live admin previewing.
 */
export const LiveMenuPreview: React.FC<LiveMenuPreviewProps> = ({
  siteSettings,
  menuItems = [],
  categories = [],
  orders = [],
  reviews = [],
  offers = [],
  onNavigateView,
  hideHeaderControls = false,
  compactMode = false,
  isSubscriptionActive = true,
  subscriptionPlan = 'trial',
  subscriptionEndDate,
  printShopPaymentUrl,
}) => {
  const [deviceMode, setDeviceMode] = useState<'mobile' | 'tablet'>('mobile');
  const [previewKey, setPreviewKey] = useState(0);
  const [activeTab, setActiveTab] = useState<'menu' | 'offers' | 'info' | 'orders' | 'cart' | 'payment'>('menu');
  const [simulatedCart, setSimulatedCart] = useState<{ item: MenuItem; qty: number }[]>([]);
  const [simulatedTable, setSimulatedTable] = useState<string>('طاولة 1');
  const [currentLang, setCurrentLang] = useState<AppLanguage>('ar');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState<boolean>(!compactMode);

  const reloadPreview = () => {
    setPreviewKey(prev => prev + 1);
    setSimulatedCart([]);
    setSimulatedTable('طاولة 1');
    setActiveTab('menu');
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2200);
  };

  const handleAddToCart = (item: MenuItem) => {
    setSimulatedCart(prev => {
      const existing = prev.find(i => i.item.id === item.id);
      if (existing) {
        return prev.map(i => i.item.id === item.id ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { item, qty: 1 }];
    });
    showToast(`🛒 تمت إضافة (${item.name}) إلى سلة المعاينة!`);
  };

  const handleChangeQty = (itemId: number, delta: number) => {
    setSimulatedCart(prev => {
      return prev
        .map(i => {
          if (i.item.id === itemId) {
            const newQty = i.qty + delta;
            return newQty > 0 ? { ...i, qty: newQty } : null;
          }
          return i;
        })
        .filter(Boolean) as { item: MenuItem; qty: number }[];
    });
  };

  const currentBg = siteSettings?.aiThemeConfig?.backgroundColor || (siteSettings?.themeColor && siteSettings.themeColor.startsWith('#') ? siteSettings.themeColor : '#ffffff');

  return (
    <div className="w-full flex flex-col items-center font-cairo dir-rtl select-none">
      {/* Top Header Controls Bar */}
      {!hideHeaderControls && (
        <div className="w-full max-w-[340px] bg-slate-900 text-white border border-slate-800 px-3 py-2 rounded-2xl shadow-md flex items-center justify-between gap-2 text-xs mb-2.5">
          <div className="flex items-center gap-1.5 overflow-hidden">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block shrink-0" />
            <span className="font-black text-amber-300 text-[11px] truncate">
              {siteSettings?.brandName || 'محاكاة المنيو الحقيقي 100%'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Device Frame Switcher */}
            <div className="bg-slate-800 p-0.5 rounded-lg border border-slate-700 flex items-center">
              <button
                type="button"
                onClick={() => setDeviceMode('mobile')}
                className={`p-1 rounded text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                  deviceMode === 'mobile' ? 'bg-amber-400 text-slate-950 font-black shadow-xs' : 'text-slate-300 hover:text-white'
                }`}
                title="موبايل سمارت"
              >
                <Smartphone className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => setDeviceMode('tablet')}
                className={`p-1 rounded text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
                  deviceMode === 'tablet' ? 'bg-amber-400 text-slate-950 font-black shadow-xs' : 'text-slate-300 hover:text-white'
                }`}
                title="تابلت"
              >
                <Tablet className="w-3 h-3" />
              </button>
            </div>

            {/* Zoom / Compact Toggle */}
            <button
              type="button"
              onClick={() => setIsZoomed(!isZoomed)}
              className={`p-1 rounded-lg border transition cursor-pointer ${
                isZoomed 
                  ? 'bg-amber-400 text-slate-950 border-amber-300' 
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
              title={isZoomed ? 'تصغير الحجم (Compact)' : 'حجم 100%'}
            >
              {isZoomed ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </button>

            {/* Reload Preview */}
            <button
              type="button"
              onClick={reloadPreview}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              title="إعادة ضبط المعاينة"
            >
              <RefreshCw className="w-3 h-3" />
            </button>

            {onNavigateView && (
              <button
                type="button"
                onClick={() => onNavigateView('qr-menu')}
                className="p-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition cursor-pointer shadow-sm"
                title="فتح المنيو بالمتصفح"
              >
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Frame Container */}
      <div className="relative flex flex-col items-center justify-center">
        
        {/* Real-time Toast Feedback */}
        {toastMsg && (
          <div className="absolute top-2 z-50 bg-slate-900/95 border border-amber-400 text-amber-300 text-[10px] font-black px-3 py-1.5 rounded-xl shadow-2xl animate-bounce flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-amber-400" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Mobile Phone Mockup Container styled as a pristine iPhone frame */}
        <div 
          className="relative transition-all duration-300 origin-top flex items-center justify-center"
          style={{
            transform: compactMode ? 'scale(0.95)' : isZoomed ? 'scale(1)' : 'scale(0.95)',
          }}
        >
          <div 
            key={previewKey}
            className="w-[320px] h-[640px] rounded-[42px] border-[8px] border-slate-900 bg-white overflow-hidden shadow-[0_25px_60px_-15px_rgba(0,0,0,0.4)] flex flex-col relative transition-all duration-300"
          >
            {/* Top iOS Status Bar & Dynamic Island for Mobile */}
            <div className="w-full bg-black text-white px-5 pt-2 pb-1.5 flex items-center justify-between text-[9px] font-mono select-none shrink-0 z-40 border-b border-white/5 dir-ltr">
              {/* Time */}
              <span className="font-bold text-white pl-0.5 tracking-tight">9:41</span>

              {/* Dynamic Island */}
              <div className="w-18 h-4 bg-black rounded-full border border-slate-800/90 flex items-center justify-between px-1.5 shadow-lg">
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full bg-[#0a0e17] border border-slate-700/80 flex items-center justify-center relative shadow-inner">
                    <div className="w-0.5 h-0.5 rounded-full bg-indigo-500/60 ring-1 ring-cyan-400/40" />
                  </div>
                  <div className="w-1 h-1 rounded-full bg-[#121620] border border-slate-800" />
                </div>
                <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
              </div>

              {/* Status Indicators */}
              <div className="flex items-center gap-1 text-white pr-0.5">
                <span className="text-[7px] font-black text-slate-200">5G</span>
                <div className="flex items-center">
                  <div className="w-3.5 h-2 border border-slate-300 rounded-[2px] p-[0.5px] flex items-center bg-black/40">
                    <div className="w-full h-full bg-emerald-400 rounded-[1px]" />
                  </div>
                  <div className="w-0.5 h-0.5 bg-slate-300 rounded-r-xs -ml-[0.5px]" />
                </div>
              </div>
            </div>

            {/* Authentic Real QRMenuView Component Instance */}
            <div 
              className="w-full flex-1 overflow-hidden relative flex flex-col bg-[#fcfcfc]"
              style={{ backgroundColor: currentBg }}
            >
              {/* Scrollable menu content container */}
              <div className="w-full h-full overflow-y-auto no-scrollbar flex-1 flex flex-col">
                <Suspense
                  fallback={
                    <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-slate-400">
                      <div className="w-7 h-7 rounded-full border-2 border-slate-200 border-t-[#5A2D82] animate-spin" />
                      <span className="text-[11px] font-bold">جاري تجهيز المعاينة...</span>
                    </div>
                  }
                >
                  <QRMenuView
                    menuItems={menuItems}
                    categories={categories}
                    siteSettings={siteSettings}
                    selectedTable={simulatedTable}
                    onTableChange={setSimulatedTable}
                    cart={simulatedCart}
                    onAddToCart={handleAddToCart}
                    onChangeQty={handleChangeQty}
                    onConfirmOrder={() => showToast('✅ تم تجربة إرسال الطلب بنجاح!')}
                    onNavigateToInfo={() => setActiveTab('info')}
                    isCartOpen={activeTab === 'cart'}
                    onToggleCart={() => setActiveTab(prev => prev === 'cart' ? 'menu' : 'cart')}
                    onTriggerWaiterCall={(reason) => showToast(`🔔 تم نداء النادل (${reason || 'مساعدة'})!`)}
                    orders={orders}
                    reviews={reviews}
                    onAddReview={() => showToast('⭐ تم إضافة التقييم بنجاح!')}
                    offers={offers}
                    isMobileMockup={true}
                    hasQRTableContext={true}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    language={currentLang}
                    onLanguageChange={setCurrentLang}
                    isSubscriptionActive={isSubscriptionActive}
                    subscriptionPlan={subscriptionPlan}
                    subscriptionEndDate={subscriptionEndDate}
                    printShopPaymentUrl={printShopPaymentUrl}
                  />
                </Suspense>
              </div>

              {/* Real QRMenuView renders its own responsive bottom navigation dock seamlessly */}
            </div>

            {/* Home Indicator Bar */}
            <div className="w-full py-1 bg-black flex justify-center shrink-0 pointer-events-none">
              <div className="w-20 h-0.5 bg-white/60 rounded-full" />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
