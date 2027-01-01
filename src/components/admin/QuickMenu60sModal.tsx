import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Camera,
  FileText,
  X,
  Upload,
  Loader2,
  CheckCircle2,
  CheckSquare,
  Square,
  Palette,
  Utensils,
  Zap,
  RotateCcw,
} from 'lucide-react';
import { Category, MenuItem, SiteSettings } from '../../types';
import { compressImageFileInBrowser } from '../../utils/visualEditorEngine';
import { authorizedFetch } from '../../lib/firebase';
import { showAppToast } from '../../utils/uiFeedback';

interface GeneratedCategory {
  id: string;
  name: string;
  icon: string;
}

interface GeneratedItem {
  name: string;
  description: string;
  price: number;
  categoryId: string;
  popular: boolean;
  selected: boolean;
}

export interface QuickMenu60sModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  existingCategories: Category[];
  onApplyGeneratedMenu: (payload: {
    categories: Category[];
    items: Omit<MenuItem, 'id'>[];
    brandSubtitle?: string;
    recommendedThemeColor?: string;
    applyTheme?: boolean;
  }) => void;
}

const CUISINE_PRESETS = [
  'مشويات وكباب شرقي',
  'شاورما ودونر تركي',
  'برجر ووجبات سريعة',
  'بيتزا ومعجنات',
  'كافيه ومشروبات وحلويات',
  'مأكولات بحرية',
  'فطور ومناقيش',
  'مطبخ شامي / عربي',
];

export const QuickMenu60sModal: React.FC<QuickMenu60sModalProps> = ({
  isOpen,
  onClose,
  siteSettings,
  existingCategories,
  onApplyGeneratedMenu,
}) => {
  const [mode, setMode] = useState<'photo' | 'text'>('photo');
  const [restaurantName, setRestaurantName] = useState<string>(siteSettings.brandName || '');
  const [cuisineType, setCuisineType] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoMimeType, setPhotoMimeType] = useState<string>('image/webp');
  const [photoSizeKb, setPhotoSizeKb] = useState<number>(0);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [progressStage, setProgressStage] = useState<string>('');

  const [generatedCategories, setGeneratedCategories] = useState<GeneratedCategory[]>([]);
  const [generatedItems, setGeneratedItems] = useState<GeneratedItem[]>([]);
  const [brandSubtitle, setBrandSubtitle] = useState<string>('');
  const [recommendedThemeColor, setRecommendedThemeColor] = useState<string>('#f59e0b');
  const [applyThemeColor, setApplyThemeColor] = useState<boolean>(true);
  const [step, setStep] = useState<'input' | 'review'>('input');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRestaurantName(siteSettings.brandName || '');
  }, [isOpen, siteSettings.brandName]);

  // Allow Ctrl+V screenshot paste when in photo mode
  useEffect(() => {
    if (!isOpen || step !== 'input' || mode !== 'photo') return;
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            await handleFileSelected(blob);
          }
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isOpen, step, mode]);

  const handleFileSelected = async (file: File | Blob) => {
    try {
      const compressed = await compressImageFileInBrowser(file, 1400, 0.84);
      setPhotoPreview(compressed.dataUrl);
      setPhotoMimeType(compressed.mimeType);
      setPhotoSizeKb(compressed.sizeKb);
      showAppToast(`تم تجهيز صورة المنيو (${compressed.sizeKb} KB)`, 'success');
    } catch (err: any) {
      showAppToast(err?.message || 'تعذر قراءة الصورة المختارة', 'error');
    }
  };

  const handleGenerate = async () => {
    if (mode === 'photo' && !photoPreview) {
      showAppToast('يرجى رفع صورة المنيو الورقي أو لصقها بـ Ctrl+V أولاً.', 'info');
      return;
    }
    if (mode === 'text' && !restaurantName.trim() && !cuisineType.trim()) {
      showAppToast('يرجى كتابة اسم المطعم أو اختيار نوع المطبخ أولاً.', 'info');
      return;
    }

    setIsGenerating(true);
    setProgress(15);
    setProgressStage(
      mode === 'photo'
        ? 'جاري فحص صورة المنيو الورقي واستخراج الأصناف...'
        : 'جاري تصميم هيكل الأقسام والأطباق المناسبة لمطعمك...'
    );

    const timer1 = setTimeout(() => {
      setProgress(48);
      setProgressStage('تنظيم الفئات والأوصاف التسويقية والأسعار...');
    }, 1100);
    const timer2 = setTimeout(() => {
      setProgress(78);
      setProgressStage('اختيار ألوان الهوية البصرية وتدقيق المنيو النهائي...');
    }, 2600);

    try {
      const currency = siteSettings.currency || 'USD';
      const response = await authorizedFetch('/api/ai/quick-menu-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(siteSettings.slug ? { tenantSlug: siteSettings.slug } : {}),
          restaurantName: restaurantName.trim(),
          cuisineType: cuisineType.trim(),
          description: description.trim(),
          imageBase64: mode === 'photo' ? photoPreview : undefined,
          imageMimeType: mode === 'photo' ? photoMimeType : undefined,
          currency,
        }),
      });

      clearTimeout(timer1);
      clearTimeout(timer2);

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || 'تعذر توليد المنيو حالياً. حاول مجدداً.');
      }

      setProgress(100);
      setProgressStage('تم تجهيز منيوك بالكامل!');

      setGeneratedCategories(Array.isArray(data.categories) ? data.categories : []);
      setGeneratedItems(
        Array.isArray(data.items)
          ? data.items.map((it: any) => ({
              name: String(it.name || ''),
              description: String(it.description || ''),
              price: Number(it.price) || 0,
              categoryId: String(it.categoryId || data.categories?.[0]?.id || 'general'),
              popular: Boolean(it.popular),
              selected: true,
            }))
          : []
      );
      setBrandSubtitle(String(data.brandSubtitle || ''));
      setRecommendedThemeColor(String(data.recommendedThemeColor || '#f59e0b'));
      setStep('review');
    } catch (err: any) {
      clearTimeout(timer1);
      clearTimeout(timer2);
      showAppToast(err?.message || 'حدث خطأ أثناء تجهيز المنيو.', 'error');
    } finally {
      setTimeout(() => {
        setIsGenerating(false);
        setProgress(0);
        setProgressStage('');
      }, 350);
    }
  };

  const selectedItemsCount = generatedItems.filter((i) => i.selected).length;

  const handleConfirmApply = () => {
    const chosenItems = generatedItems.filter((i) => i.selected && i.name.trim());
    if (chosenItems.length === 0) {
      showAppToast('اختر صنفاً واحداً على الأقل لإضافته إلى المنيو.', 'info');
      return;
    }

    const usedCatIds = new Set(chosenItems.map((i) => i.categoryId));
    const existingIds = new Set((existingCategories || []).map((c) => c.id));

    const newCategories: Category[] = generatedCategories
      .filter((c) => usedCatIds.has(c.id) && !existingIds.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        icon: c.icon || '🍽️',
        isActive: true,
      }));

    const catIconMap = new Map(generatedCategories.map((c) => [c.id, c.icon || '🍽️']));

    const itemsPayload: Omit<MenuItem, 'id'>[] = chosenItems.map((it) => ({
      name: it.name.trim(),
      desc: it.description.trim(),
      description: it.description.trim(),
      price: Number(it.price) || 0,
      category: it.categoryId,
      icon: catIconMap.get(it.categoryId) || '🍽️',
      status: 'available',
      image: '',
      popular: it.popular,
      isAvailable: true,
    }));

    onApplyGeneratedMenu({
      categories: newCategories,
      items: itemsPayload,
      brandSubtitle: brandSubtitle.trim() || undefined,
      recommendedThemeColor,
      applyTheme: applyThemeColor,
    });

    showAppToast(
      `تمت إضافة ${itemsPayload.length} صنف و${newCategories.length} قسم جديد إلى منيوك بنجاح!`,
      'success'
    );
    setStep('input');
    setPhotoPreview('');
    onClose();
  };

  if (!isOpen) return null;

  const currency = siteSettings.currency || 'USD';

  return (
    <div
      className="fixed inset-0 z-[9400] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 font-cairo"
      role="dialog"
      aria-modal="true"
      aria-label="جهّز منيوك خلال 60 ثانية"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleFileSelected(f);
        }}
      />

      <div className="bg-white text-slate-900 w-full max-w-3xl max-h-[92vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-start">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-md shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black leading-tight">
                جهّز منيوك خلال <bdi dir="ltr">60</bdi> ثانية بالذكاء الاصطناعي
              </h2>
              <p className="text-[11px] text-slate-300 mt-0.5">
                ارفع صورة منيو ورقي أو اكتب نوع مطعمك ليتم إنشاء الأقسام والوجبات والأسعار تلقائياً
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-600 text-white cursor-pointer transition"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {step === 'input' ? (
            <>
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-2.5 bg-slate-100 p-1.5 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setMode('photo')}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition ${
                    mode === 'photo'
                      ? 'bg-white text-slate-950 shadow-sm border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Camera className="w-4 h-4 text-amber-500" />
                  <span>رفع صورة منيو ورقي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition ${
                    mode === 'text'
                      ? 'bg-white text-slate-950 shadow-sm border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>توليد من اسم ونوع المطعم</span>
                </button>
              </div>

              {mode === 'photo' ? (
                <div className="space-y-3">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-indigo-300 hover:border-amber-500 bg-indigo-50/40 hover:bg-amber-50/40 rounded-3xl p-6 text-center cursor-pointer transition space-y-3"
                  >
                    {photoPreview ? (
                      <div className="space-y-3">
                        <img
                          src={photoPreview}
                          alt="معاينة المنيو الورقي"
                          className="max-h-56 mx-auto rounded-2xl border border-slate-200 shadow-sm object-contain"
                        />
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            الصورة جاهزة للقراءة (<bdi dir="ltr">{photoSizeKb} KB</bdi>) — انقر لتغييرها
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                          <Upload className="w-7 h-7" />
                        </div>
                        <div>
                          <div className="text-sm font-black text-slate-900">
                            اضغط لاختيار صورة المنيو الورقي أو ألصقها بـ <bdi dir="ltr">Ctrl+V</bdi>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            سيقرأ الذكاء الاصطناعي كل الوجبات والأسعار ويحولها إلى منيو رقمي مرتب فوراً
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      ملاحظات اختيارية (مثل: تعديل العملة أو استثناء قسم معين)
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="مثال: استخرج كل الأصناف باللغة العربية مع أسعارها بعملة USD"
                      className="w-full rounded-xl border border-slate-300 focus:border-indigo-500 px-3.5 py-2.5 text-xs outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">اسم المطعم أو الكافيه</label>
                      <input
                        type="text"
                        value={restaurantName}
                        onChange={(e) => setRestaurantName(e.target.value)}
                        placeholder="مثال: مطعم السلطان للمشويات"
                        className="w-full rounded-xl border border-slate-300 focus:border-indigo-500 px-3.5 py-2.5 text-sm outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">نوع المطبخ / التخصص</label>
                      <input
                        type="text"
                        value={cuisineType}
                        onChange={(e) => setCuisineType(e.target.value)}
                        placeholder="مثال: مشويات، شاورما، برجر، كافيه..."
                        className="w-full rounded-xl border border-slate-300 focus:border-indigo-500 px-3.5 py-2.5 text-sm outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-500 block">اختيارات سريعة لنوع النشاط:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {CUISINE_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCuisineType(preset)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                            cuisineType === preset
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      أصناف مميزة أو مستوى الأسعار (اختياري)
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="مثال: ركّز على وجبات العائلة والكباب الحلبي والمشروبات الطازجة بأسعار متوسطة..."
                      className="w-full rounded-xl border border-slate-300 focus:border-indigo-500 p-3 text-xs outline-none resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Live Progress Indicator */}
              {isGenerating && (
                <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-black text-indigo-900">
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>{progressStage || 'جاري تجهيز المنيو...'}</span>
                    </span>
                    <span className="font-mono text-indigo-700">
                      <bdi dir="ltr">{progress}%</bdi>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-indigo-200 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 to-amber-500 transition-all duration-500"
                      style={{ width: `${Math.max(8, progress)}%` }}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            /* STEP 2: REVIEW GENERATED MENU */
            <div className="space-y-4">
              {/* Theme & Subtitle Suggestion Banner */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl border border-slate-300 shadow-xs shrink-0 flex items-center justify-center text-white"
                    style={{ backgroundColor: recommendedThemeColor }}
                  >
                    <Palette className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-slate-900">
                      الشعار المقترح: <span className="text-indigo-700">{brandSubtitle}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {generatedCategories.length} أقسام • {selectedItemsCount} صنف محدد للإضافة • اللون المقترح{' '}
                      <bdi dir="ltr" className="font-mono font-bold text-slate-700">
                        {recommendedThemeColor}
                      </bdi>
                    </div>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={applyThemeColor}
                    onChange={(e) => setApplyThemeColor(e.target.checked)}
                    className="rounded accent-indigo-600 w-4 h-4"
                  />
                  <span>تطبيق اللون والشعار المقترح</span>
                </label>
              </div>

              {/* Categories & Editable Items List */}
              <div className="space-y-3">
                {generatedCategories.map((cat) => {
                  const catItems = generatedItems
                    .map((it, idx) => ({ ...it, originalIndex: idx }))
                    .filter((it) => it.categoryId === cat.id);
                  if (catItems.length === 0) return null;

                  return (
                    <div key={cat.id} className="rounded-2xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between">
                        <span className="text-xs font-black text-slate-900 flex items-center gap-2">
                          <span>{cat.icon}</span>
                          <span>{cat.name}</span>
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                          <bdi dir="ltr">{catItems.length}</bdi> أصناف
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {catItems.map((item) => (
                          <div
                            key={item.originalIndex}
                            className={`px-4 py-2.5 flex items-center justify-between gap-3 transition ${
                              item.selected ? 'bg-white' : 'bg-slate-50 opacity-55'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setGeneratedItems((prev) =>
                                  prev.map((p, idx) =>
                                    idx === item.originalIndex ? { ...p, selected: !p.selected } : p
                                  )
                                )
                              }
                              className="flex items-start gap-2.5 text-start flex-1 min-w-0 cursor-pointer"
                            >
                              {item.selected ? (
                                <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                                  <span>{item.name}</span>
                                  {item.popular && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                      الأكثر طلباً
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11px] text-slate-500 truncate">{item.description}</p>
                                )}
                              </div>
                            </button>

                            {/* Inline Price Edit (English 0-9 numerals) */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                min={0}
                                step="0.5"
                                dir="ltr"
                                value={item.price}
                                onChange={(e) => {
                                  const nextPrice = Number(e.target.value);
                                  setGeneratedItems((prev) =>
                                    prev.map((p, idx) =>
                                      idx === item.originalIndex
                                        ? { ...p, price: Number.isFinite(nextPrice) ? nextPrice : 0 }
                                        : p
                                    )
                                  );
                                }}
                                className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono font-black text-slate-900 text-center outline-none focus:border-indigo-500"
                              />
                              <span className="text-[11px] font-bold text-slate-500">{currency}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          {step === 'input' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={isGenerating}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-amber-500 hover:from-indigo-500 hover:to-amber-400 disabled:opacity-60 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-md cursor-pointer transition active:scale-95"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>ابدأ تجهيز المنيو الآن</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('input')}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تعديل المدخلات</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmApply}
                disabled={selectedItemsCount === 0}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-md cursor-pointer transition active:scale-95"
              >
                <Utensils className="w-4 h-4" />
                <span>
                  اعتماد وإضافة (<bdi dir="ltr">{selectedItemsCount}</bdi> صنف) للمنيو فوراً
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
