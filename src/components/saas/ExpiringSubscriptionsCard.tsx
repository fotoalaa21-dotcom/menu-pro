import React from 'react';
import { BellRing, MessageCircle, Copy, ExternalLink, CheckCircle2, Clock } from 'lucide-react';
import { SaaSTenant } from '../../types';
import { getTenantExpiryReminderInfo } from '../../utils/subscriptionReminders';
import { openSafeExternalUrl, showAppToast } from '../../utils/uiFeedback';

interface ExpiringSubscriptionsCardProps {
  tenants: SaaSTenant[];
  onNavigateTab?: (tab: string) => void;
}

export const ExpiringSubscriptionsCard: React.FC<ExpiringSubscriptionsCardProps> = ({
  tenants = [],
  onNavigateTab,
}) => {
  const flagged = (Array.isArray(tenants) ? tenants : [])
    .filter(Boolean)
    .map((tenant) => ({
      tenant,
      info: getTenantExpiryReminderInfo(tenant, 3),
    }))
    .filter((entry) => entry.info.status === 'expired' || entry.info.status === 'expiring_soon')
    .sort((a, b) => (a.info.daysRemaining ?? -999) - (b.info.daysRemaining ?? -999));

  const handleCopyMessage = async (msg: string, name: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      showAppToast(`تم نسخ رسالة التذكير الخاصة بـ «${name}»`, 'success');
    } catch {
      showAppToast('تعذر النسخ التلقائي — يمكنك استخدام زر واتساب المباشر.', 'info');
    }
  };

  return (
    <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-amber-200/90 shadow-xs p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div className="text-start">
            <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2 flex-wrap">
              <span>تنبيهات الاشتراكات القريبة من الانتهاء (خلال <bdi dir="ltr">3</bdi> أيام)</span>
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                <bdi dir="ltr">{flagged.length}</bdi> مشترك
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              إرسال تذكير واتساب جاهز مع رابط التجديد المباشر للمشتركين قبل انتهاء الباقة بضغطة زر
            </p>
          </div>
        </div>

        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('tenants')}
            className="text-xs font-black text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-xl cursor-pointer transition shrink-0"
          >
            إدارة جميع المشتركين
          </button>
        )}
      </div>

      {flagged.length === 0 ? (
        <div className="py-5 px-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-emerald-800 text-xs sm:text-sm font-bold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>ممتاز! لا توجد اشتراكات منتهية أو قريبة من الانتهاء خلال الأيام الـ <bdi dir="ltr">3</bdi> القادمة.</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {flagged.map(({ tenant, info }) => {
            const isExpired = info.status === 'expired';
            return (
              <div
                key={tenant.id}
                className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  isExpired
                    ? 'bg-rose-50/60 border-rose-200'
                    : 'bg-amber-50/60 border-amber-200'
                }`}
              >
                <div className="space-y-1 text-start min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-slate-900 truncate">
                      {tenant.name || tenant.restaurantName || `مشترك #${tenant.id}`}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 ${
                        isExpired
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {isExpired ? (
                        <span>منتهي</span>
                      ) : (
                        <span>
                          متبقي <bdi dir="ltr">{info.daysRemaining}</bdi>{' '}
                          {info.daysRemaining === 1 ? 'يوم' : 'أيام'}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 flex items-center gap-2 flex-wrap">
                    <span>تاريخ الانتهاء: <bdi dir="ltr" className="font-mono font-bold">{info.expiryFormatted}</bdi></span>
                    {info.cleanPhone && (
                      <span>• <bdi dir="ltr" className="font-mono">{info.cleanPhone}</bdi></span>
                    )}
                    <span>• الباقة: <strong>{tenant.plan || 'قياسية'}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {info.whatsappReminderUrl ? (
                    <button
                      type="button"
                      onClick={() => openSafeExternalUrl(info.whatsappReminderUrl!)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer transition active:scale-95"
                      title="إرسال رسالة تذكير واتساب جاهزة مع رابط التجديد"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>تذكير واتساب</span>
                    </button>
                  ) : (
                    <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2 py-1 rounded-lg">
                      بدون رقم واتساب
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopyMessage(info.whatsappReminderMessage, tenant.name || '')}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 cursor-pointer transition"
                    title="نسخ نص رسالة التذكير ورابط التجديد"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openSafeExternalUrl(info.renewalUrl)}
                    className="p-2 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 text-indigo-700 cursor-pointer transition"
                    title="فتح رابط التجديد المباشر"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
