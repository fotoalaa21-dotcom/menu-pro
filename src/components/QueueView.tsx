import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Order, SiteSettings } from '../types';
import { 
  Loader2, Bell, Video, Play, Pause, SkipForward, SkipBack, 
  ExternalLink, Volume2, VolumeX, Sparkles, Tv, Settings2, 
  Heart, MessageCircle, Share2, Music, Check, LayoutGrid, Maximize2,
  Eye, EyeOff, Upload, Image as ImageIcon, Link as LinkIcon, Film, X
} from 'lucide-react';
import { SafeImage } from './SafeImage';

interface QueueViewProps {
  orders: Order[];
  siteSettings: SiteSettings;
  onNavigateView?: (view: any) => void;
}

interface TikTokReel {
  id: string;
  title: string;
  author: string;
  likes: string;
  views: string;
  musicTrack: string;
  videoUrl: string;
  posterUrl: string;
}

const DEFAULT_REELS: TikTokReel[] = [
  {
    id: 'reel-1',
    title: 'أشهى طاجن لحم بالخضار العثماني مع الأرز المعطر 🔥',
    author: '@restaurant.official',
    likes: '48.2K',
    views: '320K',
    musicTrack: 'الصوت الأصلي - ضيافة فاخرة 🎶',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-chef-cooking-a-dish-in-a-restaurant-kitchen-41551-large.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'reel-2',
    title: 'تحضير البيتزا الإيطالية على الحطب بالجبنة الفاخرة 🍕✨',
    author: '@restaurant.kitchen',
    likes: '89.5K',
    views: '850K',
    musicTrack: 'نغمات استرخاء الضيافة والأصالة 🎵',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-hands-of-a-chef-preparing-a-pizza-41549-large.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'reel-3',
    title: 'سر الكباب المشوي عالفحم وخلطة التتبيلة الخاصة 🥩🔥',
    author: '@restaurant.grill',
    likes: '112K',
    views: '1.2M',
    musicTrack: 'أجواء الشواء العائلية 🎶',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-chef-plating-a-gourmet-dish-41552-large.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'reel-4',
    title: 'تحضير الكنافة النابلسية القشطية بالقطر الدافئ 🍯',
    author: '@restaurant.sweets',
    likes: '63.7K',
    views: '540K',
    musicTrack: 'حلويات الشرق والأصالة 🎵',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-pouring-sauce-over-a-prepared-meal-41553-large.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1579372786545-d24232daf58c?auto=format&fit=crop&w=600&q=80',
  }
];

export const QueueView: React.FC<QueueViewProps> = ({ orders, siteSettings, onNavigateView }) => {
  const prepOrders = orders.filter(o => o.status === 'preparing' || o.status === 'pending');
  const readyOrders = orders.filter(o => o.status === 'ready');

  // Consume Settings from Admin
  const mediaSourceType = siteSettings.queueVideoSourceType || 'video_link';
  const activeVideoLink = siteSettings.queueVideoUrl || '';
  const uploadedVideoUrl = siteSettings.queueVideoFileUrl || '';
  const slideshowImages = (siteSettings.queueSlideshowImages && siteSettings.queueSlideshowImages.length > 0)
    ? siteSettings.queueSlideshowImages
    : [
        'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=80',
      ];
  const displayMode = siteSettings.queueDisplayMode || 'split';
  const bgColor = siteSettings.queueBgColor || '#0a0d14';
  const accentColor = siteSettings.queueAccentColor || siteSettings.themeColor || '#f59e0b';

  // Slideshow State
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);

  // Default TikTok Reels State
  const [currentReelIndex, setCurrentReelIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);

  // Sound Chime Alert Trigger when new ready orders arrive
  const [prevReadyCount, setPrevReadyCount] = useState<number>(readyOrders.length);
  useEffect(() => {
    if (readyOrders.length > prevReadyCount && siteSettings.enableQueueSound !== false) {
      try {
        const tone = siteSettings.queueSoundTone || 'bell';
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = tone === 'chime' ? 'sine' : tone === 'ding' ? 'triangle' : 'sine';
        const now = ctx.currentTime;
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.15);
        osc.frequency.setValueAtTime(783.99, now + 0.3);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.8);
      } catch (e) {
        console.log('Audio chime played:', e);
      }
    }
    setPrevReadyCount(readyOrders.length);
  }, [readyOrders.length, siteSettings.enableQueueSound, siteSettings.queueSoundTone, prevReadyCount]);

  const currentReel = DEFAULT_REELS[currentReelIndex];

  // Auto-advance slideshow every 6 seconds if active
  useEffect(() => {
    if (mediaSourceType !== 'slideshow' || slideshowImages.length <= 1) return;
    const interval = setInterval(() => {
      setActiveSlideIndex(prev => (prev + 1) % slideshowImages.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [mediaSourceType, slideshowImages]);

  // Auto-advance video reel every 12 seconds if enabled
  useEffect(() => {
    if (mediaSourceType !== 'reels' || !autoAdvance || !isPlaying) return;
    const interval = setInterval(() => {
      setCurrentReelIndex(prev => (prev + 1) % DEFAULT_REELS.length);
    }, 12000);
    return () => clearInterval(interval);
  }, [mediaSourceType, autoAdvance, isPlaying]);

  const handleNextReel = () => {
    setCurrentReelIndex(prev => (prev + 1) % DEFAULT_REELS.length);
  };

  const handlePrevReel = () => {
    setCurrentReelIndex(prev => (prev - 1 + DEFAULT_REELS.length) % DEFAULT_REELS.length);
  };

  // Helper to format YouTube/TikTok link into strictly validated Embed format
  const formatVideoEmbedUrl = (url: string): { isIframe: boolean; formattedUrl: string } => {
    if (!url) return { isIframe: false, formattedUrl: '' };
    const trimmed = url.trim();
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { isIframe: false, formattedUrl: '' };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { isIframe: false, formattedUrl: '' };
    }

    const host = parsed.hostname.toLowerCase();
    const isYouTubeHost = host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com';
    const isYoutuBeHost = host === 'youtu.be' || host === 'www.youtu.be';
    const isTikTokHost = host === 'tiktok.com' || host === 'www.tiktok.com';

    // YouTube watch / short URL
    if ((isYouTubeHost && parsed.pathname === '/watch') || isYoutuBeHost) {
      const rawId = isYouTubeHost
        ? (parsed.searchParams.get('v') || '')
        : parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(rawId)) {
        return {
          isIframe: true,
          formattedUrl: `https://www.youtube.com/embed/${rawId}?autoplay=1&mute=1&loop=1&playlist=${rawId}&controls=0`
        };
      }
      return { isIframe: false, formattedUrl: '' };
    }

    // Direct iframe embed link (strictly HTTPS YouTube/TikTok embed paths)
    if (
      parsed.protocol === 'https:' &&
      ((isYouTubeHost && parsed.pathname.startsWith('/embed/')) ||
        (isTikTokHost && parsed.pathname.startsWith('/embed/')))
    ) {
      return { isIframe: true, formattedUrl: parsed.toString() };
    }

    // Direct MP4 or video URL (strictly http/https)
    return { isIframe: false, formattedUrl: parsed.toString() };
  };

  // Sync document body background color with Queue screen background
  useEffect(() => {
    const originalBodyBg = document.body.style.backgroundColor;
    const originalOverflow = document.body.style.overflow;
    document.body.style.backgroundColor = bgColor;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.backgroundColor = originalBodyBg;
      document.body.style.overflow = originalOverflow;
    };
  }, [bgColor]);

  const primaryColor = siteSettings.themeColor || '#f59e0b';
  const brandName = siteSettings.brandName || 'مطعمنا المميز';

  const embedInfo = formatVideoEmbedUrl(activeVideoLink);

  return (
    <div 
      className="text-white p-0 m-0 max-w-none w-full h-screen flex flex-col justify-between relative overflow-hidden dir-rtl selection:bg-amber-500 selection:text-black transition-colors duration-500"
      style={{ backgroundColor: bgColor }}
    >
      {/* Main Responsive Grid Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 lg:gap-5 items-stretch p-2.5 sm:p-4 md:p-5 h-full overflow-hidden">
        
        {/* RIGHT PANEL: Video & Media Promotional Player */}
        {(displayMode === 'split' || displayMode === 'tiktok-only') && (
          <div className={`${displayMode === 'tiktok-only' ? 'lg:col-span-12' : 'lg:col-span-5'} bg-[#141822] rounded-3xl border border-slate-800 p-4 flex flex-col justify-between relative overflow-hidden shadow-2xl`}>
            {/* Media Player Container */}
            <div className="relative flex-1 rounded-2xl overflow-hidden bg-black flex items-center justify-center min-h-[380px] max-h-[560px] shadow-inner group">
              
              {/* Option 1: Link Video (TikTok / YouTube Embed or MP4) */}
              {mediaSourceType === 'video_link' && embedInfo.formattedUrl && (
                embedInfo.isIframe ? (
                  <iframe
                    src={embedInfo.formattedUrl}
                    title="Promotional Video"
                    className="w-full h-full rounded-2xl border-0"
                    allow="autoplay; encrypted-media"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={embedInfo.formattedUrl}
                    autoPlay
                    loop
                    muted={isMuted}
                    playsInline
                    className="w-full h-full object-cover rounded-2xl"
                  />
                )
              )}

              {/* Option 2: Uploaded Video File from Device */}
              {mediaSourceType === 'uploaded_video' && uploadedVideoUrl && (
                <video
                  src={uploadedVideoUrl}
                  autoPlay
                  loop
                  muted={isMuted}
                  playsInline
                  className="w-full h-full object-cover rounded-2xl"
                />
              )}

              {/* Option 3: Promotional Images Slideshow */}
              {mediaSourceType === 'slideshow' && slideshowImages.length > 0 && (
                <div className="relative w-full h-full overflow-hidden rounded-2xl">
                  <img
                    src={slideshowImages[activeSlideIndex]}
                    alt="Promotional Banner"
                    className="w-full h-full object-cover rounded-2xl transition-all duration-700 ease-in-out transform scale-100"
                  />
                  <div className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md px-3 py-1 rounded-xl border border-white/10 text-[10px] font-bold text-amber-300">
                    عروض {brandName} ✨ ({activeSlideIndex + 1} / {slideshowImages.length})
                  </div>
                </div>
              )}

              {/* Option 4: Default TikTok Food Video Reels */}
              {mediaSourceType === 'reels' && (
                <>
                  <video
                    key={currentReel.id}
                    src={currentReel.videoUrl}
                    poster={currentReel.posterUrl}
                    autoPlay={isPlaying}
                    loop
                    muted={isMuted}
                    playsInline
                    className="w-full h-full object-cover rounded-2xl"
                  />

                  {/* Dark Overlay Gradient */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

                  {/* Engagement Overlay Icons */}
                  <div className="absolute left-3 bottom-12 z-20 flex flex-col items-center gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-white/80 backdrop-blur-md flex items-center justify-center text-rose-500 shadow border border-white/10">
                        <Heart className="w-5 h-5 fill-rose-500" />
                      </div>
                      <span className="text-[10px] font-black text-white mt-1">{currentReel.likes}</span>
                    </div>

                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-white/80 backdrop-blur-md flex items-center justify-center text-amber-400 shadow border border-white/10">
                        <MessageCircle className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black text-white mt-1">{currentReel.views}</span>
                    </div>
                  </div>

                  {/* Video Info Text Banner at Bottom */}
                  <div className="absolute right-3 bottom-3 left-16 z-20 space-y-1">
                    <span className="bg-rose-600 text-white font-black text-[10px] px-2.5 py-0.5 rounded-full inline-block shadow">
                      {currentReel.author}
                    </span>
                    <p className="text-xs font-extrabold text-white leading-snug line-clamp-2 drop-shadow-md">
                      {currentReel.title}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] text-amber-300 font-bold pt-0.5">
                      <Music className="w-3 h-3 animate-spin" />
                      <span className="truncate">{currentReel.musicTrack}</span>
                    </div>
                  </div>

                  {/* Mute/Sound Toggle Top Right */}
                  <button
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                    className="absolute top-3 right-3 z-20 bg-white/80 hover:bg-white text-slate-900 border border-slate-200 shadow-xs p-2 rounded-full border border-white/20 transition shadow cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                  </button>
                </>
              )}

            </div>

            {/* Video Controls for Reels Mode */}
            {mediaSourceType === 'reels' && (
              <div className="mt-3 pt-2 border-t border-slate-800 flex justify-between items-center text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevReel}
                    className="p-2 bg-white hover:bg-slate-700 text-white rounded-xl transition cursor-pointer"
                    title="الفيديو السابق"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="p-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl transition cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-slate-950" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleNextReel}
                    className="p-2 bg-white hover:bg-slate-700 text-white rounded-xl transition cursor-pointer"
                    title="الفيديو التالي"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-[10px] text-slate-600 font-bold flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoAdvance}
                      onChange={(e) => setAutoAdvance(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-0"
                    />
                    <span>تبديل تلقائي للفيديوهات</span>
                  </label>
                </div>
              </div>
            )}

          </div>
        )}

        {/* LEFT PANEL: Live Kitchen & Queue Orders Status */}
        {(displayMode === 'split' || displayMode === 'queue-only') && (
          <div className={`${displayMode === 'queue-only' ? 'lg:col-span-12' : 'lg:col-span-7'} bg-[#141822] rounded-3xl border border-slate-800 p-5 flex flex-col justify-between shadow-2xl space-y-4`}>
            
            {/* Header Banner with Restaurant Logo & Name */}
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div 
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl shadow-xl border border-white/20 overflow-hidden shrink-0"
                  style={{ backgroundColor: primaryColor }}
                >
                  {siteSettings.logoUrl ? (
                    <SafeImage
                      src={siteSettings.logoUrl}
                      alt={brandName}
                      loading="eager"
                      className="w-full h-full object-cover rounded-2xl"
                      fallbackNode={<span className="text-slate-950">{siteSettings.logoEmoji || '🍽️'}</span>}
                    />
                  ) : (
                    <span className="text-slate-950">{siteSettings.logoEmoji || '🍽️'}</span>
                  )}
                </div>
                <div>
                  <h2 className="text-base sm:text-2xl font-black text-white tracking-tight leading-tight">
                    {brandName}
                  </h2>
                  <p className="text-xs font-bold text-amber-400 mt-0.5">
                    {siteSettings.restaurantTagline || siteSettings.brandSubtitle || 'أشهى المأكولات والمشويات والشاورما والكوكتيلات 🌯'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-black px-3 py-1 rounded-xl">
                  قيد التحضير: {prepOrders.length}
                </span>
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-black px-3 py-1 rounded-xl">
                  جاهز للاستلام: {readyOrders.length}
                </span>
              </div>
            </div>

            {/* Orders Columns Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
              
              {/* Preparing Column */}
              <div className="bg-[#141822] rounded-2xl p-4 border border-amber-500/30 flex flex-col shadow-inner">
                <div className="bg-amber-500/15 text-amber-300 font-black text-center py-2.5 px-3 rounded-xl text-xs sm:text-sm mb-3 border border-amber-500/30 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-300" /> قيد التحضير بالمطبخ
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[460px] pr-1">
                  {prepOrders.length === 0 ? (
                    <div className="text-center text-xs text-slate-400 py-10">لا توجد طلبات قيد التحضير الآن</div>
                  ) : (
                    prepOrders.map(o => (
                      <div key={o.id} className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-800 text-xs shadow-xs">
                        <div className="flex justify-between font-black text-amber-300 text-sm border-b border-slate-800 pb-1.5">
                          <span className="text-base font-black tabular-nums">طلب #{o.id}</span>
                          <span className="bg-amber-500/20 text-amber-300 px-2.5 py-0.5 rounded-md text-xs font-bold">{o.table}</span>
                        </div>
                        <div className="mt-2 text-xs text-slate-200 font-bold truncate">
                          الوجبات: {o.items.map(i => `${i.name} (${i.qty})`).join('، ')}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Ready for Pickup Column */}
              <div className="bg-[#141822] rounded-2xl p-4 border border-emerald-500/40 flex flex-col shadow-inner">
                <div className="bg-emerald-500/20 text-emerald-300 font-black text-center py-2.5 px-3 rounded-xl text-xs sm:text-sm mb-3 border border-emerald-500/40 flex items-center justify-center gap-2">
                  <Bell className="w-4 h-4 text-emerald-300" /> جاهز للاستلام الآن
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[460px] pr-1">
                  {readyOrders.length === 0 ? (
                    <div className="text-center text-xs text-slate-400 py-10">لا توجد طلبات جاهزة للاستلام حالياً</div>
                  ) : (
                    readyOrders.map(o => (
                      <div key={o.id} className="bg-emerald-950/70 text-white p-3.5 rounded-xl border border-emerald-500/50 text-xs shadow-md">
                        <div className="flex justify-between font-black text-emerald-300 text-sm border-b border-emerald-800/70 pb-1.5">
                          <span className="text-xl font-black tracking-wide text-emerald-300 tabular-nums">طلب #{o.id}</span>
                          <span className="bg-emerald-500 text-slate-950 font-black px-3 py-0.5 rounded-md text-xs">{o.table}</span>
                        </div>
                        <div className="mt-2 text-xs text-slate-100 font-bold truncate">
                          الوجبة: {o.items.map(i => `${i.name} (${i.qty})`).join('، ')}
                        </div>
                        <div className="mt-1.5 text-xs text-emerald-300 font-black flex justify-end">
                          تفضل باستلام الوجبة من الكاونتر ✓
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Bottom Footer Notice */}
            <div className="bg-[#090b10] p-3 rounded-2xl border border-slate-800 text-center text-xs text-slate-600 flex flex-col sm:flex-row justify-between items-center gap-2">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" /> نتمنى لكم وجبة شهية وأوقات ممتعة في {brandName}
              </span>
              <span className="text-[11px] text-amber-200/80 font-mono font-bold">
                {new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

          </div>
        )}

      </div>

    </div>
  );
};
