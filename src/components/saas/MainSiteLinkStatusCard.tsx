import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldCheck,
  Database,
  Globe,
  KeyRound,
  Clock,
  CreditCard,
  LogIn,
  Wifi,
  WifiOff,
  AlertCircle,
  Save,
  Loader2,
  Bell,
  CheckCheck,
  Cloud,
} from 'lucide-react';
import { auth, authorizedFetch, isVerifiedSuperAdminUser } from '../../lib/firebase';
import { formatDateTime } from '../../utils/formatters';
import { showAppToast } from '../../utils/uiFeedback';

const DEFAULT_MAIN_SITE_URL = '';
const DEFAULT_RENEW_URL = '';

interface SsoExchangeLog {
  success: boolean;
  timestamp: string;
  role?: string;
  slug?: string;
  reason?: string;
}

interface RenewSyncLog {
  success: boolean;
  paymentConfirmed: boolean;
  timestamp: string;
  orderRef?: string;
  restaurantId?: string;
  statusCode?: number;
  reason?: string;
}

interface CatalogSyncLog {
  success: boolean;
  count?: number;
  source?: string;
  updatedAt?: string;
  cachedAt?: string;
  error?: string;
}

interface CurrencySyncLog {
  success: boolean;
  usdToTry?: number;
  eurToTry?: number;
  tryToSyp?: number;
  lastUpdated?: string;
  cachedAt?: string;
  error?: string;
}

interface SubsiteActivityEvent {
  id: string;
  type: 'ping_test' | 'sso_exchange' | 'renew_sync' | 'tenant_registered';
  title: string;
  message: string;
  source: string;
  timestamp: string;
  success: boolean;
  forwardedToMainSite?: boolean;
  statusCode?: number;
  read: boolean;
}

interface ConfigStatusResponse {
  success: boolean;
  secretConfigured: boolean;
  syncApiKeyConfigured?: boolean;
  syncApiKeySource?: 'runtime' | 'env' | 'none';
  cloudinaryConfigured?: boolean;
  cloudinaryFolder?: string;
  ssoVerifyUrlConfigured: boolean;
  ssoVerifyUrl?: string;
  renewUrlConfigured?: boolean;
  renewUrl?: string;
  pingUrl?: string;
  mainSiteUrl?: string;
  mainSiteUrlSource?: 'saved' | 'env' | 'default';
  mainSiteUrlUpdatedAt?: string | null;
  projectId?: string;
  databaseId?: string;
  lastSsoExchange?: SsoExchangeLog | null;
  lastRenewSync?: RenewSyncLog | null;
  lastCatalogSync?: CatalogSyncLog | null;
  lastCurrencySync?: CurrencySyncLog | null;
  activityEvents?: SubsiteActivityEvent[];
  unreadEventsCount?: number;
  message?: string;
  error?: string;
}

interface MainSiteLinkStatusCardProps {
  onMainSiteUrlChange?: (url: string) => void;
}

interface PingResult {
  connected: boolean;
  statusCode?: number;
  latencyMs?: number;
  serverTime?: string;
  targetUrl?: string;
  message?: string;
  error?: string;
}

function formatArabicDateTime(iso?: string): string {
  if (!iso) return '—';
  return formatDateTime(iso, 'ar');
}

export const MainSiteLinkStatusCard: React.FC<MainSiteLinkStatusCardProps> = ({
  onMainSiteUrlChange,
}) => {
  const isMasterVerified = isVerifiedSuperAdminUser(auth.currentUser);

  const [statusData, setStatusData] = useState<ConfigStatusResponse | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState<boolean>(false);
  const [statusError, setStatusError] = useState<string>('');
  const [showSsoUrl, setShowSsoUrl] = useState<boolean>(false);

  const [mainSiteUrlInput, setMainSiteUrlInput] = useState<string>('');
  const [syncApiKeyInput, setSyncApiKeyInput] = useState<string>('');
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [pingResult, setPingResult] = useState<PingResult | null>(null);
  const [isRefreshingCatalog, setIsRefreshingCatalog] = useState<boolean>(false);
  const [isRefreshingCurrency, setIsRefreshingCurrency] = useState<boolean>(false);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState<boolean>(false);

  const fetchStatus = useCallback(async () => {
    if (!isVerifiedSuperAdminUser(auth.currentUser)) {
      setStatusError('هذه الشاشة متاحة فقط للماستر الموثّق (fotoalaa21@gmail.com).');
      return;
    }
    setIsLoadingStatus(true);
    setStatusError('');
    try {
      const res = await authorizedFetch('/api/v1/saas/config-status');
      const data: ConfigStatusResponse = await res.json().catch(() => ({
        success: false,
        secretConfigured: false,
        ssoVerifyUrlConfigured: false,
      }));
      if (!res.ok || !data?.success) {
        setStatusError(data?.error || `تعذر جلب حالة الربط (HTTP ${res.status}).`);
      } else {
        setStatusData(data);
        if (data.mainSiteUrl) {
          setMainSiteUrlInput((prev) => prev || data.mainSiteUrl || '');
          onMainSiteUrlChange?.(data.mainSiteUrl);
        }
      }
    } catch (err: any) {
      setStatusError(err?.message || 'تعذر الاتصال بخادم التطبيق لفحص حالة الربط.');
    } finally {
      setIsLoadingStatus(false);
    }
  }, [onMainSiteUrlChange]);

  useEffect(() => {
    if (isMasterVerified) {
      void fetchStatus();
    }
  }, [isMasterVerified, fetchStatus]);

  const handleLivePing = async () => {
    if (!isVerifiedSuperAdminUser(auth.currentUser)) return;
    setIsPinging(true);
    setPingResult(null);
    try {
      const res = await authorizedFetch('/api/v1/saas/main-site-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data: PingResult = await res.json().catch(() => ({
        connected: false,
        error: `رد غير صالح من الخادم (HTTP ${res.status})`,
      }));
      setPingResult({
        connected: Boolean(res.ok && data?.connected === true),
        statusCode: data?.statusCode ?? res.status,
        latencyMs: data?.latencyMs,
        serverTime: data?.serverTime,
        targetUrl: data?.targetUrl,
        message: data?.message,
        error: data?.error,
      });
      void fetchStatus();
    } catch (err: any) {
      setPingResult({
        connected: false,
        error: err?.message || 'تعذر التواصل مع خادم الاختبار المحلي.',
      });
    } finally {
      setIsPinging(false);
    }
  };

  const handleRefreshCatalog = async () => {
    if (!isVerifiedSuperAdminUser(auth.currentUser)) return;
    setIsRefreshingCatalog(true);
    try {
      await authorizedFetch('/api/main-site/catalog?refresh=1');
      await fetchStatus();
    } finally {
      setIsRefreshingCatalog(false);
    }
  };

  const handleRefreshCurrency = async () => {
    if (!isVerifiedSuperAdminUser(auth.currentUser)) return;
    setIsRefreshingCurrency(true);
    try {
      await authorizedFetch('/api/main-site/currency-rates?refresh=1');
      await fetchStatus();
    } finally {
      setIsRefreshingCurrency(false);
    }
  };

  const handleMarkAllEventsRead = async () => {
    if (!isVerifiedSuperAdminUser(auth.currentUser)) return;
    setIsMarkingAllRead(true);
    try {
      const res = await authorizedFetch('/api/v1/saas/activity-events/mark-all-read', {
        method: 'POST',
      });
      if (res.ok) {
        setStatusData((prev) =>
          prev
            ? {
                ...prev,
                unreadEventsCount: 0,
                activityEvents: (prev.activityEvents || []).map((ev) => ({ ...ev, read: true })),
              }
            : prev
        );
      }
    } finally {
      setIsMarkingAllRead(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerifiedSuperAdminUser(auth.currentUser)) return;

    const trimmedUrl = mainSiteUrlInput.trim();
    const trimmedKey = syncApiKeyInput.trim();

    if (!trimmedUrl && !trimmedKey) {
      setSaveMessage({ type: 'error', text: 'يرجى إدخال رابط الموقع الرئيسي أو مفتاح ALAA_SYNC_API_KEY قبل الحفظ.' });
      return;
    }

    setIsSavingSettings(true);
    setSaveMessage(null);
    try {
      const payload: { mainSiteUrl?: string; syncApiKey?: string } = {};
      if (trimmedUrl) payload.mainSiteUrl = trimmedUrl;
      if (trimmedKey) payload.syncApiKey = trimmedKey;

      const res = await authorizedFetch('/api/v1/saas/link-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data: ConfigStatusResponse = await res.json().catch(() => ({
        success: false,
        secretConfigured: false,
        ssoVerifyUrlConfigured: false,
        error: `رد غير صالح من الخادم (HTTP ${res.status})`,
      }));

      if (!res.ok || !data?.success) {
        setSaveMessage({
          type: 'error',
          text: data?.error || `تعذر حفظ الإعدادات (HTTP ${res.status}).`,
        });
        return;
      }

      setStatusData(data);
      if (data.mainSiteUrl) {
        setMainSiteUrlInput(data.mainSiteUrl);
        onMainSiteUrlChange?.(data.mainSiteUrl);
      }
      // Clear password field immediately after saving for security
      setSyncApiKeyInput('');
      const successText = data.message || 'تم حفظ الإعدادات على الخادم بنجاح وتحديث روابط الربط تلقائياً.';
      setSaveMessage({
        type: 'success',
        text: successText,
      });
      showAppToast(successText, 'success');
    } catch (err: any) {
      const errorText = err?.message || 'تعذر الاتصال بالخادم لحفظ الإعدادات.';
      setSaveMessage({
        type: 'error',
        text: errorText,
      });
      showAppToast(errorText, 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  if (!isMasterVerified) {
    return null;
  }

  const mainSiteUrl = statusData?.mainSiteUrl || '';
  const previewBaseOrigin = (() => {
    const candidate = (mainSiteUrlInput || mainSiteUrl).trim().replace(/\/+$/, '');
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:') return parsed.origin;
    } catch {}
    return mainSiteUrl.replace(/\/+$/, '');
  })();
  const authClusterLabel = statusData?.projectId ? 'Menu Pro Cloud Auth (متصل)' : 'Menu Pro Cloud Auth';
  const dbClusterLabel = statusData?.databaseId ? 'Menu Pro Cloud Database (متصل)' : 'Menu Pro Cloud Database';
  const ssoUrl = statusData?.ssoVerifyUrl || (previewBaseOrigin ? `${previewBaseOrigin}/api/subsites/sso/verify` : 'غير مضبوط (MAIN_SITE_URL)');
  const renewUrl = statusData?.renewUrl || (previewBaseOrigin ? `${previewBaseOrigin}/api/v1/saas/renew-subscription` : 'غير مضبوط (MAIN_SITE_URL)');
  const pingUrl = statusData?.pingUrl || (previewBaseOrigin ? `${previewBaseOrigin}/api/subsites/test-ping` : 'غير مضبوط (MAIN_SITE_URL)');

  const lastSso = statusData?.lastSsoExchange;
  const lastRenew = statusData?.lastRenewSync;
  const lastCatalog = statusData?.lastCatalogSync;
  const lastCurrency = statusData?.lastCurrencySync;
  const activityEvents = statusData?.activityEvents || [];
  const unreadEventsCount = statusData?.unreadEventsCount ?? activityEvents.filter((e) => !e.read).length;

  return (
    <div
      id="master-main-site-link-status"
      className="bg-white rounded-2xl border border-indigo-200/80 shadow-sm overflow-hidden text-start"
    >
      {/* Header */}
      <div className="bg-gradient-to-l from-slate-900 via-indigo-950 to-slate-900 px-5 py-4 flex items-center justify-between flex-wrap gap-3 text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <h3 className="font-black text-sm sm:text-base flex items-center gap-2">
              <span>حالة الربط مع الموقع الرئيسي (Menu Pro)</span>
              <span className="text-[10px] font-bold bg-amber-400/20 text-amber-200 border border-amber-400/30 px-2 py-0.5 rounded-full">
                للماستر فقط
              </span>
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5">
              مراقبة الاتصال الموحّد واختبار الجاهزية المباشر دون عرض أي مفاتيح سرية في المتصفح
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchStatus}
            disabled={isLoadingStatus}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? 'animate-spin' : ''}`} />
            <span>تحديث الحالة</span>
          </button>

          <button
            type="button"
            onClick={handleLivePing}
            disabled={isPinging}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60 active:scale-95"
          >
            <Activity className={`w-4 h-4 ${isPinging ? 'animate-pulse' : ''}`} />
            <span>{isPinging ? 'جاري الاختبار...' : 'اختبار الاتصال الآن (Live Ping Test)'}</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {statusError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{statusError}</span>
          </div>
        )}

        {/* Live Ping Test Result Banner */}
        {pingResult && (
          <div
            className={`p-4 rounded-xl border flex items-start justify-between flex-wrap gap-3 ${
              pingResult.connected
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {pingResult.connected ? (
                <Wifi className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <WifiOff className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div className="font-black text-xs sm:text-sm">
                  {pingResult.connected ? 'متصل وشغّال مع الموقع الرئيسي' : 'غير متصل بالموقع الرئيسي'}
                </div>
                <p className="text-[11px] font-medium opacity-90">
                  {pingResult.connected
                    ? pingResult.message || 'تم التحقق من الاتصال والمفتاح السري المشترك بنجاح.'
                    : pingResult.error || 'تعذر الاتصال أو رفض الطلب من الموقع الرئيسي.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              {typeof pingResult.latencyMs === 'number' && (
                <span className="px-2.5 py-1 rounded-lg bg-white border border-current/20 font-bold">
                  الاستجابة: {pingResult.latencyMs} ms
                </span>
              )}
              {typeof pingResult.statusCode === 'number' && (
                <span className="px-2.5 py-1 rounded-lg bg-white border border-current/20 font-bold">
                  HTTP {pingResult.statusCode}
                </span>
              )}
              {pingResult.serverTime && (
                <span className="px-2.5 py-1 rounded-lg bg-white border border-current/20 font-bold">
                  وقت السيرفر: {formatArabicDateTime(pingResult.serverTime)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Server-Side Link Settings Form (Master Only — NEVER saved in localStorage) */}
        <form
          onSubmit={handleSaveSettings}
          className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3.5"
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-600" />
                <span>ضبط رابط الموقع الرئيسي ومفتاح المزامنة (يُحفظ على السيرفر فقط)</span>
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                لا يتم حفظ أي إعدادات أو مفاتيح في متصفح المستخدم أو <code className="font-mono">localStorage</code>.
              </p>
            </div>
            <button
              type="submit"
              disabled={isSavingSettings}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer active:scale-95"
            >
              {isSavingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isSavingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">
                رابط الموقع الرئيسي (<span className="font-mono">MAIN_SITE_URL</span>)
              </label>
              <input
                type="url"
                value={mainSiteUrlInput}
                onChange={(e) => setMainSiteUrlInput(e.target.value)}
                placeholder="https://example.com"
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-mono text-slate-900"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700">
                  مفتاح الربط والمزامنة (<span className="font-mono">ALAA_SYNC_API_KEY</span>)
                </label>
                {statusData?.syncApiKeyConfigured ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                    <CheckCircle2 className="w-3 h-3" />
                    مهيأ
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                    غير مهيأ
                  </span>
                )}
              </div>
              <input
                type="password"
                value={syncApiKeyInput}
                onChange={(e) => setSyncApiKeyInput(e.target.value)}
                placeholder="اتركه فارغاً للإبقاء على القيمة الحالية — يُفرّغ تلقائياً بعد الحفظ"
                autoComplete="new-password"
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-mono text-slate-900"
              />
            </div>
          </div>

          {/* Auto-derived endpoints preview */}
          <div className="grid grid-cols-1 gap-1.5 pt-1 text-[11px] bg-white/80 rounded-xl border border-indigo-100 p-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="font-bold text-slate-600">رابط التحقق من الدخول الموحّد:</span>
              <code className="font-mono text-slate-900 break-all" dir="ltr">{previewBaseOrigin}/api/subsites/sso/verify</code>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="font-bold text-slate-600">رابط مزامنة الاشتراك والدفع:</span>
              <code className="font-mono text-slate-900 break-all" dir="ltr">{previewBaseOrigin}/api/v1/saas/renew-subscription</code>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="font-bold text-slate-600">رابط فحص الاتصال الحي:</span>
              <code className="font-mono text-slate-900 break-all" dir="ltr">{pingUrl}</code>
            </div>
          </div>

          {saveMessage && (
            <div
              className={`p-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                saveMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {saveMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{saveMessage.text}</span>
            </div>
          )}
        </form>

        {/* Core Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Main Site URL */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-600">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-600" />
                <span>رابط الموقع الرئيسي</span>
              </div>
              {statusData?.mainSiteUrlSource === 'saved' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                  محفوظ من اللوحة
                </span>
              )}
            </div>
            <div className="font-mono text-[11px] text-slate-900 break-all bg-white px-2.5 py-1.5 rounded-lg border border-slate-200" dir="ltr">
              {mainSiteUrl || 'غير مضبوط (يرجى ضبط MAIN_SITE_URL على الخادم)'}
            </div>
          </div>

          {/* ALAA_SAAS_API_SECRET Status */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                <span className="font-mono" dir="ltr">ALAA_SAAS_API_SECRET</span>
              </div>
              {statusData?.secretConfigured ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  مهيأ
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black">
                  <XCircle className="w-3.5 h-3.5" />
                  غير مهيأ
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              فحص من الخادم فقط — لا يتم إرسال أو عرض قيمة المفتاح السري في المتصفح مطلقاً.
            </p>
          </div>

          {/* ALAA_SYNC_API_KEY Status (Optional for print orders) */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <KeyRound className="w-4 h-4 text-sky-600" />
                <span className="font-mono" dir="ltr">ALAA_SYNC_API_KEY</span>
              </div>
              {statusData?.syncApiKeyConfigured ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  مهيأ
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">
                  غير مهيأ
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              يُرسل من الخادم فقط عبر الترويسة <code className="font-mono">x-sync-api-key</code> لجميع طلبات SSO والتجديد والمزامنة.
            </p>
          </div>

          {/* Cloudinary Server-Only Media Storage Status */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <Cloud className="w-4 h-4 text-indigo-600" />
                <span className="font-mono" dir="ltr">CLOUDINARY</span>
              </div>
              {statusData?.cloudinaryConfigured ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  مهيأ
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black">
                  <XCircle className="w-3.5 h-3.5" />
                  غير مهيأ
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              مفاتيح الرفع على السيرفر فقط — مجلد التخزين:{' '}
              <bdi dir="ltr" className="font-mono font-bold text-slate-700">
                {statusData?.cloudinaryFolder || 'menu_pro'}
              </bdi>
            </p>
          </div>

          {/* MAIN_SITE_SSO_VERIFY_URL Status + Toggle */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 md:col-span-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <LogIn className="w-4 h-4 text-indigo-600" />
                <span className="font-mono" dir="ltr">MAIN_SITE_SSO_VERIFY_URL</span>
              </div>
              <div className="flex items-center gap-2">
                {statusData?.ssoVerifyUrlConfigured ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    مهيأ
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black">
                    <XCircle className="w-3.5 h-3.5" />
                    غير مهيأ
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowSsoUrl((prev) => !prev)}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer transition"
                >
                  {showSsoUrl ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showSsoUrl ? 'إخفاء الرابط' : 'عرض الرابط المستهدف'}</span>
                </button>
              </div>
            </div>
            {showSsoUrl && (
              <div className="font-mono text-[11px] text-slate-900 break-all bg-white px-2.5 py-1.5 rounded-lg border border-slate-200" dir="ltr">
                {ssoUrl}
              </div>
            )}
          </div>

          {/* Firebase Auth Cluster */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>مشروع Firebase Auth المشترك</span>
            </div>
            <div className="text-xs font-black text-slate-900">
              {authClusterLabel}
            </div>
          </div>

          {/* Sub-site Firestore Database */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <Database className="w-4 h-4 text-sky-600" />
              <span>قاعدة بيانات هذا الموقع (المنيو)</span>
            </div>
            <div className="text-xs font-bold text-slate-900">
              {dbClusterLabel}
            </div>
          </div>
        </div>

        {/* Simple Logs Section */}
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <h4 className="text-xs font-black text-slate-800 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>سجل آخر عمليات الربط (للماستر فقط)</span>
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Last SSO Exchange */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <LogIn className="w-4 h-4 text-indigo-600" />
                  <span>آخر دخول موحّد (SSO Exchange)</span>
                </div>
                {lastSso ? (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      lastSso.success ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {lastSso.success ? 'نجاح' : 'فشل'}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">
                    لا يوجد سجل بعد
                  </span>
                )}
              </div>

              {lastSso ? (
                <div className="text-[11px] text-slate-700 space-y-1">
                  <div>التوقيت: <span className="font-mono font-bold">{formatArabicDateTime(lastSso.timestamp)}</span></div>
                  {lastSso.role && (
                    <div>الدور: <span className="font-mono font-bold">{lastSso.role}</span></div>
                  )}
                  {lastSso.slug && (
                    <div>المطعم: <span className="font-mono font-bold">{lastSso.slug}</span></div>
                  )}
                  {lastSso.reason && (
                    <div className="text-rose-700 font-medium">{lastSso.reason}</div>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">لم تُنفذ أي عملية تبادل رمز SSO منذ تشغيل الخادم.</p>
              )}
            </div>

            {/* Last Payment / Subscription Renewal Sync */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>آخر مزامنة دفع / تجديد اشتراك</span>
                </div>
                {lastRenew ? (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      lastRenew.paymentConfirmed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {lastRenew.paymentConfirmed ? 'paymentConfirmed: true' : 'فشل / غير مؤكد'}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">
                    لا يوجد سجل بعد
                  </span>
                )}
              </div>

              <div className="font-mono text-[10px] text-slate-500 break-all" dir="ltr">
                POST {renewUrl}
              </div>

              {lastRenew ? (
                <div className="text-[11px] text-slate-700 space-y-1">
                  <div>التوقيت: <span className="font-mono font-bold">{formatArabicDateTime(lastRenew.timestamp)}</span></div>
                  {(lastRenew.orderRef || lastRenew.restaurantId) && (
                    <div>
                      رقم الطلب: <span className="font-mono font-bold">{lastRenew.orderRef || lastRenew.restaurantId}</span>
                    </div>
                  )}
                  {typeof lastRenew.statusCode === 'number' && (
                    <div>الحالة: <span className="font-mono font-bold">HTTP {lastRenew.statusCode}</span></div>
                  )}
                  {lastRenew.reason && (
                    <div className="text-rose-700 font-medium">{lastRenew.reason}</div>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">لم تُرسل أي مزامنة تجديد اشتراك منذ تشغيل الخادم.</p>
              )}
            </div>

            {/* Unified Catalog Cache Status */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Database className="w-4 h-4 text-indigo-600" />
                  <span>الكتالوج والأسعار الموحّدة (كاش 8 دقائق)</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshCatalog}
                  disabled={isRefreshingCatalog}
                  className="px-2 py-0.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingCatalog ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>
              </div>
              {lastCatalog ? (
                <div className="text-[11px] text-slate-700 space-y-1">
                  <div>
                    الحالة:{' '}
                    <span className={`font-bold ${lastCatalog.success ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {lastCatalog.success ? `متاح (${lastCatalog.count ?? 0} منتج)` : 'تعذر التحديث'}
                    </span>
                  </div>
                  <div>آخر تحديث: <span className="font-mono font-bold">{formatArabicDateTime(lastCatalog.cachedAt || lastCatalog.updatedAt)}</span></div>
                  {lastCatalog.error && <div className="text-rose-700 font-medium">{lastCatalog.error}</div>}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">اضغط «تحديث» لجلب الكتالوج الرسمي من الموقع الرئيسي وحفظه في الكاش.</p>
              )}
            </div>

            {/* Unified Currency Rates Cache Status */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Globe className="w-4 h-4 text-sky-600" />
                  <span>أسعار العملات (كاش 15 دقيقة — TRY أساسي)</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshCurrency}
                  disabled={isRefreshingCurrency}
                  className="px-2 py-0.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingCurrency ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>
              </div>
              {lastCurrency ? (
                <div className="text-[11px] text-slate-700 space-y-1">
                  <div className="flex flex-wrap gap-2 font-mono text-[10px] font-bold" dir="ltr">
                    {lastCurrency.usdToTry !== undefined && (
                      <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded">USD→TRY: {lastCurrency.usdToTry}</span>
                    )}
                    {lastCurrency.eurToTry !== undefined && (
                      <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded">EUR→TRY: {lastCurrency.eurToTry}</span>
                    )}
                    {lastCurrency.tryToSyp !== undefined && (
                      <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded">TRY→SYP: {lastCurrency.tryToSyp}</span>
                    )}
                  </div>
                  <div>آخر تحديث: <span className="font-mono font-bold">{formatArabicDateTime(lastCurrency.cachedAt || lastCurrency.lastUpdated)}</span></div>
                  {lastCurrency.error && <div className="text-rose-700 font-medium">{lastCurrency.error}</div>}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">اضغط «تحديث» لجلب أسعار الصرف مع حفظ الكسور الدقيقة لـ <code className="font-mono">tryToSyp</code>.</p>
              )}
            </div>
          </div>
        </div>

        {/* Subsite Activity & Notification Events Log (Master Only) */}
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black text-slate-800 flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-600" />
              <span>سجل إشعارات الحركات (اتصال، دخول موحّد، تجديد، تسجيل مطعم)</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  unreadEventsCount > 0
                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {unreadEventsCount > 0 ? `${unreadEventsCount} غير مقروءة` : 'لا توجد غير مقروءة'}
              </span>
            </h4>

            <button
              type="button"
              onClick={handleMarkAllEventsRead}
              disabled={isMarkingAllRead || unreadEventsCount === 0}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>تحديد الكل كمقروء</span>
            </button>
          </div>

          {activityEvents.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-[11px] text-slate-500">
              لا توجد حركات مسجلة بعد منذ تشغيل الخادم. عند حدوث اختبار اتصال أو دخول موحّد أو تجديد أو تسجيل مطعم جديد ستظهر هنا فوراً.
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2 pe-0.5">
              {activityEvents.map((ev) => {
                const typeLabelMap: Record<SubsiteActivityEvent['type'], { label: string; cls: string }> = {
                  ping_test: { label: 'اختبار اتصال', cls: 'bg-sky-100 text-sky-800' },
                  sso_exchange: { label: 'دخول موحّد', cls: 'bg-indigo-100 text-indigo-800' },
                  renew_sync: { label: 'تجديد / دفع', cls: 'bg-emerald-100 text-emerald-800' },
                  tenant_registered: { label: 'تسجيل مطعم جديد', cls: 'bg-amber-100 text-amber-900' },
                };
                const badge = typeLabelMap[ev.type] || { label: ev.type, cls: 'bg-slate-100 text-slate-700' };
                return (
                  <div
                    key={ev.id}
                    className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      ev.read
                        ? 'bg-slate-50/60 border-slate-200'
                        : 'bg-amber-50/60 border-amber-300 shadow-2xs'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!ev.read && (
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" title="غير مقروء" />
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="font-black text-slate-900">{ev.title}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            ev.success ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {ev.success ? 'نجاح' : 'فشل'}
                        </span>
                        {ev.type === 'tenant_registered' && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-slate-600">
                            {ev.forwardedToMainSite === true
                              ? 'أُرسل للرئيسي وتلجرام'
                              : ev.forwardedToMainSite === false
                                ? 'تعذر الإرسال للرئيسي'
                                : 'قيد الإرسال بالخلفية'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 break-words">{ev.message}</p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">
                      {formatArabicDateTime(ev.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
