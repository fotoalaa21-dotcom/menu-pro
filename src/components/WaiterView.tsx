import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { MenuItem, Order, WaiterCall, SiteSettings } from '../types';
import { 
  Smartphone, RotateCw, Bell, Plus, Search, Send, X, Utensils, 
  CheckCircle2, ChevronDown, ChevronUp, Clock, Trash2, CreditCard,
  MapPin, LayoutGrid, Volume2, Sparkles, Check, Coffee, ShoppingCart, LogOut
} from 'lucide-react';
import { useOperationalTheme } from '../context/OperationalThemeContext';
import { soundEngine } from '../lib/soundEffects';
import { SafeImage } from './SafeImage';

interface WaiterViewProps {
  orders: Order[];
  menuItems: MenuItem[];
  waiterCalls: WaiterCall[];
  siteSettings: SiteSettings;
  onResolveCall: (table: string) => void;
  onSubmitWaiterOrder: (tableName: string, items: { name: string; qty: number; price: number; category?: string }[]) => void;
  onRemoveOrderItemFromTable?: (orderId: string, itemName: string) => void;
  onUpdateOrderStatus?: (orderId: string, status: 'preparing' | 'ready' | 'served' | 'delivered') => void;
  onPayAndCloseWaiterOrder?: (orderId: string, paymentMethod: string, shouldPrint?: boolean) => void;
  onPrintReceipt?: (order: Order) => void;
  onRefreshTables: (options?: { silent?: boolean }) => void;
  onNavigateView?: (view: any) => void;
  onLogout?: () => void;
}

export const WaiterView: React.FC<WaiterViewProps> = ({
  orders = [],
  menuItems = [],
  waiterCalls = [],
  siteSettings,
  onResolveCall,
  onSubmitWaiterOrder,
  onRemoveOrderItemFromTable,
  onUpdateOrderStatus,
  onPayAndCloseWaiterOrder,
  onPrintReceipt,
  onRefreshTables,
  onNavigateView,
  onLogout,
}) => {
  const { theme, orientation } = useOperationalTheme();

  const handleExitWaiter = () => {
    if (onLogout) {
      onLogout();
    } else if (onNavigateView) {
      onNavigateView('admin');
    } else if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };
  const [selectedTableModal, setSelectedTableModal] = useState<string | null>(null);
  const [expandedTable, setExpandedTable] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [isWaiterCartDrawerOpen, setIsWaiterCartDrawerOpen] = useState<boolean>(false);
  const [waiterCart, setWaiterCart] = useState<{ item: MenuItem; qty: number }[]>([]);
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<'نقداً' | 'بطاقة بنكية' | 'دفع إلكتروني'>('نقداً');

  // Visual Layout & Haptic Alert State
  const [viewMode, setViewMode] = useState<'visual_map' | 'cards'>('visual_map');
  const [selectedZone, setSelectedZone] = useState<'all' | 'indoor' | 'terrace' | 'vip'>('all');
  const [readyAlertBanner, setReadyAlertBanner] = useState<{ table: string; orderId: string } | null>(null);
  const [isControlDrawerOpen, setIsControlDrawerOpen] = useState<boolean>(false);
  const prevReadyOrderIdsRef = useRef<Set<string>>(new Set());

  // Visual banner & haptic feedback when Kitchen marks order 'ready' (Silent in background)
  useEffect(() => {
    const readyOrders = (orders || []).filter(o => o?.status === 'ready');
    const newlyReady = readyOrders.filter(o => !prevReadyOrderIdsRef.current.has(o.id));

    if (newlyReady.length > 0) {
      const latest = newlyReady[newlyReady.length - 1];
      setReadyAlertBanner({ table: latest.table, orderId: latest.id });

      // Haptic Vibration feedback (supported on mobile/tablet) without intrusive audio sounds
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([250, 100, 250, 100, 400]);
        } catch {}
      }
    }

    prevReadyOrderIdsRef.current = new Set(readyOrders.map(o => o.id));
  }, [orders]);

  const handleTestHapticAlert = () => {
    soundEngine.playOrderReadySound();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([250, 100, 250, 100, 400]);
      } catch {}
    }
    setReadyAlertBanner({ table: 'طاولة 5 (تجربة)', orderId: 'TEST-DEMO' });
  };

  const getTableZone = (tableName: string | number): 'indoor' | 'terrace' | 'vip' => {
    const str = String(tableName || '');
    const match = str.match(/\d+/);
    const num = match ? parseInt(match[0], 10) : 1;
    if (num <= 12) return 'indoor';
    if (num <= 18) return 'terrace';
    return 'vip';
  };

  const totalTableCount = siteSettings?.totalTables || 25;
  const tables = Array.from({ length: totalTableCount }, (_, i) => `طاولة ${i + 1}`);

  // Dynamic Categories extracted from menuItems
  const categories = ['الكل', ...Array.from(new Set((menuItems || []).map(i => i.category || 'عام').filter(Boolean)))];

  const getCategoryIcon = (cat: string) => {
    const c = String(cat || '');
    if (c === 'الكل') return '🍽️';
    if (c.includes('مشاو') || c.includes('لحم') || c.includes('كباب') || c.includes('ستيك')) return '🥩';
    if (c.includes('شاورما') || c.includes('ساندويش') || c.includes('ساندوتش')) return '🌯';
    if (c.includes('برغر') || c.includes('برجر')) return '🍔';
    if (c.includes('بيتزا') || c.includes('معجنات') || c.includes('فطائر')) return '🍕';
    if (c.includes('مشروب') || c.includes('عصير') || c.includes('بارد') || c.includes('كوكتيل')) return '🍹';
    if (c.includes('ساخن') || c.includes('قهوة') || c.includes('شاي')) return '☕';
    if (c.includes('مقبل') || c.includes('سلط') || c.includes('شوربة')) return '🥗';
    if (c.includes('حلى') || c.includes('حلو') || c.includes('كيك') || c.includes('كريب')) return '🍰';
    if (c.includes('فطور') || c.includes('صباح')) return '🍳';
    if (c.includes('دجاج') || c.includes('بروستد') || c.includes('كرسبي')) return '🍗';
    if (c.includes('وجب') || c.includes('طبق')) return '🍱';
    return '🍴';
  };

  const filteredItems = (menuItems || []).filter(i => {
    const nameStr = String(i?.name || '').toLowerCase();
    const descStr = String(i?.desc || '').toLowerCase();
    const q = searchQuery.toLowerCase();
    const matchesSearch = nameStr.includes(q) || descStr.includes(q);
    const matchesCat = selectedCategory === 'الكل' || i?.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const isMatchingTable = (orderTable?: string | number, currentTable?: string | number): boolean => {
    if (!orderTable || !currentTable) return false;
    const cleanOrder = String(orderTable).trim().toLowerCase();
    const cleanCurrent = String(currentTable).trim().toLowerCase();
    if (cleanOrder === cleanCurrent) return true;

    const numOrder = cleanOrder.match(/\d+/);
    const numCurrent = cleanCurrent.match(/\d+/);
    if (numOrder && numCurrent && numOrder[0] === numCurrent[0]) {
      const isOrderDelivery = cleanOrder.includes('توصيل') || cleanOrder.includes('delivery') || cleanOrder.includes('سفري') || cleanOrder.includes('takeaway');
      const isCurrentDelivery = cleanCurrent.includes('توصيل') || cleanCurrent.includes('delivery') || cleanCurrent.includes('سفري') || cleanCurrent.includes('takeaway');
      if (isOrderDelivery === isCurrentDelivery) {
        return true;
      }
    }
    return false;
  };

  const getTableOrders = (tableName: string): Order[] => {
    return (orders || []).filter(o => 
      o?.status !== 'delivered' && 
      (o?.type === 'صالة' || !o?.type || (o?.type as string) === 'dinein') && 
      isMatchingTable(o?.table, tableName)
    );
  };

  const occupiedTables = useMemo(() => {
    return tables.filter(t => getTableOrders(t).length > 0);
  }, [tables, orders]);

  const activeUnpaidOrders = (orders || []).filter(o => o?.status !== 'delivered' && (o?.type === 'صالة' || !o?.type || (o?.type as string) === 'dinein'));
  const totalUnpaidAmount = (activeUnpaidOrders || []).reduce((sum, o) => sum + (o?.total || 0), 0);

  const handleOpenOrderModal = (tableName: string) => {
    setSelectedTableModal(tableName);
    setWaiterCart([]);
    setSearchQuery('');
    setSelectedCategory('الكل');
    setIsWaiterCartDrawerOpen(false);
  };

  const handleAddToCart = (item: MenuItem) => {
    setWaiterCart(prev => {
      const found = prev.find(p => p?.item?.id === item.id);
      if (found) {
        return prev.map(p => p?.item?.id === item.id ? { ...p, qty: (p.qty || 1) + 1 } : p);
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const handleRemoveFromWaiterCart = (itemId: number) => {
    setWaiterCart(prev => prev.filter(p => p?.item?.id !== itemId));
  };

  const handleSubmitModalOrder = () => {
    if (!selectedTableModal || waiterCart.length === 0) return;
    const items = (waiterCart || []).map(c => ({
      name: c?.item?.name || 'صنف',
      qty: c?.qty || 1,
      price: c?.item?.price || 0,
      category: c?.item?.category
    }));
    onSubmitWaiterOrder(selectedTableModal, items);
    setSelectedTableModal(null);
    setIsWaiterCartDrawerOpen(false);
    setWaiterCart([]);
  };

  const cartCount = (waiterCart || []).reduce((sum, c) => sum + (c?.qty || 0), 0);
  const cartSubtotal = (waiterCart || []).reduce((sum, c) => sum + ((c?.item?.price || 0) * (c?.qty || 0)), 0);

  return (
    <div className={`space-y-4 max-w-full ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
      {/* Header Banner */}
      <div className={`border p-4 rounded-2xl shadow-sm flex flex-wrap justify-between items-center gap-3 transition-colors ${
        theme === 'light'
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-slate-900 border-slate-800 text-white shadow-lg'
      }`}>
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-500 flex items-center justify-center text-lg sm:text-xl font-black shrink-0">
            📱
          </div>
          <div>
            <h2 className={`text-base sm:text-lg font-extrabold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
              لوحة وتابلت النادل والخدمة
            </h2>
          </div>
        </div>
        
        {/* Actions & Side Drawer Trigger */}
        <div className="flex items-center gap-2 flex-wrap">

          {/* Quick Zone Filter Pills */}
          <div className={`hidden md:flex items-center gap-1 p-1 rounded-2xl border ${
            theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-slate-800/80 border-slate-700'
          }`}>
            {[
              { id: 'all', label: 'الكل' },
              { id: 'indoor', label: 'الرئيسية 🏠' },
              { id: 'terrace', label: 'التراس 🌿' },
              { id: 'vip', label: 'VIP 👨‍👩‍👧' },
            ].map(z => (
              <button
                key={z.id}
                type="button"
                onClick={() => setSelectedZone(z.id as any)}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedZone === z.id
                    ? 'bg-amber-400 text-slate-950 font-black'
                    : theme === 'light'
                    ? 'text-slate-700 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                {z.label}
              </button>
            ))}
          </div>

          {/* Quick View Mode Switcher */}
          <div className={`flex items-center gap-1 p-1 rounded-2xl border ${
            theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-slate-800/80 border-slate-700'
          }`}>
            <button
              type="button"
              onClick={() => setViewMode('visual_map')}
              className={`p-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                viewMode === 'visual_map'
                  ? 'bg-amber-400 text-slate-950'
                  : theme === 'light'
                  ? 'text-slate-700 hover:text-slate-900 hover:bg-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
              title="خريطة الصالة"
            >
              <MapPin className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-amber-400 text-slate-950'
                  : theme === 'light'
                  ? 'text-slate-700 hover:text-slate-900 hover:bg-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
              title="شبكة البطاقات"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <div className={`px-3 py-1.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 border ${
            theme === 'light'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-rose-950/60 border-rose-800/80 text-rose-300'
          }`}>
            <CreditCard className="w-4 h-4 text-rose-500" />
            <span>مشغولة: <strong className="font-black font-mono">{occupiedTables.length}</strong></span>
          </div>

          <button 
            onClick={() => onRefreshTables()} 
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 transition shadow-xs cursor-pointer ${
              theme === 'light'
                ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200'
                : 'bg-white hover:bg-slate-700 text-slate-800 border-slate-700'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5 text-amber-500" />
            <span>تحديث</span>
          </button>

          {/* 🚪 زر الخروج دائماً آخر عنصر في الطرف النهائي للشريط */}
          <button
            id="btn-waiter-exit"
            type="button"
            onClick={handleExitWaiter}
            className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs p-1.5 sm:p-2 rounded-xl shadow-md flex items-center justify-center transition active:scale-95 cursor-pointer border border-rose-400/40 shrink-0"
            title="الخروج من شاشة النادل والرجوع إلى لوحة التحكم"
            aria-label="الخروج من شاشة النادل وتسجيل الخروج"
          >
            <LogOut className="w-4 h-4 stroke-[2.5] shrink-0" />
          </button>
        </div>
      </div>

      {/* Instant Kitchen Ready Alert Banner with Haptic & Audio indicator */}
      {readyAlertBanner && (
        <div className="bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 text-white p-3.5 sm:p-4 rounded-3xl shadow-xl flex items-center justify-between gap-3 border-2 border-emerald-300 animate-bounce">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-xl shadow-inner shrink-0">
              🔔
            </div>
            <div>
              <h4 className="font-black text-sm flex items-center gap-2 flex-wrap">
                <span>تنبيه المطبخ العاجل للنادل:</span>
                <span className="bg-white text-slate-950 font-black px-2.5 py-0.5 rounded-full text-xs shadow-xs">
                  {readyAlertBanner.table}
                </span>
                <span className="text-[10px] bg-emerald-950/50 px-2 py-0.5 rounded-full">اهتزاز + رنين 🔊</span>
              </h4>
              <p className="text-xs text-emerald-100 mt-0.5">
                قام المطبخ بالانتهاء من تحضير الأطباق، يرجى استلام الصينية وتقديمها لطاولة الزبون فوراً.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                const rOrder = orders.find(o => o.table === readyAlertBanner.table && o.status !== 'delivered');
                if (rOrder && onUpdateOrderStatus) {
                  onUpdateOrderStatus(rOrder.id, 'served');
                }
                setReadyAlertBanner(null);
              }}
              className="bg-white hover:bg-emerald-50 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4 text-emerald-700" />
              <span>استلمت وأوصلت للزبون 🍽️</span>
            </button>
            <button
              onClick={() => setReadyAlertBanner(null)}
              className="p-1.5 hover:bg-white/20 rounded-full text-white/80 hover:text-white"
              title="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Visual map view */}

      {/* ========================================================================= */}
      {/* 1. VISUAL FLOOR MAP VIEW (خريطة الصالة التفاعلية) */}
      {/* ========================================================================= */}
      {viewMode === 'visual_map' && (
        <div className="space-y-6">
          {/* Zone 1: Indoor Main Hall */}
          {(selectedZone === 'all' || selectedZone === 'indoor') && (
            <div className={`p-5 rounded-3xl border space-y-4 shadow-sm relative overflow-hidden ${
              theme === 'light' ? 'bg-white border-slate-200' : 'bg-white/95 border-slate-800'
            }`}>
              <div className="flex justify-between items-center border-b pb-2.5 border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center text-base">
                    🏠
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-slate-900 dark:text-white">الصالة الداخلية الرئيسية (Indoor Hall)</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-600">طاولات داخلية مجهزة بنظام تكييف وموسيقى هادئة</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-600">
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-white border border-slate-200 dark:border-slate-700">🚪 المدخل الرئيسي</span>
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-white border border-slate-200 dark:border-slate-700">🍳 شباك المطبخ</span>
                </div>
              </div>

              {/* Indoor Visual Tables Layout */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-6 justify-items-center py-2">
                {tables.filter(t => getTableZone(t) === 'indoor').map(t => {
                  const hasCall = waiterCalls.some(c => isMatchingTable(c.table, t));
                  const tableOrders = getTableOrders(t);
                  const activeOrder = tableOrders[0] || null;
                  const isBusy = tableOrders.length > 0;
                  const isReady = tableOrders.some(o => o.status === 'ready');
                  const isServed = tableOrders.length > 0 && tableOrders.every(o => o.status === 'served');
                  const tableTotal = tableOrders.reduce((sum, o) => sum + (o.total || 0), 0);
                  const tableItemsCount = tableOrders.reduce((sum, o) => sum + (o.items?.reduce((s, i) => s + (i.qty || 1), 0) || 0), 0);

                  let borderClass = theme === 'light' ? 'border-slate-300 bg-white' : 'border-slate-800 bg-white';
                  let badgeClass = 'bg-slate-200 text-slate-700';

                  if (hasCall) {
                    borderClass = 'border-amber-500 ring-4 ring-amber-400/40 bg-amber-500/15 animate-pulse';
                    badgeClass = 'bg-amber-500 text-slate-950 font-black animate-bounce';
                  } else if (isReady) {
                    borderClass = 'border-emerald-500 ring-4 ring-emerald-400/50 bg-emerald-500/15 animate-pulse';
                    badgeClass = 'bg-emerald-600 text-white font-black animate-pulse';
                  } else if (isServed) {
                    borderClass = theme === 'light' ? 'border-indigo-300 bg-indigo-50/40' : 'border-indigo-800 bg-indigo-950/40';
                    badgeClass = 'bg-indigo-600 text-white';
                  } else if (isBusy) {
                    borderClass = theme === 'light' ? 'border-rose-300 bg-rose-50/40' : 'border-rose-900/80 bg-rose-950/40';
                    badgeClass = 'bg-rose-600 text-white';
                  } else {
                    borderClass = theme === 'light' ? 'border-emerald-200 hover:border-emerald-400 bg-emerald-50/20' : 'border-slate-800 hover:border-emerald-500/40 bg-white/60';
                    badgeClass = 'bg-emerald-600/20 text-emerald-600 border border-emerald-500/30';
                  }

                  return (
                    <div key={t} className="flex flex-col items-center group relative p-1">
                      {/* Top Chairs */}
                      <div className="flex gap-2 mb-1">
                        <div className={`w-6 h-2 rounded-t-sm border transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-slate-400/40 border-slate-400/60'}`} />
                        <div className={`w-6 h-2 rounded-t-sm border transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-slate-400/40 border-slate-400/60'}`} />
                      </div>

                      {/* Main Table Body */}
                      <div 
                        onClick={() => {
                          if (isBusy) {
                            setExpandedTable(expandedTable === t ? null : t);
                          } else {
                            handleOpenOrderModal(t);
                          }
                        }}
                        className={`w-28 sm:w-32 h-28 sm:h-32 rounded-3xl border-2 p-2.5 flex flex-col justify-between items-center text-center transition cursor-pointer shadow-md active:scale-95 ${borderClass}`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-black">{t}</span>
                          <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${badgeClass}`}>
                            {hasCall ? '🔔 نداء' : isReady ? '🍳 جاهز' : isServed ? '🍽️ متناول' : isBusy ? '💳 مشغول' : 'فارغ'}
                          </span>
                        </div>

                        {/* Center icon / bill info */}
                        <div className="my-auto space-y-0.5">
                          {isBusy ? (
                            <div className="space-y-0.5">
                              <div className="text-[11px] font-black text-amber-500 font-mono">
                                {tableTotal.toFixed(2)} {siteSettings.currency}
                              </div>
                              <div className="text-[9px] text-slate-600">
                                {tableItemsCount} أطباق
                              </div>
                            </div>
                          ) : (
                            <div className="text-xl opacity-60">🪑</div>
                          )}
                        </div>

                        {/* Quick Table Actions */}
                        <div className="w-full flex items-center justify-center gap-1 pt-1 border-t border-slate-500/20" onClick={e => e.stopPropagation()}>
                          {isBusy && activeOrder ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayingOrder({
                                    ...activeOrder,
                                    total: tableTotal,
                                    items: tableOrders.flatMap(o => o.items || [])
                                  });
                                  setSelectedPayMethod('نقداً');
                                }}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[9px] px-1.5 py-0.8 rounded-md transition shadow-xs cursor-pointer"
                                title="قبول الدفع"
                              >
                                دفع 💳
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenOrderModal(t)}
                                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[9px] px-1.5 py-0.8 rounded-md transition shadow-xs cursor-pointer"
                                title="إضافة طبق"
                              >
                                + طبق
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenOrderModal(t)}
                              className="w-full bg-white hover:bg-indigo-600 text-slate-800 hover:text-white font-bold text-[9px] py-1 rounded-lg transition cursor-pointer"
                            >
                              + فتح طلب
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Bottom Chairs */}
                      <div className="flex gap-2 mt-1">
                        <div className={`w-6 h-2 rounded-b-sm border transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-slate-400/40 border-slate-400/60'}`} />
                        <div className={`w-6 h-2 rounded-b-sm border transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-slate-400/40 border-slate-400/60'}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Zone 2: Outdoor Terrace */}
          {(selectedZone === 'all' || selectedZone === 'terrace') && (
            <div className={`p-5 rounded-3xl border space-y-4 shadow-sm relative overflow-hidden ${
              theme === 'light' ? 'bg-emerald-50/20 border-emerald-200' : 'bg-white/95 border-emerald-950/60'
            }`}>
              <div className="flex justify-between items-center border-b pb-2.5 border-emerald-200 dark:border-emerald-900/40">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center text-base">
                    🌿
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-slate-900 dark:text-white">التراس والجلسات الخارجية (Outdoor Terrace)</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-600">جلسات خارجية في الهواء الطلق مع إطلالة ومظلات شمسية</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-emerald-600 dark:text-emerald-400">
                  <span>⛱️ مظلات شمسية</span>
                  <span>🪴 نباتات زينة</span>
                </div>
              </div>

              {/* Terrace Visual Tables Layout */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6 justify-items-center py-2">
                {tables.filter(t => getTableZone(t) === 'terrace').map(t => {
                  const hasCall = waiterCalls.some(c => isMatchingTable(c.table, t));
                  const tableOrders = getTableOrders(t);
                  const activeOrder = tableOrders[0] || null;
                  const isBusy = tableOrders.length > 0;
                  const isReady = tableOrders.some(o => o.status === 'ready');
                  const isServed = tableOrders.length > 0 && tableOrders.every(o => o.status === 'served');
                  const tableTotal = tableOrders.reduce((sum, o) => sum + (o.total || 0), 0);

                  let borderClass = theme === 'light' ? 'border-emerald-300 bg-white' : 'border-emerald-900/60 bg-white';
                  let badgeClass = 'bg-slate-200 text-slate-700';

                  if (hasCall) {
                    borderClass = 'border-amber-500 ring-4 ring-amber-400/40 bg-amber-500/15 animate-pulse';
                    badgeClass = 'bg-amber-500 text-slate-950 font-black animate-bounce';
                  } else if (isReady) {
                    borderClass = 'border-emerald-500 ring-4 ring-emerald-400/50 bg-emerald-500/15 animate-pulse';
                    badgeClass = 'bg-emerald-600 text-white font-black animate-pulse';
                  } else if (isServed) {
                    borderClass = theme === 'light' ? 'border-indigo-300 bg-indigo-50/40' : 'border-indigo-800 bg-indigo-950/40';
                    badgeClass = 'bg-indigo-600 text-white';
                  } else if (isBusy) {
                    borderClass = theme === 'light' ? 'border-rose-300 bg-rose-50/40' : 'border-rose-900/80 bg-rose-950/40';
                    badgeClass = 'bg-rose-600 text-white';
                  } else {
                    borderClass = theme === 'light' ? 'border-emerald-200 hover:border-emerald-400 bg-emerald-50/20' : 'border-slate-800 hover:border-emerald-500/40 bg-white/60';
                    badgeClass = 'bg-emerald-600/20 text-emerald-600 border border-emerald-500/30';
                  }

                  return (
                    <div key={t} className="flex flex-col items-center group relative p-1">
                      {/* Top Chairs (Terrace Round Table) */}
                      <div className="flex gap-2 mb-1">
                        <div className={`w-5 h-2 rounded-full border transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-emerald-600/30 border-emerald-500/40'}`} />
                      </div>

                      {/* Main Table Body - Circular style for terrace */}
                      <div 
                        onClick={() => {
                          if (isBusy) {
                            setExpandedTable(expandedTable === t ? null : t);
                          } else {
                            handleOpenOrderModal(t);
                          }
                        }}
                        className={`w-28 sm:w-30 h-28 sm:h-30 rounded-full border-2 p-2.5 flex flex-col justify-between items-center text-center transition cursor-pointer shadow-md active:scale-95 ${borderClass}`}
                      >
                        <span className="text-[11px] font-black">{t}</span>

                        {/* Center icon / bill info */}
                        <div className="my-auto space-y-0.5">
                          {isBusy ? (
                            <div className="space-y-0.5">
                              <div className="text-[10px] font-black text-amber-500 font-mono">
                                {tableTotal.toFixed(2)} {siteSettings.currency}
                              </div>
                              <span className={`text-[8px] px-1 py-0.2 rounded-full font-bold ${badgeClass}`}>
                                {hasCall ? '🔔 نداء' : isReady ? '🍳 جاهز' : isServed ? '🍽️ متناول' : 'مشغول'}
                              </span>
                            </div>
                          ) : (
                            <div className="text-lg opacity-60">🌿</div>
                          )}
                        </div>

                        {/* Quick Table Actions */}
                        <div className="w-full flex items-center justify-center gap-1 pt-1" onClick={e => e.stopPropagation()}>
                          {isBusy && activeOrder ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPayingOrder({
                                  ...activeOrder,
                                  total: tableTotal,
                                  items: tableOrders.flatMap(o => o.items || [])
                                });
                                setSelectedPayMethod('نقداً');
                              }}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[8px] px-2 py-0.5 rounded-md transition shadow-xs cursor-pointer"
                            >
                              تحصيل 💳
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenOrderModal(t)}
                              className="bg-white hover:bg-indigo-600 text-slate-800 hover:text-white font-bold text-[8px] px-2 py-0.5 rounded-lg transition cursor-pointer"
                            >
                              + طلب
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Bottom Chairs */}
                      <div className="flex gap-2 mt-1">
                        <div className={`w-5 h-2 rounded-full border transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-emerald-600/30 border-emerald-500/40'}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Zone 3: Family & VIP Lounge */}
          {(selectedZone === 'all' || selectedZone === 'vip') && (
            <div className={`p-5 rounded-3xl border space-y-4 shadow-sm relative overflow-hidden ${
              theme === 'light' ? 'bg-amber-50/20 border-amber-200' : 'bg-white/95 border-amber-950/60'
            }`}>
              <div className="flex justify-between items-center border-b pb-2.5 border-amber-200 dark:border-amber-900/40">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center text-base">
                    👨‍👩‍👧‍👦
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-slate-900 dark:text-white">قسم العائلات والـ VIP (Family & VIP Lounge)</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-600">كبائن خاصة واسعة ومغلقة للعائلات والمجموعات الكبيرة مع خصوصية تامة</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-amber-600 dark:text-amber-400">
                  <span>✨ خصوصية تامة</span>
                  <span>🛋️ كنب فاخر</span>
                </div>
              </div>

              {/* VIP Visual Tables Layout - Wide rectangular booths */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 justify-items-center py-2">
                {tables.filter(t => getTableZone(t) === 'vip').map(t => {
                  const hasCall = waiterCalls.some(c => isMatchingTable(c.table, t));
                  const tableOrders = getTableOrders(t);
                  const activeOrder = tableOrders[0] || null;
                  const isBusy = tableOrders.length > 0;
                  const isReady = tableOrders.some(o => o.status === 'ready');
                  const isServed = tableOrders.length > 0 && tableOrders.every(o => o.status === 'served');
                  const tableTotal = tableOrders.reduce((sum, o) => sum + (o.total || 0), 0);
                  const tableItemsCount = tableOrders.reduce((sum, o) => sum + (o.items?.reduce((s, i) => s + (i.qty || 1), 0) || 0), 0);

                  let borderClass = theme === 'light' ? 'border-amber-300 bg-white' : 'border-amber-900/60 bg-white';
                  let badgeClass = 'bg-slate-200 text-slate-700';

                  if (hasCall) {
                    borderClass = 'border-amber-500 ring-4 ring-amber-400/40 bg-amber-500/15 animate-pulse';
                    badgeClass = 'bg-amber-500 text-slate-950 font-black animate-bounce';
                  } else if (isReady) {
                    borderClass = 'border-emerald-500 ring-4 ring-emerald-400/50 bg-emerald-500/15 animate-pulse';
                    badgeClass = 'bg-emerald-600 text-white font-black animate-pulse';
                  } else if (isServed) {
                    borderClass = theme === 'light' ? 'border-indigo-300 bg-indigo-50/40' : 'border-indigo-800 bg-indigo-950/40';
                    badgeClass = 'bg-indigo-600 text-white';
                  } else if (isBusy) {
                    borderClass = theme === 'light' ? 'border-rose-300 bg-rose-50/40' : 'border-rose-900/80 bg-rose-950/40';
                    badgeClass = 'bg-rose-600 text-white';
                  } else {
                    borderClass = theme === 'light' ? 'border-amber-200 hover:border-amber-400 bg-amber-50/20' : 'border-slate-800 hover:border-amber-500/40 bg-white/60';
                    badgeClass = 'bg-amber-600/20 text-amber-600 border border-amber-500/30';
                  }

                  return (
                    <div key={t} className="flex flex-col items-center group relative p-1 w-full max-w-[240px]">
                      {/* Top Wide Couch */}
                      <div className={`w-3/4 h-2.5 rounded-t-lg border mb-1 transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-amber-500/30 border-amber-500/40'}`} />

                      {/* Main Table Body - Wide Family Rectangle */}
                      <div 
                        onClick={() => {
                          if (isBusy) {
                            setExpandedTable(expandedTable === t ? null : t);
                          } else {
                            handleOpenOrderModal(t);
                          }
                        }}
                        className={`w-full h-32 rounded-2xl border-2 p-3 flex flex-col justify-between items-center text-center transition cursor-pointer shadow-md active:scale-95 ${borderClass}`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-1.5">
                            <span className="text-base">🛋️</span>
                            <span className="text-xs font-black">{t}</span>
                          </div>
                          <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${badgeClass}`}>
                            {hasCall ? '🔔 نداء' : isReady ? '🍳 جاهز' : isServed ? '🍽️ متناول' : isBusy ? '💳 مشغول' : 'فارغ'}
                          </span>
                        </div>

                        {/* Center icon / bill info */}
                        <div className="my-auto space-y-0.5">
                          {isBusy ? (
                            <div className="space-y-0.5">
                              <div className="text-xs font-black text-amber-500 font-mono">
                                {tableTotal.toFixed(2)} {siteSettings.currency}
                              </div>
                              <div className="text-[10px] text-slate-600">
                                {tableItemsCount} أطباق مسجلة
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-600 font-bold">كابينة عائلية (6 - 8 أفراد)</div>
                          )}
                        </div>

                        {/* Quick Table Actions */}
                        <div className="w-full flex items-center justify-center gap-1.5 pt-1.5 border-t border-slate-500/20" onClick={e => e.stopPropagation()}>
                          {isBusy && activeOrder ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayingOrder({
                                    ...activeOrder,
                                    total: tableTotal,
                                    items: tableOrders.flatMap(o => o.items || [])
                                  });
                                  setSelectedPayMethod('نقداً');
                                }}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] py-1 rounded-lg transition shadow-xs cursor-pointer"
                              >
                                تحصيل 💳
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenOrderModal(t)}
                                className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] py-1 rounded-lg transition shadow-xs cursor-pointer"
                              >
                                + طبق
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenOrderModal(t)}
                              className="w-full bg-white hover:bg-indigo-600 text-slate-800 hover:text-white font-bold text-[10px] py-1 rounded-lg transition cursor-pointer"
                            >
                              + فتح طلب للعائلة
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Bottom Wide Couch */}
                      <div className={`w-3/4 h-2.5 rounded-b-lg border mt-1 transition ${isBusy ? 'bg-rose-400/60 border-rose-500' : 'bg-amber-500/30 border-amber-500/40'}`} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. DETAILED CARDS GRID VIEW (شبكة البطاقات التفصيلية) */}
      {/* ========================================================================= */}
      {viewMode === 'cards' && (
      <div className={`grid gap-3.5 ${
        orientation === 'landscape'
          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
          : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5'
      }`}>
        {tables
          .filter(t => selectedZone === 'all' || getTableZone(t) === selectedZone)
          .map((t) => {
          const hasCall = waiterCalls.some(c => c.table === t);
          const activeOrder = orders.find(o => o.table === t && o.status !== 'delivered');
          const isExpanded = expandedTable === t;

          return (
            <div 
              key={t}
              className={`rounded-2xl p-2.5 sm:p-3 border transition shadow-2xs flex flex-col justify-between ${
                hasCall 
                  ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10' 
                  : activeOrder
                  ? theme === 'light' ? 'border-rose-200 bg-white text-slate-900' : 'border-slate-700/90 bg-white text-slate-900 border border-slate-200'
                  : theme === 'light' ? 'border-slate-200 bg-white text-slate-900 hover:border-slate-300' : 'border-slate-800 bg-white/80 text-white hover:border-slate-700'
              }`}
            >
              {/* Card Header */}
              <div>
                <div className={`flex justify-between items-center border-b pb-2 ${
                  theme === 'light' ? 'border-slate-200' : 'border-slate-800'
                }`}>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] text-amber-500 font-black border ${
                      theme === 'light' ? 'bg-white border-slate-200' : 'bg-white border-slate-700'
                    }`}>
                      🪑
                    </span>
                    <span className={`font-extrabold text-xs sm:text-sm ${theme === 'light' ? 'text-slate-900' : 'text-slate-900'}`}>{t}</span>
                  </div>
                  
                  {hasCall ? (
                    <span className="bg-amber-500 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full animate-bounce">
                      ينادي 🔔
                    </span>
                  ) : activeOrder?.status === 'ready' ? (
                    <span className="bg-emerald-600 text-white font-black text-[9px] px-2 py-0.5 rounded-full animate-pulse border border-emerald-400 flex items-center gap-1 shadow">
                      جاهز للتسليم 🍳
                    </span>
                  ) : activeOrder?.status === 'served' ? (
                    <span className={`font-black text-[9px] px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                      theme === 'light' ? 'bg-indigo-50 text-indigo-800 border-indigo-200' : 'bg-indigo-950 text-indigo-300 border-indigo-700'
                    }`}>
                      قيد التناول 🍽️
                    </span>
                  ) : activeOrder ? (
                    <span className={`font-extrabold text-[9px] px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                      theme === 'light' ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-rose-950/80 text-rose-300 border-rose-800/80'
                    }`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      مشغولة 💳
                    </span>
                  ) : (
                    <span className={`font-bold text-[9px] px-2 py-0.5 rounded-full border ${
                      theme === 'light' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60'
                    }`}>
                      فارغة ✅
                    </span>
                  )}
                </div>

                {/* Order Info Summary */}
                <div className="py-2 space-y-2 text-xs">
                  {activeOrder ? (
                    <>
                      <div className={`flex justify-between items-center p-2 rounded-xl border ${
                        theme === 'light' ? 'bg-rose-50 text-slate-800 border-rose-200' : 'text-slate-800 bg-rose-950/40 border-rose-900/60'
                      }`}>
                        <span className={`font-bold text-[11px] ${theme === 'light' ? 'text-rose-800' : 'text-rose-300'}`}>الفاتورة:</span>
                        <strong className="text-amber-500 font-black text-xs sm:text-sm">{activeOrder.total.toFixed(2)} {siteSettings.currency}</strong>
                      </div>

                      {/* Order items preview with individual delete button */}
                      <div className={`p-2 rounded-2xl border space-y-1 ${
                        theme === 'light' ? 'bg-white border-slate-200' : 'bg-white/70 border-slate-700/80'
                      }`}>
                        <div className={`flex justify-between items-center text-[10px] font-bold ${
                          theme === 'light' ? 'text-slate-500' : 'text-slate-600'
                        }`}>
                          <span>الأصناف ({activeOrder.items.length}):</span>
                          <button 
                            onClick={() => setExpandedTable(isExpanded ? null : t)}
                            className="text-amber-500 hover:underline flex items-center gap-0.5 text-[10px] cursor-pointer"
                          >
                            {isExpanded ? 'طي' : 'تفاصيل وحذف'}
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>

                        <div className="space-y-1 pt-0.5">
                          {activeOrder.items.slice(0, isExpanded ? 20 : 2).map((item, idx) => (
                            <div key={idx} className={`flex justify-between items-center text-[10px] p-1.5 rounded-lg border ${
                              theme === 'light' ? 'bg-white text-slate-800 border-slate-200' : 'text-slate-800 bg-white/90 border-slate-750'
                            }`}>
                              <div className="flex items-center gap-1 truncate">
                                <span className="font-black text-amber-500">{item.qty}x</span>
                                <span className={`font-bold truncate ${theme === 'light' ? 'text-slate-900' : 'text-slate-900'}`}>{item.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className={`font-black ${theme === 'light' ? 'text-slate-600' : 'text-slate-800'}`}>{(item.price * item.qty).toFixed(2)}</span>
                                <button
                                  onClick={() => onRemoveOrderItemFromTable && onRemoveOrderItemFromTable(activeOrder.id, item.name)}
                                  className="p-1 text-rose-500 hover:text-white hover:bg-rose-600 bg-rose-100 dark:bg-rose-950/50 rounded transition border border-rose-300 dark:border-rose-800/60 cursor-pointer"
                                  title="حذف الصنف من الفاتورة بناءً على طلب الزبون"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                          {!isExpanded && activeOrder.items.length > 2 && (
                            <span className={`text-[9px] italic block pt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-slate-600'}`}>
                              ...وغيرها {activeOrder.items.length - 2} أصناف
                            </span>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className={`text-[10px] py-1 font-semibold text-center ${theme === 'light' ? 'text-slate-600' : 'text-slate-500'}`}>
                      طاولة فارغة جاهزة لاستقبال الزبائن
                    </p>
                  )}
                </div>
              </div>

              {/* Card Actions */}
              <div className={`space-y-1.5 pt-2 border-t ${theme === 'light' ? 'border-slate-200' : 'border-slate-800'}`}>
                {activeOrder && (
                  <div className="space-y-1.5">
                    {activeOrder.status !== 'served' && onUpdateOrderStatus && (
                      <button 
                        onClick={() => onUpdateOrderStatus(activeOrder.id, 'served')}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black py-1.5 rounded-xl transition flex items-center justify-center gap-1 shadow-xs cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                        <span>تسليم الأطباق للزبون 🍽️</span>
                      </button>
                    )}

                    {/* Waiter Quick Billing & Print Actions */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          setPayingOrder(activeOrder);
                          setSelectedPayMethod('نقداً');
                        }}
                        className="bg-emerald-700 hover:bg-emerald-600 text-white font-black text-[10px] py-1.5 px-1 rounded-xl transition shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                        title="قبول الدفع وتخفيض الفاتورة"
                      >
                        <CreditCard className="w-3 h-3 text-amber-300" />
                        <span>تحصيل 💳</span>
                      </button>

                      <button
                        onClick={() => onPrintReceipt && onPrintReceipt(activeOrder)}
                        className={`font-extrabold text-[10px] py-1.5 px-1 rounded-xl transition shadow-xs flex items-center justify-center gap-1 border cursor-pointer ${
                          theme === 'light'
                            ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200'
                            : 'bg-white hover:bg-slate-700 text-slate-800 border-slate-700'
                        }`}
                        title="معاينة وطباعة الفاتورة للزبون"
                      >
                        <span>🖨️ طباعة</span>
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  {hasCall ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button 
                        onClick={() => handleOpenOrderModal(t)}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-extrabold py-1.5 rounded-xl transition flex items-center justify-center gap-1 shadow-xs cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> أطباق
                      </button>

                      <button 
                        onClick={() => onResolveCall(t)} 
                        className="bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black py-1.5 rounded-xl transition shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                        title="تأكيد تلبية نداء الزبون"
                      >
                        <Bell className="w-3 h-3 text-slate-950" /> تلبية
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={() => handleOpenOrderModal(t)}
                      className={`w-full text-[11px] font-extrabold py-1.5 rounded-xl transition flex items-center justify-center gap-1 shadow-xs cursor-pointer border ${
                        theme === 'light'
                          ? 'bg-white hover:bg-indigo-600 text-slate-700 hover:text-white border-slate-200 hover:border-indigo-500'
                          : 'bg-white hover:bg-indigo-600 text-slate-800 hover:text-white border-slate-700 hover:border-indigo-500'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-500" /> إضافة أطباق للمنيو 🍴
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* WAITER ORDER MODAL */}
      {selectedTableModal && (
        <div className="fixed inset-0 z-50 bg-white/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 dir-rtl animate-fadeIn font-cairo">
          <div className={`border rounded-3xl max-w-5xl w-full h-[92vh] max-h-[850px] p-3 sm:p-5 shadow-2xl flex flex-col justify-between overflow-hidden transition-colors ${
            theme === 'light' ? 'bg-white border-slate-200 text-slate-900' : 'bg-white border-slate-800 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className={`flex flex-wrap items-center justify-between gap-2.5 border-b pb-3 shrink-0 ${
              theme === 'light' ? 'border-slate-200' : 'border-slate-800'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-500 flex items-center justify-center text-xl shrink-0 font-black shadow-xs">
                  📱
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`font-black text-sm sm:text-base ${theme === 'light' ? 'text-slate-900' : 'text-slate-900'}`}>
                      أخذ طلب: <span className="font-mono text-amber-500 font-black px-2 py-0.5 rounded-xl bg-amber-500/15 border border-amber-500/30">{selectedTableModal}</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] border border-emerald-500/30">
                      طاولة الصالة
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-slate-600'}`}>
                    انقر على الأصناف لإضافتها، ثم راجع السلة وأرسلها للمطبخ
                  </p>
                </div>
              </div>

              {/* Header Actions: Smart Top Cart Badge & Close */}
              <div className="flex items-center gap-2">
                {/* 🛒 Smart Top Cart Badge Button */}
                <button
                  type="button"
                  onClick={() => setIsWaiterCartDrawerOpen(true)}
                  className={`px-3.5 sm:px-4 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 transition active:scale-95 cursor-pointer shadow-md border ${
                    cartCount > 0
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400 ring-4 ring-amber-500/25 animate-in zoom-in-95'
                      : theme === 'light'
                      ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200'
                      : 'bg-white hover:bg-slate-700 text-slate-800 border-slate-700'
                  }`}
                  title="مراجعة السلة وتأكيد الطلب"
                >
                  <span className="text-base sm:text-lg">🛒</span>
                  <span className="font-black">السلة</span>
                  <span className={`px-2 py-0.5 rounded-xl text-xs font-mono font-black ${
                    cartCount > 0 ? 'bg-white text-amber-400' : 'bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-800'
                  }`}>
                    {cartCount} أصناف • {cartSubtotal.toFixed(2)} {siteSettings.currency || '₺'}
                  </span>
                </button>

                {/* Close Modal */}
                <button 
                  onClick={() => {
                    setSelectedTableModal(null);
                    setIsWaiterCartDrawerOpen(false);
                  }} 
                  className={`p-2 sm:p-2.5 rounded-2xl transition border cursor-pointer ${
                    theme === 'light' ? 'text-slate-500 hover:text-slate-800 bg-white border-slate-200' : 'text-slate-600 hover:text-slate-800 bg-white border-slate-700'
                  }`}
                  title="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Search Bar & Fast Categories Pills Bar */}
            <div className="space-y-2 py-2 shrink-0">
              <div className="relative">
                <Search className={`w-4 h-4 absolute right-3.5 top-3 ${theme === 'light' ? 'text-slate-600' : 'text-slate-600'}`} />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الطبق أو الوصف..." 
                  className={`w-full pr-10 pl-4 py-2.5 border rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs ${
                    theme === 'light'
                      ? 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                      : 'bg-white/80 border-slate-700 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>

              {/* Fast Category Selector Pills (Scrollable horizontally) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
                {categories.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  const count = cat === 'الكل' 
                    ? (menuItems || []).length 
                    : (menuItems || []).filter(i => i.category === cat).length;

                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-2 rounded-2xl font-bold transition shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950 border-amber-500 font-black shadow-sm ring-2 ring-amber-500/30'
                          : theme === 'light'
                          ? 'bg-white hover:bg-white text-slate-700 border-slate-200'
                          : 'bg-white/90 hover:bg-slate-750 text-slate-800 border-slate-700'
                      }`}
                    >
                      <span>{getCategoryIcon(cat)}</span>
                      <span>{cat}</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                        isSelected ? 'bg-white/20 text-slate-950' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-800'
                      }`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Full-Width Menu Catalog Grid */}
            <div className="flex-1 overflow-y-auto pr-1 py-1">
              {filteredItems.length === 0 ? (
                <div className="text-center py-16 text-slate-600 font-bold text-xs space-y-2">
                  <span className="text-4xl">🍽️</span>
                  <p>لا توجد أطباق مطابقة للبحث في هذا القسم</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {filteredItems.map(item => {
                    const cartItem = waiterCart.find(c => c.item.id === item.id);
                    const qty = cartItem ? cartItem.qty : 0;

                    return (
                      <div 
                        key={item.id} 
                        className={`p-3 rounded-2xl border transition shadow-xs flex flex-col justify-between relative overflow-hidden group ${
                          qty > 0 
                            ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10' 
                            : theme === 'light'
                            ? 'bg-white border-slate-200 hover:border-amber-300'
                            : 'bg-white/90 border-slate-700 hover:border-amber-400/40'
                        }`}
                      >
                        {/* Selected Qty Badge */}
                        {qty > 0 && (
                          <div className="absolute top-2 left-2 z-10 bg-amber-500 text-slate-950 font-black text-xs px-2 py-0.5 rounded-full shadow-md animate-in zoom-in-75">
                            x{qty}
                          </div>
                        )}

                        <div 
                          onClick={() => handleAddToCart(item)}
                          className="cursor-pointer group/card"
                          title="انقر لإضافة هذا الطبق"
                        >
                          <div className={`w-full h-24 rounded-xl overflow-hidden mb-2 relative flex items-center justify-center border transition shadow-2xs ${
                            theme === 'light' ? 'bg-white border-slate-100 group-hover/card:border-amber-400' : 'bg-white border-slate-700 group-hover/card:border-amber-400'
                          }`}>
                            {item.imgUrl ? (
                              <SafeImage 
                                src={item.imgUrl} 
                                alt={item.name} 
                                className="w-full h-full object-cover group-hover/card:scale-105 transition duration-300" 
                                fallbackNode={<span className="text-3xl group-hover/card:scale-110 transition duration-300">{item.icon || '🍽️'}</span>}
                              />
                            ) : (
                              <span className="text-3xl group-hover/card:scale-110 transition duration-300">{item.icon || '🍽️'}</span>
                            )}
                          </div>

                          <h4 className={`font-extrabold text-xs line-clamp-1 group-hover/card:text-amber-500 transition ${
                            theme === 'light' ? 'text-slate-900' : 'text-slate-900'
                          }`}>{item.name}</h4>
                          
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-amber-500 font-black text-xs font-mono">
                              {item.price.toFixed(2)} {siteSettings.currency || '₺'}
                            </span>
                            {item.category && (
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                                theme === 'light' ? 'bg-white text-slate-600' : 'bg-slate-700 text-slate-800'
                              }`}>
                                {item.category}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Interactive Quantity Adjustment Controls */}
                        <div className={`mt-2 pt-2 border-t flex items-center justify-between ${
                          theme === 'light' ? 'border-slate-100' : 'border-slate-700'
                        }`}>
                          {qty > 0 ? (
                            <div className={`flex items-center justify-between w-full p-1 rounded-xl border ${
                              theme === 'light' ? 'bg-white border-slate-200' : 'bg-white border-slate-700'
                            }`}>
                              <button
                                onClick={() => {
                                  if (qty === 1) {
                                    handleRemoveFromWaiterCart(item.id);
                                  } else {
                                    setWaiterCart(prev => prev.map(p => p.item.id === item.id ? { ...p, qty: p.qty - 1 } : p));
                                  }
                                }}
                                className={`w-6 h-6 text-rose-500 hover:bg-rose-600 hover:text-white font-black rounded-lg shadow-2xs flex items-center justify-center text-xs transition cursor-pointer ${
                                  theme === 'light' ? 'bg-rose-50' : 'bg-white'
                                }`}
                              >
                                -
                              </button>
                              <span className="font-black text-amber-500 text-xs px-2 font-mono">{qty}</span>
                              <button
                                onClick={() => handleAddToCart(item)}
                                className="w-6 h-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-lg shadow-2xs flex items-center justify-center text-xs transition cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button 
                              onClick={() => handleAddToCart(item)}
                              className={`w-full text-[11px] font-bold py-1.5 rounded-xl border transition flex items-center justify-center gap-1 cursor-pointer ${
                                theme === 'light'
                                  ? 'bg-white hover:bg-amber-500 hover:text-slate-950 text-slate-700 border-slate-200'
                                  : 'bg-white hover:bg-amber-500 hover:text-slate-950 text-slate-800 border-slate-700'
                              }`}
                            >
                              <Plus className="w-3 h-3 text-amber-500" /> إضافة 🛒
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Action Footer Bar when Cart has items */}
            {cartCount > 0 && (
              <div className="pt-2 shrink-0 animate-in slide-in-from-bottom-2">
                <div className={`p-2.5 sm:p-3 rounded-2xl border flex items-center justify-between gap-3 shadow-lg ${
                  theme === 'light' ? 'bg-amber-50 border-amber-200 text-slate-900' : 'bg-white border-amber-500/40 text-white'
                }`}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center text-lg">
                      🛒
                    </div>
                    <div>
                      <div className="font-black text-xs sm:text-sm">
                        تم تحديد <span className="text-amber-500 font-mono font-black">{cartCount} أصناف</span>
                      </div>
                      <div className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-bold">
                        الإجمالي: {cartSubtotal.toFixed(2)} {siteSettings.currency || '₺'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsWaiterCartDrawerOpen(true)}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-3 py-2 rounded-xl transition shadow-sm cursor-pointer"
                    >
                      مراجعة السلة 🔍
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitModalOrder}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-4 py-2 rounded-xl transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> إرسال للمطبخ 🍳
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ELEGANT SLIDE-OVER DRAWER FOR CART REVIEW */}
          {isWaiterCartDrawerOpen && (
            <div className="fixed inset-0 z-60 bg-white/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
              <div className={`w-full max-w-md h-full shadow-2xl p-4 sm:p-6 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200 border-l font-cairo ${
                theme === 'light' ? 'bg-white border-slate-200 text-slate-900' : 'bg-white border-slate-800 text-slate-900'
              }`}>
                <div>
                  {/* Drawer Header */}
                  <div className={`flex items-center justify-between border-b pb-4 mb-4 ${
                    theme === 'light' ? 'border-slate-200' : 'border-slate-800'
                  }`}>
                    <div className="flex items-center gap-2.5">
                      <div className="p-2.5 bg-amber-500/20 text-amber-500 rounded-2xl border border-amber-500/30">
                        <ShoppingCart className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-sm sm:text-base">سلة طلب {selectedTableModal}</h3>
                        <p className={`text-xs ${theme === 'light' ? 'text-slate-500' : 'text-slate-600'}`}>
                          مراجعة الأطباق والكميات قبل الإرسال للمطبخ
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsWaiterCartDrawerOpen(false)}
                      className={`p-2 rounded-xl transition cursor-pointer font-bold ${
                        theme === 'light' ? 'bg-white hover:bg-slate-200 text-slate-600' : 'bg-white hover:bg-slate-700 text-slate-800'
                      }`}
                    >
                      ✕
                    </button>
                  </div>

                  {/* Cart Items List */}
                  <div className="space-y-2 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                    {waiterCart.length === 0 ? (
                      <div className="text-center py-16 text-slate-600 font-bold text-xs space-y-2">
                        <span className="text-4xl">🛒</span>
                        <p>السلة فارغة حالياً</p>
                        <p className="text-[11px] text-slate-500 font-normal">اختر الأصناف من المنيو لإضافتها</p>
                      </div>
                    ) : (
                      waiterCart.map(({ item, qty }) => (
                        <div key={item.id} className={`p-3 rounded-2xl border text-xs flex justify-between items-center gap-2 transition ${
                          theme === 'light' ? 'bg-white border-slate-200 text-slate-800' : 'bg-white/90 border-slate-700 text-slate-900'
                        }`}>
                          <div className="truncate flex-1">
                            <span className="font-black text-xs block truncate">{item.name}</span>
                            <span className={`text-[11px] font-mono ${theme === 'light' ? 'text-slate-500' : 'text-slate-600'}`}>
                              {item.price.toFixed(2)} x {qty} = <strong className="text-amber-500 font-black">{(item.price * qty).toFixed(2)} {siteSettings.currency || '₺'}</strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (qty === 1) {
                                  handleRemoveFromWaiterCart(item.id);
                                } else {
                                  setWaiterCart(prev => prev.map(p => p.item.id === item.id ? { ...p, qty: p.qty - 1 } : p));
                                }
                              }}
                              className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center transition cursor-pointer ${
                                theme === 'light' ? 'bg-slate-200 hover:bg-rose-100 text-slate-700 hover:text-rose-700' : 'bg-slate-700 hover:bg-rose-900 text-white'
                              }`}
                            >
                              -
                            </button>
                            <span className="font-black px-1 text-xs font-mono">{qty}</span>
                            <button
                              type="button"
                              onClick={() => handleAddToCart(item)}
                              className="w-7 h-7 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black flex items-center justify-center transition cursor-pointer"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveFromWaiterCart(item.id)}
                              className="p-1.5 text-rose-500 hover:text-rose-600 mr-1 cursor-pointer rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="حذف من السلة"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Drawer Footer & Submit Actions */}
                <div className={`border-t pt-4 space-y-3 shrink-0 ${theme === 'light' ? 'border-slate-200' : 'border-slate-800'}`}>
                  <div className="flex justify-between items-center text-sm">
                    <span className={`font-bold ${theme === 'light' ? 'text-slate-600' : 'text-slate-600'}`}>إجمالي الحساب:</span>
                    <strong className="text-amber-500 font-black text-lg font-mono">
                      {cartSubtotal.toFixed(2)} {siteSettings.currency || '₺'}
                    </strong>
                  </div>

                  <div className="space-y-2">
                    <button 
                      type="button"
                      onClick={handleSubmitModalOrder} 
                      disabled={waiterCart.length === 0}
                      className={`w-full font-black py-3 rounded-2xl text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer ${
                        waiterCart.length === 0
                          ? 'bg-slate-200 dark:bg-white text-slate-600 dark:text-slate-600 cursor-not-allowed'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950'
                      }`}
                    >
                      <Send className="w-4 h-4" /> تأكيد وإرسال للمطبخ 🍳
                    </button>
                    <button 
                      type="button"
                      onClick={() => setIsWaiterCartDrawerOpen(false)} 
                      className={`w-full font-bold py-2.5 rounded-2xl text-xs transition cursor-pointer border ${
                        theme === 'light' ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-white hover:bg-slate-700 text-slate-800 border-slate-700'
                      }`}
                    >
                      متابعة اختيار الأصناف 🍴
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* WAITER PAYMENT & BILL CLOSING MODAL */}
      {payingOrder && (
        <div className="fixed inset-0 z-50 bg-white/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 dir-rtl animate-fadeIn">
          <div className={`border rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4 transition-colors ${
            theme === 'light' ? 'bg-white border-slate-200 text-slate-900' : 'bg-white border-slate-800 text-slate-900'
          }`}>
            <div className={`flex justify-between items-center border-b pb-3 ${
              theme === 'light' ? 'border-slate-200' : 'border-slate-800'
            }`}>
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-amber-500" />
                <h3 className={`font-extrabold text-base ${theme === 'light' ? 'text-slate-900' : 'text-slate-900'}`}>
                  محاسبة وطباعة فاتورة {payingOrder.table}
                </h3>
              </div>
              <button 
                onClick={() => setPayingOrder(null)} 
                className={`p-1.5 rounded-xl transition border cursor-pointer ${
                  theme === 'light' ? 'text-slate-500 hover:text-slate-800 bg-white border-slate-200' : 'text-slate-600 hover:text-slate-800 bg-white border-slate-700'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className={`p-4 rounded-2xl border space-y-2 ${
              theme === 'light' ? 'bg-white border-slate-200 text-slate-800' : 'bg-white/80 border-slate-700 text-slate-800'
            }`}>
              <div className={`flex justify-between text-xs font-bold ${theme === 'light' ? 'text-slate-500' : 'text-slate-600'}`}>
                <span>رقم الفاتورة:</span>
                <span className="font-mono text-amber-500 font-extrabold">{payingOrder.id}</span>
              </div>
              <div className={`flex justify-between text-xs font-bold ${theme === 'light' ? 'text-slate-500' : 'text-slate-600'}`}>
                <span>عدد الأطباق:</span>
                <span className={`font-bold ${theme === 'light' ? 'text-slate-800' : 'text-slate-800'}`}>{payingOrder.items.length} أصناف</span>
              </div>
              <div className={`space-y-1 pt-1 border-t text-[11px] max-h-32 overflow-y-auto ${
                theme === 'light' ? 'border-slate-200 text-slate-700' : 'border-slate-700 text-slate-800'
              }`}>
                {payingOrder.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{it.qty}x {it.name}</span>
                    <span className={`font-extrabold ${theme === 'light' ? 'text-slate-900' : 'text-slate-800'}`}>{(it.price * it.qty).toFixed(2)} {siteSettings.currency}</span>
                  </div>
                ))}
              </div>
              <div className={`flex justify-between text-sm font-black border-t pt-2 ${
                theme === 'light' ? 'border-slate-200 text-slate-900' : 'border-slate-700 text-slate-900'
              }`}>
                <span>المبلغ الإجمالي المطلوب:</span>
                <span className="text-amber-500 text-base font-black">{payingOrder.total.toFixed(2)} {siteSettings.currency}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className={`text-xs font-black block ${theme === 'light' ? 'text-slate-700' : 'text-slate-800'}`}>طريقة الدفع:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPayMethod('نقداً')}
                  className={`p-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    selectedPayMethod === 'نقداً' 
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm' 
                      : theme === 'light'
                      ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200'
                      : 'bg-white hover:bg-slate-750 text-slate-800 border-slate-700'
                  }`}
                >
                  <span>💵 كاش / نقداً</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedPayMethod('بطاقة بنكية')}
                  className={`p-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    selectedPayMethod === 'بطاقة بنكية' 
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm' 
                      : theme === 'light'
                      ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200'
                      : 'bg-white hover:bg-slate-750 text-slate-800 border-slate-700'
                  }`}
                >
                  <span>💳 شبكة / بطاقة</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => {
                  if (onPayAndCloseWaiterOrder) {
                    onPayAndCloseWaiterOrder(payingOrder.id, selectedPayMethod, true);
                  }
                  setPayingOrder(null);
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 rounded-2xl text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>🖨️ تأكيد استلام الدفع واستخراج الفاتورة</span>
              </button>

              <button
                onClick={() => {
                  if (onPayAndCloseWaiterOrder) {
                    onPayAndCloseWaiterOrder(payingOrder.id, selectedPayMethod, false);
                  }
                  setPayingOrder(null);
                }}
                className={`w-full font-bold py-2 rounded-2xl text-xs transition border cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200'
                    : 'bg-white hover:bg-slate-700 text-slate-800 border-slate-700'
                }`}
              >
                تأكيد استلام الدفع فقط (بدون طباعة ورق)
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
