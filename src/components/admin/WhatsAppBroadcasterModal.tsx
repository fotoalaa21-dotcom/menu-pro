import React, { useState, useMemo } from 'react';
import { MenuItem, SiteSettings, SpecialOffer } from '../../types';
import { 
  MessageSquare, Share2, Copy, Check, Sparkles, Send, 
  Flame, Utensils, X, Phone, Tag, ExternalLink, RefreshCw
} from 'lucide-react';
import { openSafeExternalUrl, showAppToast } from '../../utils/uiFeedback';

interface WhatsAppBroadcasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  menuItems: MenuItem[];
  offers: SpecialOffer[];
}

export const WhatsAppBroadcasterModal: React.FC<WhatsAppBroadcasterModalProps> = ({
  isOpen,
  onClose,
  siteSettings,
  menuItems,
  offers,
}) => {
  const [selectedOfferType, setSelectedOfferType] = useState<string>('lunch');
  const [selectedItemName, setSelectedItemName] = useState<string>(menuItems[0]?.name || 'برجر كلاسيك دبل');
  const [customDiscountText, setCustomDiscountText] = useState<string>('خصم 20% لفترة محدودة 🔥');
  const [customNotes, setCustomNotes] = useState<string>('متوفر للتوصيل السريع وداخل الصالة');
  const [targetPhone, setTargetPhone] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    showAppToast(msg, 'success');
  };

  // Base Menu Link
  const menuLink = typeof window !== 'undefined' ? window.location.origin : 'https://garson.app';

  // Selected item object
  const selectedItem = menuItems.find((i) => i.name === selectedItemName) || menuItems[0];

  // Formatted WhatsApp message generator
  const generatedMessage = useMemo(() => {
    const brand = siteSettings.brandName || 'مطعمنا';
    const phone = siteSettings.deliveryPhone || siteSettings.phone || siteSettings.whatsappNumber || '';
    const currency = siteSettings.currency || 'TL';

    let header = '';
    if (selectedOfferType === 'lunch') {
      header = `🌟 *عرض الغداء اليومي من ${brand}* 🍽️\n\nتغدّ اليوم بأشهى طعم وأوفر سعر!`;
    } else if (selectedOfferType === 'weekend') {
      header = `🔥 *عروض نهاية الأسبوع الحصرية من ${brand}* ⚡\n\nعطلتك ما تكمل إلا مع ألذ الوجبات!`;
    } else if (selectedOfferType === 'family') {
      header = `👨‍👩‍👧‍👦 *صينية ولمّة العائلة من ${brand}* 👑\n\nوجبة متكاملة تكفي كل الحبايب بسعر خاص جداً!`;
    } else if (selectedOfferType === 'bogo') {
      header = `🎁 *عرض خاص: اشتري وجبة واحصل على الثانية مجاناً* 🎉\n\nلفترة محدودة فقط في ${brand}!`;
    } else {
      header = `✨ *جديد وعروض ${brand} المميزة* 🌟`;
    }

    const itemDetails = selectedItem
      ? `\n\n📌 *الوجبة:* ${selectedItem.name}\n💰 *السعر:* ~${selectedItem.price + 50} ${currency}~ ⬅️ *${selectedItem.price} ${currency} فقط!*\n📝 *التفاصيل:* ${selectedItem.desc || 'وجبة طازجة وشهية محضرة بأعلى معايير الجودة'}`
      : '';

    const offerBadge = customDiscountText ? `\n\n🏷️ *العرض:* ${customDiscountText}` : '';
    const notesStr = customNotes ? `\n🛵 *ملاحظة:* ${customNotes}` : '';

    const footer = `\n\n📱 *تصفح المنيو واطلب مباشرة من الرابط:*\n👉 ${menuLink}\n\n📞 للطلب الهاتفي والواتساب: ${phone}\n📍 ${siteSettings.address || 'نسعد بزيارتكم دائماً'}`;

    return `${header}${itemDetails}${offerBadge}${notesStr}${footer}`;
  }, [selectedOfferType, selectedItem, customDiscountText, customNotes, siteSettings, menuLink]);

  const handleCopyText = () => {
    navigator.clipboard.writeText(generatedMessage);
    setCopied(true);
    showToast('📋 تم نسخ رسالة الواتساب بنجاح! يمكنك لصقها في المجموعات أو الحالة.');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDirectShare = () => {
    const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
    let url = `https://wa.me/?text=${encodeURIComponent(generatedMessage)}`;
    if (cleanPhone.length > 5) {
      url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(generatedMessage)}`;
    }
    openSafeExternalUrl(url);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-white/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fadeIn font-cairo">

      <div className="bg-white border border-slate-200 text-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-white border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-black shadow-xs">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <span>كتالوج ورسائل عروض الواتساب السريعة 📲</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full font-bold">
                  WhatsApp Direct Broadcaster
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                صمّم رسائل ترويجية جاهزة ومنسقة بذكاء لإرسالها لزبائن مطعم {siteSettings.brandName} عبر الواتساب في ثوانٍ.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body (Controls Left, WhatsApp Preview Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* Controls (5 Cols) */}
          <div className="lg:col-span-5 p-5 bg-white border-l border-slate-200 space-y-4 text-xs font-bold text-slate-700">
            {/* Offer Type Templates */}
            <div className="space-y-1.5">
              <label className="block text-emerald-700 font-extrabold">اختر قالب العرض الترويجي:</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'lunch', label: '🍽️ عرض الغداء اليومي' },
                  { id: 'weekend', label: '🔥 خصم الويكند' },
                  { id: 'family', label: '👨‍👩‍👧‍👦 وجبة العائلة الكبرى' },
                  { id: 'bogo', label: '🎁 اشتري وجبة والثانية مجاناً' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedOfferType(t.id)}
                    className={`p-2.5 rounded-xl border text-[11px] font-black transition text-right cursor-pointer ${
                      selectedOfferType === t.id
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm font-black'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Meal / Dish Selector */}
            <div className="space-y-1.5">
              <label className="block text-slate-700">الطبق أو الوجبة المستهدفة للعرض:</label>
              <select
                value={selectedItemName}
                onChange={(e) => setSelectedItemName(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-800 font-bold focus:ring-2 focus:ring-emerald-400 outline-none"
              >
                {menuItems.map((item) => (
                  <option key={item.id} value={item.name}>
                    {item.icon || '🍽️'} {item.name} ({item.price} {siteSettings.currency})
                  </option>
                ))}
              </select>
            </div>

            {/* Custom Discount Badge Text */}
            <div className="space-y-1.5">
              <label className="block text-slate-700">شارة الخصم أو الهدية:</label>
              <input
                type="text"
                value={customDiscountText}
                onChange={(e) => setCustomDiscountText(e.target.value)}
                placeholder="مثال: خصم 20% + بطاطس مجانية 🔥"
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-800 font-bold outline-none focus:border-emerald-500"
              />
            </div>

            {/* Custom Delivery / Dine-in Notes */}
            <div className="space-y-1.5">
              <label className="block text-slate-700">ملاحظات التوصيل أو الخدمة:</label>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="مثال: متوفر للتوصيل السريع أو داخل الصالة"
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-800 font-bold outline-none focus:border-emerald-500"
              />
            </div>

            {/* Target Customer WhatsApp Phone (Optional) */}
            <div className="space-y-1.5">
              <label className="block text-slate-700">رقم واتساب العميل (اختياري للإرسال المباشر):</label>
              <input
                type="text"
                value={targetPhone}
                onChange={(e) => setTargetPhone(e.target.value)}
                placeholder="مثال: 905551234567 (اتركه فارغاً لمشاركة عامة)"
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-800 font-mono text-xs outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Live WhatsApp Screen Simulation (7 Cols) */}
          <div className="lg:col-span-7 p-6 bg-white flex flex-col items-center justify-center overflow-y-auto">
            <span className="text-xs text-slate-600 mb-3 font-bold flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span>معاينة رسالة الواتساب المنسقة حياً (WhatsApp Chat Preview)</span>
            </span>

            {/* WhatsApp Bubble Container */}
            <div className="w-full max-w-md bg-[#0b141a] rounded-3xl p-4 border border-slate-800 shadow-2xl space-y-3">
              {/* WhatsApp Chat Header */}
              <div className="flex items-center gap-2.5 pb-2 border-b border-white/10 text-xs">
                <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white font-bold">
                  {siteSettings.logoEmoji || '🍽️'}
                </div>
                <div>
                  <div className="font-black text-white">{siteSettings.brandName}</div>
                  <div className="text-[10px] text-emerald-400">متصل الآن (Online)</div>
                </div>
              </div>

              {/* Message Bubble */}
              <div className="bg-[#005c4b] text-[#e9edef] rounded-2xl p-4 text-xs font-sans whitespace-pre-wrap leading-relaxed shadow-lg relative">
                {generatedMessage}

                <div className="text-right text-[10px] text-[#8696a0] mt-2 flex items-center justify-end gap-1 font-mono">
                  <span>12:00 م</span>
                  <Check className="w-3.5 h-3.5 text-[#53bdeb]" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="p-4 bg-white border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-500 hidden sm:inline">
            جاهز للنشر على جروبات الواتساب، الحالات (Status)، أو الإرسال الفردي 📲
          </span>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCopyText}
              className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                copied ? 'bg-emerald-500 text-white' : 'bg-white hover:bg-slate-200 text-slate-800 border border-slate-200'
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'تم النسخ بنجاح!' : 'نسخ النص'}</span>
            </button>

            <button
              type="button"
              onClick={handleDirectShare}
              className="flex-1 sm:flex-none bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-black px-6 py-2.5 rounded-xl text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>إرسال ومشاركة عبر WhatsApp 📲</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
