import { AppLanguage } from '../types';

export type IntegrationCategory = 'delivery' | 'courier' | 'payment' | 'accounting';

export interface IntegrationPartner {
  id: string;
  category: IntegrationCategory;
  bgColor: string;
  textColor: string;
  borderColor?: string;
  logoPrimary: string;
  logoSecondary?: string;
  logoStyle?: 'italic' | 'bold' | 'mono' | 'stacked';
  featuredOnHome: boolean;
  name: Record<AppLanguage, string>;
  description: Record<AppLanguage, string>;
  badgeNote: Record<AppLanguage, string>;
}

export const INTEGRATIONS_CATALOG: IntegrationPartner[] = [
  {
    id: 'yemeksepeti',
    category: 'delivery',
    bgColor: '#FA0050',
    textColor: '#FFFFFF',
    logoPrimary: 'Yemeksepeti',
    logoStyle: 'italic',
    featuredOnHome: true,
    name: {
      ar: 'Yemeksepeti (يمك سبتي)',
      tr: 'Yemeksepeti',
      en: 'Yemeksepeti',
    },
    description: {
      ar: 'استقبل طلبات Yemeksepeti مباشرة على شاشة الكاشير والمطبخ في Menu Pro، وأدِر حالات التحضير والتسليم والأسعار تلقائياً دون أجهزة لوحية إضافية.',
      tr: 'Yemeksepeti siparişlerini doğrudan Menu Pro kasa ve mutfak ekranına aktarın; hazırlama, kurye ve menü durumlarını tek panelden yönetin.',
      en: 'Receive Yemeksepeti orders directly on your Menu Pro POS and kitchen display, syncing preparation status and menu availability in real time.',
    },
    badgeNote: {
      ar: 'منصة توصيل · اشتراك إضافي',
      tr: 'Yemek Platformu · Ek Modül',
      en: 'Delivery Platform · Add-on',
    },
  },
  {
    id: 'ubereats-trendyol',
    category: 'delivery',
    bgColor: '#06C167',
    textColor: '#0A1F14',
    logoPrimary: 'Uber Eats',
    logoSecondary: 'trendyol go',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'Uber Eats (Trendyol Go)',
      tr: 'Uber Eats (Trendyol Go)',
      en: 'Uber Eats (Trendyol Go)',
    },
    description: {
      ar: 'استلم طلبات Trendyol Go و Uber Eats تلقائياً داخل نقطة البيع، وحدّث حالات الطلب والمنتجات المتوفرة والأسعار مباشرة من لوحة Menu Pro.',
      tr: 'Trendyol Go ve Uber Eats siparişlerini anında POS ekranınıza alın; sipariş onaylama, ürün stok ve fiyat güncellemelerini tek merkezden yönetin.',
      en: 'Sync Trendyol Go and Uber Eats orders automatically into Menu Pro POS with centralized item availability, price updates, and order lifecycle control.',
    },
    badgeNote: {
      ar: 'منصة توصيل · اشتراك إضافي',
      tr: 'Yemek Platformu · Ek Modül',
      en: 'Delivery Platform · Add-on',
    },
  },
  {
    id: 'getir',
    category: 'delivery',
    bgColor: '#5D3EBC',
    textColor: '#FFD300',
    logoPrimary: 'getir',
    logoStyle: 'bold',
    featuredOnHome: true,
    name: {
      ar: 'Getir Yemek (غيتير يمك)',
      tr: 'Getir Yemek',
      en: 'Getir Yemek',
    },
    description: {
      ar: 'ربط فوري لطلبات Getir Yemek مع تنبيه صوتي وطباعة حرارية تلقائية لأقسام المطبخ، مع تحديث حالة القبول والتجهيز والتسليم للمندوب بنقرة واحدة.',
      tr: 'Getir Yemek siparişlerini sesli uyarı ve 80mm mutfak fişi ile anında karşılayın; onay, hazırlık ve teslim adımlarını tek tıkla bildirin.',
      en: 'Route Getir Yemek orders straight to POS and 80mm kitchen printers with one-click verify, prepare, and courier handover updates.',
    },
    badgeNote: {
      ar: 'منصة توصيل · اشتراك إضافي',
      tr: 'Yemek Platformu · Ek Modül',
      en: 'Delivery Platform · Add-on',
    },
  },
  {
    id: 'migros-yemek',
    category: 'delivery',
    bgColor: '#F37021',
    textColor: '#FFFFFF',
    logoPrimary: 'MIGROS',
    logoSecondary: 'yemek',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'Migros Yemek (ميغروس يمك)',
      tr: 'Migros Yemek',
      en: 'Migros Yemek',
    },
    description: {
      ar: 'تتبع طلبات Migros Yemek داخل شاشة موحّدة وأدِر توفر الأطباق وإغلاق/فتح الفرع وتحديث الأسعار مباشرة من Menu Pro.',
      tr: 'Migros Yemek siparişlerini tek ekranda toplayın; şube açık/kapalı durumu, menü ve fiyat değişikliklerini Menu Pro üzerinden yönetin.',
      en: 'Manage incoming Migros Yemek orders in one unified screen with real-time branch open/close control and menu synchronization.',
    },
    badgeNote: {
      ar: 'منصة توصيل · اشتراك إضافي',
      tr: 'Yemek Platformu · Ek Modül',
      en: 'Delivery Platform · Add-on',
    },
  },
  {
    id: 'fuudy',
    category: 'delivery',
    bgColor: '#6B7280',
    textColor: '#FFFFFF',
    logoPrimary: 'Fuudy',
    logoStyle: 'italic',
    featuredOnHome: true,
    name: {
      ar: 'Fuudy (فودي)',
      tr: 'Fuudy',
      en: 'Fuudy',
    },
    description: {
      ar: 'نقل تلقائي لطلبات الطعام المختارة من Fuudy إلى Menu Pro مع عرض تفاصيل العميل والعنوان وتتبع مراحل التحضير والتسليم بسهولة.',
      tr: 'Fuudy siparişlerini otomatik olarak Menu Pro kasa ekranına aktarın; müşteri detaylarını ve teslimat aşamalarını kolayca takip edin.',
      en: 'Automatically transfer curated Fuudy orders into Menu Pro with full customer notes and smooth dispatch tracking.',
    },
    badgeNote: {
      ar: 'منصة توصيل · اشتراك إضافي',
      tr: 'Yemek Platformu · Ek Modül',
      en: 'Delivery Platform · Add-on',
    },
  },
  {
    id: 'whatsapp-ordering',
    category: 'delivery',
    bgColor: '#25D366',
    textColor: '#FFFFFF',
    logoPrimary: 'WhatsApp',
    logoSecondary: 'Orders',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'طلبات وإشعارات واتساب المباشرة',
      tr: 'WhatsApp Sipariş & Bildirim',
      en: 'Direct WhatsApp Ordering',
    },
    description: {
      ar: 'استقبل طلبات التوصيل مباشرة من منيو مطعمك إلى واتساب والكاشير مع إرسال إشعارات حالة الطلب للعميل وحفظ جهة الاتصال vCard.',
      tr: 'QR menünüzden gelen paket siparişlerini WhatsApp ve kasaya anında aktarın; müşteriye hazırlık bildirimleri gönderin.',
      en: 'Receive commission-free orders directly from your QR menu into WhatsApp and POS with instant status updates for guests.',
    },
    badgeNote: {
      ar: 'مضمّن في المنصة · 0% عمولة',
      tr: 'Sistemde Dahil · %0 Komisyon',
      en: 'Included · 0% Commission',
    },
  },
  {
    id: 'bizim-hesap',
    category: 'accounting',
    bgColor: '#164E46',
    textColor: '#FFFFFF',
    logoPrimary: 'bizim',
    logoSecondary: 'hesap',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'Bizim Hesap (المحاسبة والفوترة)',
      tr: 'Bizim Hesap',
      en: 'Bizim Hesap Accounting',
    },
    description: {
      ar: 'مزامنة تلقائية لفواتير المبيعات والإيرادات من Menu Pro إلى نظام المحاسبة Bizim Hesap لضمان دقة السجلات المالية ومطابقة الصندوق.',
      tr: 'Menu Pro satış ve kasa hareketlerini Bizim Hesap ön muhasebe sistemine otomatik aktarın; finansal kayıtları hatasız senkronize edin.',
      en: 'Sync daily POS sales and receipts from Menu Pro into Bizim Hesap for accurate bookkeeping and automated cash reconciliation.',
    },
    badgeNote: {
      ar: 'محاسبة وفوترة · اشتراك إضافي',
      tr: 'Ön Muhasebe · Ek Modül',
      en: 'Accounting · Add-on',
    },
  },
  {
    id: 'restajet',
    category: 'courier',
    bgColor: '#F3F4F6',
    textColor: '#1E293B',
    borderColor: '#E2E8F0',
    logoPrimary: 'Resta',
    logoSecondary: 'Jet',
    logoStyle: 'bold',
    featuredOnHome: true,
    name: {
      ar: 'RestaJet (ريستا جيت)',
      tr: 'RestaJet',
      en: 'RestaJet',
    },
    description: {
      ar: 'ربط طلبات التوصيل وإدارة المناديب من RestaJet مباشرة مع شاشة المطبخ والكاشير لتسريع التجهيز وتتبع توصيل الطلبات.',
      tr: 'RestaJet üzerinden gelen paket siparişlerini anında kasa ve kurye ekranına aktarın; teslimat süreçlerini hızlandırın.',
      en: 'Route RestaJet online delivery orders straight into Menu Pro POS to coordinate kitchen prep and courier pickup seamlessly.',
    },
    badgeNote: {
      ar: 'توصيل ومناديب · اشتراك إضافي',
      tr: 'Kurye & Paket · Ek Modül',
      en: 'Courier & Delivery · Add-on',
    },
  },
  {
    id: 'jet-paket',
    category: 'courier',
    bgColor: '#FEF3C7',
    textColor: '#92400E',
    borderColor: '#FDE68A',
    logoPrimary: 'PAKET',
    logoSecondary: 'SERVİSİ',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'Jet Paket Servisi (شركات المناديب)',
      tr: 'Jet Paket Servisi',
      en: 'Jet Delivery Dispatch',
    },
    description: {
      ar: 'إرسال طلبات التوصيل الجاهزة تلقائياً إلى أقرب مندوب مع عرض حالة الاستلام والتوصيل لحظياً داخل لوحة Menu Pro.',
      tr: 'Hazır paket siparişlerini tek tıkla kurye ağına iletin; kurye atama ve teslimat durumunu canlı olarak takip edin.',
      en: 'Dispatch ready delivery orders automatically to courier fleets while tracking pickup and drop-off status live.',
    },
    badgeNote: {
      ar: 'توصيل ومناديب · اشتراك إضافي',
      tr: 'Kurye Ağı · Ek Modül',
      en: 'Courier Fleet · Add-on',
    },
  },
  {
    id: 'hemenyolda',
    category: 'courier',
    bgColor: '#374151',
    textColor: '#FFFFFF',
    logoPrimary: 'hemenyolda',
    logoStyle: 'mono',
    featuredOnHome: true,
    name: {
      ar: 'HemenYolda (تتبع التوصيل المباشر)',
      tr: 'HemenYolda',
      en: 'HemenYolda Courier',
    },
    description: {
      ar: 'تكامل كامل لمتابعة طلبات التوصيل وتوجيه السائقين وتزويد العملاء بتحديثات فورية عن حالة طلبهم حتى الوصول.',
      tr: 'HemenYolda entegrasyonu ile kurye rotalarını ve paket teslimat aşamalarını canlı izleyin, müşterilere anlık bilgi sunun.',
      en: 'Full courier tracking integration providing live dispatch visibility and real-time delivery updates for customers.',
    },
    badgeNote: {
      ar: 'توصيل ومناديب · اشتراك إضافي',
      tr: 'Kurye Takip · Ek Modül',
      en: 'Courier Tracking · Add-on',
    },
  },
  {
    id: 'e-fatura',
    category: 'accounting',
    bgColor: '#0EA5A4',
    textColor: '#FFFFFF',
    logoPrimary: 'e-Fatura',
    logoSecondary: 'e-Arşiv',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'الفاتورة الإلكترونية والأرشيف الإلكتروني',
      tr: 'e-Fatura & e-Arşiv',
      en: 'e-Invoice & e-Archive',
    },
    description: {
      ar: 'إصدار الفواتير الإلكترونية (e-Fatura / e-Arşiv) مباشرة من Menu Pro وإرسالها للعميل مع تقليل الأخطاء اليدوية وتوفير الورق.',
      tr: 'Menu Pro üzerinden tek tıkla e-Fatura ve e-Arşiv belgeleri oluşturun; kağıt maliyetini azaltın ve muhasebe akışını hızlandırın.',
      en: 'Generate compliant digital e-Invoices and e-Archive receipts directly from Menu Pro POS while eliminating manual entry.',
    },
    badgeNote: {
      ar: 'فوترة إلكترونية · اشتراك إضافي',
      tr: 'Dijital Fatura · Ek Modül',
      en: 'Digital Invoicing · Add-on',
    },
  },
  {
    id: 'ingenico',
    category: 'payment',
    bgColor: '#F1F5F9',
    textColor: '#0F172A',
    borderColor: '#CBD5E1',
    logoPrimary: 'ingenico',
    logoStyle: 'mono',
    featuredOnHome: true,
    name: {
      ar: 'أجهزة الدفع Ingenico (ÖKC POS)',
      tr: 'Ingenico ÖKC & POS',
      en: 'Ingenico Payment Terminals',
    },
    description: {
      ar: 'نقل مبلغ الفاتورة تلقائياً من كاشير Menu Pro إلى جهاز الدفع Ingenico عبر GMP3 لتسريع التحصيل ومنع أخطاء إدخال المبالغ.',
      tr: 'Menu Pro adisyon tutarlarını GMP3 üzerinden doğrudan Ingenico yazar kasa POS cihazına aktarın, hatalı tutar girişini bitirin.',
      en: 'Push order totals directly from Menu Pro POS to Ingenico payment terminals via GMP3 for faster, error-free checkout.',
    },
    badgeNote: {
      ar: 'أجهزة الدفع · اشتراك إضافي',
      tr: 'Ödeme Cihazı · Ek Modül',
      en: 'Payment Terminal · Add-on',
    },
  },
  {
    id: 'beko-pos',
    category: 'payment',
    bgColor: '#1D4ED8',
    textColor: '#FFFFFF',
    logoPrimary: 'BEKO',
    logoSecondary: 'POS',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'أجهزة الدفع Beko & Pavo',
      tr: 'Beko & Pavo Yazar Kasa',
      en: 'Beko & Pavo POS Devices',
    },
    description: {
      ar: 'توصيل مباشر مع أجهزة الدفع Beko و Pavo لإغلاق الطاولات ومعالجة الدفع بالبطاقة وإصدار الإيصال المالي في ثوانٍ.',
      tr: 'Beko ve Pavo yazar kasa cihazlarıyla tam uyumlu ödeme akışı; masa kapama ve kart tahsilatlarını saniyeler içinde tamamlayın.',
      en: 'Seamless integration with Beko and Pavo fiscal POS terminals to settle tables and complete card payments in seconds.',
    },
    badgeNote: {
      ar: 'أجهزة الدفع · اشتراك إضافي',
      tr: 'Ödeme Cihazı · Ek Modül',
      en: 'Payment Terminal · Add-on',
    },
  },
  {
    id: 'webhook-api',
    category: 'accounting',
    bgColor: '#5A2D82',
    textColor: '#FCD34D',
    logoPrimary: 'API',
    logoSecondary: 'Webhook',
    logoStyle: 'stacked',
    featuredOnHome: true,
    name: {
      ar: 'واجهة برمجة التطبيقات (REST API & Webhooks)',
      tr: 'Veri Aktarımı & REST API',
      en: 'Data Sync & REST API',
    },
    description: {
      ar: 'ربط مخصّص مع أنظمة ERP أو برامج المحاسبة أو وسطاء الدمج (مثل PosEntegra) لتدفق الطلبات والبيانات لحظياً وبأمان كامل.',
      tr: 'ERP, muhasebe yazılımları veya PosEntegra gibi ara katman servisleriyle gerçek zamanlı Webhook ve REST API bağlantısı kurun.',
      en: 'Connect external ERP, accounting tools, or certified middleware like PosEntegra via secure real-time REST APIs and webhooks.',
    },
    badgeNote: {
      ar: 'للمطوّرين والشركات · مخصّص',
      tr: 'Geliştirici & ERP · Özel',
      en: 'Developers & ERP · Custom',
    },
  },
];
