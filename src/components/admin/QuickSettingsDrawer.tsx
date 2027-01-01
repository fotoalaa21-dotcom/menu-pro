import React, { useState, useEffect } from 'react';
import { SiteSettings } from '../../types';
import { 
  Settings, X, Store, Phone, MapPin, Sparkles, Image, 
  Check, Save, AlertCircle, Smartphone
} from 'lucide-react';
import { SafeImage } from '../SafeImage';
import { applyImageFallback, FALLBACK_RESTAURANT_COVER } from '../../utils/imageUpload';

interface QuickSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  onSave: (updated: SiteSettings) => void;
  showNotification?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const QuickSettingsDrawer: React.FC<QuickSettingsDrawerProps> = ({
  isOpen,
  onClose,
  siteSettings,
  onSave,
  showNotification,
}) => {
  const [formData, setFormData] = useState<Partial<SiteSettings>>({ ...siteSettings });
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFormData({ ...siteSettings });
      setSavedSuccess(false);
    }
  }, [isOpen, siteSettings]);

  if (!isOpen) return null;

  const handleSave = () => {
    setIsSaving(true);
    try {
      const updated: SiteSettings = {
        ...siteSettings,
        brandName: formData.brandName || siteSettings.brandName || '',
        brandSubtitle: formData.brandSubtitle ?? siteSettings.brandSubtitle ?? '',
        logoUrl: formData.logoUrl ?? siteSettings.logoUrl ?? '',
        logoEmoji: formData.logoEmoji ?? siteSettings.logoEmoji ?? '🍽️',
        brandEmoji: formData.brandEmoji ?? siteSettings.brandEmoji ?? '🍔',
        coverImage: formData.coverImage ?? siteSettings.coverImage ?? '',
        coverImgUrl: formData.coverImage ?? siteSettings.coverImgUrl ?? '',
        phone: formData.phone ?? siteSettings.phone ?? '',
        address: formData.address ?? siteSettings.address ?? '',
      };

      onSave(updated);
      setSavedSuccess(true);
      if (showNotification) {
        showNotification('✅ تم حفظ الإعدادات بنجاح', 'success');
      }
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 700);
    } catch (err) {
      if (showNotification) {
        showNotification('حدث خطأ أثناء حفظ الإعدادات', 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const quickTaglines = [
    'أشهى المأكولات والمشاوي الغربية والشرقية 🍖',
    'أطباق محضرة بأجود المكونات الطازجة يومياً 🌿',
    'مذاق أصيل وضيافة لا تُنسى لجميع العائلة 👨‍👩‍👧‍👦',
    'البرجر الطازج والوجبات السريعة المقرمشة 🍔',
    'أفضل أصناف القهوة المختصة والحلويات الفاخرة ☕',
  ];

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="fixed inset-0 bg-white/60 backdrop-blur-xs transition-opacity duration-300 animate-fadeIn"
      />

      {/* Slide-over Drawer Panel */}
      <div className="relative w-full max-w-md bg-white text-slate-900 shadow-2xl flex flex-col h-full z-10 animate-in slide-in-from-left duration-300 border-l border-slate-200">
        
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-amber-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-xs">
              <Settings className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900 flex items-center gap-1.5">
                <span>الإعدادات</span>
                <span className="text-[10px] font-black bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                  سريع ⚡
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                البيانات الأساسية: الاسم، اللوغو، التواصل، الوصف
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body - Scrollable */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 no-scrollbar">
          
          {/* Section 1: Logo & Brand Name */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Store className="w-4 h-4 text-amber-600" />
                <span>الاسم والشعار (Logo)</span>
              </label>
              <span className="text-[10px] text-slate-600 font-semibold">واجهة المطعم</span>
            </div>

            {/* Logo Preview & URL */}
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-white border-2 border-amber-300 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
                <SafeImage
                  src={formData.logoUrl}
                  alt="Logo"
                  className="w-full h-full object-cover"
                  fallbackNode={<span className="text-2xl font-black">{formData.brandEmoji || formData.logoEmoji || '🍔'}</span>}
                />
              </div>
              <div className="flex-1 space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 block">رابط الشعار (Logo URL):</label>
                <input
                  type="url"
                  value={formData.logoUrl || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, logoUrl: e.target.value }))}
                  placeholder="https://... رابط صورة الشعار"
                  className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>

            {/* Emoji Fallback */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-bold text-slate-600">رمز تعبيري بديل عند عدم وجود صورة:</span>
              <div className="flex items-center gap-1">
                {['🍔', '🍕', '☕', '🍗', '🍣', '🥩'].map(em => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, brandEmoji: em, logoEmoji: em }))}
                    className={`w-7 h-7 text-xs rounded-lg transition border cursor-pointer ${
                      (formData.brandEmoji === em || formData.logoEmoji === em)
                        ? 'bg-amber-100 border-amber-400 scale-110'
                        : 'bg-white border-slate-200 hover:bg-white'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {/* Brand Name Input */}
            <div className="space-y-1 pt-1">
              <label className="text-[11px] font-black text-slate-800 block">
                اسم المطعم التجاري الرسمي:
              </label>
              <input
                type="text"
                value={formData.brandName || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, brandName: e.target.value }))}
                placeholder="مثال: مطعم ومشاوي السلطان"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-black text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none shadow-2xs"
              />
            </div>
          </div>

          {/* Section 2: Tagline / Description */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>الوصف الفرعي وشعار الضيافة (Tagline)</span>
              </label>
            </div>
            
            <input
              type="text"
              value={formData.brandSubtitle || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, brandSubtitle: e.target.value }))}
              placeholder="مثال: أشهى المأكولات والمشاوي المحضرة طازجة 🍹"
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none shadow-2xs"
            />

            {/* Quick Slogan Suggestions */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-bold text-slate-500 block">اقتراحات سريعة:</span>
              <div className="flex flex-col gap-1">
                {quickTaglines.slice(0, 3).map((tag, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, brandSubtitle: tag }))}
                    className="text-right text-[11px] p-1.5 rounded-lg bg-white border border-slate-200 hover:border-amber-400 hover:bg-amber-50/60 text-slate-700 transition cursor-pointer truncate"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 3: Contact & Location */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-3">
            <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-indigo-600" />
              <span>معلومات التواصل والموقع</span>
            </label>

            <div className="space-y-2">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  رقم هاتف / واتساب المطعم:
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="+90 5XX XXX XX XX"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none shadow-2xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  عنوان المطعم التفصيلي:
                </label>
                <input
                  type="text"
                  value={formData.address || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  placeholder="مثال: إسطنبول - الفاتح - شارع فوزي باشا"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none shadow-2xs"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Cover Banner Image */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-2">
            <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Image className="w-4 h-4 text-emerald-600" />
              <span>صورة الغلاف والبانر الترحيبي (Cover URL)</span>
            </label>
            <input
              type="url"
              value={formData.coverImage || formData.coverImgUrl || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, coverImage: e.target.value, coverImgUrl: e.target.value }))}
              placeholder="https://... رابط صورة الغلاف العريضة"
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
            />
            {(formData.coverImage || formData.coverImgUrl) && (
              <div className="h-20 rounded-xl overflow-hidden border border-slate-200 mt-2">
                <img src={formData.coverImage || formData.coverImgUrl} alt="Cover Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)} />
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-4 border-t border-slate-200 bg-white flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className={`flex-1 py-2.5 px-4 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md ${
              savedSuccess
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 active:scale-95'
            }`}
          >
            {savedSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>تم الحفظ بنجاح!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات 💾'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-white text-slate-700 font-bold text-xs transition cursor-pointer"
          >
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
