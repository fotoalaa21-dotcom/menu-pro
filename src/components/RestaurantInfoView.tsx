import React, { useState } from 'react';
import { SiteSettings, CustomerReview } from '../types';
import { AppLanguage, t } from '../utils/translations';
import { 
  MapPin, Phone, Wifi, Utensils, MessageSquare, Instagram, Facebook, 
  Clock, Copy, Check, Star, Sparkles, Navigation, Info, Crown,
  Home, Coffee, Smile, ChevronLeft, Heart, Send, Globe, ExternalLink, UserPlus
} from 'lucide-react';
import { FALLBACK_RESTAURANT_COVER } from '../utils/imageUpload';
import { WAITER_SERVICE_IMG, KDS_KITCHEN_IMG, RESTAURANT_COVER_IMG } from '../data/projectAssets';
import { SafeImage } from './SafeImage';
import { downloadVCardFile, normalizeSocialProfileUrl } from '../utils/vcard';

interface RestaurantInfoViewProps {
  siteSettings: SiteSettings;
  onNavigateToMenu: () => void;
  reviews: CustomerReview[];
  onAddReview: (review: Omit<CustomerReview, 'id' | 'date' | 'approved'>) => void;
  language?: AppLanguage;
}

export const RestaurantInfoView: React.FC<RestaurantInfoViewProps> = ({
  siteSettings,
  onNavigateToMenu,
  reviews,
  onAddReview,
  language = 'ar',
}) => {
  const isRTL = language === 'ar';
  const [activeInfoTab, setActiveInfoTab] = useState<'about' | 'contact'>('about');
  const [copiedWifi, setCopiedWifi] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [savedVCard, setSavedVCard] = useState(false);

  // Review Form state
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const primaryColor = siteSettings.aiThemeConfig?.primaryColor || '#a84223';

  const handleSaveContact = () => {
    const socials = [
      siteSettings.instagram ? { label: 'Instagram', url: normalizeSocialProfileUrl('instagram', siteSettings.instagram) } : null,
      siteSettings.facebook ? { label: 'Facebook', url: normalizeSocialProfileUrl('facebook', siteSettings.facebook) } : null,
      siteSettings.tiktok ? { label: 'TikTok', url: normalizeSocialProfileUrl('tiktok', siteSettings.tiktok) } : null,
      siteSettings.snapchat ? { label: 'Snapchat', url: normalizeSocialProfileUrl('snapchat', siteSettings.snapchat) } : null,
    ].filter((s): s is { label: string; url: string } => Boolean(s && s.url));

    downloadVCardFile(
      {
        fullName: siteSettings.brandName || 'Menu Pro',
        organization: siteSettings.brandName || 'Menu Pro',
        title: siteSettings.brandSubtitle || '',
        phone: siteSettings.phone || '',
        whatsapp: siteSettings.whatsappNumber || siteSettings.phone || '',
        address: siteSettings.address || '',
        mapsUrl: siteSettings.googleMapsUrl || '',
        websiteUrl: typeof window !== 'undefined' ? window.location.href : '',
        note: [siteSettings.aboutStory, siteSettings.workingHours ? `ساعات العمل: ${siteSettings.workingHours}` : '']
          .filter(Boolean)
          .join(' • '),
        socials,
      },
      siteSettings.slug || siteSettings.brandName
    );
    setSavedVCard(true);
    setTimeout(() => setSavedVCard(false), 2500);
  };

  const handleCopyWifi = () => {
    if (siteSettings.wifiPassword) {
      navigator.clipboard.writeText(siteSettings.wifiPassword);
      setCopiedWifi(true);
      setTimeout(() => setCopiedWifi(false), 2500);
    }
  };

  const handleCopyPhone = (phoneNumber: string) => {
    navigator.clipboard.writeText(phoneNumber);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2500);
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName.trim() || !comment.trim()) return;

    onAddReview({
      customerName: reviewerName,
      rating,
      comment,
    });

    setReviewerName('');
    setComment('');
    setRating(5);
    setReviewSubmitted(true);
    setTimeout(() => setReviewSubmitted(false), 5000);
  };

  // Only display approved reviews on public site
  const approvedReviews = reviews.filter(r => r.approved);

  return (
    <div 
      dir={isRTL ? 'rtl' : 'ltr'} 
      className="text-[#1c1917] font-cairo selection:bg-amber-400 selection:text-slate-950 min-h-screen pb-4"
    >
      <div className="max-w-xl mx-auto px-2.5 sm:px-4 py-2 space-y-4">

        {/* 1. GORGEOUS CUSTOMIZABLE HEADER BANNER CARD */}
        <div className="relative w-full h-40 sm:h-44 rounded-3xl overflow-hidden shadow-md border border-[#e7dfd5] bg-stone-900 animate-fadeIn">
          <SafeImage 
            src={siteSettings.aboutHeaderImg || siteSettings.coverImgUrl || siteSettings.bannerUrl || FALLBACK_RESTAURANT_COVER} 
            fallbackSrc={FALLBACK_RESTAURANT_COVER}
            alt="غلاف المطعم والضيافة" 
            loading="eager"
            fetchPriority="high"
            width={1280}
            height={714}
            className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-4 right-4 text-white text-right space-y-1">
            <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-2.5 py-0.5 rounded-full shadow-sm inline-block">
              أهلاً بكم في ضيافتنا 🌸
            </span>
            <h1 className="text-sm sm:text-base font-black drop-shadow">
              {siteSettings.brandName || 'Menu Pro'}
            </h1>
            <p className="text-[10px] text-stone-200 truncate font-semibold max-w-[280px]">
              {siteSettings.brandSubtitle || 'أطيب المأكولات بجودة ونظافة فائقة'}
            </p>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* UNIFIED CONTAINER: STORY, BADGES, AND CONTACT DETAILS TOGETHER */}
        {/* ========================================================================= */}
        <div className="space-y-4 animate-fadeIn">
          {/* Main Story & Vision Card */}
          <div className="bg-white p-5 rounded-3xl border border-[#e7dfd5] space-y-3.5 shadow-sm text-center">
            <span className="text-[11px] font-black uppercase tracking-wider block" style={{ color: primaryColor }}>
              {siteSettings.aboutVisionLabel || 'عن التميز والضيافة'}
            </span>
            
            <h2 className="text-base sm:text-lg font-black text-[#1c1917] leading-snug">
              {siteSettings.aboutTitle || 'بيئة مستوحاة'}{' '}
              <span style={{ color: primaryColor }}>
                {siteSettings.aboutTitleAccent || 'بلمسة عصرية راقية'}
              </span>
            </h2>

            <p className="text-[#57534e] text-xs sm:text-sm leading-relaxed max-w-lg mx-auto font-medium">
              {siteSettings.aboutStory || (
                <>
                  في <strong className="font-black" style={{ color: primaryColor }}>{siteSettings.brandName || 'Menu Pro'}</strong> نحن لا نقدم مجرد مكان للطعام أو الجلوس، بل نبتكر مساحة دافئة وأنيقة تمنحك شعور الاسترخاء التام وتناول ألذ الوجبات بلمسة من روح الضيافة الأصيلة.
                </>
              )}
            </p>

            {/* VIP & Quality Badges Grid (Identical to reference screenshot) */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              {/* 100% Home Comfort Badge */}
              <div className="bg-[#1c1917] text-white p-3.5 sm:p-4 rounded-2xl border-2 border-[#d97706]/60 text-center shadow-md space-y-1 relative overflow-hidden group">
                <div className="w-8 h-8 rounded-full bg-[#d97706]/20 border border-[#d97706]/50 flex items-center justify-center mx-auto text-[#f59e0b]">
                  <Star className="w-4 h-4 fill-[#f59e0b] text-[#f59e0b]" />
                </div>
                <div className="text-xl sm:text-2xl font-black text-[#f59e0b] font-serif">
                  100%
                </div>
                <div className="text-[10px] sm:text-[11px] text-stone-300 font-bold">
                  أجواء منزلية مريحة
                </div>
              </div>

              {/* VIP Family Privacy Badge */}
              <div className="bg-[#1c1917] text-white p-3.5 sm:p-4 rounded-2xl border-2 border-[#d97706]/60 text-center shadow-md space-y-1 relative overflow-hidden group">
                <div className="w-8 h-8 rounded-full bg-[#d97706]/20 border border-[#d97706]/50 flex items-center justify-center mx-auto text-[#f59e0b]">
                  <Crown className="w-4 h-4 text-[#f59e0b]" />
                </div>
                <div className="text-xl sm:text-2xl font-black text-[#f59e0b] font-serif">
                  VIP
                </div>
                <div className="text-[10px] sm:text-[11px] text-stone-300 font-bold">
                  خصوصية عائلية VIP
                </div>
              </div>
            </div>
          </div>

          {/* Ambiance & Clean Environment Card */}
          <div className="bg-white p-4.5 rounded-3xl border border-[#e7dfd5] text-center space-y-2.5 shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#fdf2ee] flex items-center justify-center border border-[#f5c7b9]" style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}>
              <Home className="w-6 h-6" />
            </div>
            <h3 className="text-sm sm:text-base font-black text-[#1c1917]">
              {siteSettings.aboutFeatureHomeTitle || 'أجواء منزلية وضيافة راقية'}
            </h3>
            <p className="text-[#57534e] text-xs leading-relaxed max-w-md mx-auto">
              {siteSettings.aboutFeatureHomeDesc || 'مساحات مخصصة للجلسات العائلية والأفراد بتجهيزات متكاملة، نظافة فائقة وأجواء هادئة تليق بذوقكم الرفيع.'}
            </p>
          </div>

          {/* 📸 Photo Gallery Section (جولة مصورة في أرجاء مطعمنا) - Fully Customizable */}
          <div className="bg-white p-4.5 rounded-3xl border border-[#e7dfd5] shadow-sm space-y-3">
            <h3 className="font-black text-xs text-[#1c1917] flex items-center gap-1.5 justify-center">
              <span style={{ color: primaryColor }}>📸</span>
              <span>جولة مصورة في أرجاء مطعمنا</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden shadow-inner border border-slate-100 relative group">
                <SafeImage 
                  src={siteSettings.aboutGalleryImg1 || WAITER_SERVICE_IMG} 
                  fallbackSrc={FALLBACK_RESTAURANT_COVER}
                  alt="جلسات المطعم" 
                  loading="lazy"
                  width={400}
                  height={300}
                  className="w-full h-full object-cover group-hover:scale-110 transition duration-500"
                />
              </div>
              <div className="aspect-[4/3] rounded-2xl overflow-hidden shadow-inner border border-slate-100 relative group">
                <SafeImage 
                  src={siteSettings.aboutGalleryImg2 || KDS_KITCHEN_IMG} 
                  fallbackSrc={FALLBACK_RESTAURANT_COVER}
                  alt="تحضير الطعام" 
                  loading="lazy"
                  width={400}
                  height={300}
                  className="w-full h-full object-cover group-hover:scale-110 transition duration-500"
                />
              </div>
              <div className="aspect-[4/3] rounded-2xl overflow-hidden shadow-inner border border-slate-100 relative group">
                <SafeImage 
                  src={siteSettings.aboutGalleryImg3 || RESTAURANT_COVER_IMG} 
                  fallbackSrc={FALLBACK_RESTAURANT_COVER}
                  alt="أطباق مميزة" 
                  loading="lazy"
                  width={400}
                  height={300}
                  className="w-full h-full object-cover group-hover:scale-110 transition duration-500"
                />
              </div>
            </div>
            <p className="text-[9px] text-[#78716c] text-center font-bold">جلسات هادئة • إضاءة دافئة • مقاعد مريحة • طهي طازج يومي</p>
          </div>

          {/* ========================================================================= */}
          {/* CONTACT DETAILS & COMMUNICATIONS (تواصل معنا والعنوان والهاتف) */}
          {/* ========================================================================= */}
          <div className="space-y-4 pt-2">
            <div className="text-center space-y-0.5">
              <span className="text-[#a84223] text-[10px] font-black uppercase tracking-wider block" style={{ color: primaryColor }}>معلومات الاتصال</span>
              <h3 className="text-sm sm:text-base font-black text-[#1c1917]">طرق التواصل والعنوان المباشر 📞</h3>
            </div>

            {/* Address & City Badge */}
            <div className="bg-white p-4.5 rounded-3xl border border-[#e7dfd5] space-y-3 shadow-sm text-center">
              <div className="inline-flex items-center gap-2 bg-[#fdf2ee] text-[#a84223] text-xs sm:text-sm font-black px-4 py-2 rounded-2xl border border-[#f5c7b9]" style={{ color: primaryColor, backgroundColor: primaryColor + '10', borderColor: primaryColor + '30' }}>
                <MapPin className="w-4 h-4" style={{ color: primaryColor }} />
                <span>{siteSettings.address || 'تركيا - اسطنبول - الفاتح'}</span>
              </div>

              {/* Working Hours */}
              <div className="bg-[#fcfaf6] p-3 rounded-2xl border border-[#e7dfd5] text-xs space-y-1.5">
                <div className="flex justify-between items-center text-[#57534e]">
                  <span className="font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" style={{ color: primaryColor }} /> ساعات العمل اليومية:
                  </span>
                  <span className="font-black text-[#1c1917]">{siteSettings.workingHours || '10:00 AM - 02:00 AM'}</span>
                </div>
                <div className="flex justify-between items-center text-[#57534e] border-t border-[#e7dfd5] pt-1.5">
                  <span className="font-bold flex items-center gap-1">🛵 خدمة التوصيل:</span>
                  <span className="font-black text-emerald-700">{siteSettings.deliveryPhone || siteSettings.phone || 'متاحة طوال اليوم'}</span>
                </div>
              </div>
            </div>

            {/* Direct Phone & WhatsApp Call Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Main Phone Call */}
              <a
                href={`tel:${siteSettings.phone || '+905551234567'}`}
                className="bg-white hover:bg-[#fcfaf6] p-3.5 rounded-2xl border border-[#e7dfd5] flex items-center justify-between transition shadow-xs group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#fdf2ee] text-[#a84223] flex items-center justify-center group-hover:scale-105 transition" style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}>
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-[#1c1917]">الاتصال المباشر</h4>
                    <span className="text-[11px] font-bold text-[#57534e] font-mono">
                      {siteSettings.phone || '+90 555 123 4567'}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-black px-2.5 py-1 rounded-xl" style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}>
                  اتصال 📞
                </span>
              </a>

              {/* WhatsApp Direct Message */}
              <a
                href={`https://wa.me/${(siteSettings.whatsappNumber || siteSettings.phone || '905551234567').replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white hover:bg-[#fcfaf6] p-3.5 rounded-2xl border border-[#e7dfd5] flex items-center justify-between transition shadow-xs group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-[#1c1917]">محادثة واتساب</h4>
                    <span className="text-[11px] font-bold text-[#57534e] font-mono">
                      {siteSettings.whatsappNumber || siteSettings.phone || '+90 555 123 4567'}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl">
                  محادثة 💬
                </span>
              </a>
            </div>

            {/* Save Contact (vCard .vcf) Primary Action for NFC / QR Visitors */}
            <button
              type="button"
              onClick={handleSaveContact}
              className="w-full py-3.5 px-4 rounded-2xl text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition active:scale-[0.98] cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              {savedVCard ? <Check className="w-4.5 h-4.5" /> : <UserPlus className="w-4.5 h-4.5" />}
              <span>{savedVCard ? 'تم تحميل بطاقة جهة الاتصال بنجاح' : 'حفظ جهة الاتصال في هاتفك (vCard)'}</span>
            </button>

            {/* Social Media Channels Row */}
            <div className="bg-white p-4 rounded-3xl border border-[#e7dfd5] text-center space-y-2.5 shadow-sm">
              <h4 className="text-xs font-black text-[#1c1917]">شبكات التواصل الاجتماعي</h4>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                {/* Instagram */}
                <a
                  href={siteSettings.instagram ? (siteSettings.instagram.startsWith('http') ? siteSettings.instagram : `https://instagram.com/${siteSettings.instagram.replace('@', '')}`) : 'https://instagram.com'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-2xl bg-[#fdf2ee] text-[#a84223] flex items-center justify-center hover:bg-[#a84223] hover:text-white transition shadow-xs"
                  style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}
                  title="Instagram"
                >
                  <Instagram className="w-5 h-5" />
                </a>

                {/* Facebook */}
                <a
                  href={siteSettings.facebook ? (siteSettings.facebook.startsWith('http') ? siteSettings.facebook : `https://facebook.com/${siteSettings.facebook}`) : 'https://facebook.com'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-2xl bg-[#fdf2ee] text-[#a84223] flex items-center justify-center hover:bg-[#a84223] hover:text-white transition shadow-xs"
                  style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}
                  title="Facebook"
                >
                  <Facebook className="w-5 h-5" />
                </a>

                {/* TikTok */}
                <a
                  href={siteSettings.tiktok ? (siteSettings.tiktok.startsWith('http') ? siteSettings.tiktok : `https://tiktok.com/${siteSettings.tiktok}`) : 'https://tiktok.com'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-2xl bg-[#fdf2ee] text-[#a84223] flex items-center justify-center hover:bg-[#a84223] hover:text-white transition shadow-xs text-sm font-black"
                  style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}
                  title="TikTok"
                >
                  🎵
                </a>

                {/* Snapchat */}
                <a
                  href={siteSettings.snapchat ? (siteSettings.snapchat.startsWith('http') ? siteSettings.snapchat : `https://snapchat.com/add/${siteSettings.snapchat.replace('@', '')}`) : 'https://snapchat.com'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-2xl bg-[#fdf2ee] flex items-center justify-center hover:bg-[#a84223] hover:text-white transition shadow-xs text-sm"
                  style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}
                  title="Snapchat"
                >
                  👻
                </a>
              </div>
            </div>

            {/* Google Maps Live Card */}
            <div className="bg-white rounded-3xl border border-[#e7dfd5] overflow-hidden shadow-sm space-y-3 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#fdf2ee] flex items-center justify-center" style={{ color: primaryColor, backgroundColor: primaryColor + '10' }}>
                    <Navigation className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-black text-[#1c1917]">الموقع على خرائط Google</h4>
                </div>
                <a
                  href={siteSettings.googleMapsUrl || `https://maps.google.com/?q=${encodeURIComponent(siteSettings.address || 'Istanbul Fatih')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 text-white text-xs font-black rounded-xl transition flex items-center gap-1 shadow-xs active:scale-95"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Map visual preview banner */}
              <div className="w-full h-36 rounded-2xl bg-[#f2ece2] relative overflow-hidden border border-[#e7dfd5] flex items-center justify-center">
                <SafeImage 
                  src="https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=75&fm=webp" 
                  fallbackSrc={FALLBACK_RESTAURANT_COVER}
                  alt="خريطة الموقع" 
                  loading="lazy"
                  width={800}
                  height={288}
                  className="w-full h-full object-cover opacity-70"
                />
                <div className="absolute inset-0 bg-black/25 flex flex-col items-center justify-center p-3 text-center text-white space-y-1">
                  <MapPin className="w-8 h-8 text-[#f59e0b] drop-shadow-md animate-bounce" />
                  <span className="text-xs font-black drop-shadow">{siteSettings.address || 'اسطنبول - الفاتح'}</span>
                  <span className="text-[10px] text-stone-200 font-bold">انقر للفتح والتوجيه المباشر بالـ GPS</span>
                </div>
              </div>
            </div>

            {/* Free High-Speed WiFi Card */}
            {siteSettings.enableWifiSharing !== false && siteSettings.wifiName && (
              <div className="bg-white p-4 rounded-3xl border border-[#e7dfd5] space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <Wifi className="w-4 h-4" />
                    </div>
                    <h4 className="text-xs font-black text-[#1c1917]">واي فاي مجاني لضيوفنا 📶</h4>
                  </div>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold border border-emerald-200">
                    اتصال فائق السرعة
                  </span>
                </div>

                <div className="bg-[#fcfaf6] p-3 rounded-2xl border border-[#e7dfd5] space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#57534e]">
                    <span>اسم الشبكة:</span>
                    <strong className="font-mono text-[#1c1917] font-black">{siteSettings.wifiName}</strong>
                  </div>
                  {siteSettings.wifiPassword && (
                    <div className="flex justify-between text-[#57534e] border-t border-[#e7dfd5] pt-1.5">
                      <span>كلمة السر:</span>
                      <strong className="font-mono text-emerald-700 font-black">{siteSettings.wifiPassword}</strong>
                    </div>
                  )}
                </div>

                {siteSettings.wifiPassword && (
                  <button
                    onClick={handleCopyWifi}
                    className="w-full text-white font-black py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {copiedWifi ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedWifi ? 'تم نسخ كلمة السر بنجاح ✅' : 'نسخ كلمة السر'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Customer Reviews Section */}
          {siteSettings.enableCustomerReviews !== false && (
            <div className="space-y-3 pt-1">
              <div className="text-center space-y-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider block" style={{ color: primaryColor }}>انطباعات الزوار</span>
                <h3 className="text-sm sm:text-base font-black text-[#1c1917]">آراء وتقييمات ضيوفنا الكرام ⭐</h3>
              </div>

              {approvedReviews.length > 0 ? (
                <div className="space-y-2.5">
                  {approvedReviews.slice(0, 4).map((rev) => (
                    <div key={rev.id} className="bg-white p-3.5 rounded-2xl border border-[#e7dfd5] shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#fdf2ee] text-[#a84223] flex items-center justify-center font-bold text-xs border border-[#f5c7b9]" style={{ color: primaryColor, backgroundColor: primaryColor + '10', borderColor: primaryColor + '30' }}>
                            {rev.customerName.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-black text-xs text-[#1c1917]">{rev.customerName}</h4>
                            <span className="text-[9px] text-[#78716c]">{rev.date}</span>
                          </div>
                        </div>
                        <div className="flex text-amber-500 gap-0.5">
                          {[...Array(rev.rating)].map((_, i) => (
                            <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-[#57534e] leading-relaxed italic">
                        "{rev.comment}"
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white p-4 rounded-2xl border border-[#e7dfd5] text-center text-xs text-[#78716c]">
                  كن أول من يشاركنا انطباعه وتقييمه لتجربة الطعام معنا!
                </div>
              )}

              {/* Add Review Form */}
              <div className="bg-white p-4 rounded-2xl border border-[#e7dfd5] space-y-3 shadow-xs">
                <h4 className="text-xs font-black text-[#1c1917]">أضف تقييمك وانطباعك 📝</h4>
                {reviewSubmitted ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center text-emerald-800 text-xs font-bold">
                    🎉 شكراً لك! تم استلام تقييمك بنجاح.
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <input 
                        type="text" 
                        required
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                        placeholder="اسمك الكريم" 
                        className="bg-[#fcfaf6] border border-[#e7dfd5] rounded-xl px-3 py-2 text-xs font-bold text-[#1c1917] focus:outline-none focus:border-[#a84223]"
                      />
                      <div className="flex items-center justify-center gap-1 bg-[#fcfaf6] border border-[#e7dfd5] rounded-xl px-2 py-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setRating(star)}
                            className="cursor-pointer"
                          >
                            <Star className={`w-4 h-4 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea 
                      required
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={2}
                      placeholder="شاركنا رأيك في جودة الأطباق وسرعة الخدمة..." 
                      className="w-full bg-[#fcfaf6] border border-[#e7dfd5] rounded-xl p-2.5 text-xs text-[#1c1917] focus:outline-none focus:border-[#a84223] resize-none"
                    />

                    <button
                      type="submit"
                      className="w-full text-white font-black py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm"
                      style={{ backgroundColor: primaryColor }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>إرسال التقييم</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
