import React, { useMemo, useState } from 'react';
import { Category, MenuItem, SiteSettings } from '../../types';
import { runMenuReadinessAudit, AuditSeverity } from '../../utils/menuReadinessAudit';
import { ShieldCheck, AlertTriangle, Info, Pencil, CheckCircle2, X } from 'lucide-react';

interface MenuReadinessAuditPanelProps {
  menuItems: MenuItem[];
  categories: Category[];
  siteSettings: SiteSettings;
  onEditItem: (itemId: number) => void;
  onClose: () => void;
}

export const MenuReadinessAuditPanel: React.FC<MenuReadinessAuditPanelProps> = ({
  menuItems,
  categories,
  siteSettings,
  onEditItem,
  onClose,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | AuditSeverity>('all');

  const report = useMemo(
    () => runMenuReadinessAudit(menuItems, categories, siteSettings),
    [menuItems, categories, siteSettings]
  );

  const visibleIssues = useMemo(() => {
    if (severityFilter === 'all') return report.issues;
    return report.issues.filter((i) => i.severity === severityFilter);
  }, [report.issues, severityFilter]);

  return (
    <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 space-y-5 animate-fadeIn font-cairo" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">
              مدقق جاهزية المنيو وتباين الألوان
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              فحص فوري لقابلية القراءة، اكتمال الصور والأسعار، وترجمات الأصناف بدون استهلاك أي حصة ذكاء اصطناعي
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer self-start sm:self-auto"
        >
          <X className="w-3.5 h-3.5" />
          <span>إغلاق</span>
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">تغطية الصور</span>
          <span className="text-lg font-black tabular-nums text-slate-900 mt-1 block">
            {report.imageCoveragePct}%
          </span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">اكتمال الوصف</span>
          <span className="text-lg font-black tabular-nums text-slate-900 mt-1 block">
            {report.descriptionCoveragePct}%
          </span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">تباين الألوان</span>
          <span className="text-lg font-black tabular-nums text-slate-900 mt-1 block">
            {report.contrastRatio !== null ? `${report.contrastRatio}:1` : 'افتراضي'}
          </span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">ملاحظات تحتاج مراجعة</span>
          <span className={`text-lg font-black tabular-nums mt-1 block ${report.criticalCount > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
            {report.issues.length}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSeverityFilter('all')}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
            severityFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          الكل ({report.issues.length})
        </button>
        <button
          type="button"
          onClick={() => setSeverityFilter('critical')}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
            severityFilter === 'critical' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          مهم ({report.criticalCount})
        </button>
        <button
          type="button"
          onClick={() => setSeverityFilter('warning')}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
            severityFilter === 'warning' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          تنبيهات ({report.warningCount})
        </button>
      </div>

      {/* Issue List */}
      {visibleIssues.length === 0 ? (
        <div className="p-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 text-center space-y-1.5">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
          <div className="text-sm font-black text-emerald-900">المنيو جاهز للنشر بجودة ممتازة</div>
          <p className="text-xs text-emerald-700">لا توجد ملاحظات ضمن الفلتر المحدد.</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl max-h-80 overflow-y-auto">
          {visibleIssues.slice(0, 30).map((issue) => (
            <div key={issue.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition">
              <div className="flex items-start gap-2.5 min-w-0">
                {issue.severity === 'critical' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                ) : issue.severity === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 truncate">{issue.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{issue.detail}</div>
                </div>
              </div>

              {typeof issue.itemId === 'number' && (
                <button
                  type="button"
                  onClick={() => onEditItem(issue.itemId!)}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>تعديل</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
