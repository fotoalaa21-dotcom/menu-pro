import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  MessageSquare,
  Check,
  KeyRound,
  Layers,
  BellRing,
  Printer,
  Truck,
  CreditCard,
  BarChart3,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { AppLanguage, SiteSettings } from '../types';
import {
  INTEGRATIONS_CATALOG,
  IntegrationCategory,
  IntegrationPartner,
} from '../data/integrationsCatalog';
import { MenuProBrandMark } from './common/MenuProBrandMark';
import { LegalModal } from './LegalModal';
import { landingTranslations } from '../data/landingTranslations';

interface IntegrationsViewProps {
  siteSettings: SiteSettings;
  onNavigate: (view: string) => void;
  onOpenRegisterModal: () => void;
  language?: AppLanguage;
}

export const PartnerEmblemCircle: React.FC<{
  partner: IntegrationPartner;
  size?: 'sm' | 'md' | 'lg';
}> = ({ partner, size = 'md' }) => {
  const sizeClass =
    size === 'sm'
      ? 'w-14 h-14 text-[10px]'
      : size === 'lg'
      ? 'w-20 h-20 sm:w-24 sm:h-24 text-xs'
      : 'w-16 h-16 text-[11px]';

  return (
    <div
      style={{
        backgroundColor: partner.bgColor,
        color: partner.textColor,
        borderColor: partner.borderColor || 'transparent',
      }}
      className={`${sizeClass} rounded-full border flex flex-col items-center justify-center text-center leading-tight select-none shrink-0 shadow-sm px-2`}
    >
      {partner.logoStyle === 'stacked' ? (
        <>
          <span className="font-extrabold tracking-tight leading-none">{partner.logoPrimary}</span>
          {partner.logoSecondary && (
            <span className="text-[9px] font-bold opacity-90 mt-0.5 leading-none">
              {partner.logoSecondary}
            </span>
          )}
        </>
      ) : partner.logoStyle === 'italic' ? (
        <span className="font-extrabold italic tracking-tight">{partner.logoPrimary}</span>
      ) : partner.logoStyle === 'mono' ? (
        <span className="font-mono font-bold tracking-tight text-[10px]">
          {partner.logoPrimary}
        </span>
      ) : (
        <span className="font-extrabold tracking-tight">
          {partner.logoPrimary}
          {partner.logoSecondary ? (
            <span className="text-sky-600">{partner.logoSecondary}</span>
          ) : null}
        </span>
      )}
    </div>
  );
};

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
  siteSettings,
  onNavigate,
  onOpenRegisterModal,
  language = 'ar',
}) => {
  const safeLang: AppLanguage =
    language === 'en' || language === 'tr' || language === 'ar' ? language : 'ar';
  const isRtl = safeLang === 'ar';
  const DirectionArrow = isRtl ? ArrowLeft : ArrowRight;
  const landingT = landingTranslations[safeLang] || landingTranslations.ar;

  const [selectedCategory, setSelectedCategory] = useState<'all' | IntegrationCategory>('all');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [legalModalTab, setLegalModalTab] = useState<'privacy' | 'terms' | 'kvkk' | null>(null);

  const filteredIntegrations =
    selectedCategory === 'all'
      ? INTEGRATIONS_CATALOG
      : INTEGRATIONS_CATALOG.filter((p) => p.category === selectedCategory);

  const copy =
    safeLang === 'tr'
      ? {
          eyebrow: 'Menu Pro · Entegrasyon Ekosistemi',
          heroTitle: 'Tüm sistemleriniz Menu Pro entegrasyonlarıyla tek panelde',
          heroDesc:
            'Yemeksepeti, Uber Eats (Trendyol Go ve Getir), Migros Yemek, kurye ağları ve ödeme kanallarınız Menu Pro ile tek ekranda birleşir; operasyonunuz kesintisiz ilerler.',
          primaryCta: '14 Gün Ücretsiz Dene',
          secondaryCta: 'Sizi Arayalım (WhatsApp)',
          directoryTitle: 'Menu Pro ile kullanabileceğiniz entegrasyonlar',
          directoryDesc:
            'İşletmenizde kullandığınız yemek sipariş uygulamalarını, ödeme cihazlarını ve kurye servislerini tek merkezden bağlayın.',
          tabs: [
            { id: 'all' as const, label: 'Tümü' },
            { id: 'delivery' as const, label: 'Yemek Platformları' },
            { id: 'courier' as const, label: 'Kurye & Paket' },
            { id: 'payment' as const, label: 'Ödeme & ÖKC' },
            { id: 'accounting' as const, label: 'Muhasebe & API' },
          ],
          requestActivation: 'Entegrasyon Talebi',
          diagramEyebrow: 'Tek Merkez · Kesintisiz Akış',
          diagramTitle: 'Siparişten muhasebeye tüm restoran operasyonları tek noktada',
          diagramDesc:
            'Yemeksepeti, Uber Eats (Trendyol Go ve Getir), Migros Yemek ve QR menünüzden gelen tüm siparişler tek Menu Pro POS ekranına düşer; mutfak yazıcılarına, kurye uygulamalarına ve muhasebe raporlarına otomatik aktarılır.',
          diagramBullets: [
            'Çoklu tablet kargaşası olmadan tüm kanalları tek ekrandan onaylayın',
            '80mm mutfak, ızgara ve içecek yazıcılarına otomatik fiş yönlendirme',
            'Stok ve fiyat değişikliklerini tüm platformlarda senkronize yönetin',
          ],
          stepsTitle: 'Entegrasyonlar nasıl etkinleştirilir?',
          stepsDesc:
            'İhtiyacınız olan entegrasyonu seçin, bilgilerinizi tanımlayın ve tüm siparişleri tek ekrandan yönetmeye başlayın.',
          steps: [
            {
              num: '1',
              title: 'Kullandığınız platformu seçin',
              desc: 'Menu Pro entegrasyon mağazasından Yemeksepeti, Trendyol Go, Getir, Migros veya ödeme cihazınızı seçin.',
              uiTitle: 'Entegrasyon Mağazası',
              uiRows: ['Yemeksepeti / Getir', 'Trendyol Go / Migros', 'ÖKC Ödeme Sistemi'],
              uiAction: '+ Ekle',
            },
            {
              num: '2',
              title: 'Hesap bilgilerinizi bağlayın',
              desc: 'Partner panelinizdeki API bilgilerini girin veya ekibimiz yetkili entegratör üzerinden kurulumu dakikalar içinde tamamlasın.',
              uiTitle: 'API & Şube Bağlantısı',
              uiRows: ['Seller / Restaurant ID', '••••••••••••••••'],
              uiAction: 'Kaydet',
            },
            {
              num: '3',
              title: 'Tüm siparişleri Menu Pro’den yönetin',
              desc: 'Yeni siparişler sesli uyarıyla kasaya ve mutfağa düşer; tüm günlük operasyonunuzu tek ekrandan takip edersiniz.',
              uiTitle: 'Canlı Siparişler',
              uiRows: ['#106 · Yemeksepeti', '#107 · Trendyol Go'],
              uiAction: 'Yeni sipariş alındı',
            },
          ],
          feesTitle: 'Entegrasyon ve Ek Modül Ücretleri',
          feesDesc:
            'Her yemek platformu veya ödeme entegrasyonu mevcut Menu Pro aboneliğinize opsiyonel ek modül (Add-on) olarak eklenir. Sadece kullandığınız kanallar için ödeme yaparsınız.',
          feesCta: 'Paketleri ve Fiyatları Gör',
          bannerTitle: 'Tüm siparişlerinizi tek ekrandan kolayca yönetin',
          bannerDesc: 'Hangi entegrasyonların işletmenize en uygun olduğunu birlikte planlayalım.',
          bannerCta: 'WhatsApp ile Bilgi Alın',
          faqTitle: 'Entegrasyonlar Hakkında Sıkça Sorulanlar',
          faqSubtitle: 'Bağlantı süreci, menü senkronizasyonu ve ek modül ücretleri hakkında net yanıtlar.',
          faqs: [
            {
              q: 'Menu Pro hangi uygulamalarla entegre çalışır?',
              a: 'Yemeksepeti, Uber Eats (Trendyol Go), Getir Yemek, Migros Yemek ve Fuudy gibi yemek platformlarının yanı sıra kurye sistemleri (RestaJet, HemenYolda), ödeme cihazları (Ingenico, Beko, Pavo) ve ön muhasebe (Bizim Hesap, e-Fatura) ile entegre edilebilir.',
            },
            {
              q: 'Yemeksepeti, Trendyol Go, Getir ve Migros hesaplarımı nasıl bağlarım?',
              a: 'İşletmenizin ilgili platformlardaki mevcut sözleşmesi sizde kalır. Ek modülü aktif ettiğinizde, platform API anahtarlarınız veya yetkili entegratör köprüsü üzerinden restoranınız birkaç dakika içinde Menu Pro hesabınıza bağlanır.',
            },
            {
              q: 'Aynı anda birden fazla yemek platformunu tek ekranda kullanabilir miyim?',
              a: 'Evet. Dört farklı tablet kullanmak yerine tüm platformlardan gelen siparişler marka etiketiyle tek Menu Pro POS ve mutfak (KDS) ekranına düşer.',
            },
            {
              q: 'Menü ve fiyat değişikliklerim platformlara yansır mı?',
              a: 'Ürün eşleştirme (Menu Mapping) tamamlandıktan sonra stok kapatma/açma ve fiyat güncellemelerini merkezi olarak yönetebilirsiniz.',
            },
            {
              q: 'Entegrasyonlar ana pakete dahil mi yoksa ek ücretli mi?',
              a: 'QR Menü ve doğrudan WhatsApp siparişleri temel paketlere dahildir (%0 komisyon). Üçüncü parti yemek platformları (Yemeksepeti, Trendyol Go, Getir, Migros) opsiyonel ek modül (Add-on) olarak eklenir.',
            },
            {
              q: 'Kurulum ve ürün eşleştirme için teknik destek alabilir miyim?',
              a: 'Elbette. Kurulum ekibimiz WhatsApp ve uzaktan bağlantı ile API tanımlama, ürün eşleştirme ve 80mm yazıcı testlerini sizinle birlikte tamamlar.',
            },
          ],
        }
      : safeLang === 'en'
      ? {
          eyebrow: 'Menu Pro · Integrations Ecosystem',
          heroTitle: 'All your restaurant systems united in Menu Pro',
          heroDesc:
            'Connect Yemeksepeti, Uber Eats (Trendyol Go & Getir), Migros Yemek, courier networks, and payment terminals into one Menu Pro dashboard for uninterrupted operations.',
          primaryCta: 'Start 14-Day Free Trial',
          secondaryCta: 'Request Callback (WhatsApp)',
          directoryTitle: 'Integrations you can use with Menu Pro',
          directoryDesc:
            'Unify your food delivery marketplaces, payment terminals, courier dispatch, and accounting tools in a single operational hub.',
          tabs: [
            { id: 'all' as const, label: 'All' },
            { id: 'delivery' as const, label: 'Delivery Apps' },
            { id: 'courier' as const, label: 'Couriers' },
            { id: 'payment' as const, label: 'Payments & POS' },
            { id: 'accounting' as const, label: 'Accounting & API' },
          ],
          requestActivation: 'Request Activation',
          diagramEyebrow: 'One Hub · Seamless Flow',
          diagramTitle: 'Every restaurant workflow from order to accounting in one POS',
          diagramDesc:
            'Orders from Yemeksepeti, Trendyol Go, Getir, Migros Yemek, and your QR/NFC menu flow directly into Menu Pro POS—triggering 80mm kitchen station tickets, courier handoffs, and daily financial reports.',
          diagramBullets: [
            'Eliminate tablet clutter—accept every marketplace order from one screen',
            'Automatic 80mm thermal ticket routing to kitchen, grill, and drink stations',
            'Manage menu stock availability and pricing centrally across channels',
          ],
          stepsTitle: 'How do you activate integrations?',
          stepsDesc:
            'Pick your channel, connect your restaurant credentials, and start receiving live orders inside Menu Pro.',
          steps: [
            {
              num: '1',
              title: 'Select your platform',
              desc: 'Choose Yemeksepeti, Trendyol Go, Getir, Migros Yemek, or your payment terminal from the Menu Pro integrations directory.',
              uiTitle: 'Integrations Store',
              uiRows: ['Yemeksepeti / Getir', 'Trendyol Go / Migros', 'Payment Terminal'],
              uiAction: '+ Add',
            },
            {
              num: '2',
              title: 'Connect your merchant account',
              desc: 'Enter your API credentials or let our onboarding team link your restaurant through an authorized integrator bridge.',
              uiTitle: 'Account Credentials',
              uiRows: ['Seller / Restaurant ID', '••••••••••••••••'],
              uiAction: 'Save',
            },
            {
              num: '3',
              title: 'Manage every order in Menu Pro',
              desc: 'Incoming orders arrive with instant audio alerts on POS & KDS so your entire daily operation runs from one screen.',
              uiTitle: 'Live Orders',
              uiRows: ['#106 · Yemeksepeti', '#107 · Trendyol Go'],
              uiAction: 'New order received',
            },
          ],
          feesTitle: 'Integration Add-on Fees',
          feesDesc:
            'Each third-party marketplace or payment terminal integration is added optionally to your Menu Pro subscription as an Add-on—you only pay for the channels your restaurant uses.',
          feesCta: 'View Plans & Pricing',
          bannerTitle: 'Manage every delivery order from one screen',
          bannerDesc: 'Let our team help configure the right integration bundle for your restaurant.',
          bannerCta: 'Chat on WhatsApp',
          faqTitle: 'Integrations FAQ',
          faqSubtitle: 'Straightforward answers on setup, menu mapping, and add-on billing.',
          faqs: [
            {
              q: 'Which apps and devices integrate with Menu Pro?',
              a: 'Menu Pro supports delivery marketplaces (Yemeksepeti, Uber Eats / Trendyol Go, Getir Yemek, Migros Yemek, Fuudy), courier networks (RestaJet, HemenYolda), fiscal POS terminals (Ingenico, Beko, Pavo), accounting (Bizim Hesap, e-Invoice), and custom REST API/Webhooks.',
            },
            {
              q: 'How do I connect my Yemeksepeti, Trendyol Go, Getir, and Migros accounts?',
              a: 'Your commercial contracts remain 100% under your restaurant’s name. Once the add-on is enabled, we link your store via API credentials or an authorized Turkish middleware bridge in minutes.',
            },
            {
              q: 'Can I receive orders from multiple delivery apps simultaneously?',
              a: 'Yes. All incoming marketplace orders land in one unified Menu Pro POS & Kitchen KDS queue labeled by channel, replacing multiple counter tablets.',
            },
            {
              q: 'Can I update prices and item availability across platforms?',
              a: 'Once your items are mapped, you can toggle out-of-stock dishes and coordinate menu updates centrally from Menu Pro.',
            },
            {
              q: 'How are integration add-on fees billed?',
              a: 'QR Menu and direct WhatsApp ordering are included with 0% commission. Third-party delivery marketplace integrations are billed as optional monthly or annual add-ons per branch.',
            },
            {
              q: 'Do I get technical support to configure the integration?',
              a: 'Yes—our onboarding specialists assist you over WhatsApp with API setup, menu mapping, and 80mm kitchen printer testing.',
            },
          ],
        }
      : {
          eyebrow: 'Menu Pro · منظومة التكاملات والربط السحابي',
          heroTitle: 'جميع أنظمتك ومنصات التوصيل في Menu Pro بلوحة واحدة',
          heroDesc:
            'تتحد Yemeksepeti و Uber Eats (Trendyol Go و Getir) و Migros Yemek وشبكات المناديب وقنوات الدفع مع Menu Pro في شاشة واحدة لتسير عمليات مطعمك دون انقطاع.',
          primaryCta: 'جرّب 14 يوماً مجاناً',
          secondaryCta: 'دعنا نتصل بك (واتساب)',
          directoryTitle: 'التكاملات التي يمكنك استخدامها مع Menu Pro',
          directoryDesc:
            'اربط تطبيقات توصيل الطعام، أجهزة الدفع، شركات المناديب، وبرامج الفوترة والمحاسبة في نقطة بيع واحدة حسب احتياج مطعمك.',
          tabs: [
            { id: 'all' as const, label: 'الكل' },
            { id: 'delivery' as const, label: 'منصات التوصيل' },
            { id: 'courier' as const, label: 'المناديب والتوصيل' },
            { id: 'payment' as const, label: 'أجهزة الدفع POS' },
            { id: 'accounting' as const, label: 'المحاسبة و API' },
          ],
          requestActivation: 'اطلب تفعيل الربط',
          diagramEyebrow: 'مركز واحد · تدفّق لحظي بدون انقطاع',
          diagramTitle: 'جميع عمليات المطعم من الطلب إلى المحاسبة في نقطة بيع واحدة',
          diagramDesc:
            'تصل طلبات Yemeksepeti و Uber Eats (Trendyol Go و Getir) و Migros Yemek ومنيو الـ QR إلى شاشة كاشير واحدة في Menu Pro، ثم تُوجَّه تلقائياً لطابعات المطبخ 80mm، وشبكات المناديب، وتقارير المحاسبة والفوترة.',
          diagramBullets: [
            'استغنِ عن تكدّس الأجهزة اللوحية واقبل كل الطلبات من شاشة واحدة',
            'توجيه تلقائي لفواتير الأقسام (المطبخ، المشاوي، العصائر) على طابعات 80mm',
            'متابعة توفر الأصناف وتحديث الأسعار والتقارير المالية من مكان واحد',
          ],
          stepsTitle: 'كيف يمكن تمكين التكاملات في مطعمك؟',
          stepsDesc:
            'اختر التكامل المطلوب كإضافة لباقتك، أدخل بيانات الربط أو اطلب التفعيل من فريقنا، وابدأ باستقبال الطلبات فوراً.',
          steps: [
            {
              num: '1',
              title: 'اختر المنصة التي تستخدمها',
              desc: 'من قائمة التكاملات اختر منصة توصيل الطعام (Yemeksepeti، Trendyol Go، Getir، Migros) أو جهاز الدفع المستخدم في مطعمك.',
              uiTitle: 'متجر التكاملات',
              uiRows: ['Yemeksepeti / Getir', 'Trendyol Go / Migros', 'أجهزة الدفع POS'],
              uiAction: '+ إضافة',
            },
            {
              num: '2',
              title: 'اربط حساب مطعمك',
              desc: 'يبقى العقد باسم مطعمك بالكامل؛ فقط أدخل مفاتيح الـ API أو دع فريقنا ينفّذ الربط عبر الوسيط المعتمد خلال دقائق.',
              uiTitle: 'بيانات الربط والفرع',
              uiRows: ['Seller / Restaurant ID', '••••••••••••••••'],
              uiAction: 'حفظ وتفعيل',
            },
            {
              num: '3',
              title: 'أدِر جميع الطلبات من Menu Pro',
              desc: 'تصل الطلبات الجديدة مع تنبيه صوتي مباشر إلى شاشة الكاشير والمطبخ لتدير يومك بالكامل من شاشة واحدة.',
              uiTitle: 'الطلبات المباشرة',
              uiRows: ['#106 · Yemeksepeti', '#107 · Trendyol Go'],
              uiAction: 'تم استلام طلب جديد',
            },
          ],
          feesTitle: 'رسوم الدمج والاشتراكات الإضافية (Add-ons)',
          feesDesc:
            'يُضاف كل تكامل خارجي بشكل اختياري كـ «اشتراك إضافي» فوق باقة Menu Pro الخاصة بمطعمك، بحيث تدفع فقط مقابل المنصات التي تحتاجها فعلياً.',
          feesCta: 'استعراض الأسعار والباقات',
          bannerTitle: 'أدِر جميع طلبات مطعمك بسهولة من شاشة واحدة',
          bannerDesc: 'تواصل معنا عبر واتساب لنجهّز معك باقة الربط المناسبة لمطعمك وفروعك.',
          bannerCta: 'دعنا نتصل بك الآن',
          faqTitle: 'الأسئلة المتكررة حول التكاملات',
          faqSubtitle: 'إجابات واضحة حول آلية الربط، تعدد المنصات، ورسوم الإضافة.',
          faqs: [
            {
              q: 'مع أي تطبيقات وأجهزة يتكامل Menu Pro؟',
              a: 'يدعم الربط مع أشهر منصات توصيل الطعام في تركيا (Yemeksepeti، Uber Eats / Trendyol Go، Getir Yemek، Migros Yemek، Fuudy)، بالإضافة إلى خدمات المناديب (RestaJet، HemenYolda)، أجهزة الدفع (Ingenico، Beko، Pavo)، وبرامج المحاسبة والفوترة الإلكترونية (Bizim Hesap، e-Fatura) وواجهة API.',
            },
            {
              q: 'كيف أربط حساباتي في Yemeksepeti و Trendyol Go و Getir و Migros بـ Menu Pro؟',
              a: 'يبقى عقدك وأرباحك 100% باسم مطعمك لدى هذه المنصات. بعد تفعيل الإضافة، نقوم بربط متجرك عبر مفاتيح الـ API أو عبر وسيط التكامل التركي المعتمد وتبدأ الطلبات بالوصول تلقائياً خلال دقائق.',
            },
            {
              q: 'هل يمكنني استقبال الطلبات من عدة منصات توصيل في نفس الوقت؟',
              a: 'نعم، بدلاً من وجود 4 أجهزة لوحية على الكاشير، تصل طلبات كل المنصات إلى شاشة Menu Pro POS وشاشة المطبخ KDS مع علامة واضحة لكل منصة وتنبيه صوتي فوري.',
            },
            {
              q: 'هل يمكنني تحديث توفر الأصناف والأسعار من مكان واحد؟',
              a: 'نعم، بعد ربط الأصناف (Menu Mapping) يمكنك متابعة الأصناف المتوفرة وإيقاف الصنف المنتهي وتنسيق تحديثات المنيو والأسعار بسهولة.',
            },
            {
              q: 'هل رسوم التكامل مشمولة في الباقة الأساسية أم كاشتراك إضافي؟',
              a: 'منيو الـ QR وطلبات الواتساب المباشرة مشمولة داخل الباقات الأساسية بعمولة 0%. أما ربط منصات التوصيل الخارجية (Yemeksepeti، Trendyol، Getir، Migros) فيُفعَّل كاشتراك إضافي اختياري (Add-on) حسب القنوات التي تختارها.',
            },
            {
              q: 'هل أحصل على دعم فني لتهيئة الربط ومطابقة المنيو؟',
              a: 'بالتأكيد — فريقنا يرافقك خطوة بخطوة عبر واتساب في ربط الحسابات، مطابقة الأصناف، وتجربة الطباعة الحرارية 80mm حتى يصبح مطعمك جاهزاً بالكامل.',
            },
          ],
        };

  const getIntegrationWhatsAppUrl = (partnerName?: string) => {
    const msg = partnerName
      ? `مرحباً فريق Menu Pro 👋\nأرغب في تفعيل إضافة التكامل (${partnerName}) لحساب مطعمي ومعرفة تفاصيل الاشتراك الإضافي.`
      : `مرحباً فريق Menu Pro 👋\nأرغب في الاستفسار عن تفعيل تكاملات منصات التوصيل (Yemeksepeti · Trendyol Go · Getir · Migros) لمطعمي.`;
    return `https://wa.me/905550000000?text=${encodeURIComponent(msg)}`;
  };

  // Pick 8 iconic partners for the orbital ecosystem wheel in the hero
  const orbitalPartners = INTEGRATIONS_CATALOG.slice(0, 8);
  const orbitalAngles = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="w-full min-h-screen bg-white text-slate-900 overflow-x-hidden selection:bg-[#5A2D82] selection:text-white antialiased font-cairo"
    >
      {/* ===================================================================== */}
      {/* 1. ROYAL PURPLE INTEGRATIONS HERO + ORBITAL ECOSYSTEM WHEEL           */}
      {/* ===================================================================== */}
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#23103b] via-[#3e1c68] to-[#1e1b4b] text-white pt-10 pb-20 sm:pt-16 sm:pb-24">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 600"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-85"
        >
          <defs>
            <linearGradient id="intHeroGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#5A2D82" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,450 C360,340 780,530 1440,360 L1440,600 L0,600 Z"
            fill="url(#intHeroGold)"
          />
        </svg>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Editorial Copy (6 cols) */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs sm:text-sm font-bold text-amber-300 tracking-wide">
                {copy.eyebrow}
              </p>

              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.18] tracking-tight text-balance">
                {copy.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-indigo-100/90 leading-relaxed max-w-xl">
                {copy.heroDesc}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onOpenRegisterModal}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm px-7 py-3.5 rounded-xl shadow-xl shadow-black/25 transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>{copy.primaryCta}</span>
                  <DirectionArrow className="w-4 h-4" />
                </button>

                <a
                  href={getIntegrationWhatsAppUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-white/10 hover:bg-white/18 text-white border border-white/25 font-bold text-sm px-6 py-3.5 rounded-xl backdrop-blur-sm transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <MessageSquare className="w-4 h-4 text-amber-300" />
                  <span>{copy.secondaryCta}</span>
                </a>
              </div>
            </div>

            {/* Orbital Ecosystem Wheel (6 cols — inspired by Adisyo's integrations hero in Menu Pro colors) */}
            <div className="lg:col-span-6 flex items-center justify-center py-4">
              <div className="relative w-[300px] h-[300px] sm:w-[370px] sm:h-[370px] flex items-center justify-center">
                {/* Outer & Inner Concentric Orbital Rings */}
                <div className="absolute inset-4 rounded-full border border-white/15 bg-white/[0.03]" />
                <div className="absolute inset-16 rounded-full border border-amber-300/20 bg-white/[0.04]" />

                {/* Center Menu Pro Brand Hub */}
                <div className="relative z-10 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white text-[#3a1858] shadow-2xl shadow-black/40 border-4 border-amber-300/60 flex flex-col items-center justify-center gap-1">
                  <MenuProBrandMark size={40} />
                  <span className="font-display text-xs sm:text-sm font-extrabold tracking-tight text-[#3a1858]">
                    Menu Pro
                  </span>
                </div>

                {/* 8 Partner Emblems Positioned Cleanly Around the Ring */}
                {orbitalPartners.map((partner, idx) => {
                  const angleRad = ((orbitalAngles[idx] - 90) * Math.PI) / 180;
                  const radiusPct = 42;
                  const xPct = 50 + radiusPct * Math.cos(angleRad);
                  const yPct = 50 + radiusPct * Math.sin(angleRad);
                  return (
                    <div
                      key={partner.id}
                      style={{ left: `${xPct}%`, top: `${yPct}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-transform duration-200 hover:scale-110"
                      title={partner.name[safeLang]}
                    >
                      <div className="p-1 rounded-full bg-white/15 backdrop-blur-md shadow-lg">
                        <PartnerEmblemCircle partner={partner} size="sm" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Smooth White Wave Horizon */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 64"
          preserveAspectRatio="none"
          className="absolute bottom-[-1px] inset-x-0 w-full h-10 sm:h-12 pointer-events-none select-none"
        >
          <path d="M0,32 C380,74 1060,-8 1440,36 L1440,64 L0,64 Z" fill="#ffffff" />
        </svg>
      </section>

      {/* ===================================================================== */}
      {/* 2. FILTERABLE 2-COLUMN INTEGRATIONS DIRECTORY                         */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-24 bg-white border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
              {copy.directoryTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {copy.directoryDesc}
            </p>
          </div>

          {/* Interactive Category Filter Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 bg-[#f7f7fb] border border-slate-200/80 p-1.5 rounded-2xl w-fit mx-auto">
            {copy.tabs.map((tab) => {
              const isActive = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#5A2D82] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#5A2D82] hover:bg-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Clean 2-Column Partner Directory Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8 pt-2">
            {filteredIntegrations.map((partner) => (
              <div
                key={partner.id}
                className="flex items-start gap-5 p-5 rounded-3xl bg-[#fafafc] border border-slate-200/80 hover:border-[#5A2D82]/35 transition-colors"
              >
                <div className="w-20 h-20 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                  <PartnerEmblemCircle partner={partner} size="sm" />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="space-y-0.5">
                    <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                      {partner.name[safeLang]}
                    </h3>
                    <p className="text-[11px] font-semibold text-[#d97706]">
                      {partner.badgeNote[safeLang]}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {partner.description[safeLang]}
                  </p>

                  <div className="pt-1">
                    <a
                      href={getIntegrationWhatsAppUrl(partner.name[safeLang])}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A2D82] hover:text-[#3a1858] transition-colors"
                    >
                      <span>{copy.requestActivation}</span>
                      <DirectionArrow className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. UNIFIED OPERATIONS FLOW DIAGRAM (ORDER -> POS -> KITCHEN/FINANCE)  */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-24 bg-[#f7f7fb] border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-bold text-[#d97706] tracking-wide">
                {copy.diagramEyebrow}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
                {copy.diagramTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {copy.diagramDesc}
              </p>

              <ul className="space-y-3 pt-2">
                {copy.diagramBullets.map((b, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-slate-800"
                  >
                    <Check className="w-4 h-4 text-[#5A2D82] shrink-0 mt-0.5 stroke-[2.5]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Clean Architectural Hub-and-Spoke Flow Diagram */}
            <div className="lg:col-span-7">
              <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-center">
                  {/* Column A: Order Sources */}
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-[#fafafc] border border-slate-200/80 space-y-2">
                      <p className="text-[11px] font-bold text-[#5A2D82]">
                        {safeLang === 'tr'
                          ? 'Yemek Platformları'
                          : safeLang === 'en'
                          ? 'Delivery Marketplaces'
                          : 'منصات التوصيل'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-700">
                        <span>Yemeksepeti</span>
                        <span className="text-slate-300">·</span>
                        <span>Trendyol Go</span>
                        <span className="text-slate-300">·</span>
                        <span>Getir</span>
                        <span className="text-slate-300">·</span>
                        <span>Migros</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#fafafc] border border-slate-200/80 flex items-center gap-3">
                      <QrCode className="w-5 h-5 text-[#d97706] shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {safeLang === 'tr'
                            ? 'QR & NFC Dijital Menü'
                            : safeLang === 'en'
                            ? 'QR & NFC Menu'
                            : 'منيو QR وبطاقات NFC'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {safeLang === 'tr'
                            ? 'Masa ve doğrudan sipariş'
                            : safeLang === 'en'
                            ? 'Table & direct orders'
                            : 'طلبات الطاولة والمباشر'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Column B: Central Menu Pro Hub */}
                  <div className="flex flex-col items-center justify-center">
                    <div className="w-full rounded-3xl bg-gradient-to-br from-[#3a1858] via-[#5A2D82] to-[#312e81] text-white p-6 text-center space-y-3 shadow-lg">
                      <div className="mx-auto w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
                        <MenuProBrandMark size={30} inverted />
                      </div>
                      <div>
                        <p className="font-display text-base font-extrabold">Menu Pro POS</p>
                        <p className="text-[11px] text-amber-200 mt-0.5">
                          {safeLang === 'tr'
                            ? 'Tek Merkezli Kontrol'
                            : safeLang === 'en'
                            ? 'Central Operations Hub'
                            : 'لوحة التشغيل الموحّدة'}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-white/15 text-[11px] text-indigo-100/90 space-y-1">
                        <p className="tabular-nums font-bold">#108 · #109 · #110</p>
                        <p>
                          {safeLang === 'tr'
                            ? 'Anlık Onay & Senkron'
                            : safeLang === 'en'
                            ? 'Live Sync & Alerts'
                            : 'تنبيه صوتي وتزامن لحظي'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Column C: Automated Outputs */}
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-slate-200/80 flex items-center gap-3">
                      <Printer className="w-4 h-4 text-[#5A2D82] shrink-0" />
                      <span className="text-xs font-bold text-slate-800">
                        {safeLang === 'tr'
                          ? 'Mutfak KDS & 80mm Fiş'
                          : safeLang === 'en'
                          ? 'Kitchen KDS & 80mm Print'
                          : 'المطبخ KDS وطابعات 80mm'}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-slate-200/80 flex items-center gap-3">
                      <Truck className="w-4 h-4 text-[#5A2D82] shrink-0" />
                      <span className="text-xs font-bold text-slate-800">
                        {safeLang === 'tr'
                          ? 'Paket Servis & Kurye'
                          : safeLang === 'en'
                          ? 'Courier Dispatch'
                          : 'التوصيل والمناديب'}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-slate-200/80 flex items-center gap-3">
                      <CreditCard className="w-4 h-4 text-[#5A2D82] shrink-0" />
                      <span className="text-xs font-bold text-slate-800">
                        {safeLang === 'tr'
                          ? 'Ödeme & Yazar Kasa'
                          : safeLang === 'en'
                          ? 'Payment & POS Terminals'
                          : 'الدفع والكاشير المالي'}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-slate-200/80 flex items-center gap-3">
                      <BarChart3 className="w-4 h-4 text-[#5A2D82] shrink-0" />
                      <span className="text-xs font-bold text-slate-800">
                        {safeLang === 'tr'
                          ? 'Muhasebe & e-Fatura'
                          : safeLang === 'en'
                          ? 'Accounting & e-Invoice'
                          : 'المحاسبة والفاتورة الإلكترونية'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. 3-STEP INTEGRATION ACTIVATION FLOW                                 */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-24 bg-white border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
              {copy.stepsTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600">{copy.stepsDesc}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {copy.steps.map((step, idx) => (
              <div
                key={step.num}
                className="bg-[#fafafc] border border-slate-200/80 rounded-3xl p-6 flex flex-col justify-between gap-6"
              >
                {/* Clean Miniature UI Illustration */}
                <div className="relative bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="w-7 h-7 rounded-full bg-[#5A2D82] text-white text-xs font-extrabold flex items-center justify-center tabular-nums">
                      {step.num}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">{step.uiTitle}</span>
                  </div>

                  <div className="space-y-1.5">
                    {step.uiRows.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-between"
                      >
                        <span>{row}</span>
                        {idx === 0 && rIdx === 0 && (
                          <Layers className="w-3.5 h-3.5 text-[#5A2D82]" />
                        )}
                        {idx === 1 && rIdx === 0 && (
                          <KeyRound className="w-3.5 h-3.5 text-[#d97706]" />
                        )}
                        {idx === 2 && rIdx === 0 && (
                          <BellRing className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <span
                      className={`text-[11px] font-bold px-3 py-1 rounded-lg ${
                        idx === 2
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#5A2D82] text-white'
                      }`}
                    >
                      {step.uiAction}
                    </span>
                  </div>
                </div>

                {/* Step Title & Description */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#d97706]">
                    {safeLang === 'tr'
                      ? `Adım ${step.num}`
                      : safeLang === 'en'
                      ? `Step ${step.num}`
                      : `الخطوة ${step.num}`}
                  </p>
                  <h3 className="font-display text-lg font-extrabold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. INTEGRATION ADD-ON FEES + EXECUTIVE BANNER                         */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-20 bg-[#f7f7fb] border-b border-slate-200/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A2D82]">
              <ShieldCheck className="w-4 h-4 text-[#d97706]" />
              <span>
                {safeLang === 'tr'
                  ? 'Esnek Ek Modül Yapısı'
                  : safeLang === 'en'
                  ? 'Flexible Add-on Structure'
                  : 'نظام إضافات مرن'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {copy.feesTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{copy.feesDesc}</p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  onNavigate('landing');
                  setTimeout(() => {
                    const el = document.getElementById('pricing');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }, 180);
                }}
                className="bg-[#5A2D82] hover:bg-[#4a226d] text-white font-bold text-sm px-7 py-3.5 rounded-xl shadow-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{copy.feesCta}</span>
                <DirectionArrow className="w-4 h-4 text-amber-300" />
              </button>
            </div>
          </div>

          {/* Royal Purple Callback Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2b1246] via-[#5A2D82] to-[#312e81] text-white px-6 py-10 sm:px-12 sm:py-12 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl relative z-10">
              <h3 className="font-display text-xl sm:text-2xl font-extrabold">
                {copy.bannerTitle}
              </h3>
              <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
                {copy.bannerDesc}
              </p>
            </div>
            <a
              href={getIntegrationWhatsAppUrl()}
              target="_blank"
              rel="noreferrer"
              className="relative z-10 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm px-6 py-3.5 rounded-xl shadow-lg transition-colors inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{copy.bannerCta}</span>
            </a>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. INTEGRATIONS FAQ ACCORDION                                         */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-24 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2.5">
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {copy.faqTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600">{copy.faqSubtitle}</p>
          </div>

          <div className="bg-[#fafafc] border border-slate-200/80 rounded-3xl divide-y divide-slate-200/80 overflow-hidden">
            {copy.faqs.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-6 py-5 flex items-center justify-between gap-4 text-start hover:bg-white transition-colors cursor-pointer"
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
      {/* 7. CONSISTENT QUIET FOOTER                                            */}
      {/* ===================================================================== */}
      <footer className="bg-[#190d2e] text-white py-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-indigo-200/80">
          <div className="flex items-center gap-2.5">
            <MenuProBrandMark inverted size={28} />
            <span className="font-display font-bold text-white text-sm">
              {siteSettings.brandName || 'Menu Pro'}
            </span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span>{landingT.footerRights}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {safeLang === 'tr' ? 'Ana Sayfa' : safeLang === 'en' ? 'Home' : 'الرئيسية'}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalModalTab('privacy')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {landingT.footerPrivacy}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalModalTab('terms')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {landingT.footerTerms}
            </button>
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
