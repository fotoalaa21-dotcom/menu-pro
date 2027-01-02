import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  Save,
  Undo2,
  Redo2,
  Monitor,
  Tablet,
  Smartphone,
  MousePointerClick,
  Eye,
  Palette,
  Utensils,
  Phone,
  Code2,
  Sparkles,
  Rocket,
  Building2,
  Plus,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  History,
  RotateCcw,
  Search,
  ShieldCheck,
  Loader2,
  Image as ImageIcon,
  Type,
  ArrowUp,
  Layers,
} from 'lucide-react';
import type { SaaSTenant, Category, MenuItem } from '../../types';
import type { StudioLaunchPayload } from './MasterAiSiteBuilder';
import { authorizedFetch } from '../../lib/firebase';
import {
  instrumentHtmlForEditor,
  buildPreviewSrcDoc,
  applyVisualOperationsToHtml,
  applyGlobalPaletteToHtml,
  stripEditorArtifacts,
  appendSectionToHtml,
  VISUAL_STUDIO_READY_BLOCKS,
  type VisualDeviceMode,
  type SelectedVisualElement,
} from '../../utils/visualEditorEngine';

type StudioTab =
  | 'identity'
  | 'design'
  | 'menu'
  | 'contact_qr'
  | 'html_editor'
  | 'ai_edit'
  | 'account_publish';

type HtmlSubTab = 'texts' | 'images' | 'code' | 'blocks';

interface StudioSnapshotMeta {
  id: string;
  label: string;
  createdAt: string;
  createdBy: string;
  categoriesCount: number;
  menuItemsCount: number;
}

interface ExtractedTextEntry {
  id: string;
  tag: string;
  text: string;
}

interface ExtractedImageEntry {
  id: string;
  src: string;
  alt: string;
}

export interface UnifiedLiveStudioEditorProps {
  isOpen?: boolean;
  inline?: boolean;
  onClose?: () => void;
  initialData: StudioLaunchPayload;
  tenants?: SaaSTenant[];
  onSwitchTenant?: (tenant: SaaSTenant) => void;
  onPublished?: (payload: StudioLaunchPayload, response: any) => void;
  onNotify?: (message: string) => void;
}

const DEVICE_WIDTH_CLASS: Record<VisualDeviceMode, string> = {
  desktop: 'w-full',
  tablet: 'w-[768px] max-w-full',
  mobile: 'w-[390px] max-w-full',
};

const FONT_OPTIONS = ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Almarai', 'Readex Pro'];

const QUICK_PALETTES = [
  { name: 'Menu Pro الملكي', primary: '#5A2D82', secondary: '#F59E0B', background: '#FFFFFF', text: '#0F172A' },
  { name: 'إسبرسو وذهب', primary: '#3B2314', secondary: '#D97706', background: '#FFFBF5', text: '#1C1917' },
  { name: 'أخضر بيستاشيو', primary: '#065F46', secondary: '#F59E0B', background: '#F8FAFC', text: '#0F172A' },
  { name: 'فحم وأحمر ناري', primary: '#B91C1C', secondary: '#F59E0B', background: '#FFFFFF', text: '#111827' },
  { name: 'كحلي ساحلي', primary: '#1E3A8A', secondary: '#0EA5E9', background: '#F8FAFC', text: '#0F172A' },
];

const STUDIO_TABS: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'identity', label: 'الهوية', icon: Building2 },
  { id: 'design', label: 'الألوان والخطوط', icon: Palette },
  { id: 'menu', label: 'القائمة والأصناف', icon: Utensils },
  { id: 'contact_qr', label: 'التواصل والـ QR', icon: Phone },
  { id: 'html_editor', label: 'HTML / نصوص / صور', icon: Code2 },
  { id: 'ai_edit', label: 'تعديل بالـ AI', icon: Sparkles },
  { id: 'account_publish', label: 'الحساب والنشر', icon: Rocket },
];

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildInteractiveFallbackHtml(state: {
  name: string;
  subtitle: string;
  phone: string;
  address: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  categories: Category[];
  menuItems: MenuItem[];
}): string {
  const catsHtml = (state.categories || [])
    .map(
      (c) =>
        `<span style="display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:10px;background:#FFFFFF;border:1px solid #E2E8F0;color:${escapeHtml(state.primaryColor)};font-weight:700;font-size:13px;">${escapeHtml(c.icon || '🍽️')} ${escapeHtml(c.name)}</span>`
    )
    .join('');

  const itemsHtml = (state.menuItems || [])
    .map(
      (item) => `
      <article style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;padding:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <div style="flex:1;min-width:0;">
          <h3 style="margin:0 0 4px;font-size:15px;font-weight:800;color:${escapeHtml(state.textColor)};">${escapeHtml(item.icon || '🍽️')} ${escapeHtml(item.name)}</h3>
          <p style="margin:0 0 6px;font-size:12px;color:#475569;line-height:1.5;">${escapeHtml(item.desc || '')}</p>
          <strong style="font-size:14px;color:${escapeHtml(state.primaryColor)};font-variant-numeric:tabular-nums;" dir="ltr">${escapeHtml(String(item.price))} TL</strong>
        </div>
        ${
          item.imgUrl
            ? `<img src="${escapeHtml(item.imgUrl)}" alt="${escapeHtml(item.name)}" style="width:74px;height:74px;border-radius:10px;object-fit:cover;flex-shrink:0;" />`
            : `<div style="width:56px;height:56px;border-radius:10px;background:#F2F2F7;display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">${escapeHtml(item.icon || '🍽️')}</div>`
        }
      </article>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>${escapeHtml(state.name)}</title>
  <link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(state.fontFamily)}:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: '${escapeHtml(state.fontFamily)}', 'Cairo', sans-serif; background: ${escapeHtml(state.backgroundColor)}; color: ${escapeHtml(state.textColor)}; }
    .hero { background: linear-gradient(135deg, ${escapeHtml(state.primaryColor)}, #3B1B58); color: #FFFFFF; padding: 36px 20px; text-align: center; }
    .wrap { max-width: 960px; margin: 0 auto; padding: 20px; }
    .cats { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 12px; }
  </style>
</head>
<body>
  <header class="hero">
    <h1 style="margin:0;font-size:28px;font-weight:900;">${escapeHtml(state.name)}</h1>
    <p style="margin:8px auto 0;max-width:540px;font-size:14px;color:#F8FAFC;">${escapeHtml(state.subtitle)}</p>
    ${state.phone ? `<p style="margin:12px 0 0;font-size:13px;font-weight:800;color:${escapeHtml(state.secondaryColor)};" dir="ltr">${escapeHtml(state.phone)}</p>` : ''}
  </header>
  <main class="wrap">
    ${catsHtml ? `<nav class="cats">${catsHtml}</nav>` : ''}
    <section class="grid">${itemsHtml || '<p style="text-align:center;color:#64748B;">أضف أصنافاً من تبويب «القائمة والأصناف» لعرضها هنا.</p>'}</section>
    ${state.address ? `<footer style="margin-top:28px;padding-top:14px;border-top:1px solid #E2E8F0;text-align:center;font-size:12px;color:#475569;">${escapeHtml(state.address)}</footer>` : ''}
  </main>
</body>
</html>`;
}

function extractTextsFromHtml(html: string): ExtractedTextEntry[] {
  if (!html.trim()) return [];
  const rows: ExtractedTextEntry[] = [];
  const seen = new Set<string>();
  const bodyMatch = html.match(/<body[\s\S]*?>([\s\S]*?)<\/body>/i);
  const scope = (bodyMatch ? bodyMatch[1] : html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '');
  const re = /<(h1|h2|h3|h4|p|a|button|span|li)\b[^>]*>([^<]{2,180})<\/\1>/gi;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = re.exec(scope)) !== null && rows.length < 120) {
    const tag = match[1].toLowerCase();
    const text = match[2].replace(/\s+/g, ' ').trim();
    if (!text || seen.has(text) || /^[\d\s.,₺$€:%+\-×✓•/()]+$/.test(text)) continue;
    seen.add(text);
    rows.push({ id: `tx-${i++}`, tag, text });
  }
  return rows;
}

function extractImagesFromHtml(html: string): ExtractedImageEntry[] {
  if (!html.trim()) return [];
  const rows: ExtractedImageEntry[] = [];
  const seen = new Set<string>();
  const re = /<img\b[^>]*src=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = re.exec(html)) !== null && rows.length < 60) {
    const src = match[1].trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    const altMatch = match[0].match(/alt=["']([^"']*)["']/i);
    rows.push({ id: `img-${i++}`, src, alt: altMatch?.[1] || `صورة ${i}` });
  }
  return rows;
}

export const UnifiedLiveStudioEditor: React.FC<UnifiedLiveStudioEditorProps> = ({
  isOpen = true,
  inline = false,
  onClose,
  initialData,
  tenants = [],
  onSwitchTenant,
  onPublished,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('identity');
  const [htmlSubTab, setHtmlSubTab] = useState<HtmlSubTab>('texts');
  const [device, setDevice] = useState<VisualDeviceMode>('desktop');
  const [pickerEnabled, setPickerEnabled] = useState<boolean>(true);
  const [selectedEl, setSelectedEl] = useState<SelectedVisualElement | null>(null);
  const [elTextDraft, setElTextDraft] = useState('');
  const [elColorDraft, setElColorDraft] = useState('#0F172A');
  const [elBgDraft, setElBgDraft] = useState('#FFFFFF');

  // Core editable tenant state
  const [tenantId, setTenantId] = useState(initialData.tenantId);
  const [name, setName] = useState(initialData.name);
  const [subtitle, setSubtitle] = useState(initialData.subtitle);
  const [slug, setSlug] = useState(initialData.slug);
  const [phone, setPhone] = useState(initialData.phone);
  const [email, setEmail] = useState(initialData.email);
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [plan, setPlan] = useState(initialData.plan || 'Pro');
  const [status, setStatus] = useState('نشط ومفعل');
  const [fontFamily, setFontFamily] = useState('Cairo');
  const [layoutStyle, setLayoutStyle] = useState('grid');
  const [primaryColor, setPrimaryColor] = useState(initialData.primaryColor || '#5A2D82');
  const [secondaryColor, setSecondaryColor] = useState(initialData.secondaryColor || '#F59E0B');
  const [backgroundColor, setBackgroundColor] = useState(initialData.backgroundColor || '#FFFFFF');
  const [textColor, setTextColor] = useState(initialData.textColor || '#0F172A');
  const [customHtmlEnabled, setCustomHtmlEnabled] = useState(Boolean(initialData.customHtmlEnabled));
  const [htmlContent, setHtmlContent] = useState(initialData.customHtmlTemplate || '');
  const [categories, setCategories] = useState<Category[]>(initialData.categories || []);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialData.menuItems || []);
  const [liveUrl, setLiveUrl] = useState(initialData.liveUrl || `/m/${initialData.slug}`);

  // Undo / Redo history for HTML content
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // HTML tab helpers
  const [textSearch, setTextSearch] = useState('');
  const [isSanitizing, setIsSanitizing] = useState(false);

  // AI edit tab
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiBusy, setIsAiBusy] = useState(false);

  // Menu CRUD drafts
  const [newCatName, setNewCatName] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('120');
  const [newItemCat, setNewItemCat] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');

  // Snapshots & publishing
  const [snapshots, setSnapshots] = useState<StudioSnapshotMeta[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);
  const [restoringSnapId, setRestoringSnapId] = useState<string | null>(null);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Sync state when initialData changes (e.g., switching tenants or launching fresh save)
  useEffect(() => {
    setTenantId(initialData.tenantId);
    setName(initialData.name);
    setSubtitle(initialData.subtitle);
    setSlug(initialData.slug);
    setPhone(initialData.phone);
    setEmail(initialData.email);
    setPlan(initialData.plan || 'Pro');
    setPrimaryColor(initialData.primaryColor || '#5A2D82');
    setSecondaryColor(initialData.secondaryColor || '#F59E0B');
    setBackgroundColor(initialData.backgroundColor || '#FFFFFF');
    setTextColor(initialData.textColor || '#0F172A');
    setCustomHtmlEnabled(Boolean(initialData.customHtmlEnabled));
    setHtmlContent(initialData.customHtmlTemplate || '');
    setCategories(initialData.categories || []);
    setMenuItems(initialData.menuItems || []);
    setLiveUrl(initialData.liveUrl || `/m/${initialData.slug}`);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedEl(null);
    setFeedback(null);
  }, [initialData.tenantId, initialData.slug, initialData.customHtmlTemplate]);

  // Body scroll lock & Escape handler when rendered as modal
  useEffect(() => {
    if (inline || !isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [inline, isOpen, onClose]);

  const notify = useCallback(
    (msg: string, type: 'ok' | 'err' = 'ok') => {
      setFeedback({ type, msg });
      if (onNotify) onNotify(msg);
      if (type === 'ok') {
        window.setTimeout(() => {
          setFeedback((cur) => (cur?.msg === msg ? null : cur));
        }, 4000);
      }
    },
    [onNotify]
  );

  // Push HTML mutation with undo/redo support
  const commitHtmlChange = useCallback(
    (nextHtml: string) => {
      const cleanNext = stripEditorArtifacts(nextHtml);
      setUndoStack((prev) => [...prev.slice(-24), htmlContent]);
      setRedoStack([]);
      setHtmlContent(cleanNext);
      setCustomHtmlEnabled(Boolean(cleanNext.trim()));
    },
    [htmlContent]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, htmlContent]);
    setHtmlContent(previous);
    setSelectedEl(null);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, htmlContent]);
    setHtmlContent(next);
    setSelectedEl(null);
  };

  // Load snapshots from Firestore via adminDb route
  const loadSnapshots = useCallback(async (targetId: string) => {
    if (!targetId) return;
    setLoadingSnapshots(true);
    try {
      const res = await authorizedFetch(`/api/saas/site-builder/snapshots/${encodeURIComponent(targetId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.snapshots)) {
          setSnapshots(data.snapshots);
        }
      }
    } catch {
      // Non-blocking snapshot load
    } finally {
      setLoadingSnapshots(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && tenantId) {
      loadSnapshots(tenantId);
    }
  }, [isOpen, tenantId, loadSnapshots]);

  // Listen to Click-to-Edit messages from the preview iframe
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const msg = e.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'VE_ELEMENT_SELECTED') {
        const payload = msg.payload as SelectedVisualElement | null;
        setSelectedEl(payload);
        if (payload) {
          setElTextDraft(payload.text || '');
          setElColorDraft(payload.computedStyle?.color || '#0F172A');
          setElBgDraft(payload.computedStyle?.backgroundColor || '#FFFFFF');
        }
      } else if (msg.type === 'VE_IFRAME_READY') {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'VE_SET_PICKER_MODE', enabled: pickerEnabled },
          '*'
        );
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [pickerEnabled]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'VE_SET_PICKER_MODE', enabled: pickerEnabled },
      '*'
    );
  }, [pickerEnabled]);

  // Active preview HTML (custom HTML when enabled/present, otherwise live interactive menu preview)
  const effectivePreviewSource = useMemo(() => {
    if (customHtmlEnabled && htmlContent.trim()) {
      return htmlContent;
    }
    return buildInteractiveFallbackHtml({
      name,
      subtitle,
      phone,
      address,
      primaryColor,
      secondaryColor,
      backgroundColor,
      textColor,
      fontFamily,
      categories,
      menuItems,
    });
  }, [
    customHtmlEnabled,
    htmlContent,
    name,
    subtitle,
    phone,
    address,
    primaryColor,
    secondaryColor,
    backgroundColor,
    textColor,
    fontFamily,
    categories,
    menuItems,
  ]);

  const previewSrcDoc = useMemo(() => {
    return buildPreviewSrcDoc(instrumentHtmlForEditor(effectivePreviewSource));
  }, [effectivePreviewSource]);

  const extractedTexts = useMemo(() => extractTextsFromHtml(effectivePreviewSource), [effectivePreviewSource]);
  const extractedImages = useMemo(() => extractImagesFromHtml(effectivePreviewSource), [effectivePreviewSource]);

  const filteredTexts = useMemo(() => {
    const q = textSearch.trim().toLowerCase();
    if (!q) return extractedTexts;
    return extractedTexts.filter(
      (t) => t.text.toLowerCase().includes(q) || t.tag.toLowerCase().includes(q)
    );
  }, [extractedTexts, textSearch]);

  const applyElementOp = (
    op: 'replace_text' | 'set_style' | 'remove',
    extra?: { text?: string; style?: Record<string, string> }
  ) => {
    if (!selectedEl) return;
    const base = customHtmlEnabled && htmlContent.trim() ? htmlContent : effectivePreviewSource;
    const res = applyVisualOperationsToHtml(base, [
      {
        op,
        targetId: selectedEl.targetId,
        expectedTag: selectedEl.tag,
        text: extra?.text,
        style: extra?.style,
      },
    ]);
    if (res.appliedCount > 0) {
      commitHtmlChange(res.html);
      if (op === 'remove') setSelectedEl(null);
      notify('تم تطبيق التعديل مباشرة على المعاينة.');
    } else if (res.errors.length > 0) {
      notify(res.errors[0], 'err');
    }
  };

  const handleApplyPalette = (palette: { primary: string; secondary: string; background: string; text: string }) => {
    setPrimaryColor(palette.primary);
    setSecondaryColor(palette.secondary);
    setBackgroundColor(palette.background);
    setTextColor(palette.text);
    if (customHtmlEnabled && htmlContent.trim()) {
      const next = applyGlobalPaletteToHtml(htmlContent, {
        primary: palette.primary,
        background: palette.background,
        text: palette.text,
      });
      commitHtmlChange(next);
    }
    notify('تم تحديث لوحة الألوان.');
  };

  const handleSanitizeHtml = async () => {
    if (!htmlContent.trim()) {
      notify('لا يوجد كود HTML لفحصه.', 'err');
      return;
    }
    setIsSanitizing(true);
    try {
      const res = await authorizedFetch('/api/saas/site-builder/sanitize-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: htmlContent }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        notify(data?.error || 'تعذر تنظيف كود HTML.', 'err');
        return;
      }
      commitHtmlChange(data.html);
      notify(
        `تم الفحص والتنظيف بنجاح (${data.stats?.cssCount || 0} CSS · ${data.stats?.imageCount || 0} صورة).`
      );
    } catch {
      notify('فشل الاتصال بخدمة فحص الكود.', 'err');
    } finally {
      setIsSanitizing(false);
    }
  };

  const handleAiEdit = async (mode: 'edit_html' | 'rebuild_full') => {
    const prompt = aiPrompt.trim();
    if (!prompt) {
      notify('اكتب وصف التعديل المطلوب أولاً.', 'err');
      return;
    }
    setIsAiBusy(true);
    try {
      if (mode === 'edit_html') {
        const res = await authorizedFetch('/api/gemini/generate-custom-html', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            restaurantName: name || 'مطعمنا',
            userPrompt: `${prompt}\n\nالهوية الحالية: اللون الرئيسي ${primaryColor}، الثانوي ${secondaryColor}، الخط ${fontFamily}.`,
            menuItems: menuItems.slice(0, 12),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success || !data?.code) {
          notify(data?.error || 'تعذر توليد التعديل بالذكاء الاصطناعي.', 'err');
          return;
        }
        // Always sanitize AI-generated HTML server-side before displaying/saving
        const sanRes = await authorizedFetch('/api/saas/site-builder/sanitize-html', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ html: data.code }),
        });
        const sanData = await sanRes.json();
        if (sanRes.ok && sanData?.success && sanData?.html) {
          commitHtmlChange(sanData.html);
          notify('تم تطبيق تصميم AI الجديد وتنظيفه أمنياً.');
        } else {
          notify(sanData?.error || 'تعذر تنظيف مخرجات الذكاء الاصطناعي.', 'err');
        }
      } else {
        const res = await authorizedFetch('/api/saas/site-builder/generate-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brandName: name,
            description: prompt,
            phone,
            category: 'مطاعم',
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          notify(data?.error || 'تعذر إعادة البناء بالذكاء الاصطناعي.', 'err');
          return;
        }
        if (data.subtitle) setSubtitle(data.subtitle);
        if (Array.isArray(data.categories) && data.categories.length > 0) setCategories(data.categories);
        if (Array.isArray(data.menuItems) && data.menuItems.length > 0) setMenuItems(data.menuItems);
        if (data.html) commitHtmlChange(data.html);
        notify('تم إعادة بناء القائمة والتصميم بـ 3 لغات.');
      }
    } catch {
      notify('حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي.', 'err');
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleSaveAndPublish = async (customLabel?: string) => {
    if (!name.trim()) {
      notify('اسم المطعم مطلوب قبل الحفظ والنشر.', 'err');
      setActiveTab('identity');
      return;
    }
    setIsSaving(true);
    try {
      const cleanHtml = customHtmlEnabled ? stripEditorArtifacts(htmlContent) : '';
      const res = await authorizedFetch('/api/saas/site-builder/save-and-publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetMode: tenantId ? 'existing' : 'new',
          tenantId,
          name: name.trim(),
          subtitle: subtitle.trim(),
          slug: slug.trim() || name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          logoUrl: logoUrl.trim(),
          coverImage: coverImage.trim(),
          plan,
          status,
          fontFamily,
          layoutStyle,
          primaryColor,
          secondaryColor,
          backgroundColor,
          textColor,
          customHtmlEnabled,
          customHtmlTemplate: cleanHtml,
          categories,
          menuItems,
          snapshotLabel: customLabel || snapshotLabel.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        notify(data?.error || 'فشل الحفظ والنشر في قاعدة البيانات.', 'err');
        return;
      }
      const nextSlug = data.slug || slug;
      const nextUrl = data.liveUrl || `/m/${nextSlug}`;
      const nextTenantId = String(data.tenantId || tenantId);
      setTenantId(nextTenantId);
      setSlug(nextSlug);
      setLiveUrl(nextUrl);
      setSnapshotLabel('');

      const updatedPayload: StudioLaunchPayload = {
        ...initialData,
        tenantId: nextTenantId,
        name: name.trim(),
        subtitle: subtitle.trim(),
        slug: nextSlug,
        phone: phone.trim(),
        email: email.trim(),
        plan,
        primaryColor,
        secondaryColor,
        backgroundColor,
        textColor,
        customHtmlEnabled,
        customHtmlTemplate: cleanHtml,
        categories,
        menuItems,
        liveUrl: nextUrl,
      };
      if (onPublished) onPublished(updatedPayload, data);
      loadSnapshots(nextTenantId);
      notify('تم الحفظ والنشر الفوري وحفظ لقطة استعادة جديدة.');
    } catch {
      notify('تعذر الاتصال بالخادم أثناء الحفظ.', 'err');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreSnapshot = async (snapId: string) => {
    setRestoringSnapId(snapId);
    try {
      const res = await authorizedFetch(
        `/api/saas/site-builder/snapshots/${encodeURIComponent(tenantId)}/restore`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ snapshotId: snapId }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.snapshot) {
        notify(data?.error || 'تعذر استعادة اللقطة.', 'err');
        return;
      }
      const s = data.snapshot;
      if (s.name) setName(s.name);
      if (typeof s.subtitle === 'string') setSubtitle(s.subtitle);
      if (s.primaryColor) setPrimaryColor(s.primaryColor);
      if (s.secondaryColor) setSecondaryColor(s.secondaryColor);
      if (s.backgroundColor) setBackgroundColor(s.backgroundColor);
      if (s.textColor) setTextColor(s.textColor);
      setCustomHtmlEnabled(Boolean(s.customHtmlEnabled));
      if (typeof s.customHtmlTemplate === 'string') {
        commitHtmlChange(s.customHtmlTemplate);
      }
      if (Array.isArray(s.categories)) setCategories(s.categories);
      if (Array.isArray(s.menuItems)) setMenuItems(s.menuItems);
      notify(`تمت استعادة اللقطة «${s.label || snapId}». اضغط «حفظ ونشر فوري» لتثبيتها.`);
    } catch {
      notify('فشل استعادة اللقطة من الخادم.', 'err');
    } finally {
      setRestoringSnapId(null);
    }
  };

  const replaceTextInline = (oldText: string, newText: string) => {
    if (!oldText || oldText === newText) return;
    const base = customHtmlEnabled && htmlContent.trim() ? htmlContent : effectivePreviewSource;
    const escapedOld = oldText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const updated = base.replace(new RegExp(`(>[^<]*)${escapedOld}([^<]*<)`), `$1${newText}$2`);
    if (updated !== base) {
      commitHtmlChange(updated);
    }
  };

  const replaceImageInline = (oldSrc: string, newSrc: string) => {
    if (!oldSrc || !newSrc || oldSrc === newSrc) return;
    if (!/^https:\/\//i.test(newSrc.trim())) {
      notify('يُسمح فقط بروابط صور HTTPS آمنة.', 'err');
      return;
    }
    const base = customHtmlEnabled && htmlContent.trim() ? htmlContent : effectivePreviewSource;
    commitHtmlChange(base.split(oldSrc).join(newSrc.trim()));
    notify('تم تحديث رابط الصورة.');
  };

  const handleCopyUrl = async () => {
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${liveUrl}` : liveUrl;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      notify('تم نسخ رابط القائمة الحية.');
    } catch {
      notify('تعذر نسخ الرابط تلقائياً.', 'err');
    }
  };

  const handleAddCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const id = `cat_${Date.now()}`;
    setCategories((prev) => [...prev, { id, name: trimmed, nameTr: '', nameEn: '', icon: '🍽️' }]);
    if (!newItemCat) setNewItemCat(id);
    setNewCatName('');
  };

  const handleAddMenuItem = () => {
    const trimmed = newItemName.trim();
    if (!trimmed) return;
    const priceNum = Number(newItemPrice);
    setMenuItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: trimmed,
        nameTr: '',
        nameEn: '',
        desc: newItemDesc.trim(),
        descTr: '',
        descEn: '',
        category: newItemCat || categories[0]?.id || 'main',
        price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0,
        icon: '🍽️',
        imgUrl: '',
        status: 'available',
      },
    ]);
    setNewItemName('');
    setNewItemDesc('');
  };

  if (!inline && !isOpen) return null;

  const fullLiveUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${liveUrl}` : `https://menu.alaareklam.com${liveUrl}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(fullLiveUrl)}`;

  const editorShell = (
    <div
      className={`flex flex-col bg-[#F2F2F7] text-slate-900 ${
        inline
          ? 'min-h-[calc(100vh-140px)] rounded-2xl border border-slate-200 overflow-hidden shadow-sm'
          : 'w-full h-full max-w-[1600px] mx-auto rounded-2xl border border-slate-200 overflow-hidden shadow-2xl'
      }`}
      dir="rtl"
    >
      {/* Top Studio Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white border-b border-slate-200">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#5A2D82] text-white flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
              المحرر الحي الموحّد — {name || 'مطعم جديد'}
            </h2>
            <p className="text-xs text-slate-600 flex items-center gap-2">
              <span dir="ltr" className="font-mono text-[#5A2D82] font-semibold">
                {liveUrl}
              </span>
              <span>·</span>
              <span className="tabular-nums">{menuItems.length} صنف</span>
              <span>·</span>
              <span className="tabular-nums">{categories.length} قسم</span>
            </p>
          </div>
          {inline && tenants.length > 0 && onSwitchTenant && (
            <select
              aria-label="اختيار مطعم للتعديل"
              value={tenantId}
              onChange={(e) => {
                const target = tenants.find((t) => String(t.id) === e.target.value);
                if (target) onSwitchTenant(target);
              }}
              className="hidden xl:block ms-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
            >
              {tenants.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="تراجع"
              className="p-1.5 rounded-lg text-slate-700 hover:bg-white disabled:opacity-40 transition"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="إعادة"
              className="p-1.5 rounded-lg text-slate-700 hover:bg-white disabled:opacity-40 transition"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleSaveAndPublish(`لقطة سريعة ${new Date().toLocaleTimeString('ar-EG-u-nu-latn')}`)}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition"
          >
            <History className="w-3.5 h-3.5 text-[#5A2D82]" />
            <span>حفظ لقطة</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveAndPublish()}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-extrabold disabled:opacity-60 transition"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>حفظ ونشر فوري</span>
          </button>

          {!inline && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المحرر"
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Inline Feedback Strip */}
      {feedback && (
        <div
          className={`px-4 py-2 text-xs font-bold flex items-center justify-between border-b ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left/Start Inspector Panel (5 cols) */}
        <aside className="lg:col-span-5 bg-white border-b lg:border-b-0 lg:border-e border-slate-200 flex flex-col min-h-0">
          {/* 7 Organized Tabs */}
          <nav
            aria-label="أقسام المحرر الحي"
            className="flex overflow-x-auto gap-1 p-2 bg-slate-50 border-b border-slate-200"
          >
            {STUDIO_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    isActive
                      ? 'bg-[#5A2D82] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tab Panel Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* TAB 1: الهوية */}
            {activeTab === 'identity' && (
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">الهوية الأساسية للمطعم</h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم المطعم / الكافيه</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
                    placeholder="مثال: كافيه ومحمصة الأصيل"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الوصف المختصر / الشعار</label>
                  <textarea
                    rows={2}
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رابط القائمة المختصر (Slug)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رابط الشعار (Logo HTTPS)</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رابط صورة الغلاف (Cover HTTPS)</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: التصميم والألوان والخطوط */}
            {activeTab === 'design' && (
              <div className="space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900">التصميم والألوان والخطوط</h3>

                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">لوحات جاهزة بضغطة واحدة</p>
                  <div className="grid grid-cols-1 gap-2">
                    {QUICK_PALETTES.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => handleApplyPalette(p)}
                        className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-start transition"
                      >
                        <span className="text-xs font-bold text-slate-900">{p.name}</span>
                        <span className="flex items-center gap-1">
                          <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: p.primary }} />
                          <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: p.secondary }} />
                          <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: p.background }} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">اللون الرئيسي</label>
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => {
                        setPrimaryColor(e.target.value);
                        if (customHtmlEnabled && htmlContent.trim()) {
                          commitHtmlChange(applyGlobalPaletteToHtml(htmlContent, { primary: e.target.value }));
                        }
                      }}
                      className="w-full h-10 rounded-lg border border-slate-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">اللون الثانوي (التمييز)</label>
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-full h-10 rounded-lg border border-slate-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">لون الخلفية</label>
                    <input
                      type="color"
                      value={backgroundColor}
                      onChange={(e) => {
                        setBackgroundColor(e.target.value);
                        if (customHtmlEnabled && htmlContent.trim()) {
                          commitHtmlChange(applyGlobalPaletteToHtml(htmlContent, { background: e.target.value }));
                        }
                      }}
                      className="w-full h-10 rounded-lg border border-slate-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">لون النص الأساسي</label>
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => {
                        setTextColor(e.target.value);
                        if (customHtmlEnabled && htmlContent.trim()) {
                          commitHtmlChange(applyGlobalPaletteToHtml(htmlContent, { text: e.target.value }));
                        }
                      }}
                      className="w-full h-10 rounded-lg border border-slate-300 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الخط العربي</label>
                  <select
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">نمط عرض القائمة</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'grid', label: 'شبكة' },
                      { id: 'list', label: 'قائمة' },
                      { id: 'luxury', label: 'بطاقات فاخرة' },
                    ].map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLayoutStyle(l.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition ${
                          layoutStyle === l.id
                            ? 'bg-[#5A2D82] text-white border-[#5A2D82]'
                            : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: القائمة والأصناف */}
            {activeTab === 'menu' && (
              <div className="space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900">إدارة الأقسام والأصناف</h3>

                {/* Add Category */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-slate-800">الأقسام ({categories.length})</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="اسم قسم جديد (مثال: مشويات)"
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="px-3 py-1.5 rounded-xl bg-[#5A2D82] text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      إضافة
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => (
                      <span
                        key={cat.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800"
                      >
                        {cat.name}
                        <button
                          type="button"
                          onClick={() => setCategories((prev) => prev.filter((c) => c.id !== cat.id))}
                          className="text-rose-600 hover:text-rose-800"
                          aria-label={`حذف قسم ${cat.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Add Item */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-slate-800">إضافة صنف جديد</p>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="اسم الصنف"
                      className="col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                    <input
                      type="number"
                      dir="ltr"
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      placeholder="السعر"
                      className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums"
                    />
                  </div>
                  <input
                    type="text"
                    value={newItemDesc}
                    onChange={(e) => setNewItemDesc(e.target.value)}
                    placeholder="وصف مختصر للصنف"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newItemCat || categories[0]?.id || 'main'}
                      onChange={(e) => setNewItemCat(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                    >
                      {categories.length === 0 && <option value="main">عام</option>}
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddMenuItem}
                      className="px-4 py-1.5 rounded-xl bg-[#F59E0B] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      إضافة الصنف
                    </button>
                  </div>
                </div>

                {/* Items List */}
                <div className="space-y-2">
                  {menuItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            setMenuItems((prev) =>
                              prev.map((m) => (m.id === item.id ? { ...m, name: e.target.value } : m))
                            )
                          }
                          className="w-full text-sm font-bold text-slate-900 bg-transparent border-b border-transparent focus:border-[#5A2D82] focus:outline-none"
                        />
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <input
                            type="number"
                            dir="ltr"
                            value={item.price}
                            onChange={(e) =>
                              setMenuItems((prev) =>
                                prev.map((m) =>
                                  m.id === item.id ? { ...m, price: Number(e.target.value) || 0 } : m
                                )
                              )
                            }
                            className="w-20 rounded border border-slate-200 px-1.5 py-0.5 text-xs font-bold text-[#5A2D82] tabular-nums"
                          />
                          <span>TL</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMenuItems((prev) => prev.filter((m) => m.id !== item.id))}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        aria-label={`حذف ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {menuItems.length === 0 && (
                    <p className="text-xs text-slate-600 text-center py-4">لا توجد أصناف بعد.</p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: التواصل والـ QR */}
            {activeTab === 'contact_qr' && (
              <div className="space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900">التواصل ورمز QR الحي</h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف / واتساب</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+905xxxxxxxxx"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">العنوان التفصيلي</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="المدينة، الحي، الشارع"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center gap-3">
                  <img
                    src={qrImgUrl}
                    alt={`QR للقائمة ${name}`}
                    className="w-44 h-44 rounded-xl border border-slate-200 bg-white p-2"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="w-full">
                    <p className="text-xs font-mono text-slate-700 break-all" dir="ltr">
                      {fullLiveUrl}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#5A2D82] text-white text-xs font-bold"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
                    </button>
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold hover:bg-slate-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح القائمة الحية</span>
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: HTML: نصوص / صور / كود / أقسام جاهزة */}
            {activeTab === 'html_editor' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">تعديل HTML المباشر</h3>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customHtmlEnabled}
                      onChange={(e) => {
                        setCustomHtmlEnabled(e.target.checked);
                        if (e.target.checked && !htmlContent.trim()) {
                          setHtmlContent(effectivePreviewSource);
                        }
                      }}
                      className="rounded border-slate-300 accent-[#5A2D82]"
                    />
                    تفعيل HTML المخصص
                  </label>
                </div>

                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                  {[
                    { id: 'texts' as HtmlSubTab, label: 'نصوص', icon: Type },
                    { id: 'images' as HtmlSubTab, label: 'صور', icon: ImageIcon },
                    { id: 'code' as HtmlSubTab, label: 'كود', icon: Code2 },
                    { id: 'blocks' as HtmlSubTab, label: 'أقسام', icon: Plus },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setHtmlSubTab(s.id)}
                        className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold transition ${
                          htmlSubTab === s.id
                            ? 'bg-white text-[#5A2D82] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>

                {htmlSubTab === 'texts' && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
                      <input
                        type="text"
                        value={textSearch}
                        onChange={(e) => setTextSearch(e.target.value)}
                        placeholder="ابحث داخل النصوص..."
                        className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                      />
                    </div>
                    <div className="space-y-2 max-h-[380px] overflow-y-auto pe-1">
                      {filteredTexts.map((entry) => (
                        <div key={entry.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                          <span className="text-[11px] font-mono text-[#5A2D82] font-bold uppercase">
                            {entry.tag}
                          </span>
                          <input
                            type="text"
                            defaultValue={entry.text}
                            onBlur={(e) => replaceTextInline(entry.text, e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                      ))}
                      {filteredTexts.length === 0 && (
                        <p className="text-xs text-slate-600 text-center py-4">لا توجد نصوص مطابقة.</p>
                      )}
                    </div>
                  </div>
                )}

                {htmlSubTab === 'images' && (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto">
                    {extractedImages.map((img) => (
                      <div key={img.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex gap-2.5 items-center">
                        <img
                          src={img.src}
                          alt={img.alt}
                          className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                          loading="lazy"
                          decoding="async"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="text-xs font-bold text-slate-800 truncate">{img.alt}</p>
                          <input
                            type="url"
                            dir="ltr"
                            defaultValue={img.src}
                            onBlur={(e) => replaceImageInline(img.src, e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 font-mono"
                          />
                        </div>
                      </div>
                    ))}
                    {extractedImages.length === 0 && (
                      <p className="text-xs text-slate-600 text-center py-4">
                        لا توجد صور مستخرجة في التصميم الحالي.
                      </p>
                    )}
                  </div>
                )}

                {htmlSubTab === 'code' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600">تتم التصفية الأمنية على الخادم قبل الحفظ</span>
                      <button
                        type="button"
                        onClick={handleSanitizeHtml}
                        disabled={isSanitizing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                      >
                        {isSanitizing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        <span>تنظيف وفحص</span>
                      </button>
                    </div>
                    <textarea
                      dir="ltr"
                      rows={15}
                      value={htmlContent}
                      onChange={(e) => {
                        setHtmlContent(e.target.value);
                        if (!customHtmlEnabled) setCustomHtmlEnabled(true);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-slate-950 text-slate-100 p-3 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
                      placeholder="<!DOCTYPE html>..."
                    />
                  </div>
                )}

                {htmlSubTab === 'blocks' && (
                  <div className="space-y-2">
                    {VISUAL_STUDIO_READY_BLOCKS.map((block) => (
                      <div
                        key={block.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900">{block.title}</p>
                          <p className="text-[11px] text-slate-600">{block.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const base =
                              customHtmlEnabled && htmlContent.trim() ? htmlContent : effectivePreviewSource;
                            commitHtmlChange(appendSectionToHtml(base, block.html));
                            notify(`تمت إضافة قسم «${block.title}».`);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#5A2D82] text-white text-xs font-bold shrink-0"
                        >
                          إدراج
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: تعديل بالـ AI */}
            {activeTab === 'ai_edit' && (
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">التعديل وإعادة البناء بالذكاء الاصطناعي</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  صف التعديل المطلوب (ألوان، أقسام، أسلوب عرض، عروض موسمية). يتم تمرير أي مخرجات عبر طبقة التنظيف الأمني على الخادم قبل العرض والحفظ.
                </p>
                <textarea
                  rows={5}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="مثال: أضف شريط عروض رمضانية أعلى القائمة، وغيّر بطاقات الأصناف لتكون بخط عريض وزر واتساب واضح..."
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isAiBusy}
                    onClick={() => handleAiEdit('edit_html')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-extrabold disabled:opacity-60"
                  >
                    {isAiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>تحديث التصميم HTML</span>
                  </button>
                  <button
                    type="button"
                    disabled={isAiBusy}
                    onClick={() => handleAiEdit('rebuild_full')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#F59E0B] hover:bg-amber-500 text-slate-950 text-xs font-extrabold disabled:opacity-60"
                  >
                    {isAiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                    <span>إعادة بناء كاملة (3 لغات)</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 7: الحساب والنشر */}
            {activeTab === 'account_publish' && (
              <div className="space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900">الحساب، النشر ولقطات الاستعادة</h3>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">بريد المالك</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@restaurant.com"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">الباقة</label>
                      <select
                        value={plan}
                        onChange={(e) => setPlan(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                      >
                        <option value="Basic">Basic</option>
                        <option value="Pro">Pro</option>
                        <option value="Enterprise">Enterprise</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">حالة الحساب</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                      >
                        <option value="نشط ومفعل">نشط ومفعل</option>
                        <option value="تجريبي">تجريبي</option>
                        <option value="موقوف مؤقتاً">موقوف مؤقتاً</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم اللقطة عند الحفظ (اختياري)</label>
                    <input
                      type="text"
                      value={snapshotLabel}
                      onChange={(e) => setSnapshotLabel(e.target.value)}
                      placeholder="مثال: قبل تعديل أسعار الصيف"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-slate-900">سجل اللقطات المحفوظة</h4>
                    <button
                      type="button"
                      onClick={() => loadSnapshots(tenantId)}
                      className="text-xs font-bold text-[#5A2D82] hover:underline"
                    >
                      تحديث
                    </button>
                  </div>
                  {loadingSnapshots ? (
                    <div className="py-4 flex justify-center text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  ) : snapshots.length === 0 ? (
                    <p className="text-xs text-slate-600 py-2">لا توجد لقطات محفوظة بعد.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {snapshots.map((snap) => (
                        <div
                          key={snap.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{snap.label}</p>
                            <p className="text-[11px] text-slate-600 tabular-nums">
                              {snap.categoriesCount} قسم · {snap.menuItemsCount} صنف
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={restoringSnapId === snap.id}
                            onClick={() => handleRestoreSnapshot(snap.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-900 hover:bg-slate-100 shrink-0"
                          >
                            {restoringSnapId === snap.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3 h-3 text-[#5A2D82]" />
                            )}
                            <span>استعادة</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Right/End Live Preview Pane (7 cols) */}
        <section className="lg:col-span-7 flex flex-col bg-[#F2F2F7] min-h-[520px]">
          {/* Preview Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white border-b border-slate-200">
            <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 border border-slate-200">
              {(
                [
                  { id: 'desktop', label: 'سطح المكتب', icon: Monitor },
                  { id: 'tablet', label: 'جهاز لوحي', icon: Tablet },
                  { id: 'mobile', label: 'جوال', icon: Smartphone },
                ] as Array<{ id: VisualDeviceMode; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((d) => {
                const Icon = d.icon;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDevice(d.id)}
                    title={d.label}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      device === d.id
                        ? 'bg-[#5A2D82] text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{d.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPickerEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  pickerEnabled
                    ? 'bg-[#F59E0B] text-slate-950 border-amber-500'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {pickerEnabled ? <MousePointerClick className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{pickerEnabled ? 'النقر للتعديل مفعّل' : 'وضع المعاينة'}</span>
              </button>
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">معاينة حية</span>
              </a>
            </div>
          </div>

          {/* Selected Element Quick Inspector Strip (Click-to-Edit) */}
          {selectedEl && (
            <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-900">
                {selectedEl.humanTitle}
              </span>
              <input
                type="text"
                value={elTextDraft}
                onChange={(e) => setElTextDraft(e.target.value)}
                className="flex-1 min-w-[160px] rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={() => applyElementOp('replace_text', { text: elTextDraft })}
                className="px-2.5 py-1 rounded-lg bg-[#5A2D82] text-white text-xs font-bold"
              >
                تطبيق النص
              </button>
              <input
                type="color"
                title="لون النص"
                value={elColorDraft}
                onChange={(e) => {
                  setElColorDraft(e.target.value);
                  applyElementOp('set_style', { style: { color: e.target.value } });
                }}
                className="w-7 h-7 rounded border border-amber-300 cursor-pointer"
              />
              <input
                type="color"
                title="لون الخلفية"
                value={elBgDraft}
                onChange={(e) => {
                  setElBgDraft(e.target.value);
                  applyElementOp('set_style', { style: { backgroundColor: e.target.value } });
                }}
                className="w-7 h-7 rounded border border-amber-300 cursor-pointer"
              />
              {selectedEl.hasParent && (
                <button
                  type="button"
                  title="تحديد العنصر الأب"
                  onClick={() =>
                    iframeRef.current?.contentWindow?.postMessage({ type: 'VE_SELECT_PARENT' }, '*')
                  }
                  className="p-1.5 rounded-lg bg-white border border-amber-300 text-slate-800 hover:bg-amber-100"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                title="حذف العنصر"
                onClick={() => applyElementOp('remove')}
                className="p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedEl(null);
                  iframeRef.current?.contentWindow?.postMessage({ type: 'VE_CLEAR_SELECTION' }, '*');
                }}
                className="p-1.5 rounded-lg bg-white border border-slate-300 text-slate-700"
                aria-label="إلغاء التحديد"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Responsive Sandboxed Iframe Container */}
          <div className="flex-1 overflow-auto p-3 sm:p-5 flex justify-center items-start">
            <div
              className={`${DEVICE_WIDTH_CLASS[device]} h-[640px] lg:h-full min-h-[540px] bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden transition-all`}
            >
              <iframe
                ref={iframeRef}
                title={`معاينة المحرر الحي — ${name}`}
                srcDoc={previewSrcDoc}
                sandbox="allow-scripts allow-forms"
                className="w-full h-full border-0 bg-white"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );

  if (inline) {
    return editorShell;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="المحرر الحي الموحّد"
      className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-sm p-2 sm:p-4 flex items-center justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {editorShell}
    </div>
  );
};
