import React, { useState, useRef } from 'react';
import { Star, Camera, X, Send, Sparkles, MapPin, ExternalLink, ThumbsUp } from 'lucide-react';
import { CustomerReview, SiteSettings } from '../types';
import { processAndUploadImage } from '../utils/imageUpload';
import { openSafeExternalUrl } from '../utils/uiFeedback';

interface ReviewPopupModalProps {
  isOpen: boolean;
  orderInfo: {
    orderId: string;
    table: string;
    customerName?: string;
  } | null;
  onClose: () => void;
  onSubmitReview: (review: Omit<CustomerReview, 'id' | 'date' | 'approved'>) => void;
  siteSettings?: SiteSettings;
}

export const ReviewPopupModal: React.FC<ReviewPopupModalProps> = ({
  isOpen,
  orderInfo,
  onClose,
  onSubmitReview,
  siteSettings,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(orderInfo?.customerName || orderInfo?.table || 'زائر كريم');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googlePromptShown, setGooglePromptShown] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen || !orderInfo) return null;

  const googleReviewUrl = siteSettings?.googleMapsReviewUrl || siteSettings?.googleMapsUrl || '';

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const res = await processAndUploadImage(file, {
        restaurantId: siteSettings?.slug || '1',
        customName: 'review',
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.78,
        maxDataUrlBytes: 180 * 1024,
      });
      if (res.url) {
        setPhotoUrl(res.url);
      }
    } catch (err) {
      console.warn('Review photo compression failed:', err);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const displayName = customerName.trim() || orderInfo.table || 'زائر كريم';

    onSubmitReview({
      customerName: displayName,
      rating,
      comment: comment.trim() || 'تجربة ممتازة وخدمة رائعة!',
      orderId: orderInfo.orderId,
      photoUrl,
    });

    setIsSubmitting(false);
    onClose();
  };

  const openGoogleReview = () => {
    if (googleReviewUrl) {
      openSafeExternalUrl(googleReviewUrl);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 py-6 pb-36 sm:pb-8 bg-black/50 backdrop-blur-sm animate-fadeIn font-cairo overflow-y-auto">
      <div 
        className="bg-white border-2 border-amber-300/80 text-slate-900 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden relative animate-scaleUp my-auto max-h-[88vh] flex flex-col"
      >
        {/* Glow Top Line */}
        <div className="h-1.5 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 shrink-0" />

        {/* Close / Skip button in header */}
        <button
          onClick={onClose}
          className="absolute top-4 end-4 z-10 w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs transition border border-slate-200"
          title="تخطي"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 pb-8 sm:pb-6">
          {/* Header */}
          <div className="text-center space-y-1.5 pt-1">
            <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 px-3 py-1 rounded-full text-amber-900 text-[11px] font-extrabold">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>تم إتمام الدفع بنجاح ✅</span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-slate-900 font-serif leading-tight">
              كيف كانت تجربتك معنا؟ 🌟
            </h2>

            <p className="text-xs text-slate-500 font-light">
              يهمنا رأيك جداً لتطوير خدمتنا! {orderInfo.table ? `(${orderInfo.table})` : ''}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* 5-Star Rating Picker */}
            <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-200 text-center space-y-2">
              <span className="text-xs text-amber-900 font-bold block">قيم تجربتك بالألف نجمة:</span>
              <div className="flex justify-center items-center gap-1.5 dir-ltr">
                {[1, 2, 3, 4, 5].map((star) => {
                  const activeStar = hoverRating ? star <= hoverRating : star <= rating;
                  return (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-1.5 transition-transform hover:scale-125 focus:outline-none"
                    >
                      <Star 
                        className={`w-7 h-7 sm:w-8 sm:h-8 transition-colors ${
                          activeStar 
                            ? 'fill-[#d4af37] text-[#d4af37] drop-shadow-[0_0_8px_rgba(212,175,55,0.6)]' 
                            : 'text-slate-800 hover:text-slate-600'
                        }`} 
                      />
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] font-bold text-amber-800 min-h-[18px]">
                {rating === 5 && '🌟 ممتازة جداً فوق التوقعات!'}
                {rating === 4 && '😊 جيدة جداً وخدمة لطيفة'}
                {rating === 3 && 'جيدة وفي المستوى'}
                {rating === 2 && 'تحتاج بعض التحسينات'}
                {rating === 1 && 'غير راضٍ عن التجربة'}
              </div>
            </div>

            {/* ⭐ GOOGLE REVIEWS BOOSTER (Appears on high ratings 4 or 5 stars) */}
            {rating >= 4 && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 space-y-2 text-right animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>يسعدنا أن تجربتك كانت مميزة! ⭐</span>
                  </span>
                  <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full">
                    Google Maps
                  </span>
                </div>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  هل تود دعمنا وترك تقييم 5 نجوم على خرائط Google لمساعدة زوار آخرين في تجربة أطباقنا؟ 🌟
                </p>
                <button
                  type="button"
                  onClick={openGoogleReview}
                  className="w-full bg-white hover:bg-white text-slate-950 font-black py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer border border-slate-200"
                >
                  <MapPin className="w-3.5 h-3.5 text-rose-600" />
                  <span>مشاركة تقييمك على خرائط Google ⭐⭐⭐⭐⭐</span>
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </button>
              </div>
            )}

            {/* Customer Name Optional Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الاسم (اختياري):</label>
              <input 
                type="text" 
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="اسمك الكريم أو رقم الطاولة..."
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 transition"
              />
            </div>

            {/* Optional Comment */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظاتك وانطباعك (اختياري):</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                placeholder="اكتب انطباعك عن الطعام، الخدمة، أو النظافة..."
                className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 resize-none transition"
              />
            </div>

            {/* Photo Attachment Button */}
            <div>
              <input 
                type="file" 
                ref={fileInputRef}
                accept="image/*"
                capture="environment"
                onChange={handleImageChange}
                className="hidden"
              />

              {photoUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-amber-400 max-h-36 bg-white">
                  <img src={photoUrl} alt="صورة مرفقة" className="w-full h-32 object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotoUrl(undefined)}
                    className="absolute top-2 right-2 bg-rose-600 text-white p-1 rounded-full text-xs hover:bg-rose-700 transition"
                    title="حذف الصورة"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <span className="absolute bottom-1 left-2 bg-black/70 text-amber-300 text-[10px] px-2 py-0.5 rounded font-bold">
                    📷 تم إرفاق صورة للطلب
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full bg-white hover:bg-white text-amber-900 border border-dashed border-amber-300 font-bold py-2.5 px-3 rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-amber-600" />
                  <span>📷 أضف صورة لطلبك (كاميرا / معرض)</span>
                </button>
              )}
            </div>

            {/* Action Buttons with Bottom Safe Margin */}
            <div className="flex gap-2 pt-2 pb-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 font-black py-3 rounded-xl text-xs flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition cursor-pointer active:scale-95"
              >
                <Send className="w-4 h-4" />
                <span>إرسال التقييم 🌟</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="bg-white hover:bg-slate-200 text-slate-700 font-bold px-4 py-3 rounded-xl text-xs transition border border-slate-200"
              >
                تخطي
              </button>
            </div>

          </form>
        </div>
      </div>
    </div>
  );
};
