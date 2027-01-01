import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Order, SiteSettings, MenuItem } from '../types';
import { 
  UtensilsCrossed, Check, CheckCheck, Clock, CheckCircle2, BellRing, Bell, 
  Volume2, VolumeX, AlertTriangle, Sparkles, Printer, AlertOctagon, 
  SlidersHorizontal, RefreshCw, Settings, ChevronDown, Archive, Flame, Coffee, Cake, Layers, X,
  Menu, Sun, Moon, Maximize2, Minimize2, RotateCw, LogOut, PhoneCall
} from 'lucide-react';
import { soundEngine } from '../lib/soundEffects';
import { useOperationalTheme } from '../context/OperationalThemeContext';
import { KitchenTicketModal } from './KitchenTicketModal';
import { OutOfStockManagerModal } from './OutOfStockManagerModal';

interface KDSViewProps {
  orders: Order[];
  siteSettings: SiteSettings;
  menuItems?: MenuItem[];
  isLoading?: boolean;
  onToggleItemAvailability?: (itemId: number) => void;
  onUpdateStatus: (orderId: string, status: 'preparing' | 'ready' | 'delivered') => void;
  onSendWaiterReadyAlert?: (orderId: string, table: string, order?: Order) => void;
  onNavigateView?: (view: any) => void;
  onLogout?: () => void;
  onRefreshOrders?: () => Promise<void>;
}

const KDSSkeletonLoader: React.FC<{ theme: string; orientation?: string }> = ({ theme, orientation }) => (
  <div className={`grid gap-2.5 sm:gap-3.5 w-full animate-pulse ${
    orientation === 'landscape' 
      ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5' 
      : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
  }`}>
    {[1, 2, 3, 4, 5, 6].map((n) => (
      <div
        key={n}
        className={`p-3.5 rounded-2xl border space-y-3.5 ${
          theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-white border-slate-800 shadow-md'
        }`}
      >
        <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="h-4 w-16 bg-slate-200 dark:bg-white rounded-md"></div>
          <div className="h-5 w-14 bg-amber-400/30 rounded-lg"></div>
        </div>
        <div className="space-y-2 py-1">
          <div className="h-3.5 w-full bg-slate-200 dark:bg-white rounded-md"></div>
          <div className="h-3.5 w-4/5 bg-slate-200 dark:bg-white rounded-md"></div>
          <div className="h-3.5 w-2/3 bg-slate-200 dark:bg-white rounded-md"></div>
        </div>
        <div className="pt-2 flex justify-between items-center border-t border-slate-100 dark:border-slate-800">
          <div className="h-7 w-20 bg-slate-200 dark:bg-white rounded-xl"></div>
          <div className="h-7 w-20 bg-amber-500/40 rounded-xl"></div>
        </div>
      </div>
    ))}
  </div>
);

export const KDSView: React.FC<KDSViewProps> = ({
  orders,
  siteSettings,
  menuItems = [],
  isLoading = false,
  onToggleItemAvailability,
  onUpdateStatus,
  onSendWaiterReadyAlert,
  onNavigateView,
  onLogout,
  onRefreshOrders,
}) => {
  const { theme, toggleTheme, orientation, toggleOrientation } = useOperationalTheme();

  // 🔄 KDS Auto-Refresh Polling and Countdown Timer (30s)
  const [autoRefresh, setAutoRefresh] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('garson_kds_auto_refresh');
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [isPolling, setIsPolling] = useState<boolean>(false);

  const handlePollRefresh = async () => {
    if (isPolling) return;
    setIsPolling(true);
    try {
      if (onRefreshOrders) {
        await onRefreshOrders();
      }
    } catch (err) {
      console.error('KDS auto-refresh error:', err);
    } finally {
      setIsPolling(false);
      setSecondsLeft(30);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('garson_kds_auto_refresh', autoRefresh ? 'true' : 'false');
    } catch {}

    if (!autoRefresh) {
      setSecondsLeft(30);
      return;
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          handlePollRefresh();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoRefresh]);

  const handleExitKDS = () => {
    if (onLogout) {
      onLogout();
    } else if (onNavigateView) {
      onNavigateView('admin');
    } else if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };
  const [kdsTab, setKdsTab] = useState<'active' | 'completed'>('active');
  const [selectedStation, setSelectedStation] = useState<'all' | 'grill' | 'beverage' | 'dessert' | 'kitchen'>('all');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  const [isKdsDrawerOpen, setIsKdsDrawerOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Sync indicator
  useEffect(() => {
    setIsSyncing(true);
    const timer = setTimeout(() => {
      setIsSyncing(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [orders]);

  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('garson_kds_muted') === 'true';
    } catch {
      return false;
    }
  });

  const [is86ModalOpen, setIs86ModalOpen] = useState<boolean>(false);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState<boolean>(false);
  const [ticketOrderToPrint, setTicketOrderToPrint] = useState<Order | null>(null);
  const [ticketInitialStation, setTicketInitialStation] = useState<'all' | 'grill' | 'beverage' | 'dessert' | 'kitchen'>('all');
  const [autoPrintEnabled, setAutoPrintEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('garson_kds_autoprint') === 'true';
    } catch {
      return false;
    }
  });

  const outOfStockCount = menuItems.filter(i => i.status === 'out_of_stock').length;

  const toggleAutoPrint = () => {
    const next = !autoPrintEnabled;
    setAutoPrintEnabled(next);
    try {
      localStorage.setItem('garson_kds_autoprint', next ? 'true' : 'false');
    } catch {}
  };

  // 📞 AI Voice Phone Call Order Alert in Kitchen
  const [aiPhoneAlert, setAiPhoneAlert] = useState<{
    orderId: string;
    customerName: string;
    customerPhone: string;
    amount: number;
  } | null>(null);
  const knownKdsAiPhoneOrdersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!orders || orders.length === 0) return;
    orders.forEach((o) => {
      if (o && (o.orderSource === 'ai_phone_call' || o.isAiPhoneOrder)) {
        if (!knownKdsAiPhoneOrdersRef.current.has(o.id)) {
          knownKdsAiPhoneOrdersRef.current.add(o.id);
          const cName = o.customerName || 'عميل اتصال هاتفي';
          const cPhone = o.customerPhone || '';
          const amt = o.total || o.totalAmountTL || 0;

          setAiPhoneAlert({
            orderId: o.id,
            customerName: cName,
            customerPhone: cPhone,
            amount: amt
          });

          if (!isSoundMuted) {
            soundEngine.playNewOrderSound();
            soundEngine.speakArabic(`طلب هاتفي آلي جديد وارد من المساعد الصوتي للمطبخ`);
          }

          setTimeout(() => {
            setAiPhoneAlert(null);
          }, 14000);
        }
      }
    });
  }, [orders, isSoundMuted]);

  const activeOrders = orders.filter(o => o.status === 'preparing' || o.status === 'pending' || o.status === 'ready');
  const completedOrders = orders.filter(o => o.status === 'delivered');

  const pendingCount = orders.filter(o => o.status === 'pending').length;
  const preparingCount = orders.filter(o => o.status === 'preparing').length;
  const readyCount = orders.filter(o => o.status === 'ready').length;

  // Auto-print effect when new pending order arrives
  const [prevPendingCount, setPrevPendingCount] = useState<number>(0);
  useEffect(() => {
    if (autoPrintEnabled && pendingCount > prevPendingCount) {
      const latestPending = orders.find(o => o.status === 'pending');
      if (latestPending) {
        setTicketOrderToPrint(latestPending);
        setIsTicketModalOpen(true);
      }
    }
    setPrevPendingCount(pendingCount);
  }, [pendingCount, autoPrintEnabled, orders, prevPendingCount]);

  // Station counts
  const grillCount = activeOrders.filter(o => o.items.some(i => i.station === 'grill')).length;
  const beverageCount = activeOrders.filter(o => o.items.some(i => i.station === 'beverage')).length;
  const dessertCount = activeOrders.filter(o => o.items.some(i => i.station === 'dessert')).length;
  const kitchenCount = activeOrders.filter(o => o.items.some(i => !i.station || i.station === 'kitchen')).length;

  const filteredActiveOrders = activeOrders.filter(o => {
    if (selectedStation === 'all') return true;
    return o.items.some(i => (i.station || 'kitchen') === selectedStation);
  });

  // Background sound loop cleanup
  useEffect(() => {
    soundEngine.stopContinuousOrderAlert();
    return () => {
      soundEngine.stopContinuousOrderAlert();
    };
  }, []);

  const toggleSoundMute = () => {
    const nextMuted = !isSoundMuted;
    setIsSoundMuted(nextMuted);
    try {
      localStorage.setItem('garson_kds_muted', nextMuted ? 'true' : 'false');
    } catch {}
    soundEngine.stopContinuousOrderAlert();
  };

  const handleTestKitchenBell = () => {
    soundEngine.playNewOrderSound();
  };

  const handleAcknowledgeAllPending = () => {
    orders.filter(o => o.status === 'pending').forEach(o => {
      onUpdateStatus(o.id, 'preparing');
    });
    soundEngine.stopContinuousOrderAlert();
  };

  const handleMarkOrderReady = (o: Order) => {
    onUpdateStatus(o.id, 'ready');
    if (onSendWaiterReadyAlert) {
      onSendWaiterReadyAlert(o.id, o.table, o);
    }
  };

  const toggleItemCheck = (orderId: string, itemIdx: number) => {
    const key = `${orderId}-${itemIdx}`;
    setCheckedItems(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleFullscreenHandler = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(() => {
        setIsFullscreen(true);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      }).catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  const stationLabels: Record<string, { label: string; icon: string; count: number }> = {
    all: { label: 'كل المحطات', icon: '🍽️', count: activeOrders.length },
    grill: { label: 'المشاوي والساخن', icon: '🔥', count: grillCount },
    beverage: { label: 'المشروبات والبار', icon: '🍹', count: beverageCount },
    dessert: { label: 'الحلويات والمقبلات', icon: '🍰', count: dessertCount },
    kitchen: { label: 'المطبخ العام', icon: '🍳', count: kitchenCount },
  };

  const currentStationInfo = stationLabels[selectedStation] || stationLabels.all;

  return (
    <div className={`space-y-2.5 dir-rtl font-cairo ${theme === 'light' ? 'text-slate-800' : 'text-slate-900'}`}>
      
      {/* 📞 AI VOICE PHONE AGENT ORDER ALERT IN KITCHEN (إشعار طلب هاتفي آلي وارد للمطبخ) */}
      {aiPhoneAlert && (
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-4 py-3 text-xs sm:text-sm font-black flex items-center justify-between shadow-2xl rounded-2xl border-2 border-amber-300 animate-pulse z-50 font-cairo">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white text-emerald-700 flex items-center justify-center text-xl shrink-0 shadow-md">
              📞
            </div>
            <div>
              <div className="text-[11px] text-amber-200 font-extrabold flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-300 animate-ping"></span>
                <span>طلب مكالمة هاتفية آلية وارد من المساعد الصوتي للمطبخ!</span>
              </div>
              <p className="text-white font-extrabold text-xs sm:text-sm mt-0.5">
                👉 📞 طلب هاتفي آلي جديد وارد من المساعد الصوتي! [{aiPhoneAlert.customerName} {aiPhoneAlert.customerPhone ? `/ ${aiPhoneAlert.customerPhone}` : ''}] بقيمة <span className="text-amber-300 font-mono bg-emerald-800/90 px-2 py-0.5 rounded-lg border border-emerald-400">{aiPhoneAlert.amount.toFixed(2)} ₺</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAiPhoneAlert(null)}
            className="p-1.5 bg-emerald-800/80 hover:bg-emerald-900 rounded-xl text-white text-xs font-bold transition cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 🌟 ULTRA-COMPACT SLIM KDS HEADER (Only 1 Single Clean Row) */}
      <div className={`p-2.5 sm:p-3 rounded-2xl border transition-colors relative z-20 ${
        theme === 'light' 
          ? 'bg-white text-slate-800 border-slate-200 shadow-xs' 
          : 'bg-white text-slate-900 border border-slate-200 shadow-xs border-slate-800 shadow-md'
      }`}>
        <div className="flex items-center justify-between gap-2">
          
          {/* Start: KDS Brand & Live Status Badges */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center text-base sm:text-lg font-black shadow-xs shrink-0">
              👨‍🍳
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-xs sm:text-sm font-black text-amber-500">
                  شاشة المطبخ KDS
                </h2>
                {pendingCount > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-500 border border-rose-500/40 animate-pulse">
                    🚨 {pendingCount} جديد
                  </span>
                )}
              </div>
            </div>
          </div>



          {/* Left: Quick Actions & SIDE MENU / DRAWER TOGGLE BUTTON */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Quick Accept All if Pending */}
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={handleAcknowledgeAllPending}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-1 shadow-sm transition active:scale-95 cursor-pointer"
                title="قبول جميع الطلبات الجديدة"
              >
                <Check className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">قبول الكل</span> ({pendingCount})
              </button>
            )}

            {/* 🔄 KDS Auto-Refresh with visual countdown timer */}
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border text-xs font-bold transition-all ${
              autoRefresh 
                ? theme === 'light' 
                  ? 'bg-amber-50 border-amber-200 text-amber-800 shadow-2xs' 
                  : 'bg-white border-slate-800 text-amber-300'
                : theme === 'light'
                  ? 'bg-white border-slate-200 text-slate-500'
                  : 'bg-white/50 border-slate-700 text-slate-600'
            }`}>
              <button
                type="button"
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg transition-all active:scale-95 cursor-pointer ${
                  autoRefresh
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-800 font-bold'
                }`}
                title={autoRefresh ? "إيقاف التحديث التلقائي للمطبخ" : "تفعيل التحديث التلقائي للمطبخ"}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: autoRefresh ? '2s' : undefined }} />
                <span className="hidden sm:inline">تحديث تلقائي</span>
                <span className="sm:hidden">تلقائي</span>
              </button>

              {autoRefresh ? (
                <div className="flex items-center gap-1 font-mono text-[11px] font-black shrink-0 px-1">
                  <Clock className="w-3 h-3 text-amber-500 animate-pulse" />
                  <span>{secondsLeft}ث</span>
                </div>
              ) : (
                <span className="text-[10px] opacity-75 font-normal px-1">متوقف</span>
              )}

              <button
                type="button"
                onClick={handlePollRefresh}
                disabled={isPolling}
                className={`p-1 rounded-lg transition-all hover:bg-black/10 dark:hover:bg-white/10 ${
                  isPolling ? 'animate-spin text-amber-500' : 'text-slate-500 dark:text-slate-600'
                }`}
                title="تحديث يدوي فوري الآن"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Sound Bell Toggle Button */}
            <button
              type="button"
              onClick={toggleSoundMute}
              className={`p-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                isSoundMuted 
                  ? 'bg-rose-950/40 text-rose-400 border-rose-800' 
                  : 'bg-emerald-950/40 text-emerald-400 border-emerald-800'
              }`}
              title={isSoundMuted ? 'الصوت مكتوم - انقر للتشغيل' : 'الصوت مفعل - انقر للكتم'}
            >
              {isSoundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* ☰ MASTER SIDE DRAWER TOGGLE BUTTON */}
            <button
              id="btn-kds-side-menu"
              type="button"
              onClick={() => setIsKdsDrawerOpen(true)}
              className="bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer relative"
              title="فتح القائمة الجانبية لأدوات وخيارات ومحطات المطبخ"
            >
              <Menu className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">خيارات وأدوات المطبخ</span>
              <span className="sm:hidden">القائمة</span>
              {outOfStockCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
              )}
            </button>

            {/* 🚪 زر الخروج دائماً آخر عنصر في الطرف النهائي للشريط */}
            <button
              id="btn-kds-exit"
              type="button"
              onClick={handleExitKDS}
              className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs p-1.5 sm:p-2 rounded-xl shadow-md flex items-center justify-center transition active:scale-95 cursor-pointer border border-rose-400/40 shrink-0"
              title="الخروج من شاشة المطبخ والرجوع إلى لوحة التحكم"
              aria-label="الخروج من شاشة المطبخ وتسجيل الخروج"
            >
              <LogOut className="w-4 h-4 stroke-[2.5] shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* 🚪 KDS SLIDE-OVER SIDE DRAWER (قائمة المطبخ الجانبية الفاخرة) */}
      {isKdsDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden font-cairo">
          {/* Backdrop Overlay */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsKdsDrawerOpen(false)}
          />

          {/* Drawer Container */}
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10 z-50">
            <div className={`w-screen max-w-sm sm:max-w-md shadow-2xl flex flex-col border-l transition-all animate-in slide-in-from-right duration-250 ${
              theme === 'light' 
                ? 'bg-white text-slate-900 border-slate-200' 
                : 'bg-white text-slate-900 border border-slate-200 shadow-xs border-slate-800'
            }`}>
              
              {/* Drawer Header */}
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center text-lg font-black shadow-xs">
                    👨‍🍳
                  </div>
                  <div>
                    <h3 className="font-black text-sm sm:text-base text-amber-500">
                      قائمة وخيارات المطبخ KDS
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-600">
                      فلترة المحطات، الأصناف، والطباعة الحرارية
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsKdsDrawerOpen(false)}
                  className="p-2 rounded-xl text-slate-600 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-white transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Body - Scrollable */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
                
                {/* 1. KITCHEN STATIONS SECTION (فلترة محطات المطبخ) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-500 flex items-center gap-1.5">
                      <Layers className="w-4 h-4" />
                      فلترة محطة المطبخ والطهي
                    </span>
                    <span className="text-[10px] text-slate-600">
                      {activeOrders.length} طلبات إجمالية
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: 'all', label: 'كل المحطات (عرض شامل)', icon: '🍽️', count: activeOrders.length },
                      { id: 'grill', label: 'محطة المشاوي والأطباق الساخنة', icon: '🔥', count: grillCount },
                      { id: 'beverage', label: 'محطة المشروبات والبار', icon: '🍹', count: beverageCount },
                      { id: 'dessert', label: 'محطة الحلويات والمقبلات', icon: '🍰', count: dessertCount },
                      { id: 'kitchen', label: 'محطة المطبخ العام والتحضير', icon: '🍳', count: kitchenCount },
                    ].map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setSelectedStation(st.id as any);
                          setKdsTab('active');
                          setIsKdsDrawerOpen(false);
                        }}
                        className={`w-full p-3 rounded-2xl border text-right text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                          selectedStation === st.id && kdsTab === 'active'
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-sm ring-2 ring-amber-500/30'
                            : theme === 'light'
                            ? 'bg-white hover:bg-white text-slate-800 border-slate-200'
                            : 'bg-white/80 hover:bg-slate-750 text-slate-800 border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-lg">{st.icon}</span>
                          <span className="font-black">{st.label}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. KITCHEN TOOLS & SETTINGS (أدوات وإعدادات المطبخ) */}
                <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-black text-amber-500 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4" />
                    أدوات وإعدادات المطبخ
                  </span>

                  <div className="space-y-2">
                    {/* 86 Out of Stock Manager */}
                    <button
                      type="button"
                      onClick={() => {
                        setIs86ModalOpen(true);
                        setIsKdsDrawerOpen(false);
                      }}
                      className={`w-full p-3 rounded-2xl border text-right text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                        outOfStockCount > 0
                          ? 'bg-rose-950/60 text-rose-300 border-rose-800 hover:bg-rose-900'
                          : theme === 'light'
                          ? 'bg-white hover:bg-white text-slate-800 border-slate-200'
                          : 'bg-white/80 hover:bg-slate-750 text-slate-800 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
                          <AlertOctagon className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-black">إدارة الأصناف النافدة ('86')</span>
                          <span className="text-[10px] opacity-75 font-normal">إيقاف الأطباق المنتهية فوراً</span>
                        </div>
                      </div>
                      {outOfStockCount > 0 ? (
                        <span className="bg-rose-600 text-white text-[10px] px-2.5 py-0.5 rounded-full font-black animate-pulse">
                          {outOfStockCount} نافد
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-500 font-bold bg-emerald-500/15 px-2 py-0.5 rounded-full">
                          الكل متوفر ✓
                        </span>
                      )}
                    </button>

                    {/* Thermal Auto-Print Setting */}
                    <button
                      type="button"
                      onClick={toggleAutoPrint}
                      className={`w-full p-3 rounded-2xl border text-right text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                        autoPrintEnabled
                          ? 'bg-amber-950/40 text-amber-300 border-amber-600'
                          : theme === 'light'
                          ? 'bg-white hover:bg-white text-slate-800 border-slate-200'
                          : 'bg-white/80 hover:bg-slate-750 text-slate-800 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                          <Printer className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-black">طباعة بونات المطبخ الحرارية</span>
                          <span className="text-[10px] opacity-75 font-normal">طباعة آلية فور وصول أي طلب</span>
                        </div>
                      </div>
                      <span className={`text-[10px] px-2.5 py-1 rounded-xl font-black ${
                        autoPrintEnabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-slate-800'
                      }`}>
                        {autoPrintEnabled ? 'تلقائي ✅' : 'يدوي 🖨️'}
                      </span>
                    </button>

                    {/* Switch between Live Orders and Archive */}
                    <button
                      type="button"
                      onClick={() => {
                        setKdsTab(kdsTab === 'active' ? 'completed' : 'active');
                        setIsKdsDrawerOpen(false);
                      }}
                      className={`w-full p-3 rounded-2xl border text-right text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                        kdsTab === 'completed'
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700'
                          : theme === 'light'
                          ? 'bg-white hover:bg-white text-slate-800 border-slate-200'
                          : 'bg-white/80 hover:bg-slate-750 text-slate-800 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                          <Archive className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-black">
                            {kdsTab === 'active' ? 'أرشيف الطلبات المسلّمة اليوم' : 'العودة للطلبات الحية'}
                          </span>
                          <span className="text-[10px] opacity-75 font-normal">
                            {kdsTab === 'active' ? `سجل الطلبات المكتملة (${completedOrders.length})` : `الطلبات الجارية (${activeOrders.length})`}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-700 text-slate-800 font-mono font-bold">
                        {kdsTab === 'active' ? completedOrders.length : activeOrders.length}
                      </span>
                    </button>

                    {/* Kitchen Bell Test */}
                    <button
                      type="button"
                      onClick={handleTestKitchenBell}
                      className={`w-full p-3 rounded-2xl border text-right text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white hover:bg-white text-slate-800 border-slate-200'
                          : 'bg-white/60 hover:bg-slate-750 text-slate-800 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-black">تجربة رنين جرس المطبخ 🔊</span>
                          <span className="text-[10px] opacity-75 font-normal">اختبار مستوى الصوت والإنذار</span>
                        </div>
                      </div>
                      <span className="text-[10px] text-amber-500 font-black">تجربة الرنين</span>
                    </button>
                  </div>
                </div>

                {/* 3. DISPLAY & ORIENTATION CONTROLS (أدوات العرض والتشغيل) */}
                <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-black text-amber-500 flex items-center gap-1.5">
                    <Settings className="w-4 h-4" />
                    خيارات العرض والتابلت
                  </span>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Day / Night Mode */}
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="p-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 bg-white dark:bg-white border-slate-200 dark:border-slate-700 transition cursor-pointer hover:scale-102 active:scale-98"
                    >
                      {theme === 'light' ? (
                        <>
                          <Moon className="w-4 h-4 text-indigo-500" />
                          <span>الوضع الليلي 🌙</span>
                        </>
                      ) : (
                        <>
                          <Sun className="w-4 h-4 text-amber-500" />
                          <span>الوضع النهاري ☀️</span>
                        </>
                      )}
                    </button>

                    {/* Rotation Toggle */}
                    <button
                      type="button"
                      onClick={toggleOrientation}
                      className={`p-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer hover:scale-102 active:scale-98 ${
                        orientation === 'landscape'
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-white dark:bg-white border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>{orientation === 'landscape' ? 'أفقي 📟' : 'عمودي 📱'}</span>
                    </button>

                    {/* Fullscreen Button */}
                    <button
                      type="button"
                      onClick={toggleFullscreenHandler}
                      className="col-span-2 p-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400 transition cursor-pointer shadow-xs active:scale-98"
                    >
                      {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      <span>{isFullscreen ? 'تصغير الشاشة ↙' : 'ملء الشاشة الكامل وتوسيع المساحة ↗'}</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Drawer Footer */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-center shrink-0">
                <button
                  type="button"
                  onClick={() => setIsKdsDrawerOpen(false)}
                  className="w-full py-2 rounded-xl bg-white dark:bg-white hover:bg-slate-200 text-slate-700 dark:text-slate-800 border border-slate-200 font-bold text-xs transition cursor-pointer"
                >
                  إغلاق القائمة ✕
                </button>
                <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5">
                  <button
                    type="button"
                    onClick={handleExitKDS}
                    className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition cursor-pointer flex items-center justify-center gap-2 shadow-md active:scale-95 shrink-0"
                    title="الخروج للوحة التحكم"
                    aria-label="الخروج من شاشة المطبخ وتسجيل الخروج"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* 🌟 100% SCREEN VIEW: HIGH-CONTRAST KITCHEN TICKETS GRID */}
      {kdsTab === 'active' && (
        <div className={`grid gap-3 sm:gap-3.5 w-full ${
          orientation === 'landscape' 
            ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5' 
            : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
        }`}>
          {isSyncing || isLoading ? (
            <div className="col-span-full">
              <KDSSkeletonLoader theme={theme} orientation={orientation} />
            </div>
          ) : filteredActiveOrders.length === 0 ? (
            <div className={`col-span-full text-center py-16 rounded-3xl font-bold border space-y-2 ${
              theme === 'light' ? 'bg-white border-slate-200 text-slate-500 shadow-2xs' : 'bg-white/90 border-slate-800 text-slate-600'
            }`}>
              <div className="text-4xl">👨‍🍳</div>
              <p className="text-sm font-black">لا توجد طلبات جارية لهذه المحطة حالياً</p>
              <p className="text-xs opacity-75">جميع طلبات المحطة المختارة جاهزة أو تم تسليمها!</p>
              <button
                type="button"
                onClick={() => setSelectedStation('all')}
                className="mt-2 text-xs font-black text-amber-500 hover:underline inline-block"
              >
                عرض كافة محطات المطبخ 🍽️
              </button>
            </div>
          ) : (
            filteredActiveOrders.map((o) => {
              const isReady = o.status === 'ready';
              const isPending = o.status === 'pending';
              const isDeliveryOrTakeout = o.type === 'توصيل' || o.type === 'سفري' || (o.type as string) === 'delivery' || (o.type as string) === 'takeout';

              let typeBadgeClass = "bg-amber-500 text-slate-950 font-black";
              if (o.type === 'توصيل') typeBadgeClass = "bg-emerald-600 text-white";
              if (o.type === 'سفري') typeBadgeClass = "bg-purple-600 text-white";

              return (
                <div 
                  key={o.id} 
                  className={`border-2 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between transition-all shadow-md ${
                    theme === 'light' 
                      ? 'bg-white border-slate-200 text-slate-900' 
                      : 'bg-white border-slate-800 text-white'
                  } ${
                    isReady 
                      ? 'border-emerald-500 ring-2 ring-emerald-500/30' 
                      : isPending
                      ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/5'
                      : theme === 'light' ? 'hover:border-amber-400' : 'hover:border-amber-500/50'
                  }`}
                >
                  <div className="space-y-2.5">
                    {/* Ticket Header */}
                    <div className={`flex justify-between items-start border-b pb-2 ${
                      theme === 'light' ? 'border-slate-100' : 'border-slate-800'
                    }`}>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-lg text-amber-500 font-mono">#{o.id.slice(-4)}</span>
                          {(o.orderSource === 'ai_phone_call' || o.isAiPhoneOrder) && (
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black flex items-center gap-1 shadow-xs animate-pulse">
                              <PhoneCall className="w-2.5 h-2.5" /> هاتف AI
                            </span>
                          )}
                          {isPending && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-rose-500 text-white font-black animate-pulse">
                              جديد
                            </span>
                          )}
                        </div>
                        <span className={`text-[11px] block font-mono ${theme === 'light' ? 'text-slate-500' : 'text-slate-600'}`}>
                          ⏱️ {o.time}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={`px-2.5 py-1 rounded-xl text-xs font-black shadow-xs ${typeBadgeClass}`}>
                          {o.table}
                        </span>
                        {/* Quick Thermal Reprint Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setTicketOrderToPrint(o);
                            setTicketInitialStation(selectedStation === 'all' ? 'all' : selectedStation);
                            setIsTicketModalOpen(true);
                          }}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            theme === 'light' 
                              ? 'bg-white hover:bg-amber-100 text-slate-700 border-slate-200' 
                              : 'bg-white hover:bg-slate-750 text-slate-800 border-slate-700'
                          }`}
                          title="طباعة بون المطبخ الحراري"
                        >
                          <Printer className="w-3.5 h-3.5 text-amber-500" />
                        </button>
                      </div>
                    </div>

                    {/* Customer info for Delivery */}
                    {o.customer && o.customer.address && (
                      <div className={`p-2 rounded-xl text-[11px] border font-bold ${
                        theme === 'light' 
                          ? 'bg-cyan-50 border-cyan-200 text-cyan-900' 
                          : 'bg-white border-cyan-800/60 text-cyan-300'
                      }`}>
                        📍 {o.customer.name} ({o.customer.phone})
                      </div>
                    )}

                    {/* High-Readability Dishes List */}
                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                      {o.items.map((i, idx) => {
                        const isDone = !!checkedItems[`${o.id}-${idx}`];
                        const itemStation = i.station || 'kitchen';
                        const isTargetStation = selectedStation === 'all' || itemStation === selectedStation;

                        return (
                          <div 
                            key={idx} 
                            onClick={() => toggleItemCheck(o.id, idx)}
                            className={`p-2 rounded-xl border transition cursor-pointer flex flex-col gap-1 ${
                              isDone 
                                ? theme === 'light'
                                ? 'bg-white border-slate-200 line-through opacity-40 text-slate-600'
                                : 'bg-white/30 border-slate-800 line-through opacity-40' 
                                : !isTargetStation
                                  ? 'opacity-40 border-slate-200 dark:border-slate-800'
                                  : theme === 'light'
                                    ? 'bg-white border-slate-200 hover:border-amber-400 text-slate-900'
                                    : 'bg-white/90 border-slate-750 hover:border-amber-500/40 text-white'
                            }`}
                          >
                            <div className="flex justify-between items-center gap-2">
                              <div className="flex items-center gap-2 flex-1">
                                <span className={`w-4 h-4 rounded-md border flex items-center justify-center text-[10px] shrink-0 font-black ${
                                  isDone 
                                    ? 'bg-emerald-600 border-emerald-500 text-white' 
                                    : theme === 'light' 
                                      ? 'border-slate-300 bg-white text-slate-600' 
                                      : 'border-slate-600 bg-white'
                                }`}>
                                  {isDone && '✓'}
                                </span>
                                <span className={`font-black text-xs sm:text-sm leading-tight ${theme === 'light' ? 'text-slate-900' : 'text-slate-900'}`}>
                                  {i.name}
                                </span>
                              </div>

                              <span className="bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-lg text-xs font-mono shrink-0 shadow-2xs">
                                x{i.qty}
                              </span>
                            </div>

                            {/* Modifiers & Notes */}
                            {((i.modifiers && i.modifiers.length > 0) || i.notes) && (
                              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200 dark:border-slate-700/60 text-[10px]">
                                {i.modifiers?.map((mod, mIdx) => (
                                  <span key={mIdx} className="bg-amber-400/20 text-amber-800 dark:text-amber-300 border border-amber-400/40 font-bold px-1.5 py-0.2 rounded-md">
                                    ⚡ {mod}
                                  </span>
                                ))}
                                {i.notes && (
                                  <span className="bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-500/40 font-bold px-1.5 py-0.2 rounded-md italic">
                                    📝 {i.notes}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Order Notes */}
                    {o.notes && (
                      <div className={`text-[11px] p-2 rounded-xl border font-bold ${
                        theme === 'light'
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-amber-950/40 text-amber-300 border-amber-800/30'
                      }`}>
                        📝 ملاحظة: {o.notes}
                      </div>
                    )}
                  </div>

                  {/* PROMINENT TICKET ACTION BUTTON */}
                  <div className={`pt-2.5 mt-2 border-t ${theme === 'light' ? 'border-slate-100' : 'border-slate-800'} space-y-1.5`}>
                    {!isReady ? (
                      <button 
                        type="button"
                        onClick={() => handleMarkOrderReady(o)}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white text-xs sm:text-sm font-black py-3 rounded-xl transition flex items-center justify-center gap-2 shadow-md cursor-pointer"
                      >
                        <span className="text-base">🍱</span>
                        <span>جاهز للتسليم 🔔</span>
                      </button>
                    ) : (
                      <div className="space-y-1.5">
                        <div className={`border text-[11px] p-1.5 rounded-xl text-center font-black flex items-center justify-center gap-1.5 ${
                          theme === 'light'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                        }`}>
                          <Bell className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
                          <span>
                            {isDeliveryOrTakeout 
                              ? (o.assignedDriver 
                                  ? `🛵 تم تكليف: ${o.assignedDriver} (قيد التوصيل)` 
                                  : '🛵 تم إرسال إشعار للكاشير لتحديد السائق الأول!') 
                              : '🔔 تم إشعار النادل بأن الطلب جاهز للتسليم!'}
                          </span>
                        </div>
                        <button 
                          type="button"
                          onClick={() => onUpdateStatus(o.id, 'delivered')}
                          className={`w-full text-xs font-bold py-2 rounded-xl transition flex items-center justify-center gap-1 border cursor-pointer ${
                            theme === 'light'
                              ? 'bg-white hover:bg-slate-200 text-slate-700 border-slate-200'
                              : 'bg-white hover:bg-slate-750 text-slate-800 border-slate-700'
                          }`}
                        >
                          <CheckCheck className="w-4 h-4 text-emerald-400" /> تسليم مباشر وتفريغ
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* COMPLETED / DELIVERED ORDERS HISTORY TAB */}
      {kdsTab === 'completed' && (
        <div className={`border rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm ${
          theme === 'light' ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
        }`}>
          <div className={`flex items-center justify-between border-b pb-3 ${theme === 'light' ? 'border-slate-200' : 'border-slate-800'}`}>
            <h3 className="font-extrabold text-sm sm:text-base text-emerald-500 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              سجل الطلبات المسلّمة اليوم ({completedOrders.length})
            </h3>
            <button
              type="button"
              onClick={() => setKdsTab('active')}
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3 py-1.5 rounded-xl transition cursor-pointer"
            >
              العودة للطلبات الحية
            </button>
          </div>

          {completedOrders.length === 0 ? (
            <div className="text-center py-12 text-slate-500 font-bold text-xs">
              لا توجد طلبات مسلّمة في السجل اليوم حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className={`font-bold border-b ${
                  theme === 'light' ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  <tr>
                    <th className="p-3">رقم الطلب</th>
                    <th className="p-3">الطاولة / المكان</th>
                    <th className="p-3">الأصناف والأطباق</th>
                    <th className="p-3">الوقت</th>
                    <th className="p-3">الإجمالي</th>
                    <th className="p-3">الإجراء</th>
                  </tr>
                </thead>
                <tbody className={theme === 'light' ? 'divide-y divide-slate-200' : 'divide-y divide-slate-800'}>
                  {completedOrders.map((o) => (
                    <tr key={o.id} className={theme === 'light' ? 'hover:bg-slate-50' : 'hover:bg-slate-800/60'}>
                      <td className={`p-3 font-mono font-bold tabular-nums ${theme === 'light' ? 'text-amber-600' : 'text-amber-400'}`}>#{o.id.slice(-4)}</td>
                      <td className="p-3 font-bold">{o.table}</td>
                      <td className={`p-3 ${theme === 'light' ? 'text-slate-600' : 'text-slate-300'}`}>
                        {o.items.map(i => `${i.qty}x ${i.name}`).join('، ')}
                      </td>
                      <td className="p-3 font-mono tabular-nums">{o.time}</td>
                      <td className="p-3 font-bold tabular-nums">{o.total} {siteSettings.currency}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(o.id, 'preparing')}
                          className={`font-bold text-[11px] underline cursor-pointer ${theme === 'light' ? 'text-amber-600 hover:text-amber-700' : 'text-amber-400 hover:text-amber-300'}`}
                        >
                          إعادة للتحضير ↩
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* OUT OF STOCK ('86') MANAGER MODAL */}
      {is86ModalOpen && (
        <OutOfStockManagerModal
          isOpen={is86ModalOpen}
          onClose={() => setIs86ModalOpen(false)}
          menuItems={menuItems}
          siteSettings={siteSettings}
          onToggleItemAvailability={onToggleItemAvailability || (() => {})}
        />
      )}

      {/* KITCHEN TICKET MODAL */}
      {isTicketModalOpen && ticketOrderToPrint && (
        <KitchenTicketModal
          onClose={() => {
            setIsTicketModalOpen(false);
            setTicketOrderToPrint(null);
          }}
          order={ticketOrderToPrint}
          siteSettings={siteSettings}
          initialStation={ticketInitialStation}
        />
      )}

    </div>
  );
};
