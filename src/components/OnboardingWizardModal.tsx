import React, { useState } from 'react';
import { 
  Sparkles, Store, Image as ImageIcon, UtensilsCrossed, QrCode, CheckCircle2, 
  ArrowLeft, ArrowRight, Printer, Download, Eye, Plus, Trash2, DollarSign, 
  Layers, ChevronRight, Palette, Wand2, ShieldCheck, X
} from 'lucide-react';
import { SiteSettings, MenuItem, Category } from '../types';
import { ImageUploader } from './ImageUploader';
import { seninEvinPresetCatalog } from '../data/seninEvinCatalog';

interface OnboardingWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  menuItems?: MenuItem[];
  categories?: Category[];
  onUpdateSiteSettings?: (settings: Partial<SiteSettings>) => void;
  onSaveSettings?: (settings: SiteSettings) => void;
  onSaveMenuItems?: (items: MenuItem[]) => void;
  onSaveItems?: (items: MenuItem[]) => void;
  onOpenQRStandModal?: () => void;
  onFinishOnboarding?: () => void;
  onComplete?: () => void;
}

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  isOpen,
  onClose,
  siteSettings,
  menuItems = [],
  categories = [],
  onUpdateSiteSettings,
  onSaveSettings,
  onSaveMenuItems,
  onSaveItems,
  onOpenQRStandModal,
  onFinishOnboarding,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [importedCentralCatalog, setImportedCentralCatalog] = useState(false);
  const [importedFullItems, setImportedFullItems] = useState<MenuItem[]>([]);

  // Step 1 State: Identity
  const [brandName, setBrandName] = useState(siteSettings.brandName || 'مطعم السعادة');
  const [brandSubtitle, setBrandSubtitle] = useState(siteSettings.brandSubtitle || 'أشهى المأكولات والمشروبات والحلويات');
  const [logoUrl, setLogoUrl] = useState(siteSettings.logoUrl || '');
  const [coverImgUrl, setCoverImgUrl] = useState(siteSettings.coverImgUrl || '');
  const [currency, setCurrency] = useState(siteSettings.currency || 'TL');

  // Step 2 State: First 3 Dishes
  const [dishes, setDishes] = useState<Array<{ name: string; price: string; category: string; desc: string; imgUrl: string }>>([
    {
      name: 'برجر لحم كلاسيك فاخر',
      price: '240',
      category: 'الوجبات الرئيسية',
      desc: 'شريحة لحم بلاك أنجوس طازجة مع جبن الشيدر وصوص الشيف الخاص',
      imgUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=80',
    },
    {
      name: 'بيتزا مارجريتا إيطالية',
      price: '280',
      category: 'البيتزا والمخبوزات',
      desc: 'جبن موزاريلا طازج، صوص طماطم ريحان، وزيت زيتون بكر ممتاز',
      imgUrl: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=500&auto=format&fit=crop&q=80',
    },
    {
      name: 'عصير موهيتو توت منعش',
      price: '90',
      category: 'المشروبات الباردة',
      desc: 'توت بري طازج مع النعناع والليمون ومياه فوارة منعشة',
      imgUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=500&auto=format&fit=crop&q=80',
    }
  ]);

  if (!isOpen) return null;

  const handleUpdateDish = (index: number, field: string, value: string) => {
    const updated = [...dishes];
    updated[index] = { ...updated[index], [field]: value };
    setDishes(updated);
  };

  const handleStep1Next = () => {
    const updatedSettings = {
      ...siteSettings,
      brandName,
      brandSubtitle,
      logoUrl,
      coverImgUrl,
      currency: 'TL',
    };
    if (onUpdateSiteSettings) {
      onUpdateSiteSettings({
        brandName,
        brandSubtitle,
        logoUrl,
        coverImgUrl,
        currency: 'TL',
      });
    }
    if (onSaveSettings) {
      onSaveSettings(updatedSettings);
    }
    setStep(2);
  };

  const handleImportCentralCatalog = () => {
    const fullItems: MenuItem[] = seninEvinPresetCatalog.map((item, idx) => ({
      id: Date.now() + idx,
      name: item.name,
      nameTr: item.nameTr,
      nameEn: item.nameEn,
      category: item.category,
      price: item.price,
      desc: item.desc || '',
      descTr: item.descTr,
      descEn: item.descEn,
      icon: item.icon || '🍽️',
      imgUrl: item.imgUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80',
      status: item.status || 'available',
    }));

    setImportedFullItems(fullItems);
    setImportedCentralCatalog(true);

    if (onSaveMenuItems) {
      onSaveMenuItems(fullItems);
    } else if (onSaveItems) {
      onSaveItems(fullItems);
    }

    // Also populate the 3 preview dishes with the first 3 items of the catalog
    const first3 = seninEvinPresetCatalog.slice(0, 3);
    setDishes(first3.map(f => ({
      name: f.name,
      price: String(f.price),
      category: f.category,
      desc: f.desc || '',
      imgUrl: f.imgUrl || '',
    })));
  };

  const handleStep2Next = () => {
    // If the full 196 items were imported, ensure they are saved
    if (importedCentralCatalog && importedFullItems.length > 0) {
      if (onSaveMenuItems) {
        onSaveMenuItems(importedFullItems);
      } else if (onSaveItems) {
        onSaveItems(importedFullItems);
      }
      setStep(3);
      return;
    }

    // Convert dishes into real MenuItems and persist
    const newItems: MenuItem[] = dishes.map((d, i) => ({
      id: Date.now() + i,
      name: d.name || `وجبة ${i + 1}`,
      price: parseFloat(d.price) || 100,
      category: d.category || 'الوجبات الرئيسية',
      desc: d.desc || 'وجبة طازجة مجهزة يومياً من مكونات عالية الجودة',
      icon: '🍽️',
      imgUrl: d.imgUrl,
      status: 'available'
    }));

    if (onSaveMenuItems) {
      onSaveMenuItems([...newItems, ...menuItems.filter(m => !newItems.some(n => n.name === m.name))]);
    }
    if (onSaveItems) {
      onSaveItems(newItems);
    }
    setStep(3);
  };

  const handleComplete = () => {
    if (onFinishOnboarding) {
      onFinishOnboarding();
    }
    if (onComplete) {
      onComplete();
    }
    onClose();
  };

  // QR URL calculation for live step 3 preview
  const table1Url = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}?table=طاولة+1` : 'https://garson.app';
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(table1Url)}&color=1e1b4b&bgcolor=ffffff&margin=1`;

  return (
    <div className="fixed inset-0 z-[110] bg-white/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fadeIn font-cairo dir-rtl">
      <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] my-auto">
        
        {/* Wizard Header with Progress Stepper */}
        <div className="p-5 bg-gradient-to-l from-slate-950 via-slate-900 to-slate-950 text-white border-b border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center font-black shadow-md">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <span>معالج تجهيز مطعمك في Menu Pro 🚀</span>
                  <span className="text-[10px] bg-amber-400/20 text-amber-300 border border-amber-400/40 px-2 py-0.5 rounded-full font-bold">
                    3 خطوات سريعة
                  </span>
                </h2>
                <p className="text-xs text-slate-600">
                  جهّز هويتك، أضف أول وجباتك، واحصل على كود الـ QR جاهزاً للطباعة فوراً.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="text-slate-600 hover:text-white p-2 rounded-xl bg-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Stepper Bar */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { num: 1, title: 'هوية المطعم واللوجو', desc: 'الاسم والشعار' },
              { num: 2, title: 'أول 3 وجبات بالمنيو', desc: 'الأسعار والوصف' },
              { num: 3, title: 'كود الـ QR والطباعة', desc: 'الستاند المباشر' },
            ].map((s) => {
              const isCurrent = step === s.num;
              const isDone = step > s.num;

              return (
                <div
                  key={s.num}
                  className={`p-2.5 rounded-2xl border transition-all flex items-center gap-2 ${
                    isCurrent
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md'
                      : isDone
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                      : 'bg-white/60 text-slate-600 border-slate-800'
                  }`}
                >
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                    isCurrent ? 'bg-white text-amber-400' : isDone ? 'bg-emerald-500 text-white' : 'bg-white text-slate-600'
                  }`}>
                    {isDone ? '✓' : s.num}
                  </div>
                  <div className="overflow-hidden hidden sm:block">
                    <div className="text-xs font-black truncate">{s.title}</div>
                    <div className="text-[10px] opacity-80 truncate">{s.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Wizard Step Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-slate-800">
          
          {/* ================= STEP 1: BRAND IDENTITY ================= */}
          {step === 1 && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl">
                <h3 className="text-xs font-black text-amber-900 mb-1 flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-amber-600" />
                  <span>الخطوة 1: حدد اسم المطعم وشعاره</span>
                </h3>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  هذه البيانات ستظهر في أعلى صفحة المنيو للزبائن، وفي كروت وستاندات الطاولات المطبوعة.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-slate-700">اسم المطعم التجاري:</label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="مثال: مطعم شاورما السلطان"
                    className="w-full p-3 bg-white border border-slate-300 rounded-2xl text-xs font-black focus:ring-2 focus:ring-amber-400 outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-slate-700">العبارة الترويجية أو التخصص:</label>
                  <input
                    type="text"
                    value={brandSubtitle}
                    onChange={(e) => setBrandSubtitle(e.target.value)}
                    placeholder="مثال: أشهى المأكولات والمشاوي التركية"
                    className="w-full p-3 bg-white border border-slate-300 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-amber-400 outline-none"
                  />
                </div>
              </div>

              {/* Currency Badge */}
              <div className="p-3 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">عملة العرض والتسعير الرسمية:</span>
                <span className="text-xs font-black text-emerald-700 bg-emerald-100 border border-emerald-300 px-3 py-1 rounded-xl">
                  الليرة التركية (TL ₺)
                </span>
              </div>

              {/* Image Uploaders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-amber-500" />
                    <span>لوجو / شعار المطعم (مربع أو دائري):</span>
                  </span>
                  <ImageUploader
                    value={logoUrl}
                    onChange={setLogoUrl}
                    type="logo"
                    label="رفع لوجو المطعم"
                  />
                </div>

                <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-indigo-500" />
                    <span>صورة غلاف رأس المنيو (Banner):</span>
                  </span>
                  <ImageUploader
                    value={coverImgUrl}
                    onChange={setCoverImgUrl}
                    type="banner"
                    label="رفع صورة الغلاف"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 2: FIRST 3 DISHES ================= */}
          {step === 2 && (
            <div className="space-y-4 animate-fadeIn">
              {/* زر وبنر استيراد الكتالوج المركزي الموحد (196 صنف) */}
              <div className="p-4 bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 rounded-3xl border border-emerald-500/40 shadow-xl text-white space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">📥</span>
                      <h4 className="text-sm font-black text-emerald-300">
                        استيراد أطباق الكتالوج المركزي الموحد (196 صنف جاهز بـ TL)
                      </h4>
                      <span className="text-[10px] bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full font-mono font-black">
                        196 صنف جاهز
                      </span>
                    </div>
                    <p className="text-xs text-slate-800">
                      بضغطة واحدة، يتم نسخ كافة الوجبات بأسعارها بـ الليرة التركية TL وصورها الاحترافية وتصنيفاتها المعتمدة فوراً إلى منيو مطعمك!
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleImportCentralCatalog}
                    className="shrink-0 px-4 py-2.5 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-black text-xs rounded-2xl transition shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <span>{importedCentralCatalog ? '✓ تم الاستيراد بنجاح' : 'استيراد الـ 196 صنفاً فوراً ⚡'}</span>
                  </button>
                </div>

                {importedCentralCatalog && (
                  <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>تم نسخ وتفعيل 196 صنفاً بالليرة التركية وصورها فوراً إلى منيو مطعمك! يمكنك التعديل أو الضغط على متابعة للخطوة 3.</span>
                  </div>
                )}
              </div>

              <div className="bg-orange-50 border border-orange-200 p-4 rounded-2xl">
                <h3 className="text-xs font-black text-orange-950 mb-1 flex items-center gap-1.5">
                  <UtensilsCrossed className="w-4 h-4 text-orange-600" />
                  <span>الخطوة 2: أضف أو راجع وجبات المنيو</span>
                </h3>
                <p className="text-[11px] text-orange-800 leading-relaxed">
                  يمكنك مراجعة وتعديل أسعار الوجبات بالليرة التركية (TL) أو إضافة وجباتك الخاصة يدوياً.
                </p>
              </div>

              <div className="space-y-3">
                {dishes.map((dish, idx) => (
                  <div key={idx} className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[10px] font-black">
                          {idx + 1}
                        </span>
                        <span>الطبق #{idx + 1}</span>
                      </span>
                      <span className="text-[10px] text-slate-500 font-bold">{dish.category}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">اسم الوجبة / الطبق:</label>
                        <input
                          type="text"
                          value={dish.name}
                          onChange={(e) => handleUpdateDish(idx, 'name', e.target.value)}
                          placeholder="مثال: برجر دجاج مقرمش"
                          className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700">السعر (TL):</label>
                        <div className="relative">
                          <input
                            type="number"
                            value={dish.price}
                            onChange={(e) => handleUpdateDish(idx, 'price', e.target.value)}
                            placeholder="220"
                            className="w-full p-2.5 pl-9 bg-white border border-slate-300 rounded-xl text-xs font-black text-orange-600 focus:ring-2 focus:ring-amber-400 outline-none"
                          />
                          <span className="absolute left-2.5 top-2.5 text-xs font-bold text-slate-600">TL</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700">وصف المكونات:</label>
                      <input
                        type="text"
                        value={dish.desc}
                        onChange={(e) => handleUpdateDish(idx, 'desc', e.target.value)}
                        placeholder="المكونات اللذيذة..."
                        className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-600 focus:ring-2 focus:ring-amber-400 outline-none"
                      />
                    </div>

                    {/* Dish Image (Upload from device or URL) */}
                    <div className="pt-1">
                      <ImageUploader
                        label="صورة الطبق (رفع من الجهاز أو رابط مباشر URL):"
                        type="dish"
                        value={dish.imgUrl}
                        onChange={(url) => handleUpdateDish(idx, 'imgUrl', url)}
                        placeholder="https://... أو ارفع صورة الطبق"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= STEP 3: QR & PRINT PREVIEW ================= */}
          {step === 3 && (
            <div className="space-y-5 animate-fadeIn">
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl">
                <h3 className="text-xs font-black text-emerald-950 mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>مبروك! منيو مطعمك أصبح جاهزاً بالكامل 🥳</span>
                </h3>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  تم توليد كود الـ QR الخاص بطاولات مطعمك. يمكنك الآن معاينة ستاند الطاولة وطباعته بجودة 300DPI من خلال زر الطباعة.
                </p>
              </div>

              {/* Stand Card Preview */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 p-6 bg-gradient-to-b from-slate-900 to-slate-950 rounded-3xl text-white shadow-xl border border-amber-500/30">
                <div className="w-44 h-44 bg-white p-3 rounded-2xl shadow-2xl flex flex-col items-center justify-center border-4 border-amber-400 shrink-0">
                  <img
                    src={qrImgUrl}
                    alt="Restaurant QR"
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="space-y-3 text-center sm:text-right">
                  <div className="inline-flex items-center gap-1.5 bg-amber-400 text-slate-950 text-[10px] font-black px-3 py-1 rounded-full">
                    <span>ستاند طاولة قياسي A5 (طاولة 1)</span>
                  </div>
                  <h3 className="text-xl font-black text-white">{brandName}</h3>
                  <p className="text-xs text-slate-800 max-w-xs leading-relaxed">
                    {brandSubtitle}
                  </p>
                  <div className="pt-1 flex flex-wrap gap-2 justify-center sm:justify-start">
                    <button
                      type="button"
                      onClick={onOpenQRStandModal}
                      className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <Printer className="w-4 h-4" />
                      <span>فتح نافذة طباعة ستاندات A5</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-slate-200 text-xs text-slate-600 leading-relaxed flex items-center gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                <span>
                  كافة التعديلات التي قمت بها تم حفظها في قاعدة البيانات السحابية، وستظهر للزبائن عند مسح الباركود مباشرة.
                </span>
              </div>
            </div>
          )}

        </div>

        {/* Wizard Footer Actions */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as any)}
                className="px-4 py-2.5 bg-white border border-slate-300 hover:bg-white text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>الخطوة السابقة</span>
              </button>
            )}
          </div>

          <div>
            {step === 1 && (
              <button
                type="button"
                onClick={handleStep1Next}
                className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-slate-950 font-black rounded-xl text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>متابعة: إضافة وجبات المنيو</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            {step === 2 && (
              <button
                type="button"
                onClick={handleStep2Next}
                className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-slate-950 font-black rounded-xl text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>متابعة: توليد كود الـ QR</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                onClick={handleComplete}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>إنهاء والذهاب للوحة التحكم 🚀</span>
                <CheckCircle2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
