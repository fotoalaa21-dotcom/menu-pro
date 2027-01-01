import React, { useState, useEffect } from 'react';
import { MerchantConfig } from '../types';
import { Phone, MapPin, ShoppingBag, Send, AlertTriangle, ArrowRight, Share2, Check, Star, UserPlus } from 'lucide-react';
import { FALLBACK_RESTAURANT_COVER, FALLBACK_LOGO_IMAGE } from '../utils/imageUpload';
import { openSafeExternalUrl } from '../utils/uiFeedback';
import { SafeImage } from './SafeImage';
import { downloadVCardFile, isIOSDevice } from '../utils/vcard';

interface StandaloneClientAppViewProps {
  slug: string;
  onBackToHub?: () => void;
  isSuperAdmin?: boolean;
}

export const StandaloneClientAppView: React.FC<StandaloneClientAppViewProps> = ({
  slug,
  onBackToHub,
  isSuperAdmin = true,
}) => {
  const [merchant, setMerchant] = useState<MerchantConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [cart, setCart] = useState<{ name: string; qty: number; price: number }[]>([]);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [savedContact, setSavedContact] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const cacheKey = `standalone_merchant_cache_${slug}`;
    const CACHE_TTL_MS = 2 * 60 * 1000;

    async function fetchMerchant() {
      try {
        if (!isSuperAdmin) {
          try {
            const raw = sessionStorage.getItem(cacheKey);
            if (raw) {
              const parsed = JSON.parse(raw) as { ts: number; merchant: MerchantConfig };
              if (parsed?.merchant && Date.now() - parsed.ts < CACHE_TTL_MS) {
                if (isMounted) {
                  setMerchant(parsed.merchant);
                  setLoading(false);
                }
                return;
              }
            }
          } catch {}
        }

        setLoading(true);
        const res = await fetch(`/api/merchants/${encodeURIComponent(slug)}`);
        const data = await res.json();
        if (isMounted && data.success && data.merchant) {
          setMerchant(data.merchant);
          if (!isSuperAdmin) {
            try {
              sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), merchant: data.merchant }));
            } catch {}
          }
        } else if (isMounted) {
          // Fallback mock check if offline
          setMerchant(null);
        }
      } catch (err) {
        console.error("Fetch merchant error:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchMerchant();
    return () => { isMounted = false; };
  }, [slug, isSuperAdmin]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-[999] bg-white text-slate-900 border border-slate-200 flex flex-col items-center justify-center p-6 font-cairo">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-lg font-bold">جاري تحميل التطبيق الخاص بك...</h2>
        <p className="text-xs text-slate-600 mt-1">menupro.app/go/{slug}</p>
      </div>
    );
  }

  if (!merchant) {
    return (
      <div className="fixed inset-0 z-[999] bg-white text-slate-900 border border-slate-200 flex flex-col items-center justify-center p-6 text-center font-cairo dir-rtl">
        <AlertTriangle className="w-16 h-16 text-amber-500 mb-4" />
        <h2 className="text-2xl font-black text-white">الموقع غير موجود 404</h2>
        <p className="text-slate-600 text-xs max-w-sm mt-2">
          تأكد من صحة الرابط أو قم بإنشاء موقعك مجدداً عبر ورشة الذكاء الاصطناعي في منصة Menu Pro.
        </p>
        {onBackToHub && (
          <button
            onClick={onBackToHub}
            className="mt-6 bg-amber-500 text-slate-950 font-black px-6 py-3 rounded-2xl text-xs flex items-center gap-2"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للمنصة الرئيسية</span>
          </button>
        )}
      </div>
    );
  }

  // Deactivated Link View (Controlled by Super Admin)
  if (!merchant.active) {
    return (
      <div className="fixed inset-0 z-[999] bg-white text-slate-900 border border-slate-200 flex flex-col items-center justify-center p-6 text-center font-cairo dir-rtl">
        <div className="w-20 h-20 bg-rose-950 border-2 border-rose-500/50 rounded-full flex items-center justify-center mb-4 shadow-2xl">
          <AlertTriangle className="w-10 h-10 text-rose-500 animate-pulse" />
        </div>
        <h2 className="text-2xl font-black text-white">الخدمة موقوفة مؤقتاً 🛑</h2>
        <p className="text-rose-200 text-sm max-w-sm mt-2 font-bold">
          تم تعليق رابط متجر "{merchant.businessName}" بانتظار تجديد الاشتراك.
        </p>
        <p className="text-slate-600 text-xs mt-1">
          للتفعيل الفوري، يرجى التواصل مع إدارة المنصة (Menu Pro).
        </p>
        {onBackToHub && (
          <button
            onClick={onBackToHub}
            className="mt-6 bg-white text-slate-800 border border-slate-700 font-bold px-6 py-3 rounded-2xl text-xs"
          >
            العودة للوحة الإدارة
          </button>
        )}
      </div>
    );
  }

  const theme = merchant.themeConfig || {
    primaryColor: '#d4af37',
    backgroundColor: '#ffffff',
    cardBgColor: '#f8fafc',
    textColor: '#1e293b',
    accentGradient: 'from-amber-500 to-orange-600',
  };

  const filteredItems = activeCategory === 'all'
    ? merchant.items
    : merchant.items.filter(i => i.category === activeCategory);

  const addToCart = (itemName: string, price: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.name === itemName);
      if (existing) {
        return prev.map((i) => i.name === itemName ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { name: itemName, qty: 1, price }];
    });
  };

  const cartTotal = (cart || []).reduce((sum, item) => sum + ((item?.price || 0) * (item?.qty || 0)), 0);

  const handleWhatsAppOrder = () => {
    if (!cart || cart.length === 0) return;
    const itemsText = (cart || []).map((c) => `- ${c.name} (${c.qty}x) = ${(c.price || 0) * (c.qty || 1)} ${merchant.currency || 'TL'}`).join('\n');
    const msg = `مرحباً ${merchant.businessName}، أرغب بتأكيد الطلب التالي عبر التطبيق:\n\n${itemsText}\n\nالإجمالي: ${cartTotal} ${merchant.currency || 'TL'}`;
    const url = `https://wa.me/${merchant.whatsappNumber || '905551234567'}?text=${encodeURIComponent(msg)}`;
    openSafeExternalUrl(url);
  };

  const handleShareApp = () => {
    if (navigator.share) {
      navigator.share({
        title: merchant.businessName,
        text: merchant.tagline || merchant.bio,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleSaveContact = () => {
    if (isIOSDevice() && merchant.slug) {
      window.location.href = `/api/vcard/${encodeURIComponent(merchant.slug)}`;
    } else {
      downloadVCardFile(
        {
          fullName: merchant.businessName,
          organization: merchant.businessName,
          title: merchant.tagline || '',
          phone: merchant.phone || '',
          whatsapp: merchant.whatsappNumber || merchant.phone || '',
          address: merchant.address || '',
          websiteUrl: typeof window !== 'undefined' ? window.location.href : '',
          note: merchant.bio || '',
        },
        merchant.slug || merchant.businessName
      );
    }
    setSavedContact(true);
    setTimeout(() => setSavedContact(false), 2500);
  };

  return (
    <div 
      style={{ backgroundColor: theme.backgroundColor, color: theme.textColor }}
      className="fixed inset-0 z-[999] overflow-y-auto font-cairo dir-rtl flex flex-col min-h-screen"
    >
      {/* Standalone Top Bar Controls */}
      <div className="sticky top-0 z-50 bg-black/80 backdrop-blur-md border-b border-white/10 px-4 py-2.5 flex justify-between items-center gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-amber-400 flex items-center gap-1 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/30 truncate">
            <Star className="w-3.5 h-3.5 fill-amber-400 shrink-0" />
            <span className="truncate">تطبيق {merchant.businessName}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button 
            type="button"
            onClick={handleShareApp} 
            className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 font-bold cursor-pointer shrink-0"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            <span>مشاركة الرابط</span>
          </button>

          {onBackToHub && (
            <button 
              type="button"
              onClick={onBackToHub} 
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 font-black shadow-md cursor-pointer active:scale-95 shrink-0"
              title={isSuperAdmin ? 'العودة لمنظومة SaaS' : 'الخروج للمنصة'}
              aria-label={isSuperAdmin ? 'العودة لمنظومة SaaS' : 'الخروج للمنصة'}
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span>{isSuperAdmin ? 'العودة لمنظومة SaaS 👑' : 'الخروج للمنصة'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Super Admin Notice Banner */}
      {isSuperAdmin && (
        <aside aria-label="تنبيه المشرف العام" className="bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 px-4 py-1.5 text-xs font-black flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2">
            <span>👑</span>
            <span>أنت تتصفح بوضع (Super Admin - Menu Pro) • المتجر المباشر والرسمي للسيستم</span>
          </div>
          {onBackToHub && (
            <button
              onClick={onBackToHub}
              className="bg-white text-slate-900 border border-slate-200 px-2.5 py-0.5 rounded-lg text-[11px] font-bold hover:bg-white transition"
            >
              العودة للماستر 🔙
            </button>
          )}
        </aside>
      )}

      {/* Hero Header */}
      <div className="relative bg-gradient-to-b from-black/80 to-transparent p-6 sm:p-10 text-center space-y-3">
        {merchant.coverImgUrl && (
          <div className="absolute inset-0 z-0 opacity-20 overflow-hidden pointer-events-none">
            <SafeImage
              src={merchant.coverImgUrl}
              fallbackSrc={FALLBACK_RESTAURANT_COVER}
              alt="Cover"
              loading="eager"
              fetchPriority="high"
              width={1280}
              height={714}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="relative z-10 max-w-2xl mx-auto space-y-3">
          {merchant.logoUrl && (
            <SafeImage 
              src={merchant.logoUrl} 
              fallbackSrc={FALLBACK_LOGO_IMAGE}
              alt={merchant.businessName} 
              loading="eager"
              fetchPriority="high"
              width={112}
              height={112}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl mx-auto object-cover border-4 border-amber-500/60 shadow-2xl"
            />
          )}

          <h1 className="text-2xl sm:text-4xl font-black text-white">{merchant.businessName}</h1>
          {merchant.tagline && (
            <p className="text-amber-400 font-extrabold text-xs sm:text-sm">{merchant.tagline}</p>
          )}
          {merchant.bio && (
            <p className="text-slate-800 text-xs max-w-md mx-auto leading-relaxed">{merchant.bio}</p>
          )}

          <div className="flex flex-wrap justify-center items-center gap-3 pt-2 text-xs text-slate-800 font-bold">
            {merchant.phone && (
              <a href={`tel:${merchant.phone}`} className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-full border border-white/10">
                <Phone className="w-3.5 h-3.5 text-amber-400" />
                <span>{merchant.phone}</span>
              </a>
            )}
            {merchant.address && (
              <span className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-full border border-white/10">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                <span>{merchant.address}</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleSaveContact}
              className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 px-4 py-1.5 rounded-full font-black shadow-md cursor-pointer transition active:scale-95"
            >
              {savedContact ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
              <span>{savedContact ? 'تم حفظ البطاقة' : 'حفظ جهة الاتصال'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="sticky top-12 z-40 bg-black/80 backdrop-blur-md py-3 px-4 border-y border-white/10">
        <div className="flex gap-2 overflow-x-auto no-scrollbar max-w-2xl mx-auto">
          <button
            onClick={() => setActiveCategory('all')}
            className={`px-4 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition ${
              activeCategory === 'all'
                ? 'bg-amber-500 text-slate-950 shadow-lg'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            الكل ({merchant.items.length})
          </button>
          {merchant.categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.name)}
              className={`px-4 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition ${
                activeCategory === cat.name
                  ? 'bg-amber-500 text-slate-950 shadow-lg'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Items Grid */}
      <div className="flex-1 max-w-3xl mx-auto w-full p-4 sm:p-6 space-y-4 mb-24">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            style={{ backgroundColor: theme.cardBgColor }}
            className="p-4 rounded-3xl border border-white/10 flex items-center justify-between gap-4 shadow-lg hover:border-amber-500/50 transition-all duration-300"
          >
            <div className="flex items-start gap-3">
              <span className="text-3xl bg-black/40 p-2.5 rounded-2xl border border-white/10 shrink-0">
                {item.icon || '✨'}
              </span>
              <div className="space-y-1">
                <h3 className="font-extrabold text-white text-sm sm:text-base">{item.name}</h3>
                {item.desc && <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>}
                <span className="inline-block text-amber-400 font-black text-sm pt-1">
                  {item.price} {merchant.currency || 'TL'}
                </span>
              </div>
            </div>

            <button
              onClick={() => addToCart(item.name, item.price)}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2.5 rounded-2xl text-xs shrink-0 shadow-md transition"
            >
              + إضافة
            </button>
          </div>
        ))}
      </div>

      {/* Floating Bottom Cart & WhatsApp Order Bar */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-50 bg-white/95 border-t border-amber-500/40 p-4 backdrop-blur-xl shadow-2xl font-cairo">
          <div className="max-w-xl mx-auto flex items-center justify-between gap-4">
            <div>
              <span className="text-[10px] text-amber-300 font-bold block">إجمالي السلة ({(cart || []).reduce((s,i) => s + (i?.qty || 0), 0)} عناصر):</span>
              <span className="text-lg font-black text-white">{cartTotal} {merchant.currency || 'TL'}</span>
            </div>

            <button
              onClick={handleWhatsAppOrder}
              className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black px-6 py-3.5 rounded-2xl text-xs shadow-xl flex items-center gap-2 cursor-pointer hover:scale-105 transition"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الطلب عبر الواتساب 📱</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
