import React, { useState } from 'react';
import { Download, Loader2, Database, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import { auth, authorizedFetch, getFirebaseIdToken, isVerifiedSuperAdminUser } from '../../lib/firebase';
import { showAppToast } from '../../utils/uiFeedback';

export const FirestoreBackupCard: React.FC = () => {
  const isStrictMaster = isVerifiedSuperAdminUser(auth?.currentUser);
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ totalDocs: number; filename: string } | null>(null);

  if (!isStrictMaster) {
    return null;
  }

  const handleDownloadBackup = async () => {
    setIsDownloading(true);
    setErrorMsg(null);
    setSuccessInfo(null);

    try {
      const token = await getFirebaseIdToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/admin/firestore-backup', {
        method: 'GET',
        headers,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `فشل تصدير النسخة الاحتياطية (HTTP ${res.status}).`);
      }

      const blob = await res.blob();
      const contentDisposition = res.headers.get('content-disposition');
      let filename = `menu-pro-firestore-backup-${new Date().toISOString().slice(0, 10)}.json`;
      if (contentDisposition && contentDisposition.includes('filename=')) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      // Estimate total docs from blob size or let user know
      setSuccessInfo({ totalDocs: 0, filename });
      showAppToast('تم تنزيل النسخة الاحتياطية بصيغة JSON بنجاح!', 'success');
    } catch (err: any) {
      const msg = err?.message || 'حدث خطأ أثناء تنزيل النسخة الاحتياطية من السيرفر.';
      setErrorMsg(msg);
      showAppToast(msg, 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      id="saas-firestore-backup-card"
      className="p-5 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/50 rounded-2xl border-2 border-indigo-200 shadow-xs space-y-4 col-span-1 md:col-span-2"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-100 pb-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-black text-sm text-slate-900 flex flex-wrap items-center gap-2">
              تنزيل نسخة احتياطية لقاعدة البيانات (Firestore Export)
              <span className="text-[10px] bg-indigo-100 text-indigo-800 border border-indigo-300 px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                للقراءة فقط (آمن)
              </span>
            </h4>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
              تصدير كافة مجموعات Firestore والمجموعات الفرعية (المطاعم، المنيو، الطلبات، السجلات) إلى ملف <span className="font-mono text-indigo-700 font-bold">JSON</span> عبر السيرفر بأمان تام. لا يتم إجراء أي تعديل أو حذف.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadBackup}
          disabled={isDownloading}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0"
        >
          {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {isDownloading ? 'جاري التصدير...' : 'تنزيل نسخة احتياطية'}
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-white border border-indigo-100 space-y-2 text-xs text-slate-700">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <span>ℹ️ معلومات الحصة واستهلاك القراءات:</span>
        </div>
        <p className="leading-relaxed text-[11px] text-slate-600">
          كل عملية تصدير تقرأ المستندات الموجودة حالياً في المجموعات الرئيسية والفرعية بالسيرفر. يستهلك كل مستند مقروء <strong>عملية قراءة واحدة (Read Operation)</strong> من الحصة المجانية (تستهلك النسخة بالكامل حوالي <strong>100 إلى 500 قراءة</strong> حسب حجم قاعدة البيانات الحالي، وهو ما يعادل نسبة ضئيلة جداً من الحصة اليومية البالغة 50,000 قراءة).
        </p>
        <p className="leading-relaxed text-[11px] text-emerald-800 bg-emerald-50/80 p-2 rounded-lg border border-emerald-200">
          🔒 <strong>أمان تام:</strong> يتم تنقية الملف الصادر تلقائياً واستبعاد جميع كلمات المرور، رموز PIN، ومفاتيح API السرية لضمان الخصوصية القصي.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-center gap-2">
          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successInfo && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>تم تنزيل الملف بنجاح باسم: <strong className="font-mono">{successInfo.filename}</strong></span>
        </div>
      )}
    </div>
  );
};
