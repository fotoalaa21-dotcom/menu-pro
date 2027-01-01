import React, { useState } from 'react';
import {
  Trash2,
  Search,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Lock,
  Database,
  RefreshCw,
  HardDrive,
} from 'lucide-react';
import { auth, authorizedFetch, isVerifiedSuperAdminUser } from '../../lib/firebase';
import { formatDateTime } from '../../utils/formatters';
import { showAppToast } from '../../utils/uiFeedback';

interface CollectionCountItem {
  key: string;
  labelAr: string;
  groupAr: string;
  count: number;
}

interface MemoryCounts {
  serverTenantsCount: number;
  webhookLogsCount: number;
  hasSsoLog: number;
  hasRenewLog: number;
  hasCatalogCache: number;
  hasCurrencyCache: number;
}

interface ResetPreviewResponse {
  success: boolean;
  projectId?: string;
  databaseId?: string;
  collections?: CollectionCountItem[];
  totalDocuments?: number;
  memoryCounts?: MemoryCounts;
  protectedResources?: string[];
  scannedAt?: string;
  permissionDenied?: boolean;
  error?: string;
}

interface DeletedItem {
  key: string;
  labelAr: string;
  deletedCount: number;
}

interface ResetExecuteResponse {
  success: boolean;
  executedBy?: string;
  totalDeleted?: number;
  deleted?: DeletedItem[];
  memoryCleared?: {
    serverTenantsCount: number;
    webhookLogsCount: number;
    ssoAndSyncLogsCleared: boolean;
    cachesCleared: boolean;
  };
  timestamp?: string;
  permissionDenied?: boolean;
  error?: string;
}

interface ProductionResetCardProps {
  onResetComplete?: () => void;
}

const DEMO_LOCAL_STORAGE_KEYS = [
  'saas_tenants_v1',
  'saas_orders_v1',
  'saas_reviews_v1',
  'saas_staff_users_v1',
  'saas_notifications_v1',
  'saas_offers_v1',
  'saas_invoices_v1',
  'menupro_master_cleanup_v3',
];

function formatDateTimeAr(iso?: string): string {
  if (!iso) return '—';
  return formatDateTime(iso, 'ar');
}

export const ProductionResetCard: React.FC<ProductionResetCardProps> = ({ onResetComplete }) => {
  const isStrictMaster = isVerifiedSuperAdminUser(auth?.currentUser);

  const [isScanning, setIsScanning] = useState(false);
  const [preview, setPreview] = useState<ResetPreviewResponse | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [clearMemoryCaches, setClearMemoryCaches] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPermissionError, setIsPermissionError] = useState(false);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmInput, setConfirmInput] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [executeReport, setExecuteReport] = useState<ResetExecuteResponse | null>(null);

  if (!isStrictMaster) {
    return null;
  }

  const handleScanPreview = async () => {
    setIsScanning(true);
    setErrorMsg(null);
    setIsPermissionError(false);
    setExecuteReport(null);

    try {
      const res = await authorizedFetch('/api/v1/saas/reset-preview', {
        method: 'GET',
      });
      const data: ResetPreviewResponse = await res.json().catch(() => ({
        success: false,
        error: 'تعذر قراءة استجابة السيرفر.',
      }));

      if (!res.ok || !data.success) {
        setPreview(null);
        setIsPermissionError(Boolean(data.permissionDenied));
        setErrorMsg(data.error || `فشل الفحص (HTTP ${res.status}).`);
        return;
      }

      setPreview(data);
      const initialSelection: Record<string, boolean> = {};
      (data.collections || []).forEach((item) => {
        initialSelection[item.key] = true;
      });
      setSelectedKeys(initialSelection);
    } catch (err: any) {
      setPreview(null);
      setErrorMsg(err?.message || 'تعذر الاتصال بالسيرفر لفحص البيانات التجريبية.');
    } finally {
      setIsScanning(false);
    }
  };

  const selectedCollectionKeys = (preview?.collections || [])
    .filter((c) => selectedKeys[c.key])
    .map((c) => c.key);

  const selectedDocsTotal = (preview?.collections || [])
    .filter((c) => selectedKeys[c.key])
    .reduce((sum, c) => sum + c.count, 0);

  const toggleAll = (checked: boolean) => {
    const next: Record<string, boolean> = {};
    (preview?.collections || []).forEach((item) => {
      next[item.key] = checked;
    });
    setSelectedKeys(next);
  };

  const handleExecuteReset = async () => {
    if (confirmInput.trim() !== 'RESET') return;

    setIsExecuting(true);
    setErrorMsg(null);
    setIsPermissionError(false);

    try {
      const res = await authorizedFetch('/api/v1/saas/reset-execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmText: 'RESET',
          collections: selectedCollectionKeys,
          clearMemoryCaches,
        }),
      });

      const data: ResetExecuteResponse = await res.json().catch(() => ({
        success: false,
        error: 'تعذر قراءة تقرير المسح من السيرفر.',
      }));

      if (!res.ok || !data.success) {
        setIsPermissionError(Boolean(data.permissionDenied));
        setErrorMsg(data.error || `تعذر تنفيذ المسح (HTTP ${res.status}).`);
        setIsConfirmModalOpen(false);
        return;
      }

      // Clear demo keys in browser storage (NEVER touch site_settings or Firebase Auth)
      try {
        DEMO_LOCAL_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
        localStorage.setItem('menupro_platform_clean_mode', 'true');
      } catch {}

      setExecuteReport(data);
      setIsConfirmModalOpen(false);
      setConfirmInput('');
      setPreview(null);
      showAppToast(`تمت تهيئة المنصة بنجاح وحذف ${data.totalDeleted ?? 0} سجل تجريبي`, 'success');

      if (onResetComplete) {
        onResetComplete();
      }
    } catch (err: any) {
      const msg = err?.message || 'حدث خطأ أثناء الاتصال بالسيرفر لتنفيذ المسح.';
      setErrorMsg(msg);
      showAppToast(msg, 'error');
      setIsConfirmModalOpen(false);
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div
      id="saas-production-reset"
      className="p-5 bg-gradient-to-br from-rose-50/70 via-white to-amber-50/50 rounded-2xl border-2 border-rose-200 shadow-xs space-y-4 col-span-1 md:col-span-2"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rose-100 pb-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-black text-sm text-slate-900 flex flex-wrap items-center gap-2">
              مسح البيانات التجريبية (تهيئة المنصة للإطلاق الحقيقي)
              <span className="text-[10px] bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                <Lock className="w-3 h-3" />
                ماستر فقط
              </span>
            </h4>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
              تعمل هذه الأداة عبر السيرفر فقط على مرحلتين آمنتين: معاينة وعدّ السجلات أولاً دون أي حذف، ثم مسح المجموعات المحددة على دفعات بعد كتابة كلمة التأكيد <strong className="font-mono text-rose-700">RESET</strong>.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleScanPreview}
          disabled={isScanning || isExecuting}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0"
        >
          {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          {isScanning ? 'جاري الفحص...' : 'فحص وعدّ البيانات التجريبية'}
        </button>
      </div>

      {/* Protected Resources Box */}
      <div className="p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 space-y-1.5">
        <div className="flex items-center gap-2 text-emerald-900 font-black text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          المحميات (يُمنع منعاً باتاً لمسها أو حذفها)
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[11px] text-emerald-800 ps-5 list-disc">
          <li>حساب الماستر <span className="font-mono font-bold">fotoalaa21@gmail.com</span> وصلاحياته في Firebase Auth.</li>
          <li>إعدادات الموقع العامة والتصميم واللغات (<span className="font-mono">site_settings</span>).</li>
          <li>المتغيرات السرية والربط (<span className="font-mono">ALAA_SAAS_API_SECRET</span>, <span className="font-mono">SSO</span>, التجديد).</li>
          <li>قواعد الأمان (<span className="font-mono">firestore.rules</span>) وكتالوج القوالب (<span className="font-mono">master_catalog</span>).</li>
        </ul>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2.5">
          <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">
              {isPermissionError ? 'صلاحية Firebase Admin غير مكتملة (IAM)' : 'تعذر تنفيذ العملية'}
            </div>
            <p className="leading-relaxed text-[11px]">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Stage 1: Preview Table */}
      {preview && preview.collections && (
        <div className="space-y-3 bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-black text-slate-800">
              <Database className="w-4 h-4 text-indigo-600" />
              المرحلة الأولى: نتائج الفحص والمعاينة (بدون أي حذف)
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>إجمالي السجلات: <strong className="text-slate-900">{preview.totalDocuments ?? 0}</strong></span>
              <span>•</span>
              <span>آخر فحص: {formatDateTimeAr(preview.scannedAt)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleAll(true)}
                className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
              >
                تحديد الكل
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => toggleAll(false)}
                className="text-[11px] font-bold text-slate-600 hover:underline cursor-pointer"
              >
                إلغاء التحديد
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={clearMemoryCaches}
                onChange={(e) => setClearMemoryCaches(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              تصفير الذاكرة المؤقتة والكاش في السيرفر والمتصفح (بما فيها <span className="font-mono">saas_tenants_v1</span>)
            </label>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-start text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-2.5 w-10 text-center">تحديد</th>
                  <th className="p-2.5">المجموعة / نوع البيانات</th>
                  <th className="p-2.5">التصنيف</th>
                  <th className="p-2.5">الاسم التقني</th>
                  <th className="p-2.5 text-center">عدد السجلات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.collections.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50/70">
                    <td className="p-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[item.key])}
                        onChange={(e) =>
                          setSelectedKeys((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                    </td>
                    <td className="p-2.5 font-bold text-slate-800">{item.labelAr}</td>
                    <td className="p-2.5 text-[11px] text-slate-500">{item.groupAr}</td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-500">{item.key}</td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`inline-flex items-center justify-center min-w-[2.25rem] px-2 py-0.5 rounded-full text-[11px] font-black ${
                          item.count > 0
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.count}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.memoryCounts && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-700">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                ذاكرة السيرفر المؤقتة:
              </span>
              <span>متاجر بالذاكرة: <strong>{preview.memoryCounts.serverTenantsCount}</strong></span>
              <span>سجلات Webhook: <strong>{preview.memoryCounts.webhookLogsCount}</strong></span>
              <span>كاش الكتالوج: <strong>{preview.memoryCounts.hasCatalogCache ? 'موجود' : 'فارغ'}</strong></span>
              <span>كاش العملات: <strong>{preview.memoryCounts.hasCurrencyCache ? 'موجود' : 'فارغ'}</strong></span>
            </div>
          )}

          {/* Trigger Stage 2 Modal */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="text-[11px] text-slate-600">
              تم تحديد <strong>{selectedCollectionKeys.length}</strong> مجموعة تحتوي على <strong>{selectedDocsTotal}</strong> سجل قابل للحذف.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleScanPreview}
                disabled={isScanning}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                إعادة الفحص
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmInput('');
                  setIsConfirmModalOpen(true);
                }}
                disabled={selectedCollectionKeys.length === 0 && !clearMemoryCaches}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4" />
                مسح البيانات التجريبية (يتطلب تأكيد)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 2: Final Report */}
      {executeReport && executeReport.success && (
        <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-300 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-900 font-black text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              تمت تهيئة المنصة بنجاح! إجمالي السجلات المحذوفة: {executeReport.totalDeleted ?? 0}
            </div>
            <span className="text-[10px] text-emerald-700 font-bold">
              {formatDateTimeAr(executeReport.timestamp)}
            </span>
          </div>
          <p className="text-[11px] text-emerald-800">
            تم تفعيل الوضع النظيف ومنع إعادة توليد أي بيانات تجريبية تلقائياً عند تحديث الصفحة. جميع المحميات وحساب الماستر وإعدادات الموقع والربط بقيت سليمة 100%.
          </p>
          {executeReport.deleted && executeReport.deleted.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-emerald-200 bg-white">
              <table className="w-full text-start text-[11px]">
                <thead className="bg-emerald-100/70 text-emerald-900 font-bold">
                  <tr>
                    <th className="p-2">المجموعة</th>
                    <th className="p-2">المعرّف</th>
                    <th className="p-2 text-center">المحذوف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {executeReport.deleted.map((row) => (
                    <tr key={row.key}>
                      <td className="p-2 font-bold text-slate-800">{row.labelAr}</td>
                      <td className="p-2 font-mono text-slate-500">{row.key}</td>
                      <td className="p-2 text-center font-black text-emerald-700">{row.deletedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      {isConfirmModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border-2 border-rose-200 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h5 className="font-black text-sm text-slate-900">تأكيد المسح النهائي للبيانات التجريبية</h5>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  سيتم حذف <strong>{selectedDocsTotal}</strong> سجل من <strong>{selectedCollectionKeys.length}</strong> مجموعة على دفعات من السيرفر، وتصفير العدادات والكاش التجريبي. هذا الإجراء لا يمكن التراجع عنه.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                للتأكيد، اكتب كلمة <span className="font-mono text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">RESET</span> في المربع أدناه:
              </label>
              <input
                type="text"
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                placeholder="RESET"
                dir="ltr"
                autoFocus
                className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-200 focus:border-rose-500 focus:outline-none text-sm font-mono font-bold text-center tracking-widest uppercase"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsConfirmModalOpen(false);
                  setConfirmInput('');
                }}
                disabled={isExecuting}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleExecuteReset}
                disabled={confirmInput.trim() !== 'RESET' || isExecuting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer"
              >
                {isExecuting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {isExecuting ? 'جاري المسح على دفعات...' : 'تأكيد المسح النهائي'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
