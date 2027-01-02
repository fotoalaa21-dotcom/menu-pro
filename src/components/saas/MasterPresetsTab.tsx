import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  RotateCcw,
  Eye,
  ChevronDown,
  ChevronUp,
  Monitor,
  Tablet,
  Smartphone,
  X,
  ArrowUpRight,
  Layers,
  Archive,
} from 'lucide-react';
import {
  MASTER_MENU_PRESETS,
  MASTER_PRESET_CATEGORIES,
  type MasterMenuPreset,
  type PresetCategory,
} from '../../data/masterMenuPresets';
import { authorizedFetch } from '../../lib/firebase';

const HIDDEN_STORAGE_KEY = 'menupro_hidden_presets_v1';

export interface MasterPresetsTabProps {
  onUsePresetForRestaurant: (preset: MasterMenuPreset) => void;
  onOpenAiBuilder: () => void;
  onNotify?: (message: string) => void;
}

type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

const PREVIEW_WIDTH: Record<PreviewDevice, string> = {
  desktop: 'w-full',
  tablet: 'w-[768px] max-w-full',
  mobile: 'w-[390px] max-w-full',
};

export const MasterPresetsTab: React.FC<MasterPresetsTabProps> = ({
  onUsePresetForRestaurant,
  onOpenAiBuilder,
  onNotify,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | PresetCategory>('all');
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(HIDDEN_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
      }
    } catch {}
    return [];
  });
  const [expandedDetailsIds, setExpandedDetailsIds] = useState<Record<string, boolean>>({});
  const [showRestoreDrawer, setShowRestoreDrawer] = useState(false);
  const [previewPreset, setPreviewPreset] = useState<MasterMenuPreset | null>(null);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [confirmHidePreset, setConfirmHidePreset] = useState<MasterMenuPreset | null>(null);

  // Sync hidden preset IDs from Firestore via admin endpoint
  useEffect(() => {
    let active = true;
    authorizedFetch('/api/saas/presets/hidden')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success || !Array.isArray(data.hiddenIds)) return;
        setHiddenIds(data.hiddenIds);
        try {
          localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(data.hiddenIds));
        } catch {}
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Body scroll lock & Escape handler for modals/drawer
  useEffect(() => {
    const anyModalOpen = Boolean(previewPreset || confirmHidePreset || showRestoreDrawer);
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmHidePreset) setConfirmHidePreset(null);
        else if (previewPreset) setPreviewPreset(null);
        else if (showRestoreDrawer) setShowRestoreDrawer(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [previewPreset, confirmHidePreset, showRestoreDrawer]);

  const persistHiddenIds = async (nextIds: string[]) => {
    setHiddenIds(nextIds);
    try {
      localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(nextIds));
    } catch {}
    try {
      await authorizedFetch('/api/saas/presets/hidden', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hiddenIds: nextIds }),
      });
    } catch {}
  };

  const hiddenSet = useMemo(() => new Set(hiddenIds), [hiddenIds]);

  const visiblePresets = useMemo(
    () => MASTER_MENU_PRESETS.filter((p) => !hiddenSet.has(p.id)),
    [hiddenSet]
  );

  const hiddenPresets = useMemo(
    () => MASTER_MENU_PRESETS.filter((p) => hiddenSet.has(p.id)),
    [hiddenSet]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: visiblePresets.length };
    for (const cat of MASTER_PRESET_CATEGORIES) {
      counts[cat] = visiblePresets.filter((p) => p.category === cat).length;
    }
    return counts;
  }, [visiblePresets]);

  const filteredPresets = useMemo(() => {
    if (selectedCategory === 'all') return visiblePresets;
    return visiblePresets.filter((p) => p.category === selectedCategory);
  }, [selectedCategory, visiblePresets]);

  const toggleDetails = (id: string) => {
    setExpandedDetailsIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleConfirmHide = async () => {
    if (!confirmHidePreset) return;
    const target = confirmHidePreset;
    setConfirmHidePreset(null);
    const next = Array.from(new Set([...hiddenIds, target.id]));
    await persistHiddenIds(next);
    onNotify?.(`تم إخفاء القالب «${target.name}» ويمكنك استعادته من قائمة المحذوفة.`);
  };

  const handleRestoreOne = async (id: string, name: string) => {
    const next = hiddenIds.filter((item) => item !== id);
    await persistHiddenIds(next);
    onNotify?.(`تمت استعادة القالب «${name}».`);
  };

  const handleRestoreAll = async () => {
    await persistHiddenIds([]);
    setShowRestoreDrawer(false);
    onNotify?.('تمت استعادة جميع القوالب المخفية.');
  };

  return (
    <div className="space-y-6 text-start font-cairo">
      {/* Compact Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-[#5A2D82]" />
              <span>التخصصات والقوالب</span>
            </h2>
            <p className="text-xs text-slate-600">
              قوالب مطاعم وكافيهات جاهزة للمعاينة والتطبيق المباشر{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="font-semibold text-slate-900 tabular-nums">
                {visiblePresets.length} قالب جاهز
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowRestoreDrawer(true)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5A2D82]"
            >
              <Archive className="w-4 h-4 text-slate-600" />
              <span className="tabular-nums">المحذوفة ({hiddenPresets.length})</span>
            </button>

            <button
              type="button"
              onClick={onOpenAiBuilder}
              className="px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-[#F59E0B]"
            >
              <Plus className="w-4 h-4 text-[#F59E0B]" />
              <span>إضافة قالب / مطعم جديد</span>
            </button>
          </div>
        </div>

        {/* Horizontal Category Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#5A2D82] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span className="tabular-nums">الكل ({categoryCounts.all || 0})</span>
          </button>
          {MASTER_PRESET_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#5A2D82] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span className="tabular-nums">
                {cat} ({categoryCounts[cat] || 0})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Templates Grid */}
      {filteredPresets.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm font-bold text-slate-800">
            لا توجد قوالب ظاهرة ضمن هذا التصنيف حالياً.
          </p>
          <p className="text-xs text-slate-500">
            يمكنك استعادة القوالب المخفية أو إنشاء قالب جديد عبر منشئ المواقع والقوائم.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            {hiddenPresets.length > 0 && (
              <button
                type="button"
                onClick={() => setShowRestoreDrawer(true)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
              >
                عرض المحذوفة ({hiddenPresets.length})
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAiBuilder}
              className="px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold cursor-pointer"
            >
              إضافة قالب / مطعم جديد
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPresets.map((preset) => {
            const isExpanded = Boolean(expandedDetailsIds[preset.id]);
            const categoriesCount = preset.sampleCategories.filter((c) => c.id !== 'all').length;
            const itemsCount = preset.sampleItems.length;

            return (
              <article
                key={preset.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-[#5A2D82]/50 transition-colors"
              >
                {/* 16:9 Live Preview Thumbnail with Hover Overlay */}
                <button
                  type="button"
                  onClick={() => {
                    setPreviewDevice('desktop');
                    setPreviewPreset(preset);
                  }}
                  className="group relative aspect-video w-full bg-slate-100 overflow-hidden border-b border-slate-200 text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5A2D82]"
                  aria-label={`معاينة قالب ${preset.name}`}
                >
                  <div className="absolute inset-0 origin-top-left w-[300%] h-[300%] scale-[0.333333] pointer-events-none select-none overflow-hidden">
                    <iframe
                      title={`thumb-${preset.id}`}
                      srcDoc={preset.previewHtml}
                      sandbox=""
                      loading="lazy"
                      className="w-full h-full border-0 bg-white"
                      tabIndex={-1}
                    />
                  </div>
                  <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/50 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity px-4 py-2 rounded-xl bg-white text-slate-900 text-xs font-black shadow-md flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-[#5A2D82]" />
                      <span>معاينة</span>
                    </span>
                  </div>
                </button>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-bold text-[#5A2D82]">{preset.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {preset.runMode === 'html_standalone'
                          ? 'HTML مستقلة'
                          : 'قالب قائمة تفاعلي'}
                      </span>
                    </div>

                    <h3 className="text-base font-black text-slate-900 leading-snug line-clamp-1">
                      {preset.name}
                    </h3>

                    <button
                      type="button"
                      onClick={() => toggleDetails(preset.id)}
                      aria-expanded={isExpanded}
                      className="text-xs font-bold text-slate-600 hover:text-[#5A2D82] flex items-center gap-1 transition cursor-pointer"
                    >
                      <span>التفاصيل</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="pt-2 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                        <p className="leading-relaxed">{preset.summary}</p>
                        <dl className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                          <div>
                            <dt className="text-slate-500">الباقة المقترحة</dt>
                            <dd className="font-bold text-slate-900">{preset.recommendedPlan}</dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">نوع التشغيل</dt>
                            <dd className="font-bold text-slate-900">
                              {preset.runMode === 'html_standalone'
                                ? 'HTML مستقلة'
                                : 'قالب قائمة تفاعلي'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">الأقسام النموذجية</dt>
                            <dd className="font-bold text-slate-900 tabular-nums">
                              {categoriesCount || '—'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">الأصناف النموذجية</dt>
                            <dd className="font-bold text-slate-900 tabular-nums">
                              {itemsCount || '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    )}
                  </div>

                  {/* Card Footer: 3 clean actions */}
                  <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onUsePresetForRestaurant(preset)}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>استخدام لمطعم</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#F59E0B]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPreviewDevice('desktop');
                        setPreviewPreset(preset);
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      aria-label={`معاينة ${preset.name}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmHidePreset(preset)}
                      className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-700 transition cursor-pointer"
                      title="حذف / إخفاء القالب"
                      aria-label={`إخفاء ${preset.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Restore Drawer (role="dialog") */}
      {showRestoreDrawer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex justify-end"
          onClick={() => setShowRestoreDrawer(false)}
          role="dialog"
          aria-modal="true"
          aria-label="القوالب المحذوفة والمخفية"
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-s border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 tabular-nums">
                  القوالب المحذوفة ({hiddenPresets.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  استعد أي قالب فردياً أو استعد الكل دفعة واحدة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRestoreDrawer(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {hiddenPresets.length === 0 ? (
                <div className="text-center py-14 text-xs text-slate-500 font-semibold">
                  لا توجد قوالب مخفية حالياً.
                </div>
              ) : (
                hiddenPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{preset.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {preset.category} ·{' '}
                        {preset.runMode === 'html_standalone' ? 'HTML مستقلة' : 'قالب قائمة تفاعلي'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreOne(preset.id, preset.name)}
                      className="px-3 py-1.5 rounded-lg bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold shrink-0 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة</span>
                    </button>
                  </div>
                ))
              )}
            </div>

            {hiddenPresets.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={handleRestoreAll}
                  className="w-full py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 text-xs font-black transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>استعادة الكل</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Hide / Delete Modal (role="dialog") */}
      {confirmHidePreset && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setConfirmHidePreset(null)}
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد إخفاء القالب"
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-black text-slate-900">تأكيد إخفاء القالب</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              هل تريد إخفاء القالب <strong className="text-slate-900">{confirmHidePreset.name}</strong>{' '}
              من مكتبة التخصصات؟ يمكنك استعادته في أي وقت من قائمة المحذوفة.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmHidePreset(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmHide}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                تأكيد الإخفاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Preview Modal (role="dialog") */}
      {previewPreset && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setPreviewPreset(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة كاملة لقالب ${previewPreset.name}`}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-black text-slate-900 truncate">
                  {previewPreset.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {previewPreset.category} ·{' '}
                  {previewPreset.runMode === 'html_standalone'
                    ? 'HTML مستقلة'
                    : 'قالب قائمة تفاعلي'}
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                    previewDevice === 'desktop'
                      ? 'bg-white text-[#5A2D82] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('tablet')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                    previewDevice === 'tablet'
                      ? 'bg-white text-[#5A2D82] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                  <span>Tablet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                    previewDevice === 'mobile'
                      ? 'bg-white text-[#5A2D82] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = previewPreset;
                    setPreviewPreset(null);
                    onUsePresetForRestaurant(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>استخدام لمطعم</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#F59E0B]" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewPreset(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[#F2F2F7] p-4 flex items-start justify-center overflow-auto">
              <div
                className={`${PREVIEW_WIDTH[previewDevice]} h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition-all duration-200`}
              >
                <iframe
                  title={`preview-${previewPreset.id}`}
                  srcDoc={previewPreset.previewHtml}
                  sandbox="allow-scripts allow-forms"
                  className="w-full h-full border-0 bg-white"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterPresetsTab;
