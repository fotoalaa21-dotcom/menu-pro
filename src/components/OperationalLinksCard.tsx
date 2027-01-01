import React, { useState } from 'react';
import { 
  Copy, ExternalLink, MessageCircle, Check, 
  Smartphone, Monitor, Utensils, Bike, Tv, Key, Share2, Layers, QrCode, Lock, Zap, Sparkles, Crown
} from 'lucide-react';
import { 
  getOperationalLinks, 
  getInternalOperationalLinks, 
  getMasterOperationalLinks, 
  generateWhatsAppLinksSummary, 
  getWhatsAppShareUrl, 
  slugifyRestaurantName 
} from '../utils/operationalLinks';
import { getPlanFeatureLimits, getWhatsAppUpgradeUrl } from '../utils/planFeatures';
import { CopyMomentButton } from './ui/MicroInteractions';
import { auth, isVerifiedSuperAdminUser } from '../lib/firebase';
import { openSafeExternalUrl } from '../utils/uiFeedback';
import { isFeatureEnabled } from '../utils/featureAccess';

interface OperationalLinksCardProps {
  restaurantName: string;
  slug: string;
  planName?: string;
  customDomain?: string;
  phoneNumber?: string;
  pin?: string;
  isSuperAdmin?: boolean;
  enabledFeatures?: string[];
  onNavigateView?: (view: string) => void;
  onShowToast?: (message: string) => void;
  onOpenUpgradeModal?: () => void;
  onOpenGeminiAssistant?: () => void;
  isCompact?: boolean;
  embedded?: boolean;
  hideBulkActions?: boolean;
}

export const OperationalLinksCard: React.FC<OperationalLinksCardProps> = ({
  restaurantName,
  slug,
  planName,
  customDomain,
  phoneNumber,
  pin,
  isSuperAdmin = false,
  enabledFeatures,
  onNavigateView,
  onShowToast,
  onOpenUpgradeModal,
  onOpenGeminiAssistant,
  isCompact = false,
  embedded = false,
  hideBulkActions = false,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isAllCopied, setIsAllCopied] = useState(false);

  // Strict Master verification via real Firebase Auth session (never localStorage or URL query flags)
  const isMasterUser = Boolean(isSuperAdmin && isVerifiedSuperAdminUser(auth.currentUser));

  const cleanSlug = slugifyRestaurantName(restaurantName, slug);
  const links = getOperationalLinks(cleanSlug, customDomain);
  const internalLinks = getInternalOperationalLinks(cleanSlug);
  const masterLinks = getMasterOperationalLinks();
  const planLimits = getPlanFeatureLimits(planName);

  const handleOpenScreen = (screenId: string, openUrl: string) => {
    const targetView = (screenId === 'qrMenu' || screenId === 'qr-menu') ? 'qr-menu' : screenId;
    if (onNavigateView) {
      onNavigateView(targetView);
    } else {
      try {
        window.location.href = openUrl;
      } catch {
        openSafeExternalUrl(openUrl);
      }
    }
  };

  const copyToClipboard = (text: string, keyName: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyName);
    if (onShowToast) {
      onShowToast(`✅ تم نسخ رابط ${label}!`);
    }
    setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  const handleShareAllWhatsApp = () => {
    const summaryMsg = generateWhatsAppLinksSummary(restaurantName, cleanSlug, customDomain, { pin });
    navigator.clipboard.writeText(summaryMsg);
    setIsAllCopied(true);

    if (onShowToast) {
      onShowToast('📲 تم نسخ كامل الروابط التشغيلية وجارٍ فتح الواتساب...');
    }

    const waUrl = getWhatsAppShareUrl(phoneNumber, summaryMsg);
    openSafeExternalUrl(waUrl);

    setTimeout(() => {
      setIsAllCopied(false);
    }, 2500);
  };

  const handleCopyAllSummary = () => {
    const summaryMsg = generateWhatsAppLinksSummary(restaurantName, cleanSlug, customDomain, { pin });
    navigator.clipboard.writeText(summaryMsg);
    setIsAllCopied(true);
    if (onShowToast) {
      onShowToast('📋 تم نسخ حزمة الروابط التشغيلية كاملة للحافظة!');
    }
    setTimeout(() => {
      setIsAllCopied(false);
    }, 2500);
  };

  const operationalScreens = [
    {
      id: 'pos',
      key: 'pos',
      priority: 1,
      priorityLabel: 'الأولوية 1#',
      name: 'شاشة الكاشير والمحاسب',
      path: `/m/qr/${cleanSlug}/pos`,
      url: internalLinks.pos,
      directUrl: internalLinks.pos,
      icon: Monitor,
      cardBorder: 'border-slate-200/90 hover:border-emerald-300',
      cardBg: 'bg-white hover:bg-emerald-50/20',
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      priorityBadge: 'bg-[#34c759] text-white',
      badge: 'المبيعات 💻',
    },
    {
      id: 'waiter',
      key: 'waiter',
      priority: 2,
      priorityLabel: 'الأولوية 2#',
      name: 'تابلت نادل الصالة',
      path: `/m/qr/${cleanSlug}/waiter`,
      url: internalLinks.waiter,
      directUrl: internalLinks.waiter,
      icon: Layers,
      cardBorder: 'border-slate-200/90 hover:border-teal-300',
      cardBg: 'bg-white hover:bg-teal-50/20',
      iconBg: 'bg-teal-50 text-teal-600 border-teal-200',
      badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
      priorityBadge: 'bg-teal-600 text-white',
      badge: 'الصالة 🛎️',
    },
    {
      id: 'kds',
      key: 'kds',
      priority: 3,
      priorityLabel: 'الأولوية 3#',
      name: 'شاشة المطبخ والطهاة',
      path: `/m/qr/${cleanSlug}/kds`,
      url: internalLinks.kds,
      directUrl: internalLinks.kds,
      icon: Utensils,
      cardBorder: 'border-slate-200/90 hover:border-amber-300',
      cardBg: 'bg-white hover:bg-amber-50/20',
      iconBg: 'bg-amber-50 text-amber-600 border-amber-200',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      priorityBadge: 'bg-amber-500 text-slate-950 font-bold',
      badge: 'المطبخ 🍳',
    },
    {
      id: 'delivery',
      key: 'delivery',
      priority: 4,
      priorityLabel: 'الأولوية 4#',
      name: 'شاشة إدارة التوصيل',
      path: `/m/qr/${cleanSlug}/delivery`,
      url: internalLinks.delivery,
      directUrl: internalLinks.delivery,
      icon: Bike,
      cardBorder: 'border-slate-200/90 hover:border-sky-300',
      cardBg: 'bg-white hover:bg-sky-50/20',
      iconBg: 'bg-sky-50 text-sky-600 border-sky-200',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
      priorityBadge: 'bg-sky-500 text-white',
      badge: 'إدارة التوصيل 🛵',
    },
    {
      id: 'driver',
      key: 'driver',
      priority: 5,
      priorityLabel: 'الأولوية 5#',
      name: 'تطبيق السائق المتنقل',
      path: `/m/qr/${cleanSlug}/driver`,
      url: internalLinks.driver,
      directUrl: internalLinks.driver,
      icon: Smartphone,
      cardBorder: 'border-slate-200/90 hover:border-rose-300',
      cardBg: 'bg-white hover:bg-rose-50/20',
      iconBg: 'bg-rose-50 text-rose-600 border-rose-200',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      priorityBadge: 'bg-rose-500 text-white',
      badge: 'جوال السائق 📱',
    },
    {
      id: 'queue',
      key: 'queue',
      priority: 6,
      priorityLabel: 'الأولوية 6#',
      name: 'شاشة عرض الدور والانتظار',
      path: `/m/qr/${cleanSlug}/queue`,
      url: internalLinks.queue,
      directUrl: internalLinks.queue,
      icon: Tv,
      cardBorder: 'border-slate-200/90 hover:border-orange-300',
      cardBg: 'bg-white hover:bg-orange-50/20',
      iconBg: 'bg-orange-50 text-orange-600 border-orange-200',
      badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
      priorityBadge: 'bg-orange-500 text-white',
      badge: 'شاشة الانتظار 📊',
    },
    {
      id: 'qrMenu',
      key: 'qr-menu',
      priority: 7,
      priorityLabel: 'الأولوية 7#',
      name: 'منيو الزبائن المباشر',
      path: `/m/qr/${cleanSlug}`,
      url: customDomain ? links.qrMenu : internalLinks.qrMenu,
      directUrl: internalLinks.qrMenu,
      icon: Smartphone,
      cardBorder: 'border-slate-200/90 hover:border-blue-300',
      cardBg: 'bg-white hover:bg-blue-50/20',
      iconBg: 'bg-blue-50 text-[#007aff] border-blue-200',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
      priorityBadge: 'bg-[#007aff] text-white',
      badge: 'الزبائن 📱',
    },
    {
      id: 'admin',
      key: 'admin',
      priority: 8,
      priorityLabel: 'الأولوية 8#',
      name: 'لوحة التحكم والإدارة',
      path: `/m/qr/${cleanSlug}/admin`,
      url: internalLinks.admin,
      directUrl: internalLinks.admin,
      icon: Key,
      cardBorder: 'border-slate-200/90 hover:border-purple-300',
      cardBg: 'bg-white hover:bg-purple-50/20',
      iconBg: 'bg-purple-50 text-purple-600 border-purple-200',
      badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
      priorityBadge: 'bg-purple-600 text-white',
      badge: 'المدير 🔑',
    },
  ];

  return (
    <div className={embedded ? 'text-slate-900 space-y-4 font-cairo' : 'bg-white text-slate-900 rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-xs space-y-6 font-cairo relative overflow-hidden'}>
      {/* Header & Quick Action */}
      {embedded ? (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-500">الرابط الأساسي:</span>
            <span className="text-xs bg-slate-50 text-slate-700 px-3 py-1 rounded-full border border-slate-200 font-mono font-bold">
              <bdi dir="ltr">/m/qr/{cleanSlug}</bdi>
            </span>
          </div>
          {!hideBulkActions && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={handleCopyAllSummary}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200 transition flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap"
                title="نسخ جميع الروابط كنص منسق مرتب حسب الأولوية"
              >
                {isAllCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-amber-600" />}
                <span>نسخ الكل</span>
              </button>

              <button
                type="button"
                onClick={handleShareAllWhatsApp}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 border border-emerald-500 whitespace-nowrap"
                title="نسخ وإرسال حزمة الروابط مباشرة عبر الواتساب"
              >
                <MessageCircle className="w-3.5 h-3.5 text-white" />
                <span>نسخ وإرسال بالواتساب</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="p-2 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 font-black shadow-xs">
                <Layers className="w-5 h-5" />
              </span>
              <h3 className="font-black text-base sm:text-xl text-slate-900 tracking-wide">
                شاشات التشغيل ونقاط البيع السحابية
              </h3>
              <span className="text-xs bg-white text-slate-700 px-3.5 py-1 rounded-full border border-slate-200 font-mono font-bold shadow-xs">
                <bdi dir="ltr">/m/qr/{cleanSlug}</bdi>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-2xl leading-relaxed">
              مرتبة تنازلياً حسب أهمية سير العمليات اليومية في المطعم (من الكاشير وإدخال المبيعات وحتى شاشات العرض والتوصيل) مع ألوان مميزة لكل دور.
            </p>
          </div>

          {/* Top Action Buttons (WhatsApp & Copy Summary) */}
          {!hideBulkActions && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={handleCopyAllSummary}
                className="px-4 py-2.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200 transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 whitespace-nowrap"
                title="نسخ جميع الروابط كنص منسق مرتب حسب الأولوية"
              >
                {isAllCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-amber-600" />}
                <span>نسخ الكل</span>
              </button>

              <button
                type="button"
                onClick={handleShareAllWhatsApp}
                className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition flex items-center gap-2 cursor-pointer shadow-sm active:scale-95 border border-emerald-500 whitespace-nowrap"
                title="نسخ وإرسال حزمة الروابط مباشرة عبر الواتساب"
              >
                <MessageCircle className="w-4 h-4 text-white" />
                <span>نسخ وإرسال بالواتساب</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Grid of 8 Operational Links ordered by priority */}
      <div className={`relative z-10 grid gap-3.5 ${isCompact ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'}`}>
        {operationalScreens.map((screen) => {
          const IconComponent = screen.icon;
          const isCopied = copiedKey === screen.id;
          const isFeatureEnabledForTenant = isFeatureEnabled(enabledFeatures, screen.key);

          // Clean route without legacy ?master_auth=1 query flags (Master auth is enforced via Firebase Auth)
          const rawMasterUrl = masterLinks[screen.id as keyof typeof masterLinks] || screen.url;
          const cleanMasterUrl = rawMasterUrl.replace(/([?&])master_auth=1(&|$)/, (_, sep, trailing) => trailing ? sep : '').replace(/[?&]$/, '');
          const openHref = isMasterUser ? cleanMasterUrl : screen.url;

          return (
            <div
              key={screen.id}
              className={`rounded-2xl p-4 border transition duration-200 flex flex-col justify-between gap-3.5 group shadow-xs hover:shadow-md min-w-0 ${screen.cardBg} ${isFeatureEnabledForTenant ? screen.cardBorder : 'border-rose-200/80 opacity-85'}`}
            >
              <div
                className="space-y-3 cursor-pointer min-w-0"
                onClick={() => openSafeExternalUrl(openHref)}
                title={`انقر لفتح ${screen.name}`}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border shadow-2xs ${screen.iconBg}`}>
                      <IconComponent className="w-4 h-4" />
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-md font-black whitespace-nowrap ${screen.priorityBadge}`}>
                      {screen.priorityLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!isFeatureEnabledForTenant && (
                      <span className="text-[10px] px-2 py-0.5 rounded-lg font-black border bg-rose-50 text-rose-700 border-rose-200 whitespace-nowrap">
                        موقوفة
                      </span>
                    )}
                    <span className={`text-[10px] px-2 py-0.5 rounded-lg font-bold border whitespace-nowrap ${screen.badgeClass}`}>
                      {screen.badge.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim()}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 space-y-1">
                  <h4 className="font-black text-sm text-slate-900 truncate group-hover:text-[#5A2D82] transition-colors">
                    {screen.name}
                  </h4>
                  <span className="text-[11px] text-slate-500 font-mono block truncate" title={screen.path}>
                    <bdi dir="ltr">{screen.path}</bdi>
                  </span>
                </div>
              </div>

              {/* Action Buttons: 'فتح الشاشة' and 'نسخ الرابط' */}
              <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2">
                <a
                  href={openHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs border bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400 active:scale-95 whitespace-nowrap"
                  title={`فتح ${screen.name}`}
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                  <span>فتح الشاشة</span>
                </a>

                <CopyMomentButton
                  copied={isCopied}
                  onClick={(e) => {
                    e.stopPropagation();
                    copyToClipboard(openHref, screen.id, screen.name);
                  }}
                  label="نسخ الرابط"
                  copiedLabel="تم النسخ"
                  title="نسخ الرابط المباشر للحافظة"
                  className="px-3 py-2 rounded-xl text-xs font-bold border shadow-2xs shrink-0 whitespace-nowrap"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
