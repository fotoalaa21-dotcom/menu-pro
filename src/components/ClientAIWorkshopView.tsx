import React, { useState } from 'react';
import { Bot, Sparkles, Upload, Image as ImageIcon, Link as LinkIcon, CheckCircle2, ArrowLeft, Copy, ExternalLink, RefreshCw, FolderCheck, Store, Layers } from 'lucide-react';
import { MerchantConfig } from '../types';
import { processAndUploadImage, applyImageFallback, FALLBACK_LOGO_IMAGE, FALLBACK_DISH_IMAGE } from '../utils/imageUpload';
import { authorizedFetch } from '../lib/firebase';

interface ClientAIWorkshopViewProps {
  onMerchantCreated: (merchant: MerchantConfig) => void;
  onOpenStandaloneLink: (slug: string) => void;
}

export const ClientAIWorkshopView: React.FC<ClientAIWorkshopViewProps> = ({
  onMerchantCreated,
  onOpenStandaloneLink,
}) => {
  const [userId] = useState<string>(() => `usr-${Math.floor(1000 + Math.random() * 9000)}`);
  const [businessName, setBusinessName] = useState<string>('');
  const [businessType, setBusinessType] = useState<'restaurant' | 'clinic' | 'company' | 'retail'>('restaurant');
  const [rawText, setRawText] = useState<string>('');
  const [logoUrl, setLogoUrl] = useState<string>('https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=200&auto=format&fit=crop&q=80');
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generatedMerchant, setGeneratedMerchant] = useState<MerchantConfig | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const imagesFolder = `/merchants/${userId}/`;

  // Handle Logo Upload with compression and cloud storage fallback
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await processAndUploadImage(file, {
        restaurantId: userId,
        customName: 'workshop_logo',
        maxWidth: 512,
        maxHeight: 512,
        preserveAlpha: true,
        maxDataUrlBytes: 160 * 1024,
      });
      if (res.url) setLogoUrl(res.url);
    } catch {
      setErrorMsg('تعذر معالجة صورة الشعار، جرب صورة أخرى.');
    }
    e.target.value = '';
  };

  // Handle Image Add to Merchant Storage Folder with compression
  const handleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const processed = await Promise.all(
      Array.from(files).map((file: File) =>
        processAndUploadImage(file, {
          restaurantId: userId,
          customName: 'workshop_dish',
          maxWidth: 900,
          maxHeight: 900,
          maxDataUrlBytes: 220 * 1024,
        })
          .then((res) => res.url)
          .catch(() => '')
      )
    );
    const valid = processed.filter(Boolean);
    if (valid.length > 0) {
      setUploadedImages((prev) => [...prev, ...valid]);
    }
    e.target.value = '';
  };

  const handleGenerateWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      setErrorMsg('يرجى إدخال اسم النشاط التجاري أولاً');
      return;
    }

    setErrorMsg('');
    setIsGenerating(true);

    try {
      const response = await authorizedFetch('/api/gemini/generate-merchant-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          businessType,
          rawInput: rawText,
          userId,
          logoUrl,
        }),
      });

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'فشل توليد المتجر بالذكاء الاصطناعي');
      }

      setGeneratedMerchant(data.merchantConfig);
      onMerchantCreated(data.merchantConfig);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'حدث خطأ أثناء الاتصال بالذكاء الاصطناعي');
    } finally {
      setIsGenerating(false);
    }
  };

  const fullCleanLink = generatedMerchant
    ? `${window.location.origin}/#/go/${generatedMerchant.slug}`
    : '';

  const copyToClipboard = () => {
    if (fullCleanLink) {
      navigator.clipboard.writeText(fullCleanLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="space-y-8 dir-rtl font-cairo max-w-5xl mx-auto">
      {/* Workshop Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white p-6 sm:p-8 rounded-3xl border border-amber-500/30 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <Bot className="w-8 h-8 text-amber-400" />
              <span>أنشئ موقعك وتطبيقك الرقمي التلقائي بالذكاء الاصطناعي 🚀</span>
            </h1>
            <p className="text-slate-800 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
              أدخل المكونات الأساسية لنشاطك التجاري (الاسم، اللوجو، المنيو، الصور)، وسيتولى الذكاء الاصطناعي صياغة وتصنيف وبناء تطبيقك المباشر برابط فريد!
            </p>
          </div>

          <div className="bg-white/80 border border-amber-500/40 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs text-amber-300">
            <FolderCheck className="w-4 h-4 text-emerald-400" />
            <span>مجلد التخزين: <code className="text-emerald-300 font-mono text-[11px] dir-ltr">{imagesFolder}</code></span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-950/80 border border-rose-500 text-rose-200 rounded-2xl text-xs font-bold flex items-center justify-between">
          <span>⚠️ {errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-rose-400 font-bold">إغلاق</button>
        </div>
      )}

      {/* Main Form Input Section */}
      <form onSubmit={handleGenerateWithAI} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Inputs (7 Cols) */}
        <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
          <h2 className="text-base font-extrabold text-slate-900 border-b pb-3 flex items-center gap-2">
            <Store className="w-5 h-5 text-amber-600" />
            1. مدخلات البيانات الأساسية للنشاط التجاري
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">اسم النشاط التجاري *</label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="مثال: مطعم شاورما الشام"
                className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:ring-2 focus:ring-amber-500 font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">نوع النشاط</label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value as any)}
                className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-900 font-bold outline-none"
              >
                <option value="restaurant">مطعم مأكولات / منيو QR</option>
                <option value="cafe">كافيه وقهوة مختصة</option>
                <option value="fastfood">برجر ووجبات سريعة</option>
                <option value="sweets">حلويات ومخبوزات</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              قائمة الأصناف والأطباق والأسعار (نص خام أو مسودة)
            </label>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="اكتب أو الصق قائمة الأطباق والأسعار هنا...
مثال:
وجبة شاورما دجاج عربي - 180 ليرة
برجر أنجوس كلاسيك - 220 ليرة
كابتشينو إيطالي - 140 ليرة
تشيز كيك فراولة - 160 ليرة"
              className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none resize-none"
            />
          </div>

          {/* AI Submit Button */}
          <button
            type="submit"
            disabled={isGenerating}
            className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:opacity-90 text-slate-950 font-black py-4 rounded-2xl text-sm shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all duration-300 disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>جاري طبخ وتصنيف وبناء الموقع بالذكاء الاصطناعي...</span>
              </>
            ) : (
              <>
                <Bot className="w-5 h-5" />
                <span>توليد وتنسيق الموقع بالذكاء الاصطناعي (Generate with AI) ✨</span>
              </>
            )}
          </button>
        </div>

        {/* Right Media Upload & Storage Logic (5 Cols) */}
        <div className="lg:col-span-5 bg-white text-slate-900 border border-slate-200 shadow-xs p-6 rounded-3xl border border-slate-800 shadow-sm space-y-5">
          <h2 className="text-base font-extrabold text-amber-400 border-b border-slate-800 pb-3 flex items-center gap-2">
            <Upload className="w-5 h-5 text-amber-400" />
            2. مخزن الصور والوسائط (The Warehouse)
          </h2>

          <div className="space-y-4 text-xs">
            {/* Logo Upload */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-2">شعار النشاط التجاري (Logo)</label>
              <div className="flex items-center gap-3">
                <img src={logoUrl || FALLBACK_LOGO_IMAGE} alt="Logo" className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-500/50" referrerPolicy="no-referrer" onError={(e) => applyImageFallback(e, FALLBACK_LOGO_IMAGE)} />
                <label className="flex-1 bg-white hover:bg-slate-700 text-slate-800 border border-slate-700 font-bold p-3 rounded-xl text-center cursor-pointer transition">
                  <span>رفع اللوجو تلقائياً</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
              </div>
            </div>

            {/* Merchant Images Folder Upload */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                صور المنتجات والمحل (تُخزّن مجزأة في <span className="text-amber-400 dir-ltr">{imagesFolder}</span>)
              </label>
              <label className="border-2 border-dashed border-amber-500/40 hover:border-amber-400 bg-white p-4 rounded-2xl text-center block cursor-pointer transition">
                <ImageIcon className="w-6 h-6 text-amber-400 mx-auto mb-1" />
                <span className="text-xs font-bold text-slate-800 block">اضغط لرفع صور المنيو والخدمات</span>
                <span className="text-[10px] text-slate-600">ستحفظ مباشرة في المجلد المخصص للعميل</span>
                <input type="file" multiple accept="image/*" onChange={handleImagesUpload} className="hidden" />
              </label>
            </div>

            {/* Gallery Preview */}
            {uploadedImages.length > 0 && (
              <div className="pt-2">
                <span className="text-[11px] font-bold text-slate-600 mb-2 block">
                  الصور المرفوعة للمخزن ({uploadedImages.length}):
                </span>
                <div className="grid grid-cols-4 gap-2 max-h-36 overflow-y-auto">
                  {uploadedImages.map((img, idx) => (
                    <img key={idx} src={img} alt="Uploaded" className="w-full h-14 rounded-xl object-cover border border-amber-500/30" referrerPolicy="no-referrer" loading="lazy" onError={(e) => applyImageFallback(e, FALLBACK_DISH_IMAGE)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </form>

      {/* RESULT & LINK GENERATION CARD */}
      {generatedMerchant && (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white p-6 sm:p-8 rounded-3xl border-2 border-amber-500 shadow-2xl space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-amber-500/30 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-emerald-500 text-slate-950 text-[10px] font-black px-3 py-0.5 rounded-full uppercase">
                  تم التوليد بنجاح ✅
                </span>
                <span className="text-xs text-amber-300 font-bold">رابط تطبيق العميل جاهز للعمل</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                {generatedMerchant.businessName} ({generatedMerchant.tagline})
              </h3>
            </div>

            <button
              onClick={() => onOpenStandaloneLink(generatedMerchant.slug)}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-6 py-3 rounded-2xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 stroke-[3]" />
              <span>معاينة التطبيق المستقل (Full-Screen) 📱</span>
            </button>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-amber-500/40 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 w-full sm:w-auto overflow-hidden">
              <LinkIcon className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="truncate text-left dir-ltr">
                <span className="text-[10px] text-slate-600 block font-sans">الرابط المباشر للعميل:</span>
                <code className="text-xs font-mono font-bold text-amber-300 select-all">{fullCleanLink}</code>
              </div>
            </div>

            <button
              onClick={copyToClipboard}
              className="w-full sm:w-auto bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 transition"
            >
              {copiedLink ? <CheckCircle2 className="w-4 h-4 text-emerald-950" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'تم نسخ الرابط!' : 'نسخ الرابط المباشر'}</span>
            </button>
          </div>

          {/* AI Structured Content Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
            <div className="bg-white/90 p-4 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-amber-400 font-bold block">النبذة التسويقية:</span>
              <p className="text-slate-800 leading-relaxed">{generatedMerchant.bio}</p>
            </div>

            <div className="bg-white/90 p-4 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-amber-400 font-bold block">الفئات المولدة ({generatedMerchant.categories.length}):</span>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {generatedMerchant.categories.map((c) => (
                  <span key={c.id} className="bg-white text-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                    {c.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white/90 p-4 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-amber-400 font-bold block">عدد الأصناف/الخدمات:</span>
              <p className="text-slate-800 font-black text-lg">{generatedMerchant.items.length} صنف منظم ومسعر</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
