import React, { useState, useRef, useEffect } from 'react';
import { SiteSettings, StaffUser, SystemNotification, SaaSTenant } from '../types';
import { AppLanguage, translations } from '../utils/translations';
import {
  Key,
  UserCheck,
  LogOut,
  Menu,
  X,
  Settings,
  Globe,
} from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';
import { SafeImage } from './SafeImage';
import { MenuProLogo, MenuProMark } from './common/MenuProLogo';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  siteSettings: SiteSettings;
  kdsCount: number;
  waiterHasCall: boolean;
  activeAddOnsCount: number;
  isOwnerLoggedIn?: boolean;
  isSuperAdmin?: boolean;
  currentStaffUser?: StaffUser | null;
  onOpenOwnerLogin?: () => void;
  onOpenRegisterModal?: () => void;
  onLogoutOwner?: () => void;
  onLogoutStaffUser?: () => void;
  selectedTable?: string;
  onTriggerWaiterCall?: () => void;
  cartCount?: number;
  onToggleCart?: () => void;
  notifications?: SystemNotification[];
  onMarkNotificationAsRead?: (id: string) => void;
  onMarkAllNotificationsAsRead?: () => void;
  onClearNotification?: (id: string) => void;
  onApproveTenant?: (tenantId: number) => void;
  onActivateDomain?: (tenantId: number, domain: string) => void;
  onUpgradeTenantPlan?: (tenantId: number, plan: 'basic' | 'plus' | 'pro' | 'enterprise') => void;
  currentTenantId?: number;
  currentTenantSlug?: string;
  tenants?: SaaSTenant[];
  currentLanguage?: AppLanguage;
  onLanguageChange?: (lang: AppLanguage) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  siteSettings,
  isOwnerLoggedIn = false,
  isSuperAdmin = false,
  currentStaffUser = null,
  onOpenOwnerLogin,
  onLogoutOwner,
  onLogoutStaffUser,
  selectedTable = 'طاولة 1',
  notifications = [],
  onMarkNotificationAsRead = () => {},
  onMarkAllNotificationsAsRead = () => {},
  onClearNotification = () => {},
  onApproveTenant,
  onActivateDomain,
  onUpgradeTenantPlan,
  currentTenantId,
  currentTenantSlug,
  tenants = [],
  currentLanguage = 'ar',
  onLanguageChange,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [localLang, setLocalLang] = useState<AppLanguage>(currentLanguage);
  const safeLang: AppLanguage = localLang === 'en' || localLang === 'tr' || localLang === 'ar' ? localLang : 'ar';
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalLang(currentLanguage);
  }, [currentLanguage]);

  const handleLangChange = (lang: AppLanguage) => {
    setLocalLang(lang);
    if (onLanguageChange) {
      onLanguageChange(lang);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isStaffAuthenticated = isOwnerLoggedIn || !!currentStaffUser;
  const isLandingView =
    currentView === 'landing' ||
    currentView === '/' ||
    currentView === 'integrations' ||
    currentView === 'manager-login';

  const isSaasMasterView =
    isSuperAdmin &&
    (currentView === 'saas' ||
      currentView === 'global-manager' ||
      currentView === 'ai-workshop');

  const isCustomerMenu =
    !isStaffAuthenticated &&
    (currentView === 'qr-menu' || currentView === 'restaurant-info');

  const isHeaderDark = currentView === 'queue' || isSaasMasterView;

  const handleLandingNav = (targetId: string) => {
    if (targetId === 'integrations') {
      onNavigate('integrations');
      setMobileMenuOpen(false);
      return;
    }

    const scrollToTarget = () => {
      const el = document.getElementById(targetId);
      if (el) {
        const navHeight = 68;
        const elementPosition = el.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - navHeight;
        window.scrollTo({
          top: Math.max(0, offsetPosition),
          behavior: 'smooth',
        });
      }
    };

    if (currentView !== 'landing' && currentView !== '/') {
      onNavigate('landing');
      setTimeout(scrollToTarget, 180);
    } else {
      scrollToTarget();
    }
    setMobileMenuOpen(false);
  };

  const navLinks = [
    { id: 'hero', label: translations[safeLang]?.home || 'الرئيسية' },
    {
      id: 'integrations',
      label: safeLang === 'tr' ? 'Entegrasyonlar' : safeLang === 'en' ? 'Integrations' : 'التكاملات',
    },
    {
      id: 'ecosystem',
      label: safeLang === 'tr' ? 'Sistem' : safeLang === 'en' ? 'Ecosystem' : 'المنظومة',
    },
    { id: 'pricing', label: translations[safeLang]?.navPricing || 'الباقات' },
    {
      id: 'faq',
      label: safeLang === 'tr' ? 'SSS' : safeLang === 'en' ? 'FAQ' : 'الأسئلة الشائعة',
    },
  ];

  const headerTone = isHeaderDark
    ? 'bg-indigo-950 text-white border-indigo-900'
    : isLandingView
    ? 'bg-[#23103b]/92 text-white border-white/10'
    : 'bg-white/95 text-slate-900 border-slate-200';

  return (
    <header
      ref={dropdownRef}
      className={`${headerTone} sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-8">
          {/* 1) BRAND LOCKUP */}
          <button
            type="button"
            onClick={() =>
              onNavigate(
                isLandingView
                  ? 'landing'
                  : isSaasMasterView && isSuperAdmin
                  ? 'saas'
                  : isOwnerLoggedIn
                  ? 'admin'
                  : 'qr-menu'
              )
            }
            className="flex items-center gap-2.5 cursor-pointer group min-w-0 shrink-0 text-start"
          >
            {isLandingView || isSaasMasterView ? (
              <MenuProLogo
                variant={isHeaderDark || isLandingView ? 'dark' : 'light'}
                size="md"
                showMasterTag={isSaasMasterView}
                subtitle={
                  isSaasMasterView
                    ? safeLang === 'tr'
                      ? 'Master Yönetim Paneli'
                      : safeLang === 'en'
                      ? 'Master SaaS Administration'
                      : 'لوحة إدارة المنصة المركزية'
                    : undefined
                }
              />
            ) : (
              <>
                <div className="w-9 h-9 rounded-xl bg-[#5A2D82] text-white flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
                  {siteSettings.logoUrl ? (
                    <SafeImage
                      src={siteSettings.logoUrl}
                      alt={siteSettings.brandName}
                      loading="eager"
                      className="w-full h-full object-cover"
                      fallbackNode={<MenuProMark size={36} variant="brand" />}
                    />
                  ) : (
                    <MenuProMark size={36} variant="brand" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display font-bold text-base sm:text-lg tracking-tight whitespace-nowrap ${
                        isHeaderDark ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {siteSettings.brandName || 'Menu Pro'}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] hidden md:block truncate max-w-[220px] ${
                      isHeaderDark ? 'text-indigo-200' : 'text-slate-500'
                    }`}
                  >
                    {siteSettings.brandSubtitle || 'قائمة الطعام الرقمية'}
                  </p>
                </div>
              </>
            )}
          </button>

          {/* 2) MIDDLE SECTION */}
          {isLandingView ? (
            <nav className="hidden md:flex items-center gap-7">
              {navLinks.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleLandingNav(link.id)}
                  className="text-[13px] font-semibold text-indigo-100/90 hover:text-amber-300 transition-colors cursor-pointer py-1 whitespace-nowrap shrink-0"
                >
                  {link.label}
                </button>
              ))}
            </nav>
          ) : isCustomerMenu ? (
            <div className="hidden sm:flex items-center">
              <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                {translations[safeLang]?.menu || 'قائمة الطعام الرقمية'}
              </span>
            </div>
          ) : currentView === 'manager-login' ? (
            <div className="hidden md:flex items-center">
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  isHeaderDark ? 'text-indigo-100' : 'text-slate-600'
                }`}
              >
                {translations[safeLang]?.login || 'تسجيل الدخول'}
              </span>
            </div>
          ) : (
            <div className="hidden md:flex items-center">
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  isHeaderDark ? 'text-indigo-100' : 'text-slate-600'
                }`}
              >
                {siteSettings.brandName || 'Menu Pro'}
              </span>
            </div>
          )}

          {/* 3) END CONTROLS */}
          <div className="flex items-center gap-2.5 shrink-0">
            {!isLandingView && !isCustomerMenu && !!currentStaffUser && (
              <NotificationCenter
                notifications={notifications}
                onMarkAsRead={onMarkNotificationAsRead}
                onMarkAllAsRead={onMarkAllNotificationsAsRead}
                onClearNotification={onClearNotification}
                onApproveTenant={onApproveTenant}
                onActivateDomain={onActivateDomain}
                onUpgradeTenantPlan={onUpgradeTenantPlan}
                tenants={tenants}
                currentTenantId={currentTenantId}
                currentTenantSlug={currentTenantSlug}
                isSuperAdmin={isSuperAdmin}
                isDark={isHeaderDark}
              />
            )}

            {isLandingView ? (
              <div className="flex items-center gap-2.5">
                <div className="hidden sm:inline-flex items-center gap-0.5 rounded-full bg-white/10 border border-white/15 px-1.5 py-1 shrink-0">
                  <Globe className="w-3.5 h-3.5 text-amber-300 mx-1 shrink-0" />
                  {(['ar', 'tr', 'en'] as AppLanguage[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleLangChange(lang)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase transition cursor-pointer whitespace-nowrap ${
                        localLang === lang
                          ? 'bg-white text-[#3a1858] shadow-2xs'
                          : 'text-indigo-100 hover:text-white'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onOpenOwnerLogin || (() => onNavigate('manager-login'))}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm px-4 py-2 rounded-xl transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Key className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {siteSettings.landingContent?.navbarLoginText ||
                      translations[safeLang]?.login ||
                      'تسجيل الدخول'}
                  </span>
                </button>
              </div>
            ) : isCustomerMenu ? (
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <div className="bg-slate-100 border border-slate-200 text-slate-900 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <span>{selectedTable}</span>
                </div>

                <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 font-mono text-xs shrink-0">
                  {(['ar', 'tr', 'en'] as AppLanguage[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleLangChange(lang)}
                      className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        localLang === lang
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            ) : currentStaffUser ? (
              <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 text-slate-900 px-3 py-1.5 rounded-lg text-xs font-semibold">
                <UserCheck className="w-4 h-4 text-[#5A2D82] shrink-0" />
                <span className="truncate max-w-[140px]">
                  <strong className="font-bold">{currentStaffUser.name}</strong>
                </span>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {currentStaffUser.role === 'cashier'
                    ? 'كاشير'
                    : currentStaffUser.role === 'kitchen'
                    ? 'مطبخ'
                    : currentStaffUser.role === 'waiter'
                    ? 'نادل'
                    : currentStaffUser.role === 'delivery'
                    ? 'توصيل'
                    : 'مدير'}
                </span>
                <button
                  type="button"
                  onClick={onLogoutStaffUser}
                  className="ms-1 bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 p-1.5 rounded-md transition cursor-pointer flex items-center justify-center shrink-0"
                  title="إنهاء الجلسة وتسجيل الخروج"
                  aria-label="إنهاء الجلسة وتسجيل الخروج"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            ) : isSuperAdmin ? (
              <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 p-1 rounded-xl">
                <span className="px-2 text-slate-900 text-xs font-bold whitespace-nowrap hidden xs:inline">
                  Admin · Master
                </span>

                <button
                  type="button"
                  onClick={() => onNavigate('saas')}
                  className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
                  title="لوحة إدارة المنصة"
                >
                  <Settings className="w-4 h-4" />
                </button>

                <NotificationCenter
                  notifications={notifications}
                  onMarkAsRead={onMarkNotificationAsRead}
                  onMarkAllAsRead={onMarkAllNotificationsAsRead}
                  onClearNotification={onClearNotification}
                  onApproveTenant={onApproveTenant}
                  onActivateDomain={onActivateDomain}
                  onUpgradeTenantPlan={onUpgradeTenantPlan}
                  tenants={tenants}
                  currentTenantId={currentTenantId}
                  currentTenantSlug={currentTenantSlug}
                  isSuperAdmin={isSuperAdmin}
                  isDark={false}
                  triggerClassName="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
                />

                <button
                  type="button"
                  onClick={onLogoutOwner}
                  className="w-8 h-8 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
                  title="تسجيل الخروج"
                  aria-label="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                </button>
              </div>
            ) : isOwnerLoggedIn ? (
              <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 p-1 rounded-xl">
                <div className="flex items-center gap-1.5 px-2 text-slate-900 text-xs font-bold max-w-[120px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                  <span className="truncate">{siteSettings.brandName}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
                  title="لوحة التحكم"
                >
                  <Settings className="w-4 h-4" />
                </button>

                <NotificationCenter
                  notifications={notifications}
                  onMarkAsRead={onMarkNotificationAsRead}
                  onMarkAllAsRead={onMarkAllNotificationsAsRead}
                  onClearNotification={onClearNotification}
                  onApproveTenant={onApproveTenant}
                  onActivateDomain={onActivateDomain}
                  onUpgradeTenantPlan={onUpgradeTenantPlan}
                  tenants={tenants}
                  currentTenantId={currentTenantId}
                  currentTenantSlug={currentTenantSlug}
                  isSuperAdmin={isSuperAdmin}
                  isDark={false}
                  triggerClassName="w-11 h-11 sm:w-8 sm:h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
                />

                <button
                  type="button"
                  onClick={onLogoutOwner}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
                  title="تسجيل الخروج"
                  aria-label="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                </button>
              </div>
            ) : null}

            {isLandingView && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 border border-white/15 transition cursor-pointer"
                aria-label="القائمة"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Dropdown Menu for Landing View */}
        {isLandingView && mobileMenuOpen && (
          <div className="md:hidden py-3 border-t border-white/10 bg-[#23103b] text-white space-y-1.5 shadow-xl rounded-b-2xl px-2 mb-2">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleLandingNav(link.id)}
                className="w-full text-start px-3 py-2.5 rounded-xl text-sm font-bold text-indigo-100 hover:bg-white/10 hover:text-amber-300 transition cursor-pointer"
              >
                {link.label}
              </button>
            ))}
            <div className="pt-2 mt-2 border-t border-white/10 flex items-center justify-between px-3">
              <span className="text-xs text-indigo-200 inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                <span>Language</span>
              </span>
              <div className="inline-flex items-center gap-1 bg-white/10 rounded-full p-0.5">
                {(['ar', 'tr', 'en'] as AppLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => handleLangChange(lang)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase cursor-pointer ${
                      localLang === lang ? 'bg-white text-[#3a1858]' : 'text-indigo-100'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
