import React, { useState, useEffect } from 'react';
import { 
  SiteSettings, MenuItem, Category, SpecialOffer, Order, CustomerReview,
  MenuLayoutStyle, MenuFontFamily, MenuCardStyle, SaaSTenant
} from '../../types';
import { 
  Palette, Smartphone, Sparkles, Store, Image, Camera, Type, 
  ExternalLink, Check, Copy, RefreshCw, Layout, Layers,
  Phone, Clock, Wifi, MapPin, FileText, CheckCircle2, ChevronRight, Sliders,
  Instagram, Facebook, MessageSquare, Share2, Star, Home, Heart, Smile, Coffee,
  Award, ShieldCheck, Navigation, Info, Eye, Compass, Utensils, QrCode, Printer,
  Users, Hash, Plus, Minus, Download, HelpCircle, Save, FileCode, RotateCcw, AlertTriangle
} from 'lucide-react';
import { LiveMenuPreview } from '../LiveMenuPreview';
import { ImageUploader } from '../ImageUploader';

export interface ExtractedHtmlDesign {
  primaryColor?: string;
  themeColor?: string;
  backgroundColor?: string;
  cardBgColor?: string;
  textColor?: string;
  fontFamily?: MenuFontFamily;
  borderRadius?: string;
  customCss?: string;
  coverImgUrl?: string;
  logoUrl?: string;
  brandName?: string;
  brandSubtitle?: string;
}

export function extractDesignStylesFromHtml(rawHtml: string): ExtractedHtmlDesign {
  const result: ExtractedHtmlDesign = {};
  if (!rawHtml || typeof rawHtml !== 'string') return result;

  // 1. Extract style tags content
  const styleTagRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let accumulatedCss = '';
  let match: RegExpExecArray | null;
  while ((match = styleTagRegex.exec(rawHtml)) !== null) {
    if (match[1]) {
      accumulatedCss += match[1].trim() + '\n\n';
    }
  }

  // 2. Extract colors (Hex, RGB, CSS variables)
  const colorHexRegex = /#(?:[0-9a-fA-F]{3}){1,2}\b/g;
  const hexColors = rawHtml.match(colorHexRegex) || [];

  // Detect specific rust/terracotta/amber patterns
  if (/#7E341B|#782F16|#632511/i.test(rawHtml)) {
    result.primaryColor = '#7E341B';
    result.themeColor = '#7E341B';
  }
  if (/#FAF6F0|#FAF3EC|#FCF9F4/i.test(rawHtml)) {
    result.backgroundColor = '#FAF6F0';
  }

  // Tailwind extend config block extraction for extreme precision
  const tailwindBgMatch = rawHtml.match(/(?:bg|app-bg|appBg)\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/i);
  if (tailwindBgMatch && tailwindBgMatch[1]) {
    result.backgroundColor = tailwindBgMatch[1];
  }
  const tailwindCardBgMatch = rawHtml.match(/(?:cardBg|card-bg|app-card-bg)\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/i);
  if (tailwindCardBgMatch && tailwindCardBgMatch[1]) {
    result.cardBgColor = tailwindCardBgMatch[1];
  }
  const tailwindRustMatch = rawHtml.match(/(?:rust|rustDark|primary|themeColor)\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/i);
  if (tailwindRustMatch && tailwindRustMatch[1]) {
    result.primaryColor = tailwindRustMatch[1];
    result.themeColor = tailwindRustMatch[1];
  }

  // Background pattern
  const bgMatch = rawHtml.match(/(?:background(?:-color)?|bg)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/i);
  if (bgMatch && bgMatch[1] && bgMatch[1].startsWith('#') && !result.backgroundColor) {
    result.backgroundColor = bgMatch[1];
  }

  // Text color pattern
  const textMatch = rawHtml.match(/(?:color|text(?:-color)?)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/i);
  if (textMatch && textMatch[1] && textMatch[1].startsWith('#')) {
    result.textColor = textMatch[1];
  }

  // Primary / Theme color pattern
  const primaryMatch = rawHtml.match(/(?:--primary|--accent|primary(?:-color)?|theme(?:-color)?|btn-primary|rust)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8})/i);
  if (primaryMatch && primaryMatch[1] && !result.primaryColor) {
    result.primaryColor = primaryMatch[1];
    result.themeColor = primaryMatch[1];
  } else if (hexColors.length > 0 && !result.primaryColor) {
    const distinct = Array.from(new Set(hexColors)).filter(c => {
      const lower = c.toLowerCase();
      return !['#ffffff', '#faf6f0', '#faf3ec', '#fcf9f4', '#fff', '#f3f4f6', '#f9fafb'].includes(lower);
    });
    if (distinct[0]) {
      result.primaryColor = distinct[0];
      result.themeColor = distinct[0];
    }
  }

  // Default card background color if bg-white or app-card-bg is used
  if (/bg-white/i.test(rawHtml) || /app-card-bg|cardBg/i.test(rawHtml)) {
    result.cardBgColor = '#ffffff';
  }

  // Card background pattern
  const cardBgMatch = rawHtml.match(/(?:\.card|\.dish|\.item)[^{]*\{[^}]*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,8})/i);
  if (cardBgMatch && cardBgMatch[1]) {
    result.cardBgColor = cardBgMatch[1];
  }

  // Extract Images (Cover Banner, Logo)
  const imgRegex = /<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi;
  const extractedImages: string[] = [];
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgRegex.exec(rawHtml)) !== null) {
    if (imgMatch[1] && !imgMatch[1].includes('placehold') && !extractedImages.includes(imgMatch[1])) {
      extractedImages.push(imgMatch[1]);
    }
  }
  if (extractedImages.length > 0) {
    result.coverImgUrl = extractedImages[0];
  }

  // Extract Brand Name from <title> or <h1>
  const titleMatch = rawHtml.match(/<title[^>]*>([^<]+)<\/title>/i) || rawHtml.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (titleMatch && titleMatch[1] && titleMatch[1].trim() && !titleMatch[1].includes('Document')) {
    result.brandName = titleMatch[1].trim();
  }

  // Font family pattern
  if (/cairo/i.test(rawHtml)) result.fontFamily = 'cairo';
  else if (/tajawal/i.test(rawHtml)) result.fontFamily = 'tajawal';
  else if (/almarai/i.test(rawHtml)) result.fontFamily = 'almarai';
  else if (/alexandria/i.test(rawHtml)) result.fontFamily = 'alexandria';
  else if (/amiri/i.test(rawHtml)) result.fontFamily = 'amiri';

  // Border radius pattern
  if (/border-radius\s*:\s*(?:0px|0)\b/i.test(rawHtml)) result.borderRadius = 'rounded-none';
  else if (/border-radius\s*:\s*(?:24px|1\.5rem|30px|32px)\b/i.test(rawHtml)) result.borderRadius = 'rounded-3xl';
  else if (/border-radius\s*:\s*(?:16px|1rem|18px|20px)\b/i.test(rawHtml)) result.borderRadius = 'rounded-2xl';
  else if (/border-radius\s*:\s*(?:8px|10px|12px|0\.75rem)\b/i.test(rawHtml)) result.borderRadius = 'rounded-xl';

  if (accumulatedCss.trim()) {
    result.customCss = accumulatedCss.trim();
  }

  return result;
}

interface AdminLiveStylesStudioSectionProps {
  siteSettings: SiteSettings;
  menuItems: MenuItem[];
  categories: Category[];
  offers?: SpecialOffer[];
  orders?: Order[];
  reviews?: CustomerReview[];
  tenant?: SaaSTenant | null;
  onUpdateSiteSettings: (settings: SiteSettings) => void;
  onOpenQRStands?: () => void;
  isSuperAdmin?: boolean;
}

// 7 Preset Color & Style Themes (Including the Oriental Gourmet Heritage theme)
export const PRESET_THEMES = [
  {
    id: 'oriental-gourmet',
    name: 'التراثي الشرقي الفاخر (Oriental Gourmet)',
    tag: 'التصميم المعتمد الأصيل 🏺',
    desc: 'الاستايل التراثي الملكي بألوان التراكوتا والكراميل الذهبي وخلفية عاجية راقية وشريط التنقل المنحني',
    primaryColor: '#7E341B',
    themeColor: '#7E341B',
    backgroundColor: '#FAF6F0',
    cardBgColor: '#FFFFFF',
    textColor: '#1E1611',
    borderRadius: 'rounded-2xl',
    fontFamily: 'cairo' as MenuFontFamily,
    layoutStyle: 'grid' as MenuLayoutStyle,
    cardStyle: 'bordered' as MenuCardStyle,
    gradient: 'from-[#7E341B] via-[#943D22] to-[#BF8E59]',
    borderBadge: 'border-amber-600/40 text-amber-200 bg-[#7E341B]/80'
  },
  {
    id: 'royal-gold',
    name: 'الملكي الذهبي (Royal Gold)',
    tag: 'فاخر ومميز 👑',
    desc: 'تصميم ملكي فاخر بلمسات ذهبية دافئة وخلفية بيضاء ناصعة',
    primaryColor: '#f59e0b',
    themeColor: '#f59e0b',
    backgroundColor: '#ffffff',
    cardBgColor: '#ffffff',
    textColor: '#18181b',
    borderRadius: 'rounded-2xl',
    fontFamily: 'cairo' as MenuFontFamily,
    layoutStyle: 'luxury' as MenuLayoutStyle,
    cardStyle: 'luxury' as MenuCardStyle,
    gradient: 'from-amber-500 to-yellow-600',
    borderBadge: 'border-amber-400/40 text-amber-300 bg-amber-950/40'
  },
  {
    id: 'fresh-emerald',
    name: 'الزمردي الصحي (Fresh Emerald)',
    tag: 'طازج وصحي 🌿',
    desc: 'ألوان الخضار والأعشاب الطبيعية والمأكولات الصحية والريفية',
    primaryColor: '#10b981',
    themeColor: '#10b981',
    backgroundColor: '#061712',
    cardBgColor: '#0b261e',
    textColor: '#f0fdf4',
    borderRadius: 'rounded-3xl',
    fontFamily: 'tajawal' as MenuFontFamily,
    layoutStyle: 'grid' as MenuLayoutStyle,
    cardStyle: 'bordered' as MenuCardStyle,
    gradient: 'from-emerald-500 to-teal-600',
    borderBadge: 'border-emerald-400/40 text-emerald-300 bg-emerald-950/40'
  },
  {
    id: 'ruby-fastfood',
    name: 'الياقوتي السريع (Ruby Fast Food)',
    tag: 'مشهي وحيوي 🍔',
    desc: 'أحمر ياقوتي وبرتقالي ناري يحفز الشهية للبرجر والبيتزا والسناك',
    primaryColor: '#ef4444',
    themeColor: '#ef4444',
    backgroundColor: '#120707',
    cardBgColor: '#200c0c',
    textColor: '#fef2f2',
    borderRadius: 'rounded-2xl',
    fontFamily: 'cairo' as MenuFontFamily,
    layoutStyle: 'visual' as MenuLayoutStyle,
    cardStyle: 'solid' as MenuCardStyle,
    gradient: 'from-red-500 to-rose-600',
    borderBadge: 'border-red-400/40 text-red-300 bg-red-950/40'
  },
  {
    id: 'classic-light',
    name: 'الكلاسيكي الناصع (Pure Classic Light)',
    tag: 'نقي وكلاسيكي 💎',
    desc: 'خلفية ناصعة ومريحة للعين مع خطوط عريضة وتفاصيل مريحة',
    primaryColor: '#6366f1',
    themeColor: '#6366f1',
    backgroundColor: '#f8fafc',
    cardBgColor: '#ffffff',
    textColor: '#18181b',
    borderRadius: 'rounded-2xl',
    fontFamily: 'alexandria' as MenuFontFamily,
    layoutStyle: 'grid' as MenuLayoutStyle,
    cardStyle: 'elevated' as MenuCardStyle,
    gradient: 'from-indigo-500 to-blue-600',
    borderBadge: 'border-indigo-400/40 text-indigo-700 bg-indigo-50'
  },
  {
    id: 'oriental-amber',
    name: 'التراثي الشرقي (Heritage Warm Amber)',
    tag: 'تراثي دافئ 🏺',
    desc: 'دفء الضيافة العربية والشرقية بدرجات العنبر والقهوة والبهارات',
    primaryColor: '#d97706',
    themeColor: '#d97706',
    backgroundColor: '#170f06',
    cardBgColor: '#261809',
    textColor: '#fffbeb',
    borderRadius: 'rounded-xl',
    fontFamily: 'amiri' as MenuFontFamily,
    layoutStyle: 'list' as MenuLayoutStyle,
    cardStyle: 'bordered' as MenuCardStyle,
    gradient: 'from-amber-600 to-orange-700',
    borderBadge: 'border-amber-500/40 text-amber-200 bg-amber-950/50'
  },
  {
    id: 'indigo-cyber',
    name: 'النيلي العصري الفاخر (Modern Indigo Night)',
    tag: 'كحلي عصري 🌌',
    desc: 'تصميم فائق الأناقة بدرجات الكحلي والنيلي الملكي مع بطاقات زجاجية',
    primaryColor: '#4f46e5',
    themeColor: '#4f46e5',
    backgroundColor: '#070913',
    cardBgColor: '#0f1429',
    textColor: '#eef2ff',
    borderRadius: 'rounded-3xl',
    fontFamily: 'almarai' as MenuFontFamily,
    layoutStyle: 'luxury' as MenuLayoutStyle,
    cardStyle: 'glass' as MenuCardStyle,
    gradient: 'from-indigo-600 to-violet-700',
    borderBadge: 'border-indigo-400/40 text-indigo-300 bg-indigo-950/40'
  },
];

export const AdminLiveStylesStudioSection: React.FC<AdminLiveStylesStudioSectionProps> = ({
  siteSettings,
  menuItems = [],
  categories = [],
  offers = [],
  orders = [],
  reviews = [],
  tenant,
  onUpdateSiteSettings,
  onOpenQRStands,
}) => {
  const [activeTab, setActiveTab] = useState<'themes' | 'identity' | 'tables' | 'about' | 'custom-colors' | 'custom-html'>('themes');
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(() => ({ ...siteSettings }));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [htmlCodeInput, setHtmlCodeInput] = useState<string>('');
  const [extractedSummary, setExtractedSummary] = useState<ExtractedHtmlDesign | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedTableZone, setSelectedTableZone] = useState<string>('all');
  const [tableSearchTerm, setTableSearchTerm] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync with incoming external prop changes if no pending draft edits
  useEffect(() => {
    if (!hasUnsavedChanges) {
      setDraftSettings({ ...siteSettings });
    }
  }, [siteSettings, hasUnsavedChanges]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Helper for applying preset theme (Local Draft)
  const applyPresetTheme = (theme: typeof PRESET_THEMES[0]) => {
    const updated: SiteSettings = {
      ...draftSettings,
      themeColor: theme.themeColor,
      primaryColor: theme.primaryColor,
      cardBgColor: theme.cardBgColor,
      textColor: theme.textColor,
      borderRadius: theme.borderRadius,
      fontFamily: theme.fontFamily,
      layoutStyle: theme.layoutStyle,
      cardStyle: theme.cardStyle,
      aiThemeConfig: {
        themeName: theme.name,
        primaryColor: theme.primaryColor,
        secondaryColor: theme.themeColor,
        backgroundColor: theme.backgroundColor,
        cardBgColor: theme.cardBgColor,
        textColor: theme.textColor,
        accentGradient: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.themeColor})`,
        fontFamily: theme.fontFamily,
        borderRadius: theme.borderRadius,
        layoutStyle: theme.layoutStyle,
        cardStyle: theme.cardStyle,
      }
    };
    setDraftSettings(updated);
    setHasUnsavedChanges(true);
    showToast(`🎨 تم تفعيل استايل (${theme.name}) في المعاينة! اضغط "حفظ ونشر التصميم" لتطبيقه للزبائن.`);
  };

  // Helper for partial field change (Local Draft)
  const handleFieldChange = (field: keyof SiteSettings, value: any) => {
    setDraftSettings(prev => ({
      ...prev,
      [field]: value
    }));
    setHasUnsavedChanges(true);
  };

  // Helper for updating nested aiThemeConfig (Local Draft)
  const handleThemeColorChange = (colorKey: 'primaryColor' | 'backgroundColor' | 'textColor' | 'cardBgColor', value: string) => {
    setDraftSettings(prev => {
      const currentAiConfig = prev.aiThemeConfig || {
        primaryColor: prev.themeColor || '#f59e0b',
        secondaryColor: prev.themeColor || '#f59e0b',
        backgroundColor: '#ffffff',
        cardBgColor: prev.cardBgColor || '#ffffff',
        textColor: prev.textColor || '#18181b',
        accentGradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
      };
      return {
        ...prev,
        [colorKey === 'primaryColor' ? 'themeColor' : colorKey]: value,
        aiThemeConfig: {
          ...currentAiConfig,
          [colorKey]: value,
          ...(colorKey === 'primaryColor' ? { primaryColor: value, secondaryColor: value } : {})
        }
      };
    });
    setHasUnsavedChanges(true);
  };

  // Intelligent HTML / CSS Extractor: extracts design values without modifying database products
  const handleExtractAndApplyHtml = (rawHtml: string) => {
    if (!rawHtml || !rawHtml.trim()) {
      showToast('⚠️ الرجاء لصق كود HTML أو CSS أولاً');
      return;
    }
    const extracted = extractDesignStylesFromHtml(rawHtml);
    const currentAiConfig = draftSettings.aiThemeConfig || {
      primaryColor: draftSettings.themeColor || '#f59e0b',
      secondaryColor: draftSettings.themeColor || '#f59e0b',
      backgroundColor: '#ffffff',
      cardBgColor: draftSettings.cardBgColor || '#ffffff',
      textColor: draftSettings.textColor || '#18181b',
      accentGradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
    };

    const updated: SiteSettings = {
      ...draftSettings,
      ...(extracted.primaryColor ? { primaryColor: extracted.primaryColor, themeColor: extracted.primaryColor } : {}),
      ...(extracted.backgroundColor ? { backgroundColor: extracted.backgroundColor } : {}),
      ...(extracted.cardBgColor ? { cardBgColor: extracted.cardBgColor } : {}),
      ...(extracted.textColor ? { textColor: extracted.textColor } : {}),
      ...(extracted.fontFamily ? { fontFamily: extracted.fontFamily } : {}),
      ...(extracted.borderRadius ? { borderRadius: extracted.borderRadius } : {}),
      ...(extracted.customCss ? { customCss: extracted.customCss } : {}),
      ...(extracted.coverImgUrl ? { coverImgUrl: extracted.coverImgUrl, coverImage: extracted.coverImgUrl, bannerUrl: extracted.coverImgUrl } : {}),
      ...(extracted.brandName ? { brandName: extracted.brandName, restaurantName: extracted.brandName } : {}),
      aiThemeConfig: {
        ...currentAiConfig,
        ...(extracted.primaryColor ? { primaryColor: extracted.primaryColor, secondaryColor: extracted.primaryColor } : {}),
        ...(extracted.backgroundColor ? { backgroundColor: extracted.backgroundColor } : {}),
        ...(extracted.cardBgColor ? { cardBgColor: extracted.cardBgColor } : {}),
        ...(extracted.textColor ? { textColor: extracted.textColor } : {}),
        ...(extracted.fontFamily ? { fontFamily: extracted.fontFamily } : {}),
        ...(extracted.borderRadius ? { borderRadius: extracted.borderRadius } : {}),
        ...(extracted.customCss ? { customCss: extracted.customCss } : {}),
      }
    };

    setDraftSettings(updated);
    setExtractedSummary(extracted);
    setHasUnsavedChanges(true);
    showToast('✨ تم استخراج الألوان والخطوط والـ CSS وتطبيقها على منتجات مطعمك الحالية في المعاينة! اضغط "حفظ ونشر التصميم" لاعتمادها.');
  };

  // HTML File Upload Reader
  const handleHtmlFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setHtmlCodeInput(content);
        handleExtractAndApplyHtml(content);
      }
    };
    reader.readAsText(file);
  };

  // Explicit Save and Publish action
  const handleSaveAndPublish = () => {
    setIsSaving(true);
    try {
      onUpdateSiteSettings(draftSettings);
      setHasUnsavedChanges(false);
      showToast('🚀 تم حفظ ونشر التصميم الجديد بنجاح على المنيو الحي للزبائن!');
    } catch (err) {
      showToast('حدث خطأ أثناء حفظ التصميم');
    } finally {
      setIsSaving(false);
    }
  };

  // Discard Draft and revert to published
  const handleDiscardChanges = () => {
    setDraftSettings({ ...siteSettings });
    setExtractedSummary(null);
    setHasUnsavedChanges(false);
    showToast('🔄 تم التراجع عن التعديلات واستعادة التصميم المنشور الأصلي');
  };

  const menuUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}/menu/${siteSettings.slug || 'menu'}`
    : `/menu/${siteSettings.slug || 'menu'}`;

  const copyMenuLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(menuUrl);
      setCopiedLink(true);
      showToast('📋 تم نسخ رابط المنيو المباشر للزبائن بنجاح!');
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="space-y-6 font-cairo dir-rtl text-right">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[250] bg-white text-slate-900 border border-slate-200 border border-emerald-500/80 px-5 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-black animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-rose-500 text-white flex items-center justify-center text-xl shadow-md shadow-indigo-100 shrink-0">
            🎨
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                استوديو المنيو الرقمي والاستايلات الحية
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-black">
                معاينة فورية 100% ⚡
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              تحكم بجمال وهوية منيو مطعمك، غيّر الاستايل، عدّل النصوص والصور وشاهد التغييرات تتحدث لحظياً على محاكي الجوال.
            </p>
          </div>
        </div>

        {/* Live Menu URL Actions */}
        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={copyMenuLink}
            className="flex-1 md:flex-none px-3.5 py-2 rounded-xl bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200"
            title="نسخ رابط المنيو المباشر"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'تم النسخ ✅' : 'نسخ الرابط'}</span>
          </button>

          <a
            href={menuUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 md:flex-none px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-black text-xs transition shadow-sm flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>فتح المنيو للزبائن ↗️</span>
          </a>
        </div>
      </div>

      {/* Main Dual-Panel Layout (Left: Controls & Editors, Right: Live Smartphone Mockup) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* PANEL 1: EDITING & CONTROL SUITE (Col 7 on Desktop) */}
        <div className="lg:col-span-7 space-y-4">

          {/* Navigation Tabs */}
          <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('themes')}
              className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'themes'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>الاستايلات الـ 6 🎨</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('identity')}
              className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'identity'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>الهوية واللوجو 🖼️</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('tables')}
              className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'tables'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>طاولات الصالة والـ QR 🪑</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'about'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>صفحة عن المطعم ℹ️</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('custom-colors')}
              className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'custom-colors'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>الألوان والثيم (Colors) 🎨</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('custom-html')}
              className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'custom-html'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>استخراج كود HTML 📄</span>
            </button>
          </div>

          {/* TAB CONTENT 1: PRESET THEMES (6 STYLES) */}
          {activeTab === 'themes' && (
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>اختر القالب والاستايل المناسب لمطعمك (6 ثيمات جاهزة):</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  انقر على أي استايل لتطبيقه فوراً وتحديث الألوان، الخطوط، وشكل الكروت على منيو زبائنك.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {PRESET_THEMES.map((theme) => {
                  const isCurrentTheme = 
                    draftSettings.themeColor?.toLowerCase() === theme.themeColor.toLowerCase() ||
                    draftSettings.primaryColor?.toLowerCase() === theme.primaryColor.toLowerCase();

                  return (
                    <div
                      key={theme.id}
                      onClick={() => applyPresetTheme(theme)}
                      className={`relative p-4 rounded-2xl border-2 transition-all cursor-pointer text-right flex flex-col justify-between gap-3 group ${
                        isCurrentTheme
                          ? 'border-indigo-600 bg-indigo-50/40 shadow-sm ring-2 ring-indigo-500/20'
                          : 'border-slate-200 bg-white/50 hover:border-slate-300 hover:bg-white hover:shadow-sm'
                      }`}
                    >
                      {/* Top Header of Card */}
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${theme.borderBadge}`}>
                          {theme.tag}
                        </span>
                        {isCurrentTheme && (
                          <span className="flex items-center gap-1 text-[10px] font-black text-indigo-700 bg-white px-2 py-0.5 rounded-full border border-indigo-200 shadow-2xs">
                            <Check className="w-3 h-3 text-indigo-600" />
                            <span>المفعّل حالياً</span>
                          </span>
                        )}
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h4 className="font-black text-xs text-slate-900 group-hover:text-indigo-600 transition">
                          {theme.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                          {theme.desc}
                        </p>
                      </div>

                      {/* Color Palette Preview Swatches */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span 
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs shrink-0" 
                            style={{ backgroundColor: theme.primaryColor }}
                            title="اللون الأساسي"
                          />
                          <span 
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs shrink-0" 
                            style={{ backgroundColor: theme.backgroundColor }}
                            title="لون الخلفية"
                          />
                          <span 
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs shrink-0" 
                            style={{ backgroundColor: theme.cardBgColor }}
                            title="لون الكرت"
                          />
                        </div>

                        <button
                          type="button"
                          className={`text-[11px] font-black px-3 py-1 rounded-xl transition cursor-pointer flex items-center gap-1 ${
                            isCurrentTheme
                              ? 'bg-indigo-600 text-white font-black'
                              : 'bg-white text-slate-700 border border-slate-200 group-hover:bg-indigo-50 group-hover:text-indigo-700 group-hover:border-indigo-200'
                          }`}
                        >
                          <span>{isCurrentTheme ? 'نشط الآن' : 'تطبيق الثيم ⚡'}</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB CONTENT 2: BRAND IDENTITY & MEDIA */}
          {activeTab === 'identity' && (
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                  <Store className="w-4 h-4 text-indigo-600" />
                  <span>بيانات وهوية المطعم الأساسية:</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  تعديل اسم المطعم، الشعار، وصورة البانر الترحيبية المعروضة أعلى المنيو.
                </p>
              </div>

              <div className="space-y-4">
                {/* Brand Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    اسم المطعم / المنشأة 🏷️
                  </label>
                  <input
                    type="text"
                    value={draftSettings.brandName || ''}
                    onChange={(e) => handleFieldChange('brandName', e.target.value)}
                    placeholder="مثال: مطعم الذواق الدمشقي"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                  />
                </div>

                {/* Brand Subtitle / Welcome Slogan */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    عبارة الضيافة والشعار الترحيبي 💬
                  </label>
                  <input
                    type="text"
                    value={draftSettings.brandSubtitle || ''}
                    onChange={(e) => handleFieldChange('brandSubtitle', e.target.value)}
                    placeholder="مثال: أشهى المأكولات والمشاوي الشامية على أصولها"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                  />
                </div>

                {/* Restaurant Address */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                    <span>عنوان وموقع المطعم (Address) 📍</span>
                  </label>
                  <input
                    type="text"
                    value={draftSettings.address || ''}
                    onChange={(e) => {
                      handleFieldChange('address', e.target.value);
                      handleFieldChange('invoiceAddress', e.target.value);
                    }}
                    placeholder="مثال: إسطنبول - الفاتح - شارع أكدنيز رقم 42"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                  />
                </div>

                {/* Logo Uploader */}
                <div className="pt-1">
                  <ImageUploader
                    label="شعار المطعم الرسمي (لوجو - رفع من الجهاز أو رابط أو نماذج جاهزة) 🖼️:"
                    type="logo"
                    value={draftSettings.logoUrl || draftSettings.logo || ''}
                    onChange={(url) => {
                      handleFieldChange('logoUrl', url);
                      handleFieldChange('logo', url);
                    }}
                    placeholder="https://... أو اختر ملف لوجو من جهازك"
                    hint="يظهر اللوغو في رأس المنيو الإلكتروني وفواتير الزبائن والمطبوعات."
                  />
                </div>

                {/* Cover / Banner Uploader */}
                <div className="pt-1">
                  <ImageUploader
                    label="صورة غلاف رأس المنيو (Header Banner / Cover) 🌄:"
                    type="banner"
                    value={draftSettings.coverImgUrl || draftSettings.coverImage || draftSettings.bannerUrl || ''}
                    onChange={(url) => {
                      handleFieldChange('coverImgUrl', url);
                      handleFieldChange('coverImage', url);
                      handleFieldChange('bannerUrl', url);
                    }}
                    placeholder="https://... أو اختر صورة غلاف من جهازك"
                    hint="الصورة الترحيبية العريضة التي تظهر في أعلى صفحة المنيو للزبائن مع المعاينة اللحظية."
                  />
                </div>

                {/* Slug / Direct Link identifier */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الاسم اللطيف بالرابط (Slug) 🔗
                  </label>
                  <div className="flex items-center gap-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-600 dir-ltr">
                    <span className="text-slate-600 select-none font-bold">/menu/</span>
                    <input
                      type="text"
                      value={draftSettings.slug || ''}
                      onChange={(e) => handleFieldChange('slug', e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                      placeholder="menu-pro"
                      className="flex-1 bg-transparent font-black text-slate-900 outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT 2.5: HALL TABLES & DINING QR CARDS */}
          {activeTab === 'tables' && (
            <div className="space-y-4">
              
              {/* Card 1: Tables Overview & Rapid Controls */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-indigo-600" />
                      <span>إدارة طاولات الصالة وجلسات المنيو الذكية 🪑</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      توليد باركود QR مستقل لكل طاولة لتسهيل طلب الزبائن وربط الطلب برقم طاولتهم آلياً.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {onOpenQRStands && (
                      <button
                        type="button"
                        onClick={onOpenQRStands}
                        className="px-3.5 py-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>طباعة كروت A5 🖨️</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Table Capacity Count Counter */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                    <label className="block text-xs font-black text-slate-800 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-indigo-600" />
                        <span>إجمالي عدد طاولات الصالة:</span>
                      </span>
                      <span className="text-xs font-mono font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200">
                        {draftSettings.totalTables || 15} طاولة
                      </span>
                    </label>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const current = draftSettings.totalTables || 15;
                          if (current > 1) {
                            handleFieldChange('totalTables', current - 1);
                          }
                        }}
                        className="w-10 h-10 rounded-xl bg-white border border-slate-300 hover:bg-white text-slate-800 font-black flex items-center justify-center transition cursor-pointer shadow-2xs text-base"
                        title="إنقاص طاولة"
                      >
                        -
                      </button>

                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={draftSettings.totalTables || 15}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 1;
                          handleFieldChange('totalTables', Math.max(1, Math.min(100, val)));
                        }}
                        className="flex-1 py-2 px-3 text-center bg-white border border-slate-300 rounded-xl font-mono font-black text-sm text-slate-900 focus:border-indigo-500 focus:outline-none shadow-2xs"
                      />

                      <button
                        type="button"
                        onClick={() => {
                          const current = draftSettings.totalTables || 15;
                          if (current < 100) {
                            handleFieldChange('totalTables', current + 1);
                          }
                        }}
                        className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black flex items-center justify-center transition cursor-pointer shadow-xs text-base"
                        title="زيادة طاولة"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-500">
                      <span>إضافة سريعة:</span>
                      {[5, 10, 20, 30, 50].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => handleFieldChange('totalTables', num)}
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border transition cursor-pointer ${
                            (draftSettings.totalTables || 15) === num
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-white'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ordering & QR Settings Toggles */}
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2.5 flex flex-col justify-center">
                    <label className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-slate-300 transition">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🛎️</span>
                        <div>
                          <span className="block text-xs font-black text-slate-800">تفعيل الطلب الذاتي من الطاولة</span>
                          <span className="text-[10px] text-slate-600">السماح للزبون بإرسال طلبه مباشرة عبر QR</span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftSettings.allowTableOrdering !== false}
                        onChange={(e) => handleFieldChange('allowTableOrdering', e.target.checked)}
                        className="w-4 h-4 text-indigo-600 rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-slate-300 transition">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🔔</span>
                        <div>
                          <span className="block text-xs font-black text-slate-800">تنبيه طلب الجرس واستدعاء الويتر</span>
                          <span className="text-[10px] text-slate-600">زر استدعاء الجرس لطلب الفاتورة أو المساعدة</span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftSettings.enableCallWaiter !== false}
                        onChange={(e) => handleFieldChange('enableCallWaiter', e.target.checked)}
                        className="w-4 h-4 text-indigo-600 rounded"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Card 2: Interactive Tables List & Direct Links */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-indigo-600" />
                    <div>
                      <h4 className="font-black text-xs text-slate-900">طاولات الصالة وروابط المنيو المباشرة:</h4>
                      <span className="text-[11px] text-slate-500">اختر أي طاولة لنسخ الرابط، المعاينة، أو حفظ الـ QR</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={tableSearchTerm}
                      onChange={(e) => setTableSearchTerm(e.target.value)}
                      placeholder="بحث برقم الطاولة..."
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold w-36 focus:bg-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Tables Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
                  {Array.from({ length: draftSettings.totalTables || 15 }, (_, i) => i + 1)
                    .filter((tableNum) => !tableSearchTerm || tableNum.toString().includes(tableSearchTerm.trim()) || `طاولة ${tableNum}`.includes(tableSearchTerm.trim()))
                    .map((tableNum) => {
                      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://garson.app';
                      const path = typeof window !== 'undefined' ? window.location.pathname : '';
                      const directTableUrl = `${origin}${path}?table=طاولة+${tableNum}`;
                      const qrCodeApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(directTableUrl)}&margin=1`;

                      return (
                        <div
                          key={tableNum}
                          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-indigo-50/40 hover:border-indigo-300 transition-all flex flex-col justify-between space-y-2.5 shadow-2xs group"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-indigo-700 flex items-center justify-center font-mono font-black text-xs shadow-2xs group-hover:bg-indigo-600 group-hover:text-white transition">
                                {tableNum}
                              </div>
                              <div>
                                <h5 className="font-black text-xs text-slate-900">طاولة رقم {tableNum}</h5>
                                <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                  جاهزة للطلب
                                </span>
                              </div>
                            </div>

                            <img
                              src={qrCodeApiUrl}
                              alt={`QR طاولة ${tableNum}`}
                              className="w-9 h-9 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
                            />
                          </div>

                          <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-200/60">
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                  navigator.clipboard.writeText(directTableUrl);
                                  showToast(`📋 تم نسخ رابط طاولة رقم (${tableNum}) بنجاح!`);
                                }
                              }}
                              className="flex-1 py-1.5 px-2 bg-white hover:bg-white text-slate-700 border border-slate-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
                              title="نسخ الرابط المباشر"
                            >
                              <Copy className="w-3 h-3 text-slate-500" />
                              <span>نسخ الرابط</span>
                            </button>

                            <a
                              href={directTableUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="py-1.5 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition shadow-2xs"
                              title="معاينة كزبون في نافذة جديدة"
                            >
                              <Eye className="w-3 h-3" />
                              <span>معاينة</span>
                            </a>

                            <a
                              href={qrCodeApiUrl}
                              target="_blank"
                              rel="noreferrer"
                              download={`QR_Table_${tableNum}.png`}
                              className="p-1.5 bg-white hover:bg-white text-slate-600 border border-slate-200 rounded-lg text-[11px] transition shadow-2xs"
                              title="تنزيل رمز الـ QR"
                            >
                              <Download className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

            </div>
          )}
          {activeTab === 'about' && (
            <div className="space-y-4">
              
              {/* Card 1: Vision, Story & Highlight Stats */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-indigo-600" />
                      <span>الرؤية وقصة المطعم والبادجات السريعة</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      تظهر هذه النصوص والعناوين بأعلى كارت الرؤية في صفحة 'عن المطعم' بالمنيو.
                    </p>
                  </div>
                  <span className="text-[10px] bg-amber-50 text-amber-700 font-bold px-2.5 py-1 rounded-full border border-amber-200">
                    رؤية المطعم 🌟
                  </span>
                </div>

                <div className="space-y-4">
                  {/* Vision Header & Accent Title */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        عنوان شارة الرؤية 🏷️
                      </label>
                      <input
                        type="text"
                        value={draftSettings.aboutVisionLabel || ''}
                        onChange={(e) => handleFieldChange('aboutVisionLabel', e.target.value)}
                        placeholder="عن المطعم والرؤية"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        العنوان الرئيسي للرؤية 👑
                      </label>
                      <input
                        type="text"
                        value={draftSettings.aboutTitle || ''}
                        onChange={(e) => handleFieldChange('aboutTitle', e.target.value)}
                        placeholder="بيئة مستوحاة من دفء البيوت"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        النص المائل المميز للعنوان ✨
                      </label>
                      <input
                        type="text"
                        value={draftSettings.aboutTitleAccent || ''}
                        onChange={(e) => handleFieldChange('aboutTitleAccent', e.target.value)}
                        placeholder="بلمسة عصرية راقية"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                      />
                    </div>
                  </div>

                  {/* About Description / Story */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      قصة المطعم والوصف التعريفي (About Story) 📖
                    </label>
                    <textarea
                      rows={3}
                      value={draftSettings.aboutStory || draftSettings.description || ''}
                      onChange={(e) => {
                        handleFieldChange('aboutStory', e.target.value);
                        handleFieldChange('description', e.target.value);
                      }}
                      placeholder="في مطعمنا، نحن لا نقدم مجرد مكان للجلوس أو الطعام، بل نبتكر مساحة دافئة ومريحة تمنحك شعور الاسترخاء التام. تم تصميم كل تفصيل بعناية فائقة ليعكس روح الضيافة الأصيلة."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition leading-relaxed"
                    />
                  </div>

                  {/* Highlight Stats (2 Boxes) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-white border border-slate-200 rounded-2xl">
                    <div className="space-y-2">
                      <span className="text-[11px] font-black text-slate-700 block">الإحصائية الأولى (يمين):</span>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={draftSettings.aboutStat1Value || ''}
                          onChange={(e) => handleFieldChange('aboutStat1Value', e.target.value)}
                          placeholder="100%"
                          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-black text-center text-amber-600"
                        />
                        <input
                          type="text"
                          value={draftSettings.aboutStat1Label || ''}
                          onChange={(e) => handleFieldChange('aboutStat1Label', e.target.value)}
                          placeholder="أجواء منزلية مريحة"
                          className="col-span-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[11px] font-black text-slate-700 block">الإحصائية الثانية (يسار):</span>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={draftSettings.aboutStat2Value || ''}
                          onChange={(e) => handleFieldChange('aboutStat2Value', e.target.value)}
                          placeholder="VIP"
                          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-black text-center text-amber-600"
                        />
                        <input
                          type="text"
                          value={draftSettings.aboutStat2Label || ''}
                          onChange={(e) => handleFieldChange('aboutStat2Label', e.target.value)}
                          placeholder="خصوصية جليلة للعائلات"
                          className="col-span-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Highlights & Why Choose Us */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Award className="w-4 h-4 text-emerald-600" />
                      <span>كروت مميزات وأجواء المكان</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      الكروت الترويجية التي تشرح للزبائن أجواء المطعم ومميزات الجلسات.
                    </p>
                  </div>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2.5 py-1 rounded-full border border-emerald-200">
                    مميزات المكان 🏡
                  </span>
                </div>

                <div className="space-y-4">
                  {/* Home Feature Card */}
                  <div className="p-3.5 bg-white border border-slate-200 rounded-2xl space-y-2.5">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Home className="w-3.5 h-3.5 text-amber-600" />
                      <span>كارت الأجواء الأصيلة:</span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={draftSettings.aboutFeatureHomeTitle || ''}
                        onChange={(e) => handleFieldChange('aboutFeatureHomeTitle', e.target.value)}
                        placeholder="أجواء منزلية أصيلة"
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                      />
                      <input
                        type="text"
                        value={draftSettings.aboutFeatureHomeDesc || ''}
                        onChange={(e) => handleFieldChange('aboutFeatureHomeDesc', e.target.value)}
                        placeholder="مصممة خصيصاً لتمنحك الراحة النفسية والخصوصية التامة مع عائلتك وأحبائك طوال فترة تواجدكم معنا."
                        className="col-span-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                      />
                    </div>
                  </div>

                  {/* Why Choose Title */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      عنوان قسم المميزات (Why Choose Us Title) 🎯
                    </label>
                    <input
                      type="text"
                      value={draftSettings.aboutWhyChooseTitle || ''}
                      onChange={(e) => handleFieldChange('aboutWhyChooseTitle', e.target.value)}
                      placeholder={`لماذا تختار ${draftSettings.brandName || 'مطعمنا'}؟`}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                    />
                  </div>

                  {/* 2 Feature Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 bg-white border border-slate-200 rounded-2xl space-y-2">
                      <span className="text-[11px] font-black text-slate-800 flex items-center gap-1">
                        <Coffee className="w-3.5 h-3.5 text-amber-600" />
                        <span>الميزة 1:</span>
                      </span>
                      <input
                        type="text"
                        value={draftSettings.aboutFeature1Title || ''}
                        onChange={(e) => handleFieldChange('aboutFeature1Title', e.target.value)}
                        placeholder="جلسات مريحة وفسيحة"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                      />
                      <textarea
                        rows={2}
                        value={draftSettings.aboutFeature1Desc || ''}
                        onChange={(e) => handleFieldChange('aboutFeature1Desc', e.target.value)}
                        placeholder="تصاميم داخلية تمنحك الخصوصية والراحة التامة، سواء للقهوة المفضلة أو اللقاءات العائلية."
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold resize-none leading-relaxed"
                      />
                    </div>

                    <div className="p-3.5 bg-white border border-slate-200 rounded-2xl space-y-2">
                      <span className="text-[11px] font-black text-slate-800 flex items-center gap-1">
                        <Smile className="w-3.5 h-3.5 text-amber-600" />
                        <span>الميزة 2:</span>
                      </span>
                      <input
                        type="text"
                        value={draftSettings.aboutFeature2Title || ''}
                        onChange={(e) => handleFieldChange('aboutFeature2Title', e.target.value)}
                        placeholder="أجواء هادئة للاسترخاء"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                      />
                      <textarea
                        rows={2}
                        value={draftSettings.aboutFeature2Desc || ''}
                        onChange={(e) => handleFieldChange('aboutFeature2Desc', e.target.value)}
                        placeholder="إضاءة دافئة وموسيقى خلفية هادئة تخلق بيئة مثالية للاسترخاء أو لقاءات العمل."
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold resize-none leading-relaxed"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2.5: About Restaurant Photo Gallery (جولة مصورة) */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Camera className="w-4 h-4 text-indigo-600" />
                      <span>معرض الصور الترويجي (جولة مصورة بالمنيو)</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      رفع الصور الثلاثة التي تظهر في قسم "جولة مصورة في أرجاء مطعمنا" بالمنيو لتعكس هوية وجمال المكان.
                    </p>
                  </div>
                  <span className="text-[10px] bg-purple-50 text-purple-700 font-bold px-2.5 py-1 rounded-full border border-purple-200">
                    معرض الصور 📸
                  </span>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-3 bg-white border border-slate-200 rounded-2xl">
                      <ImageUploader
                        label="الصورة الأولى (جلسات المطعم):"
                        type="banner"
                        value={draftSettings.aboutGalleryImg1 || ''}
                        onChange={(url) => handleFieldChange('aboutGalleryImg1', url)}
                        placeholder="رابط الصورة أو اختر ملف"
                        hint="جلسات هادئة وإضاءة دافئة"
                      />
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-2xl">
                      <ImageUploader
                        label="الصورة الثانية (المطبخ / الطهي):"
                        type="banner"
                        value={draftSettings.aboutGalleryImg2 || ''}
                        onChange={(url) => handleFieldChange('aboutGalleryImg2', url)}
                        placeholder="رابط الصورة أو اختر ملف"
                        hint="تحضير الطعام ومستوى النظافة"
                      />
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-2xl">
                      <ImageUploader
                        label="الصورة الثالثة (أطباق مميزة):"
                        type="banner"
                        value={draftSettings.aboutGalleryImg3 || ''}
                        onChange={(url) => handleFieldChange('aboutGalleryImg3', url)}
                        placeholder="رابط الصورة أو اختر ملف"
                        hint="أطباق مميزة وجودة التقديم"
                      />
                    </div>
                  </div>

                  {/* Additional App Page Covers & Illustrations */}
                  <div className="border-t border-slate-100 pt-4">
                    <h4 className="font-extrabold text-xs text-slate-800 mb-3 flex items-center gap-1.5">
                      <span>🖼️</span>
                      <span>غلاف وتصميم الصفحات الأخرى بالمنيو (العروض والسلة)</span>
                    </h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-3 bg-white border border-slate-200 rounded-2xl">
                        <ImageUploader
                          label="غلاف أعلى قسم 'عن المطعم' ℹ️:"
                          type="banner"
                          value={draftSettings.aboutHeaderImg || ''}
                          onChange={(url) => handleFieldChange('aboutHeaderImg', url)}
                          placeholder="رابط غلاف قسم عن المطعم"
                          hint="يظهر أعلى صفحة معلومات المطعم"
                        />
                      </div>

                      <div className="p-3 bg-white border border-slate-200 rounded-2xl">
                        <ImageUploader
                          label="غلاف أعلى قسم 'العروض الخاصة' 🎁:"
                          type="banner"
                          value={draftSettings.offersHeaderImg || ''}
                          onChange={(url) => handleFieldChange('offersHeaderImg', url)}
                          placeholder="رابط غلاف العروض"
                          hint="يظهر أعلى صفحة العروض والخصومات"
                        />
                      </div>

                      <div className="p-3 bg-white border border-slate-200 rounded-2xl">
                        <ImageUploader
                          label="خلفية / صورة السلة الفارغة 🛒:"
                          type="banner"
                          value={draftSettings.cartEmptyImg || ''}
                          onChange={(url) => handleFieldChange('cartEmptyImg', url)}
                          placeholder="رابط صورة السلة الفارغة"
                          hint="تظهر للزبون عندما تكون سلة المشتريات فارغة"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Contact Info, Location & Working Hours */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-rose-600" />
                      <span>بيانات الاتصال والموقع وأوقات العمل</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      تتيح للزبائن حجز الطاولات والوصول المباشر للمطعم عبر الخرائط أو الاتصال.
                    </p>
                  </div>
                  <span className="text-[10px] bg-rose-50 text-rose-700 font-bold px-2.5 py-1 rounded-full border border-rose-200">
                    العنوان والاتصال 📍
                  </span>
                </div>

                <div className="space-y-4">
                  {/* Address & Google Maps */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-600" />
                        <span>عنوان المطعم والموقع 📍</span>
                      </label>
                      <input
                        type="text"
                        value={draftSettings.address || ''}
                        onChange={(e) => handleFieldChange('address', e.target.value)}
                        placeholder="تركيا - إسطنبول - الفاتح"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                        <Navigation className="w-3.5 h-3.5 text-slate-600" />
                        <span>رابط خرائط جوجل (Google Maps URL) 🗺️</span>
                      </label>
                      <input
                        type="url"
                        value={draftSettings.googleMapsUrl || ''}
                        onChange={(e) => handleFieldChange('googleMapsUrl', e.target.value)}
                        placeholder="https://maps.google.com/..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition text-left dir-ltr"
                      />
                    </div>
                  </div>

                  {/* Phones & Hours */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-600" />
                        <span>هاتف الحجوزات والطلبات 📞</span>
                      </label>
                      <input
                        type="text"
                        value={draftSettings.phone || ''}
                        onChange={(e) => handleFieldChange('phone', e.target.value)}
                        placeholder="+90 555 123 45 67"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition text-left dir-ltr"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-emerald-500" />
                        <span>هاتف خدمة التوصيل السريع 🛵</span>
                      </label>
                      <input
                        type="text"
                        value={draftSettings.deliveryPhone || ''}
                        onChange={(e) => handleFieldChange('deliveryPhone', e.target.value)}
                        placeholder="+90 555 987 65 43"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition text-left dir-ltr"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-600" />
                        <span>ساعات وأوقات العمل ⏰</span>
                      </label>
                      <input
                        type="text"
                        value={draftSettings.workingHours || ''}
                        onChange={(e) => handleFieldChange('workingHours', e.target.value)}
                        placeholder="يومياً من 10:00 صباحاً حتى 12:00 منتصف الليل"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                      />
                    </div>
                  </div>

                  {/* Secondary Phone & WhatsApp */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-amber-500" />
                        <span>رقم هاتف إضافي للمطعم (اختياري) 📱</span>
                      </label>
                      <input
                        type="text"
                        value={draftSettings.secondaryPhone || ''}
                        onChange={(e) => handleFieldChange('secondaryPhone', e.target.value)}
                        placeholder="+90 212 555 00 00"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition text-left dir-ltr"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />
                        <span>رقم الواتساب للطلبات المباشرة (WhatsApp) 💬</span>
                      </label>
                      <input
                        type="text"
                        value={draftSettings.whatsappNumber || ''}
                        onChange={(e) => handleFieldChange('whatsappNumber', e.target.value)}
                        placeholder="+905551234567"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition text-left dir-ltr"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 4: Customer Wi-Fi Settings */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wifi className="w-4 h-4 text-indigo-600" />
                    <div>
                      <h3 className="font-black text-sm text-slate-900">شبكة واي فاي الزبائن (Wi-Fi QR) 📶</h3>
                      <p className="text-xs text-slate-500 mt-0.5">تتيح للزبائن الاتصال السريع بالإنترنت ونسخ كلمة السر بلمسة واحدة.</p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      checked={draftSettings.enableWifiSharing !== false}
                      onChange={(e) => handleFieldChange('enableWifiSharing', e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                    <span className="text-xs font-bold text-slate-700">تفعيل كارت الواي فاي</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">اسم الشبكة (SSID)</label>
                    <input
                      type="text"
                      value={draftSettings.wifiName || ''}
                      onChange={(e) => handleFieldChange('wifiName', e.target.value)}
                      placeholder="MenuPro_Guest"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">كلمة مرور الواي فاي</label>
                    <input
                      type="text"
                      value={draftSettings.wifiPassword || ''}
                      onChange={(e) => handleFieldChange('wifiPassword', e.target.value)}
                      placeholder="MenuPro#2026"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-white text-left dir-ltr"
                    />
                  </div>
                </div>
              </div>

              {/* Card 5: Social Media & Online Presence */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-purple-600" />
                    <div>
                      <h3 className="font-black text-sm text-slate-900">روابط وقنوات التواصل الاجتماعي</h3>
                      <p className="text-xs text-slate-500 mt-0.5">تظهر بأيقونات أنيقة في أسفل صفحة 'عن المطعم' وبالفوتر.</p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      checked={draftSettings.enableSocialLinks !== false}
                      onChange={(e) => handleFieldChange('enableSocialLinks', e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                    <span className="text-xs font-bold text-slate-700">تفعيل روابط السوشيال</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <Instagram className="w-3.5 h-3.5 text-pink-600" />
                      <span>انستغرام (Instagram)</span>
                    </label>
                    <input
                      type="text"
                      value={draftSettings.instagram || ''}
                      onChange={(e) => handleFieldChange('instagram', e.target.value)}
                      placeholder="@restaurant_name"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white text-left dir-ltr"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <span>🎵</span>
                      <span>تيك توك (TikTok)</span>
                    </label>
                    <input
                      type="text"
                      value={draftSettings.tiktok || ''}
                      onChange={(e) => handleFieldChange('tiktok', e.target.value)}
                      placeholder="@restaurant_tiktok"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white text-left dir-ltr"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <Facebook className="w-3.5 h-3.5 text-blue-600" />
                      <span>فيسبوك (Facebook)</span>
                    </label>
                    <input
                      type="text"
                      value={draftSettings.facebook || ''}
                      onChange={(e) => handleFieldChange('facebook', e.target.value)}
                      placeholder="restaurant.page"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white text-left dir-ltr"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <span>👻</span>
                      <span>سناب شات (Snapchat)</span>
                    </label>
                    <input
                      type="text"
                      value={draftSettings.snapchat || ''}
                      onChange={(e) => handleFieldChange('snapchat', e.target.value)}
                      placeholder="restaurant_snap"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white text-left dir-ltr"
                    />
                  </div>
                </div>

                {/* Custom Social Link */}
                <div className="p-3 bg-white border border-slate-200 rounded-2xl">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">عنوان الرابط الإضافي (Label)</label>
                      <input
                        type="text"
                        value={draftSettings.customSocialLabel || ''}
                        onChange={(e) => handleFieldChange('customSocialLabel', e.target.value)}
                        placeholder="قناتنا على تيليجرام / يوتيوب"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">الرابط المخصص (URL)</label>
                      <input
                        type="url"
                        value={draftSettings.customSocialUrl || ''}
                        onChange={(e) => handleFieldChange('customSocialUrl', e.target.value)}
                        placeholder="https://t.me/..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-white text-left dir-ltr"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 6: Customer Reviews & Footer Closing Note */}
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                      <span>تقييمات الزوار ونبذة الفوتر الترحيبية</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      التحكم بقسم تقييمات الزوار والنص الترحيبي الختامي في أسفل الفوتر.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      checked={draftSettings.enableCustomerReviews !== false}
                      onChange={(e) => handleFieldChange('enableCustomerReviews', e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                    <span className="text-xs font-bold text-slate-700">تفعيل تقييمات الزبائن ⭐</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    العبارة الترحيبية الختامية في الفوتر 📜
                  </label>
                  <input
                    type="text"
                    value={draftSettings.aboutFooterDesc || ''}
                    onChange={(e) => handleFieldChange('aboutFooterDesc', e.target.value)}
                    placeholder="بيتك الثاني لكل الأوقات الدافئة واللقاءات المميزة. نتشرف دائماً بزيارتكم واستقبالكم."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition"
                  />
                </div>
              </div>

            </div>
          )}

          {/* TAB CONTENT 4: COLORS & THEME CUSTOMIZATION (Colors & Theme) */}
          {activeTab === 'custom-colors' && (
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                    <Palette className="w-5 h-5 text-emerald-600" />
                    <span>تخصيص ألوان المنيو والنظام (Colors & Theme)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تأثير فورى على خلفية صفحة المنيو للزبائن، ألوان الكروت، وأزرار الطلب والإضافة.
                  </p>
                </div>
                <span className="text-[10px] font-black bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full border border-emerald-200 shrink-0">
                  تغيير مباشر 🎨
                </span>
              </div>

              <div className="space-y-4">
                {/* Color Pickers Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Primary Theme Color */}
                  <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="block text-xs font-bold text-slate-800">اللون الأساسي للبراند 🎨</span>
                      <span className="text-[10px] text-slate-600 font-mono">{draftSettings.themeColor || '#eab308'}</span>
                    </div>
                    <input
                      type="color"
                      value={draftSettings.themeColor || '#eab308'}
                      onChange={(e) => handleThemeColorChange('primaryColor', e.target.value)}
                      className="w-9 h-9 rounded-xl border-2 border-white shadow-xs cursor-pointer p-0.5 bg-transparent"
                    />
                  </div>

                  {/* Background Color */}
                  <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="block text-xs font-bold text-slate-800">لون خلفية المنيو 🌌</span>
                      <span className="text-[10px] text-slate-600 font-mono">{draftSettings.aiThemeConfig?.backgroundColor || '#ffffff'}</span>
                    </div>
                    <input
                      type="color"
                      value={draftSettings.aiThemeConfig?.backgroundColor || '#ffffff'}
                      onChange={(e) => handleThemeColorChange('backgroundColor', e.target.value)}
                      className="w-9 h-9 rounded-xl border-2 border-white shadow-xs cursor-pointer p-0.5 bg-transparent"
                    />
                  </div>

                  {/* Card Background Color */}
                  <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="block text-xs font-bold text-slate-800">لون خلفية كروت الأطباق 🍱</span>
                      <span className="text-[10px] text-slate-600 font-mono">{draftSettings.cardBgColor || '#ffffff'}</span>
                    </div>
                    <input
                      type="color"
                      value={draftSettings.cardBgColor || '#ffffff'}
                      onChange={(e) => handleThemeColorChange('cardBgColor', e.target.value)}
                      className="w-9 h-9 rounded-xl border-2 border-white shadow-xs cursor-pointer p-0.5 bg-transparent"
                    />
                  </div>

                  {/* Text Color */}
                  <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="block text-xs font-bold text-slate-800">لون النصوص والعناوين ✍️</span>
                      <span className="text-[10px] text-slate-600 font-mono">{draftSettings.textColor || '#f8fafc'}</span>
                    </div>
                    <input
                      type="color"
                      value={draftSettings.textColor || '#f8fafc'}
                      onChange={(e) => handleThemeColorChange('textColor', e.target.value)}
                      className="w-9 h-9 rounded-xl border-2 border-white shadow-xs cursor-pointer p-0.5 bg-transparent"
                    />
                  </div>
                </div>

                {/* Border Radius Options */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    استدارة حواف الكروت والأزرار (Border Radius) 🔲
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { id: 'rounded-none', label: 'مستقيمة 0px' },
                      { id: 'rounded-xl', label: 'كلاسيكي 12px' },
                      { id: 'rounded-2xl', label: 'ناعم 16px' },
                      { id: 'rounded-3xl', label: 'دائري 24px' },
                    ].map((radius) => (
                      <button
                        key={radius.id}
                        type="button"
                        onClick={() => handleFieldChange('borderRadius', radius.id)}
                        className={`py-2 px-2.5 text-xs font-black rounded-xl border transition cursor-pointer text-center ${
                          (draftSettings.borderRadius || 'rounded-2xl') === radius.id
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                        }`}
                      >
                        {radius.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Family Selection */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    نوع الخط العربي (Typography Font) 🖋️
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {[
                      { id: 'cairo', label: 'كايرو (Cairo)' },
                      { id: 'tajawal', label: 'تجوال (Tajawal)' },
                      { id: 'almarai', label: 'المراعي (Almarai)' },
                      { id: 'alexandria', label: 'الإسكندرية' },
                      { id: 'amiri', label: 'أميري (Amiri)' },
                    ].map((font) => (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => handleFieldChange('fontFamily', font.id as MenuFontFamily)}
                        className={`py-2 px-2 text-xs font-bold rounded-xl border transition cursor-pointer text-center truncate ${
                          (draftSettings.fontFamily || 'cairo') === font.id
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-black'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                        }`}
                      >
                        {font.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT 5: CUSTOM HTML / CSS EXTRACTION (استخراج كود HTML مخصص) */}
          {activeTab === 'custom-html' && (
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                    <FileCode className="w-5 h-5 text-indigo-600" />
                    <span>لصق واستخراج تصميم من كود HTML مخصص</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    التقاط قيم المظهر والألوان وتنسيقات CSS وتطبيقها مباشرة فوق منتجات مطعمك الحالية.
                  </p>
                </div>
                <span className="text-[10px] font-black bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full border border-indigo-200 shrink-0">
                  استخراج ذكي 🪄
                </span>
              </div>

              {/* Data Safety Notice */}
              <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-2xl flex items-start gap-2.5 text-xs text-emerald-950 leading-relaxed">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-black block text-emerald-900 mb-0.5">
                    🛡️ حماية وسلامة بيانات المنتجات 100%:
                  </span>
                  <span>
                    هذه الميزة تستخرج <strong>فقط قيم التصميم</strong> (الألوان، الخطوط، استدارة الحواف، وأكواد الـ CSS) وتطبّقها فوق بيانات مطعمك وأطباقك وأسعارك الأصلية الموجودة في قاعدة البيانات — <strong>بدون أي حذف أو استبدال لأي منتج أو سعر أو صورة فعلية</strong>.
                  </span>
                </div>
              </div>

              {/* File Upload or Paste Option */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="block text-xs font-black text-slate-800 flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-indigo-600" />
                    <span>رفع ملف تصميم HTML أو لصق الكود:</span>
                  </label>
                  
                  {/* File Upload Input */}
                  <label className="px-3.5 py-1.5 bg-white border border-indigo-200 hover:border-indigo-400 text-indigo-700 hover:text-indigo-800 text-xs font-black rounded-xl shadow-2xs transition cursor-pointer flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    <span>رفع ملف HTML من جهازك 📁</span>
                    <input 
                      type="file" 
                      accept=".html,.htm,.txt" 
                      onChange={handleHtmlFileUpload} 
                      className="hidden" 
                    />
                  </label>
                </div>

                <textarea
                  rows={6}
                  value={htmlCodeInput}
                  onChange={(e) => setHtmlCodeInput(e.target.value)}
                  placeholder={`<style>\n  :root {\n    --primary: #7E341B;\n    --background: #FAF6F0;\n    --card-bg: #FFFFFF;\n    --text-color: #1E1611;\n  }\n  body { font-family: 'cairo', sans-serif; }\n  .dish-card { border-radius: 20px; }\n</style>`}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 font-mono text-xs bg-white text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition text-left dir-ltr leading-relaxed"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleExtractAndApplyHtml(htmlCodeInput)}
                  className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-black text-xs rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>استخراج وتطبيق التصميم على المعاينة ✨</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const sample = `<style>\n  :root {\n    --primary: #7E341B;\n    --background: #FAF6F0;\n    --card: #FFFFFF;\n    --text: #1E1611;\n  }\n  body { font-family: 'cairo'; }\n  .card { border-radius: 20px; }\n</style>`;
                    setHtmlCodeInput(sample);
                    handleExtractAndApplyHtml(sample);
                  }}
                  className="px-3.5 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition cursor-pointer"
                >
                  📝 تجربة كود نموذج فاخر (تراثي)
                </button>

                {htmlCodeInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setHtmlCodeInput('');
                      setExtractedSummary(null);
                    }}
                    className="px-3 py-2 text-rose-600 hover:bg-rose-50 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    مسح الكود
                  </button>
                )}
              </div>

              {/* Extracted Summary Card */}
              {extractedSummary && (
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>القيم المستخرجة بنجاح (معاينة حية فورية):</span>
                    </span>
                    <span className="text-[10px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                      تم التطبيق على مسودة المحاكي 📱
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {extractedSummary.primaryColor && (
                      <div className="p-2 bg-white rounded-xl border border-slate-200 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: extractedSummary.primaryColor }} />
                        <div>
                          <span className="block text-[10px] text-slate-600">اللون الأساسي</span>
                          <span className="font-mono font-black text-[11px]">{extractedSummary.primaryColor}</span>
                        </div>
                      </div>
                    )}
                    {extractedSummary.backgroundColor && (
                      <div className="p-2 bg-white rounded-xl border border-slate-200 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: extractedSummary.backgroundColor }} />
                        <div>
                          <span className="block text-[10px] text-slate-600">لون الخلفية</span>
                          <span className="font-mono font-black text-[11px]">{extractedSummary.backgroundColor}</span>
                        </div>
                      </div>
                    )}
                    {extractedSummary.cardBgColor && (
                      <div className="p-2 bg-white rounded-xl border border-slate-200 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: extractedSummary.cardBgColor }} />
                        <div>
                          <span className="block text-[10px] text-slate-600">لون الكروت</span>
                          <span className="font-mono font-black text-[11px]">{extractedSummary.cardBgColor}</span>
                        </div>
                      </div>
                    )}
                    {extractedSummary.textColor && (
                      <div className="p-2 bg-white rounded-xl border border-slate-200 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: extractedSummary.textColor }} />
                        <div>
                          <span className="block text-[10px] text-slate-600">لون النص</span>
                          <span className="font-mono font-black text-[11px]">{extractedSummary.textColor}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* EXPLICIT SAVE & PUBLISH DESIGN CONTROL BAR (زر حفظ ونشر التصميم الصريح) */}
          <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
                  💾
                </div>
                <div>
                  <h4 className="font-black text-sm text-slate-900 flex items-center gap-2">
                    <span>حفظ ونشر التصميم للمنيو الحي</span>
                    {hasUnsavedChanges ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-300 text-[10px] font-black animate-pulse">
                        ⚠️ يوجد تعديلات غير منشورة
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-300 text-[10px] font-black">
                        🟢 التصميم منشور ومحدّث
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    أي تغيير تقوم به يُحفظ كمسودة محلية فورية على هذا المحاكي ولا ينشر للزبائن إلا بعد الضغط على هذا الزر الصريح.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveAndPublish}
                  disabled={isSaving}
                  className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm rounded-2xl shadow-sm transition flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                  title="نشر التصميم والألوان للزبائن فوراً"
                >
                  <Save className={`w-4 h-4 ${isSaving ? 'animate-spin' : ''}`} />
                  <span>{isSaving ? 'جارٍ الحفظ والنشر...' : 'حفظ ونشر التصميم 🚀'}</span>
                </button>

                {hasUnsavedChanges && (
                  <button
                    type="button"
                    onClick={handleDiscardChanges}
                    className="px-4 py-3 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 transition flex items-center gap-1.5 cursor-pointer"
                    title="إلغاء التعديلات غير المحفوظة واستعادة التصميم المنشور"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>تراجع واستعادة الأصلي 🔄</span>
                  </button>
                )}
              </div>

              <span className="text-[11px] text-slate-500">
                {hasUnsavedChanges ? 'اضغط "حفظ ونشر" لاعتماد التعديلات' : 'كل التعديلات محفوظة ومنشورة بنجاح'}
              </span>
            </div>
          </div>

        </div>

        {/* PANEL 2: LIVE SMARTPHONE MOCKUP (Col 5 on Desktop - Sticky) */}
        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm flex flex-col items-center">
            
            {/* Top Bar of Preview */}
            <div className="w-full flex items-center justify-between gap-2 pb-3 mb-2 border-b border-slate-100 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping inline-block" />
                <span className="font-black text-slate-800 text-xs">
                  محاكي الجوال اللحظي 📱
                </span>
              </div>
              <span className="text-[10px] text-slate-600 font-bold bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                مطابق 100% للزبائن
              </span>
            </div>

            {/* Live Interactive Phone Frame */}
            <div className="w-full flex justify-center overflow-hidden py-1">
              <LiveMenuPreview
                siteSettings={draftSettings}
                menuItems={menuItems}
                categories={categories}
                offers={offers}
                orders={orders}
                reviews={reviews}
                hideHeaderControls={false}
                compactMode={false}
              />
            </div>

            {/* Bottom Tip for Owner */}
            <div className="w-full pt-3 mt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-600">
              <span>💡 التعديلات تظهر فوراً في المحاكي</span>
              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={handleSaveAndPublish}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] rounded-lg transition cursor-pointer"
                >
                  نشر التصميم الآن 🚀
                </button>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
