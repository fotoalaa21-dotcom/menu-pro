import React from 'react';
import { 
  Crown, ArrowRight, Store, Sparkles, LayoutDashboard, 
  Globe, Eye, Settings, ShieldCheck, Menu as MenuIcon
} from 'lucide-react';
import { SaaSTenant, SiteSettings } from '../types';

interface SuperAdminQuickBarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenMasterDrawer?: () => void;
  activeTenantName?: string;
  siteSettings: SiteSettings;
  tenants?: SaaSTenant[];
  onExitMasterMode?: () => void;
}

export const SuperAdminQuickBar: React.FC<SuperAdminQuickBarProps> = ({
  currentView,
  onNavigate,
  onOpenMasterDrawer,
  activeTenantName,
  siteSettings,
  tenants = [],
  onExitMasterMode,
}) => {
  const currentStore = activeTenantName || siteSettings?.brandName || 'المطعم المحدد';

  return (
    <aside 
      aria-label="شريط المشرف العام المباشر" 
      className="sticky top-0 z-[45] bg-gradient-to-r from-amber-50 via-white to-amber-50 text-slate-900 border-b-2 border-amber-400 shadow-md font-cairo dir-rtl px-3 sm:px-6 py-2"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        
        {/* Right side (RTL): Super Admin Badge & Store Info */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="bg-amber-400 text-slate-950 text-[10px] sm:text-xs font-black px-2.5 py-1 rounded-xl shadow-md flex items-center gap-1.5 shrink-0">
            <Crown className="w-3.5 h-3.5" />
            <span>مشرف المنصة (صلاحية الماستر)</span>
          </div>

          <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-2.5 py-1 rounded-xl text-xs font-bold text-slate-700 shadow-sm">
            <Store className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="text-slate-500 hidden xs:inline">المتجر الحالي:</span>
            <span className="text-amber-600 font-extrabold truncate max-w-[140px] sm:max-w-[220px]">{currentStore}</span>
          </div>
        </div>

        {/* Center: Confidential Master Access Notice */}
        <div className="hidden md:flex items-center gap-2 text-xs font-bold text-slate-700">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>أنت الآن داخل هذا الحساب بصلاحية الماستر (Super Admin) — أي تعديل منسوب لصلاحيتك المركزية</span>
        </div>

          {/* Left side (RTL): Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Exit Master Mode Button (If user wants to view strictly as a normal client) */}
          {onExitMasterMode && (
            <button
              type="button"
              onClick={onExitMasterMode}
              className="bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-black text-xs p-1.5 rounded-xl transition flex items-center justify-center cursor-pointer shadow-xs active:scale-95"
              title="إلغاء وضع الماستر للظهور كعميل عادي دون شاشات الإدارة المركزية"
            >
              <span>🚪</span>
            </button>
          )}

          {currentView !== 'admin' && (
            <button
              onClick={() => onNavigate('admin')}
              className="bg-white hover:bg-white text-slate-700 border border-slate-200 font-bold text-xs px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-sm"
              title="لوحة تحكم وإدارة هذا المطعم"
            >
              <Settings className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline">لوحة المطعم</span>
            </button>
          )}

          {/* Master Return Button to SaaS Command Center */}
          <button
            onClick={() => onNavigate('saas')}
            className="bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-xs px-3.5 sm:px-4 py-1.5 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center gap-1.5 active:scale-95 cursor-pointer"
            title="العودة لمركز إدارة المنظومة السحابية الرئيسي"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>لوحة إدارة المنصة 👑</span>
          </button>
        </div>

      </div>
    </aside>
  );
};
