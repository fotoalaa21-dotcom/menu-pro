import React from 'react';
import { SiteSettings, SaaSTenant } from '../../types';
import { OperationalLinksCard } from '../OperationalLinksCard';
import { slugifyRestaurantName } from '../../utils/operationalLinks';
import { Monitor, Smartphone, Tv, Tablet, Sparkles, CheckCircle2, ShieldCheck, ArrowRight, ExternalLink } from 'lucide-react';

interface AdminOperationalScreensSectionProps {
  siteSettings: SiteSettings;
  tenant?: SaaSTenant | null;
  isSuperAdmin?: boolean;
  onNavigateView?: (view: string) => void;
  onOpenRenewalModal?: () => void;
  onOpenGeminiAssistant?: () => void;
}

export const AdminOperationalScreensSection: React.FC<AdminOperationalScreensSectionProps> = ({
  siteSettings,
  tenant,
  isSuperAdmin = false,
  onNavigateView,
  onOpenRenewalModal,
  onOpenGeminiAssistant,
}) => {
  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      
      {/* Header Banner */}
      <div className="bg-white text-slate-900 rounded-3xl p-6 border border-slate-200 shadow-xs relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center font-black shadow-xs text-2xl shrink-0">
              <Monitor className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                  شاشات التشغيل ونقاط البيع السحابية
                </h1>
                <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-black">
                  8 مراكز تشغيلية
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                جميع شاشات ومراكز العمليات مرتبطة سحابياً وفورياً: منيو الطاولات المباشر، كاشير الصالة والمحاسب، تابلت نادل الصالة، شاشة المطبخ وإعداد الوجبات، شاشة إدارة التوصيل، تطبيق السائق، وشاشة عرض الدور والانتظار.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Operational Links Grid */}
      <OperationalLinksCard
        restaurantName={siteSettings.brandName || 'مطعمك'}
        slug={siteSettings.slug || slugifyRestaurantName(siteSettings.brandName)}
        planName={tenant?.plan || siteSettings.currentPlan || 'الباقة المتوسطة (منيو + كاشير)'}
        customDomain={siteSettings.customDomain}
        phoneNumber={siteSettings.phone || siteSettings.whatsappNumber}
        isSuperAdmin={isSuperAdmin}
        enabledFeatures={tenant?.enabledFeatures || siteSettings.enabledFeatures}
        onNavigateView={onNavigateView}
        onOpenUpgradeModal={onOpenRenewalModal}
        onOpenGeminiAssistant={onOpenGeminiAssistant}
      />

      {/* Quick Guide / Best Practices for Screens */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>دليل الاستخدام السريع وتوزيع الأجهزة في المطعم:</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 font-black text-slate-900">
              <Tablet className="w-4 h-4 text-indigo-600" />
              <span>1. طاولات الصالة ونادل الخدمة:</span>
            </div>
            <p className="leading-relaxed text-slate-600">
              ضع باركود على كل طاولة لطلب الزبائن المباشر، وزوّد النادل بتابلت أو هاتف لفتح رابط تابلت النادل لإدخال ومتابعة طلبات الطاولات فوراً.
            </p>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 font-black text-slate-900">
              <Monitor className="w-4 h-4 text-purple-600" />
              <span>2. الكاشير وشاشة المطبخ والطهاة:</span>
            </div>
            <p className="leading-relaxed text-slate-600">
              افتح شاشة الكاشير والمحاسب على جهاز المحاسبة، وشاشة المطبخ على شاشة معلقة بالمطبخ لعرض الطلبات وتغيير حالتها بصوت تنبيه حي.
            </p>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 font-black text-slate-900">
              <Tv className="w-4 h-4 text-amber-600" />
              <span>3. شاشة الانتظار وتطبيق السائق:</span>
            </div>
            <p className="leading-relaxed text-slate-600">
              اعرض شاشة عرض الدور والانتظار على تلفاز صالة الانتظار لمناداة الزبائن، وأرسل رابط تطبيق السائق لمندوبي التوصيل مع الخريطة الحية.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
