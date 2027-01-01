import React, { useState } from 'react';
import { MenuItem, Order, StaffUser, SpecialOffer, SiteSettings, Driver, SaaSTenant } from '../../types';
import { 
  Utensils, Tag, Users, ShieldCheck, Sparkles, 
  ShoppingBag, Printer, ArrowUpRight, ArrowLeft,
  CreditCard, ExternalLink, RefreshCw, Package, Truck, Lock, Zap, BarChart3, 
  MessageSquareText, Monitor, Receipt, Star, LayoutGrid, Clock, CheckCircle2, Info, Bot,
  Settings, LogOut, Globe, ChevronDown, Check, AlertTriangle
} from 'lucide-react';
import { getPlanFeatureLimits } from '../../utils/planFeatures';
import { NotificationCenter } from '../NotificationCenter';
import { openSafeExternalUrl } from '../../utils/uiFeedback';
import { getTenantExpiryReminderInfo } from '../../utils/subscriptionReminders';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { MenuProBrandMark } from '../common/MenuProBrandMark';

interface AdminOverviewSectionProps {
  siteSettings: SiteSettings;
  menuItems: MenuItem[];
  orders: Order[];
  offers: SpecialOffer[];
  staffUsers: StaffUser[];
  drivers: Driver[];
  tenant?: SaaSTenant | null;
  isSuperAdmin?: boolean;
  onSelectSection: (sectionId: string) => void;
  onOpenQRStandModal: () => void;
  onOpenWhatsAppBroadcaster?: () => void;
  onNavigateView?: (view: string) => void;
  onOpenRenewalModal?: () => void;
  onOpenPrintMaterialsOrder?: () => void;
  onOpenGeminiAssistant?: () => void;
  onOpenQuickMenu60s?: () => void;

  // New control props moved from AdminView top bar
  currentLanguage?: 'ar' | 'tr' | 'en';
  onLanguageChange?: (lang: 'ar' | 'tr' | 'en') => void;
  onOpenSettings?: () => void;
  notifications?: any[];
  onMarkNotificationAsRead?: (id: string) => void;
  onMarkAllNotificationsAsRead?: () => void;
  onClearNotification?: (id: string) => void;
  onApproveTenant?: (id: number) => void;
  onActivateDomain?: (id: number, domain: string) => void;
  onUpgradeTenantPlan?: (id: number, plan: string) => void;
  tenants?: SaaSTenant[];
  currentTenantId?: number;
  currentTenantSlug?: string;
  onLogout?: () => void;
}

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  siteSettings,
  menuItems,
  orders,
  offers,
  staffUsers,
  drivers,
  tenant,
  isSuperAdmin = false,
  onSelectSection,
  onOpenQRStandModal,
  onOpenRenewalModal,
  onOpenPrintMaterialsOrder,
  onOpenQuickMenu60s,

  // New control props destructured
  currentLanguage = 'ar',
  onLanguageChange,
  onOpenSettings,
  notifications = [],
  onMarkNotificationAsRead,
  onMarkAllNotificationsAsRead,
  onClearNotification,
  onApproveTenant,
  onActivateDomain,
  onUpgradeTenantPlan,
  tenants = [],
  currentTenantId,
  currentTenantSlug,
  onLogout,
}) => {
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);

  const activeOffersCount = offers.filter(o => o.active !== false).length;
  const totalTeamCount = staffUsers.length + drivers.length;
  const todayRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const planLimits = getPlanFeatureLimits(tenant?.plan || siteSettings.currentPlan);
  const currency = siteSettings.currency || 'TL';

  // Today's WhatsApp vs POS Orders Stats Breakdown
  const totalOrdersCount = orders.length;
  const whatsappOrders = orders.filter(o => 
    (o.notes && (o.notes.includes('واتساب') || o.notes.includes('WhatsApp'))) || 
    o.paymentMethod === 'whatsapp' || 
    (o as any).source === 'whatsapp'
  );
  const whatsappCount = whatsappOrders.length;
  const whatsappRevenue = whatsappOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  const posOrders = orders.filter(o => !whatsappOrders.includes(o));
  const posCount = posOrders.length;
  const posRevenue = posOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  const whatsappPct = totalOrdersCount > 0 ? Math.round((whatsappCount / totalOrdersCount) * 100) : 0;
  const posPct = totalOrdersCount > 0 ? (100 - whatsappPct) : 100;

  // Recent 5 Orders
  const recentOrders = [...orders].slice(0, 5);
  const expiryInfo = getTenantExpiryReminderInfo(tenant, 3);
  const showExpiryAlert = expiryInfo.status === 'expired' || expiryInfo.status === 'expiring_soon';

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">

      {/* ⏰ 3-Day Subscription Expiry Reminder Banner */}
      {showExpiryAlert && (
        <div
          className={`rounded-3xl p-4 sm:p-5 border-2 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            expiryInfo.status === 'expired'
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                expiryInfo.status === 'expired'
                  ? 'bg-rose-600 text-white'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-start">
              <div className="text-sm sm:text-base font-black flex items-center gap-2 flex-wrap">
                <span>
                  {expiryInfo.status === 'expired'
                    ? 'انتهت صلاحية اشتراكك — جدّد الآن لتفادي توقف المنيو والكاشير'
                    : `تنبيه: يتبقى ${expiryInfo.daysRemaining} ${
                        expiryInfo.daysRemaining === 1 ? 'يوم واحد' : 'أيام'
                      } فقط على انتهاء اشتراكك`}
                </span>
                {expiryInfo.expiryFormatted && expiryInfo.expiryFormatted !== '—' && (
                  <span className="text-[11px] font-mono bg-white/80 px-2 py-0.5 rounded-lg border border-black/10">
                    <bdi dir="ltr">{expiryInfo.expiryFormatted}</bdi>
                  </span>
                )}
              </div>
              <p className="text-xs opacity-85 mt-1">
                يمكنك تجديد الباقة فوراً خلال ثوانٍ عبر بوابة Menu Pro الرسمية دون فقدان أي بيانات أو طلبات.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onOpenRenewalModal && (
              <button
                type="button"
                onClick={onOpenRenewalModal}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition active:scale-95 ${
                  expiryInfo.status === 'expired'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>جدّد اشتراكك الآن</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openSafeExternalUrl(expiryInfo.renewalUrl)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>التجديد عبر الموقع الرئيسي</span>
            </button>
          </div>
        </div>
      )}

      {/* Executive Status Banner */}
      <div className="bg-gradient-to-r from-[#5A2D82] via-indigo-900 to-indigo-950 text-white rounded-2xl p-5 sm:p-6 border border-indigo-800 shadow-xl relative">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 sm:gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/10 border border-white/20 text-white flex items-center justify-center text-2xl font-black shadow-md shrink-0 overflow-hidden">
              {siteSettings.logoUrl ? (
                <img src={siteSettings.logoUrl} alt={siteSettings.brandName} className="w-full h-full object-cover rounded-2xl" />
              ) : (
                <MenuProBrandMark size={40} inverted />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-[10px] font-bold bg-white/15 text-amber-300 border border-white/20 px-2.5 py-0.5 rounded-md">
                  لوحة المؤشرات والملخص الرئيسي
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-2xl font-black text-white">
                  أهلاً بك في لوحة تحكم {siteSettings.brandName || 'المنظومة'}
                </h1>
                <span className="text-xs bg-emerald-500 text-white px-2.5 py-0.5 rounded-md font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  نشط ومفعل
                </span>
                <span className="text-[11px] bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-md font-black">
                  {planLimits.badge}
                </span>
              </div>
              <p className="text-xs text-indigo-100 mt-1 max-w-xl">
                متابعة أداء المبيعات، الطلبات الحية، وتقارير التشغيل اليومية مباشرة من لوحة التحكم.
              </p>
            </div>
          </div>

          {/* Controls Dock moved from top header (Language select dropdown, settings, notifications, logout) */}
          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/15 shadow-md shrink-0 self-end md:self-auto flex-wrap relative z-20">
            {/* Language Selector Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                className="h-8 px-2.5 rounded-xl text-[11px] sm:text-xs font-black bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 border border-white/10 transition active:scale-95 cursor-pointer shrink-0"
                title="تغيير اللغة / Dil Değiştir / Language"
              >
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                <span>{currentLanguage.toUpperCase()}</span>
                <ChevronDown className={`w-3 h-3 text-white/60 transition-transform duration-200 ${isLangDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isLangDropdownOpen && (
                <>
                  {/* Backdrop for click outside */}
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsLangDropdownOpen(false)} 
                  />
                  <div className="absolute right-0 sm:right-auto sm:left-0 top-full mt-2 w-32 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 p-1.5 space-y-1">
                    {([
                      { code: 'ar', label: 'العربية', flag: '🇸🇦' },
                      { code: 'tr', label: 'Türkçe', flag: '🇹🇷' },
                      { code: 'en', label: 'English', flag: '🇬🇧' }
                    ] as const).map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          onLanguageChange?.(lang.code);
                          setIsLangDropdownOpen(false);
                        }}
                        className={`w-full text-right px-3 py-1.5 text-xs font-bold rounded-xl transition flex items-center justify-between cursor-pointer ${
                          currentLanguage === lang.code
                            ? 'bg-amber-400 text-slate-950 font-black'
                            : 'text-slate-300 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>{lang.flag}</span>
                          <span>{lang.label}</span>
                        </span>
                        {currentLanguage === lang.code && <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="h-5 w-px bg-white/10 mx-0.5" />

            {/* 📲 Install PWA App Button */}
            <PWAInstallButton variant="dark" />

            {/* Live Menu Preview Button 📱 */}
            <button
              type="button"
              onClick={() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                const slug = tenant?.slug || siteSettings.slug || 'menu';
                const liveUrl = `${origin}/m/qr/${slug}`;
                openSafeExternalUrl(liveUrl);
              }}
              className="h-8 px-2.5 rounded-xl text-[11px] sm:text-xs font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 shadow-md transition active:scale-95 cursor-pointer shrink-0"
              title="معاينة المنيو الحي للزبائن في نافذة جديدة 📱"
            >
              <ExternalLink className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="hidden sm:inline">معاينة المنيو الحي 📱</span>
              <span className="sm:hidden">المنيو 📱</span>
            </button>

            {/* ⚙️ Settings */}
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-white border border-white/10 flex items-center justify-center transition shadow-xs cursor-pointer active:scale-95 shrink-0"
              title="إعدادات المنظومة والمطعم ⚙️"
            >
              <Settings className="w-4 h-4 hover:rotate-45 transition-transform" />
            </button>

            {/* 🔔 Notifications */}
            {notifications && (
              <NotificationCenter 
                notifications={notifications}
                onMarkAsRead={onMarkNotificationAsRead}
                onMarkAllAsRead={onMarkAllNotificationsAsRead}
                onClearNotification={onClearNotification}
                onApproveTenant={onApproveTenant}
                onActivateDomain={onActivateDomain}
                onUpgradeTenantPlan={onUpgradeTenantPlan}
                tenants={tenants}
                currentTenantId={currentTenantId || 0}
                currentTenantSlug={currentTenantSlug || siteSettings.slug}
                isSuperAdmin={isSuperAdmin}
                isDark={true}
                triggerClassName="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 flex items-center justify-center transition shadow-xs cursor-pointer active:scale-95 shrink-0"
              />
            )}

            {/* ➔ Logout (Always Last Element at End Edge) */}
            <button
              type="button"
              onClick={onLogout}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-rose-600 text-white border border-white/10 flex items-center justify-center transition shadow-xs cursor-pointer active:scale-95 shrink-0"
              title="تسجيل الخروج من لوحة التحكم"
              aria-label="تسجيل الخروج من لوحة التحكم"
            >
              <LogOut className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-black text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
            <LayoutGrid className="w-4 h-4 text-[#5A2D82]" />
            <span>الوصول السريع للأقسام والشاشات</span>
          </h2>
          <span className="text-[11px] text-slate-500">انقر لفتح أي قسم مباشرة</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => onSelectSection('staff')}
            className="p-3.5 bg-white hover:bg-purple-50/50 rounded-2xl border border-slate-200 hover:border-[#5A2D82] transition group text-right flex flex-col justify-between space-y-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#5A2D82] text-amber-300 flex items-center justify-center transition">
              <Monitor className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 block leading-tight">الفريق والشاشات</span>
              <span className="text-[10px] text-slate-500 font-bold">الموظفون والروابط المباشرة</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('analytics')}
            className="p-3.5 bg-white hover:bg-indigo-50/50 rounded-2xl border border-slate-200 hover:border-indigo-500 transition group text-right flex flex-col justify-between space-y-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center transition">
              <BarChart3 className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 block leading-tight">التقارير والتحليلات</span>
              <span className="text-[10px] text-slate-500 font-bold">رسوم بيانية ومبيعات</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('menu')}
            className="p-3.5 bg-white hover:bg-amber-50/50 rounded-2xl border border-slate-200 hover:border-amber-400 transition group text-right flex flex-col justify-between space-y-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center transition">
              <Utensils className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 block leading-tight">قائمة الطعام</span>
              <span className="text-[10px] text-amber-700 font-bold tabular-nums">{menuItems.length} وجبة وصنف</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('orders')}
            className="p-3.5 bg-white hover:bg-emerald-50/50 rounded-2xl border border-slate-200 hover:border-emerald-400 transition group text-right flex flex-col justify-between space-y-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center transition">
              <Receipt className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 block leading-tight">سجل الطلبات</span>
              <span className="text-[10px] text-emerald-700 font-bold tabular-nums">{orders.length} طلب مسجل</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('staff')}
            className="p-3.5 bg-white hover:bg-indigo-50/50 rounded-2xl border border-slate-200 hover:border-indigo-400 transition group text-right flex flex-col justify-between space-y-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center transition">
              <Users className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 block leading-tight">طاقم العمل</span>
              <span className="text-[10px] text-slate-500 font-bold tabular-nums">{totalTeamCount} حساب وصلاحية</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('invoice-hardware-hub')}
            className="p-3.5 bg-white hover:bg-amber-50/50 rounded-2xl border border-slate-200 hover:border-amber-400 transition group text-right flex flex-col justify-between space-y-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center transition">
              <Printer className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 block leading-tight">الفواتير والطباعة</span>
              <span className="text-[10px] text-slate-500 font-bold">الضرائب وستاندات A5</span>
            </div>
          </button>
        </div>
      </div>

      {/* 📊 3. 4 Primary Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* 1. Menu Items Card */}
        <div 
          onClick={() => onSelectSection('menu')}
          className="bg-white hover:bg-amber-50/50 p-5 rounded-3xl border border-slate-200 hover:border-amber-300 shadow-sm transition group cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center group-hover:scale-110 transition">
              <Utensils className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-100">
              قائمة الطعام
            </span>
          </div>
          <div>
            <span className="text-3xl font-black text-slate-900 block">{menuItems.length}</span>
            <span className="text-xs font-bold text-slate-500 mt-0.5 block">أطباق وأصناف بالمنيو</span>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-amber-600 font-bold">
            <span>إدارة وتعديل الأصناف</span>
            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-[-2px] transition" />
          </div>
        </div>

        {/* 2. Active Offers Card */}
        <div 
          onClick={() => onSelectSection('offers')}
          className="bg-white hover:bg-amber-50/50 p-5 rounded-3xl border border-slate-200 hover:border-amber-300 shadow-sm transition group cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center group-hover:scale-110 transition">
              <Tag className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-100">
              العروض والخصومات
            </span>
          </div>
          <div>
            <span className="text-3xl font-black text-slate-900 block">{activeOffersCount}</span>
            <span className="text-xs font-bold text-slate-500 mt-0.5 block">عروض وتخفيضات نشطة</span>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-amber-600 font-bold">
            <span>إدارة العروض الترويجية</span>
            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-[-2px] transition" />
          </div>
        </div>

        {/* 3. Team & Staff Card */}
        <div 
          onClick={() => onSelectSection('staff')}
          className="bg-white hover:bg-indigo-50/50 p-5 rounded-3xl border border-slate-200 hover:border-indigo-300 shadow-sm transition group cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition">
              <Users className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100">
              الكادر والصلاحيات
            </span>
          </div>
          <div>
            <span className="text-3xl font-black text-slate-900 block">{totalTeamCount}</span>
            <span className="text-xs font-bold text-slate-500 mt-0.5 block">{staffUsers.length} موظف + {drivers.length} سائق</span>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-indigo-600 font-bold">
            <span>إدارة الحسابات والصلاحيات</span>
            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-[-2px] transition" />
          </div>
        </div>

        {/* 4. Subscription Status Card */}
        <div 
          onClick={() => onSelectSection('subscription')}
          className="bg-white hover:bg-emerald-50/50 p-5 rounded-3xl border border-slate-200 hover:border-emerald-300 shadow-sm transition group cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
              الاشتراك والترقية
            </span>
          </div>
          <div>
            <span className="text-sm sm:text-base font-black text-emerald-800 block truncate">
              {planLimits.tierNameAr}
            </span>
            <span className="text-xs font-bold text-slate-500 mt-0.5 block">
              {siteSettings.customDomain ? `دومين مخصص (${siteSettings.customDomain})` : 'المنيو والكاشير مفعلان ⚡'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-emerald-600 font-bold">
            <span>إدارة الباقة والترقية 💳</span>
            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-[-2px] transition" />
          </div>
        </div>

      </div>

      {/* 📊 4. Today's WhatsApp vs POS Orders Quick Stats Widget */}
      <div className="bg-white text-slate-900 rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-200">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <span>إحصائيات طلبات اليوم: الواتساب 💬 مقارنة بالكاشير التقليدي 💻</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                مقارنة حية لعدد وحجم مبيعات الطلبات القادمة عبر واتساب المباشر مقابل كاشير الصالون
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full">
              إجمالي اليوم: {totalOrdersCount} طلب ({todayRevenue.toLocaleString()} {currency})
            </span>
            <button
              type="button"
              onClick={() => onSelectSection('analytics')}
              className="text-xs font-bold text-purple-700 hover:text-purple-900 px-2.5 py-1 bg-purple-50 hover:bg-purple-100 rounded-lg border border-purple-200 transition cursor-pointer flex items-center gap-1"
            >
              <span>فتح التحليلات الكاملة</span>
              <ArrowLeft className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* WhatsApp Stats Card */}
          <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-2xl space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black text-emerald-700 flex items-center gap-1.5">
                <MessageSquareText className="w-4 h-4" />
                <span>طلبات الواتساب المباشرة</span>
              </span>
              <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-lg">
                {whatsappPct}% من الإجمالي
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black text-slate-900">{whatsappCount} <span className="text-xs font-normal text-slate-500">طلب</span></span>
              <span className="text-sm font-black text-emerald-700">{whatsappRevenue.toLocaleString()} {currency}</span>
            </div>
          </div>

          {/* POS Cashier Stats Card */}
          <div className="bg-indigo-50/60 border border-indigo-200 p-4 rounded-2xl space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black text-indigo-700 flex items-center gap-1.5">
                <Monitor className="w-4 h-4" />
                <span>طلبات الكاشير والصالة المباشرة</span>
              </span>
              <span className="text-xs font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-lg">
                {posPct}% من الإجمالي
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black text-slate-900">{posCount} <span className="text-xs font-normal text-slate-500">طلب</span></span>
              <span className="text-sm font-black text-indigo-700">{posRevenue.toLocaleString()} {currency}</span>
            </div>
          </div>
        </div>

        {/* Visual Percentage Comparison Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-extrabold text-slate-600">
            <span>الواتساب: {whatsappPct}%</span>
            <span>الكاشير: {posPct}%</span>
          </div>
          <div className="h-3 w-full bg-white rounded-full overflow-hidden flex">
            <div 
              style={{ width: `${whatsappPct}%` }} 
              className="bg-emerald-500 transition-all duration-500 h-full" 
              title={`طلبات الواتساب: ${whatsappPct}%`}
            />
            <div 
              style={{ width: `${posPct}%` }} 
              className="bg-indigo-500 transition-all duration-500 h-full" 
              title={`طلبات الكاشير: ${posPct}%`}
            />
          </div>
        </div>
      </div>

      {/* 🤖 5. AI Smart Consultant & 60-Second Quick Menu Wizard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card: 60-Second AI Menu Wizard */}
        {onOpenQuickMenu60s && (
          <div
            onClick={onOpenQuickMenu60s}
            className="bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white p-5 rounded-2xl border border-indigo-500/40 shadow-md hover:border-amber-400 transition group cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-black text-white">جهّز منيوك خلال <bdi dir="ltr">60</bdi> ثانية</h3>
                  <span className="text-[10px] font-black bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-md">
                    سريع وذكي ⚡
                  </span>
                </div>
                <p className="text-xs text-indigo-100/85 mt-1 leading-relaxed">
                  صوّر منيوك الورقي أو اكتب اسم ونوع مطعمك، وسيقوم الذكاء الاصطناعي بإنشاء الأقسام والأطباق والأسعار فوراً.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-amber-300 font-black shrink-0">
              <span>ابدأ الآن</span>
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition" />
            </div>
          </div>
        )}

        {/* Card: AI Smart Consultant */}
        <div 
          onClick={() => onSelectSection('ai-consultant')}
          className="bg-white text-slate-900 p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-emerald-500/50 transition group cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">المستشار الذكي AI وقراءة المنيو الرقمي</h3>
                <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                  AI المفعل 🤖
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                تحليل أداء المنيو، اقتراح أسعار الأصناف، وتقديم استشارات تسويقية وتحليل طلبات الزبائن فورياً بواسطة الذكاء الاصطناعي.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-600 font-bold shrink-0">
            <span>فتح المستشار الذكي</span>
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition" />
          </div>
        </div>
      </div>

      {/* 📦 6. Recent Active Orders Preview Feed */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-purple-600" />
            <h3 className="font-black text-sm text-slate-900">
              آخر الطلبات الواردة للمطعم ({recentOrders.length} من أصل {orders.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('orders')}
            className="text-xs font-black text-purple-700 hover:text-purple-900 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>عرض كل الطلبات ({orders.length})</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-600 space-y-1">
            <p>لا توجد طلبات مسجلة حتى الآن.</p>
            <p className="text-[11px] text-slate-500">ستظهر الطلبات الجديدة القادمة من المنيو أو الكاشير هنا فوراً.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentOrders.map((order) => (
              <div key={order.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-slate-900 bg-white px-2 py-1 rounded-lg">
                    #{order.id}
                  </span>
                  <div>
                    <span className="font-bold text-slate-800 block">
                      {order.customerName || (order.table ? `طاولة ${order.table}` : 'زبون صالون')}
                    </span>
                    <span className="text-[10px] text-slate-600">
                      {order.items?.length || 0} أصناف • {order.paymentMethod === 'cash' ? 'نقدي' : order.paymentMethod === 'card' ? 'بطاقة' : 'واتساب'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-black text-slate-900">
                    {(order.total || 0).toLocaleString()} {currency}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                    order.status === 'delivered' || order.status === 'served' ? 'bg-emerald-100 text-emerald-800' :
                    order.status === 'ready' ? 'bg-indigo-100 text-indigo-800' :
                    order.status === 'preparing' ? 'bg-amber-100 text-amber-800' :
                    'bg-purple-100 text-purple-800'
                  }`}>
                    {order.status === 'delivered' || order.status === 'served' ? 'مكتمل' :
                     order.status === 'ready' ? 'جاهز' :
                     order.status === 'preparing' ? 'قيد التحضير' : 'جديد'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
