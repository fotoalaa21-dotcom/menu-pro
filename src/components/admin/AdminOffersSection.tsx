import React, { useState, useRef } from 'react';
import { SpecialOffer, SiteSettings } from '../../types';
import { 
  Tag, Plus, Pencil, Trash2, X, Sparkles, CheckCircle2, Image as ImageIcon,
  UploadCloud, Check, Camera, UtensilsCrossed, Link as LinkIcon, Eye, EyeOff
} from 'lucide-react';
import { processAndUploadImage, FALLBACK_DISH_IMAGE, applyImageFallback } from '../../utils/imageUpload';

interface AdminOffersSectionProps {
  offers: SpecialOffer[];
  siteSettings: SiteSettings;
  onAddOffer?: (offer: Omit<SpecialOffer, 'id'>) => void;
  onUpdateOffer?: (offer: SpecialOffer) => void;
  onDeleteOffer?: (offerId: string) => void;
}

const PRESET_OFFER_IMAGES = [
  { label: '🍔 وجبة برغر كومبو', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80' },
  { label: '🍕 بيتزا عائلية', url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80' },
  { label: '🍗 كريسبي وشاورما', url: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=600&auto=format&fit=crop&q=80' },
  { label: '🥩 مشاوي وطواجن', url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&auto=format&fit=crop&q=80' },
  { label: '🍳 فطور شرقي ملكي', url: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=600&auto=format&fit=crop&q=80' },
  { label: '🍰 حلويات ومشروبات', url: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600&auto=format&fit=crop&q=80' },
];

export const AdminOffersSection: React.FC<AdminOffersSectionProps> = ({
  offers = [],
  siteSettings,
  onAddOffer,
  onUpdateOffer,
  onDeleteOffer,
}) => {
  const safeOffers = Array.isArray(offers) ? offers : [];
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDescription, setOfferDescription] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerOriginalPrice, setOfferOriginalPrice] = useState('');
  const [offerBadge, setOfferBadge] = useState('خصم مميز 🎁');
  const [offerImageUrl, setOfferImageUrl] = useState('');
  const [offerActive, setOfferActive] = useState<boolean>(true);
  const [imageUploadTab, setImageUploadTab] = useState<'upload' | 'presets' | 'url'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleOpenOfferModal = (offer?: SpecialOffer) => {
    if (offer) {
      setEditingOfferId(offer.id);
      setOfferTitle(offer.title);
      setOfferDescription(offer.description);
      setOfferPrice(offer.offerPrice.toString());
      setOfferOriginalPrice(offer.originalPrice ? offer.originalPrice.toString() : '');
      setOfferBadge(offer.badge || '');
      setOfferImageUrl(offer.imageUrl || '');
      setOfferActive(offer.active !== false);
      setImageUploadTab('upload');
    } else {
      setEditingOfferId(null);
      setOfferTitle('');
      setOfferDescription('');
      setOfferPrice('');
      setOfferOriginalPrice('');
      setOfferBadge('خصم خاص 🎁');
      setOfferImageUrl('https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&auto=format&fit=crop');
      setOfferActive(true);
      setImageUploadTab('upload');
    }
    setIsOfferModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    try {
      const res = await processAndUploadImage(file, {
        restaurantId: siteSettings.slug || '1',
        customName: 'offer',
        maxWidth: 900,
        maxHeight: 900,
        quality: 0.82,
      });
      if (res.url) {
        setOfferImageUrl(res.url);
      }
    } catch (err) {
      console.warn('Offer image upload failed:', err);
    }
  };

  const handleSaveOfferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerTitle.trim() || !offerPrice) return;

    const offerData = {
      title: offerTitle.trim(),
      description: offerDescription.trim(),
      offerPrice: parseFloat(offerPrice) || 0,
      originalPrice: offerOriginalPrice ? parseFloat(offerOriginalPrice) : undefined,
      badge: offerBadge.trim() || 'عرض خاص',
      imageUrl: offerImageUrl.trim() || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&auto=format&fit=crop',
      active: offerActive,
    };

    if (editingOfferId && onUpdateOffer) {
      onUpdateOffer({
        ...(offerData || {}),
        id: editingOfferId,
      } as SpecialOffer);
    } else if (onAddOffer) {
      onAddOffer(offerData);
    }

    setIsOfferModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      
      {/* Header & Add button */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Tag className="w-6 h-6 text-amber-500" />
                <span>إدارة العروض والتخفيضات الحصرية ({offers.length} عروض)</span>
              </h2>
              <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
                {offers.filter(o => o.active !== false).length} ظاهر للزبائن
              </span>
              {offers.some(o => o.active === false) && (
                <span className="text-xs bg-white text-slate-600 font-bold px-2.5 py-0.5 rounded-full">
                  {offers.filter(o => o.active === false).length} مخفي
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              أنشئ عروضاً مميزة وبكجات وجبات عائلية وتخفيضات مؤقتة مع إمكانية إظهارها أو إخفائها عن الزبائن بنقرة واحدة.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            {offers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const hasActive = offers.some(o => o.active !== false);
                  offers.forEach(o => {
                    if (onUpdateOffer) onUpdateOffer({ ...(o || {}), active: !hasActive } as SpecialOffer);
                  });
                }}
                className="bg-white hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2.5 rounded-2xl transition flex items-center gap-1.5 cursor-pointer shrink-0"
                title="إظهار أو إخفاء كافة العروض بنقرة واحدة"
              >
                {offers.some(o => o.active !== false) ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                    <span>إخفاء الكل 🙈</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                    <span>إظهار الكل 👁️</span>
                  </>
                )}
              </button>
            )}

            <button
              onClick={() => handleOpenOfferModal()}
              className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs px-4 py-2.5 rounded-2xl transition shadow-md shadow-amber-200 flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة عرض جديد 🎁</span>
            </button>
          </div>
        </div>

        {/* Offers Grid */}
        {offers.length === 0 ? (
          <div className="text-center py-16 text-slate-600 space-y-3 bg-white rounded-2xl border border-dashed border-slate-200">
            <Tag className="w-12 h-12 mx-auto text-slate-800" />
            <div>
              <p className="text-sm font-black text-slate-700">لا توجد عروض مضافة حتى الآن</p>
              <p className="text-xs text-slate-600 mt-1">ابدأ بإضافة أول عرض لجذب زبائن المطعم وزيادة المبيعات.</p>
            </div>
            <button
              onClick={() => handleOpenOfferModal()}
              className="mt-2 bg-white hover:bg-white text-slate-900 border border-slate-200 font-bold text-xs px-4 py-2 rounded-xl transition cursor-pointer"
            >
              + إضافة العرض الأول
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {offers.map((offer) => {
              const isVisible = offer.active !== false;
              return (
                <div 
                  key={offer.id} 
                  className={`rounded-3xl border overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between p-4 space-y-3 ${
                    isVisible 
                      ? 'bg-white border-slate-200' 
                      : 'bg-white/80 border-dashed border-slate-300 opacity-80'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="w-full h-40 rounded-2xl overflow-hidden relative bg-slate-200 shadow-inner">
                      <img 
                        src={offer.imageUrl || FALLBACK_DISH_IMAGE} 
                        alt={offer.title} 
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition duration-300 ${!isVisible ? 'grayscale-50' : ''}`}
                        onError={(e) => applyImageFallback(e, FALLBACK_DISH_IMAGE)}
                      />
                      {offer.badge && (
                        <span className="absolute top-3 right-3 bg-indigo-600 text-white text-[11px] font-black px-3 py-1 rounded-full shadow-md">
                          {offer.badge}
                        </span>
                      )}
                      {!isVisible && (
                        <div className="absolute inset-0 bg-white/40 backdrop-blur-2xs flex items-center justify-center">
                          <span className="bg-white/90 text-amber-300 text-xs font-black px-3 py-1.5 rounded-xl border border-amber-400/40 flex items-center gap-1.5">
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>مخفي عن الزبائن</span>
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-black text-slate-900 text-sm sm:text-base leading-snug">{offer.title}</h3>
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                          isVisible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}>
                          {isVisible ? 'ظاهر 🟢' : 'مخفي ⚪'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 mt-1.5">{offer.description}</p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2">
                    <div>
                      {offer.originalPrice && (
                        <span className="text-[11px] text-slate-600 line-through block font-bold">
                          {offer.originalPrice.toFixed(2)} {siteSettings.currency}
                        </span>
                      )}
                      <span className="text-amber-600 font-black text-base">
                        {offer.offerPrice.toFixed(2)} {siteSettings.currency}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Show / Hide Toggle Button */}
                      <button
                        type="button"
                        onClick={() => onUpdateOffer && onUpdateOffer({ ...(offer || {}), active: !isVisible } as SpecialOffer)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                          isVisible
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300 border border-slate-300'
                        }`}
                        title={isVisible ? 'اضغط لإخفاء العرض عن منيو الزبائن' : 'اضغط لإظهار العرض في منيو الزبائن'}
                      >
                        {isVisible ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-emerald-600" />
                            <span>إخفاء</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            <span>إظهار</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleOpenOfferModal(offer)}
                        className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold px-2.5 py-1.5 rounded-xl text-xs transition flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                      <button
                        onClick={() => onDeleteOffer && onDeleteOffer(offer.id)}
                        className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100 p-2 rounded-xl transition cursor-pointer"
                        title="حذف العرض"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Offer Modal */}
      {isOfferModalOpen && (
        <div className="fixed inset-0 z-50 bg-white/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 animate-scaleUp dir-rtl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                <Tag className="w-5 h-5 text-amber-500" />
                <span>{editingOfferId ? 'تعديل العرض الترويجي' : 'إضافة عرض وتخفيض جديد'}</span>
              </h3>
              <button 
                onClick={() => setIsOfferModalOpen(false)}
                className="text-slate-600 hover:text-slate-600 p-1.5 rounded-xl hover:bg-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOfferSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">عنوان العرض أو اسم الوجبة العائلية *</label>
                <input 
                  type="text"
                  required
                  placeholder="مثال: عرض الوجبة العائلية الفاخرة 🎁"
                  value={offerTitle}
                  onChange={(e) => setOfferTitle(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">السعر المخفض في العرض ({siteSettings.currency}) *</label>
                  <input 
                    type="number"
                    step="0.01"
                    required
                    placeholder="120"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-black text-amber-600 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">السعر الأصلي قبل الخصم (اختياري)</label>
                  <input 
                    type="number"
                    step="0.01"
                    placeholder="160"
                    value={offerOriginalPrice}
                    onChange={(e) => setOfferOriginalPrice(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-500 line-through focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">شارة العرض (Badge / Tag)</label>
                <input 
                  type="text"
                  placeholder="مثال: خصم 25% أو توفير عائلي"
                  value={offerBadge}
                  onChange={(e) => setOfferBadge(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">وصف العرض وتفاصيل الوجبة *</label>
                <textarea 
                  rows={3}
                  required
                  placeholder="مثال: 2 برغر كلاسيك + 2 بطاطس مقرمشة + 2 كولا باردة."
                  value={offerDescription}
                  onChange={(e) => setOfferDescription(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl p-3 font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* 🖼️ IMAGE SELECTION & DIRECT DEVICE UPLOAD */}
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-black text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-amber-500" />
                    <span>صورة العرض الترويجي:</span>
                  </label>

                  {/* Tabs: Device Upload / Presets / URL */}
                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setImageUploadTab('upload')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer flex items-center gap-1 ${
                        imageUploadTab === 'upload' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <UploadCloud className="w-3 h-3" />
                      <span>رفع من الجهاز</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageUploadTab('presets')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer flex items-center gap-1 ${
                        imageUploadTab === 'presets' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <UtensilsCrossed className="w-3 h-3" />
                      <span>صور جاهزة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageUploadTab('url')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer flex items-center gap-1 ${
                        imageUploadTab === 'url' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <LinkIcon className="w-3 h-3" />
                      <span>رابط URL</span>
                    </button>
                  </div>
                </div>

                {/* Tab 1: Direct File Upload from Mobile / PC */}
                {imageUploadTab === 'upload' && (
                  <div className="space-y-2">
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-amber-300 hover:border-amber-500 bg-amber-50/50 hover:bg-amber-50 rounded-2xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 group"
                    >
                      <div className="w-10 h-10 rounded-full bg-amber-400/20 text-amber-600 flex items-center justify-center group-hover:scale-110 transition">
                        <Camera className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-black text-slate-800 text-xs">اضغط هنا لرفع صورة من جوالك أو جهازك 📁</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">يدعم JPG, PNG, WebP حتى 5 ميغابايت</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 2: Quick Food Presets */}
                {imageUploadTab === 'presets' && (
                  <div className="grid grid-cols-3 gap-2">
                    {PRESET_OFFER_IMAGES.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setOfferImageUrl(preset.url)}
                        className={`p-2 rounded-xl border text-center transition flex flex-col items-center gap-1.5 cursor-pointer ${
                          offerImageUrl === preset.url
                            ? 'bg-amber-100 border-amber-500 shadow-xs'
                            : 'bg-white border-slate-200 hover:bg-white'
                        }`}
                      >
                        <img src={preset.url} alt={preset.label} loading="lazy" decoding="async" className="w-full h-12 rounded-lg object-cover" />
                        <span className="text-[10px] font-bold text-slate-800 truncate w-full">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Tab 3: URL input */}
                {imageUploadTab === 'url' && (
                  <div>
                    <input 
                      type="text" 
                      placeholder="https://images.unsplash.com/..."
                      value={offerImageUrl}
                      onChange={(e) => setOfferImageUrl(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-[11px] outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}

                {/* Live Preview Thumbnail */}
                {offerImageUrl && (
                  <div className="flex items-center gap-3 p-2 bg-white rounded-xl border border-slate-200">
                    <img 
                      src={offerImageUrl} 
                      alt="معاينة" 
                      loading="lazy"
                      decoding="async"
                      className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-100" 
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        تم اعتماد الصورة بنجاح
                      </span>
                      <p className="text-[10px] text-slate-600 truncate mt-0.5 font-mono">{offerImageUrl.substring(0, 40)}...</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOfferImageUrl('')}
                      className="text-indigo-500 hover:text-indigo-700 text-[11px] font-bold px-2 py-1 hover:bg-indigo-50 rounded-lg transition"
                    >
                      إزالة
                    </button>
                  </div>
                )}
              </div>

              {/* Offer Visibility Status */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-extrabold text-xs text-slate-900 block">إظهار العرض لزبائن المنيو:</span>
                  <span className="text-[11px] text-slate-500">
                    {offerActive ? 'العرض مفعل وسيظهر في واجهة المنيو للزبائن' : 'العرض محفوظ كمسودة ومخفي عن الزبائن'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOfferActive(!offerActive)}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5 border ${
                    offerActive 
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400' 
                      : 'bg-slate-200 text-slate-700 border-slate-300'
                  }`}
                >
                  {offerActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{offerActive ? 'ظاهر للزبائن 🟢' : 'مخفي مؤقتاً ⚪'}</span>
                </button>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsOfferModalOpen(false)}
                  className="w-1/3 bg-white hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="w-2/3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black py-2.5 rounded-xl transition shadow-md cursor-pointer"
                >
                  {editingOfferId ? 'حفظ التعديلات 💾' : 'حفظ العرض والتخفيض 🎁'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
