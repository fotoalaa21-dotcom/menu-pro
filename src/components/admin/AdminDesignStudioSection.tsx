import React, { useState, useEffect } from 'react';
import { authorizedFetch } from '../../lib/firebase';
import { SiteSettings, MenuItem, Category, SpecialOffer, MenuLayoutStyle, MenuFontFamily, MenuCardStyle, Order, CustomerReview } from '../../types';
import { 
  Palette, Type, LayoutGrid, Box, Code2, 
  CheckCircle2, Globe, Check, FileCode, Copy, Trash2, Sparkles, ExternalLink,
  PanelLeftClose, PanelLeftOpen, RefreshCw, Lock, Store, Upload, Image as ImageIcon, Building2, Monitor
} from 'lucide-react';

import { LiveMenuPreview } from '../LiveMenuPreview';
import { LiveVisualStudioModal } from './LiveVisualStudioModal';
import { processAndUploadImage, applyImageFallback, FALLBACK_LOGO_IMAGE, FALLBACK_RESTAURANT_COVER } from '../../utils/imageUpload';
import { showAppToast } from '../../utils/uiFeedback';

interface AdminDesignStudioSectionProps {
  siteSettings: SiteSettings;
  menuItems: MenuItem[];
  categories: Category[];
  offers: SpecialOffer[];
  orders?: Order[];
  reviews?: CustomerReview[];
  onUpdateSiteSettings: (settings: SiteSettings) => void;
  isSuperAdmin?: boolean;
  initialTab?: 'identity' | 'themes' | 'typography' | 'layout' | 'cards' | 'custom-css' | 'custom-html' | 'domain-upgrade';
}

import { SAMPLE_HTML_TEMPLATES } from '../../data/htmlTemplates';
export { SAMPLE_HTML_TEMPLATES };

export const AdminDesignStudioSection: React.FC<AdminDesignStudioSectionProps> = ({
  siteSettings,
  menuItems,
  categories,
  offers,
  orders = [],
  reviews = [],
  onUpdateSiteSettings,
  isSuperAdmin = false,
  initialTab = 'themes',
}) => {
  const isMasterUser = Boolean(isSuperAdmin);

  const [activeTab, setActiveTab] = useState<'identity' | 'themes' | 'typography' | 'layout' | 'cards' | 'custom-css' | 'custom-html' | 'domain-upgrade'>(initialTab || 'identity');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [isStudioBarExpanded, setIsStudioBarExpanded] = useState<boolean>(false);
  const [aiHtmlPrompt, setAiHtmlPrompt] = useState<string>('');
  const [isGeneratingHtml, setIsGeneratingHtml] = useState<boolean>(false);
  const [isVisualStudioOpen, setIsVisualStudioOpen] = useState<boolean>(false);

  const handleGenerateAiHtml = async () => {
    if (!aiHtmlPrompt.trim()) return;
    setIsGeneratingHtml(true);
    try {
      const res = await authorizedFetch('/api/gemini/generate-custom-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(localSettings.slug || siteSettings.slug ? { tenantSlug: localSettings.slug || siteSettings.slug } : {}),
          userPrompt: aiHtmlPrompt,
          restaurantName: siteSettings.brandName,
          categories,
          menuItems,
        }),
      });
      const data = await res.json();
      if (data.success && data.code) {
        const updated = {
          ...localSettings,
          customHtmlTemplate: data.code,
          customHtmlEnabled: true,
        };
        setLocalSettings(updated);
        handleSaveAll(updated);
        showToast('✨ تم توليد كود الـ HTML المخصص وتفعيله بالكامل بواسطة الذكاء الاصطناعي!');
      } else {
        showAppToast(data.error || 'حدث خطأ أثناء توليد الكود', 'error');
      }
    } catch (err: any) {
      showAppToast('تعذر الاتصال بخدمة الذكاء الاصطناعي: ' + err.message, 'error');
    } finally {
      setIsGeneratingHtml(false);
    }
  };

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    setLocalSettings(prev => ({
      ...siteSettings,
      customHtmlTemplate: siteSettings.customHtmlTemplate !== undefined ? siteSettings.customHtmlTemplate : prev.customHtmlTemplate,
      customHtmlEnabled: siteSettings.customHtmlEnabled !== undefined ? siteSettings.customHtmlEnabled : prev.customHtmlEnabled,
      aiThemeConfig: siteSettings.aiThemeConfig || prev.aiThemeConfig,
      customCss: siteSettings.customCss || prev.customCss || '',
    }));
  }, [siteSettings]);

  // Local state for immediate reactive editing
  const [localSettings, setLocalSettings] = useState<SiteSettings>({
    ...siteSettings,
    customHtmlTemplate: siteSettings.customHtmlTemplate || '',
    customHtmlEnabled: siteSettings.customHtmlEnabled ?? false,
    aiThemeConfig: siteSettings.aiThemeConfig || {
      primaryColor: '#f59e0b',
      secondaryColor: '#ea580c',
      backgroundColor: '#f8fafc',
      cardBgColor: '#ffffff',
      textColor: '#18181b',
      accentGradient: 'from-amber-500 to-amber-500',
      layoutStyle: 'grid',
      fontFamily: 'cairo',
      cardStyle: 'glass',
      borderRadius: '22px',
      customCss: siteSettings.customCss || '',
    },
    customCss: siteSettings.customCss || siteSettings.aiThemeConfig?.customCss || '',
  });

  const activeAiTheme = localSettings.aiThemeConfig || {
    primaryColor: '#f59e0b',
    secondaryColor: '#ea580c',
    backgroundColor: '#f8fafc',
    cardBgColor: '#ffffff',
    textColor: '#18181b',
    accentGradient: 'from-amber-500 to-amber-500',
    layoutStyle: 'grid' as MenuLayoutStyle,
    fontFamily: 'cairo' as MenuFontFamily,
    cardStyle: 'glass' as MenuCardStyle,
    borderRadius: '22px',
    customCss: '',
  };

  const showToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleSaveAll = (updated?: SiteSettings) => {
    const dataToSave = updated || localSettings;
    onUpdateSiteSettings(dataToSave);
    showToast('✨ تم حفظ التصميم والألوان وتطبيقها على منيو الزبائن بنجاح!');
  };

  // 9 Ready-made VIP Themes
  const themePresets = [
    {
      id: 'shaheen-emerald-oval',
      name: '🌿 شاهين الزمردي البيضاوي (Shaheen Emerald Oval)',
      desc: 'التصميم الفاخر المعتمد لكروت بيضاء بيضاوية مع خلفية فاخرة ناصعة وبوتونات كبسولة (مطابق للصورة)',
      primaryColor: '#f59e0b',
      secondaryColor: '#10b981',
      backgroundColor: '#ffffff',
      cardBgColor: '#ffffff',
      textColor: '#18181b',
      accentGradient: 'from-amber-500 to-amber-600',
      cardStyle: 'solid' as MenuCardStyle,
      fontFamily: 'cairo' as MenuFontFamily,
      borderRadius: '38px',
      layoutStyle: 'shaheen_emerald_oval' as MenuLayoutStyle,
    },
    {
      id: 'luxury-gold',
      name: '👑 ملكي أسود وذهبي (Royal Gold)',
      desc: 'للمطاعم الفاخرة، الاستراحات، ومطابخ اللحم والمشاوي الراقية',
      primaryColor: '#f59e0b',
      secondaryColor: '#d97706',
      backgroundColor: '#050811',
      cardBgColor: '#1e293b',
      textColor: '#ffffff',
      accentGradient: 'from-amber-400 to-amber-600',
      cardStyle: 'glass' as MenuCardStyle,
      fontFamily: 'cairo' as MenuFontFamily,
      borderRadius: '22px',
    },
    {
      id: 'modern-emerald',
      name: '🍃 زمردي طبيعي (Emerald Mint)',
      desc: 'للمطابخ الصحية، المشاوي الطبيعية، والسوشي والكافيهات',
      primaryColor: '#10b981',
      secondaryColor: '#059669',
      backgroundColor: '#022c22',
      cardBgColor: '#064e3b',
      textColor: '#ffffff',
      accentGradient: 'from-emerald-400 to-indigo-500',
      cardStyle: 'elevated' as MenuCardStyle,
      fontFamily: 'tajawal' as MenuFontFamily,
      borderRadius: '20px',
    },
    {
      id: 'cyber-ruby',
      name: '🔥 بركان ياقوتي (Ruby Crimson)',
      desc: 'للبرجر، الكرسبي، الفاست فود، والوجبات السريعة الحارة',
      primaryColor: '#ef4444',
      secondaryColor: '#dc2626',
      backgroundColor: '#180305',
      cardBgColor: '#2b070b',
      textColor: '#ffffff',
      accentGradient: 'from-amber-500 to-amber-600',
      cardStyle: 'neon' as MenuCardStyle,
      fontFamily: 'cairo' as MenuFontFamily,
      borderRadius: '24px',
    },
    {
      id: 'classic-clean',
      name: '☀️ كلاسيك ناصع (Clean White)',
      desc: 'منيو مشرق بخلفية بيضاء نظيفة ومريحة للعين',
      primaryColor: '#ea580c',
      secondaryColor: '#c2410c',
      backgroundColor: '#f8fafc',
      cardBgColor: '#ffffff',
      textColor: '#18181b',
      accentGradient: 'from-amber-500 to-amber-500',
      cardStyle: 'bordered' as MenuCardStyle,
      fontFamily: 'almarai' as MenuFontFamily,
      borderRadius: '16px',
    },
    {
      id: 'velvet-purple',
      name: '🔮 مخملي بنفسجي (Velvet Lavender)',
      desc: 'للكافيهات العصرية، محلات الحلويات، والشوكولاتة والوافل',
      primaryColor: '#a855f7',
      secondaryColor: '#9333ea',
      backgroundColor: '#130424',
      cardBgColor: '#240845',
      textColor: '#ffffff',
      accentGradient: 'from-purple-500 to-purple-500',
      cardStyle: 'glass' as MenuCardStyle,
      fontFamily: 'alexandria' as MenuFontFamily,
      borderRadius: '24px',
    },
    {
      id: 'ocean-sapphire',
      name: '🌊 ياقوت أزرق (Deep Ocean)',
      desc: 'للمأكولات البحرية، الأسماك، واللاونجات البحرية',
      primaryColor: '#0284c7',
      secondaryColor: '#0369a1',
      backgroundColor: '#031525',
      cardBgColor: '#072b4a',
      textColor: '#ffffff',
      accentGradient: 'from-indigo-500 to-indigo-600',
      cardStyle: 'glass' as MenuCardStyle,
      fontFamily: 'cairo' as MenuFontFamily,
      borderRadius: '22px',
    },
    {
      id: 'oriental-copper',
      name: '🏺 نحاسي شرقي وتراثي (Oriental Copper)',
      desc: 'للمطاعم الشامية، المقاهي الشرقية، والشاورما والقهوة العربية',
      primaryColor: '#f97316',
      secondaryColor: '#ea580c',
      backgroundColor: '#1c0f05',
      cardBgColor: '#2e190a',
      textColor: '#ffffff',
      accentGradient: 'from-amber-600 to-amber-600',
      cardStyle: 'elevated' as MenuCardStyle,
      fontFamily: 'amiri' as MenuFontFamily,
      borderRadius: '18px',
    },
    {
      id: 'coffee-mocha',
      name: '☕ موكا اسبريسو (Espresso Mocha)',
      desc: 'للمقاهي المختصة، المخابز، ووجبات الإفطار والبرانش',
      primaryColor: '#d97706',
      secondaryColor: '#b45309',
      backgroundColor: '#1f1610',
      cardBgColor: '#33241b',
      textColor: '#ffffff',
      accentGradient: 'from-amber-600 to-amber-600',
      cardStyle: 'solid' as MenuCardStyle,
      fontFamily: 'tajawal' as MenuFontFamily,
      borderRadius: '20px',
    },
  ];

  const applyPreset = (preset: typeof themePresets[0]) => {
    const updated: SiteSettings = {
      ...localSettings,
      themeColor: preset.primaryColor,
      cardBgColor: preset.cardBgColor,
      textColor: preset.textColor,
      themeMode: preset.backgroundColor === '#f8fafc' || preset.backgroundColor === '#ffffff' ? 'light' : 'dark',
      aiThemeConfig: {
        ...activeAiTheme,
        themeName: preset.name,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        backgroundColor: preset.backgroundColor,
        cardBgColor: preset.cardBgColor,
        textColor: preset.textColor,
        accentGradient: preset.accentGradient,
        cardStyle: preset.cardStyle,
        fontFamily: preset.fontFamily,
        borderRadius: preset.borderRadius,
        layoutStyle: (preset as any).layoutStyle || activeAiTheme.layoutStyle || 'grid',
      },
    };
    setLocalSettings(updated);
    handleSaveAll(updated);
  };

  return (
    <div className="space-y-6 dir-rtl font-cairo animate-fadeIn">
      
      {/* Toast Notification */}
      {saveToast && (
        <div className="fixed bottom-6 left-6 z-50 bg-white text-amber-300 px-5 py-3 rounded-2xl border-2 border-amber-500/80 shadow-2xl flex items-center gap-2.5 font-black text-xs animate-bounce">
          <CheckCircle2 className="w-5 h-5 text-amber-400" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* Header Banner (Strict Luxury Purple Palette #5A2D82 - No Navy/Black) */}
      <div className="bg-gradient-to-r from-[#5A2D82] via-[#4a226d] to-[#3a1858] text-white p-6 rounded-3xl border border-purple-400/30 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="p-1.5 bg-amber-400/20 text-amber-300 border border-amber-400/40 rounded-xl text-lg">🎨</span>
            <h1 className="text-xl font-black text-white">استوديو التصميم والألوان الحية (Live Design Studio & Theme)</h1>
            {isMasterUser ? (
              <span className="bg-amber-400 text-slate-950 font-black text-[10px] px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                <span>👑 صلاحية الماستر الكاملة</span>
              </span>
            ) : (
              <span className="bg-purple-800/80 text-purple-200 font-bold text-[10px] px-2.5 py-0.5 rounded-full border border-purple-400/30">
                <span>معاينة حية وتخصيص المنيو</span>
              </span>
            )}
          </div>
          <p className="text-xs text-purple-100 mt-1 max-w-2xl">
            تحكم شامل في هوية المنيو، الثيمات الملكية، الخطوط، زوايا الكروت، وحقن أكواد الـ CSS المخصصة وربط الدومينات الفرعية مع معاينة لحظية على الهاتف.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsVisualStudioOpen(true)}
            className="px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-amber-300/50 font-black text-xs rounded-xl shadow-md transition transform active:scale-95 flex items-center gap-1.5 cursor-pointer"
          >
            <Monitor className="w-4 h-4 text-amber-300" />
            <span>المحرر المرئي الحي</span>
          </button>
          <button
            type="button"
            onClick={() => handleSaveAll()}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-lg transition transform active:scale-95 flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>حفظ واعتماد التصميم للمطعم 💾</span>
          </button>
        </div>
      </div>

      {/* Main Studio Grid: Controls with Compact Icon Rail on Right & Phone Preview on Left */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        
        {/* RIGHT COLUMN: CONTROLS with Compact Activity Bar (5 Cols) */}
        <div className="xl:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[640px]">
          
          {/* Top Horizontal Navigation Bar for Studio Options */}
          <div className="bg-gradient-to-r from-[#4a226d] via-[#3a1858] to-[#2a0e42] p-2.5 sm:p-3 border-b border-purple-500/20 text-white select-none">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth pb-1 pt-0.5 px-1">
              {[
                { id: 'identity', label: '🏪 الهوية واللوجو', icon: Store },
                { id: 'themes', label: '🎨 الثيمات الجاهزة', icon: Palette },
                { id: 'typography', label: '🔤 الخطوط والطباعة', icon: Type },
                { id: 'layout', label: '📐 التوزيع والعرض', icon: LayoutGrid },
                { id: 'cards', label: '📦 تصميم الكروت', icon: Box },
                // Master Only Tabs
                ...(isSuperAdmin ? [
                  { id: 'custom-html', label: '📄 قالب HTML مخصص', icon: FileCode, highlight: true, masterOnly: true },
                  { id: 'custom-css', label: '💻 كود خاص CSS', icon: Code2, masterOnly: true },
                  { id: 'domain-upgrade', label: '🌐 الدومين والنطاقات', icon: Globe, masterOnly: true },
                ] : []),
              ].map((tab) => {
                const isSelected = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-3 py-2 rounded-2xl text-xs font-black flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 shadow-lg scale-[1.02] ring-2 ring-amber-300'
                        : tab.highlight
                        ? 'bg-emerald-950/40 text-emerald-300 hover:text-white border border-emerald-500/30'
                        : 'bg-white/10 hover:bg-white/20 text-purple-100 hover:text-white border border-purple-400/20'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-slate-950 stroke-[2.5]' : 'text-amber-300/90'}`} />
                    <span className="whitespace-nowrap">{tab.label}</span>
                    {tab.masterOnly && !isSelected && (
                      <span className="text-[9px] bg-amber-400 text-slate-950 px-1 py-0.5 rounded font-black">👑</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sub Panel Content for Selected Studio Tab */}
          <div className="flex-1 p-5 max-h-[680px] overflow-y-auto space-y-4">

          {/* TAB 0: BRAND IDENTITY & LOGO (الهوية التجارية والشعار والغلاف) */}
          {activeTab === 'identity' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 max-h-[680px] overflow-y-auto pr-1">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Store className="w-5 h-5 text-purple-600" />
                  <span className="text-xs font-black text-slate-900">هوية المطعم، الشعار وغلاف رأس المنيو 🏪</span>
                </div>
                <span className="text-[10px] bg-purple-100 text-purple-700 px-2.5 py-0.5 rounded-full font-bold">تعديل حي وتفاعلي 100%</span>
              </div>

              <div className="space-y-4 text-xs">
                {/* Restaurant Brand Name */}
                <div className="space-y-1">
                  <label className="block text-slate-800 font-extrabold">اسم المطعم / العلامة التجارية (Brand Name):</label>
                  <input
                    type="text"
                    value={localSettings.brandName || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocalSettings(prev => ({ ...prev, brandName: val, restaurantName: val }));
                    }}
                    placeholder="مثال: مطعم وكافيه السلطان"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 focus:bg-white focus:border-purple-500 outline-none transition shadow-2xs"
                  />
                </div>

                {/* Subtitle / Hospitality Tagline */}
                <div className="space-y-1">
                  <label className="block text-slate-800 font-extrabold">عبارة الضيافة / الوصف الفرعي (Tagline / Subtitle):</label>
                  <input
                    type="text"
                    value={localSettings.brandSubtitle || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocalSettings(prev => ({ ...prev, brandSubtitle: val, restaurantTagline: val }));
                    }}
                    placeholder="مثال: نكهات عثمانية ومشاوي طازجة يومياً"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 focus:bg-white focus:border-purple-500 outline-none transition shadow-2xs"
                  />
                </div>

                {/* Restaurant Logo */}
                <div className="space-y-2 p-3.5 rounded-2xl bg-white border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-800 font-extrabold flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-purple-600" />
                      <span>شعار المطعم الرسمي (Logo):</span>
                    </label>
                    {localSettings.logoUrl && (
                      <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">شعار مخصص مفعل ✅</span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-white border-2 border-dashed border-purple-300 flex items-center justify-center p-1 shadow-xs overflow-hidden shrink-0">
                      {localSettings.logoUrl ? (
                        <img
                          src={localSettings.logoUrl}
                          alt="Logo"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain rounded-xl"
                          onError={(e) => applyImageFallback(e, FALLBACK_LOGO_IMAGE)}
                        />
                      ) : (
                        <span className="text-2xl">{localSettings.logoEmoji || '🍽️'}</span>
                      )}
                    </div>

                    <div className="flex-1 space-y-1.5">
                      <input
                        type="text"
                        value={localSettings.logoUrl || ''}
                        onChange={(e) => setLocalSettings(prev => ({ ...prev, logoUrl: e.target.value }))}
                        placeholder="https://... رابط صورة الشعار"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-medium text-slate-800 focus:border-purple-500 outline-none text-[11px]"
                      />

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black rounded-xl cursor-pointer transition active:scale-95 shadow-xs">
                        <Upload className="w-3.5 h-3.5" />
                        <span>رفع شعار جديد من جهازك 📁</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file || !file.type.startsWith('image/')) return;
                            try {
                              const res = await processAndUploadImage(file, {
                                restaurantId: localSettings.slug || '1',
                                customName: 'logo',
                                maxWidth: 512,
                                maxHeight: 512,
                                quality: 0.85,
                                maxDataUrlBytes: 160 * 1024,
                                preserveAlpha: true,
                              });
                              if (res.url) {
                                setLocalSettings(prev => ({ ...prev, logoUrl: res.url }));
                              }
                            } catch (err) {
                              console.warn('Design studio logo upload failed:', err);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Header Cover Image */}
                <div className="space-y-2 p-3.5 rounded-2xl bg-white border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-800 font-extrabold flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-indigo-600" />
                      <span>صورة غلاف رأس المنيو (Header Banner Cover):</span>
                    </label>
                  </div>

                  <div className="space-y-2">
                    {localSettings.coverImgUrl && (
                      <div className="w-full h-24 rounded-2xl overflow-hidden border border-slate-300 relative shadow-inner">
                        <img
                          src={localSettings.coverImgUrl}
                          alt="Header Cover"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)}
                        />
                        <button
                          type="button"
                          onClick={() => setLocalSettings(prev => ({ ...prev, coverImgUrl: '' }))}
                          className="absolute top-2 left-2 p-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition cursor-pointer"
                          title="حذف الغلاف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={localSettings.coverImgUrl || ''}
                        onChange={(e) => setLocalSettings(prev => ({ ...prev, coverImgUrl: e.target.value }))}
                        placeholder="https://... رابط صورة الغلاف الهيدر"
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-medium text-slate-800 focus:border-indigo-500 outline-none text-[11px]"
                      />

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black rounded-xl cursor-pointer transition active:scale-95 shadow-xs shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>رفع غلاف 🖼️</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file || !file.type.startsWith('image/')) return;
                            try {
                              const res = await processAndUploadImage(file, {
                                restaurantId: localSettings.slug || '1',
                                customName: 'header_cover',
                                maxWidth: 1280,
                                maxHeight: 720,
                                quality: 0.8,
                                maxDataUrlBytes: 240 * 1024,
                              });
                              if (res.url) {
                                setLocalSettings(prev => ({ ...prev, coverImgUrl: res.url }));
                              }
                            } catch (err) {
                              console.warn('Header cover upload failed:', err);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Restaurant Bio / About Story */}
                <div className="space-y-1">
                  <label className="block text-slate-800 font-extrabold">قصة ورواية المطعم (About / Story / Bio):</label>
                  <textarea
                    rows={3}
                    value={localSettings.aboutStory || localSettings.bio || ''}
                    onChange={(e) => setLocalSettings(prev => ({ ...prev, aboutStory: e.target.value, bio: e.target.value }))}
                    placeholder="اكتب قصة ونشأة مطعمك، نوع المأكولات وأسرار الجودة للزبائن..."
                    className="w-full bg-white border border-slate-300 rounded-xl p-3 font-medium text-slate-900 focus:bg-white focus:border-purple-500 outline-none transition text-xs leading-relaxed"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleSaveAll()}
                    className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>حفظ واعتماد الهوية والشعار للمنيو 💾</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: 8 VIP THEMES */}
          {activeTab === 'themes' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 max-h-[680px] overflow-y-auto pr-1">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs font-black text-slate-900">اختر ستايل وثيم جاهز للمنيو:</span>
                <span className="text-[11px] font-bold text-amber-600">8 ستايلات VIP 👑</span>
              </div>

              <div className="space-y-2.5">
                {themePresets.map((preset) => {
                  const isCurrent = activeAiTheme.backgroundColor === preset.backgroundColor && activeAiTheme.primaryColor === preset.primaryColor;
                  return (
                    <div
                      key={preset.id}
                      onClick={() => applyPreset(preset)}
                      className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between ${
                        isCurrent
                          ? 'border-amber-500 bg-amber-50/50 shadow-md ring-1 ring-amber-400'
                          : 'border-slate-200 hover:border-slate-300 bg-white/40 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-9 h-9 rounded-xl shadow-inner border border-white/20 flex items-center justify-center shrink-0"
                          style={{ backgroundColor: preset.backgroundColor }}
                        >
                          <div className="w-4 h-4 rounded-full" style={{ backgroundColor: preset.primaryColor }} />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-slate-900">{preset.name}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-0.5">{preset.desc}</p>
                        </div>
                      </div>

                      {isCurrent ? (
                        <span className="text-xs bg-amber-400 text-slate-950 px-2.5 py-1 rounded-xl font-black flex items-center gap-1 shadow-xs">
                          <Check className="w-3.5 h-3.5" />
                          <span>المفعل</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="text-xs text-indigo-600 font-bold hover:underline"
                        >
                          تطبيق ⚡
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Custom Palette Adjusters */}
              <div className="pt-3 border-t space-y-3">
                <span className="text-xs font-black text-slate-900 block">تعديل الألوان يدوياً (مربوطة مباشرة بـ siteSettings):</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {/* Primary Brand Color */}
                  <div className="p-3 bg-white rounded-2xl border border-slate-200 space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">اللون الأساسي للبراند:</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={localSettings.themeColor || activeAiTheme.primaryColor || '#f59e0b'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = {
                            ...localSettings,
                            themeColor: val,
                            aiThemeConfig: { ...activeAiTheme, primaryColor: val, secondaryColor: val }
                          };
                          setLocalSettings(updated);
                          handleSaveAll(updated);
                        }}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0 shadow-inner"
                      />
                      <span className="font-mono text-[11px] text-slate-700 font-bold">{localSettings.themeColor || activeAiTheme.primaryColor || '#f59e0b'}</span>
                    </div>
                  </div>

                  {/* Card Background Color */}
                  <div className="p-3 bg-white rounded-2xl border border-slate-200 space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">لون خلفية كروت الأطباق:</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={localSettings.cardBgColor || activeAiTheme.cardBgColor || '#ffffff'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = {
                            ...localSettings,
                            cardBgColor: val,
                            aiThemeConfig: { ...activeAiTheme, cardBgColor: val }
                          };
                          setLocalSettings(updated);
                          handleSaveAll(updated);
                        }}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0 shadow-inner"
                      />
                      <span className="font-mono text-[11px] text-slate-700 font-bold">{localSettings.cardBgColor || activeAiTheme.cardBgColor || '#ffffff'}</span>
                    </div>
                  </div>

                  {/* Menu Page Background Color */}
                  <div className="p-3 bg-white rounded-2xl border border-slate-200 space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">لون خلفية المنيو:</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={activeAiTheme.backgroundColor || '#ffffff'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const isLight = val === '#f8fafc' || val === '#ffffff';
                          const updated: SiteSettings = {
                            ...localSettings,
                            themeMode: isLight ? 'light' : 'dark',
                            aiThemeConfig: { ...activeAiTheme, backgroundColor: val }
                          };
                          setLocalSettings(updated);
                          handleSaveAll(updated);
                        }}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0 shadow-inner"
                      />
                      <span className="font-mono text-[11px] text-slate-700 font-bold">{activeAiTheme.backgroundColor || '#ffffff'}</span>
                    </div>
                  </div>

                  {/* Text Color */}
                  <div className="p-3 bg-white rounded-2xl border border-slate-200 space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">لون النصوص والعناوين:</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={localSettings.textColor || activeAiTheme.textColor || '#18181b'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = {
                            ...localSettings,
                            textColor: val,
                            aiThemeConfig: { ...activeAiTheme, textColor: val }
                          };
                          setLocalSettings(updated);
                          handleSaveAll(updated);
                        }}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0 shadow-inner"
                      />
                      <span className="font-mono text-[11px] text-slate-700 font-bold">{localSettings.textColor || activeAiTheme.textColor || '#18181b'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: CUSTOM HTML THEME INJECTOR */}
          {activeTab === 'custom-html' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 max-h-[680px] overflow-y-auto pr-1">
              
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <FileCode className="w-4 h-4 text-emerald-600" />
                    <span>رفع / لصق تصميم HTML مخصص (Custom HTML Theme)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    ألصق أي كود HTML/CSS/JS تم إعداده خارجياً لتطبيقه كمنيو رقمي كامل لهذا المطعم.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsVisualStudioOpen(true)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer transition shrink-0"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>فتح المحرر المرئي الحي</span>
                </button>
              </div>

              {/* Master Activation Switch */}
              <div className="p-4 bg-gradient-to-r from-emerald-50 to-indigo-50 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-xs text-emerald-950">تفعيل وضع قالب HTML المخصص أونلاين:</span>
                    {localSettings.customHtmlEnabled && (
                      <span className="bg-emerald-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full">
                        مفعل حالياً ✅
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-emerald-700">
                    عند التفعيل، سيظهر هذا الكود للزبائن عند مسح كود الـ QR أو فتح الرابط بدلاً من القالب التلقائي.
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={localSettings.customHtmlEnabled ?? false}
                    onChange={(e) => {
                      const updated = {
                        ...localSettings,
                        customHtmlEnabled: e.target.checked
                      };
                      setLocalSettings(updated);
                      handleSaveAll(updated);
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* Ready-Made Starter Templates */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>قوالب HTML جاهزة للبدء السريع:</span>
                  </span>
                  <span className="text-[10px] text-slate-600">انقر للتحميل والتعديل</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SAMPLE_HTML_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => {
                        const updated = {
                          ...localSettings,
                          customHtmlTemplate: tmpl.code,
                          customHtmlEnabled: true
                        };
                        setLocalSettings(updated);
                        handleSaveAll(updated);
                        showToast(`✨ تم إدراج ${tmpl.name} وتفعيله بنجاح!`);
                      }}
                      className="p-2.5 bg-white hover:bg-amber-50/60 border border-slate-200 hover:border-amber-400 rounded-xl text-right transition cursor-pointer group flex flex-col justify-between"
                    >
                      <span className="text-xs font-black text-slate-800 group-hover:text-amber-900 block truncate">
                        {tmpl.name}
                      </span>
                      <span className="text-[10px] text-slate-500 mt-1 line-clamp-1">
                        {tmpl.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Gemini AI Custom HTML Generator */}
              <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-950 p-4 rounded-2xl border border-purple-400/40 text-white space-y-3 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
                    <h4 className="text-xs font-black text-amber-300">مساعد الذكاء الاصطناعي (Gemini AI) لتوليد كود المنيو المخصص 🪄</h4>
                  </div>
                  <span className="text-[10px] bg-purple-500/30 text-purple-200 px-2 py-0.5 rounded-full font-bold">توليد تفاعلي ذكي</span>
                </div>
                <p className="text-[11px] text-purple-200/90 leading-relaxed">
                  اكتب وصف التصميم أو النمط الذي تحبه (مثال: "أريد تصميم منيو عثماني فاخر باللونين الأسود والذهبي مع كروت عريضة وأزرار طلب للسلة") وسيقوم Gemini بكتابة الكود وربطه بالمحل مباشرة:
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiHtmlPrompt}
                    onChange={(e) => setAiHtmlPrompt(e.target.value)}
                    placeholder="اطلب أي تصميم مخصص للمنيو من Gemini (مثال: منيو إيطالي فاخر مع كروت زجاجية)..."
                    className="flex-1 bg-white/90 border border-purple-400/40 rounded-xl px-3 py-2 text-xs text-amber-200 placeholder-purple-300/60 outline-none focus:border-amber-400 font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateAiHtml}
                    disabled={isGeneratingHtml || !aiHtmlPrompt.trim()}
                    className="px-4 py-2 bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-xs rounded-xl hover:from-amber-300 disabled:opacity-50 transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {isGeneratingHtml ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                        <span>جاري توليد الكود بالذكاء...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-slate-950" />
                        <span>توليد وتطبيق الكود 🪄</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Code Editor Box */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <div className="flex items-center gap-2">
                    <span>محرر كود الـ HTML / CSS / JS:</span>
                    <span className="text-[10px] font-mono text-slate-600 bg-white px-1.5 py-0.5 rounded">
                      {((localSettings.customHtmlTemplate || '').length / 1024).toFixed(1)} KB
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (localSettings.customHtmlTemplate) {
                          navigator.clipboard.writeText(localSettings.customHtmlTemplate);
                          showToast('📋 تم نسخ كود الـ HTML إلى الحافظة');
                        }
                      }}
                      className="text-indigo-600 hover:text-indigo-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>نسخ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = {
                          ...localSettings,
                          customHtmlTemplate: '',
                          customHtmlEnabled: false
                        };
                        setLocalSettings(updated);
                        handleSaveAll(updated);
                        showToast('🗑️ تم مسح كود الـ HTML');
                      }}
                      className="text-indigo-500 hover:text-indigo-600 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>تفريغ</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={14}
                  value={localSettings.customHtmlTemplate || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const updated = {
                      ...localSettings,
                      customHtmlTemplate: val,
                      customHtmlEnabled: val.trim().length > 0 ? (localSettings.customHtmlEnabled ?? true) : false
                    };
                    setLocalSettings(updated);
                  }}
                  placeholder={`<!-- الصق كود الـ HTML الجاهز الكامل هنا -->\n<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n  <meta charset="UTF-8">\n  <title>Menu</title>\n  <style>\n    body { background: #5A2D82; color: #fff; }\n  </style>\n</head>\n<body>\n  <h1>مطعمنا</h1>\n</body>\n</html>`}
                  className="w-full bg-[#1e082f] border border-purple-400/40 text-emerald-300 p-4 rounded-2xl font-mono text-xs outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 leading-relaxed"
                  dir="ltr"
                  spellCheck={false}
                />
              </div>

              {/* Action Save Button */}
              <button
                type="button"
                onClick={() => handleSaveAll()}
                className="w-full py-3 bg-gradient-to-r from-amber-400 via-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer transform active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4 text-slate-950" />
                <span>حفظ واعتماد كود الـ HTML للمطعم فوراً 🚀</span>
              </button>

            </div>
          )}

          {/* TAB 2: TYPOGRAPHY (5 ARABIC FONTS) */}
          {activeTab === 'typography' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3 max-h-[680px] overflow-y-auto pr-1">
              <span className="text-xs font-black text-slate-900 block border-b pb-2">اختر الخط العربي المفضل للمنيو:</span>
              
              {[
                { id: 'cairo', name: 'خط القاهرة الحيوي (Cairo)', desc: 'خط كلاسيكي متوازن، عصري، وعالي الوضوح لجميع المطاعم' },
                { id: 'tajawal', name: 'خط تجوال العصري (Tajawal)', desc: 'خط شبابي أنيق وسريع القراءة للكافيهات ومحلات البرجر' },
                { id: 'almarai', name: 'خط المراعي المتناسق (Almarai)', desc: 'خط ناعم وخفيف للمنيوهات الصحية والعائلية' },
                { id: 'alexandria', name: 'خط ألكسندريا الفاخر (Alexandria)', desc: 'خط هندسي فخم للمطاعم الراقية واللاونجات' },
                { id: 'amiri', name: 'خط أميري التراثي (Amiri)', desc: 'خط عربي أصيل ذو طابع كلاسيكي للمطابخ الشرقية والمشاوي' },
              ].map((font) => {
                const isCurrent = activeAiTheme.fontFamily === font.id;
                return (
                  <div
                    key={font.id}
                    onClick={() => {
                      const updated = {
                        ...localSettings,
                        aiThemeConfig: { ...activeAiTheme, fontFamily: font.id as MenuFontFamily }
                      };
                      setLocalSettings(updated);
                      handleSaveAll(updated);
                    }}
                    className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between ${
                      isCurrent
                        ? 'border-indigo-600 bg-indigo-50/60 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white/40'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-black text-slate-900">{font.name}</span>
                      <p className="text-[11px] text-slate-500 mt-0.5">{font.desc}</p>
                    </div>
                    {isCurrent && (
                      <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: LAYOUT & GRID */}
          {activeTab === 'layout' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3 max-h-[680px] overflow-y-auto pr-1">
              <span className="text-xs font-black text-slate-900 block border-b pb-2">نمط وهيكل توزيع الأطباق والوجبات:</span>
              
              {[
                { id: 'grid', name: 'شبكة كروت عصرية (Modern Bento Grid)', desc: 'عرض شبكي متناسق سريع التصفح على الموبايل' },
                { id: 'luxury', name: 'مجلة فاخرة عريضة (Luxury Magazine)', desc: 'صور كبيرة بارزة للمطاعم الراقية والوجبات المميزة' },
                { id: 'list', name: 'قائمة كلاسيكية أفقية (Horizontal List)', desc: 'تصميم مريح مع تفاصيل السعر والوصف بجانب الصورة' },
                { id: 'visual', name: 'وجبات سريعة وصور بارزة (Fast Food Visual)', desc: 'كروت ضخمة وعناوين عريضة مع إبراز الصور' },
                { id: 'compact', name: 'قائمة مدمجة وسريعة (Compact Order)', desc: 'عرض مضغوط للأصناف الكثيرة لتسهيل الطلب السريع' },
              ].map((lay) => {
                const isCurrent = activeAiTheme.layoutStyle === lay.id;
                return (
                  <div
                    key={lay.id}
                    onClick={() => {
                      const updated = {
                        ...localSettings,
                        aiThemeConfig: { ...activeAiTheme, layoutStyle: lay.id as MenuLayoutStyle }
                      };
                      setLocalSettings(updated);
                      handleSaveAll(updated);
                    }}
                    className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between ${
                      isCurrent
                        ? 'border-indigo-600 bg-indigo-50/60 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white/40'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-black text-slate-900">{lay.name}</span>
                      <p className="text-[11px] text-slate-500 mt-0.5">{lay.desc}</p>
                    </div>
                    {isCurrent && (
                      <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: CARDS STYLE & BORDER RADIUS */}
          {activeTab === 'cards' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 max-h-[680px] overflow-y-auto pr-1">
              <div>
                <span className="text-xs font-black text-slate-900 block border-b pb-2 mb-3">شكل وسطح كرت الوجبة:</span>
                <div className="space-y-2">
                  {[
                    { id: 'glass', name: 'زجاجي عائم شفاف (Glassmorphism)', desc: 'خلفية زجاجية شفافة مع ضبابية blur عصرية' },
                    { id: 'elevated', name: 'مرتفع بظلال ناعمة (Elevated Shadow)', desc: 'بروز ناعم ثلاثي الأبعاد عن الخلفية' },
                    { id: 'bordered', name: 'إطار خطي أنيق (Bordered Minimal)', desc: 'حدود ناعمة مع خلفية هادئة جداً' },
                    { id: 'neon', name: 'نيون وإضاءة متوهجة (Cyber Glow)', desc: 'إضاءة محيطية ملفتة للأنظار حول كل طبق' },
                    { id: 'solid', name: 'مسطح كلاسيكي (Solid Flat)', desc: 'سطح مصمت نظيف بألوان واضحة' },
                  ].map((c) => {
                    const isCurrent = activeAiTheme.cardStyle === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => {
                          const updated = {
                            ...localSettings,
                            aiThemeConfig: { ...activeAiTheme, cardStyle: c.id as MenuCardStyle }
                          };
                          setLocalSettings(updated);
                          handleSaveAll(updated);
                        }}
                        className={`p-3 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between ${
                          isCurrent
                            ? 'border-indigo-600 bg-indigo-50/60 shadow-sm'
                            : 'border-slate-200 hover:border-slate-300 bg-white/40'
                        }`}
                      >
                        <div>
                          <span className="text-xs font-black text-slate-900">{c.name}</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">{c.desc}</p>
                        </div>
                        {isCurrent && (
                          <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Border Radius */}
              <div className="pt-2 border-t">
                <span className="text-xs font-black text-slate-900 block mb-2">استدارة حواف الكروت (Border Radius):</span>
                <div className="grid grid-cols-4 gap-2 text-xs font-bold text-center">
                  {['8px', '16px', '22px', '30px'].map((rad) => (
                    <button
                      key={rad}
                      onClick={() => {
                        const updated = {
                          ...localSettings,
                          aiThemeConfig: { ...activeAiTheme, borderRadius: rad }
                        };
                        setLocalSettings(updated);
                        handleSaveAll(updated);
                      }}
                      className={`py-2 rounded-xl border transition cursor-pointer ${
                        activeAiTheme.borderRadius === rad
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {rad}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: 👑 CUSTOM CODE & CSS INJECTION (MASTER ONLY) */}
          {activeTab === 'custom-css' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 max-h-[680px] overflow-y-auto pr-1">
              
              <div className="flex items-center justify-between border-b pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="p-1 bg-amber-400/20 text-amber-600 rounded-lg text-sm font-black">👑</span>
                  <span className="text-xs font-black text-slate-900">حقن كود برمجي وتصميم مخصص (Custom CSS & Code):</span>
                </div>
                <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full">
                  صلاحية الماستر 🛡️
                </span>
              </div>

              <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200/80 text-[11px] text-amber-900 leading-relaxed">
                <strong>ملاحظة المشرف العام:</strong> هذا المحرر مخصص لك كمسؤول رئيسي (Master). يمكنك كتابة أي كود CSS مخصص أو تعديل تصميم دقيق للزبون ليتم تطبيقه فوراً على منيو هذا المطعم وحفظه في السحابة.
              </div>

              {/* Ready CSS Presets Shortcuts */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-700 block">نماذج أكواد سريعة وجاهزة للحقن:</span>
                <div className="flex items-center gap-2 flex-wrap text-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      const snippet = `/* كروت بإطار ذهبي متحرك */\n.dish-card {\n  border: 1px solid #f59e0b !important;\n  box-shadow: 0 0 15px rgba(245, 158, 11, 0.2) !important;\n}\n`;
                      const newCss = (activeAiTheme.customCss || '') + '\n' + snippet;
                      const updated = {
                        ...localSettings,
                        customCss: newCss,
                        aiThemeConfig: { ...activeAiTheme, customCss: newCss }
                      };
                      setLocalSettings(updated);
                      handleSaveAll(updated);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-slate-200 text-slate-800 rounded-lg font-bold transition cursor-pointer"
                  >
                    + إطار ذهبي متوهج ✨
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const snippet = `/* أزرار تصنيفات دائرية كبسولية */\n.category-btn {\n  border-radius: 9999px !important;\n  padding-left: 1.25rem !important;\n  padding-right: 1.25rem !important;\n}\n`;
                      const newCss = (activeAiTheme.customCss || '') + '\n' + snippet;
                      const updated = {
                        ...localSettings,
                        customCss: newCss,
                        aiThemeConfig: { ...activeAiTheme, customCss: newCss }
                      };
                      setLocalSettings(updated);
                      handleSaveAll(updated);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-slate-200 text-slate-800 rounded-lg font-bold transition cursor-pointer"
                  >
                    + تصنيفات كبسولية 💊
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const snippet = `/* إخفاء أسعار الوجبات المحددة أو تأثيرات خاصة */\n.dish-price {\n  font-size: 1.1rem !important;\n  color: #10b981 !important;\n}\n`;
                      const newCss = (activeAiTheme.customCss || '') + '\n' + snippet;
                      const updated = {
                        ...localSettings,
                        customCss: newCss,
                        aiThemeConfig: { ...activeAiTheme, customCss: newCss }
                      };
                      setLocalSettings(updated);
                      handleSaveAll(updated);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-slate-200 text-slate-800 rounded-lg font-bold transition cursor-pointer"
                  >
                    + خط الأسعار الزمردي 🟢
                  </button>
                </div>
              </div>

              {/* Code Editor */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-slate-500">CSS Code (Scoped to Restaurant Menu)</span>
                  <button
                    type="button"
                    onClick={() => {
                      const updated = {
                        ...localSettings,
                        customCss: '',
                        aiThemeConfig: { ...activeAiTheme, customCss: '' }
                      };
                      setLocalSettings(updated);
                      handleSaveAll(updated);
                    }}
                    className="text-indigo-500 hover:underline font-bold text-[10px]"
                  >
                    مسح الكود ✕
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={activeAiTheme.customCss || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const updated = {
                      ...localSettings,
                      customCss: val,
                      aiThemeConfig: { ...activeAiTheme, customCss: val }
                    };
                    setLocalSettings(updated);
                  }}
                  placeholder={`/* اكتب أكواد CSS المخصصة هنا وسيتم تطبيقها مباشرة */\n.menu-header {\n  border-bottom: 2px solid #5A2D82;\n}\n.dish-card:hover {\n  transform: translateY(-4px);\n}`}
                  className="w-full bg-[#1e082f] border border-purple-400/40 text-amber-300 p-3.5 rounded-2xl font-mono text-xs outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 leading-relaxed"
                  dir="ltr"
                  spellCheck={false}
                />
              </div>

              <button
                type="button"
                onClick={() => handleSaveAll()}
                className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظ وتطبيق الكود البرمجي فوراً 🚀</span>
              </button>
            </div>
          )}

          {/* TAB 6: 👑 CUSTOM DOMAIN & SUBDOMAIN UPGRADE (MASTER ONLY) */}
          {activeTab === 'domain-upgrade' && (
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 max-h-[680px] overflow-y-auto pr-1">
              
              <div className="flex items-center justify-between border-b pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="p-1 bg-amber-400/20 text-amber-600 rounded-lg text-sm font-black">👑</span>
                  <span className="text-xs font-black text-slate-900">تخصيص الدومين الفرعي والمستقل (Custom Domain VIP):</span>
                </div>
                <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full">
                  ترقية خاصة 🛡️
                </span>
              </div>

              {/* Current Status */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                <span className="text-xs font-bold text-slate-700 block">رابط المطعم الفعلي حالياً:</span>
                <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200 text-xs font-mono">
                  <span className="text-indigo-600 font-bold" dir="ltr">
                    {localSettings.customDomain 
                      ? `https://${localSettings.customDomain}` 
                      : `https://menupro.app/m/${localSettings.restaurantName?.toLowerCase().replace(/\s+/g, '-') || 'restaurant'}`}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                    localSettings.customDomain ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600'
                  }`}>
                    {localSettings.customDomain ? 'دومين مخصص VIP ✅' : 'رابط فرعي مجاني 🌐'}
                  </span>
                </div>
              </div>

              {/* Master Domain Editor Box - Only visible/editable by Master */}
              {isMasterUser ? (
                <div className="p-4 bg-gradient-to-br from-[#4a226d] via-[#3a1858] to-[#2a0e42] text-white rounded-2xl border border-purple-400/40 space-y-3 shadow-lg">
                  <div className="flex items-center gap-2 text-amber-400 font-black text-xs">
                    <Globe className="w-4 h-4" />
                    <span>تعديل وحجز النطاق الفرعي للمطعم (خاص بالإدارة كـ Master):</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] text-purple-200 font-bold block">
                      الدومين المخصص (مثل: menu.alsham.com أو alsham-restaurant.com):
                    </label>
                    <div className="flex items-center bg-[#1e082f] border border-purple-400/60 rounded-xl px-3 py-2 text-xs font-mono">
                      <span className="text-purple-300 ml-1">https://</span>
                      <input
                        type="text"
                        value={localSettings.customDomain || ''}
                        onChange={(e) => {
                          const val = e.target.value.toLowerCase().trim();
                          setLocalSettings(prev => ({ ...prev, customDomain: val }));
                        }}
                        placeholder="menu.restaurant.com"
                        className="w-full bg-transparent text-amber-300 font-bold outline-none"
                      />
                    </div>
                  </div>

                  <p className="text-[10px] text-purple-200 leading-relaxed">
                    🔒 بصفتك الماستر، بمجرد إدخال الدومين وحفظه، يتم تفعيل التوجيه السحابي للمطعم ويتم قفل هذا الخيار عن الزبون العادي ليبقى محصوراً كترقية من إدارتك.
                  </p>

                  <button
                    type="button"
                    onClick={() => handleSaveAll()}
                    className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>حفظ وتثبيت الدومين للمطعم 🌐</span>
                  </button>
                </div>
              ) : (
                /* Locked Notice for Restaurant Clients */
                <div className="p-4 bg-white text-slate-800 rounded-2xl border-2 border-amber-300 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-800 font-black text-xs">
                      <Lock className="w-4 h-4 text-amber-600" />
                      <span>خدمة النطاق الخاص المستقل والوايت ليبل (Custom Domain & VIP) 🔒</span>
                    </div>
                    <span className="bg-amber-50 text-amber-800 border border-amber-300 px-2.5 py-0.5 rounded-full font-black text-[10px]">
                      حصري لإدارة الماستر
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    هذه الميزة محصورة ومُدارة من لوحة الماستر (Menu Pro) حصراً، لضمان استقرار السيرفر وشهادات الأمان SSL والتوجيه السحابي أو توفير استضافة وسيرفر مستقل للعميل عند الرغبة.
                  </p>

                  <a
                    href={`https://wa.me/905551234567?text=${encodeURIComponent(`مرحباً فريق Menu Pro، أرغب بطلب خدمة ربط دومين مخصص واستضافة خاصة باسم مطعمي: (${localSettings.restaurantName || ''})`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-indigo-500 hover:from-emerald-400 hover:to-indigo-400 text-slate-950 font-black text-xs rounded-xl transition shadow-xs"
                  >
                    <span>طلب تفعيل الدومين والاستضافة المستقلة عبر واتساب 📲</span>
                  </a>
                </div>
              )}

              {/* Upgrade Badge Info */}
              <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1 text-xs text-emerald-950">
                <div className="font-black flex items-center gap-1 text-emerald-800">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>حماية SSL وتشفير HTTPS تلقائي</span>
                </div>
                <p className="text-[11px] text-emerald-700">
                  كافة الدومينات المربوطة تحصل على شهادة أمان SSL عالمية وسرعة تحميل فائقة لزبائن المطعم.
                </p>
              </div>

            </div>
          )}

          </div>

        </div>

        {/* LEFT COLUMN: REAL-TIME INTERACTIVE CUSTOMER PREVIEW (7 Cols) */}
        <div className="xl:col-span-7 flex flex-col items-center">
          <LiveMenuPreview
            menuItems={menuItems}
            categories={categories}
            offers={offers}
            orders={orders}
            reviews={reviews}
            siteSettings={localSettings}
            hideHeaderControls={true}
            compactMode={false}
          />
        </div>

      </div>

      <LiveVisualStudioModal
        isOpen={isVisualStudioOpen}
        onClose={() => setIsVisualStudioOpen(false)}
        businessName={localSettings.brandName || 'Menu Pro'}
        tenantSlug={localSettings.slug || 'menu-pro'}
        liveUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/m/qr/${encodeURIComponent(localSettings.slug || 'menu-pro')}`}
        initialHtml={localSettings.customHtmlTemplate || ''}
        initialMode={localSettings.customHtmlTemplate?.trim() ? 'custom-html' : 'react-live'}
        initialPalette={{
          background: activeAiTheme.backgroundColor || '#ffffff',
          text: activeAiTheme.textColor || '#0f172a',
          primary: activeAiTheme.primaryColor || localSettings.themeColor || '#f59e0b',
        }}
        onSaveAndPublish={({ html, enableCustomHtml, palette }) => {
          const updated: SiteSettings = {
            ...localSettings,
            customHtmlTemplate: html,
            customHtmlEnabled: enableCustomHtml ?? (html.trim().length > 0 ? localSettings.customHtmlEnabled : false),
            themeColor: palette?.primary || localSettings.themeColor,
            textColor: palette?.text || localSettings.textColor,
            aiThemeConfig: {
              ...activeAiTheme,
              backgroundColor: palette?.background || activeAiTheme.backgroundColor,
              textColor: palette?.text || activeAiTheme.textColor,
              primaryColor: palette?.primary || activeAiTheme.primaryColor,
            },
          };
          setLocalSettings(updated);
          handleSaveAll(updated);
        }}
      />

    </div>
  );
};
