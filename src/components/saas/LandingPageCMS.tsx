import React, { useState } from 'react';
import { SiteSettings, LandingContentSettings, LandingServiceItem, LandingAdditionalServiceItem } from '../../types';
import { 
  LayoutTemplate, Image as ImageIcon, Save, Sparkles, CheckCircle2, 
  Monitor, Tablet, MessageSquare, Tv, Send, Globe2, BarChart3, 
  Eye, RefreshCw, UploadCloud, Info, Layers, Check, ShieldCheck, ChevronRight,
  Palette, MapPin, Truck, Smartphone, Plus, Trash2, Tag, DollarSign, ToggleLeft, ToggleRight, Building2,
  Headphones, Phone, Share2, Key, Zap, CreditCard, Settings2
} from 'lucide-react';
import { ImageUploader } from '../ImageUploader';
import { SaaSPricingPlansManager } from './SaaSPricingPlansManager';
import { applyImageFallback, FALLBACK_RESTAURANT_COVER } from '../../utils/imageUpload';
import {
  HERO_ECOSYSTEM_IMG,
  POS_COUNTER_IMG,
  KDS_KITCHEN_IMG,
  WAITER_SERVICE_IMG,
  QUEUE_PICKUP_IMG,
} from '../../data/projectAssets';

export type CmsTabKey = 'all' | 'brand' | 'hero' | 'features' | 'additional' | 'systems' | 'pricing' | 'support' | 'footer';

interface LandingPageCMSProps {
  siteSettings: SiteSettings;
  onUpdateSiteSettings?: (settings: SiteSettings) => void;
  onNavigateToLanding?: () => void;
  activeTab?: CmsTabKey;
  onTabChange?: (tab: CmsTabKey) => void;
  forceSinglePageView?: boolean;

  // Platform Identity & Billing Props
  platformName?: string;
  onUpdatePlatformName?: (name: string) => void;
  systemCurrency?: string;
  onUpdateSystemCurrency?: (curr: string) => void;
  superAdminEmail?: string;
  onUpdateSuperAdminEmail?: (email: string) => void;
  superAdminPhone?: string;
  onUpdateSuperAdminPhone?: (phone: string) => void;

  // Global Subscription Plans & Pricing Props
  planPricing?: { starter: number; pro: number; enterprise: number };
  onUpdatePlanPricing?: (newPricing: { starter: number; pro: number; enterprise: number }) => void;
  tenants?: any[];
  onUpdateTenantPlan?: (tenantId: number | string, newPlan: string, price: number) => void;
  onShowToast?: (msg: string) => void;
}

export const LandingPageCMS: React.FC<LandingPageCMSProps> = ({
  siteSettings,
  onUpdateSiteSettings,
  onNavigateToLanding,
  activeTab,
  onTabChange,
  forceSinglePageView = false,
  platformName = 'Menu Pro',
  onUpdatePlatformName,
  systemCurrency = '$ (USD)',
  onUpdateSystemCurrency,
  superAdminEmail = 'admin@menupro.app',
  onUpdateSuperAdminEmail,
  superAdminPhone = '+905550000000',
  onUpdateSuperAdminPhone,
  planPricing = { starter: 120, pro: 275, enterprise: 399 },
  onUpdatePlanPricing,
  tenants = [],
  onUpdateTenantPlan,
  onShowToast,
}) => {
  const currentLanding = siteSettings.landingContent || {};

  // Brand & Footer Logo states
  const [brandName, setBrandName] = useState(siteSettings.brandName || 'Menu Pro');
  const [footerLogoUrl, setFooterLogoUrl] = useState(currentLanding.footerLogoUrl || siteSettings.logoUrl || '');
  const [footerTagline, setFooterTagline] = useState(
    currentLanding.footerTagline || 'منصة المنيو الرقمي الذكي والحلول السحابية'
  );
  const [footerDescription, setFooterDescription] = useState(
    currentLanding.footerDescription || 'متخصصون في أنظمة إدارة المطاعم والكافي والمتاجر بأنواعها'
  );

  // Navbar & Button states
  const [navbarLoginText, setNavbarLoginText] = useState(currentLanding.navbarLoginText || 'تسجيل الدخول');
  const [navbarCtaText, setNavbarCtaText] = useState(currentLanding.navbarCtaText || 'اشترك الآن');

  // Hero Buttons
  const [heroPrimaryBtnText, setHeroPrimaryBtnText] = useState(currentLanding.heroPrimaryBtnText || 'اشترك الآن وابدأ فوراً');
  const [heroSecondaryBtnText, setHeroSecondaryBtnText] = useState(currentLanding.heroSecondaryBtnText || 'جرب المنيو الحي');

  // Support Section states (Screenshot 27 / Image 3)
  const [supportSectionBadge, setSupportSectionBadge] = useState(currentLanding.supportSectionBadge || 'فريق الدعم الفني والخدمة');
  const [supportSectionTitle, setSupportSectionTitle] = useState(currentLanding.supportSectionTitle || 'دعم فني واستشارات مجانية 24/7');
  const [supportSectionDesc, setSupportSectionDesc] = useState(
    currentLanding.supportSectionDesc ||
      'فريقنا التقني متواجد لمساعدتك في إعداد وتجهيز المنيو، ربط الطابعات، تدريب طاقم العمل وتخصيص النظام ليلائم متطلبات نشاطك التجاري.'
  );
  const [supportImageUrl, setSupportImageUrl] = useState(
    currentLanding.supportImageUrl ||
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop&q=80'
  );
  const [supportOnlineBadge, setSupportOnlineBadge] = useState(currentLanding.supportOnlineBadge || 'متصل الآن 🟢');
  const [supportCardTitle, setSupportCardTitle] = useState(currentLanding.supportCardTitle || 'دعم فني واستشارات مجانية 24/7');
  const [supportButtonText, setSupportButtonText] = useState(currentLanding.supportButtonText || 'تواصل مع فريق الدعم عبر واتساب');
  const [supportWhatsappNumber, setSupportWhatsappNumber] = useState(currentLanding.supportWhatsappNumber || '905550000000');

  // Footer Section states (Screenshot 28 / Image 3)
  const [footerProductsTitle, setFooterProductsTitle] = useState(currentLanding.footerProductsTitle || 'منتجاتنا');
  const [footerSocialTitle, setFooterSocialTitle] = useState(currentLanding.footerSocialTitle || 'التواصل الإجتماعي');
  const [footerSocialLinks, setFooterSocialLinks] = useState(
    currentLanding.footerSocialLinks || {
      tiktok: 'https://tiktok.com',
      instagram: 'https://instagram.com',
      threads: 'https://threads.net',
      youtube: 'https://youtube.com',
      facebook: 'https://facebook.com',
    }
  );
  const [footerWhatsappButtonText, setFooterWhatsappButtonText] = useState(currentLanding.footerWhatsappButtonText || 'تواصل معنا');
  const [footerWhatsappNumber, setFooterWhatsappNumber] = useState(currentLanding.footerWhatsappNumber || '905550000000');
  const [footerCopyrightText, setFooterCopyrightText] = useState(
    currentLanding.footerCopyrightText || 'جميع الحقوق محفوظة © Menu Pro للحلول الرقمية والمنيو الذكي.'
  );
  const [legalPrivacyText, setLegalPrivacyText] = useState(currentLanding.legalPrivacyText || '');
  const [legalTermsText, setLegalTermsText] = useState(currentLanding.legalTermsText || '');
  const [legalKvkkText, setLegalKvkkText] = useState(currentLanding.legalKvkkText || '');

  // Pricing Section states
  const [pricingSectionBadge, setPricingSectionBadge] = useState(currentLanding.pricingSectionBadge || '— الباقات والأسعار —');
  const [pricingSectionTitle, setPricingSectionTitle] = useState(currentLanding.pricingSectionTitle || 'اختر خطة الاشتراك المناسبة لمطعمك');
  const [pricingSectionDesc, setPricingSectionDesc] = useState(
    currentLanding.pricingSectionDesc ||
      'باقات تشغيلية مرنة تبدأ من المنيو الرقمي وحتى منظومة نقاط البيع POS وإدارة الصالة والمطبخ المتكاملة.'
  );
  const [pricingButtonText, setPricingButtonText] = useState(currentLanding.pricingButtonText || 'اشترك في هذه الباقة الآن');

  // Form states
  const [heroTitle, setHeroTitle] = useState(currentLanding.heroTitle || 'منيو إلكتروني');
  const [heroSubtitle, setHeroSubtitle] = useState(
    currentLanding.heroSubtitle || 
    'مع المنيو الإلكتروني من Menu Pro، عملاؤك يطلبوا بسهولة وسرعة، وأنت تدير كل شيء من مكان واحد... بدون ورق، بدون فوضى، وبدون تأخير.'
  );
  const [heroImageUrl, setHeroImageUrl] = useState(
    currentLanding.heroImageUrl || HERO_ECOSYSTEM_IMG
  );
  const [heroMockupMode, setHeroMockupMode] = useState<'full-screen' | 'standalone-image' | 'composite' | 'ecosystem'>(
    currentLanding.heroMockupMode || 'ecosystem'
  );
  const [heroImageFit, setHeroImageFit] = useState<'contain' | 'cover'>(
    currentLanding.heroImageFit || 'contain'
  );

  const [featuresTitle, setFeaturesTitle] = useState(
    currentLanding.featuresTitle || 'ماذا ستحصل عند الاشتراك في Menu Pro .. ؟'
  );
  const [featuresSubtitle, setFeaturesSubtitle] = useState(
    currentLanding.featuresSubtitle || 'حزمة أدوات سحابية متقدمة تربط طاولات الزبائن، كاشير نقاط البيع، شاشات المطبخ، وتطبيقات النادل والكابتن في نظام واحد متناغم.'
  );

  // 7 Features Items state
  const defaultFeatures: LandingServiceItem[] = [
    {
      id: 'qr-menu',
      title: 'موقع منيو إلكتروني',
      desc: 'يمكنك عرض الاقسام والمنتجات الخاصة بك في المنيو ليتمكن الزبون من التصفح واتمام عملية الشراء',
      iconName: 'Globe2'
    },
    {
      id: 'admin',
      title: 'لوحة التحكم',
      desc: 'سيكون لديك تحكم باعدادات المنيو و اضافة الاقسام والاصناف وتعديل الاسعار في اي وقت',
      iconName: 'BarChart3'
    },
    {
      id: 'pos',
      title: 'نظام نقاط البيع POS',
      desc: 'نظام سهل يستخدم لاتمام عمليات البيع والدفع وطباعة الفواتير ، يدمج بين شاشات النظام لعرض الطلبات',
      iconName: 'Monitor'
    },
    {
      id: 'kds',
      title: 'نظام شاشة المطبخ KDS',
      desc: 'تسهل على طاقم المطبخ إنجاز المهام من خلال استقبال الطلبات ، وإدارتها ومراقبة وقت التنفيذ إلى تسليمها',
      iconName: 'MessageSquare'
    },
    {
      id: 'waiter',
      title: 'نظام تابلت النادل',
      desc: 'سيتمكن النادل من انشاء الطلبات لاي طاولة وارساله تلقائيا الى pos وشاشة المطبخ',
      iconName: 'Tablet'
    },
    {
      id: 'delivery',
      title: 'نظام توصيل الطلبات',
      desc: 'سيتمكن سائق الدلفري من عرض جميع الطلبات الجاهزة للتوصيل واختيار الطلب من خلال تطبيق الجوال',
      iconName: 'Send'
    },
    {
      id: 'queue',
      title: 'شاشة انتظار العملاء',
      desc: 'تبقي المطعم على درجة عالية من التنظيم ما بين قسم الطلبات والمطبخ، معها سيعمل الطاقم ويقدم خدمة سريعة للعملاء بكل سلاسة .',
      iconName: 'Tv'
    }
  ];

  const [featuresList, setFeaturesList] = useState<LandingServiceItem[]>(
    currentLanding.featuresList && currentLanding.featuresList.length === 7
      ? currentLanding.featuresList
      : defaultFeatures
  );

  // Additional Services (باقة الخدمات الإضافية المميزة)
  const defaultAdditionalServices: LandingAdditionalServiceItem[] = [
    {
      id: 'ad_design',
      title: 'تصميم الإعلانات',
      titleTr: 'Reklam Tasarımı',
      titleEn: 'Ad Creative Design',
      desc: 'لإضافة طابع إبداعي واحترافي على متجرك سنقوم بعمل تصاميم مميزة لك ، تزيد ثقة المشتري بالمتجر و تعزز عملية الشراء',
      descTr: 'İşletmenize özel profesyonel grafik tasarımlar ile müşteri güvenini ve satışlarınızı artırın.',
      descEn: 'Professional branding and promotional visuals that build trust and elevate customer conversions.',
      iconName: 'Palette',
      badge: 'تصميم جرافيك 🎨',
      price: 'متاح للطلب ⚡',
      active: true
    },
    {
      id: 'data_entry',
      title: 'إضافة المنتجات',
      titleTr: 'Ürün Girişi ve Menü Dizilimi',
      titleEn: 'Menu Data Entry',
      desc: 'سيقوم فريق العمل بتجهيز متجرك بشكل كامل وإضافة المنتجات والصور والإضافات الخاصة بها بعد تزويدنا بالقائمة الخاصة بك',
      descTr: 'Uzman ekibimiz tüm menünüzü, görselleri ve opsiyonları eksiksiz şekilde sisteme yükler.',
      descEn: 'Our specialists configure your entire menu catalog, high-res photos, and modifier options seamlessly.',
      iconName: 'Layers',
      badge: 'تجهيز كامل ✍️',
      price: 'متاح للطلب ⚡',
      active: true
    },
    {
      id: 'google_maps',
      title: 'ربط بـ خرائط جوجل',
      titleTr: 'Google Haritalar Entegrasyonu',
      titleEn: 'Google Maps Setup',
      desc: 'لسهولة وصول الاشخاص الذين يبحثون عنك سنقوم بربط موقعك الالكتروني بمكان عملك على خرائط جوجل وضبط جميع الاعدادات',
      descTr: 'Müşterilerinizin sizi kolayca bulması için işletme konumunuzu ve dijital menünüzü entegre ediyoruz.',
      descEn: 'Direct integration with Google Maps and Business profile for fast local customer discovery.',
      iconName: 'MapPin',
      badge: 'جذب الزبائن 📍',
      price: 'متاح للطلب ⚡',
      active: true
    },
    {
      id: 'custom_domain',
      title: 'ربط دومين خاص',
      titleTr: 'Özel Domain (Alan Adı) Bağlama',
      titleEn: 'Custom Domain Connection',
      desc: 'من أجل التميز وجعل اسم الدومين للمتجر الخاص بك مطابق لاسم مشروعك سنقوم بحجز الدومين المناسب وربطه بمتجرك',
      descTr: 'Markanıza özel alan adını (www.isletmeniz.com) temin edip güvenli SSL ile menünüze bağlıyoruz.',
      descEn: 'Connect your own custom domain (e.g. www.yourrestaurant.com) with automated HTTPS & SSL.',
      iconName: 'Globe2',
      badge: 'دومين VIP 🌐',
      price: 'متاح للطلب ⚡',
      active: true
    },
    {
      id: 'delivery_fleet',
      title: 'الربط مع شركات التوصيل',
      titleTr: 'Kurye Şirketleri Entegrasyonu',
      titleEn: 'Delivery Fleet API',
      desc: 'سيقوم فريقنا بمساعدتك بربط نظامك الخاص مع أنظمة شركات توصيل الطلبات في منطقتك لتفادي أي تأخير في تسليم الطلب',
      descTr: 'Bölgenizdeki teslimat ağları ile doğrudan entegre olarak sipariş gecikmelerini önleyin.',
      descEn: 'Integration assistance with regional delivery fleets to guarantee fast order distribution.',
      iconName: 'Truck',
      badge: 'ربط أساطيل 🛵',
      price: 'متاح للطلب ⚡',
      active: true
    },
    {
      id: 'mobile_app',
      title: 'برمجة تطبيق جوال للمنيو',
      titleTr: 'Özel Mobil Uygulama Geliştirme',
      titleEn: 'Custom Mobile App',
      desc: 'سيتمكن الزبائن من الوصول اليك بسرعة وسهولة عبر تطبيق الجوال في اجهزتهم الاندرويد او الايفون',
      descTr: 'Müşterilerinizin iOS ve Android cihazlarından işletmenize tek tıkla ulaşmasını sağlayın.',
      descEn: 'Native iOS & Android mobile application for direct customer ordering and loyalty points.',
      iconName: 'Smartphone',
      badge: 'تطبيق حصري 👑',
      price: 'متاح للطلب ⚡',
      active: true
    }
  ];

  const [additionalServicesTitle, setAdditionalServicesTitle] = useState(
    currentLanding.additionalServicesTitle || 'باقة من الخدمات الإضافية المميزة'
  );
  const [additionalServicesSubtitle, setAdditionalServicesSubtitle] = useState(
    currentLanding.additionalServicesSubtitle || 'نهتم بجميع التفاصيل التي تحسن من جودة خدماتكم وتزيد الثقة مع عملائكم قمنا بتوفير باقة من الخدمات الإضافية'
  );
  const [additionalServicesList, setAdditionalServicesList] = useState<LandingAdditionalServiceItem[]>(
    currentLanding.additionalServicesList && currentLanding.additionalServicesList.length > 0
      ? currentLanding.additionalServicesList
      : defaultAdditionalServices
  );

  // System Specific Sections Images & Texts
  const [posSectionTitle, setPosSectionTitle] = useState(currentLanding.posSectionTitle || 'نظام نقاط البيع POS');
  const [posSectionDesc, setPosSectionDesc] = useState(
    currentLanding.posSectionDesc || 'نظام نقاط البيع هو نظام كاشير سحابي يسهل عمليات البيع والشراء، بمميزات رائعة مع واجهة سلسة وواضحة'
  );
  const [posImageUrl, setPosImageUrl] = useState(
    currentLanding.posImageUrl || POS_COUNTER_IMG
  );

  const [kdsSectionTitle, setKdsSectionTitle] = useState(currentLanding.kdsSectionTitle || 'نظام شاشة المطبخ (KDS)');
  const [kdsSectionDesc, setKdsSectionDesc] = useState(
    currentLanding.kdsSectionDesc || 'سيساعدك نظام شاشة المطبخ بالإشراف على كافة الطلبات التي تصل إلى طاقم المطبخ وتسهل إنجاز المهام المتعددة في الوقت المحدد'
  );
  const [kdsImageUrl, setKdsImageUrl] = useState(
    currentLanding.kdsImageUrl || KDS_KITCHEN_IMG
  );

  const [waiterSectionTitle, setWaiterSectionTitle] = useState(currentLanding.waiterSectionTitle || 'نظام Waiter - تابلت النادل');
  const [waiterSectionDesc, setWaiterSectionDesc] = useState(
    currentLanding.waiterSectionDesc || 'تمكن من استقبال طلبات العملاء داخل المطعم بطريقة أكثر سهولة واحترافية، مع هذا النظام الذكي الذي يعتبر حلقة وصل ما بين العميل وطلبه.'
  );
  const [waiterImageUrl, setWaiterImageUrl] = useState(
    currentLanding.waiterImageUrl || WAITER_SERVICE_IMG
  );

  const [deliverySectionTitle, setDeliverySectionTitle] = useState(currentLanding.deliverySectionTitle || 'نظام توصيل الطلبات وسائقي الدلفري');
  const [deliverySectionDesc, setDeliverySectionDesc] = useState(
    currentLanding.deliverySectionDesc || 'تطبيق جوال خاص بسائقي التوصيل يتيح لهم متابعة الطلبات الجاهزة، توجيه الخرائط واستلام المبالغ وتأكيد التسليم فورياً.'
  );
  const [deliveryImageUrl, setDeliveryImageUrl] = useState(
    currentLanding.deliveryImageUrl || QUEUE_PICKUP_IMG
  );

  const [queueSectionTitle, setQueueSectionTitle] = useState(currentLanding.queueSectionTitle || 'نظام شاشة انتظار العملاء Queuing system');
  const [queueSectionDesc, setQueueSectionDesc] = useState(
    currentLanding.queueSectionDesc || 'شاشة ذكية لعرض أرقام الطلبات الجاهزة وقيد التحضير للزبائن في صالة الاستقبال مع تنبيه صوتي فوري.'
  );
  const [queueImageUrl, setQueueImageUrl] = useState(
    currentLanding.queueImageUrl || QUEUE_PICKUP_IMG
  );

  const activeCmsTab: CmsTabKey = 'all';
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Update a single feature item
  const handleFeatureChange = (index: number, field: 'title' | 'desc', val: string) => {
    const updated = [...featuresList];
    updated[index] = { ...updated[index], [field]: val };
    setFeaturesList(updated);
  };

  // Update additional service item
  const handleAdditionalServiceChange = (index: number, field: keyof LandingAdditionalServiceItem, val: any) => {
    const updated = [...additionalServicesList];
    updated[index] = { ...updated[index], [field]: val };
    setAdditionalServicesList(updated);
  };

  // Toggle active status for an additional service
  const handleToggleAdditionalActive = (index: number) => {
    const updated = [...additionalServicesList];
    updated[index] = { ...updated[index], active: updated[index].active === false ? true : false };
    setAdditionalServicesList(updated);
  };

  // Add new additional service
  const handleAddNewAdditionalService = () => {
    const newService: LandingAdditionalServiceItem = {
      id: `service_${Date.now()}`,
      title: 'خدمة جديدة مخصصة',
      titleTr: 'Yeni Özel Hizmet',
      titleEn: 'New Custom Service',
      desc: 'وصف تفصيلي للخدمة والمزايا التي سيحصل عليها المشترك عند طلبها.',
      descTr: 'Hizmetin detaylı açıklaması ve sağlanan avantajlar.',
      descEn: 'Detailed service description and benefits delivered to the client.',
      iconName: 'Sparkles',
      badge: 'خدمة مميزة ⚡',
      price: 'متاح للطلب ⚡',
      active: true,
    };
    setAdditionalServicesList([...additionalServicesList, newService]);
  };

  // Delete additional service
  const handleDeleteAdditionalService = (index: number) => {
    const updated = additionalServicesList.filter((_, i) => i !== index);
    setAdditionalServicesList(updated);
  };

  // Save all settings
  const handleSave = () => {
    const updatedLandingContent: LandingContentSettings = {
      heroTitle,
      heroSubtitle,
      heroImageUrl,
      heroMockupMode,
      heroImageFit,
      heroPrimaryBtnText,
      heroSecondaryBtnText,
      navbarLoginText,
      navbarCtaText,
      featuresTitle,
      featuresSubtitle,
      featuresList,
      additionalServicesTitle,
      additionalServicesSubtitle,
      additionalServicesList,
      pricingSectionBadge,
      pricingSectionTitle,
      pricingSectionDesc,
      pricingButtonText,
      posSectionTitle,
      posSectionDesc,
      posImageUrl,
      kdsSectionTitle,
      kdsSectionDesc,
      kdsImageUrl,
      waiterSectionTitle,
      waiterSectionDesc,
      waiterImageUrl,
      deliverySectionTitle,
      deliverySectionDesc,
      deliveryImageUrl,
      queueSectionTitle,
      queueSectionDesc,
      queueImageUrl,
      supportSectionBadge,
      supportSectionTitle,
      supportSectionDesc,
      supportImageUrl,
      supportOnlineBadge,
      supportCardTitle,
      supportButtonText,
      supportWhatsappNumber,
      footerLogoUrl,
      footerTagline,
      footerDescription,
      footerProductsTitle,
      footerSocialTitle,
      footerSocialLinks,
      footerWhatsappButtonText,
      footerWhatsappNumber,
      footerCopyrightText,
      legalPrivacyText,
      legalTermsText,
      legalKvkkText,
    };

    if (onUpdateSiteSettings) {
      onUpdateSiteSettings({
        ...siteSettings,
        brandName,
        logoUrl: footerLogoUrl || siteSettings.logoUrl,
        landingContent: updatedLandingContent,
      });
    }

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 text-right font-cairo">
      
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 text-slate-900 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 bg-amber-50 text-amber-600 border border-amber-200 px-3 py-1 rounded-full text-xs font-black">
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>نظام إدارة محتوى وصور الصفحة التعريفية (Landing Page CMS)</span>
          </div>
          <h2 className="text-base sm:text-2xl font-black text-slate-900 leading-snug whitespace-normal break-words">
            تخصيص عبارات وصور والخدمات الاحترافية للصفحة التعريفية
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            تحكم كامل في الصور، العناوين، باقة الخدمات الإضافية المفعلة، وبطاقات الأنظمة لتظهر فورياً لزوار الموقع.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {onNavigateToLanding && (
            <button
              type="button"
              onClick={onNavigateToLanding}
              className="bg-white hover:bg-white text-slate-700 border border-slate-200 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <Eye className="w-4 h-4 text-amber-500" />
              <span>معاينة الصفحة الحية</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="bg-gradient-to-r from-amber-500 via-amber-500 to-amber-500 hover:from-amber-400 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm px-6 py-2.5 rounded-xl transition shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer active:scale-95"
          >
            {savedSuccess ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{savedSuccess ? 'تم الحفظ بنجاح! ✓' : 'حفظ ونشر التعديلات'}</span>
          </button>
        </div>
      </div>

      {/* SECTION 0: BRAND IDENTITY, SYSTEM CONFIG & NAVBAR BUTTONS */}
      {(activeCmsTab === 'all' || activeCmsTab === 'brand' || activeCmsTab === 'hero') && (
        <div id="cms-sec-brand" className="bg-white border border-slate-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-amber-600 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-500" />
                <span>إعدادات هوية المنظومة العامة والفوترة والشعار (System Identity, Brand & Navbar)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                تعديل اسم المنصة، العملة الافتراضية، بيانات التواصل السوبر أدمن، اللوجو ونصوص أزرار شريط التنقل.
              </p>
            </div>
            <span className="text-[11px] bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
              هوية المنظومة والفوترة 👑
            </span>
          </div>

          {/* Platform Identity & Billing Settings Block */}
          <div className="p-5 bg-amber-50/50 rounded-2xl border border-amber-200/80 space-y-4">
            <h4 className="font-black text-xs sm:text-sm text-slate-900 flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-amber-600" />
              <span>بيانات المنظومة والفوترة والتواصل المباشر</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">اسم المنظومة والمنصة:</label>
                <input
                  type="text"
                  value={platformName}
                  onChange={(e) => {
                    if (onUpdatePlatformName) onUpdatePlatformName(e.target.value);
                    setBrandName(e.target.value);
                  }}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
                  placeholder="مثال: Menu Pro"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">العملة الافتراضية للفوترة:</label>
                <select
                  value={systemCurrency}
                  onChange={(e) => {
                    if (onUpdateSystemCurrency) onUpdateSystemCurrency(e.target.value);
                  }}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
                >
                  <option value="$ (USD)">$ (الدولار الأمريكي - USD)</option>
                  <option value="₺ (TL)">₺ (الليرة التركية - TRY)</option>
                  <option value="ر.س (SAR)">ر.س (الريال السعودي - SAR)</option>
                  <option value="د.إ (AED)">د.إ (الدرهم الإماراتي - AED)</option>
                  <option value="€ (EUR)">€ (اليورو - EUR)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">بريد السوبر أدمن للتنبيهات:</label>
                <input
                  type="email"
                  value={superAdminEmail}
                  onChange={(e) => {
                    if (onUpdateSuperAdminEmail) onUpdateSuperAdminEmail(e.target.value);
                  }}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
                  placeholder="admin@domain.com"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">رقم واتساب الدعم الفني المباشر:</label>
                <input
                  type="text"
                  value={superAdminPhone}
                  onChange={(e) => {
                    if (onUpdateSuperAdminPhone) onUpdateSuperAdminPhone(e.target.value);
                  }}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
                  placeholder="+905550000000"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <span className="text-[11px] text-amber-800 font-medium">تُطبق هذه الإعدادات على جميع بوابات الدخول والصفحة الرئيسية.</span>
              <button
                type="button"
                onClick={() => {
                  if (onShowToast) {
                    onShowToast('✅ تم حفظ وتثبيت إعدادات هوية المنظومة بنجاح!');
                  }
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-xs cursor-pointer transition"
              >
                حفظ إعدادات الهوية 💾
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              {/* Navbar buttons controls */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-amber-600 block">
                  🔘 أزرار شريط التنقل العلوي (Navbar Buttons):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      نص زر تسجيل الدخول:
                    </label>
                    <input
                      type="text"
                      value={navbarLoginText}
                      onChange={(e) => setNavbarLoginText(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none"
                      placeholder="تسجيل الدخول"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      نص زر الدعوة للإجراء (CTA):
                    </label>
                    <input
                      type="text"
                      value={navbarCtaText}
                      onChange={(e) => setNavbarCtaText(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-amber-600 font-bold focus:border-amber-400 focus:outline-none"
                      placeholder="اشترك الآن"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  السطر التعريفي للفوتر (Footer Tagline):
                </label>
                <input
                  type="text"
                  value={footerTagline}
                  onChange={(e) => setFooterTagline(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                  placeholder="مثال: منصة المنيو الرقمي الذكي والحلول السحابية"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  الوصف التعريفي في الفوتر (Footer Description):
                </label>
                <textarea
                  rows={3}
                  value={footerDescription}
                  onChange={(e) => setFooterDescription(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                  placeholder="مثال: متخصصون في أنظمة إدارة المطاعم والكافي والمتاجر بأنواعها..."
                />
              </div>
            </div>

            <div className="space-y-4">
              <ImageUploader
                label="صورة شعار / لوجو الموقع والفوتر (Logo Image):"
                value={footerLogoUrl}
                onChange={(url) => setFooterLogoUrl(url)}
                type="logo"
                placeholder="https://... أو ارفع صورة اللوجو من جهازك"
                hint="ستظهر هذه الصورة في الفوتر وأعلى الموقع بدلاً من الأيقونة الافتراضية 📖."
              />

              {/* Live Preview of Footer Brand badge */}
              <div className="bg-purple-50/70 p-4 rounded-2xl border border-purple-200 space-y-3">
                <span className="text-[11px] font-bold text-amber-600 block">
                  👁️ معاينة فورية لشكل الشعار في الفوتر:
                </span>
                <div className="flex items-center gap-3">
                  {footerLogoUrl ? (
                    <img
                      src={footerLogoUrl}
                      alt="Logo Preview"
                      loading="lazy"
                      decoding="async"
                      className="w-12 h-12 rounded-2xl object-cover shadow-sm border border-amber-300 bg-white p-1"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-500 text-white flex items-center justify-center shadow-sm font-black text-xl">
                      📖
                    </div>
                  )}
                  <div>
                    <h4 className="text-base font-black text-slate-900 flex items-center gap-1">
                      <span className="text-amber-600">{brandName.split(' ')[0] || 'Menu'}</span>
                      <span>{brandName.split(' ')[1] || 'Pro'}</span>
                    </h4>
                    <p className="text-[11px] text-purple-700 font-medium">
                      {footerTagline}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  {footerDescription}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 1: HERO CMS */}
      {(activeCmsTab === 'all' || activeCmsTab === 'hero') && (
        <div id="cms-sec-hero" className="bg-white border border-slate-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-amber-600 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>1. لافتة الهيدر الرئيسية (Hero Section)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                العنوان الرئيسي والنص التعريفي وصورة الموك اب التي تظهر في أعلى الصفحة التعريفية.
              </p>
            </div>
            <span className="text-[11px] bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
              أعلى الصفحة الرئيسية 🌟
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  العنوان الرئيسي (Hero Title)
                </label>
                <input
                  type="text"
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                  placeholder="مثال: منيو إلكتروني"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  النص التعريفي والتسويقي (Hero Description)
                </label>
                <textarea
                  rows={4}
                  value={heroSubtitle}
                  onChange={(e) => setHeroSubtitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                />
              </div>

              {/* Hero Call-to-Action Buttons */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-amber-600 block">
                  🔘 أزرار لافتة الهيدر (Hero CTA Buttons):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      نص الزر الأساسي (Primary CTA):
                    </label>
                    <input
                      type="text"
                      value={heroPrimaryBtnText}
                      onChange={(e) => setHeroPrimaryBtnText(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-amber-600 font-bold focus:border-amber-400 focus:outline-none"
                      placeholder="اشترك الآن وابدأ فوراً"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      نص الزر الثانوي (تجربة المنيو):
                    </label>
                    <input
                      type="text"
                      value={heroSecondaryBtnText}
                      onChange={(e) => setHeroSecondaryBtnText(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none"
                      placeholder="جرب المنيو الحي"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <ImageUploader
                  label="صورة الهيدر أو الموك اب المخصص (رفع من جهازك أو رابط مباشر URL):"
                  value={heroImageUrl}
                  onChange={(url) => setHeroImageUrl(url)}
                  type="banner"
                  placeholder="https://... أو ارفع الصورة كاملة من جهازك"
                  hint="يمكنك تغيير هذه الصورة في أي وقت، أو استخدام منظومة الأجهزة التفاعلية الرسمية لMenu Pro."
                />
              </div>

              {heroImageUrl && (
                <div className="flex items-center justify-between p-3 bg-purple-50 rounded-xl border border-purple-200 text-xs">
                  <span className="text-purple-900 font-bold">💡 هل ترغب بالعودة لموك اب منظومة Menu Pro التفاعلية الكاملة (مع ماكينة الدفع والكاشير والويتر)؟</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHeroImageUrl('');
                      setHeroMockupMode('ecosystem');
                    }}
                    className="px-3 py-1.5 bg-[#5A2D82] hover:bg-[#4a246b] text-white rounded-lg font-black transition text-[11px] shrink-0"
                  >
                    تفعيل المنظومة التفاعلية الرسمية ⚡
                  </button>
                </div>
              )}

              {/* Display Mode Selector */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-amber-600">
                    🎯 طريقة عرض واجهة الهيرو في الصفحة الرئيسية:
                  </label>
                  <span className="text-[10px] text-slate-600 font-mono">3 أوضاع تفاعلية</span>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setHeroMockupMode('ecosystem')}
                    className={`p-3 rounded-xl border font-bold text-right transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                      heroMockupMode === 'ecosystem' || !heroMockupMode
                        ? 'bg-amber-100/70 border-amber-400 text-amber-950 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base">🖥️</span>
                      {(heroMockupMode === 'ecosystem' || !heroMockupMode) && <span className="text-amber-600 font-black">✓</span>}
                    </div>
                    <span className="font-black text-[11px] text-slate-900">منظومة الأجهزة الكاملة (رسمية)</span>
                    <span className="text-[10px] text-slate-500 font-normal">كاشير POS + تاب الويتر وKDS + جوال QR + طابعة فواتير + ماكينة دفع POS</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHeroMockupMode('standalone-image')}
                    className={`p-3 rounded-xl border font-bold text-right transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                      heroMockupMode === 'standalone-image'
                        ? 'bg-amber-100/70 border-amber-400 text-amber-950 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base">🖼️</span>
                      {heroMockupMode === 'standalone-image' && <span className="text-amber-600 font-black">✓</span>}
                    </div>
                    <span className="font-black text-[11px] text-slate-900">صورة التصميم المرفوعة</span>
                    <span className="text-[10px] text-slate-500 font-normal">عرض كامل الصورة المرفوعة بدون إطار</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHeroMockupMode('full-screen')}
                    className={`p-3 rounded-xl border font-bold text-right transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                      heroMockupMode === 'full-screen'
                        ? 'bg-amber-100/70 border-amber-400 text-amber-950 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base">📱</span>
                      {heroMockupMode === 'full-screen' && <span className="text-amber-600 font-black">✓</span>}
                    </div>
                    <span className="font-black text-[11px] text-slate-900">إطار جوال ذكي</span>
                    <span className="text-[10px] text-slate-500 font-normal">عرض الصورة داخل شاشة الهاتف الرقمية</span>
                  </button>
                </div>

                {/* Object fit options */}
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-medium">أبعاد ومقياس ظهور الصورة:</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setHeroImageFit('contain')}
                      className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer border ${
                        heroImageFit === 'contain'
                          ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs'
                          : 'bg-white text-slate-600 hover:text-slate-900 border-slate-200'
                      }`}
                    >
                      كامل الصورة 100% (Contain)
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroImageFit('cover')}
                      className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer border ${
                        heroImageFit === 'cover'
                          ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs'
                          : 'bg-white text-slate-600 hover:text-slate-900 border-slate-200'
                      }`}
                    >
                      ملء الحاوية (Cover)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: SYSTEMS SCREENSHOTS & DESCRIPTIONS CMS */}
      {(activeCmsTab === 'all' || activeCmsTab === 'systems') && (
        <div id="cms-sec-systems" className="bg-white border border-slate-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-amber-600 flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                <span>2. صور ونصوص أقسام الأنظمة التشغيلية الـ 5</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                تغيير صور شاشات الكاشير POS، شاشات المطبخ KDS، تابلت النادل Waiter، سائقي التوصيل Delivery، وشاشة الانتظار Queue TV مع إمكانية رفع صور بديلة أو روابط مباشرة.
              </p>
            </div>
            <span className="text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
              5 أنظمة متكاملة 🖥️
            </span>
          </div>

          <div className="space-y-6">
            {/* 1. POS System Image & Text */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-amber-600">
                  <Monitor className="w-4 h-4" />
                  <span>1) نظام نقاط البيع والكاشير (POS System)</span>
                </div>
                <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded font-bold">كاشير سحابي</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">عنوان القسم</label>
                    <input
                      type="text"
                      value={posSectionTitle}
                      onChange={(e) => setPosSectionTitle(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">النص الوصفي</label>
                    <textarea
                      rows={2}
                      value={posSectionDesc}
                      onChange={(e) => setPosSectionDesc(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <ImageUploader
                      label="صورة الكاشير والـ POS (رفع من الجهاز أو رابط مباشر URL):"
                      value={posImageUrl}
                      onChange={(url) => setPosImageUrl(url)}
                      type="banner"
                      placeholder="https://... أو ارفع صورة شاشة الكاشير"
                    />
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden aspect-video bg-white border border-slate-200 shadow-xs">
                  <img src={posImageUrl || FALLBACK_RESTAURANT_COVER} alt="POS" className="w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)} />
                </div>
              </div>
            </div>

            {/* 2. KDS Kitchen Display Image & Text */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-amber-600">
                  <MessageSquare className="w-4 h-4" />
                  <span>2) نظام شاشة المطبخ (KDS Kitchen Display)</span>
                </div>
                <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-bold">طاقم المطبخ</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">عنوان القسم</label>
                    <input
                      type="text"
                      value={kdsSectionTitle}
                      onChange={(e) => setKdsSectionTitle(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">النص الوصفي</label>
                    <textarea
                      rows={2}
                      value={kdsSectionDesc}
                      onChange={(e) => setKdsSectionDesc(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <ImageUploader
                      label="صورة شاشة المطبخ KDS (رفع من الجهاز أو رابط مباشر URL):"
                      value={kdsImageUrl}
                      onChange={(url) => setKdsImageUrl(url)}
                      type="banner"
                      placeholder="https://... أو ارفع صورة شاشة المطبخ"
                    />
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden aspect-video bg-white border border-slate-200 shadow-xs">
                  <img src={kdsImageUrl || FALLBACK_RESTAURANT_COVER} alt="KDS" className="w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)} />
                </div>
              </div>
            </div>

            {/* 3. Waiter Tablet Image & Text */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-amber-600">
                  <Tablet className="w-4 h-4" />
                  <span>3) نظام تابلت النادل (Smart Waiter App)</span>
                </div>
                <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded font-bold">صالة الطاولات</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">عنوان القسم</label>
                    <input
                      type="text"
                      value={waiterSectionTitle}
                      onChange={(e) => setWaiterSectionTitle(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">النص الوصفي</label>
                    <textarea
                      rows={2}
                      value={waiterSectionDesc}
                      onChange={(e) => setWaiterSectionDesc(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <ImageUploader
                      label="صورة تابلت النادل والصالة (رفع من الجهاز أو رابط مباشر URL):"
                      value={waiterImageUrl}
                      onChange={(url) => setWaiterImageUrl(url)}
                      type="banner"
                      placeholder="https://... أو ارفع صورة تابلت النادل"
                    />
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden aspect-video bg-white border border-slate-200 shadow-xs">
                  <img src={waiterImageUrl || FALLBACK_RESTAURANT_COVER} alt="Waiter" className="w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)} />
                </div>
              </div>
            </div>

            {/* 4. Delivery Driver System Image & Text */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-amber-600">
                  <Send className="w-4 h-4" />
                  <span>4) نظام توصيل الطلبات وسائقي الدلفري (Delivery Driver App)</span>
                </div>
                <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded font-bold">تطبيق التوصيل</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">عنوان القسم</label>
                    <input
                      type="text"
                      value={deliverySectionTitle}
                      onChange={(e) => setDeliverySectionTitle(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">النص الوصفي</label>
                    <textarea
                      rows={2}
                      value={deliverySectionDesc}
                      onChange={(e) => setDeliverySectionDesc(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <ImageUploader
                      label="صورة تطبيق سائق الدلفري والتوصيل (رفع من الجهاز أو رابط مباشر URL):"
                      value={deliveryImageUrl}
                      onChange={(url) => setDeliveryImageUrl(url)}
                      type="banner"
                      placeholder="https://... أو ارفع صورة تطبيق سائق التوصيل"
                    />
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden aspect-video bg-white border border-slate-200 shadow-xs">
                  <img src={deliveryImageUrl || FALLBACK_RESTAURANT_COVER} alt="Delivery" className="w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)} />
                </div>
              </div>
            </div>

            {/* 5. Queue Screen Image & Text */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-amber-600">
                  <Tv className="w-4 h-4" />
                  <span>5) شاشة انتظار العملاء (Queue TV System)</span>
                </div>
                <span className="text-[10px] bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded font-bold">شاشات الصالة</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">عنوان القسم</label>
                    <input
                      type="text"
                      value={queueSectionTitle}
                      onChange={(e) => setQueueSectionTitle(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">النص الوصفي</label>
                    <textarea
                      rows={2}
                      value={queueSectionDesc}
                      onChange={(e) => setQueueSectionDesc(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none shadow-xs"
                    />
                  </div>
                  <div>
                    <ImageUploader
                      label="صورة شاشة انتظار العملاء Queue (رفع من الجهاز أو رابط مباشر URL):"
                      value={queueImageUrl}
                      onChange={(url) => setQueueImageUrl(url)}
                      type="banner"
                      placeholder="https://... أو ارفع صورة شاشة الانتظار"
                    />
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden aspect-video bg-white border border-slate-200 shadow-xs">
                  <img src={queueImageUrl || FALLBACK_RESTAURANT_COVER} alt="Queue" className="w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: FEATURES GRID CMS */}
      {(activeCmsTab === 'all' || activeCmsTab === 'features') && (
        <div id="cms-sec-features" className="bg-white border border-slate-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-amber-600 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                <span>3. تعديل نصوص قسم المميزات الـ 7 الرئيسية (Features Grid)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                العنوان الرئيسي وعناوين وشروحات البطاقات السبع المتناسقة في الصفحة التعريفية.
              </p>
            </div>
            <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
              7 كروت مميزات 📦
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">عنوان القسم الرئيسي</label>
              <input
                type="text"
                value={featuresTitle}
                onChange={(e) => setFeaturesTitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">النص الوصفي للقسم</label>
              <input
                type="text"
                value={featuresSubtitle}
                onChange={(e) => setFeaturesSubtitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuresList.map((feat, idx) => (
              <div key={feat.id || idx} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-md">
                    ميزة 0{idx + 1}
                  </span>
                  <span className="text-[11px] text-slate-600 font-bold">{feat.id}</span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">عنوان الميزة</label>
                  <input
                    type="text"
                    value={feat.title}
                    onChange={(e) => handleFeatureChange(idx, 'title', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">الوصف والشرح</label>
                  <textarea
                    rows={3}
                    value={feat.desc}
                    onChange={(e) => handleFeatureChange(idx, 'desc', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none leading-relaxed"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: ADDITIONAL & PROFESSIONAL SERVICES CMS (باقة الخدمات الإضافية) */}
      {(activeCmsTab === 'all' || activeCmsTab === 'additional') && (
        <div id="cms-sec-additional" className="bg-white border border-slate-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-black text-amber-600 flex items-center gap-2">
                <Tag className="w-4 h-4" />
                <span>4. إدارة باقة الخدمات الإضافية والاحترافية (Add-on Services Hub)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                تفعيل وتعطيل وتعديل تفاصيل وأسعار الخدمات الإضافية، وإضافة خدمات جديدة تظهر للمشتركين لطلبها بضغطة زر.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddNewAdditionalService}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-amber-500 text-slate-950 text-xs font-black px-4 py-2.5 rounded-xl hover:from-amber-400 hover:to-amber-400 transition shadow-xs cursor-pointer self-start sm:self-auto active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة خدمة إضافية جديدة +</span>
            </button>
          </div>

          {/* Section Main Titles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">العنوان الرئيسي لقسم الخدمات الإضافية</label>
              <input
                type="text"
                value={additionalServicesTitle}
                onChange={(e) => setAdditionalServicesTitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الوصف الفرعي لقسم الخدمات الإضافية</label>
              <input
                type="text"
                value={additionalServicesSubtitle}
                onChange={(e) => setAdditionalServicesSubtitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Grid of Additional Services */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {additionalServicesList.map((srv, idx) => {
              const isEnabled = srv.active !== false;

              return (
                <div 
                  key={srv.id || idx} 
                  className={`rounded-2xl p-5 border transition-all duration-200 flex flex-col justify-between ${
                    isEnabled 
                      ? 'bg-white border-slate-200 shadow-xs' 
                      : 'bg-white/60 border-red-200 opacity-75'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top Status & Controls */}
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <button
                        type="button"
                        onClick={() => handleToggleAdditionalActive(idx)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black transition cursor-pointer ${
                          isEnabled 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' 
                            : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                        }`}
                      >
                        {isEnabled ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>مفعلة بالصفحة 🟢</span>
                          </>
                        ) : (
                          <>
                            <Info className="w-3.5 h-3.5 text-red-600" />
                            <span>معطلة 🔴</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-600">#{idx + 1}</span>
                        {additionalServicesList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAdditionalService(idx)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700 transition cursor-pointer"
                            title="حذف الخدمة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Title and Badge */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">اسم الخدمة (عربي)</label>
                        <input
                          type="text"
                          value={srv.title}
                          onChange={(e) => handleAdditionalServiceChange(idx, 'title', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">شارة التمييز (Badge)</label>
                        <input
                          type="text"
                          value={srv.badge || ''}
                          onChange={(e) => handleAdditionalServiceChange(idx, 'badge', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-amber-600 font-bold"
                          placeholder="مثال: خدمة احترافية 👑"
                        />
                      </div>
                    </div>

                    {/* Title in TR / EN */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">الاسم بالتركية (TR)</label>
                        <input
                          type="text"
                          value={srv.titleTr || ''}
                          onChange={(e) => handleAdditionalServiceChange(idx, 'titleTr', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">الاسم بالإنجليزية (EN)</label>
                        <input
                          type="text"
                          value={srv.titleEn || ''}
                          onChange={(e) => handleAdditionalServiceChange(idx, 'titleEn', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700"
                        />
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">الوصف التفصيلي (عربي)</label>
                      <textarea
                        rows={2}
                        value={srv.desc}
                        onChange={(e) => handleAdditionalServiceChange(idx, 'desc', e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 leading-relaxed"
                      />
                    </div>

                    {/* Price / Note */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">السعر أو الملاحظة التسعيرية</label>
                      <input
                        type="text"
                        value={srv.price || ''}
                        onChange={(e) => handleAdditionalServiceChange(idx, 'price', e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-amber-600 font-bold"
                        placeholder="مثال: متاح للطلب الفوري ⚡ أو 950 TL"
                      />
                    </div>

                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setAdditionalServicesList(defaultAdditionalServices)}
              className="text-xs text-slate-500 hover:text-amber-600 transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>استعادة الباقة الافتراضية للخدمات الإضافية (6 خدمات معتمدة)</span>
            </button>
          </div>
        </div>
      )}

      {/* SECTION 6: PRICING CMS */}
      {(activeCmsTab === 'all' || activeCmsTab === 'pricing') && (
        <div id="cms-sec-pricing" className="bg-white border border-slate-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-emerald-700 flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                <span>5. باقات الأسعار والاشتراكات (Pricing Section)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                تعديل عناوين ونصوص قسم الباقات والزر التعريفي للاشتراك الظاهر في الصفحة الرئيسية.
              </p>
            </div>
            <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
              باقات تشغيلية مرنة 💰
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  شارة أعلى القسم (Badge):
                </label>
                <input
                  type="text"
                  value={pricingSectionBadge}
                  onChange={(e) => setPricingSectionBadge(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                  placeholder="— الباقات والأسعار —"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  عنوان قسم الباقات الرئيسي:
                </label>
                <input
                  type="text"
                  value={pricingSectionTitle}
                  onChange={(e) => setPricingSectionTitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                  placeholder="اختر خطة الاشتراك المناسبة لمطعمك"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  النص التعريفي للباقات:
                </label>
                <textarea
                  rows={3}
                  value={pricingSectionDesc}
                  onChange={(e) => setPricingSectionDesc(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                  placeholder="باقات تشغيلية مرنة تبدأ من المنيو الرقمي وحتى منظومة نقاط البيع..."
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نص زر الاشتراك في بطاقات الباقات:
                </label>
                <input
                  type="text"
                  value={pricingButtonText}
                  onChange={(e) => setPricingButtonText(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-emerald-700 font-bold focus:bg-white focus:border-amber-400 focus:outline-none"
                  placeholder="اشترك في هذه الباقة الآن"
                />
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-xs font-bold text-slate-800 block">
                  💡 تنويه بشأن تسعير ومزايا الباقات:
                </span>
                <p className="text-xs text-slate-600 leading-relaxed">
                  الأسعار الدقيقة وتفاصيل كل باقة ومميزاتها مرتبطة بنظام الاشتراكات في المنظومة، وتنعكس تلقائياً في الصفحة الرئيسية مع كل تحديث.
                </p>
              </div>
            </div>
          </div>

          {/* GLOBAL SAAS PRICING & SUBSCRIPTION PLANS MANAGER EMBEDDED */}
          <div className="pt-6 border-t border-slate-200 space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              <h4 className="font-black text-sm text-slate-900">
                إدارة باقات الاشتراكات وخطط الأسعار العالمية (Subscription Plans Manager)
              </h4>
            </div>
            <SaaSPricingPlansManager
              planPricing={planPricing}
              onUpdatePlanPricing={(newPricing) => {
                if (onUpdatePlanPricing) onUpdatePlanPricing(newPricing);
              }}
              tenants={tenants}
              onUpdateTenantPlan={(tenantId, newPlan, price) => {
                if (onUpdateTenantPlan) onUpdateTenantPlan(tenantId, newPlan, price);
              }}
              onShowToast={onShowToast}
            />
          </div>
        </div>
      )}

      {/* SECTION 7: SUPPORT & FREE CONSULTATIONS (SCREENSHOT 27 / IMAGE 3) */}
      {(activeCmsTab === 'all' || activeCmsTab === 'support') && (
        <div id="cms-sec-support" className="bg-white border border-amber-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-amber-600 flex items-center gap-2">
                <Headphones className="w-4 h-4" />
                <span>6. الدعم الفني والاستشارات المجانية 24/7 (Support Section)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                القسم الأخير قبل الفوتر: صورة المستشار، حالة الاتصال الحية، عنوان وبطاقة الدعم وزر التواصل المباشر عبر واتساب.
              </p>
            </div>
            <span className="text-[11px] bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
              خدمة مستمرة 24/7 🎧
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  شارة أعلى القسم (Badge):
                </label>
                <input
                  type="text"
                  value={supportSectionBadge}
                  onChange={(e) => setSupportSectionBadge(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                  placeholder="فريق الدعم الفني والخدمة"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  عنوان القسم الرئيسي:
                </label>
                <input
                  type="text"
                  value={supportSectionTitle}
                  onChange={(e) => setSupportSectionTitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                  placeholder="دعم فني واستشارات مجانية 24/7"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  الوصف التعريفي لفريق الدعم:
                </label>
                <textarea
                  rows={3}
                  value={supportSectionDesc}
                  onChange={(e) => setSupportSectionDesc(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                  placeholder="فريقنا التقني متواجد لمساعدتك في إعداد وتجهيز المنيو..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    نص زر الواتساب:
                  </label>
                  <input
                    type="text"
                    value={supportButtonText}
                    onChange={(e) => setSupportButtonText(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-emerald-700 font-bold focus:bg-white focus:border-amber-400 focus:outline-none"
                    placeholder="تواصل مع فريق الدعم عبر واتساب"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم هاتف الواتساب للدعم:
                  </label>
                  <input
                    type="text"
                    value={supportWhatsappNumber}
                    onChange={(e) => setSupportWhatsappNumber(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                    placeholder="905550000000"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <ImageUploader
                label="صورة ممثل أو مستشار الدعم الفني (Support Image):"
                value={supportImageUrl}
                onChange={(url) => setSupportImageUrl(url)}
                type="banner"
                placeholder="https://... أو ارفع صورة المستشار"
                hint="تظهر هذه الصورة في البطاقة البنفسجية في قسم الدعم المباشر."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    شارة الاتصال المباشر:
                  </label>
                  <input
                    type="text"
                    value={supportOnlineBadge}
                    onChange={(e) => setSupportOnlineBadge(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-emerald-700 font-bold focus:bg-white focus:border-amber-400 focus:outline-none"
                    placeholder="متصل الآن 🟢"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    عنوان بطاقة الدعم:
                  </label>
                  <input
                    type="text"
                    value={supportCardTitle}
                    onChange={(e) => setSupportCardTitle(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                    placeholder="دعم فني واستشارات مجانية 24/7"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 8: FOOTER & SOCIAL LINKS (SCREENSHOT 28 / IMAGE 3) */}
      {(activeCmsTab === 'all' || activeCmsTab === 'footer') && (
        <div id="cms-sec-footer" className="bg-white border border-purple-200 rounded-3xl p-6 space-y-6 text-slate-900 shadow-sm scroll-mt-24">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-purple-700 flex items-center gap-2">
                <Globe2 className="w-4 h-4" />
                <span>7. الفوتر الرسمي وشبكات التواصل وحقوق النشر (Footer & Social)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                تعديل روابط منصات التواصل الاجتماعي الخمسة (تيك توك، إنستغرام، ثريدز، يوتيوب، فيسبوك) ورقم وزر واتساب وحقوق الملكية.
              </p>
            </div>
            <span className="text-[11px] bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-xl font-bold self-start sm:self-auto">
              روابط الفوتر الرسمية 🌐
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    عنوان قائمة المنتجات بالفوتر:
                  </label>
                  <input
                    type="text"
                    value={footerProductsTitle}
                    onChange={(e) => setFooterProductsTitle(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                    placeholder="منتجاتنا"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    عنوان قسم التواصل الاجتماعي:
                  </label>
                  <input
                    type="text"
                    value={footerSocialTitle}
                    onChange={(e) => setFooterSocialTitle(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none"
                    placeholder="التواصل الإجتماعي"
                  />
                </div>
              </div>

              {/* Social Media Links */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-amber-700 block">
                  🔗 روابط شبكات التواصل الاجتماعي (الـ 5):
                </span>
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">رابط TikTok:</label>
                    <input
                      type="text"
                      value={footerSocialLinks?.tiktok || ''}
                      onChange={(e) => setFooterSocialLinks({ ...footerSocialLinks, tiktok: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-800 focus:border-amber-400 focus:outline-none"
                      placeholder="https://tiktok.com/@..."
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">رابط Instagram:</label>
                    <input
                      type="text"
                      value={footerSocialLinks?.instagram || ''}
                      onChange={(e) => setFooterSocialLinks({ ...footerSocialLinks, instagram: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-800 focus:border-amber-400 focus:outline-none"
                      placeholder="https://instagram.com/..."
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">رابط Threads:</label>
                    <input
                      type="text"
                      value={footerSocialLinks?.threads || ''}
                      onChange={(e) => setFooterSocialLinks({ ...footerSocialLinks, threads: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-800 focus:border-amber-400 focus:outline-none"
                      placeholder="https://threads.net/@..."
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">رابط YouTube:</label>
                    <input
                      type="text"
                      value={footerSocialLinks?.youtube || ''}
                      onChange={(e) => setFooterSocialLinks({ ...footerSocialLinks, youtube: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-800 focus:border-amber-400 focus:outline-none"
                      placeholder="https://youtube.com/@..."
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">رابط Facebook:</label>
                    <input
                      type="text"
                      value={footerSocialLinks?.facebook || ''}
                      onChange={(e) => setFooterSocialLinks({ ...footerSocialLinks, facebook: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-800 focus:border-amber-400 focus:outline-none"
                      placeholder="https://facebook.com/..."
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-emerald-700 block">
                  💬 زر واتساب التواصل في الفوتر:
                </span>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      نص زر التواصل:
                    </label>
                    <input
                      type="text"
                      value={footerWhatsappButtonText}
                      onChange={(e) => setFooterWhatsappButtonText(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-emerald-700 font-bold focus:border-amber-400 focus:outline-none"
                      placeholder="تواصل معنا"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      رقم واتساب للتواصل السريع:
                    </label>
                    <input
                      type="text"
                      value={footerWhatsappNumber}
                      onChange={(e) => setFooterWhatsappNumber(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:border-amber-400 focus:outline-none"
                      placeholder="905550000000"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نص حقوق النشر والملكية (Copyright):
                </label>
                <textarea
                  rows={3}
                  value={footerCopyrightText}
                  onChange={(e) => setFooterCopyrightText(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                  placeholder="جميع الحقوق محفوظة © Menu Pro للحلول الرقمية والمنيو الذكي."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نص سياسة الخصوصية (Privacy Policy):
                </label>
                <textarea
                  rows={6}
                  value={legalPrivacyText}
                  onChange={(e) => setLegalPrivacyText(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                  placeholder="اكتب هنا النص المخصص لسياسة الخصوصية..."
                />
                <p className="text-[11px] text-slate-600 mt-1">اتركه فاضي إذا بدك تستخدم النص الافتراضي الجاهز</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نص شروط الاستخدام (Terms of Service):
                </label>
                <textarea
                  rows={6}
                  value={legalTermsText}
                  onChange={(e) => setLegalTermsText(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                  placeholder="اكتب هنا النص المخصص لشروط الاستخدام..."
                />
                <p className="text-[11px] text-slate-600 mt-1">اتركه فاضي إذا بدك تستخدم النص الافتراضي الجاهز</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نص بيان حماية البيانات (KVKK):
                </label>
                <textarea
                  rows={6}
                  value={legalKvkkText}
                  onChange={(e) => setLegalKvkkText(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-400 focus:outline-none leading-relaxed"
                  placeholder="اكتب هنا النص المخصص لبيان حماية البيانات (KVKK)..."
                />
                <p className="text-[11px] text-slate-600 mt-1">اتركه فاضي إذا بدك تستخدم النص الافتراضي الجاهز</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Save Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-sm">
        <span className="text-xs text-slate-500">
          * تذكر الضغط على زر الحفظ لتثبيت كافة التغييرات على الصفحة الرئيسية فورياً.
        </span>

        <button
          type="button"
          onClick={handleSave}
          className="bg-gradient-to-r from-amber-500 via-amber-500 to-amber-500 hover:from-amber-400 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm px-7 py-3 rounded-xl transition shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer active:scale-95"
        >
          {savedSuccess ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{savedSuccess ? 'تم الحفظ والنشر بنجاح! ✓' : 'حفظ ونشر التعديلات على الصفحة'}</span>
        </button>
      </div>

    </div>
  );
};
