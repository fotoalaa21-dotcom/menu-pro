import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileCode,
  Globe,
  Sparkles,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Monitor,
  Tablet,
  Smartphone,
  Search,
  Save,
  ChevronDown,
  ChevronUp,
  Loader2,
  Eye,
  Type,
  RefreshCw,
} from 'lucide-react';
import type { SaaSTenant, Category, MenuItem } from '../../types';
import type { MasterMenuPreset } from '../../data/masterMenuPresets';
import { authorizedFetch } from '../../lib/firebase';

export type BuilderMode = 'html_import' | 'url_clone' | 'ai_auto';
type PreviewTab = 'live' | 'texts';
type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

export interface StudioLaunchPayload {
  tenantId: string;
  name: string;
  subtitle: string;
  slug: string;
  phone: string;
  email: string;
  plan: string;
  category: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  customHtmlEnabled: boolean;
  customHtmlTemplate: string;
  categories: Category[];
  menuItems: MenuItem[];
  liveUrl: string;
}

export interface MasterAiSiteBuilderProps {
  tenants: SaaSTenant[];
  initialPreset?: MasterMenuPreset | null;
  onConsumePreset?: () => void;
  onSavedAndOpenStudio: (payload: StudioLaunchPayload) => void;
  onNotify?: (message: string) => void;
}

interface ExtractedTextRow {
  id: string;
  tag: string;
  original: string;
  current: string;
}

interface HtmlReport {
  cssCount: number;
  imageCount: number;
  warnings: string[];
  finalUrl?: string;
  rtlFixed?: boolean;
  strippedScripts?: number;
  strippedHandlers?: number;
}

function extractLocalTexts(html: string): ExtractedTextRow[] {
  if (!html.trim()) return [];
  const rows: ExtractedTextRow[] = [];
  const seen = new Set<string>();
  const bodyMatch = html.match(/<body[\s\S]*?>([\s\S]*?)<\/body>/i);
  const scope = (bodyMatch ? bodyMatch[1] : html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '');
  const re = /<(h1|h2|h3|h4|p|a|button|span|li)\b[^>]*>([^<]{2,180})<\/\1>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = re.exec(scope)) !== null && rows.length < 120) {
    const tag = match[1].toLowerCase();
    const text = match[2].replace(/\s+/g, ' ').trim();
    if (!text || text.length < 2 || seen.has(text)) continue;
    if (/^[\d\s.,₺$€:%+\-×✓•/()]+$/.test(text)) continue;
    seen.add(text);
    rows.push({ id: `t-${idx++}`, tag, original: text, current: text });
  }
  return rows;
}

const PREVIEW_WIDTH: Record<PreviewDevice, string> = {
  desktop: 'w-full',
  tablet: 'w-[768px] max-w-full',
  mobile: 'w-[390px] max-w-full',
};

export const MasterAiSiteBuilder: React.FC<MasterAiSiteBuilderProps> = ({
  tenants,
  initialPreset,
  onConsumePreset,
  onSavedAndOpenStudio,
  onNotify,
}) => {
  const [mode, setMode] = useState<BuilderMode>('html_import');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('live');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');

  // Shared draft state
  const [workingHtml, setWorkingHtml] = useState('');
  const [rawHtmlInput, setRawHtmlInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [htmlOutputMode, setHtmlOutputMode] = useState<'keep_html' | 'convert_menu'>('keep_html');
  const [report, setReport] = useState<HtmlReport | null>(null);
  const [extractedBrand, setExtractedBrand] = useState('');
  const [extractedCategory, setExtractedCategory] = useState('مطاعم');
  const [extractedPhone, setExtractedPhone] = useState('');
  const [extractedTexts, setExtractedTexts] = useState<ExtractedTextRow[]>([]);
  const [textSearch, setTextSearch] = useState('');

  // Structured Menu Pro state
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [primaryColor, setPrimaryColor] = useState('#5A2D82');
  const [secondaryColor, setSecondaryColor] = useState('#F59E0B');
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const [textColor, setTextColor] = useState('#0F172A');

  // URL clone state
  const [cloneUrl, setCloneUrl] = useState('');
  const [cloneMode, setCloneMode] = useState<'exact' | 'ai_rebuild'>('exact');
  const [cloneOverrideName, setCloneOverrideName] = useState('');
  const [cloneOverrideWhatsapp, setCloneOverrideWhatsapp] = useState('');

  // AI auto build state
  const [aiDescription, setAiDescription] = useState('');
  const [aiBrandName, setAiBrandName] = useState('');
  const [aiCategory, setAiCategory] = useState('مطاعم');
  const [aiPhone, setAiPhone] = useState('');
  const [aiImageUrlsText, setAiImageUrlsText] = useState('');

  // Target restaurant & collapsible owner account section
  const [targetMode, setTargetMode] = useState<'new' | 'existing'>('new');
  const [selectedTenantId, setSelectedTenantId] = useState<string>(
    tenants[0]?.id !== undefined ? String(tenants[0].id) : ''
  );
  const [restaurantName, setRestaurantName] = useState('');
  const [restaurantSubtitle, setRestaurantSubtitle] = useState('');
  const [restaurantSlug, setRestaurantSlug] = useState('');
  const [restaurantPhone, setRestaurantPhone] = useState('');
  const [showOwnerSection, setShowOwnerSection] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPlan, setOwnerPlan] = useState('Pro');

  // Loading states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate when launched from MasterPresetsTab
  useEffect(() => {
    if (!initialPreset) return;
    setMode('html_import');
    setWorkingHtml(initialPreset.previewHtml);
    setRawHtmlInput(initialPreset.previewHtml);
    setRestaurantName(initialPreset.name);
    setRestaurantSubtitle(initialPreset.summary);
    setExtractedBrand(initialPreset.name);
    setExtractedCategory(initialPreset.category);
    setPrimaryColor(initialPreset.primaryColor || '#5A2D82');
    setSecondaryColor(initialPreset.secondaryColor || '#F59E0B');
    setBackgroundColor(initialPreset.backgroundColor || '#FFFFFF');
    setTextColor(initialPreset.textColor || '#0F172A');
    setCategories(initialPreset.sampleCategories || []);
    setMenuItems(initialPreset.sampleItems || []);
    setHtmlOutputMode(initialPreset.runMode === 'html_standalone' ? 'keep_html' : 'convert_menu');
    setExtractedTexts(extractLocalTexts(initialPreset.previewHtml));
    setReport({
      cssCount: (initialPreset.previewHtml.match(/<style\b/gi) || []).length,
      imageCount: (initialPreset.previewHtml.match(/<img\b/gi) || []).length,
      warnings: [],
    });
    setPreviewTab('live');
    onConsumePreset?.();
  }, [initialPreset, onConsumePreset]);

  const applySanitizedResult = (data: any) => {
    const cleanHtml = String(data.html || '');
    setWorkingHtml(cleanHtml);
    setRawHtmlInput(cleanHtml);
    setReport({
      cssCount: data.stats?.cssCount ?? data.report?.cssCount ?? 0,
      imageCount: data.stats?.imageCount ?? data.report?.imageCount ?? 0,
      warnings: Array.isArray(data.warnings)
        ? data.warnings
        : Array.isArray(data.report?.warnings)
        ? data.report.warnings
        : [],
      finalUrl: data.report?.finalUrl || data.finalUrl,
      rtlFixed: Boolean(data.stats?.rtlFixed ?? data.report?.stats?.rtlFixed),
      strippedScripts: data.stats?.strippedScripts ?? data.report?.stats?.strippedScripts ?? 0,
      strippedHandlers: data.stats?.strippedHandlers ?? data.report?.stats?.strippedHandlers ?? 0,
    });
    if (data.extracted) {
      if (data.extracted.brandName) {
        setExtractedBrand(data.extracted.brandName);
        if (!restaurantName) setRestaurantName(data.extracted.brandName);
      }
      if (data.extracted.phone) {
        setExtractedPhone(data.extracted.phone);
        if (!restaurantPhone) setRestaurantPhone(data.extracted.phone);
      }
      if (data.extracted.categoryGuess) {
        setExtractedCategory(data.extracted.categoryGuess);
      }
      if (Array.isArray(data.extracted.editableTexts) && data.extracted.editableTexts.length > 0) {
        setExtractedTexts(
          data.extracted.editableTexts.map((t: any) => ({
            id: String(t.id),
            tag: String(t.tag || 'p'),
            original: String(t.text || ''),
            current: String(t.text || ''),
          }))
        );
      } else {
        setExtractedTexts(extractLocalTexts(cleanHtml));
      }
    } else {
      setExtractedTexts(extractLocalTexts(cleanHtml));
    }
  };

  // Mode 1: Sanitize & inspect pasted/uploaded HTML immediately (no name/email required first)
  const analyzeHtmlOnServer = async (htmlText: string) => {
    if (!htmlText.trim()) {
      setWorkingHtml('');
      setReport(null);
      setExtractedTexts([]);
      return;
    }
    setErrorMsg('');
    setIsAnalyzing(true);
    // Instant local preview while server sanitizes
    setWorkingHtml(htmlText);
    setExtractedTexts(extractLocalTexts(htmlText));
    try {
      const res = await authorizedFetch('/api/saas/site-builder/sanitize-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: htmlText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'تعذر فحص وتنظيف كود HTML على الخادم.');
        return;
      }
      applySanitizedResult(data);
      onNotify?.('تم فحص وتنظيف الكود وتحديث المعاينة الحية.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر الاتصال بالخادم لفحص الكود.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = (file: File) => {
    if (!file) return;
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.html') && !ext.endsWith('.htm')) {
      setErrorMsg('يرجى رفع ملف بصيغة .html أو .htm فقط.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawHtmlInput(text);
      void analyzeHtmlOnServer(text);
    };
    reader.readAsText(file, 'utf-8');
  };

  // Mode 2: Clone external HTTPS URL
  const handleCloneUrl = async () => {
    if (!cloneUrl.trim()) {
      setErrorMsg('يرجى إدخال رابط HTTPS خارجي.');
      return;
    }
    setErrorMsg('');
    setIsCloning(true);
    try {
      const res = await authorizedFetch('/api/saas/site-builder/clone-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: cloneUrl.trim(),
          mode: cloneMode,
          overrideName: cloneOverrideName.trim() || undefined,
          overrideWhatsapp: cloneOverrideWhatsapp.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'تعذر جلب أو نسخ الصفحة من الرابط.');
        return;
      }
      applySanitizedResult(data);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.menuItems)) setMenuItems(data.menuItems);
      setPreviewTab('live');
      onNotify?.(
        cloneMode === 'ai_rebuild'
          ? 'تمت إعادة بناء القائمة والموقع بالذكاء الاصطناعي بنجاح.'
          : 'تم نسخ الصفحة وتنظيفها بنجاح.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء نسخ الرابط.');
    } finally {
      setIsCloning(false);
    }
  };

  // Mode 3: AI Auto Generate trilingual menu & HTML
  const handleGenerateAi = async () => {
    if (!aiDescription.trim()) {
      setErrorMsg('يرجى كتابة وصف المطعم وأقسامه وأصنافه أولاً.');
      return;
    }
    setErrorMsg('');
    setIsGenerating(true);
    try {
      const images = aiImageUrlsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter((s) => s.startsWith('https://'));

      const res = await authorizedFetch('/api/saas/site-builder/generate-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: aiDescription.trim(),
          brandName: aiBrandName.trim(),
          category: aiCategory,
          phone: aiPhone.trim(),
          primaryColor,
          secondaryColor,
          images,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'تعذر توليد الموقع والقائمة بالذكاء الاصطناعي.');
        return;
      }
      if (data.brandName) setRestaurantName(data.brandName);
      if (data.subtitle) setRestaurantSubtitle(data.subtitle);
      if (data.businessCategory) setExtractedCategory(data.businessCategory);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.menuItems)) setMenuItems(data.menuItems);
      applySanitizedResult({
        html: data.html,
        extracted: data.extracted,
        warnings: data.warnings || [],
      });
      setPreviewTab('live');
      onNotify?.('تم توليد الموقع والقائمة بـ 3 لغات (ar/tr/en) بنجاح.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر الاتصال بخدمة الذكاء الاصطناعي.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Live inline text replacement inside HTML
  const handleTextReplace = (id: string, nextValue: string) => {
    setExtractedTexts((prev) => {
      const target = prev.find((r) => r.id === id);
      if (target && target.current !== nextValue && target.current.trim().length >= 2) {
        setWorkingHtml((html) => html.split(target.current).join(nextValue));
      }
      return prev.map((r) => (r.id === id ? { ...r, current: nextValue } : r));
    });
  };

  const filteredTexts = useMemo(() => {
    const q = textSearch.trim().toLowerCase();
    if (!q) return extractedTexts;
    return extractedTexts.filter(
      (r) =>
        r.current.toLowerCase().includes(q) ||
        r.original.toLowerCase().includes(q) ||
        r.tag.toLowerCase().includes(q)
    );
  }, [extractedTexts, textSearch]);

  // Save & open unified Live Studio Editor
  const handleSaveAndOpenStudio = async () => {
    const existingTenant =
      targetMode === 'existing'
        ? tenants.find((t) => String(t.id) === selectedTenantId)
        : undefined;
    const finalName = (
      restaurantName.trim() ||
      extractedBrand.trim() ||
      existingTenant?.name ||
      ''
    ).trim();

    if (!finalName) {
      setErrorMsg('يرجى إدخال اسم المطعم قبل الحفظ وفتح المحرر الحي.');
      return;
    }

    setErrorMsg('');
    setIsSaving(true);
    try {
      const res = await authorizedFetch('/api/saas/site-builder/save-and-publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetMode,
          tenantId: targetMode === 'existing' ? selectedTenantId : undefined,
          name: finalName,
          subtitle: restaurantSubtitle.trim(),
          slug: restaurantSlug.trim() || existingTenant?.slug || finalName,
          phone: restaurantPhone.trim() || extractedPhone.trim() || existingTenant?.phone || '',
          email: ownerEmail.trim() || existingTenant?.email || '',
          plan: ownerPlan,
          primaryColor,
          secondaryColor,
          backgroundColor,
          textColor,
          customHtmlEnabled:
            mode === 'html_import'
              ? htmlOutputMode === 'keep_html' && Boolean(workingHtml.trim())
              : Boolean(workingHtml.trim()),
          customHtmlTemplate: workingHtml,
          categories,
          menuItems,
          snapshotLabel:
            mode === 'html_import'
              ? 'استيراد HTML'
              : mode === 'url_clone'
              ? 'نسخ رابط'
              : 'إنشاء AI تلقائي',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'تعذر حفظ التصميم في قاعدة البيانات.');
        return;
      }

      onNotify?.('تم الحفظ في السحابة بنجاح وفتح المحرر الحي.');
      onSavedAndOpenStudio({
        tenantId: String(data.tenantId),
        name: finalName,
        subtitle: restaurantSubtitle.trim(),
        slug: String(data.slug || ''),
        phone: restaurantPhone.trim() || extractedPhone.trim() || '',
        email: ownerEmail.trim(),
        plan: ownerPlan,
        category: extractedCategory,
        primaryColor,
        secondaryColor,
        backgroundColor,
        textColor,
        customHtmlEnabled:
          mode === 'html_import'
            ? htmlOutputMode === 'keep_html' && Boolean(workingHtml.trim())
            : Boolean(workingHtml.trim()),
        customHtmlTemplate: data.tenant?.customHtmlTemplate || workingHtml,
        categories,
        menuItems,
        liveUrl: data.liveUrl || `/m/${data.slug}`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ غير متوقع أثناء الحفظ.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-start font-cairo">
      {/* Header & 3 Mode Switcher Cards */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-xl font-black text-slate-900">
            منشئ المواقع والقوائم AI / HTML
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            استورد تصميم HTML جاهزاً، انسخ قائمة من رابط، أو ولّد موقعاً متكاملاً بـ 3 لغات ثم عدّله مباشرة في المحرر الحي.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setMode('html_import')}
            className={`p-4 rounded-xl border-2 text-start transition cursor-pointer flex items-start gap-3 ${
              mode === 'html_import'
                ? 'border-[#5A2D82] bg-[#5A2D82]/5 text-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
            }`}
          >
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                mode === 'html_import'
                  ? 'bg-[#5A2D82] text-[#F59E0B]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <FileCode className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900">رفع تصميم HTML جاهز</p>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                سحب وإفلات ملف أو لصق الكود مع معاينة فورية وإصلاح تلقائي لـ RTL.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('url_clone')}
            className={`p-4 rounded-xl border-2 text-start transition cursor-pointer flex items-start gap-3 ${
              mode === 'url_clone'
                ? 'border-[#5A2D82] bg-[#5A2D82]/5 text-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
            }`}
          >
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                mode === 'url_clone'
                  ? 'bg-[#5A2D82] text-[#F59E0B]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Globe className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900">نسخ موقع / قائمة من رابط</p>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                نسخ مطابق HTML+CSS+صور أو إعادة بناء ذكية بالذكاء الاصطناعي.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('ai_auto')}
            className={`p-4 rounded-xl border-2 text-start transition cursor-pointer flex items-start gap-3 ${
              mode === 'ai_auto'
                ? 'border-[#5A2D82] bg-[#5A2D82]/5 text-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
            }`}
          >
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                mode === 'ai_auto'
                  ? 'bg-[#5A2D82] text-[#F59E0B]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900">إنشاء تلقائي من وصف أو منيو</p>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                توليد الموقع والأقسام والأصناف كاملة بـ 3 لغات (ar/tr/en).
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Inline Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs font-bold flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Split Workspace: 5 columns Controls + 7 columns Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Controls Column (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* MODE 1: HTML IMPORT */}
          {mode === 'html_import' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFileUpload(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition ${
                  isDragging
                    ? 'border-[#5A2D82] bg-[#5A2D82]/5'
                    : 'border-slate-300 bg-slate-50 hover:border-[#5A2D82]'
                }`}
              >
                <Upload className="w-6 h-6 mx-auto text-[#5A2D82] mb-2" />
                <p className="text-xs font-black text-slate-900">
                  اسحب وأفلت ملف <span className="font-mono">.html / .htm</span> هنا أو اضغط للاختيار
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  معاينة فورية بدون اشتراط إدخال اسم أو بريد إلكتروني مسبقاً.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".html,.htm,text/html"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">أو الصق كود HTML مباشرة</label>
                  <button
                    type="button"
                    onClick={() => void analyzeHtmlOnServer(rawHtmlInput)}
                    disabled={isAnalyzing || !rawHtmlInput.trim()}
                    className="px-3 py-1 rounded-lg bg-[#5A2D82] hover:bg-[#4A226D] disabled:opacity-50 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    <span>فحص وتنظيف</span>
                  </button>
                </div>
                <textarea
                  value={rawHtmlInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRawHtmlInput(val);
                    setWorkingHtml(val);
                  }}
                  placeholder="<!DOCTYPE html>..."
                  rows={6}
                  dir="ltr"
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs font-mono text-slate-900 outline-none"
                />
              </div>

              {/* Output Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setHtmlOutputMode('keep_html')}
                  className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    htmlOutputMode === 'keep_html'
                      ? 'bg-white text-[#5A2D82] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  إبقاء HTML المخصص
                </button>
                <button
                  type="button"
                  onClick={() => setHtmlOutputMode('convert_menu')}
                  className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    htmlOutputMode === 'convert_menu'
                      ? 'bg-white text-[#5A2D82] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  تحويل لقائمة تفاعلية
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: URL CLONE */}
          {mode === 'url_clone' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">رابط الموقع أو القائمة الخارجية</label>
                <input
                  type="url"
                  dir="ltr"
                  value={cloneUrl}
                  onChange={(e) => setCloneUrl(e.target.value)}
                  placeholder="https://example-restaurant.com/menu"
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs font-mono text-slate-900 outline-none text-start"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setCloneMode('exact')}
                  className={`py-2 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    cloneMode === 'exact'
                      ? 'bg-white text-[#5A2D82] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  نسخ مطابق HTML+CSS+صور
                </button>
                <button
                  type="button"
                  onClick={() => setCloneMode('ai_rebuild')}
                  className={`py-2 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    cloneMode === 'ai_rebuild'
                      ? 'bg-white text-[#5A2D82] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  إعادة بناء ذكية بالـ AI
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">استبدال اسم المطعم (اختياري)</label>
                  <input
                    type="text"
                    value={cloneOverrideName}
                    onChange={(e) => setCloneOverrideName(e.target.value)}
                    placeholder="الاسم الجديد..."
                    className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">استبدال الواتساب (اختياري)</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={cloneOverrideWhatsapp}
                    onChange={(e) => setCloneOverrideWhatsapp(e.target.value)}
                    placeholder="+90 555 000 0000"
                    className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none text-start"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloneUrl}
                disabled={isCloning}
                className="w-full py-2.5 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isCloning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4 text-[#F59E0B]" />}
                <span>{isCloning ? 'جاري الجلب والفحص الأمني...' : 'جلب ومعاينة الصفحة'}</span>
              </button>
            </div>
          )}

          {/* MODE 3: AI AUTO */}
          {mode === 'ai_auto' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">اسم المطعم</label>
                  <input
                    type="text"
                    value={aiBrandName}
                    onChange={(e) => setAiBrandName(e.target.value)}
                    placeholder="مثال: مطعم السلطان"
                    className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">نوع النشاط</label>
                  <select
                    value={aiCategory}
                    onChange={(e) => setAiCategory(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                  >
                    <option value="مطاعم">مطاعم</option>
                    <option value="كافيهات">كافيهات</option>
                    <option value="حلويات">حلويات</option>
                    <option value="وجبات سريعة">وجبات سريعة</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-800">
                  وصف المطعم والأقسام والأصناف (مع الأسعار إن وجدت)
                </label>
                <textarea
                  value={aiDescription}
                  onChange={(e) => setAiDescription(e.target.value)}
                  rows={5}
                  placeholder="مثال: مطعم مشاوي ومقبلات في إسطنبول. أقسام: المشاوي (كباب 290، شيش طاووق 250)، المقبلات (حمص 90، متبل 95)، المشروبات (عيران 45)..."
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">رقم الهاتف / واتساب</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={aiPhone}
                    onChange={(e) => setAiPhone(e.target.value)}
                    placeholder="+90 555 000 0000"
                    className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none text-start"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">روابط صور اختيارية (سطر لكل رابط)</label>
                  <textarea
                    value={aiImageUrlsText}
                    onChange={(e) => setAiImageUrlsText(e.target.value)}
                    rows={1}
                    dir="ltr"
                    placeholder="https://..."
                    className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs font-mono text-slate-900 outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={isGenerating}
                className="w-full py-2.5 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#F59E0B]" />}
                <span>{isGenerating ? 'جاري التوليد بـ 3 لغات...' : 'توليد الموقع والقائمة (ar / tr / en)'}</span>
              </button>
            </div>
          )}

          {/* Green Code Health Status Bar */}
          {report && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-black text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>فحص الكود والأمان مكتمل</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-900 tabular-nums">
                <span>CSS: {report.cssCount}</span>
                <span aria-hidden="true">·</span>
                <span>صور: {report.imageCount}</span>
                <span aria-hidden="true">·</span>
                <span>التصنيف: {extractedCategory}</span>
                {extractedBrand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>الاسم المكتشف: {extractedBrand}</span>
                  </>
                )}
              </div>
              {report.warnings.length > 0 && (
                <ul className="pt-1 border-t border-emerald-200 space-y-1 text-[11px] text-emerald-900">
                  {report.warnings.slice(0, 4).map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Target Assignment & Collapsible Owner Fields + Primary Save CTA */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setTargetMode('new')}
                className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  targetMode === 'new'
                    ? 'bg-white text-[#5A2D82] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                مطعم جديد
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('existing')}
                className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  targetMode === 'existing'
                    ? 'bg-white text-[#5A2D82] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تحديث مطعم قائم
              </button>
            </div>

            {targetMode === 'existing' && (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">اختر المطعم القائم</label>
                <select
                  value={selectedTenantId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedTenantId(id);
                    const matched = tenants.find((t) => String(t.id) === id);
                    if (matched) {
                      setRestaurantName(matched.name || matched.restaurantName || '');
                      setRestaurantSlug(matched.slug || '');
                      setRestaurantPhone(matched.phone || '');
                      setOwnerEmail(matched.email || '');
                    }
                  }}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs font-bold text-slate-900 outline-none"
                >
                  <option value="">— اختر مطعماً —</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name || t.restaurantName} ({t.slug || t.id})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">اسم المطعم</label>
                <input
                  type="text"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder={extractedBrand || 'أدخل الاسم عند الحفظ...'}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">الرابط المختصر (slug)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={restaurantSlug}
                  onChange={(e) => setRestaurantSlug(e.target.value)}
                  placeholder="my-restaurant"
                  className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs font-mono text-slate-900 outline-none text-start"
                />
              </div>
            </div>

            {/* Collapsible Optional Owner Account Fields */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowOwnerSection((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-bold text-slate-700 hover:text-[#5A2D82] cursor-pointer"
                aria-expanded={showOwnerSection}
              >
                <span>بيانات حساب المالك (اختياري)</span>
                {showOwnerSection ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
              {showOwnerSection && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">بريد المالك</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="owner@restaurant.com"
                      className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none text-start"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">رقم الهاتف / واتساب</label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={restaurantPhone}
                      onChange={(e) => setRestaurantPhone(e.target.value)}
                      placeholder={extractedPhone || '+90 555 000 0000'}
                      className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none text-start"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-600">الباقة</label>
                    <select
                      value={ownerPlan}
                      onChange={(e) => setOwnerPlan(e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                    >
                      <option value="Basic">Basic</option>
                      <option value="Plus">Plus</option>
                      <option value="Pro">Pro</option>
                      <option value="Enterprise">Enterprise</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveAndOpenStudio}
              disabled={isSaving}
              className="w-full py-3 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] disabled:opacity-60 text-white text-sm font-black shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4 text-[#F59E0B]" />
              )}
              <span>{isSaving ? 'جاري الحفظ والنشر...' : 'حفظ وفتح المحرر الحي'}</span>
            </button>
          </div>
        </div>

        {/* Preview Column (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col min-h-[640px]">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => setPreviewTab('live')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                  previewTab === 'live'
                    ? 'bg-white text-[#5A2D82] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>معاينة حية</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('texts')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                  previewTab === 'texts'
                    ? 'bg-white text-[#5A2D82] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span className="tabular-nums">تعديل النصوص المباشر ({extractedTexts.length})</span>
              </button>
            </div>

            {previewTab === 'live' && (
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1.5 rounded-lg cursor-pointer transition ${
                    previewDevice === 'desktop' ? 'bg-white text-[#5A2D82] shadow-xs' : 'text-slate-600'
                  }`}
                  aria-label="Desktop"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('tablet')}
                  className={`p-1.5 rounded-lg cursor-pointer transition ${
                    previewDevice === 'tablet' ? 'bg-white text-[#5A2D82] shadow-xs' : 'text-slate-600'
                  }`}
                  aria-label="Tablet"
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1.5 rounded-lg cursor-pointer transition ${
                    previewDevice === 'mobile' ? 'bg-white text-[#5A2D82] shadow-xs' : 'text-slate-600'
                  }`}
                  aria-label="Mobile"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {previewTab === 'live' ? (
            <div className="flex-1 bg-[#F2F2F7] p-4 flex items-start justify-center overflow-auto">
              {workingHtml.trim() ? (
                <div
                  className={`${PREVIEW_WIDTH[previewDevice]} h-[580px] bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition-all duration-200`}
                >
                  <iframe
                    title="site-builder-live-preview"
                    srcDoc={workingHtml}
                    sandbox="allow-scripts allow-forms"
                    className="w-full h-full border-0 bg-white"
                  />
                </div>
              ) : (
                <div className="h-[540px] flex flex-col items-center justify-center text-center max-w-sm space-y-2">
                  <FileCode className="w-10 h-10 text-slate-400" />
                  <p className="text-sm font-bold text-slate-700">المعاينة الحية ستظهر هنا فوراً</p>
                  <p className="text-xs text-slate-500">
                    ارفع ملف HTML أو ألصق الكود أو انسخ رابطاً أو صف مطعمك لتبدأ المعاينة المباشرة.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[600px]">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={textSearch}
                  onChange={(e) => setTextSearch(e.target.value)}
                  placeholder="ابحث داخل النصوص المستخرجة..."
                  className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                />
              </div>

              {filteredTexts.length === 0 ? (
                <div className="text-center py-16 text-xs text-slate-500">
                  لا توجد نصوص مطابقة بعد. استورد HTML أو ولّد موقعاً لاستخراج النصوص.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredTexts.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <span className="text-[10px] font-mono font-bold text-[#5A2D82] w-14 shrink-0 uppercase">
                        {row.tag}
                      </span>
                      <input
                        type="text"
                        value={row.current}
                        onChange={(e) => handleTextReplace(row.id, e.target.value)}
                        className="flex-1 p-2 rounded-lg border border-slate-200 bg-white focus:border-[#5A2D82] text-xs text-slate-900 outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MasterAiSiteBuilder;
