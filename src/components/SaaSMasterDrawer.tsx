import React, { useState } from 'react';
import { 
  Crown, Store, ArrowRight, LayoutDashboard, Globe, Bot, CreditCard, 
  Puzzle, QrCode, Receipt, UtensilsCrossed, Smartphone, Bike, Tv, 
  Settings, LogOut, ChevronDown, Check, Sparkles, X, Menu, ShieldCheck,
  Building2, Users, Flame, Plus, Eye, Key, ExternalLink, LayoutTemplate, Server
} from 'lucide-react';
import { SaaSTenant, SiteSettings } from '../types';

interface SaaSMasterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentView: string;
  onNavigate: (view: string) => void;
  tenants?: SaaSTenant[];
  activeTenantName?: string;
  onSelectTenant: (tenant: SaaSTenant) => void;
  onCreateTenant: () => void;
  onLogoutSuperAdmin: () => void;
  siteSettings: SiteSettings;
}

export const SaaSMasterDrawer: React.FC<SaaSMasterDrawerProps> = ({
  isOpen,
  onClose,
  currentView,
  onNavigate,
  tenants = [],
  activeTenantName,
  onSelectTenant,
  onCreateTenant,
  onLogoutSuperAdmin,
  siteSettings,
}) => {
  const [storeSelectOpen, setStoreSelectOpen] = useState(false);

  if (!isOpen) return null;

  const safeTenants = Array.isArray(tenants) ? tenants : [];
  const currentStore = activeTenantName || siteSettings?.brandName || 'مطعم النخبة';
  const activeTenantsCount = safeTenants.filter(t => (t?.status || '').includes('نشط')).length;

  const handleNavigateAndClose = (view: string) => {
    onNavigate(view);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end font-cairo dir-rtl animate-fadeIn">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-white/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-md bg-white text-slate-900 h-full shadow-2xl border-r border-amber-200 flex flex-col z-10 overflow-hidden">
        
        {/* Drawer Header */}
        <div className="p-5 bg-gradient-to-l from-amber-50 via-white to-white border-b border-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-400/20">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-slate-900">المشرف العام (Menu Pro)</span>
                <span className="text-[10px] bg-amber-100 text-amber-700 border border-amber-300 px-2 py-0.5 rounded-full font-bold">
                  SaaS Master
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">fotoalaa21@gmail.com</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">

          {/* 1. Quick Jump to Master SaaS Dashboard */}
          <div className="bg-gradient-to-r from-amber-500/15 to-orange-500/10 border border-amber-500/30 p-4 rounded-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>المركز الرئيسي لمنظومة SaaS</span>
              </span>
              <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full">
                الرئيسية
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mb-3 leading-relaxed">
              إدارة المشتركين، تواريخ التجديد، باقات الاشتراكات، والتحكم الفوري بكافة المتاجر.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => handleNavigateAndClose('saas')}
                className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>لوحة SaaS الرئيسية 👑</span>
              </button>

              <button
                onClick={() => handleNavigateAndClose('saas')}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer border border-indigo-400"
              >
                <Key className="w-4 h-4 text-amber-200" />
                <span>حسابات وكلمات السر 🔑</span>
              </button>
            </div>

            <button
              onClick={() => handleNavigateAndClose('saas')}
              className="w-full mt-2 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 font-black text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <Settings className="w-4 h-4 text-amber-400" />
              <span>إعدادات المنظومة وصلاحيات السوبر أدمن ⚙️</span>
            </button>
          </div>

          {/* 2. Current Store Selector & Switcher */}
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-600 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Store className="w-4 h-4 text-emerald-400" />
                <span>المتجر / المطعم النشط حالياً:</span>
              </span>
              <span className="text-[10px] text-slate-600 font-normal">
                ({safeTenants.length} مطعم مسجل)
              </span>
            </label>

            <div className="relative">
              <button
                onClick={() => setStoreSelectOpen(!storeSelectOpen)}
                className="w-full p-3 bg-white border border-slate-300 hover:border-amber-400 shadow-sm rounded-2xl flex items-center justify-between text-right transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-sm shrink-0">
                    🏪
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 truncate">{currentStore}</div>
                    <div className="text-[10px] text-emerald-400 font-bold">نشط ومفعل</div>
                  </div>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-600 transition-transform ${storeSelectOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Dropdown list of tenants */}
              {storeSelectOpen && (
                <div className="mt-2 bg-white border border-slate-200 rounded-2xl p-2 space-y-1 shadow-xl max-h-48 overflow-y-auto">
                  {safeTenants.map((tenant) => {
                    const isSelected = tenant.name === currentStore;
                    return (
                      <button
                        key={tenant.id}
                        onClick={() => {
                          onSelectTenant(tenant);
                          setStoreSelectOpen(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-right text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                          isSelected 
                            ? 'bg-amber-400 text-slate-950 font-black' 
                            : 'text-slate-600 hover:bg-white hover:text-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          <span className="truncate">{tenant.name}</span>
                        </div>
                        <span className="text-[10px] opacity-80 shrink-0">
                          {tenant.plan}
                        </span>
                      </button>
                    );
                  })}

                  <div className="pt-2 border-t border-slate-200">
                    <button
                      onClick={() => {
                        onCreateTenant();
                        setStoreSelectOpen(false);
                        onClose();
                      }}
                      className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة مطعم / متجر جديد</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Operational Views for the active restaurant */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-black text-slate-500 block">
                شاشات العمليات التشغيلية (Master View):
              </span>
              <span className="text-[10px] font-bold text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-md">
                تبويب جديد _blank ↗
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href="/master/admin"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-amber-300 hover:text-amber-700 shadow-sm hover:shadow"
                title="فتح لوحة الإدارة بصلاحيات الماستر في تبويب جديد مستقل"
              >
                <div className="flex items-center gap-2 truncate">
                  <Settings className="w-4 h-4 text-purple-500 shrink-0" />
                  <span className="truncate">لوحة المطعم</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              </a>

              <a
                href="/master/menu"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-amber-300 hover:text-amber-700 shadow-sm hover:shadow"
                title="فتح المنيو الرقمي بصلاحيات الماستر في تبويب جديد مستقل"
              >
                <div className="flex items-center gap-2 truncate">
                  <QrCode className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="truncate">المنيو الرقمي QR</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              </a>

              <a
                href="/master/pos"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:text-emerald-700 shadow-sm hover:shadow"
                title="فتح شاشة الكاشير POS للمستشار في تبويب جديد مستقل"
              >
                <div className="flex items-center gap-2 truncate">
                  <Receipt className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="truncate">الكاشير POS</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              </a>

              <a
                href="/master/kds"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-orange-300 hover:text-orange-700 shadow-sm hover:shadow"
                title="فتح شاشة المطبخ KDS للمستشار في تبويب جديد مستقل"
              >
                <div className="flex items-center gap-2 truncate">
                  <UtensilsCrossed className="w-4 h-4 text-orange-500 shrink-0" />
                  <span className="truncate">المطبخ KDS</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              </a>

              <a
                href="/master/waiter"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:text-blue-700 shadow-sm hover:shadow"
                title="فتح تابلت النادل للمستشار في تبويب جديد مستقل"
              >
                <div className="flex items-center gap-2 truncate">
                  <Smartphone className="w-4 h-4 text-blue-500 shrink-0" />
                  <span className="truncate">تطبيق النادل</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              </a>

              <a
                href="/master/queue"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-purple-300 hover:text-purple-700 shadow-sm hover:shadow"
                title="فتح شاشة الانتظار TV للمستشار في تبويب جديد مستقل"
              >
                <div className="flex items-center gap-2 truncate">
                  <Tv className="w-4 h-4 text-purple-500 shrink-0" />
                  <span className="truncate">شاشة الانتظار TV</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              </a>
            </div>
          </div>

          {/* 4. SaaS Global Platform Modules */}
          <div className="space-y-2">
            <span className="text-xs font-black text-slate-500 block px-1">
              أدوات وتطبيقات المنظومة العامة:
            </span>
            <div className="space-y-1.5">
              <button
                onClick={() => {
                  try {
                    localStorage.setItem('master_initial_saas_nav', 'cloud-control');
                  } catch {}
                  handleNavigateAndClose('saas');
                }}
                className="w-full p-3 rounded-2xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-[#5A2D82]/40 hover:bg-purple-50/40 shadow-sm"
              >
                <div className="flex items-center gap-2.5">
                  <Server className="w-4 h-4 text-[#5A2D82]" />
                  <span>غرفة المراقبة والتحكم السحابية</span>
                </div>
                <span className="text-[10px] text-slate-500 font-semibold">
                  6 مجموعات
                </span>
              </button>

              <button
                onClick={() => {
                  try {
                    localStorage.setItem('master_initial_saas_nav', 'landing-cms');
                  } catch {}
                  handleNavigateAndClose('saas');
                }}
                className="w-full p-3 rounded-2xl border text-xs font-bold flex items-center justify-between transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:border-amber-300 hover:bg-amber-50/50 shadow-sm"
              >
                <div className="flex items-center gap-2.5">
                  <LayoutTemplate className="w-4 h-4 text-purple-600" />
                  <span>تعديل الصفحة الرئيسية (Landing Page CMS) 🌐</span>
                </div>
                <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">
                  CMS 🌐
                </span>
              </button>

              <button
                onClick={() => handleNavigateAndClose('global-manager')}
                className={`w-full p-3 rounded-2xl border text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                  currentView === 'global-manager'
                    ? 'bg-amber-400 text-slate-950 border-amber-400 font-black'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-indigo-400" />
                  <span>مدير المواقع والمتاجر العام (Global Manager)</span>
                </div>
                <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                  جديد
                </span>
              </button>

              <button
                onClick={() => handleNavigateAndClose('ai-workshop')}
                className={`w-full p-3 rounded-2xl border text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                  currentView === 'ai-workshop'
                    ? 'bg-amber-400 text-slate-950 border-amber-400 font-black'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Bot className="w-4 h-4 text-purple-400" />
                  <span>ورشة الذكاء الاصطناعي (AI Workshop)</span>
                </div>
                <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">
                  AI ✨
                </span>
              </button>

              <button
                onClick={() => handleNavigateAndClose('subscriptions')}
                className={`w-full p-3 rounded-2xl border text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                  currentView === 'subscriptions'
                    ? 'bg-amber-400 text-slate-950 border-amber-400 font-black'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                  <span>خطط الاشتراكات والفوترة</span>
                </div>
                <span className="text-[10px] text-slate-600 font-mono">Pro / Enterprise</span>
              </button>
            </div>
          </div>

        </div>

        {/* Drawer Footer */}
        <div className="p-4 bg-white border-t border-slate-200 space-y-2.5 shrink-0">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span>جلسة المشرف العام نشطة 👑</span>
          </div>

          <div className="border-t border-slate-200/80 pt-2.5">
            <button
              type="button"
              onClick={() => {
                onLogoutSuperAdmin();
                onClose();
              }}
              className="w-full py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer active:scale-95 shrink-0"
              title="خروج من وضع المشرف"
              aria-label="تسجيل الخروج من وضع المشرف"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
