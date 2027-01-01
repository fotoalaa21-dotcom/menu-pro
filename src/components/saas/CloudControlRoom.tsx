import React, { useState } from 'react';
import {
  Server,
  Cpu,
  Layers,
  Database,
  HardDrive,
  Activity,
  Users,
  ShieldCheck,
  Image as ImageIcon,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Clock,
  LayoutGrid,
  Network,
  Info,
  XCircle,
} from 'lucide-react';
import { AppLanguage, SaaSServerMetrics } from '../../types';
import { formatNumber, formatTime } from '../../utils/formatters';

export type CloudControlTab =
  | 'all'
  | 'resources'
  | 'database'
  | 'users'
  | 'storage'
  | 'api'
  | 'billing';

interface CloudControlRoomProps {
  metrics: SaaSServerMetrics;
  isRefreshing: boolean;
  onRefresh: () => void;
  telemetryError: string | null;
  refreshInterval: number; // in seconds, 0 = disabled
  onChangeRefreshInterval: (seconds: number) => void;
  activeTab?: CloudControlTab;
  onChangeTab?: (tab: CloudControlTab) => void;
  currentLanguage?: AppLanguage;
}

const getUnavailableText = (lang: AppLanguage) => {
  if (lang === 'tr') return 'Mevcut değil';
  if (lang === 'en') return 'Unavailable';
  return 'غير متاح';
};

const formatSecondsToUptime = (seconds: number | null | undefined, lang: AppLanguage): string => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return getUnavailableText(lang);
  }
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (lang === 'en') {
    if (days > 0) return `${days}d ${hours}h ${mins}m`;
    if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
    return `${mins}m ${secs}s`;
  }
  if (lang === 'tr') {
    if (days > 0) return `${days} gün ${hours} sa ${mins} dk`;
    if (hours > 0) return `${hours} sa ${mins} dk ${secs} sn`;
    return `${mins} dk ${secs} sn`;
  }
  if (days > 0) return `${days} يوم، ${hours} ساعة، ${mins} دقيقة`;
  if (hours > 0) return `${hours} ساعة، ${mins} دقيقة، ${secs} ثانية`;
  return `${mins} دقيقة، ${secs} ثانية`;
};

const formatMetricTime = (iso: string | null | undefined, lang: AppLanguage): string => {
  if (!iso) return getUnavailableText(lang);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return getUnavailableText(lang);
  return formatTime(d, lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const formatNumberOrUnavailable = (
  value: number | null | undefined,
  lang: AppLanguage,
  suffix = ''
): string => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return getUnavailableText(lang);
  }
  const formatted = formatNumber(value);
  return suffix ? `${formatted} ${suffix}` : formatted;
};

const getBarColorClass = (pct: number | null, warn = 65, critical = 85): string => {
  if (pct === null) return 'bg-slate-300 dark:bg-slate-700';
  if (pct > critical) return 'bg-rose-600';
  if (pct > warn) return 'bg-amber-500';
  return 'bg-[#5A2D82] dark:bg-indigo-500';
};

const getTextPercentClass = (pct: number | null, warn = 65, critical = 85): string => {
  if (pct === null) return 'text-slate-400 dark:text-slate-500';
  if (pct > critical) return 'text-rose-600 dark:text-rose-400';
  if (pct > warn) return 'text-amber-600 dark:text-amber-400';
  return 'text-slate-900 dark:text-slate-100';
};

export const CloudControlRoom: React.FC<CloudControlRoomProps> = ({
  metrics,
  isRefreshing,
  onRefresh,
  telemetryError,
  refreshInterval,
  onChangeRefreshInterval,
  activeTab: controlledTab,
  onChangeTab,
  currentLanguage = 'ar',
}) => {
  const [internalTab, setInternalTab] = useState<CloudControlTab>('all');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: CloudControlTab) => {
    if (onChangeTab) {
      onChangeTab(tab);
    } else {
      setInternalTab(tab);
    }
  };

  const lang = currentLanguage;
  const unavailable = getUnavailableText(lang);

  const cpuPercent =
    typeof metrics.cpuLoad === 'number' && Number.isFinite(metrics.cpuLoad)
      ? Math.round(Math.min(100, Math.max(0, metrics.cpuLoad)) * 10) / 10
      : null;

  const memoryPercent =
    typeof metrics.memoryUsage === 'number' && Number.isFinite(metrics.memoryUsage)
      ? Math.round(Math.min(100, Math.max(0, metrics.memoryUsage)) * 10) / 10
      : null;

  const storagePercent =
    typeof metrics.storageUsagePct === 'number' && Number.isFinite(metrics.storageUsagePct)
      ? Math.round(Math.min(100, Math.max(0, metrics.storageUsagePct)) * 10) / 10
      : null;

  // Real threshold-driven alerts (never triggered on null/unavailable metrics)
  const activeAlerts: { level: 'warning' | 'critical'; message: string }[] = [];
  if (cpuPercent !== null && cpuPercent > 80) {
    activeAlerts.push({
      level: cpuPercent > 92 ? 'critical' : 'warning',
      message:
        lang === 'en'
          ? `High CPU usage (${cpuPercent}%)`
          : lang === 'tr'
            ? `Yüksek CPU kullanımı (%${cpuPercent})`
            : `استهلاك المعالج مرتفع (${cpuPercent}%)`,
    });
  }
  if (memoryPercent !== null && memoryPercent > 85) {
    activeAlerts.push({
      level: memoryPercent > 94 ? 'critical' : 'warning',
      message:
        lang === 'en'
          ? `High RAM usage (${memoryPercent}%)`
          : lang === 'tr'
            ? `Yüksek RAM kullanımı (%${memoryPercent})`
            : `استهلاك الذاكرة مرتفع (${memoryPercent}%)`,
    });
  }
  if (storagePercent !== null && storagePercent > 85) {
    activeAlerts.push({
      level: storagePercent > 93 ? 'critical' : 'warning',
      message:
        lang === 'en'
          ? `Disk storage nearly full (${storagePercent}%)`
          : lang === 'tr'
            ? `Disk alanı dolmak üzere (%${storagePercent})`
            : `مساحة التخزين ممتلئة تقريباً (${storagePercent}%)`,
    });
  }
  if (metrics.databaseStatus === 'degraded') {
    activeAlerts.push({
      level: 'warning',
      message:
        lang === 'en'
          ? `Firestore latency degraded (${metrics.databaseLatencyMs ?? unavailable} ms)`
          : lang === 'tr'
            ? `Firestore yanıt süresi yavaşladı (${metrics.databaseLatencyMs ?? unavailable} ms)`
            : `تباطؤ في استجابة قاعدة بيانات Firestore (${metrics.databaseLatencyMs ?? unavailable} ms)`,
    });
  }
  if (typeof metrics.http5xxCount === 'number' && metrics.http5xxCount > 0) {
    activeAlerts.push({
      level: metrics.http5xxCount > 10 ? 'critical' : 'warning',
      message:
        lang === 'en'
          ? `${metrics.http5xxCount} server error(s) (HTTP 5xx) recorded`
          : lang === 'tr'
            ? `${metrics.http5xxCount} sunucu hatası (HTTP 5xx) kaydedildi`
            : `تم رصد ${metrics.http5xxCount} خطأ خادم (HTTP 5xx) في الجلسة الحالية`,
    });
  }

  const healthStatus: 'green' | 'orange' | 'red' | 'gray' = (() => {
    if (metrics.source === 'unavailable' || metrics.databaseStatus === 'unavailable') {
      return 'gray';
    }
    if (activeAlerts.some((a) => a.level === 'critical')) {
      return 'red';
    }
    if (activeAlerts.length > 0) {
      return 'orange';
    }
    return 'green';
  })();

  const healthMeta = {
    green: {
      text:
        lang === 'en'
          ? 'All connected services nominal'
          : lang === 'tr'
            ? 'Bağlı servisler normal çalışıyor'
            : 'الخدمات المتصلة تعمل بشكل طبيعي',
      desc:
        lang === 'en'
          ? 'Measured live readings are within healthy range'
          : lang === 'tr'
            ? 'Ölçülen canlı değerler sağlıklı aralıkta'
            : 'جميع القراءات الحية المقاسة ضمن النطاق السليم',
      textCls: 'text-emerald-700 dark:text-emerald-400',
      icon: CheckCircle2,
      liveDot: true,
    },
    orange: {
      text:
        lang === 'en'
          ? 'Attention required'
          : lang === 'tr'
            ? 'Dikkat gerektiren değerler'
            : 'تنبيه: قراءات تتطلب الانتباه',
      desc:
        lang === 'en'
          ? `${activeAlerts.length} active alert(s)`
          : lang === 'tr'
            ? `${activeAlerts.length} aktif uyarı`
            : `${activeAlerts.length} تنبيه حي من الموارد أو الاستجابة`,
      textCls: 'text-amber-700 dark:text-amber-400',
      icon: AlertTriangle,
      liveDot: false,
    },
    red: {
      text:
        lang === 'en'
          ? 'Critical state'
          : lang === 'tr'
            ? 'Kritik durum'
            : 'حالة حرجة: تجاوز الحدود',
      desc:
        lang === 'en'
          ? 'Server errors or critical resource saturation detected'
          : lang === 'tr'
            ? 'Sunucu hatası veya kritik kaynak doygunluğu'
            : 'تم تسجيل أخطاء خادم أو تشبع حرج في الموارد',
      textCls: 'text-rose-700 dark:text-rose-400',
      icon: XCircle,
      liveDot: false,
    },
    gray: {
      text:
        lang === 'en'
          ? 'Awaiting live telemetry'
          : lang === 'tr'
            ? 'Canlı veri bekleniyor'
            : 'بانتظار القراءات الحية',
      desc:
        lang === 'en'
          ? 'Some metrics are currently unavailable'
          : lang === 'tr'
            ? 'Bazı göstergeler şu anda mevcut değil'
            : 'بعض المؤشرات غير متاحة حالياً',
      textCls: 'text-slate-600 dark:text-slate-400',
      icon: Info,
      liveDot: false,
    },
  }[healthStatus];

  const HealthIcon = healthMeta.icon;

  const tabsConfig: { id: CloudControlTab; label: string; icon: React.ComponentType<{ className?: string }>; shortValue?: string }[] = [
    {
      id: 'all',
      label: lang === 'en' ? 'Overview' : lang === 'tr' ? 'Genel Bakış' : 'نظرة شاملة',
      icon: LayoutGrid,
    },
    {
      id: 'resources',
      label: lang === 'en' ? 'Server Resources' : lang === 'tr' ? 'Sunucu Kaynakları' : 'موارد الخادم',
      icon: Cpu,
      shortValue: cpuPercent !== null ? `${cpuPercent}%` : undefined,
    },
    {
      id: 'database',
      label: lang === 'en' ? 'Database' : lang === 'tr' ? 'Veritabanı' : 'قاعدة البيانات',
      icon: Database,
      shortValue: typeof metrics.databaseLatencyMs === 'number' ? `${metrics.databaseLatencyMs} ms` : undefined,
    },
    {
      id: 'users',
      label: lang === 'en' ? 'Sessions & Users' : lang === 'tr' ? 'Oturumlar' : 'الجلسات والمستخدمون',
      icon: Users,
      shortValue: typeof metrics.activeConnections === 'number' ? formatNumber(metrics.activeConnections) : undefined,
    },
    {
      id: 'storage',
      label: lang === 'en' ? 'Media & Storage' : lang === 'tr' ? 'Medya & Depolama' : 'الوسائط والتخزين',
      icon: HardDrive,
    },
    {
      id: 'api',
      label: lang === 'en' ? 'API Performance' : lang === 'tr' ? 'API Performansı' : 'أداء API',
      icon: Activity,
      shortValue: typeof metrics.activeRequestsPerSec === 'number' ? `${metrics.activeRequestsPerSec}/s` : undefined,
    },
    {
      id: 'billing',
      label: lang === 'en' ? 'Cloud Billing' : lang === 'tr' ? 'Bulut Maliyeti' : 'التكاليف والفواتير',
      icon: DollarSign,
    },
  ];

  const dbStatusLabel = (() => {
    switch (metrics.databaseStatus) {
      case 'operational':
        return {
          text: lang === 'en' ? 'Operational (live check)' : lang === 'tr' ? 'Aktif (canlı kontrol)' : 'متصل ومستقر (فحص حقيقي)',
          cls: 'text-emerald-700 dark:text-emerald-400',
        };
      case 'degraded':
        return {
          text: lang === 'en' ? 'Degraded' : lang === 'tr' ? 'Yavaşladı' : 'بطيء / متدهور',
          cls: 'text-amber-700 dark:text-amber-400',
        };
      case 'maintenance':
        return {
          text: lang === 'en' ? 'Maintenance' : lang === 'tr' ? 'Bakımda' : 'صيانة',
          cls: 'text-indigo-700 dark:text-indigo-400',
        };
      default:
        return { text: unavailable, cls: 'text-slate-500 dark:text-slate-400' };
    }
  })();

  const dbSourceLabel = (() => {
    if (metrics.databaseCheckSource === 'admin_sdk') return 'Firebase Admin SDK';
    if (metrics.databaseCheckSource === 'client_sdk') return 'Firebase Client SDK';
    return unavailable;
  })();

  const lastUpdatedLabel = formatMetricTime(metrics.updatedAt, lang);
  const envLabel = metrics.isCloudRunEnv ? 'Google Cloud Run' : 'Node.js Host';

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      {/* 1. Standalone Page Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#5A2D82] text-amber-300 flex items-center justify-center shrink-0">
              <Server className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                {lang === 'en'
                  ? 'Cloud Monitoring & Control Room'
                  : lang === 'tr'
                    ? 'Bulut İzleme ve Kontrol Odası'
                    : 'غرفة المراقبة والتحكم السحابية'}
              </h1>
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className={`inline-flex items-center gap-1.5 font-bold ${healthMeta.textCls}`}>
                  {healthMeta.liveDot ? (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  ) : (
                    <HealthIcon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{healthMeta.text}</span>
                </span>
                <span aria-hidden="true">·</span>
                <bdi dir="ltr" className="font-mono">{envLabel}</bdi>
                <span aria-hidden="true">·</span>
                <span>
                  {lang === 'en' ? 'Updated' : lang === 'tr' ? 'Güncellendi' : 'آخر تحديث'}:{' '}
                  <bdi dir="ltr" className="font-mono tabular-nums">{lastUpdatedLabel}</bdi>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
                {lang === 'en'
                  ? 'Verified live readings from the server runtime and Firestore. Metrics without a live source display as unavailable.'
                  : lang === 'tr'
                    ? 'Sunucu çalışma ortamından ve Firestore’dan alınan doğrulanmış canlı veriler. Kaynağı olmayan metrikler «Mevcut değil» olarak görünür.'
                    : 'قراءات حية وموثقة مباشرة من بيئة الخادم وقاعدة بيانات Firestore — أي مؤشر بدون مصدر فعلي يظهر بحالة «غير متاح».'}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="sr-only">
                {lang === 'en' ? 'Refresh interval' : lang === 'tr' ? 'Yenileme aralığı' : 'فترة التحديث'}
              </span>
              <select
                value={refreshInterval}
                onChange={(e) => onChangeRefreshInterval(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value={15} className="dark:bg-slate-900">
                  {lang === 'en' ? 'Every 15s' : lang === 'tr' ? 'Her 15 sn' : 'كل 15 ثانية'}
                </option>
                <option value={30} className="dark:bg-slate-900">
                  {lang === 'en' ? 'Every 30s' : lang === 'tr' ? 'Her 30 sn' : 'كل 30 ثانية'}
                </option>
                <option value={60} className="dark:bg-slate-900">
                  {lang === 'en' ? 'Every 1m' : lang === 'tr' ? 'Her 1 dk' : 'كل دقيقة'}
                </option>
                <option value={0} className="dark:bg-slate-900">
                  {lang === 'en' ? 'Manual only' : lang === 'tr' ? 'Manuel' : 'إيقاف التلقائي'}
                </option>
              </select>
            </label>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] disabled:opacity-60 text-white text-xs font-bold transition inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{lang === 'en' ? 'Refresh Now' : lang === 'tr' ? 'Şimdi Yenile' : 'تحديث الآن'}</span>
            </button>
          </div>
        </div>

        {/* Alerts & Error Banner (only shown when real) */}
        {(telemetryError || activeAlerts.length > 0) && (
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {telemetryError && (
              <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-400">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>{telemetryError}</span>
              </div>
            )}
            {activeAlerts.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{lang === 'en' ? 'Active alerts:' : lang === 'tr' ? 'Aktif uyarılar:' : 'التنبيهات النشطة:'}</span>
                </span>
                {activeAlerts.map((alert, idx) => (
                  <span
                    key={idx}
                    className={`font-semibold ${
                      alert.level === 'critical'
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {alert.message}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Executive Live KPI Strip (single elevation, hairline dividers) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-100 dark:border-slate-800 pt-5 gap-y-5 gap-x-6 lg:gap-x-0 lg:divide-x lg:divide-slate-100 dark:lg:divide-slate-800 rtl:lg:divide-x-reverse">
          <div className="lg:pe-6 space-y-1.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
              {lang === 'en' ? 'CPU Load' : lang === 'tr' ? 'İşlemci (CPU)' : 'المعالج (CPU)'}
            </div>
            <div className={`text-2xl font-black font-mono tabular-nums ${getTextPercentClass(cpuPercent)}`}>
              <bdi dir="ltr">{cpuPercent !== null ? `${cpuPercent}%` : unavailable}</bdi>
            </div>
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${getBarColorClass(cpuPercent)}`}
                style={{ width: `${Math.min(100, Math.max(0, cpuPercent ?? 0))}%` }}
              />
            </div>
          </div>

          <div className="lg:px-6 space-y-1.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
              {lang === 'en' ? 'Memory (RAM)' : lang === 'tr' ? 'Bellek (RAM)' : 'الذاكرة (RAM)'}
            </div>
            <div className={`text-2xl font-black font-mono tabular-nums ${getTextPercentClass(memoryPercent)}`}>
              <bdi dir="ltr">{memoryPercent !== null ? `${memoryPercent}%` : unavailable}</bdi>
            </div>
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${getBarColorClass(memoryPercent)}`}
                style={{ width: `${Math.min(100, Math.max(0, memoryPercent ?? 0))}%` }}
              />
            </div>
          </div>

          <div className="lg:px-6 space-y-1.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
              {lang === 'en' ? 'Firestore Latency' : lang === 'tr' ? 'Firestore Gecikmesi' : 'استجابة Firestore'}
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
              <bdi dir="ltr">
                {typeof metrics.databaseLatencyMs === 'number'
                  ? `${formatNumber(metrics.databaseLatencyMs)} ms`
                  : unavailable}
              </bdi>
            </div>
            <div className={`text-[11px] font-semibold ${dbStatusLabel.cls}`}>{dbStatusLabel.text}</div>
          </div>

          <div className="lg:ps-6 space-y-1.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
              {lang === 'en' ? 'Process Uptime' : lang === 'tr' ? 'Çalışma Süresi' : 'مدة تشغيل الخادم'}
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-slate-100 leading-tight tabular-nums">
              {formatSecondsToUptime(metrics.processUptimeSec, lang)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {lang === 'en' ? 'In-flight' : lang === 'tr' ? 'Aktif istek' : 'طلبات جارية'}:{' '}
              <bdi dir="ltr">{formatNumberOrUnavailable(metrics.activeConnections, lang)}</bdi>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Section Filter Bar (interactive segmented controls) */}
      <div
        role="tablist"
        aria-label={lang === 'en' ? 'Monitoring sections' : lang === 'tr' ? 'İzleme bölümleri' : 'أقسام المراقبة'}
        className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto scrollbar-none"
      >
        {tabsConfig.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[#5A2D82] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.shortValue && (
                <bdi
                  dir="ltr"
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-amber-300' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {tab.shortValue}
                </bdi>
              )}
            </button>
          );
        })}
      </div>

      {/* 3. Organized Monitoring Section Panels */}
      <div className="space-y-5">
        {/* GROUP 1: SERVER RESOURCES */}
        {(activeTab === 'all' || activeTab === 'resources') && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <header className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-4 h-4 text-[#5A2D82] dark:text-indigo-400 shrink-0" />
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'Server & Host Resources' : lang === 'tr' ? 'Sunucu ve Sistem Kaynakları' : 'موارد الخادم والمعالجة'}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                <bdi dir="ltr">{envLabel}</bdi> · GPU: {metrics.gpuStatus === 'available' ? 'متاح' : unavailable}
              </span>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-slate-100 dark:bg-slate-800">
              {/* CPU */}
              <div className="p-5 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {lang === 'en' ? 'Processor (CPU)' : lang === 'tr' ? 'İşlemci (CPU)' : 'المعالج (CPU)'}
                  </span>
                  <bdi dir="ltr" className={`text-sm font-black font-mono tabular-nums ${getTextPercentClass(cpuPercent)}`}>
                    {cpuPercent !== null ? `${cpuPercent}%` : unavailable}
                  </bdi>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${getBarColorClass(cpuPercent)}`}
                    style={{ width: `${Math.min(100, Math.max(0, cpuPercent ?? 0))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <span>
                    {lang === 'en' ? 'Cores' : lang === 'tr' ? 'Çekirdek' : 'الأنوية'}:{' '}
                    <bdi dir="ltr">{typeof metrics.cpuCores === 'number' ? metrics.cpuCores : unavailable}</bdi>
                  </span>
                  <bdi dir="ltr">
                    {metrics.cpuSource === 'cloud_monitoring'
                      ? 'Cloud Monitoring'
                      : metrics.cpuSource === 'os_loadavg'
                        ? 'OS Loadavg'
                        : unavailable}
                  </bdi>
                </div>
              </div>

              {/* RAM */}
              <div className="p-5 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {lang === 'en' ? 'Memory (RAM)' : lang === 'tr' ? 'Bellek (RAM)' : 'الذاكرة العشوائية (RAM)'}
                  </span>
                  <bdi dir="ltr" className={`text-sm font-black font-mono tabular-nums ${getTextPercentClass(memoryPercent)}`}>
                    {memoryPercent !== null ? `${memoryPercent}%` : unavailable}
                  </bdi>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${getBarColorClass(memoryPercent)}`}
                    style={{ width: `${Math.min(100, Math.max(0, memoryPercent ?? 0))}%` }}
                  />
                </div>
                <div className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <div className="flex items-center justify-between gap-2">
                    <span>{lang === 'en' ? 'Host' : lang === 'tr' ? 'Sunucu' : 'المضيف'}</span>
                    <bdi dir="ltr">
                      {typeof metrics.memoryUsedGb === 'number' && typeof metrics.memoryTotalGb === 'number'
                        ? `${metrics.memoryUsedGb} / ${metrics.memoryTotalGb} GB`
                        : unavailable}
                    </bdi>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Node RSS / Heap</span>
                    <bdi dir="ltr">
                      {typeof metrics.processRssMb === 'number' ? `${metrics.processRssMb} MB` : unavailable}
                      {' · '}
                      {typeof metrics.processHeapUsedMb === 'number' && typeof metrics.processHeapTotalMb === 'number'
                        ? `${metrics.processHeapUsedMb}/${metrics.processHeapTotalMb} MB`
                        : unavailable}
                    </bdi>
                  </div>
                </div>
              </div>

              {/* Disk */}
              <div className="p-5 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {lang === 'en' ? 'Disk Storage' : lang === 'tr' ? 'Disk Alanı' : 'سعة القرص (Disk)'}
                  </span>
                  <bdi dir="ltr" className={`text-sm font-black font-mono tabular-nums ${getTextPercentClass(storagePercent, 70, 85)}`}>
                    {storagePercent !== null ? `${storagePercent}%` : unavailable}
                  </bdi>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${getBarColorClass(storagePercent, 70, 85)}`}
                    style={{ width: `${Math.min(100, Math.max(0, storagePercent ?? 0))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <bdi dir="ltr">
                    {typeof metrics.storageUsedGb === 'number' && typeof metrics.storageTotalGb === 'number'
                      ? `${metrics.storageUsedGb} / ${metrics.storageTotalGb} GB`
                      : unavailable}
                  </bdi>
                  <span>
                    {lang === 'en' ? 'Free' : lang === 'tr' ? 'Boş' : 'متاح'}:{' '}
                    <bdi dir="ltr">
                      {typeof metrics.storageFreeGb === 'number' ? `${metrics.storageFreeGb} GB` : unavailable}
                    </bdi>
                  </span>
                </div>
              </div>

              {/* Network I/O */}
              <div className="p-5 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                    <Network className="w-3.5 h-3.5 text-slate-400" />
                    <span>{lang === 'en' ? 'Network I/O' : lang === 'tr' ? 'Ağ Trafiği' : 'حركة الشبكة (HTTP)'}</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'en' ? 'Inbound' : lang === 'tr' ? 'Gelen' : 'وارد (IN)'}
                    </div>
                    <bdi dir="ltr" className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {typeof metrics.networkBytesInMb === 'number' ? `${metrics.networkBytesInMb} MB` : unavailable}
                    </bdi>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'en' ? 'Outbound' : lang === 'tr' ? 'Giden' : 'صادر (OUT)'}
                    </div>
                    <bdi dir="ltr" className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {typeof metrics.networkBytesOutMb === 'number' ? `${metrics.networkBytesOutMb} MB` : unavailable}
                    </bdi>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en'
                    ? 'Total HTTP payload exchanged by this server instance since start.'
                    : lang === 'tr'
                      ? 'Bu sunucu örneğinin başlangıcından bu yana aktarılan HTTP verisi.'
                      : 'إجمالي البيانات المتبادلة عبر واجهات API منذ بدء نسخة الخادم الحالية.'}
                </p>
              </div>

              {/* Uptime & Start */}
              <div className="p-5 bg-white dark:bg-slate-900 space-y-2 md:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    <span>{lang === 'en' ? 'Process Session & SLA' : lang === 'tr' ? 'Süreç Oturumu & SLA' : 'جلسة تشغيل الخادم والتوافر'}</span>
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {lang === 'en' ? 'Started' : lang === 'tr' ? 'Başlangıç' : 'بداية الجلسة'}:{' '}
                    <bdi dir="ltr">{formatMetricTime(metrics.serverStartTime, lang)}</bdi>
                  </span>
                </div>
                <div className="text-lg font-black text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatSecondsToUptime(metrics.processUptimeSec, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Monthly Uptime SLA' : lang === 'tr' ? 'Aylık Çalışma Oranı' : 'نسبة التوافر الشهرية'}:{' '}
                  <bdi dir="ltr" className="font-mono">
                    {typeof metrics.uptimePercentage === 'number'
                      ? `${metrics.uptimePercentage}%`
                      : unavailable}
                  </bdi>
                </p>
              </div>
            </div>
          </section>
        )}

        {/* GROUP 2: DATABASE */}
        {(activeTab === 'all' || activeTab === 'database') && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <header className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'Firebase Firestore Database' : lang === 'tr' ? 'Firebase Firestore Veritabanı' : 'قاعدة بيانات فايربيس (Firestore)'}
                </h2>
              </div>
              <span className={`text-xs font-bold ${dbStatusLabel.cls}`}>
                {dbStatusLabel.text} · <bdi dir="ltr" className="font-mono font-normal text-slate-500 dark:text-slate-400">{dbSourceLabel}</bdi>
              </span>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-slate-800 rtl:lg:divide-x-reverse">
              <div className="p-5 space-y-2">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Query Latency' : lang === 'tr' ? 'Sorgu Gecikmesi' : 'زمن استجابة الاستعلام'}
                </div>
                <bdi dir="ltr" className="block text-3xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {typeof metrics.databaseLatencyMs === 'number' ? `${formatNumber(metrics.databaseLatencyMs)} ms` : unavailable}
                </bdi>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {metrics.databaseCheckCached
                    ? lang === 'en'
                      ? 'Cached for 60s to minimize quota reads.'
                      : lang === 'tr'
                        ? 'Kota tasarrufu için 60 sn önbelleklendi.'
                        : 'قراءة مخزنة مؤقتاً (60 ثانية) لتقليل استهلاك الحصة.'
                    : lang === 'en'
                      ? `Live check via ${dbSourceLabel}`
                      : lang === 'tr'
                        ? `${dbSourceLabel} ile canlı kontrol`
                        : `فحص حي مباشر عبر ${dbSourceLabel}`}
                </p>
                {metrics.databaseErrorCode && (
                  <p className="text-[11px] font-mono text-rose-700 dark:text-rose-400">
                    Error Code: <bdi dir="ltr">{metrics.databaseErrorCode}</bdi>
                  </p>
                )}
              </div>

              <div className="p-5 space-y-3">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                  <span>{lang === 'en' ? 'Operations & SDK Status' : lang === 'tr' ? 'İşlemler & SDK Durumu' : 'العمليات وجاهزية SDK'}</span>
                </div>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                    <dt className="text-slate-500 dark:text-slate-400">{lang === 'en' ? 'Reads' : lang === 'tr' ? 'Okuma' : 'القراءات'}</dt>
                    <dd className="font-mono font-bold tabular-nums">{formatNumberOrUnavailable(metrics.firestoreReadsCount, lang)}</dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                    <dt className="text-slate-500 dark:text-slate-400">{lang === 'en' ? 'Errors' : lang === 'tr' ? 'Hata' : 'الأخطاء'}</dt>
                    <dd className="font-mono font-bold tabular-nums">{formatNumberOrUnavailable(metrics.firestoreErrorsCount, lang)}</dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                    <dt className="text-slate-500 dark:text-slate-400">{lang === 'en' ? 'Writes' : lang === 'tr' ? 'Yazma' : 'الكتابات'}</dt>
                    <dd className="font-mono font-bold tabular-nums">{formatNumberOrUnavailable(metrics.firestoreWritesCount, lang)}</dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                    <dt className="text-slate-500 dark:text-slate-400">{lang === 'en' ? 'Deletes' : lang === 'tr' ? 'Silme' : 'الحذف'}</dt>
                    <dd className="font-mono font-bold tabular-nums">{formatNumberOrUnavailable(metrics.firestoreDeletesCount, lang)}</dd>
                  </div>
                </dl>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Admin DB: <strong>{metrics.adminDbReady ? (lang === 'en' ? 'Connected' : lang === 'tr' ? 'Bağlı' : 'متصل') : (lang === 'en' ? 'Off' : lang === 'tr' ? 'Kapalı' : 'غير مفعل')}</strong>
                  {' · '}
                  Auth Admin: <strong>{metrics.adminAuthReady ? (lang === 'en' ? 'Connected' : lang === 'tr' ? 'Bağlı' : 'متصل') : (lang === 'en' ? 'Off' : lang === 'tr' ? 'Kapalı' : 'غير مفعل')}</strong>
                </p>
              </div>

              <div className="p-5 space-y-2">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Last Verified Backup' : lang === 'tr' ? 'Son Yedekleme' : 'النسخ الاحتياطي (Backups)'}
                </div>
                <bdi dir="ltr" className="block text-xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {metrics.lastBackup ? formatMetricTime(metrics.lastBackup, lang) : unavailable}
                </bdi>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {metrics.backupStatusNote ||
                    (lang === 'en'
                      ? 'No backup record has been logged yet.'
                      : lang === 'tr'
                        ? 'Henüz doğrulanmış yedekleme kaydı yok.'
                        : 'لم تُسجَّل نسخة احتياطية حقيقية بعد في وثيقة النسخ الاحتياطي.')}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* GROUP 3: USERS & ACTIVE SESSIONS */}
        {(activeTab === 'all' || activeTab === 'users') && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <header className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-[#5A2D82] dark:text-indigo-400 shrink-0" />
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'Sessions & Active Users' : lang === 'tr' ? 'Oturumlar ve Aktif Kullanıcılar' : 'الجلسات والمستخدمون'}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'en' ? 'Source: In-flight HTTP counter' : lang === 'tr' ? 'Kaynak: Anlık HTTP sayacı' : 'المصدر: عداد الطلبات الجارية'}
              </span>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800 rtl:md:divide-x-reverse">
              <div className="p-5 space-y-1.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'In-Flight Requests' : lang === 'tr' ? 'Anlık İstekler' : 'الطلبات الجارية لحظياً'}
                </div>
                <div className="text-3xl font-black font-mono tabular-nums text-[#5A2D82] dark:text-indigo-400">
                  {formatNumberOrUnavailable(metrics.activeConnections, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en'
                    ? 'HTTP requests currently being handled on this instance.'
                    : lang === 'tr'
                      ? 'Bu sunucu örneğinde işlenen anlık HTTP istekleri.'
                      : 'طلبات HTTP قيد المعالجة لحظياً على هذه النسخة من الخادم.'}
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Online Users' : lang === 'tr' ? 'Çevrimiçi Kullanıcılar' : 'المستخدمون المتصلون الآن'}
                </div>
                <div className="text-2xl font-black font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatNumberOrUnavailable(metrics.onlineUsersCount, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en'
                    ? 'Requires a real-time presence service not currently linked.'
                    : lang === 'tr'
                      ? 'Bağlı olmayan canlı presence servisi gerektirir.'
                      : 'يتطلب نظام حضور لحظي (Firebase Presence) غير مربوط حالياً.'}
                </p>
              </div>

              <div className="p-5 space-y-2.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Auth Sessions' : lang === 'tr' ? 'Giriş Oturumları' : 'الجلسات وسجل الدخول'}
                </div>
                <dl className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'en' ? 'Active' : lang === 'tr' ? 'Aktif' : 'جلسات'}</dt>
                    <dd className="font-mono font-black text-base tabular-nums">{formatNumberOrUnavailable(metrics.activeSessionsCount, lang)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'en' ? 'Success' : lang === 'tr' ? 'Başarılı' : 'ناجح'}</dt>
                    <dd className="font-mono font-black text-base tabular-nums">{formatNumberOrUnavailable(metrics.successfulLoginsCount, lang)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'en' ? 'Failed' : lang === 'tr' ? 'Başarısız' : 'فاشل'}</dt>
                    <dd className="font-mono font-black text-base tabular-nums">{formatNumberOrUnavailable(metrics.failedLoginsCount, lang)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>
        )}

        {/* GROUP 4: MEDIA & STORAGE */}
        {(activeTab === 'all' || activeTab === 'storage') && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <header className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <ImageIcon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'Media & Static Storage' : lang === 'tr' ? 'Medya ve Statik Depolama' : 'الوسائط وتخزين الأصول'}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                public/assets:{' '}
                <bdi dir="ltr">
                  {typeof metrics.mediaStorageUsedMb === 'number' ? `${metrics.mediaStorageUsedMb} MB` : unavailable}
                </bdi>
              </span>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800 rtl:md:divide-x-reverse">
              <div className="p-5 space-y-1.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Local Image Files' : lang === 'tr' ? 'Yerel Görseller' : 'ملفات الصور المحلية'}
                </div>
                <div className="text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatNumberOrUnavailable(metrics.uploadedImagesCount, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  PNG / JPG / WebP / SVG
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Local Video Files' : lang === 'tr' ? 'Yerel Videolar' : 'ملفات الفيديو المحلية'}
                </div>
                <div className="text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatNumberOrUnavailable(metrics.uploadedVideosCount, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  MP4 / WebM / MOV
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'External Cloud Storage' : lang === 'tr' ? 'Harici Bulut Depolama' : 'تخزين السحابة الخارجي'}
                </div>
                <div className="text-2xl font-black font-mono text-slate-500 dark:text-slate-400">
                  {unavailable}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en'
                    ? 'Requires Cloud Storage Usage API integration.'
                    : lang === 'tr'
                      ? 'Cloud Storage Usage API bağlantısı gerektirir.'
                      : 'يتطلب ربط Storage Usage API لتجنب فحص السحابة عشوائياً.'}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* GROUP 5: API & APPLICATION PERFORMANCE */}
        {(activeTab === 'all' || activeTab === 'api') && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <header className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'API & Application Performance' : lang === 'tr' ? 'API ve Uygulama Performansı' : 'أداء التطبيق وواجهات API'}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                <bdi dir="ltr">
                  {typeof metrics.activeRequestsPerSec === 'number' ? `${metrics.activeRequestsPerSec} req/s` : unavailable}
                </bdi>
                {metrics.requestsScope === 'single_instance_process' &&
                  ` · ${lang === 'en' ? 'Single instance' : lang === 'tr' ? 'Tek örnek' : 'نسخة الخادم الحالية'}`}
              </span>
            </header>

            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-slate-800 rtl:lg:divide-x-reverse">
              <div className="p-5 space-y-1">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Total API Requests' : lang === 'tr' ? 'Toplam İstek' : 'إجمالي الطلبات'}
                </div>
                <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatNumberOrUnavailable(metrics.totalApiRequests, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Since process start' : lang === 'tr' ? 'Başlangıçtan beri' : 'منذ بدء العملية'}
                </p>
              </div>

              <div className="p-5 space-y-1">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Avg Response Time' : lang === 'tr' ? 'Ort. Yanıt Süresi' : 'متوسط الاستجابة'}
                </div>
                <bdi dir="ltr" className="block text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {typeof metrics.avgResponseTimeMs === 'number' ? `${formatNumber(metrics.avgResponseTimeMs)} ms` : unavailable}
                </bdi>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  {lang === 'en' ? 'Probe' : lang === 'tr' ? 'Ölçüm' : 'فحص النقطة'}:{' '}
                  <bdi dir="ltr">
                    {typeof metrics.apiLatencyMs === 'number' ? `${metrics.apiLatencyMs} ms` : unavailable}
                  </bdi>
                </p>
              </div>

              <div className="p-5 space-y-1">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Client Errors (4xx)' : lang === 'tr' ? 'İstemci Hataları (4xx)' : 'أخطاء العميل (4xx)'}
                </div>
                <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatNumberOrUnavailable(metrics.http4xxCount, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Unauthorized / Not found' : lang === 'tr' ? 'Yetkisiz / Bulunamadı' : 'غير مصرح أو غير موجود'}
                </p>
              </div>

              <div className="p-5 space-y-1">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Server Errors (5xx)' : lang === 'tr' ? 'Sunucu Hataları (5xx)' : 'أخطاء الخادم (5xx)'}
                </div>
                <div
                  className={`text-2xl font-black font-mono tabular-nums ${
                    (metrics.http5xxCount ?? 0) > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatNumberOrUnavailable(metrics.http5xxCount, lang)}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {typeof metrics.http5xxCount !== 'number'
                    ? unavailable
                    : metrics.http5xxCount === 0
                      ? lang === 'en'
                        ? 'Zero server errors'
                        : lang === 'tr'
                          ? 'Sunucu hatası yok'
                          : 'صفر أخطاء في الجلسة'
                      : lang === 'en'
                        ? 'Recorded in session'
                        : lang === 'tr'
                          ? 'Oturumda kaydedildi'
                          : 'مسجلة في الجلسة الحالية'}
                </p>
              </div>
            </div>

            <footer className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Info className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span>
                {lang === 'en' ? 'Slow endpoints' : lang === 'tr' ? 'Yavaş uç noktalar' : 'المسارات البطيئة'}:{' '}
                <strong className="font-mono tabular-nums">{formatNumberOrUnavailable(metrics.slowEndpointsCount, lang)}</strong>
              </span>
            </footer>
          </section>
        )}

        {/* GROUP 6: CLOUD BILLING & INFRASTRUCTURE */}
        {(activeTab === 'all' || activeTab === 'billing') && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <header className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <DollarSign className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'Cloud Costs & Infrastructure' : lang === 'tr' ? 'Bulut Maliyetleri ve Altyapı' : 'التكاليف والبنية السحابية'}
                </h2>
              </div>
              <span
                className={`text-xs font-bold ${
                  metrics.cloudBillingStatus !== 'unavailable' && typeof metrics.estimatedMonthlyCost === 'number'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {metrics.cloudBillingStatus !== 'unavailable' && typeof metrics.estimatedMonthlyCost === 'number'
                  ? lang === 'en'
                    ? 'Billing API connected'
                    : lang === 'tr'
                      ? 'Faturalama API bağlı'
                      : 'بيانات الفوترة متصلة'
                  : lang === 'en'
                    ? 'Billing API unavailable'
                    : lang === 'tr'
                      ? 'Faturalama API mevcut değil'
                      : 'واجهة الفوترة غير متصلة'}
              </span>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800 rtl:md:divide-x-reverse">
              <div className="p-5 space-y-1.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Actual Monthly Cost' : lang === 'tr' ? 'Aylık Gerçek Maliyet' : 'التكلفة الشهرية الفعلية'}
                </div>
                <bdi dir="ltr" className="block text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {typeof metrics.estimatedMonthlyCost === 'number'
                    ? `${metrics.estimatedMonthlyCost.toFixed(2)} ${metrics.cloudBillingCurrency || 'USD'}`
                    : unavailable}
                </bdi>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'en'
                    ? 'Requires Google Cloud Billing API export; no mock estimates shown.'
                    : lang === 'tr'
                      ? 'Google Cloud Billing API bağlantısı gerektirir; tahmini rakam gösterilmez.'
                      : 'يتطلب ربط Google Cloud Billing API — لا يتم عرض مبالغ تقديرية غير حقيقية.'}
                </p>
              </div>

              <div className="p-5 space-y-2">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Runtime & Monitoring' : lang === 'tr' ? 'Çalışma Ortamı & İzleme' : 'حالة Cloud Run والمراقبة'}
                </div>
                <dl className="space-y-1.5 text-xs font-mono">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400 font-sans">{lang === 'en' ? 'Revision' : lang === 'tr' ? 'Revizyon' : 'المراجعة'}</dt>
                    <dd className="font-bold truncate max-w-[180px]">
                      <bdi dir="ltr">{metrics.cloudRunRevision || unavailable}</bdi>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400 font-sans">{lang === 'en' ? 'Instances' : lang === 'tr' ? 'Örnek Sayısı' : 'المثيلات النشطة'}</dt>
                    <dd className="font-bold tabular-nums">{formatNumberOrUnavailable(metrics.cloudRunInstanceCount, lang)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400 font-sans">Cloud Monitoring</dt>
                    <dd className="font-bold font-sans">
                      {metrics.cloudMonitoringAvailable
                        ? lang === 'en'
                          ? 'Connected'
                          : lang === 'tr'
                            ? 'Bağlı'
                            : 'متصل'
                        : metrics.cloudMonitoringEnabled
                          ? lang === 'en'
                            ? 'Enabled (unavailable)'
                            : lang === 'tr'
                              ? 'Açık (alınamadı)'
                              : 'مفعّل (تعذر الجلب)'
                          : lang === 'en'
                            ? 'Disabled'
                            : lang === 'tr'
                              ? 'Kapalı'
                              : 'غير مفعّل'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="p-5 space-y-2">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'en' ? 'Cloud Project' : lang === 'tr' ? 'Bulut Projesi' : 'المشروع السحابي'}
                </div>
                <dl className="space-y-1.5 text-xs font-mono">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400 font-sans">{lang === 'en' ? 'Region' : lang === 'tr' ? 'Bölge' : 'المنطقة'}</dt>
                    <dd className="font-bold"><bdi dir="ltr">{metrics.cloudRegion || unavailable}</bdi></dd>
                  </div>
                  <div className="space-y-0.5 pt-1">
                    <dt className="text-slate-500 dark:text-slate-400 font-sans">{lang === 'en' ? 'Project ID' : lang === 'tr' ? 'Proje ID' : 'معرف المشروع'}</dt>
                    <dd className="font-bold break-all text-slate-900 dark:text-slate-100">
                      <bdi dir="ltr">{metrics.cloudProjectName || unavailable}</bdi>
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
