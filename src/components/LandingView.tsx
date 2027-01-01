import React, { useState } from 'react';
import {
  Smartphone,
  Monitor,
  Check,
  MessageSquare,
  Globe2,
  Phone,
  ArrowLeft,
  ArrowRight,
  Layers,
  ChefHat,
  Tablet,
  Truck,
  MapPin,
  Palette,
  Tv,
  ExternalLink,
  QrCode,
  Wifi,
  ChevronDown,
  Utensils,
  ShoppingBag,
  Printer,
  GitBranch,
  FileSpreadsheet,
  ShieldCheck,
} from 'lucide-react';
import { SiteSettings, SubscriptionPlan, AppLanguage } from '../types';
import { LegalModal } from './LegalModal';
import { landingTranslations } from '../data/landingTranslations';
import { HeroSystemHardwareMockup } from './landing/HeroSystemHardwareMockup';
import { LiveMenuPreview } from './LiveMenuPreview';
import { MenuProLogo } from './common/MenuProLogo';
import { applyImageFallback } from '../utils/imageUpload';
import {
  initialCategories,
  initialMenuItems,
  initialOffers,
  initialOrders,
  initialCustomerReviews,
} from '../data/initialData';
import {
  HERO_ECOSYSTEM_IMG,
  POS_COUNTER_IMG,
  WAITER_SERVICE_IMG,
  KDS_KITCHEN_IMG,
  QUEUE_PICKUP_IMG,
  RESTAURANT_COVER_IMG,
  HERO_HOSPITALITY_TABLE_IMG,
  NFC_MENU_SHOWCASE_IMG,
} from '../data/projectAssets';
import { INTEGRATIONS_CATALOG } from '../data/integrationsCatalog';

interface LandingViewProps {
  siteSettings: SiteSettings;
  plans: SubscriptionPlan[];
  onNavigate: (view: string) => void;
  onOpenRegisterModal: () => void;
  language?: AppLanguage;
}

type EcosystemModuleId = 'pos' | 'dashboard' | 'waiter' | 'kds' | 'queue';
type HeroStageMode = 'editorial' | 'live-menu' | 'hardware';
type PricingCurrency = 'TRY' | 'USD' | 'SAR';

const stripDecorativeEmoji = (value: string): string =>
  value.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/•+/g, '').trim();

export const LandingView: React.FC<LandingViewProps> = ({
  siteSettings,
  onNavigate,
  onOpenRegisterModal,
  language = 'ar',
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [currency, setCurrency] = useState<PricingCurrency>('TRY');
  const [activeModule, setActiveModule] = useState<EcosystemModuleId>('pos');
  const [heroStageMode, setHeroStageMode] = useState<HeroStageMode>('editorial');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [legalModalTab, setLegalModalTab] = useState<'privacy' | 'terms' | 'kvkk' | null>(null);

  const cms = siteSettings.landingContent || {};
  const safeLang: AppLanguage =
    language === 'en' || language === 'tr' || language === 'ar' ? language : 'ar';
  const t = landingTranslations[safeLang] || landingTranslations.ar;
  const isRtl = t.dir === 'rtl';
  const DirectionArrow = isRtl ? ArrowLeft : ArrowRight;

  const featureIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    '01': QrCode,
    '02': FileSpreadsheet,
    '03': Monitor,
    '04': Printer,
    '05': Tablet,
    '06': Truck,
    '07': GitBranch,
    '08': Tv,
  };

  const serviceIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    ads_design: Palette,
    menu_entry: Layers,
    google_maps_connect: MapPin,
    custom_domain_connect: Globe2,
    delivery_connect: Truck,
    mobile_app_dev: Smartphone,
  };

  // =========================================================================
  // 1. LOCALIZED COMMERCIAL CONTENT (TA3ME-INSPIRED STRUCTURE FOR MENU PRO)
  // =========================================================================
  const heroCopy =
    safeLang === 'tr'
      ? {
          eyebrow: 'Menu Pro · Dijital QR Menü ve Restoran Yönetim Sistemi (POS)',
          title: '3 Dilli Akıllı QR Menü, Bulut Kasa ve Mutfak Sistemi Tek Platformda',
          subtitle:
            'Uygulama indirmeden saniyeler içinde açılan dijital menünüzü oluşturun; masa, gel-al ve paket siparişlerini %0 komisyonla yönetin, fiyatları anında güncelleyin.',
          primaryCta: '14 Gün Ücretsiz Dene',
          secondaryCta: 'Canlı Menüyü İncele',
          trustItems: [
            '14 gün ücretsiz deneme',
            'Siparişlerde %0 komisyon',
            'Uygulama indirme gerekmez',
          ],
        }
      : safeLang === 'en'
      ? {
          eyebrow: 'Menu Pro · Tri-Lingual QR Menu & Cloud Restaurant POS',
          title: 'Smart 3-Language QR Menu, Cloud POS & Kitchen System in One Platform',
          subtitle:
            'Launch an instant digital menu with zero app downloads, import items from photos or PDF, update prices anytime without reprinting QR stands, and take orders with 0% commission.',
          primaryCta: 'Start 14-Day Free Trial',
          secondaryCta: 'Explore Live Menu',
          trustItems: [
            '14-day free trial',
            '0% order commission',
            'No app download required',
          ],
        }
      : {
          eyebrow: 'Menu Pro · المنيو الإلكتروني ونظام إدارة المطاعم السحابي (POS)',
          title: 'منيو إلكتروني بـ 3 لغات ونظام كاشير ومطبخ متكامل في منصة واحدة',
          subtitle:
            'أنشئ منيو QR وبطاقات NFC تفتح في أقل من ثانيتين دون تحميل تطبيق، استورد أصنافك من الصور أو PDF، عدّل أسعارك لحظياً دون إعادة الطباعة، واستقبل طلبات الصالة والتوصيل بعمولة 0%.',
          primaryCta: 'ابدأ تجربة مجانية 14 يوماً',
          secondaryCta: 'جرّب المنيو الحي الآن',
          trustItems: [
            'تجربة مجانية 14 يوماً',
            '0% عمولة على الطلبات',
            'يعمل فوراً بدون تحميل تطبيق',
          ],
        };

  const proofMetrics =
    safeLang === 'tr'
      ? [
          { value: '14 Gün', label: 'Kredi kartsız ücretsiz tam deneme süresi' },
          { value: '0%', label: 'Masa, gel-al ve paket siparişlerinde komisyon' },
          { value: '3 Dil', label: 'Tek menüde Arapça, Türkçe ve İngilizce' },
          { value: '80mm', label: 'Mutfak, ızgara ve bar için otomatik fiş yazdırma' },
        ]
      : safeLang === 'en'
      ? [
          { value: '14 Days', label: 'Full free trial with zero card required' },
          { value: '0%', label: 'Commission on dine-in, takeaway & delivery' },
          { value: '3 Langs', label: 'Arabic, Turkish & English in one single menu' },
          { value: '80mm', label: 'Auto thermal routing for kitchen, grill & bar' },
        ]
      : [
          { value: '14 يوماً', label: 'تجربة مجانية كاملة قبل الاشتراك' },
          { value: '0%', label: 'عمولة على طلبات الصالة والاستلام والتوصيل' },
          { value: '3 لغات', label: 'العربية والتركية والإنجليزية في منيو واحد' },
          { value: '80mm', label: 'طباعة حرارية تلقائية لأقسام المطبخ والمشاوي' },
        ];

  const howItWorksCopy =
    safeLang === 'tr'
      ? {
          eyebrow: 'Hızlı Başlangıç',
          title: 'Restoranınız 3 kolay adımda yayında',
          subtitle: 'Karmaşık kurulum veya teknik bilgi gerektirmez; dakikalar içinde ilk siparişinizi alın.',
          steps: [
            {
              num: '01',
              title: 'Menünüzü saniyeler içinde aktarın',
              desc: 'Ürünlerinizi tek tek ekleyin veya mevcut menünüzü fotoğraf, PDF ya da Excel dosyasından yapay zeka ile otomatik içe aktarın.',
              meta: 'AI İçe Aktarma · Fotoğraf · PDF · Excel',
            },
            {
              num: '02',
              title: 'QR kodlarınızı ve NFC standlarınızı yerleştirin',
              desc: 'Masalara ve şubelere özel baskıya hazır QR tasarımlarını indirin. Fiyatlar değişse bile QR kodlarını asla yeniden basmanız gerekmez.',
              meta: 'Baskıya Hazır QR · NFC Uyumlu · Şube Bazlı',
            },
            {
              num: '03',
              title: 'Siparişleri anında kasa ve mutfağa iletin',
              desc: 'Sesli bildirimle siparişleri karşılayın; kasa, garson tableti ve 80mm termal mutfak yazıcılarına otomatik yönlendirin.',
              meta: 'Sesli Uyarı · 80mm Yazıcı · Anlık Rapor',
            },
          ],
        }
      : safeLang === 'en'
      ? {
          eyebrow: 'Quick Onboarding',
          title: 'Go live in 3 simple steps',
          subtitle: 'No hardware headaches or setup fees—take your first digital order in minutes.',
          steps: [
            {
              num: '01',
              title: 'Import your menu in minutes',
              desc: 'Add dishes manually or upload your existing menu photo, PDF, or Excel sheet for fast AI-assisted product import.',
              meta: 'AI Import · Photo · PDF · Excel',
            },
            {
              num: '02',
              title: 'Download print-ready QR & NFC stands',
              desc: 'Generate clean table tent QR designs for every table and branch. Update prices or photos anytime without ever reprinting.',
              meta: 'Print-Ready QR · NFC Stands · Multi-Branch',
            },
            {
              num: '03',
              title: 'Receive orders with sound alerts & auto-printing',
              desc: 'Accept dine-in, takeaway, and delivery orders in one panel with automatic 80mm thermal ticket routing to kitchen stations.',
              meta: 'Audio Alerts · 80mm ESC/POS · Live Reports',
            },
          ],
        }
      : {
          eyebrow: 'كيف تبدأ خلال دقائق',
          title: 'مطعمك جاهز لاستقبال الطلبات في 3 خطوات',
          subtitle: 'بدون تعقيد تقني أو رسوم تأسيس — أطلق منيو مطعمك وكاشيرك السحابي اليوم.',
          steps: [
            {
              num: '01',
              title: 'أضف أصنافك أو استورد المنيو بالذكاء الاصطناعي',
              desc: 'ارفع صور المنيو الورقي أو ملف PDF أو Excel ليتم تحويل أصنافك وأسعارك تلقائياً خلال دقائق مع دعم العربية والتركية والإنجليزية.',
              meta: 'استيراد ذكي · صور · PDF · Excel',
            },
            {
              num: '02',
              title: 'نزّل رموز QR وستاندات الطاولات الجاهزة للطباعة',
              desc: 'صمّم وحمّل رموز QR أو فعّل بطاقات NFC لكل طاولة وفرع. عند تعديل أي سعر أو طبق تتحدث القائمة فوراً دون إعادة طباعة.',
              meta: 'تصاميم QR للطباعة · ستاند NFC · تحديث لحظي',
            },
            {
              num: '03',
              title: 'استقبل الطلبات مع تنبيه صوتي وطباعة للأقسام',
              desc: 'تصل طلبات الصالة والاستلام والتوصيل مباشرة للوحة التحكم وتُطبع تلقائياً على طابعات 80mm في المطبخ والمشاوي والعصائر.',
              meta: 'تنبيه صوتي · طباعة 80mm · تقارير فورية',
            },
          ],
        };

  const orderChannelsCopy =
    safeLang === 'tr'
      ? {
          eyebrow: 'Tüm Satış Kanalları Tek Panelde',
          title: 'Masa, Gel-Al ve Paket Servis için tam kontrol',
          channels: [
            {
              icon: Utensils,
              title: 'Masa İçi Sipariş (Dine-In)',
              desc: 'Misafirler masadaki QR veya NFC ile menüyü 3 dilde inceler, sipariş doğrudan garson ve mutfak ekranına düşer.',
              note: 'Masa bazlı takip · Anında senkron',
            },
            {
              icon: ShoppingBag,
              title: 'Gel-Al Sipariş (Takeaway)',
              desc: 'Müşteriler sıraya girmeden sipariş verir, sipariş hazır olduğunda TV çağrı ekranında ve telefondan bilgilendirilir.',
              note: 'Sıfır bekleme · TV çağrı ekranı',
            },
            {
              icon: Truck,
              title: 'Komisyonsuz Paket Servis (Delivery)',
              desc: 'Teslimat bölgelerinizi, gönderim ücretlerini ve minimum sepet tutarını belirleyin; komisyonsuz doğrudan sipariş alın.',
              note: 'Bölge ve ücret ayarı · %0 komisyon',
            },
            {
              icon: Printer,
              title: 'Bölüm Bazlı Termal Yazdırma',
              desc: '80mm yazıcılarla ızgara, sıcak mutfak, içecek ve tatlı fişlerini otomatik olarak ilgili istasyona yönlendirin.',
              note: '80mm ESC/POS · Çoklu yazıcı',
            },
          ],
        }
      : safeLang === 'en'
      ? {
          eyebrow: 'Every Order Channel Unified',
          title: 'Full control across Dine-In, Takeaway & Delivery',
          channels: [
            {
              icon: Utensils,
              title: 'Dine-In Table Ordering',
              desc: 'Guests browse your 3-language menu from table QR or NFC stands and send orders straight to waiter and kitchen displays.',
              note: 'Table tracking · Instant sync',
            },
            {
              icon: ShoppingBag,
              title: 'Fast Takeaway Pickup',
              desc: 'Customers order ahead without waiting in line and track pickup readiness right on your in-store Queue TV display.',
              note: 'Zero queues · Queue TV display',
            },
            {
              icon: Truck,
              title: 'Direct Zero-Commission Delivery',
              desc: 'Define delivery zones, custom fees, and minimum order amounts so customers order directly from your brand link.',
              note: 'Custom zones & fees · 0% commission',
            },
            {
              icon: Printer,
              title: 'Auto Station Thermal Printing',
              desc: 'Automatically split and print 80mm thermal tickets to grill, hot kitchen, drinks, and pastry stations with zero mix-ups.',
              note: '80mm ESC/POS · Multi-station routing',
            },
          ],
        }
      : {
          eyebrow: 'كل قنوات الطلب في لوحة واحدة',
          title: 'تغطية شاملة للصالة، الاستلام، التوصيل، وطباعة الأقسام',
          channels: [
            {
              icon: Utensils,
              title: 'طلبات الصالة والطاولات (Dine-In)',
              desc: 'يتصفح الزبون المنيو بـ 3 لغات من طاولته عبر QR أو NFC، ويصل الطلب فوراً لشاشة الكاشير والنادل والمطبخ.',
              note: 'ربط برقم الطاولة · بدون تطبيق',
            },
            {
              icon: ShoppingBag,
              title: 'الاستلام من الفرع (تيك أواي)',
              desc: 'استقبل طلبات الاستلام السريع ونظّم تسليمها عبر شاشة نداء العملاء (Queue TV) لتقليل الازدحام أمام الكاشير.',
              note: 'تجهيز أسرع · شاشة استدعاء TV',
            },
            {
              icon: Truck,
              title: 'التوصيل المباشر (بدون عمولة)',
              desc: 'حدّد مناطق التوصيل، رسوم التوصيل لكل حي، والحد الأدنى للطلب، واستقبل الطلبات مباشرة من رابط مطعمك بعمولة 0%.',
              note: 'مناطق ورسوم مرنة · 0% عمولة',
            },
            {
              icon: Printer,
              title: 'طباعة حرارية تلقائية لأقسام المطبخ',
              desc: 'وجّه الفواتير تلقائياً لطابعات 80mm حسب القسم (المطبخ، المشاوي، العصائر، الحلويات) فور وصول الطلب مع تنبيه صوتي.',
              note: 'طابعات 80mm · توزيع تلقائي للأقسام',
            },
          ],
        };

  const ecosystemModules: Array<{
    id: EcosystemModuleId;
    tabLabel: string;
    eyebrow: string;
    title: string;
    desc: string;
    points: string[];
    image: string;
    targetView: string;
    ctaLabel: string;
    metaLine: string;
  }> = [
    {
      id: 'pos',
      tabLabel: safeLang === 'tr' ? 'Bulut POS' : safeLang === 'en' ? 'Cloud POS' : 'الكاشير POS',
      eyebrow:
        safeLang === 'tr'
          ? 'Kasa, Masa ve Fatura Yönetimi'
          : safeLang === 'en'
          ? 'Point of Sale Terminal'
          : 'نقطة البيع السحابية وإدارة الطلبات',
      title: t.posTitle,
      desc: t.posDesc,
      points: t.posPoints.slice(0, 4),
      image: cms.posImageUrl || POS_COUNTER_IMG,
      targetView: 'pos',
      ctaLabel:
        safeLang === 'tr'
          ? 'POS Ekranını İncele'
          : safeLang === 'en'
          ? 'Open POS Screen'
          : 'معاينة شاشة الكاشير',
      metaLine:
        safeLang === 'tr'
          ? '80mm Termal Yazıcı · Masa, Gel-Al, Paket'
          : safeLang === 'en'
          ? '80mm Thermal Print · Dine-In, Pickup & Delivery'
          : 'طباعة حرارية 80mm · صالة، استلام وتوصيل',
    },
    {
      id: 'dashboard',
      tabLabel: safeLang === 'tr' ? 'Yönetim Paneli' : safeLang === 'en' ? 'Admin Panel' : 'لوحة الإدارة والفروع',
      eyebrow:
        safeLang === 'tr'
          ? 'Merkezi Kontrol, Şubeler ve Raporlar'
          : safeLang === 'en'
          ? 'Central Multi-Branch Operations'
          : 'التحكم المركزي بالفروع والموظفين',
      title: t.dashboardTitle,
      desc: t.dashboardDesc,
      points: t.dashboardPoints.slice(0, 4),
      image: cms.heroImageUrl || HERO_ECOSYSTEM_IMG,
      targetView: 'admin',
      ctaLabel:
        safeLang === 'tr'
          ? 'Yönetim Panelini Aç'
          : safeLang === 'en'
          ? 'Explore Admin Panel'
          : 'معاينة لوحة التحكم',
      metaLine:
        safeLang === 'tr'
          ? 'Çoklu Şube · Personel Yetkileri · Anlık Rapor'
          : safeLang === 'en'
          ? 'Multi-Branch · Staff Roles · Live Sales Reports'
          : 'فروع متعددة · صلاحيات الموظفين · تقارير المبيعات',
    },
    {
      id: 'waiter',
      tabLabel: safeLang === 'tr' ? 'Garson Tableti' : safeLang === 'en' ? 'Waiter App' : 'تطبيق النادل',
      eyebrow: stripDecorativeEmoji(t.waiterBadge),
      title: t.waiterTitle,
      desc: t.waiterDesc,
      points: [t.waiterSubtitle, t.waiterSubdesc, t.waiterImgDesc],
      image: cms.waiterImageUrl || WAITER_SERVICE_IMG,
      targetView: 'waiter',
      ctaLabel:
        safeLang === 'tr'
          ? 'Garson Ekranını Aç'
          : safeLang === 'en'
          ? 'Open Waiter View'
          : 'معاينة شاشة النادل',
      metaLine:
        safeLang === 'tr'
          ? 'Masa Haritası · Anında Mutfak İletimi'
          : safeLang === 'en'
          ? 'Table Floor Map · Instant Kitchen Sync'
          : 'خريطة الطاولات · إرسال مباشر للمطبخ',
    },
    {
      id: 'kds',
      tabLabel: safeLang === 'tr' ? 'Mutfak KDS' : safeLang === 'en' ? 'Kitchen KDS' : 'شاشة المطبخ',
      eyebrow:
        safeLang === 'tr'
          ? 'Akıllı Mutfak Akışı'
          : safeLang === 'en'
          ? 'Kitchen Display System'
          : 'تنظيم أوامر المطبخ والأقسام',
      title: t.kdsTitle,
      desc: t.kdsDesc,
      points: t.kdsPoints.slice(0, 4),
      image: cms.kdsImageUrl || KDS_KITCHEN_IMG,
      targetView: 'kds',
      ctaLabel:
        safeLang === 'tr'
          ? 'Mutfak Ekranını Aç'
          : safeLang === 'en'
          ? 'Open Kitchen KDS'
          : 'معاينة شاشة المطبخ',
      metaLine:
        safeLang === 'tr'
          ? 'Hazırlama Sayaçları · Sıfır Kağıt Karmaşası'
          : safeLang === 'en'
          ? 'Prep Timers · Zero Paper Confusion'
          : 'مؤقتات التحضير · استغناء تام عن الورق',
    },
    {
      id: 'queue',
      tabLabel: safeLang === 'tr' ? 'Sıra Ekranı' : safeLang === 'en' ? 'Queue TV' : 'شاشة الانتظار',
      eyebrow:
        safeLang === 'tr'
          ? 'Müşteri Çağrı Ekranı'
          : safeLang === 'en'
          ? 'Pickup Call Display'
          : 'استدعاء الطلبات الجاهزة',
      title: t.queueTitle,
      desc: t.queueDesc,
      points: [t.queueSubtitle, t.queueSubdesc],
      image: cms.queueImageUrl || QUEUE_PICKUP_IMG,
      targetView: 'queue',
      ctaLabel:
        safeLang === 'tr'
          ? 'TV Ekranını Aç'
          : safeLang === 'en'
          ? 'Open Queue TV'
          : 'معاينة شاشة الانتظار',
      metaLine:
        safeLang === 'tr'
          ? 'Büyük TV Uyumlu · Sesli Bildirim'
          : safeLang === 'en'
          ? 'Large TV Ready · Voice Chime Alerts'
          : 'عرض واضح على شاشات TV · تنبيه صوتي',
    },
  ];

  const currentModule =
    ecosystemModules.find((m) => m.id === activeModule) || ecosystemModules[0];

  // =========================================================================
  // 2. TRANSPARENT TA3ME-ALIGNED PRICING WITH MULTI-CURRENCY SWITCHER
  // =========================================================================
  const pricingTiers = [
    {
      id: 'menu',
      category:
        safeLang === 'tr'
          ? 'Kafe ve Restoranlar İçin'
          : safeLang === 'en'
          ? 'For Cafes & Restaurants'
          : 'للمطاعم والكافيهات',
      name:
        safeLang === 'tr'
          ? 'Dijital QR Menü Paketi'
          : safeLang === 'en'
          ? 'Digital QR Menu Plan'
          : 'باقة المنيو الإلكتروني (Menu)',
      desc:
        safeLang === 'tr'
          ? '3 dilli dijital menü, NFC/QR ve anında fiyat güncelleme için eksiksiz başlangıç.'
          : safeLang === 'en'
          ? 'Everything you need for a fast 3-language QR & NFC menu with zero reprints.'
          : 'كل ما تحتاجه لإطلاق منيو رقمي بـ 3 لغات وبطاقات NFC وتعديل فوري للأسعار.',
      prices: {
        TRY: { monthly: '499 ₺', yearly: '2,990 ₺', oldYearly: '4,990 ₺' },
        USD: { monthly: '14 $', yearly: '89 $', oldYearly: '149 $' },
        SAR: { monthly: '55 ر.س', yearly: '349 ر.س', oldYearly: '550 ر.س' },
      },
      features:
        safeLang === 'tr'
          ? [
              '3 dilde tek QR menü (Arapça · Türkçe · İngilizce)',
              'Fiyat, ürün ve fotoğrafı anında güncelleme (yeniden baskı yok)',
              'Fotoğraf, PDF veya Excel ile yapay zeka ürün aktarımı',
              'Baskıya hazır QR kod ve masa standı tasarımı indirme',
              'Kampanya, indirim ve dijital kartvizit (vCard) sayfası',
              'Siparişlerde %0 komisyon · 14 gün ücretsiz deneme',
            ]
          : safeLang === 'en'
          ? [
              'Single QR menu in 3 languages (Arabic · Turkish · English)',
              'Instant price, photo & item updates with zero reprints',
              'AI-assisted menu import from photos, PDF, or Excel',
              'Downloadable print-ready QR codes & table tent stands',
              'Offers, promotions & NFC bio page with 1-tap vCard',
              '0% order commission · 14-day free trial included',
            ]
          : [
              'منيو إلكتروني QR & NFC بـ 3 لغات (عربي · تركي · إنجليزي)',
              'تعديل فوري للأسعار والأصناف والصور دون إعادة طباعة الـ QR',
              'استيراد المنيو بالذكاء الاصطناعي من الصور أو PDF أو Excel',
              'تصميم وتحميل رموز QR وستاندات الطاولات الجاهزة للطباعة',
              'إدارة العروض والخصومات وصفحة بايو مع حفظ جهة اتصال vCard',
              '0% عمولة على الطلبات · تجربة مجانية 14 يوماً',
            ],
      featured: false,
    },
    {
      id: 'pos',
      category:
        safeLang === 'tr'
          ? 'En Çok Tercih Edilen · Tam Paket'
          : safeLang === 'en'
          ? 'Most Popular · Full Operations'
          : 'الأكثر طلباً · المنيو + الكاشير POS',
      name:
        safeLang === 'tr'
          ? 'Kasa (POS) ve Restoran Yönetimi'
          : safeLang === 'en'
          ? 'Cloud POS & Operations Plan'
          : 'باقة الإدارة والكاشير الشاملة (POS)',
      desc:
        safeLang === 'tr'
          ? 'Dijital menüye ek olarak kasa, mutfak ekranı, garson ve bölüm yazıcıları.'
          : safeLang === 'en'
          ? 'Includes everything in Menu plus full POS cashier, kitchen KDS, waiter & auto printing.'
          : 'تشمل كل مميزات المنيو + شاشة كاشير سحابية، طباعة لأقسام المطبخ، وشاشة النادل وKDS.',
      prices: {
        TRY: { monthly: '799 ₺', yearly: '7,990 ₺', oldYearly: '9,588 ₺' },
        USD: { monthly: '24 $', yearly: '239 $', oldYearly: '288 $' },
        SAR: { monthly: '89 ر.س', yearly: '890 ر.س', oldYearly: '1,068 ر.س' },
      },
      features:
        safeLang === 'tr'
          ? [
              'Dijital Menü paketindeki tüm özellikler dahil',
              'Masa, gel-al ve paket servis için bulut POS kasa ekranı',
              '80mm termal yazıcılarla mutfak, ızgara ve bar otomatik yazdırma',
              'Mutfak ekranı (KDS), garson tableti ve sesli sipariş uyarısı',
              'Teslimat bölgeleri, gönderim ücreti ve minimum sepet kontrolü',
              'Detaylı günlük satış raporları ve personel yetki yönetimi',
            ]
          : safeLang === 'en'
          ? [
              'Everything in the Digital QR Menu plan included',
              'Cloud POS terminal for dine-in, takeaway & delivery orders',
              'Auto 80mm thermal routing to kitchen, grill, juice & dessert printers',
              'Kitchen Display (KDS), Waiter tablet & instant audio alerts',
              'Delivery zone fees, minimum order rules & table tracking',
              'Live sales analytics, top dishes & role-based staff permissions',
            ]
          : [
              'جميع مميزات باقة المنيو الإلكتروني بالكامل',
              'شاشة كاشير سحابية لإدارة طلبات الصالة والاستلام والتوصيل',
              'طباعة حرارية 80mm تلقائية لأقسام المطبخ (المشاوي، العصائر، المطبخ)',
              'شاشة المطبخ (KDS) وتطبيق النادل مع تنبيه صوتي فوري للطلبات',
              'تحديد مناطق التوصيل ورسوم التوصيل والحد الأدنى للطلب',
              'تقارير المبيعات والأصناف الأكثر طلباً وصلاحيات الموظفين',
            ],
      featured: true,
    },
    {
      id: 'branches',
      category:
        safeLang === 'tr'
          ? 'Zincir ve Çoklu Şubeler İçin'
          : safeLang === 'en'
          ? 'For Multi-Branch Brands'
          : 'للسلاسل والفروع المتعددة',
      name:
        safeLang === 'tr'
          ? 'Çoklu Şube ve Pro Paket'
          : safeLang === 'en'
          ? 'Multi-Branch Pro Suite'
          : 'باقة الفروع المتعددة (Pro)',
      desc:
        safeLang === 'tr'
          ? 'Birden fazla şubeyi tek merkezden yönetin; özel alan adı ve TV çağrı ekranıyla büyüyün.'
          : safeLang === 'en'
          ? 'Manage multiple branches from one headquarters with custom domains & pickup Queue TV.'
          : 'أدِر عدة فروع برمز QR مستقل لكل فرع من لوحة واحدة مع دومين خاص وشاشة نداء العملاء.',
      prices: {
        TRY: { monthly: '1,199 ₺', yearly: '11,990 ₺', oldYearly: '14,388 ₺' },
        USD: { monthly: '36 $', yearly: '359 $', oldYearly: '432 $' },
        SAR: { monthly: '135 ر.س', yearly: '1,350 ر.س', oldYearly: '1,620 ر.س' },
      },
      features:
        safeLang === 'tr'
          ? [
              'POS ve Restoran Yönetimi paketindeki tüm özellikler',
              'Her şube için bağımsız QR menü ve tek merkezden şube yönetimi',
              'Özel alan adı bağlantısı (menu.markaniz.com)',
              'Müşteri sıra çağrı TV ekranı (Queue TV) ve sesli anons',
              'Gelişmiş şube karşılaştırma ve performans raporları',
              'Öncelikli WhatsApp teknik destek ve ekip kurulum eğitimi',
            ]
          : safeLang === 'en'
          ? [
              'Everything in the Cloud POS & Operations plan',
              'Independent QR menu per branch managed from one dashboard',
              'Custom brand domain connection (menu.yourbrand.com)',
              'Customer pickup Queue TV screen with audio order callouts',
              'Cross-branch sales comparison & operational reporting',
              'Priority WhatsApp onboarding & dedicated team support',
            ]
          : [
              'جميع مميزات باقة الكاشير والإدارة الشاملة (POS)',
              'إنشاء منيو ورمز QR مستقل لكل فرع وإدارتها من لوحة واحدة',
              'ربط دومين خاص باسم مطعمك (menu.yourbrand.com)',
              'شاشة استدعاء جاهزية الطلبات للعملاء (Queue TV) مع تنبيه صوتي',
              'تقارير مقارنة أداء الفروع والمبيعات المركزية',
              'أولوية الدعم الفني عبر واتساب وتدريب الفريق على التشغيل',
            ],
      featured: false,
    },
  ];

  // =========================================================================
  // 3. FREQUENTLY ASKED QUESTIONS (MERCHANT OBJECTION HANDLING)
  // =========================================================================
  const faqCopy =
    safeLang === 'tr'
      ? {
          eyebrow: 'Sıkça Sorulan Sorular',
          title: 'Başlamadan önce merak ettikleriniz',
          subtitle: 'Restoran ve kafe sahiplerinin kurulum, siparişler ve abonelik hakkında en sık sorduğu sorular.',
          items: [
            {
              q: 'Müşterilerin menüyü görmek için uygulama indirmesi gerekiyor mu?',
              a: 'Hayır. Müşteriniz masadaki QR kodu okuttuğunda veya NFC standa telefonunu yaklaştırdığında menünüz doğrudan telefon tarayıcısında 2 saniyenin altında açılır.',
            },
            {
              q: 'Siparişler restoranımıza ve mutfağa nasıl ulaşıyor?',
              a: 'Siparişler anında yönetim panelinize ve kasa ekranınıza sesli uyarı ile düşer. Ayrıca 80mm termal yazıcılar aracılığıyla mutfak, ızgara veya içecek bölümlerine otomatik fiş yazdırabilirsiniz.',
            },
            {
              q: 'Fiyatları veya ürünleri değiştirirsem QR kodlarını yeniden basmam gerekir mi?',
              a: 'Asla. Panelinizden yaptığınız tüm fiyat, fotoğraf ve ürün güncellemeleri mevcut QR kodlarınızda anında güncellenir.',
            },
            {
              q: 'Siparişlerden herhangi bir komisyon kesiliyor mu?',
              a: 'Hayır. Menu Pro tüm paketlerde masa, gel-al ve paket servis siparişlerinden %0 komisyon alır; tüm kazanç işletmenize kalır.',
            },
            {
              q: 'Mevcut menümüzü tek tek yazmadan sisteme aktarabilir miyiz?',
              a: 'Evet. Mevcut menünüzün fotoğrafını, PDF veya Excel dosyasını yükleyerek ürünlerinizi yapay zeka destekli araçla dakikalar içinde aktarabilirsiniz.',
            },
            {
              q: 'Abone olmadan önce sistemi ücretsiz deneyebilir miyim?',
              a: 'Evet. Tüm ücretli paketlerde 14 gün ücretsiz deneme süresi bulunur; ayrıca ödeme sonrası 14 gün içinde memnun kalmazsanız iade garantisi sunuyoruz.',
            },
          ],
        }
      : safeLang === 'en'
      ? {
          eyebrow: 'Frequently Asked Questions',
          title: 'Clear answers before you launch',
          subtitle: 'Everything restaurant and cafe owners ask about setup, order flow, printing, and plans.',
          items: [
            {
              q: 'Do guests need to download an app to browse the menu?',
              a: 'No. Your digital menu opens immediately in the guest’s mobile browser in under two seconds when scanning a QR code or tapping an NFC stand.',
            },
            {
              q: 'How do incoming orders reach the cashier and kitchen?',
              a: 'Orders appear live on your dashboard and POS screen with an instant audio alert, and automatically route to 80mm thermal printers across kitchen, grill, and drink stations.',
            },
            {
              q: 'Do I have to reprint QR codes when I change prices or items?',
              a: 'Never. Every price update, photo swap, or out-of-stock toggle reflects immediately behind your existing printed QR codes and NFC stands.',
            },
            {
              q: 'Do you take any commission on dine-in or delivery orders?',
              a: 'Zero. Every plan on Menu Pro carries 0% order commission so you keep 100% of your revenue across dine-in, takeaway, and direct delivery.',
            },
            {
              q: 'Can I import my current menu without typing every dish manually?',
              a: 'Yes. Upload photos of your existing printed menu, a PDF, or an Excel spreadsheet and import your categories and dishes in minutes.',
            },
            {
              q: 'Can I test the full platform before paying, and do you support multiple branches?',
              a: 'Yes—every plan includes a 14-day free trial plus a 14-day satisfaction guarantee, and you can manage multiple branches with dedicated QR menus from one dashboard.',
            },
          ],
        }
      : {
          eyebrow: 'الأسئلة الشائعة',
          title: 'إجابات واضحة قبل أن تبدأ',
          subtitle: 'أكثر الأسئلة التي يطرحها أصحاب المطاعم والكافيهات حول التشغيل، الطلبات، والباقات.',
          items: [
            {
              q: 'هل يحتاج الزبون إلى تحميل تطبيق لعرض المنيو؟',
              a: 'لا إطلاقاً. يعمل المنيو الإلكتروني مباشرة من متصفح الجوال بمجرد مسح رمز الـ QR أو لمس ستاند NFC ويفتح في أقل من ثانيتين.',
            },
            {
              q: 'كيف تصل طلبات الزبائن إلى الكاشير والمطبخ؟',
              a: 'تصل الطلبات لحظياً إلى لوحة التحكم وشاشة الكاشير مع تنبيه صوتي واضح، وتدعم الطباعة الحرارية التلقائية (80mm) لتوجيه الفواتير حسب القسم (المطبخ، المشاوي، العصائر، الحلويات).',
            },
            {
              q: 'إذا عدّلت الأسعار أو أضفت أطباقاً جديدة هل أحتاج لإعادة طباعة الـ QR؟',
              a: 'لا أبداً. جميع التعديلات على الأسعار والصور وتوفر الأصناف تنعكس فوراً على نفس رموز الـ QR وبطاقات NFC الموجودة على الطاولات دون أي إعادة طباعة.',
            },
            {
              q: 'هل تأخذ المنصة أي عمولة على طلبات الزبائن أو التوصيل؟',
              a: 'لا، العمولة 0% في جميع الباقات على طلبات الصالة والاستلام والتوصيل المباشر — كامل أرباحك تبقى لمطعمك.',
            },
            {
              q: 'هل يمكنني استيراد المنيو الحالي بسهولة دون كتابة كل صنف يدوياً؟',
              a: 'نعم، يمكنك رفع صور المنيو الورقي أو ملف PDF أو Excel لاستيراد المنتجات والأسعار بالذكاء الاصطناعي وتنظيمها بثلاث لغات خلال دقائق.',
            },
            {
              q: 'هل يمكنني تجربة النظام قبل الاشتراك؟ وهل يدعم الفروع المتعددة؟',
              a: 'نعم، تحصل على 14 يوماً تجربة مجانية كاملة بالإضافة إلى ضمان استرداد خلال 14 يوماً من الاشتراك، كما يمكنك إدارة عدة فروع برمز QR مستقل لكل فرع من لوحة تحكم واحدة.',
            },
          ],
        };

  const nfcCopy =
    safeLang === 'tr'
      ? {
          eyebrow: 'QR Menü · NFC Akıllı Kartlar · Dijital Profil',
          title: 'Tek dokunuşla açılan menü ve akıllı işletme kartı',
          desc: 'Misafiriniz telefonunu masadaki NFC standa yaklaştırdığında veya QR kodu okuttuğunda, uygulama indirmeden saniyeler içinde görsel menünüze, konumunuza ve WhatsApp sipariş hattınıza ulaşır.',
          points: [
            'Mobil internette 2 saniyenin altında açılan hafif sayfa mimarisi',
            'Tek tıkla telefon rehberine kayıt (vCard) ve WhatsApp paylaşım önizlemesi',
            'Fiyat ve fotoğraf değişiklikleri saniyeler içinde tüm masalarda güncellenir',
          ],
          cta: 'Canlı QR Menüyü Dene',
        }
      : safeLang === 'en'
      ? {
          eyebrow: 'QR Menu · Smart NFC Stands · Digital Bio',
          title: 'One tap opens your menu and brand identity',
          desc: 'When guests tap a matte NFC table stand or scan a QR code, your interactive menu, store info, vCard contact, and direct ordering open instantaneously with zero app downloads.',
          points: [
            'Sub-2-second mobile load engineered for cellular connections',
            'One-tap vCard contact saving and branded WhatsApp link previews',
            'Update dishes, availability, and prices across every table in real time',
          ],
          cta: 'Try Live QR Menu',
        }
      : {
          eyebrow: 'منيو QR · بطاقات NFC الذكية · صفحة البايو',
          title: 'بلمسة واحدة تفتح قائمة مطعمك وهويتك الرقمية',
          desc: 'عندما يمرّر الضيف هاتفه على ستاند NFC أو يمسح رمز QR على الطاولة، تفتح قائمتك التفاعلية وروابط التواصل وحفظ جهة الاتصال خلال أقل من ثانيتين دون تحميل أي تطبيق.',
          points: [
            'أداء فائق مُحسّن لإنترنت الجوال يفتح في أقل من ثانيتين',
            'حفظ جهة الاتصال (vCard) بضغطة واحدة ومعاينة باسم وصورة مطعمك على واتساب',
            'تعديل الأسعار والأصناف والعروض لحظياً دون إعادة طباعة المنيو الورقي',
          ],
          cta: 'جرّب المنيو التفاعلي الآن',
        };

  const closingCopy =
    safeLang === 'tr'
      ? {
          title: '14 gün ücretsiz denemeyle bugün başlayın',
          desc: 'Kurulum ücreti ve sipariş komisyonu olmadan başlayın; ekibimiz menünüzü ve ilk ayarlarınızı sizinle birlikte hazırlar.',
          primary: 'Ücretsiz Denemeyi Başlat',
          secondary: 'WhatsApp ile Görüşün',
        }
      : safeLang === 'en'
      ? {
          title: 'Start your 14-day free trial today',
          desc: 'Launch with zero setup fees and zero order commissions. Our onboarding team helps import your menu and configure your printers.',
          primary: 'Start 14-Day Free Trial',
          secondary: 'Chat on WhatsApp',
        }
      : {
          title: 'ابدأ تجربتك المجانية لمدة 14 يوماً اليوم',
          desc: 'بدون عمولة على الطلبات وبدون تعقيد — فريقنا يساعدك في استيراد منيو مطعمك وضبط الطابعات والربط خلال دقائق.',
          primary: 'ابدأ تجربتك المجانية الآن',
          secondary: t.footerContactUs,
        };

  const previewSiteSettings: SiteSettings = {
    ...siteSettings,
    brandName: siteSettings.brandName || 'Menu Pro',
    currency: siteSettings.currency || '₺',
  };

  const heroImageSrc = cms.heroImageUrl || HERO_HOSPITALITY_TABLE_IMG;
  const periodLabel =
    billingCycle === 'yearly'
      ? safeLang === 'tr'
        ? '/ yıllık'
        : safeLang === 'en'
        ? '/ year'
        : '/ سنوياً'
      : safeLang === 'tr'
      ? '/ aylık'
      : safeLang === 'en'
      ? '/ month'
      : '/ شهرياً';

  return (
    <div
      className="w-full min-h-screen bg-white text-slate-900 overflow-x-hidden selection:bg-[#5A2D82] selection:text-white antialiased font-cairo"
      dir={t.dir}
    >
      {/* ===================================================================== */}
      {/* 1. ARCHITECTURAL ROYAL-PURPLE HERO WITH BESPOKE HOSPITALITY VISUAL    */}
      {/* ===================================================================== */}
      <section
        id="hero"
        className="relative w-full overflow-hidden bg-gradient-to-br from-[#23103b] via-[#3e1c68] to-[#1e1b4b] text-white pt-10 pb-20 sm:pt-16 sm:pb-28 lg:pt-20 lg:pb-32"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 720"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-90"
        >
          <defs>
            <linearGradient id="heroWaveGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.24" />
              <stop offset="50%" stopColor="#d97706" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#5A2D82" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="heroWaveViolet" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.32" />
              <stop offset="60%" stopColor="#312e81" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1e1038" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,120 C340,20 680,260 1080,140 C1240,92 1350,55 1440,80 L1440,0 L0,0 Z"
            fill="url(#heroWaveViolet)"
          />
          <path
            d="M-40,540 C320,420 640,610 1040,460 C1220,395 1360,445 1480,410 L1480,720 L-40,720 Z"
            fill="url(#heroWaveGold)"
          />
        </svg>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Editorial Proposition Column (6 cols) */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs sm:text-sm font-bold text-amber-300 tracking-wide">
                {heroCopy.eyebrow}
              </p>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.1rem] font-extrabold text-white leading-[1.18] tracking-tight text-balance">
                {heroCopy.title}
              </h1>

              <p className="text-sm sm:text-base lg:text-[17px] text-indigo-100/90 leading-relaxed max-w-xl font-normal">
                {heroCopy.subtitle}
              </p>

              {/* Single Dominant Primary CTA + Clean Secondary Action */}
              <div className="pt-2 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={
                    onOpenRegisterModal ||
                    (() => {
                      const el = document.getElementById('pricing');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    })
                  }
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm px-7 py-4 rounded-xl shadow-xl shadow-black/25 transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>{heroCopy.primaryCta}</span>
                  <DirectionArrow className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('qr-menu')}
                  className="bg-white/10 hover:bg-white/18 text-white border border-white/25 font-bold text-sm px-6 py-4 rounded-xl backdrop-blur-sm transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>{heroCopy.secondaryCta}</span>
                  <ExternalLink className="w-4 h-4 text-amber-300" />
                </button>
              </div>

              {/* Clean Unboxed Trust Line */}
              <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-indigo-100/85">
                {heroCopy.trustItems.map((item, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-amber-300/70 hidden sm:inline">
                        ·
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>{item}</span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Hero Visual Showcase Column (6 cols) */}
            <div className="lg:col-span-6 space-y-3.5">
              {heroStageMode === 'editorial' ? (
                <div className="relative rounded-3xl overflow-hidden border border-white/15 shadow-2xl shadow-black/40 bg-[#1a0d2e] aspect-[16/10]">
                  <img
                    src={heroImageSrc}
                    alt={siteSettings.brandName || 'Menu Pro Digital Hospitality'}
                    width={1376}
                    height={768}
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => applyImageFallback(e, HERO_ECOSYSTEM_IMG)}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#160a28]/95 via-[#160a28]/55 to-transparent p-5 sm:p-6 flex items-end justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold text-amber-300">
                        QR · NFC · POS · KDS
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-white leading-snug">
                        {safeLang === 'tr'
                          ? 'Masadan mutfağa tek akışta kesintisiz restoran yönetimi'
                          : safeLang === 'en'
                          ? 'Seamless dining flow from table scan to kitchen prep'
                          : 'تجربة ضيافة متكاملة من مسح الطاولة حتى شاشة المطبخ'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHeroStageMode('live-menu')}
                      className="shrink-0 bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {safeLang === 'tr'
                        ? 'Canlı Dene'
                        : safeLang === 'en'
                        ? 'Interactive Demo'
                        : 'جرّب المعاينة'}
                    </button>
                  </div>
                </div>
              ) : heroStageMode === 'live-menu' ? (
                <div className="rounded-3xl bg-white/95 border border-white/20 p-3 sm:p-4 shadow-2xl shadow-black/35 flex items-center justify-center min-h-[380px]">
                  <LiveMenuPreview
                    siteSettings={previewSiteSettings}
                    menuItems={initialMenuItems}
                    categories={initialCategories}
                    offers={initialOffers}
                    orders={initialOrders}
                    reviews={initialCustomerReviews}
                    onNavigateView={onNavigate}
                    hideHeaderControls
                    compactMode
                  />
                </div>
              ) : (
                <div className="rounded-3xl bg-white border border-white/20 p-4 sm:p-6 shadow-2xl shadow-black/35 flex items-center justify-center min-h-[380px]">
                  <HeroSystemHardwareMockup
                    brandName="Menu Pro"
                    currency={siteSettings.currency || '₺'}
                    customImageUrl={cms.heroImageUrl}
                    imageFit={cms.heroImageFit || 'contain'}
                    showOverlayBadges
                  />
                </div>
              )}

              {/* Quiet Segmented Mode Switcher Below Stage */}
              <div className="flex items-center justify-center sm:justify-between gap-3 px-1">
                <span className="hidden sm:inline text-xs font-medium text-indigo-200/80">
                  {safeLang === 'tr'
                    ? 'Görünüm seçin:'
                    : safeLang === 'en'
                    ? 'Preview mode:'
                    : 'تبديل العرض:'}
                </span>
                <div className="inline-flex items-center gap-1 bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-1">
                  {(
                    [
                      {
                        id: 'editorial' as const,
                        label:
                          safeLang === 'tr'
                            ? 'Genel Görünüm'
                            : safeLang === 'en'
                            ? 'Overview'
                            : 'نظرة عامة',
                      },
                      {
                        id: 'live-menu' as const,
                        label:
                          safeLang === 'tr'
                            ? 'Canlı Menü'
                            : safeLang === 'en'
                            ? 'Live QR Menu'
                            : 'المنيو الحي',
                      },
                      {
                        id: 'hardware' as const,
                        label:
                          safeLang === 'tr'
                            ? 'POS Donanım'
                            : safeLang === 'en'
                            ? 'POS Hardware'
                            : 'الأجهزة',
                      },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setHeroStageMode(mode.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        heroStageMode === mode.id
                          ? 'bg-white text-[#3a1858] shadow-xs'
                          : 'text-indigo-100 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <svg
          aria-hidden="true"
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="absolute bottom-[-1px] inset-x-0 w-full h-10 sm:h-14 pointer-events-none select-none"
        >
          <path
            d="M0,36 C360,82 1040,-10 1440,42 L1440,72 L0,72 Z"
            fill="#ffffff"
          />
        </svg>
      </section>

      {/* ===================================================================== */}
      {/* 2. EDITORIAL PROOF STRIP                                              */}
      {/* ===================================================================== */}
      <section className="w-full bg-white py-10 sm:py-14 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0 lg:divide-x lg:divide-x-reverse divide-slate-200">
            {proofMetrics.map((metric, idx) => (
              <div key={idx} className={`space-y-1.5 ${idx > 0 ? 'lg:px-8' : 'lg:pe-8'}`}>
                <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#5A2D82] tabular-nums tracking-tight">
                  {metric.value}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-snug">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2B. INTEGRATIONS SHOWCASE (ENTEGRASYONLAR — UNIFIED CHANNELS)         */}
      {/* ===================================================================== */}
      <section id="integrations" className="w-full bg-white py-16 sm:py-24 border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-10">
          <div className="max-w-2xl mx-auto space-y-4">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {safeLang === 'tr'
                ? 'Entegrasyonlar'
                : safeLang === 'en'
                ? 'Integrations'
                : 'التكاملات'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {safeLang === 'tr'
                ? 'Yemeksepeti, Uber Eats (Trendyol Go ve Getir), Migros Yemek ve ödeme kanallarınız Menu Pro ile tek panelde birleşir, operasyon kesintisiz ilerler.'
                : safeLang === 'en'
                ? 'Yemeksepeti, Uber Eats (Trendyol Go & Getir), Migros Yemek, and your payment channels unite in one Menu Pro dashboard for uninterrupted operations.'
                : 'تتحد Yemeksepeti و Uber Eats (Trendyol Go و Getir) و Migros Yemek وقنوات الدفع في لوحة واحدة مع Menu Pro، لتسير عمليات مطعمك دون انقطاع.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('integrations')}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white hover:bg-[#5A2D82] text-slate-800 hover:text-white border border-slate-300 hover:border-[#5A2D82] text-xs sm:text-sm font-bold transition-colors shadow-2xs cursor-pointer"
              >
                <span>
                  {safeLang === 'tr'
                    ? 'Tüm Entegrasyonlar'
                    : safeLang === 'en'
                    ? 'All Integrations'
                    : 'جميع التكاملات'}
                </span>
                <DirectionArrow className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Two Balanced Centered Rows of Circular Partner Emblems (8 + 6 on Desktop) */}
          <div className="space-y-6 pt-2">
            <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7">
              {INTEGRATIONS_CATALOG.slice(0, 8).map((partner) => (
                <button
                  key={partner.id}
                  type="button"
                  onClick={() => onNavigate('integrations')}
                  title={partner.name[safeLang]}
                  className="group cursor-pointer transition-transform duration-200 hover:-translate-y-1 focus:outline-none"
                >
                  <div
                    style={{
                      backgroundColor: partner.bgColor,
                      color: partner.textColor,
                      borderColor: partner.borderColor || 'transparent',
                    }}
                    className="w-20 h-20 sm:w-[92px] sm:h-[92px] rounded-full border flex flex-col items-center justify-center text-center leading-tight shadow-sm group-hover:shadow-md px-2 transition-shadow"
                  >
                    {partner.logoStyle === 'stacked' ? (
                      <>
                        <span className="text-xs font-extrabold tracking-tight leading-none">
                          {partner.logoPrimary}
                        </span>
                        {partner.logoSecondary && (
                          <span className="text-[10px] font-bold opacity-90 mt-1 leading-none">
                            {partner.logoSecondary}
                          </span>
                        )}
                      </>
                    ) : partner.logoStyle === 'italic' ? (
                      <span className="text-xs sm:text-[13px] font-extrabold italic tracking-tight">
                        {partner.logoPrimary}
                      </span>
                    ) : partner.logoStyle === 'mono' ? (
                      <span className="text-[10px] sm:text-[11px] font-mono font-bold tracking-tight">
                        {partner.logoPrimary}
                      </span>
                    ) : (
                      <span className="text-xs sm:text-sm font-extrabold tracking-tight">
                        {partner.logoPrimary}
                        {partner.logoSecondary ? (
                          <span className="text-sky-600">{partner.logoSecondary}</span>
                        ) : null}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7">
              {INTEGRATIONS_CATALOG.slice(8, 14).map((partner) => (
                <button
                  key={partner.id}
                  type="button"
                  onClick={() => onNavigate('integrations')}
                  title={partner.name[safeLang]}
                  className="group cursor-pointer transition-transform duration-200 hover:-translate-y-1 focus:outline-none"
                >
                  <div
                    style={{
                      backgroundColor: partner.bgColor,
                      color: partner.textColor,
                      borderColor: partner.borderColor || 'transparent',
                    }}
                    className="w-20 h-20 sm:w-[92px] sm:h-[92px] rounded-full border flex flex-col items-center justify-center text-center leading-tight shadow-sm group-hover:shadow-md px-2 transition-shadow"
                  >
                    {partner.logoStyle === 'stacked' ? (
                      <>
                        <span className="text-xs font-extrabold tracking-tight leading-none">
                          {partner.logoPrimary}
                        </span>
                        {partner.logoSecondary && (
                          <span className="text-[10px] font-bold opacity-90 mt-1 leading-none">
                            {partner.logoSecondary}
                          </span>
                        )}
                      </>
                    ) : partner.logoStyle === 'italic' ? (
                      <span className="text-xs sm:text-[13px] font-extrabold italic tracking-tight">
                        {partner.logoPrimary}
                      </span>
                    ) : partner.logoStyle === 'mono' ? (
                      <span className="text-[10px] sm:text-[11px] font-mono font-bold tracking-tight">
                        {partner.logoPrimary}
                      </span>
                    ) : (
                      <span className="text-xs sm:text-sm font-extrabold tracking-tight">
                        {partner.logoPrimary}
                        {partner.logoSecondary ? (
                          <span className="text-sky-600">{partner.logoSecondary}</span>
                        ) : null}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. HOW IT WORKS — 3 SIMPLE ONBOARDING STEPS                           */}
      {/* ===================================================================== */}
      <section id="how-it-works" className="py-16 sm:py-24 bg-[#f7f7fb] border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-bold text-[#d97706] tracking-wide">
              {howItWorksCopy.eyebrow}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
              {howItWorksCopy.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {howItWorksCopy.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {howItWorksCopy.steps.map((step) => (
              <div
                key={step.num}
                className="bg-white border border-slate-200/80 rounded-3xl p-7 flex flex-col justify-between gap-6 hover:border-[#5A2D82]/35 transition-colors"
              >
                <div className="space-y-4">
                  <span className="font-display text-3xl font-extrabold text-[#5A2D82] tabular-nums block">
                    {step.num}.
                  </span>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
                <p className="text-xs font-semibold text-[#d97706] pt-4 border-t border-slate-100">
                  {step.meta}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. ORDER CHANNELS (DINE-IN · TAKEAWAY · DELIVERY · STATION PRINTING)  */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-24 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-bold text-[#5A2D82] tracking-wide">
                {orderChannelsCopy.eyebrow}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
                {orderChannelsCopy.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={onOpenRegisterModal}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#5A2D82] hover:text-[#3a1858] border-b-2 border-[#5A2D82]/30 hover:border-[#5A2D82] pb-1 transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              <span>{heroCopy.primaryCta}</span>
              <DirectionArrow className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {orderChannelsCopy.channels.map((ch, idx) => {
              const Icon = ch.icon;
              return (
                <div
                  key={idx}
                  className="bg-[#fafafc] border border-slate-200/80 rounded-3xl p-6 flex flex-col justify-between gap-6 hover:border-[#5A2D82]/35 transition-colors"
                >
                  <div className="space-y-4">
                    <div className="w-11 h-11 rounded-2xl bg-[#5A2D82]/10 text-[#5A2D82] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug">
                        {ch.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {ch.desc}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-medium text-slate-500 pt-4 border-t border-slate-200/80">
                    {ch.note}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. INTERACTIVE 5-SCREEN ECOSYSTEM WORKBENCH                           */}
      {/* ===================================================================== */}
      <section id="ecosystem" className="py-16 sm:py-24 bg-[#f7f7fb] border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-bold text-[#d97706] tracking-wide">
                {safeLang === 'tr'
                  ? 'Entegre Çalışma Ekranları'
                  : safeLang === 'en'
                  ? 'Unified Operational Suite'
                  : 'منظومة التشغيل المتكاملة'}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
                {safeLang === 'tr'
                  ? 'İşletmenizin her noktası tek ekranda senkronize'
                  : safeLang === 'en'
                  ? 'Five purpose-built screens working in real time'
                  : 'خمس شاشات متخصصة تعمل بتزامن لحظي واحد'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-white border border-slate-200/90 p-1 rounded-2xl self-start lg:self-auto shadow-2xs">
              {ecosystemModules.map((mod) => {
                const isActive = mod.id === currentModule.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setActiveModule(mod.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#5A2D82] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#5A2D82] hover:bg-slate-50'
                    }`}
                  >
                    {mod.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-3xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <p className="text-xs font-bold text-[#5A2D82]">{currentModule.eyebrow}</p>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {currentModule.title}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {currentModule.desc}
                </p>

                <ul className="space-y-3 pt-2">
                  {currentModule.points.map((pt, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-xs sm:text-sm text-slate-800 font-medium leading-relaxed"
                    >
                      <Check className="w-4 h-4 text-[#d97706] shrink-0 mt-0.5 stroke-[2.5]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate(currentModule.targetView)}
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-[#5A2D82] to-[#4f46e5] hover:from-[#4a226d] hover:to-[#4338ca] text-white px-5 py-3 rounded-xl text-sm font-bold shadow-sm transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>{currentModule.ctaLabel}</span>
                  <DirectionArrow className="w-4 h-4 text-amber-300" />
                </button>
                <span className="text-xs font-medium text-slate-500">
                  {currentModule.metaLine}
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[300px] sm:min-h-[420px] bg-slate-100 overflow-hidden">
              <img
                src={currentModule.image || RESTAURANT_COVER_IMG}
                alt={currentModule.title}
                width={1200}
                height={896}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={(e) => applyImageFallback(e, POS_COUNTER_IMG)}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1a0d2e]/90 via-[#1a0d2e]/40 to-transparent p-6 flex items-end justify-between gap-4">
                <span className="text-xs font-bold text-amber-300">{currentModule.tabLabel}</span>
                <span className="text-xs font-medium text-white/90">
                  {currentModule.metaLine}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. NFC / QR EXPERIENCE SPOTLIGHT & ASYMMETRIC CAPABILITIES            */}
      {/* ===================================================================== */}
      <section id="capabilities" className="py-16 sm:py-24 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-slate-200/80 shadow-md aspect-[4/3] bg-slate-100">
                <img
                  src={NFC_MENU_SHOWCASE_IMG}
                  alt={nfcCopy.title}
                  width={1200}
                  height={896}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) => applyImageFallback(e, RESTAURANT_COVER_IMG)}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#d97706] tracking-wide inline-flex items-center gap-2">
                  <Wifi className="w-4 h-4" />
                  <span>{nfcCopy.eyebrow}</span>
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight text-balance">
                  {nfcCopy.title}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {nfcCopy.desc}
                </p>
              </div>

              <ul className="space-y-3.5 pt-1">
                {nfcCopy.points.map((pt, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm text-slate-800 font-medium leading-relaxed"
                  >
                    <Check className="w-4 h-4 text-[#5A2D82] shrink-0 mt-1 stroke-[2.5]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('qr-menu')}
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#5A2D82] hover:text-[#3a1858] border-b-2 border-[#5A2D82]/30 hover:border-[#5A2D82] pb-1 transition-colors cursor-pointer"
                >
                  <span>{nfcCopy.cta}</span>
                  <DirectionArrow className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-10 pt-4 border-t border-slate-100">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-xs font-bold text-[#5A2D82] tracking-wide">
                  {stripDecorativeEmoji(t.whatYouGetTag)}
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
                  {t.whatYouGetTitle}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {t.whatYouGetDesc}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {t.featuresGrid.map((item, idx) => {
                const Icon = featureIcons[item.id] || Smartphone;
                const isMarquee = idx === 0 || idx === 2;
                return (
                  <div
                    key={item.id}
                    className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 border transition-all ${
                      isMarquee
                        ? 'lg:col-span-2 bg-gradient-to-br from-[#3a1858] via-[#5A2D82] to-[#312e81] text-white border-indigo-900 shadow-lg'
                        : 'bg-[#fafafc] border-slate-200/80 hover:border-[#5A2D82]/35'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            isMarquee ? 'text-amber-300' : 'text-[#d97706]'
                          }`}
                        >
                          {item.num}.
                        </span>
                        <Icon
                          className={`w-5 h-5 ${
                            isMarquee ? 'text-amber-300' : 'text-[#5A2D82]'
                          }`}
                        />
                      </div>

                      <div className="space-y-2">
                        <h3
                          className={`font-display text-lg font-bold leading-snug ${
                            isMarquee ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p
                          className={`text-xs sm:text-sm leading-relaxed ${
                            isMarquee ? 'text-indigo-100/90' : 'text-slate-600'
                          }`}
                        >
                          {item.desc}
                        </p>
                      </div>
                    </div>

                    <p
                      className={`text-xs font-medium pt-4 border-t ${
                        isMarquee
                          ? 'border-white/15 text-amber-200/95'
                          : 'border-slate-200/80 text-slate-500'
                      }`}
                    >
                      {item.category} · {item.tag}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7. TRANSPARENT PRICING PLANS WITH CURRENCY & BILLING SWITCHER         */}
      {/* ===================================================================== */}
      <section id="pricing" className="py-16 sm:py-24 bg-[#f7f7fb] border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-xl space-y-2.5">
              <p className="text-xs font-bold text-[#d97706] tracking-wide">
                {stripDecorativeEmoji(t.pricingTag)}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
                {safeLang === 'tr'
                  ? 'Şeffaf paketler, %0 sipariş komisyonu'
                  : safeLang === 'en'
                  ? 'Transparent plans with 0% order commission'
                  : 'باقات واضحة ومرنة بعمولة 0% على الطلبات'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                {safeLang === 'tr'
                  ? 'Tüm paketler 14 gün ücretsiz deneme ile başlar; yıllık planda 2 ay ücretsiz avantajından yararlanın.'
                  : safeLang === 'en'
                  ? 'Every plan begins with a 14-day free trial. Save 2 months free when billed annually.'
                  : 'تبدأ جميع الباقات بتجربة مجانية 14 يوماً — ووفّر قيمة شهرين عند اختيار الاشتراك السنوي.'}
              </p>
            </div>

            {/* Currency Switcher + Billing Cycle Switcher */}
            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
              {/* Currency Switch */}
              <div className="inline-flex items-center bg-white border border-slate-200 p-1 rounded-xl">
                {(
                  [
                    { code: 'TRY' as const, label: '₺ TRY' },
                    { code: 'USD' as const, label: '$ USD' },
                    { code: 'SAR' as const, label: 'ر.س SAR' },
                  ] as const
                ).map((cur) => (
                  <button
                    key={cur.code}
                    type="button"
                    onClick={() => setCurrency(cur.code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      currency === cur.code
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cur.label}
                  </button>
                ))}
              </div>

              {/* Billing Cycle Switch */}
              <div className="inline-flex items-center bg-white border border-slate-200 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    billingCycle === 'yearly'
                      ? 'bg-[#5A2D82] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {safeLang === 'tr'
                    ? 'Yıllık · 2 Ay Ücretsiz'
                    : safeLang === 'en'
                    ? 'Yearly · 2 Months Free'
                    : 'سنوي · وفّر شهرين'}
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    billingCycle === 'monthly'
                      ? 'bg-[#5A2D82] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.monthlyBilling}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {pricingTiers.map((tier) => {
              const tierPricing = tier.prices[currency];
              const displayedPrice =
                billingCycle === 'yearly' ? tierPricing.yearly : tierPricing.monthly;
              return (
                <div
                  key={tier.id}
                  className={`rounded-3xl p-7 sm:p-8 flex flex-col justify-between transition-all ${
                    tier.featured
                      ? 'bg-gradient-to-br from-[#3a1858] via-[#5A2D82] to-[#312e81] text-white border border-amber-400/60 shadow-2xl shadow-[#3a1858]/20'
                      : 'bg-white text-slate-900 border border-slate-200/90'
                  }`}
                >
                  <div className="space-y-6">
                    <div className="space-y-1.5">
                      <p
                        className={`text-xs font-bold ${
                          tier.featured ? 'text-amber-300' : 'text-[#5A2D82]'
                        }`}
                      >
                        {tier.category}
                      </p>
                      <h3 className="font-display text-xl font-extrabold">{tier.name}</h3>
                      <p
                        className={`text-xs leading-relaxed ${
                          tier.featured ? 'text-indigo-100/85' : 'text-slate-500'
                        }`}
                      >
                        {tier.desc}
                      </p>
                    </div>

                    <div
                      className={`pb-6 border-b ${
                        tier.featured ? 'border-white/15' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
                          {displayedPrice}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            tier.featured ? 'text-indigo-200' : 'text-slate-500'
                          }`}
                        >
                          {periodLabel}
                        </span>
                        {billingCycle === 'yearly' && (
                          <span
                            className={`text-xs font-medium line-through tabular-nums ${
                              tier.featured ? 'text-indigo-200/60' : 'text-slate-400'
                            }`}
                          >
                            {tierPricing.oldYearly}
                          </span>
                        )}
                      </div>
                    </div>

                    <ul className="space-y-3">
                      {tier.features.map((feat, fidx) => (
                        <li key={fidx} className="flex items-start gap-2.5 text-xs sm:text-sm">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              tier.featured ? 'text-amber-300' : 'text-[#5A2D82]'
                            }`}
                          />
                          <span className={tier.featured ? 'text-indigo-50' : 'text-slate-600'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-8">
                    <button
                      type="button"
                      onClick={onOpenRegisterModal}
                      className={`w-full py-3.5 px-5 rounded-xl font-bold text-sm transition-all cursor-pointer ${
                        tier.featured
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg'
                          : 'bg-[#5A2D82] hover:bg-[#4a226d] text-white'
                      }`}
                    >
                      {heroCopy.primaryCta}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Transparent Pricing Guarantee Line */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#5A2D82]" />
              <span>
                {safeLang === 'tr'
                  ? '14 gün ücretsiz deneme'
                  : safeLang === 'en'
                  ? '14-day free trial'
                  : '14 يوماً تجربة مجانية كاملة'}
              </span>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              {safeLang === 'tr'
                ? '14 gün koşulsuz iade garantisi'
                : safeLang === 'en'
                ? '14-day refund guarantee'
                : 'ضمان استرداد خلال 14 يوماً'}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              {safeLang === 'tr'
                ? 'Siparişlerde %0 komisyon'
                : safeLang === 'en'
                ? '0% commission on all orders'
                : '0% عمولة على جميع الطلبات'}
            </span>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 8. SPECIALIZED SERVICES                                               */}
      {/* ===================================================================== */}
      <section id="services" className="py-16 sm:py-24 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-bold text-[#d97706] tracking-wide">
                {stripDecorativeEmoji(t.servicesTag)}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
                {t.servicesTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {t.servicesDesc}
              </p>
            </div>

            <a
              href="https://wa.me/905550000000"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-sm font-bold text-[#5A2D82] hover:text-[#3a1858] border-b-2 border-[#5A2D82]/30 hover:border-[#5A2D82] pb-1 transition-colors self-start md:self-auto whitespace-nowrap"
            >
              <span>{t.requestServiceContact}</span>
              <DirectionArrow className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {t.servicesCards.map((service) => {
              const Icon = serviceIcons[service.id] || Layers;
              return (
                <div
                  key={service.id}
                  className="bg-[#fafafc] border border-slate-200/80 rounded-2xl p-6 flex flex-col justify-between gap-6 hover:border-[#5A2D82]/35 transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <Icon className="w-5 h-5 text-[#5A2D82]" />
                      <span className="text-xs font-medium text-slate-500">
                        {stripDecorativeEmoji(service.badge)}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                        {service.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {service.desc}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenRegisterModal}
                    className="text-xs font-bold text-[#5A2D82] hover:text-[#3a1858] inline-flex items-center gap-1.5 cursor-pointer self-start transition-colors"
                  >
                    <span>{t.availableToOrder}</span>
                    <DirectionArrow className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 9. INTERACTIVE FAQ ACCORDION                                          */}
      {/* ===================================================================== */}
      <section id="faq" className="py-16 sm:py-24 bg-[#f7f7fb]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#d97706] tracking-wide">{faqCopy.eyebrow}</p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
              {faqCopy.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {faqCopy.subtitle}
            </p>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-3xl divide-y divide-slate-200/80 overflow-hidden">
            {faqCopy.items.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-6 py-5 flex items-center justify-between gap-4 text-start hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <span className="font-display text-sm sm:text-base font-bold text-slate-900">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#5A2D82] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 10. EXECUTIVE CLOSING CTA BAND                                        */}
      {/* ===================================================================== */}
      <section className="px-4 sm:px-6 lg:px-8 py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2b1246] via-[#5A2D82] to-[#312e81] text-white px-6 py-12 sm:px-12 sm:py-16 shadow-xl">
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 320"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-60"
          >
            <path
              d="M0,210 C320,120 680,300 1200,150 L1200,320 L0,320 Z"
              fill="#f59e0b"
              fillOpacity="0.18"
            />
          </svg>

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-balance">
                {closingCopy.title}
              </h2>
              <p className="text-sm sm:text-base text-indigo-100/90 leading-relaxed">
                {closingCopy.desc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenRegisterModal}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm px-6 py-3.5 rounded-xl shadow-lg transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{closingCopy.primary}</span>
                <DirectionArrow className="w-4 h-4" />
              </button>
              <a
                href="https://wa.me/905550000000"
                target="_blank"
                rel="noreferrer"
                className="bg-white/12 hover:bg-white/20 border border-white/25 text-white font-bold text-sm px-5 py-3.5 rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4 text-amber-300" />
                <span>{closingCopy.secondary}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 11. QUIET ARCHITECTURAL FOOTER                                        */}
      {/* ===================================================================== */}
      <footer id="contact" className="bg-[#190d2e] text-white pt-14 pb-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2 space-y-3">
              <MenuProLogo
                variant="dark"
                size="sm"
                brandName={siteSettings.brandName || 'Menu Pro'}
              />
              <p className="text-xs sm:text-sm text-indigo-200/85 leading-relaxed max-w-sm">
                {t.footerDesc}
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-amber-300">{t.footerProducts}</h4>
              <ul className="space-y-2 text-xs text-indigo-200/90">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('qr-menu')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {safeLang === 'tr'
                      ? 'Dijital QR Menü'
                      : safeLang === 'en'
                      ? 'Digital QR Menu'
                      : 'منيو إلكتروني QR'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('pos')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {safeLang === 'tr'
                      ? 'Bulut POS Kasa Sistemi'
                      : safeLang === 'en'
                      ? 'Cloud POS Cashier'
                      : 'نظام الكاشير السحابي POS'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('waiter')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {safeLang === 'tr'
                      ? 'Garson Tablet Sistemi'
                      : safeLang === 'en'
                      ? 'Waiter Tablet App'
                      : 'تطبيق النادل اللوحي'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('kds')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {safeLang === 'tr'
                      ? 'Mutfak Ekranı (KDS)'
                      : safeLang === 'en'
                      ? 'Kitchen Display (KDS)'
                      : 'شاشة المطبخ (KDS)'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('queue')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {safeLang === 'tr'
                      ? 'Müşteri Sıra Çağrı TV'
                      : safeLang === 'en'
                      ? 'Customer Queue TV'
                      : 'شاشة انتظار العملاء'}
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-amber-300">{t.footerSocial}</h4>
              <div className="flex items-center gap-2">
                <a
                  href="https://wa.me/905550000000"
                  target="_blank"
                  rel="noreferrer"
                  className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center hover:border-amber-400 hover:text-amber-300 transition-colors"
                  aria-label="Phone"
                >
                  <Phone className="w-4 h-4" />
                </a>
                <a
                  href="https://wa.me/905550000000"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-white/10 px-4 py-2.5 rounded-xl border border-white/15 hover:border-amber-400 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                  <span>{t.footerContactUs}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-indigo-200/75">
            <div>{t.footerRights}</div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLegalModalTab('privacy')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {t.footerPrivacy}
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setLegalModalTab('terms')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {t.footerTerms}
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setLegalModalTab('kvkk')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {t.footerKvkk}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {legalModalTab && (
        <LegalModal
          isOpen={!!legalModalTab}
          onClose={() => setLegalModalTab(null)}
          defaultTab={legalModalTab}
          siteSettings={siteSettings}
          language={safeLang}
        />
      )}
    </div>
  );
};
