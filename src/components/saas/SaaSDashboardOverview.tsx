import React from 'react';
import {
  DollarSign,
  TrendingUp,
  Users,
  Store,
  Activity,
  ShieldCheck,
  ArrowUpRight,
  BarChart3,
  Server,
  RefreshCw,
} from 'lucide-react';
import { SaaSTenant, SaaSServerMetrics, Invoice, SupportTicket } from '../../types';
import { formatNumber } from '../../utils/formatters';
import { ExpiringSubscriptionsCard } from './ExpiringSubscriptionsCard';

const UNAVAILABLE_LABEL = 'غير متاح';

const formatProcessUptime = (seconds?: number | null): string => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return UNAVAILABLE_LABEL;
  }
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${Math.floor(seconds % 60)}s`;
};

interface SaaSDashboardOverviewProps {
  tenants: SaaSTenant[];
  invoices: Invoice[];
  tickets: SupportTicket[];
  metrics: SaaSServerMetrics;
  telemetryError?: string | null;
  isRefreshing?: boolean;
  onNavigateTab: (tab: string) => void;
  onRefreshMetrics: () => void;
  onOpenCreateTenantModal: () => void;
}

export const SaaSDashboardOverview: React.FC<SaaSDashboardOverviewProps> = ({
  tenants = [],
  invoices = [],
  tickets = [],
  metrics,
  telemetryError,
  isRefreshing = false,
  onNavigateTab,
  onRefreshMetrics,
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants.filter(Boolean) : [];
  const safeTickets = Array.isArray(tickets) ? tickets.filter(Boolean) : [];

  // Calculate MRR & ARR from real tenants state
  const activeTenants = safeTenants.filter(
    (t) =>
      (t.status || '').includes('نشط') ||
      (t.isAdminPanelEnabled !== false && t.isApprovedByAdmin !== false)
  );
  const pendingTenants = safeTenants.filter(
    (t) => t.status === 'بانتظار التجديد' || t.isApprovedByAdmin === false
  );
  const frozenTenants = safeTenants.filter(
    (t) => t.status === 'موقوف / تجميد' || t.isAdminPanelEnabled === false
  );

  const mrr = safeTenants.reduce((sum, t) => {
    if (t.status === 'موقوف / تجميد') return sum;
    const price = Number(t.price) || 0;
    const monthlyRate = t.type === 'سنوي' ? price / 12 : price;
    return sum + monthlyRate;
  }, 0);

  const arr = mrr * 12;
  const openTicketsCount = safeTickets.filter(
    (t) => t?.status === 'open' || t?.status === 'in_progress'
  ).length;

  const cpuPercent =
    typeof metrics?.cpuLoad === 'number' && Number.isFinite(metrics.cpuLoad)
      ? Math.round(Math.min(100, Math.max(0, metrics.cpuLoad)) * 10) / 10
      : null;

  const memoryPercent =
    typeof metrics?.memoryUsage === 'number' && Number.isFinite(metrics.memoryUsage)
      ? Math.round(Math.min(100, Math.max(0, metrics.memoryUsage)) * 10) / 10
      : null;

  const isHealthy =
    metrics?.source === 'live' &&
    metrics?.databaseStatus === 'operational' &&
    (cpuPercent === null || cpuPercent <= 80) &&
    (memoryPercent === null || memoryPercent <= 85) &&
    !(typeof metrics?.http5xxCount === 'number' && metrics.http5xxCount > 0);

  return (
    <div className="space-y-6">
      {/* Main KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* MRR Card */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">الإيراد الشهري المتكرر (MRR)</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
              <bdi dir="ltr">{formatNumber(Math.round(mrr))} TL</bdi>{' '}
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">/ شهر</span>
            </div>
            <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>محسوب من الاشتراكات المسجلة</span>
            </div>
          </div>
        </div>

        {/* ARR Card */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">الإيراد السنوي التقديري (ARR)</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
              <bdi dir="ltr">{formatNumber(Math.round(arr))} TL</bdi>{' '}
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">/ سنة</span>
            </div>
            <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-bold text-slate-900 dark:text-slate-200 tabular-nums">
                {formatNumber(activeTenants.length)} مطعم ومشترك نشط
              </span>
            </div>
          </div>
        </div>

        {/* Subscribers Breakdown */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#5A2D82] transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">حالة المشتركين (Tenants)</span>
            <div className="w-10 h-10 rounded-xl bg-[#5A2D82] text-amber-300 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
              {formatNumber(safeTenants.length)}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">منشأة مسجلة</span>
            </div>
            <div className="flex items-center gap-2 mt-1 text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-400">
              <span className="text-emerald-700 dark:text-emerald-400">{formatNumber(activeTenants.length)} نشط</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 dark:text-amber-400">{formatNumber(pendingTenants.length)} معلق</span>
              <span aria-hidden="true">·</span>
              <span className="text-rose-700 dark:text-rose-400">{formatNumber(frozenTenants.length)} مجمد</span>
            </div>
          </div>
        </div>

        {/* Real Process Uptime & DB Latency */}
        <button
          type="button"
          onClick={() => onNavigateTab('cloud-control')}
          className="text-start bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#5A2D82] transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              مدة تشغيل الخادم (<bdi dir="ltr">Node.js</bdi>)
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 tracking-tight tabular-nums">
              <bdi dir="ltr">{formatProcessUptime(metrics?.processUptimeSec)}</bdi>
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>
                استجابة <bdi dir="ltr">Firestore</bdi>:{' '}
                <bdi dir="ltr">
                  {typeof metrics?.databaseLatencyMs === 'number'
                    ? `${formatNumber(metrics.databaseLatencyMs)} ms`
                    : UNAVAILABLE_LABEL}
                </bdi>
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* Automatic 3-Day Subscription Expiry Reminders + 1-Click WhatsApp Renewal */}
      <ExpiringSubscriptionsCard tenants={safeTenants} onNavigateTab={onNavigateTab} />

      {/* Compact Standalone Cloud Control Room Summary Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#5A2D82] text-amber-300 flex items-center justify-center shrink-0">
            <Server className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
              غرفة المراقبة والتحكم السحابية
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {telemetryError
                ? telemetryError
                : isHealthy
                  ? 'جميع الخدمات المتصلة تعمل بشكل طبيعي — القراءات التفصيلية متوفرة في القسم المستقل.'
                  : 'تم نقل لوحة المراقبة التفصيلية إلى قسم مستقل في القائمة الجانبية لسهولة المتابعة والترتيب.'}
            </p>
            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 pt-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              <span>
                CPU: <strong><bdi dir="ltr">{cpuPercent !== null ? `${cpuPercent}%` : UNAVAILABLE_LABEL}</bdi></strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                RAM: <strong><bdi dir="ltr">{memoryPercent !== null ? `${memoryPercent}%` : UNAVAILABLE_LABEL}</bdi></strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                Firestore:{' '}
                <strong>
                  <bdi dir="ltr">
                    {typeof metrics?.databaseLatencyMs === 'number'
                      ? `${formatNumber(metrics.databaseLatencyMs)} ms`
                      : UNAVAILABLE_LABEL}
                  </bdi>
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                طلبات جارية:{' '}
                <strong>
                  {typeof metrics?.activeConnections === 'number'
                    ? formatNumber(metrics.activeConnections)
                    : UNAVAILABLE_LABEL}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefreshMetrics}
            disabled={isRefreshing}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('cloud-control')}
            className="px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>فتح غرفة المراقبة</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Quick Navigation Panels */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('tenants')}
          className="text-start bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">العملاء والمطاعم</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{formatNumber(tenants.length)} مطعم مسجل</p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition shrink-0" />
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-indigo-700 dark:text-indigo-400 font-bold">
            التحكم في الباقات والموافقات
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('cloud-control')}
          className="text-start bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#5A2D82] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-[#5A2D82] dark:text-purple-300 flex items-center justify-center shrink-0">
                <Server className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">المراقبة السحابية</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">6 مجموعات مراقبة</p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#5A2D82] transition shrink-0" />
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-[#5A2D82] dark:text-purple-300 font-bold">
            الخادم، القاعدة، التخزين و API
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('billing')}
          className="text-start bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <DollarSign className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">الفواتير والمدفوعات</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{formatNumber(invoices.length)} فاتورة مسجلة</p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition shrink-0" />
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-emerald-700 dark:text-emerald-400 font-bold">
            بوابات الدفع والفواتير
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('support-audit')}
          className="text-start bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-400 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">الدعم وسجل الأنشطة</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{formatNumber(openTicketsCount)} تذكرة مفتوحة</p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 transition shrink-0" />
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-amber-700 dark:text-amber-400 font-bold">
            تذاكر العملاء وسجل العمليات
          </div>
        </button>
      </div>
    </div>
  );
};
