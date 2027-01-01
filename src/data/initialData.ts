import { Category, MenuItem, Order, Driver, WaiterCall, SaaSTenant, SiteSettings, SubscriptionPlan, AddOn, Invoice, SpecialOffer, CustomerReview, ServiceRequest } from '../types';
import { DEFAULT_10_SOCIAL_DESIGNS } from './socialMediaDesigns';
import { tacCategories, tacMenuItems } from './tacMenuData';

export const initialSiteSettings: SiteSettings = {
  brandName: 'Menu Pro',
  brandSubtitle: 'المنظومة الرقمية السحابية لإدارة المطاعم ونقاط البيع الذكية',
  logoEmoji: '🍽️',
  currency: '₺',
  currentPlan: 'pro',
  address: '',
  googleMapsUrl: '',
  phone: '',
  deliveryPhone: '',
  whatsappNumber: '',
  customDomain: '',
  workingHours: '',
  wifiName: '',
  wifiPassword: '',
  instagram: '',
  facebook: '',
  tiktok: '',
  snapchat: '',
  totalTables: 20,
  supportedLanguages: ['ar'],
  primaryLanguage: 'ar',
  multiLangDesignTier: 'dual',
  multiLangDesignPrice: 150,
  themeColor: '#f59e0b',
  cardBgColor: '#ffffff',
  textColor: '#18181b',
  aiThemeConfig: {
    primaryColor: '#f59e0b',
    secondaryColor: '#f59e0b',
    backgroundColor: '#ffffff',
    cardBgColor: '#ffffff',
    textColor: '#18181b',
    accentGradient: 'from-amber-500 via-amber-400 to-amber-600',
    layoutStyle: 'grid',
    fontFamily: 'cairo',
    cardStyle: 'solid',
    borderRadius: '22px',
  },
  printerType: 'thermal_80mm',
  printerIp: '',
  printerPaperWidth: '80mm',
  autoPrintKitchenOrders: false,
  autoPrintReceiptOnPay: false,
  enableOnlineOrdering: true,
  enableWaiterCall: true,
  enableDeliveryService: true,
  enableCustomerReviews: true,
  enableEInvoice: true,
  enableTax: true,
  taxNumber: '',
  invoiceFooterNote: 'شكراً لزيارتكم',
  taxPercentage: 15,
  serviceChargePercentage: 0,
  printShopPaymentUrl: '',
  posTerminalConfig: {
    enabled: false,
    connectionMode: 'lan_ip',
    terminalIp: '',
    terminalPort: 8080,
    terminalProtocol: 'pax_pos',
    autoSendAmount: true,
    autoCloseBillOnSuccess: true,
    timeoutSeconds: 30,
    terminalId: '',
    merchantId: '',
    terminalName: '',
    terminalModel: '',
    status: 'disconnected',
    autoPrintReceipt: true,
    lastPingAt: '',
    latencyMs: 0,
  },
  socialMediaDesigns: DEFAULT_10_SOCIAL_DESIGNS,
  customHtmlEnabled: false,
  customHtmlTemplate: '',
};

export const initialCategories: Category[] = tacCategories;
export const initialMenuItems: MenuItem[] = tacMenuItems;

export const initialOffers: SpecialOffer[] = [
  {
    id: 'OFF-1',
    title: 'عرض الشاورما العائلي 🌯',
    badge: 'خصم 25%',
    description: '4 ساندويتش شاورما دجاج دونر + 2 بطاطس مقلية بالجبن + 1 لتر بيبسي بارد',
    originalPrice: 860.00,
    offerPrice: 645.00,
    imageUrl: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=600&auto=format&fit=crop&q=80',
    active: true
  },
  {
    id: 'OFF-2',
    title: 'عرض البرجر والبروستد الذهبي 🍔',
    badge: 'الأكثر مبيعاً 🔥',
    description: '2 برجر كلاسيك لحم + وجبة بروستد 4 قطع مقرمشة + 2 عصير برتقال طازج',
    originalPrice: 1090.00,
    offerPrice: 850.00,
    imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80',
    active: true
  },
  {
    id: 'OFF-3',
    title: 'عرض البيتزا المزدوجة 🍕',
    badge: 'توفير كبير 🎉',
    description: '2 بيتزا بيبروني بالجبن الموزاريلا الوفيرة + سلطة سيزر بالدجاج مجاناً',
    originalPrice: 1100.00,
    offerPrice: 790.00,
    imageUrl: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=600&auto=format&fit=crop&q=80',
    active: true
  }
];

export const initialOrders: Order[] = [
  {
    id: 'ORD-101',
    table: 'طاولة 4',
    items: [{ name: 'برجر كلاسيك لحم', qty: 2, price: 280, category: 'burgers' }, { name: 'بيبسي بارد', qty: 2, price: 50, category: 'drinks' }],
    total: 660.00,
    status: 'delivered',
    type: 'صالة',
    time: '12:30 م',
    customer: { name: 'سامر العلي', phone: '+905551112233', address: 'الفاتح - بناية 12' }
  },
  {
    id: 'ORD-102',
    table: 'توصيل خارجي',
    items: [{ name: 'بيتزا بيبروني بالجبن', qty: 1, price: 420, category: 'pizza' }],
    total: 420.00,
    status: 'delivered',
    type: 'توصيل',
    time: '12:35 م',
    assignedDriver: 'سائق التوصيل (مركبة 1)',
    customer: { name: 'خالد إبراهيم', phone: '+905329876543', address: 'شارع أتاتورك - بناء 42 - شقة 5' }
  }
];

export const initialDrivers: Driver[] = [
  { id: 1, name: 'سائق التوصيل 1', username: 'driver1', pin: '', password: '', phone: '+90 532 111 22 33', vehicle: 'دراجة نارية', status: 'نشط ومتاح', deliveredOrdersCount: 14 },
  { id: 2, name: 'سائق التوصيل 2', username: 'driver2', pin: '', password: '', phone: '+90 535 999 88 77', vehicle: 'سيارة توصيل', status: 'نشط ومتاح', deliveredOrdersCount: 8 }
];

export const initialWaiterCalls: WaiterCall[] = [
  { table: 'طاولة 4', time: '12:35 PM', reason: 'طلب الفاتورة والحساب' }
];

export const initialTenants: SaaSTenant[] = [
  { 
    id: 1, 
    name: 'Menu Pro', 
    ownerName: 'الإدارة العامة',
    slug: 'menu-pro',
    username: 'menupro',
    email: 'info@menupro.app',
    password: '',
    phone: '',
    customDomain: '',
    plan: 'الباقة الملكية Enterprise VIP 🍽️', 
    price: 2500, 
    type: 'سنوي', 
    status: 'نشط ومفعل', 
    isAdminPanelEnabled: true,
    isApprovedByAdmin: true,
    isEmailVerified: true,
    expiry: '2028-09-16', 
    businessType: 'restaurant',
    subtitle: 'المنظومة السحابية الذكية لإدارة المطاعم ونقاط البيع 🍽️',
    logoUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=300&auto=format&fit=crop&q=80'
  }
];

export const initialSystemNotifications = [
  {
    id: 'notif_1',
    title: 'تأكيد تفعيل الاشتراك الملكي 🟢',
    message: 'تم تفعيل حساب واشتراك Menu Pro بنجاح مع كافة صلاحيات لوحة التحكم والروابط الهرمية.',
    type: 'activation_request' as const,
    tenantId: 1,
    tenantName: 'Menu Pro',
    tenantEmail: 'info@menupro.app',
    tenantPhone: '+90 555 123 45 67',
    read: false,
    timestamp: 'الآن'
  }
];

export const initialSubscriptionPlans: SubscriptionPlan[] = [
  {
    id: 'basic',
    name: 'منيو لايت',
    badge: 'الطلب من المنيو الى واتس أب 📱',
    monthlyPrice: 15,
    yearlyPrice: 120,
    description: 'الطلب المباشر من المنيو إلى الواتس أب للأنشطة والمقاهي التي لا تحتاج نظام كاشير POS.',
    features: [
      'تلقي الطلبات على واتس اب',
      'منيو إلكتروني متعدد اللغات',
      'ربط QR CODE',
      'عدد المنتجات غير محدود',
      'إدارة المنتجات والاقسام',
      'إدارة الإعلانات',
      'تحكم بأجور التوصيل',
      'تحكم بإضافة طرق الدفع'
    ],
    maxTables: 15,
    maxOrdersMonth: 'unlimited',
    color: 'emerald'
  },
  {
    id: 'plus',
    name: 'منيو بلس +',
    badge: 'إدارة الطلبات من لوحة التحكم 🖥️',
    monthlyPrice: 28,
    yearlyPrice: 275,
    description: 'نظام الكاشير السحابي POS المتكامل مع إدارة الطلبات والمبيعات والتقارير وطباعة الفواتير.',
    features: [
      'نقطة بيع كاشير سحابي POS',
      'منيو إلكتروني متعدد اللغات',
      'ربط QR CODE',
      'إحصائيات يومية / شهرية',
      'التقارير',
      'عدد المنتجات غير محدود',
      'إدارة المنتجات والاقسام',
      'إدارة الإعلانات',
      'تحكم بأجور التوصيل',
      'تحكم بإضافة طرق الدفع',
      'إدارة العملاء',
      'إدارة طاقم العمل',
      'طباعة الفواتير'
    ],
    popular: true,
    maxTables: 35,
    maxOrdersMonth: 'unlimited',
    color: 'orange'
  },
  {
    id: 'pro',
    name: 'منيو برو',
    badge: 'إدارة الطلبات بجميع الميزات 🚀⭐',
    monthlyPrice: 40,
    yearlyPrice: 399,
    description: 'المنظومة التشغيلية الشاملة: كاشير POS + شاشة المطبخ KDS + تابلت النادل + شاشة العملاء Queuing + نظام التوصيل للديلفري.',
    features: [
      'نقطة بيع كاشير سحابي POS',
      'منيو إلكتروني متعدد اللغات',
      'ربط QR CODE',
      'إحصائيات يومية / شهرية',
      'التقارير',
      'عدد المنتجات غير محدود',
      'إدارة المنتجات والاقسام',
      'إدارة الإعلانات',
      'تحكم بأجور التوصيل',
      'تحكم بإضافة طرق الدفع',
      'إدارة العملاء',
      'إدارة طاقم العمل',
      'طباعة الفواتير',
      'نظام Waiter تابلت النادل',
      'نظام شاشة المطبخ KDS',
      'نظام شاشة العملاء Queuing system',
      'نظام توصيل الطلبات للديلفري'
    ],
    maxTables: 999,
    maxOrdersMonth: 'unlimited',
    color: 'purple'
  }
];

export const initialAddOns: AddOn[] = [
  {
    id: 'custom_domain_vip',
    name: 'ربط دومين ونطاق خاص بالمطعم',
    nameAr: 'ربط دومين ونطاق خاص بالمطعم',
    nameTr: 'Özel Alan Adı (Domain) Entegrasyonu',
    nameEn: 'Custom Restaurant Domain Integration',
    icon: '🌐',
    category: 'services',
    billingType: 'yearly',
    monthlyPrice: 0,
    yearlyPrice: 1500,
    oneTimePrice: 1500,
    badge: 'دومين خاص 👑',
    shortDesc: 'ربط نطاق خاص باسم مطعمك وتثبيت شهادة الأمان SSL المعتمدة وسيرفرات DNS السريعة.',
    fullDesc: 'تجهيز وربط النطاق الخاص مع حماية Cloudflare وتأمين الاتصال المشفر لضمان المظهر الموثوق لمطعمك.',
    features: [
      'حجز ورابط الدومين الخاص (.com / .com.tr)',
      'شهادة حماية وأمان SSL مشفرة مدى الحياة',
      'توجيه تلقائي لكافة طاولات ورابط المنيو'
    ],
    active: true,
    managedByAdminOnly: true
  },
  {
    id: 'operations_screens_design',
    name: 'تصميم وبرمجة شاشات العمليات والمطبخ الذكية',
    nameAr: 'تصميم وبرمجة شاشات العمليات والمطبخ الذكية',
    nameTr: 'Operasyon ve Akıllı Mutfak Ekranı Kurulumu',
    nameEn: 'Operations & Smart Kitchen Screens Setup',
    icon: '🖥️',
    category: 'core_system',
    billingType: 'one_time',
    monthlyPrice: 0,
    yearlyPrice: 2500,
    oneTimePrice: 2500,
    badge: 'شاشات العمليات 🍳',
    shortDesc: 'تجهيز وتصميم واجهات الشاشات وشاشات المطبخ وتابلت الكرسون للعمليات المباشرة.',
    fullDesc: 'ربط شاشات المطبخ والكرسون وتخصيص ألوان التنبيهات والأقسام لضمان سرعة تحضير الطلبات بدون أخطاء.',
    features: [
      'شاشة المطبخ لعرض الطلبات فورياً',
      'شاشة الكرسون وواجهة التابلت السريعة',
      'تنبيهات صوتية حية فور وصول الطلب'
    ],
    active: false,
    managedByAdminOnly: true
  },
  {
    id: 'pos_cashier_device',
    name: 'شاشة كاشير إضافية وترخيص جهاز محاسب ثانٍ',
    nameAr: 'شاشة كاشير إضافية وترخيص جهاز محاسب ثانٍ',
    nameTr: 'Ek Kasa POS Terminali Lisansı',
    nameEn: 'Additional POS Cashier Terminal License',
    icon: '📟',
    category: 'hardware',
    billingType: 'one_time',
    monthlyPrice: 0,
    yearlyPrice: 800,
    oneTimePrice: 800,
    badge: 'كاشير إضافي',
    shortDesc: 'ترخيص وربط شاشة كاشير إضافية لخدمة النجدة أو الأفرع المزدحمة.',
    fullDesc: 'إضافة جهاز كاشير ثانٍ لنفس المنظومة مع المزامنة اللحظية للمبيعات والمخزون وطباعة الفواتير.',
    features: [
      'ربط جهاز كاشير إضافي بنفس الحساب',
      'مزامنة المبيعات والطلبات لحظياً',
      'دعم الطباعة المزدوجة للفواتير'
    ],
    active: true,
    managedByAdminOnly: true
  },
  {
    id: 'google_maps_seo',
    name: 'توثيق خرائط جوجل وجوجل للأعمال وزر المنيو',
    nameAr: 'توثيق خرائط جوجل وجوجل للأعمال وزر المنيو',
    nameTr: 'Google Haritalar ve İşletme SEO Entegrasyonu',
    nameEn: 'Google Maps & Business Profile Integration',
    icon: '📍',
    category: 'services',
    billingType: 'one_time',
    monthlyPrice: 0,
    yearlyPrice: 1200,
    oneTimePrice: 1200,
    badge: 'خرائط جوجل 📍',
    shortDesc: 'توثيق حساب Google Business وإضافة زر المنيو المباشر وتنسيق ساعات العمل والموقع.',
    fullDesc: 'مضاعفة ظهور مطعمك للزبائن القريبين في البحث المحلي وخرائط جوجل وتفعيل زر المنيو المباشر.',
    features: [
      'إدراج رابط المنيو كزر رسمي في بطاقة جوجل',
      'تحسين كلمات البحث المحلية لجذب السياح',
      'تفعيل رابط مباشر لجمع تقييمات 5 نجوم'
    ],
    active: true,
    managedByAdminOnly: true
  },
  {
    id: 'menu_data_entry',
    name: 'إدخال وهيكلة بيانات المنيو والصور بالكامل',
    nameAr: 'إدخال وهيكلة بيانات المنيو والصور بالكامل',
    nameTr: 'Eksiksiz Menü Girişi ve Fotoğraf Düzenleme',
    nameEn: 'Full Menu Data Entry & Photography Setup',
    icon: '✍️',
    category: 'services',
    billingType: 'one_time',
    monthlyPrice: 0,
    yearlyPrice: 1000,
    oneTimePrice: 1000,
    badge: 'تجهيز المنيو 📝',
    shortDesc: 'فريق مختص يقوم بتفريغ المنيو الورقي، تفريغ الصور، وإدخال كافة الأصناف والخيارات.',
    fullDesc: 'خدمة المفتاح باليد: إدخال كافة الأطباق وتصنيفها في الأقسام المناسبة مع ضبط الأسعار والإضافات واللغات.',
    features: [
      'تفريغ وتنسيق صور الأطباق باحترافية',
      'صياغة أوصاف طعام تسويقية متقنة',
      'هيكلة التصنيفات والخيارات الفرعية'
    ],
    active: false,
    managedByAdminOnly: true
  },
  {
    id: 'print_materials_qr',
    name: 'تصميم ملفات الطباعة والستيكرات لباركود الطاولات',
    nameAr: 'تصميم ملفات الطباعة والستيكرات لباركود الطاولات',
    nameTr: 'Masa QR Barkod Baskı ve Stand Tasarımı',
    nameEn: 'Table QR Code Stands & Print Design',
    icon: '🖨️',
    category: 'services',
    billingType: 'one_time',
    monthlyPrice: 0,
    yearlyPrice: 750,
    oneTimePrice: 750,
    badge: 'مطبوعات وستيكرات 🏷️',
    shortDesc: 'تصميم ملفات الطباعة للباركود للطاولات والأستاند الأكريليك وبانرات الطاولة.',
    fullDesc: 'ملفات جاهزة للطباعة عالي الجودة مع هويات بصرية جذابة تناسب طاولات مطعمك وتصميم باركود الطاولة.',
    features: [
      'تصميم ستيكرات باركود لكل طاولة',
      'تصميم أستاند الأكريليك للطاولات',
      'ملفات جاهزة للطباعة بدقة 4K'
    ],
    active: false,
    managedByAdminOnly: true
  },
  {
    id: 'marketing_social_campaigns',
    name: 'إدارة حملات التسويق الرقمي والسوشيال ميديا',
    nameAr: 'إدارة حملات التسويق الرقمي والسوشيال ميديا',
    nameTr: 'Dijital Pazarlama ve Sosyal Medya Yönetimi',
    nameEn: 'Digital Marketing & Social Media Campaigns',
    icon: '🚀',
    category: 'services',
    billingType: 'recurring',
    monthlyPrice: 3500,
    yearlyPrice: 2800,
    oneTimePrice: 3500,
    badge: 'تسويق احترافي 🚀',
    shortDesc: 'إدارة الحملات الإعلانية الممولة على إنستغرام وتيك توك وفيسبوك لزيادة المبيعات والزبائن.',
    fullDesc: 'حملات تسويقية استراتيجية موجّهة للزبائن المحتملين في نطاق مطعمك، مع تصاميم ومونتاج وفيديوهات قصيرة.',
    features: [
      'إدارة وتصوير وإخراج بوستات وستوريات شائعة',
      'استهداف جغرافي دقيق للزبائن في المنطقة',
      'تقارير شهرية شفافة بنسب الوصول والتحويل'
    ],
    active: true,
    managedByAdminOnly: true
  }
];

export const initialServiceRequests: ServiceRequest[] = [
  {
    id: 'REQ-1001',
    tenantId: 1,
    restaurantName: 'Menu Pro',
    serviceId: 'custom_domain_vip',
    serviceName: '🌐 ربط دومين خاص VIP (www.my-restaurant.com)',
    serviceCategory: 'services',
    billingCycle: 'yearly',
    price: 1650,
    currency: '₺',
    status: 'active',
    requestDate: '2026-08-10',
    notes: 'تم حجز النطاق وربط شهادة الأمان بنجاح.',
    contactPhone: '+90 555 123 45 67'
  },
  {
    id: 'REQ-1002',
    tenantId: 1,
    restaurantName: 'Menu Pro',
    serviceId: 'menu_data_entry',
    serviceName: '✍️ إدخال وتنسيق قائمة المأكولات والصور بالكامل',
    serviceCategory: 'services',
    billingCycle: 'one_time',
    price: 1300,
    currency: '₺',
    status: 'in_progress',
    requestDate: '2026-08-12',
    notes: 'جاري تفريغ 45 صورة للأطباق الشرقية وإدخال السعرات الحرارية.',
    contactPhone: '+90 555 123 45 67'
  },
  {
    id: 'REQ-1003',
    tenantId: 2,
    restaurantName: 'كافيه البن الأصيل (Al-Aseel Cafe)',
    serviceId: 'mobile_app_build',
    serviceName: '📲 برمجة وتجهيز تطبيق جوال مخصص على المتاجر',
    serviceCategory: 'services',
    billingCycle: 'one_time',
    price: 4950,
    currency: '₺',
    status: 'pending',
    requestDate: '2026-08-14',
    notes: 'العميل يرغب بنشر التطبيق على متجري أبل وجوجل باللونين البني والذهبي.',
    contactPhone: '+90 532 111 22 33'
  },
  {
    id: 'REQ-1004',
    tenantId: 3,
    restaurantName: 'برجر ستيشن (Burger Station)',
    serviceId: 'google_maps_seo',
    serviceName: '📍 توثيق خرائط جوجل وربط المنيو المباشر Google SEO',
    serviceCategory: 'services',
    billingCycle: 'one_time',
    price: 850,
    currency: '₺',
    status: 'active',
    requestDate: '2026-08-05',
    notes: 'تم توثيق الحساب وربط رابط المنيو بفرع شيشلي.',
    contactPhone: '+90 555 999 88 77'
  }
];

export const initialInvoices: Invoice[] = [
  {
    id: 'INV-2026-0801',
    invoiceNumber: 'TR-2026-0801',
    tenantId: 1,
    restaurantName: 'Menu Pro',
    date: '2026-08-01',
    dueDate: '2026-08-15',
    amount: 1950,
    subtotal: 1652.50,
    taxAmount: 297.50,
    currency: '₺',
    description: 'اشتراك الباقة الاحترافية Pro (شهري) + 3 إضافات نشطة',
    planName: 'الباقة الاحترافية Pro',
    paymentMethod: 'stripe',
    status: 'paid',
    clientTaxId: 'TR9876543210',
    clientAddress: 'إسطنبول - الفاتح - شارع الاستقلال 120'
  },
  {
    id: 'INV-2026-0802',
    invoiceNumber: 'TR-2026-0802',
    tenantId: 2,
    restaurantName: 'مقهى السعادة الكافيه',
    date: '2026-08-05',
    dueDate: '2026-08-19',
    amount: 850,
    subtotal: 720.34,
    taxAmount: 129.66,
    currency: '₺',
    description: 'تجديد اشتراك الباقة الأساسية Lite (شهري)',
    planName: 'الباقة الأساسية Lite',
    paymentMethod: 'iyzico',
    status: 'paid',
    clientTaxId: 'TR1122334455',
    clientAddress: 'إسطنبول - بشكتاش - شارع سنان 44'
  },
  {
    id: 'INV-2026-0803',
    invoiceNumber: 'TR-2026-0803',
    tenantId: 3,
    restaurantName: 'متجر أنوار للتسوق المصغر',
    date: '2026-08-08',
    dueDate: '2026-08-22',
    amount: 1100,
    subtotal: 932.20,
    taxAmount: 167.80,
    currency: '₺',
    description: 'اشتراك متجر التجزئة والباركود السنوي',
    planName: 'الباقة الاحترافية Pro',
    paymentMethod: 'bank_transfer',
    status: 'paid',
    clientTaxId: 'TR5544332211',
    clientAddress: 'إسطنبول - باشاك شهير - مجمع أنوار'
  },
  {
    id: 'INV-2026-0804',
    invoiceNumber: 'TR-2026-0804',
    tenantId: 4,
    restaurantName: 'مطعم برجر هاوس (Burger House)',
    date: '2026-08-10',
    dueDate: '2026-08-24',
    amount: 1800,
    subtotal: 1525.42,
    taxAmount: 274.58,
    currency: '₺',
    description: 'تجديد الباقة الذهبية Enterprise السنوية',
    planName: 'الباقة الذهبية Enterprise',
    paymentMethod: 'stripe',
    status: 'pending',
    clientTaxId: 'TR7788990011',
    clientAddress: 'إسطنبول - كاديكوي - شارع الموضة 18'
  },
  {
    id: 'INV-2026-0701',
    invoiceNumber: 'TR-2026-0701',
    tenantId: 1,
    restaurantName: 'Menu Pro',
    date: '2026-07-01',
    dueDate: '2026-07-15',
    amount: 1950,
    subtotal: 1652.50,
    taxAmount: 297.50,
    currency: '₺',
    description: 'اشتراك شهري Pro + خدمات إضافية',
    planName: 'الباقة الاحترافية Pro',
    paymentMethod: 'stripe',
    status: 'paid'
  }
];

export const initialSupportTickets: import('../types').SupportTicket[] = [
  {
    id: 'TCK-101',
    ticketNumber: 'SUP-89201',
    tenantId: 1,
    restaurantName: 'Menu Pro',
    clientName: 'أنس الحلبي',
    clientEmail: 'info@menupro.app',
    clientPhone: '+90 532 111 22 33',
    subject: 'طلب ربط طابعة حرارية إضافية للمطبخ عبر الشبكة (IP Printer)',
    category: 'technical',
    status: 'in_progress',
    priority: 'high',
    createdAt: '2026-08-14 14:20',
    updatedAt: '2026-08-15 10:15',
    messages: [
      {
        id: 'msg-1',
        sender: 'client',
        senderName: 'أنس الحلبي',
        text: 'مرحباً فريق Menu Pro، قمنا بشراء طابعة فواتير إبسون جديدة في قسم المشاوي ونريد توجيه طلبات المشاوي إليها مباشرة.',
        time: '14:20 أمس'
      },
      {
        id: 'msg-2',
        sender: 'admin',
        senderName: 'المشرف العام (Super Admin)',
        text: 'أهلاً بك أستاذ أنس. يرجى تزويدنا بعنوان الـ IP الخاص بالطابعة من إعدادات الراوتر، وسنقوم بتفعيل توجيه قسم المشاوي فوراً.',
        time: '15:10 أمس'
      }
    ]
  },
  {
    id: 'TCK-102',
    ticketNumber: 'SUP-89202',
    tenantId: 2,
    restaurantName: 'مقهى السعادة الكافيه',
    clientName: 'مروان كنعان',
    clientEmail: 'contact@saadacafe.com',
    clientPhone: '+90 535 999 88 77',
    subject: 'استفسار عن تفعيل بوابة الدفع ببطاقات الائتمان أونلاين',
    category: 'billing',
    status: 'open',
    priority: 'medium',
    createdAt: '2026-08-15 09:30',
    updatedAt: '2026-08-15 09:30',
    messages: [
      {
        id: 'msg-1',
        sender: 'client',
        senderName: 'مروان كنعان',
        text: 'السلام عليكم، نود تفعيل خيار الدفع الإلكتروني المباشر للزبائن عبر منيو الـ QR. ما هي الأوراق المطلوبة لتفعيل Iyzico / Stripe؟',
        time: '09:30 اليوم'
      }
    ]
  },
  {
    id: 'TCK-103',
    ticketNumber: 'SUP-89190',
    tenantId: 4,
    restaurantName: 'مطعم برجر هاوس (Burger House)',
    clientName: 'طارق المصري',
    clientEmail: 'owner@burgerhouse.com',
    clientPhone: '+90 539 777 88 99',
    subject: 'تجديد الاشتراك السنوي وترقية باقة الفروع',
    category: 'billing',
    status: 'resolved',
    priority: 'urgent',
    createdAt: '2026-08-11 11:00',
    updatedAt: '2026-08-13 16:45',
    messages: [
      {
        id: 'msg-1',
        sender: 'client',
        senderName: 'طارق المصري',
        text: 'أود الاستفسار عن خصم التجديد السنوي لباقة Enterprise.',
        time: '11:00 2026-08-11'
      },
      {
        id: 'msg-2',
        sender: 'admin',
        senderName: 'فريق الدعم الفني',
        text: 'تم تطبيق خصم التجديد السنوي 20% وإصدار الفاتورة الضريبية في حسابك.',
        time: '16:45 2026-08-13'
      }
    ]
  }
];

export const initialBroadcasts: import('../types').SystemBroadcast[] = [
  {
    id: 'BC-1',
    title: '🚀 إطلاق التحديث الجديد V3.2 لمنظومة المنيو والكاشير',
    message: 'تمت إضافة ميزة التنبيهات الصوتية الحية لشاشة المطبخ والنداء الفوري للنادل مع تحسين سرعة تحميل الصور.',
    type: 'success',
    targetPlan: 'all',
    active: true,
    createdAt: '2026-08-15 08:00',
    authorName: 'إدارة منصة Menu Pro'
  },
  {
    id: 'BC-2',
    title: '⚙️ صيانة دورية مجدولة لخوادم قواعد البيانات',
    message: 'سيتم إجراء تحسينات أمنية وتحديث فني على الخوادم يوم الأحد القادم من الساعة 04:00 إلى 04:30 فجراً بتوقيت إسطنبول.',
    type: 'maintenance',
    targetPlan: 'all',
    active: true,
    createdAt: '2026-08-14 12:00',
    authorName: 'فريق العمليات السحابية'
  }
];

export const initialAuditLogs: import('../types').AuditLog[] = [
  {
    id: 'LOG-1001',
    action: 'تسجيل دخول السوبر أدمن للوحة المركزية',
    category: 'auth',
    performedBy: 'المشرف العام (Super Admin)',
    details: 'تم الدخول إلى لوحة التحكم المركزية للمنظومة بنجاح من جهاز معتمد.',
    ipAddress: '192.168.1.105 (إسطنبول)',
    timestamp: '2026-08-15 19:50:12',
    status: 'success'
  },
  {
    id: 'LOG-1002',
    action: 'اعتماد صلاحية يدوية وتفعيل منشأة',
    category: 'tenant',
    performedBy: 'المشرف العام',
    targetTenant: 'Menu Pro (#1)',
    details: 'تم تفعيل بوابة الوصول ولوحة تحكم المطعم وإعطاء الموافقة المباشرة.',
    ipAddress: '192.168.1.105',
    timestamp: '2026-08-15 18:22:40',
    status: 'success'
  },
  {
    id: 'LOG-1003',
    action: 'تأكيد وتوثيق بريد إلكتروني سحابي',
    category: 'security',
    performedBy: 'خدمة التوثيق السحابية',
    targetTenant: 'مقهى السعادة الكافيه (#2)',
    details: 'تم استلام توثيق رابط البريد الإلكتروني وتحديث الحالة إلى مؤكد 🟢.',
    ipAddress: '88.241.90.12',
    timestamp: '2026-08-15 16:10:05',
    status: 'success'
  },
  {
    id: 'LOG-1004',
    action: 'استلام وتحصيل دفعة اشتراك مالية ناجحة',
    category: 'billing',
    performedBy: 'بوابة الدفع الإلكتروني المعتمدة',
    targetTenant: 'متجر أنوار للتسوق المصغر (#3)',
    details: 'تم تحصيل مبلغ 1,100 ₺ بنجاح وتمديد الاشتراك السنوي حتى 2027.',
    ipAddress: '54.187.205.10',
    timestamp: '2026-08-15 14:05:30',
    status: 'success'
  },
  {
    id: 'LOG-1005',
    action: 'محاولة تسجيل دخول غير مصرحة ومحظورة',
    category: 'security',
    performedBy: 'مستخدم مجهول',
    targetTenant: 'مطعم برجر هاوس (#4)',
    details: 'كلمة مرور غير متطابقة 3 مرات متتالية، تم حظر المحاولات مؤقتاً.',
    ipAddress: '185.220.101.5',
    timestamp: '2026-08-14 23:44:11',
    status: 'warning'
  }
];

export const initialSaaSServerMetrics: import('../types').SaaSServerMetrics = {
  uptimePercentage: null,
  processUptimeSec: null,
  cpuLoad: null,
  memoryUsage: null,
  activeConnections: null,
  apiLatencyMs: null,
  databaseStatus: 'unavailable',
  lastBackup: null,
  activeRequestsPerSec: null,
  source: 'unavailable',
};

export const initialCustomerReviews: import('../types').CustomerReview[] = [
  {
    id: 'REV-1',
    customerName: 'أحمد محمد',
    rating: 5,
    comment: 'المكان يعطيك شعوراً حقيقياً بالراحة والهدوء كأنك جالس في بيتك تماماً. الخدمة ممتازة والطعام طازج!',
    date: '2026-08-08',
    approved: true
  },
  {
    id: 'REV-2',
    customerName: 'زينب كارا',
    rating: 5,
    comment: 'أفضل مكان هادئ جلست فيه مع العائلة والأصدقاء. الإضاءة والموسيقى الهادئة تعطي شعوراً بالاسترخاء.',
    date: '2026-08-07',
    approved: true
  },
  {
    id: 'REV-3',
    customerName: 'محمد ديمير',
    rating: 5,
    comment: 'الخدمة رائعة جداً وطاقم العمل لطيف ومحترف إلى أبعد الحدود. تجربة طعام استثنائية وأطباق طازجة.',
    date: '2026-08-05',
    approved: true
  },
  {
    id: 'REV-4',
    customerName: 'سامر العلي',
    rating: 4,
    comment: 'البرجر كلاسيك لحم طعمه ممتاز جداً والتوصيل سريع!',
    date: '2026-08-09',
    approved: false // Pending approval by Admin
  }
];

