import { AppLanguage } from '../types';

export interface LandingTranslation {
  dir: 'rtl' | 'ltr';
  // Hero
  heroTitle: string;
  heroSubtitle: (brand: string) => string;
  heroChecklist: string[];
  subscribeNow: string;
  tryLiveMenu: string;
  
  // Section 2: What you get
  whatYouGetTag: string;
  whatYouGetTitle: string;
  whatYouGetDesc: string;
  featuresGrid: Array<{
    id: string;
    num: string;
    title: string;
    category: string;
    desc: string;
    tag: string;
  }>;

  // Product 1: Dashboard
  dashboardTitle: string;
  dashboardDesc: string;
  dashboardPoints: string[];

  // Product 2: POS
  posTitle: string;
  posDesc: string;
  posPoints: string[];

  // Product 3: Waiter
  waiterTitle: string;
  waiterDesc: string;
  waiterSubtitle: string;
  waiterSubdesc: string;
  waiterBadge: string;
  waiterImgDesc: string;

  // Product 4: KDS
  kdsTitle: string;
  kdsDesc: string;
  kdsPoints: string[];

  // Product 5: Queue
  queueTitle: string;
  queueDesc: string;
  queueSubtitle: string;
  queueSubdesc: string;

  // Section 6: Additional Services
  servicesTag: string;
  servicesTitle: string;
  servicesDesc: string;
  servicesCards: Array<{
    id: string;
    badge: string;
    title: string;
    desc: string;
  }>;
  availableToOrder: string;
  integratedService: string;
  requestServiceContact: string;

  // Section 7: Pricing
  pricingTag: string;
  pricingTitle: string;
  pricingDesc: string;
  monthlyBilling: string;
  yearlyBilling: string;
  savePercent: string;
  perMonth: string;
  monthNoCommitment: string;
  litePlanName: string;
  liteCategory: string;
  litePeriodNote: string;
  liteTables: string;
  plusPlanName: string;
  plusCategory: string;
  plusPeriodNote: string;
  plusTables: string;
  proPlanName: string;
  proCategory: string;
  proPeriodNote: string;
  proTables: string;
  includedFeatures: string;
  liteFeatures: string[];
  plusFeatures: string[];
  proFeatures: string[];
  selectPlanButton: string;

  // Footer
  footerDesc: string;
  footerProducts: string;
  footerSocial: string;
  footerContactUs: string;
  footerRights: string;
  footerPrivacy: string;
  footerTerms: string;
  footerKvkk: string;
}

export const landingTranslations: Record<AppLanguage, LandingTranslation> = {
  ar: {
    dir: 'rtl',
    heroTitle: 'منيو QR ذكي ومنظومة تشغيل متكاملة لمطعمك',
    heroSubtitle: (brand) => `مع المنيو الإلكتروني من ${brand}، عملاؤك يطلبون بسهولة وسرعة، وأنت تدير الصالة، الكاشير، والمطبخ من مكان واحد... بدون ورق، بدون فوضى، وبدون تأخير.`,
    heroChecklist: [
      'متوافق مع جميع الأجهزة (موبايل، تابلت، كمبيوتر).',
      'QR-Code مخصص لطلب أسرع وأسهل.',
      'عمليات الطلب آمنة من خلال توثيق رقم الهاتف OTP',
      'عرض المنيو بعدة لغات لتناسب جميع عملائك.',
      'استقبال الطلبات بأي طريقة (توصيل - استلام من المحل - داخل المكان).',
      'خيارات دفع مرنة: نقداً، تحويل بنكي (IBAN)، أو عند التسليم.',
      'تحديد ساعات العمل وربط مواقع التواصل الاجتماعي.',
    ],
    subscribeNow: 'اشترك الآن وابدأ فوراً',
    tryLiveMenu: 'جرب المنيو الحي',

    whatYouGetTag: 'منظومة إدارة وتشغيل متكاملة للمطاعم والكافيهات',
    whatYouGetTitle: 'ماذا ستحصل عند الاشتراك في Menu Pro؟',
    whatYouGetDesc: 'حزمة أدوات سحابية متكاملة لربط طاولات الزبائن، كاشير نقاط البيع، شاشات المطبخ، وتطبيقات النادل والكابتن في نظام واحد متناغم.',
    featuresGrid: [
      {
        id: '01',
        num: '01',
        title: 'موقع منيو إلكتروني تفاعلي',
        category: 'للزبائن',
        desc: 'منيو رقمي فائق السرعة يتيح للزبائن تصفح الوجبات، مسح كود الطاولة، والطلب الذاتي بسهولة وسلاسة.',
        tag: 'مشمول بالاشتراك السحابي',
      },
      {
        id: '02',
        num: '02',
        title: 'لوحة التحكم والإدارة المركزية',
        category: 'للإدارة',
        desc: 'تحكم كامل بجميع إعدادات المنيو، إضافة وتعديل الأصناف والأسعار، ومتابعة الأرباح والتقارير المالية الدقيقة.',
        tag: 'مشمول بالاشتراك السحابي',
      },
      {
        id: '03',
        num: '03',
        title: 'شاشة الكاشير والمحاسب',
        category: 'للكاشير',
        desc: 'نظام كاشير سريع لإتمام عمليات البيع وإصدار الفواتير وطباعة الإيصالات مع دعم كامل لشاشات اللمس.',
        tag: 'مشمول بالاشتراك السحابي',
      },
      {
        id: '04',
        num: '04',
        title: 'شاشة المطبخ والطهاة',
        category: 'للمطبخ',
        desc: 'استقبال فوري للطلبات داخل المطبخ مع مراقبة وقت إعداد الوجبات وتنبيه طاقم الصالة بجاهزية الأطباق.',
        tag: 'مشمول بالاشتراك السحابي',
      },
      {
        id: '05',
        num: '05',
        title: 'تابلت نادل الصالة',
        category: 'للصالات',
        desc: 'تمكين النادل من أخذ طلبات الطاولات المتنقلة وإرسالها فوراً إلى الكاشير والمطبخ واستقبال نداءات الزبائن.',
        tag: 'مشمول بالاشتراك السحابي',
      },
      {
        id: '06',
        num: '06',
        title: 'شاشة إدارة عمليات التوصيل',
        category: 'للتوصيل',
        desc: 'مركز متكامل لإسناد طلبات التوصيل الخارجية للسائقين وتتبع مسارات الشحن والتحصيل المالي في الوقت الفعلي.',
        tag: 'مشمول بالاشتراك السحابي',
      },
      {
        id: '07',
        num: '07',
        title: 'تطبيق السائق المتنقل',
        category: 'للسائقين',
        desc: 'واجهة خفيفة للجوال تتيح للسائق استلام الطلبات الجاهزة بلمسة واحدة مع خريطة توجيه وملاحة دقيقة للعميل.',
        tag: 'مشمول بالاشتراك السحابي',
      },
      {
        id: '08',
        num: '08',
        title: 'شاشة عرض الدور والانتظار',
        category: 'للانتظار',
        desc: 'شاشة عرض ذكية لتلفاز صالة الانتظار تنظم تسليم الوجبات وتظهر أرقام الطلبات الجاهزة بنداء صوتي وبصري أنيق.',
        tag: 'مشمول بالاشتراك السحابي',
      },
    ],

    dashboardTitle: 'لوحة التحكم والتقارير ، تحكم عن بعد',
    dashboardDesc: 'لوحة تحكم شاملة تعرض إحصائيات المبيعات والطلبات والعملاء والمنتجات الأكثر طلباً، مع رسوم بيانية وتقارير مالية مفصلة، إدارة ذكية تسهل متابعة الأداء وتحليل النتائج حسب النوع والمصدر.',
    dashboardPoints: [
      'التقارير والإحصائيات الدقيقة للمبيعات',
      'مراقبة كاملة لأداء وعمل الموظفين من أي مكان',
      'إدارة الطلبات وإضافة المنتجات والأسعار فورياً',
      'ضبط الإعدادات والعروض والإعلانات المناسبة لك',
      'دعم فني كامل وتحديثات سحابية مستمرة',
      'ربط الواتس آب وإضافة منسقك على السوشيال ميديا',
      'ميزات كثيرة تسهل عملك وتدارك للتنظيم',
    ],

    posTitle: 'نظام نقاط البيع POS',
    posDesc: 'نظام نقاط البيع هو نظام كاشير سحابي يسهل عمليات البيع وإدارة الفواتير، بمميزات رائعة مع واجهة سلسة وواضحة.',
    posPoints: [
      'استقبال الطلبات من خلال تابلت النادل مباشرة',
      'استقبال الطلبات من المنيو الرقمي والـ QR Code',
      'الطلب بشكل مباشر للطاولات أو التوصيل أو المستلم',
      'طباعة الفاتورة وإيصالات الطلب وتوزيعها على الطابعات حسب الأقسام',
      'تحكم بعمليات الدفع كاش أو فيزا أو آيبان',
      'إمكانية إضافة خصم أو أجور توصيل وضريبة',
      'إضافة الزبائن وتوطينها ودعوة حسب الطلب',
      'إمكانيات عالية تضمن لك سهولة العمل وسرعته',
      'يعمل على أجهزة الكمبيوتر والتابلت وشاشات اللمس',
    ],

    waiterTitle: 'نظام Waiter - تابلت النادل',
    waiterDesc: 'تمكن من استقبال طلبات العملاء داخل المطعم بطريقة أكثر سهولة واحترافية، هو هذا النظام الذكي الذي يعطي حلقة وصل ما بين العميل وطلبه، برابط مباشر لنظام إدارة الطلبات ونظام شاشة المطبخ، ليكون تجربة مميزة إلى أبعد حد.',
    waiterSubtitle: 'من النادل إلى طاقم المطبخ :',
    waiterSubdesc: 'يقوم أعضاء وفريق طاقم العمل بإمكانية استقبال الطلبات من طاولات المطعم وتحويلها إلى طاقم المطبخ لتحضير الطلبات في أسرع وقت.',
    waiterBadge: 'سرعة في خدمة الزبائن',
    waiterImgDesc: 'تسجيل فوري للطلبات وتحويل مباشر لشاشة المطبخ والكاشير',

    kdsTitle: 'نظام شاشة المطبخ (KDS)',
    kdsDesc: 'سيساعدك نظام شاشة المطبخ بالتعرف على كافة الطلبات التي تصل إلى طاقم المطبخ، وتسهيل إنجاز المهام المتعددة في الوقت المحدد من خلال استقبال الطلبات بألوانها، وإدارتها ومراقبة وقت التنفيذ إلى تسليمها.',
    kdsPoints: [
      'الواجهة مريحة ومباشرة بالكامل وشاشة الانتظار',
      'سيتمكن الشيف من استقبال الطلبات في واجهة واضحة',
      'التحكم بعرض الطلبات وتوزيعها على أكثر من شاشة',
      'إمكانية طباعة الفاتورة عند الشيف مع الطلب',
      'تصدر تنبيه تلقائي لشاشة الانتظار عندما يصبح الطلب جاهز',
    ],

    queueTitle: 'نظام شاشة انتظار العملاء Queuing system',
    queueDesc: 'تبقي المطعم على درجة عالية من التنظيم ما بين قسم الطلبات والمطبخ، وتوفر تجربة انتظار مريحة للزبائن مع استدعاء فوري وسلس.',
    queueSubtitle: 'عرض الطلبات الجاهزة والطلب قيد التنفيذ :',
    queueSubdesc: 'ستعرض الشاشة للعميل حالة طلبه إن كان جاهز أو قيد التنفيذ ومرونة بتنبيهات صوتية فورية عند جاهزية الطلب.',

    servicesTag: '••• خدمات احترافية متكاملة •••',
    servicesTitle: 'باقة من الخدمات الإضافية المميزة',
    servicesDesc: 'نهتم بجميع التفاصيل التي تضمن لك جودة خدماتك وتزيد الثقة مع عملائك فيما يلي باقة من الخدمات الإضافية',
    servicesCards: [
      {
        id: 'ads_design',
        badge: 'تصميم جرافيك 🎨',
        title: 'تصميم الإعلانات',
        desc: 'لإضفاء طابع إبداعي واحترافي على متجرك سنقوم بعمل تصاميم مميزة لك، تزيد ثقة المشتري والمتجر لتعزيز عملية الشراء.',
      },
      {
        id: 'menu_entry',
        badge: 'تجهيز شامل ⚡',
        title: 'إضافة المنتجات',
        desc: 'سنقوم برفع كامل البيانات الأساسية (الاسم والوصف والأسعار) والخيارات الخاصة بها مع تزويدنا بالقائمة الخاصة بك.',
      },
      {
        id: 'google_maps_connect',
        badge: 'جذب الزبائن 📍',
        title: 'ربط بـ خرائط جوجل',
        desc: 'لسهولة وصول الزبائن الذين يبحثون عنك سنقوم بربط موقعك الإلكتروني بمكان نشاطك على خرائط جوجل لضبط جميع الإعدادات.',
      },
      {
        id: 'custom_domain_connect',
        badge: 'دومين خاص VIP 🌐',
        title: 'ربط دومين خاص',
        desc: 'من أجل التميز وحجز اسم الدومين المتجر الخاص بك مطابق لاسم مشروعك، سنقوم بحجز الدومين المناسب وضبطه بمتجرك.',
      },
      {
        id: 'delivery_connect',
        badge: 'ربط أساطيل 🛵',
        title: 'الربط مع شركات التوصيل',
        desc: 'سيقوم فريقنا بمساعدتك لربط نشاطك التجاري مع أنظمة شركات توصيل الطلبات في منطقتك لتفادي أي تأخير في تسليم الطلب.',
      },
      {
        id: 'mobile_app_dev',
        badge: 'تطبيق حصري 📱',
        title: 'برمجة تطبيق جوال للمتجر',
        desc: 'سيتمكن الزبائن من الوصول إليك بسرعة وسهولة عبر تطبيق الجوال في أجهزتهم الأندرويد أو الآيفون.',
      },
    ],
    availableToOrder: 'متاح للطلب',
    integratedService: 'خدمة مدمجة',
    requestServiceContact: 'طلب أحد الخدمات تواصل معنا',

    pricingTag: '••• الباقات والأسعار •••',
    pricingTitle: 'إختر الباقة المناسبة لك',
    pricingDesc: 'منظومة سحابية متكاملة بـ 3 باقات رئيسية تناسب كافة أنواع المطاعم والكافيهات.',
    monthlyBilling: 'اشتراك شهري',
    yearlyBilling: 'اشتراك سنوي',
    savePercent: 'توفير الخصم السنوي 🎉',
    perMonth: '/ شهرياً',
    monthNoCommitment: 'دفعة واحدة سنوياً',
    litePlanName: 'منيو لايت',
    liteCategory: 'الطلب من المنيو الى واتس أب',
    litePeriodNote: '120 $ سنوياً',
    liteTables: 'عدد طاولات ومقاهي غير محدود',
    plusPlanName: 'منيو بلس +',
    plusCategory: 'إدارة الطلبات من لوحة التحكم',
    plusPeriodNote: '275 $ سنوياً',
    plusTables: 'كاشير POS + طاولات ومبيعات',
    proPlanName: 'منيو برو',
    proCategory: 'إدارة الطلبات بجميع الميزات',
    proPeriodNote: '399 $ سنوياً',
    proTables: 'جميع الشاشات والتطبيقات 🚀',
    includedFeatures: 'المزايا المشمولة بالباقة:',
    liteFeatures: [
      'تلقي الطلبات على واتس اب',
      'منيو إلكتروني متعدد اللغات',
      'ربط QR CODE',
      'عدد المنتجات غير محدود',
      'إدارة المنتجات والاقسام',
      'إدارة الإعلانات',
      'تحكم بأجور التوصيل',
      'تحكم بإضافة طرق الدفع',
    ],
    plusFeatures: [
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
    ],
    proFeatures: [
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
      'نظام توصيل الطلبات للديلفري',
    ],
    selectPlanButton: 'جرب الآن',

    footerDesc: 'متخصصون في أنظمة إدارة المطاعم والكافيهات وتطوير باقاتها السحابية.',
    footerProducts: 'منتجاتنا',
    footerSocial: 'التواصل الاجتماعي',
    footerContactUs: 'تواصل معنا',
    footerRights: 'جميع الحقوق محفوظة © محطات الحلول الرقمية والمدى الذكي - Menu Pro',
    footerPrivacy: 'سياسة الخصوصية',
    footerTerms: 'شروط الإستخدام',
    footerKvkk: 'حماية البيانات (KVKK)',
  },

  tr: {
    dir: 'ltr',
    heroTitle: 'Dijital QR Menü & Restoran Yönetimi',
    heroSubtitle: (brand) => `${brand} dijital QR menü sistemi ile müşterileriniz hızlı ve kolayca sipariş verirken, siz tüm operasyonu tek panelden zahmetsizce yönetin... Kağıtsız, hatasız ve gecikmesiz.`,
    heroChecklist: [
      'Tüm cihazlarla tam uyumlu (Mobil, Tablet, Bilgisayar).',
      'Hızlı ve pratik sipariş için özel QR Kod.',
      'SMS / Telefon OTP doğrulaması ile güvenli sipariş alma.',
      'Tüm müşterileriniz için çoklu dil desteği (Türkçe / Arapça / İngilizce).',
      'Her sipariş tipine uygun (Masa, Paket Servis, Gel-Al).',
      'Esnek ödeme seçenekleri: Nakit, Kredi Kartı / POS, IBAN Havale veya Kapıda Ödeme.',
      'Çalışma saatleri yönetimi ve sosyal medya entegrasyonu.',
    ],
    subscribeNow: 'Hemen Başla & Abone Ol',
    tryLiveMenu: 'Canlı Menüyü Dene',

    whatYouGetTag: 'Bir POS Sisteminden Çok Daha Fazlası | Eksiksiz Restoran Yönetimi',
    whatYouGetTitle: 'Menu Pro Aboneliği İle Neler Kazanacaksınız?',
    whatYouGetDesc: 'Masa siparişlerini, bulut POS kasasını, mutfak ekranlarını (KDS) ve garson tabletlerini tek bir çatı altında senkronize eden profesyonel bulut altyapısı.',
    featuresGrid: [
      {
        id: '01',
        num: '01',
        title: 'Dijital QR Menü Web Sitesi',
        category: 'Müşteriler İçin',
        desc: 'Müşterilerinizin ürünleri, kategorileri ve fiyatları kolayca inceleyip doğrudan sipariş verebileceği şık web menü.',
        tag: 'Bulut Aboneliğe Dahil',
      },
      {
        id: '02',
        num: '02',
        title: 'Yönetim Kontrol Paneli',
        category: 'Yönetim İçin',
        desc: 'Ürünleri, fiyatları, kategorileri ve menü ayarlarını istediğiniz an anında güncellemenizi sağlayan merkezi panel.',
        tag: 'Bulut Aboneliğe Dahil',
      },
      {
        id: '03',
        num: '03',
        title: 'Bulut POS Kasa Sistemi',
        category: 'Kasiyer İçin',
        desc: 'Hızlı satış, adisyon kapatma, termal fiş yazdırma ve dokunmatik ekran destekli gelişmiş kasa yazılımı.',
        tag: 'Bulut Aboneliğe Dahil',
      },
      {
        id: '04',
        num: '04',
        title: 'Mutfak Ekranı (KDS)',
        category: 'Mutfak İçin',
        desc: 'Gelen siparişleri anlık görüntüleyen, hazırlık süresini takip eden ve siparişleri hatasız tamamlayan şef ekranı.',
        tag: 'Bulut Aboneliğe Dahil',
      },
      {
        id: '05',
        num: '05',
        title: 'Garson Tablet Sistemi',
        category: 'Salon & Servis',
        desc: 'Garsonların masalardan hızlı sipariş almasını ve doğrudan kasaya ile mutfağa iletmesini sağlayan pratik arayüz.',
        tag: 'Bulut Aboneliğe Dahil',
      },
      {
        id: '06',
        num: '06',
        title: 'Paket Servis Yönetim Ekranı',
        category: 'Teslimat Yönetimi',
        desc: 'Dış siparişleri kuryelere atayan, rota ve nakit tahsilat durumunu takip eden lojistik merkezi.',
        tag: 'Bulut Aboneliğe Dahil',
      },
      {
        id: '07',
        num: '07',
        title: 'Kurye Mobil Uygulaması',
        category: 'Kuryeler İçin',
        desc: 'Kuryelerin teslim edilecek siparişleri tek dokunuşla teslim alıp navigasyonla müşteriye ulaştığı mobil ekran.',
        tag: 'Bulut Aboneliğe Dahil',
      },
      {
        id: '08',
        num: '08',
        title: 'Müşteri Sıra Çağrı Ekranı',
        category: 'Bekleme Alanı',
        desc: 'Hazırlanan ve teslimata hazır sipariş numaralarını sesli ve görsel olarak TV ekranında gösteren sıra sistemi.',
        tag: 'Bulut Aboneliğe Dahil',
      },
    ],

    dashboardTitle: 'Yönetim Paneli & Detaylı Raporlama',
    dashboardDesc: 'Satış istatistikleri, sipariş analizleri, müşteri verileri ve en çok satan ürünleri grafiklerle detaylı gösteren, işletmenizi uzaktan yönetmenizi sağlayan akıllı bulut panel.',
    dashboardPoints: [
      'Detaylı ve hatasız anlık ciro / satış raporları',
      'Personel performansını her yerden anlık takip etme',
      'Siparişleri yönetme, ürün ve fiyatları anında güncelleme',
      'İndirim kuponları, kampanyalar ve reklam ayarları',
      'Kesintisiz bulut güncellemeleri ve teknik destek',
      'WhatsApp ve sosyal medya entegrasyonu',
      'İşletmenizi büyüten ve organize eden onlarca özellik',
    ],

    posTitle: 'Bulut POS Kasa & Adisyon Sistemi',
    posDesc: 'Satış işlemlerini, masa adisyonlarını ve fiş yönetimini kolaylaştıran, modern ve akıcı arayüze sahip profesyonel POS kasa yazılımı.',
    posPoints: [
      'Garson tabletinden gelen siparişleri anında karşılama',
      'QR Menüden gelen masa ve paket siparişlerini tek ekranda görme',
      'Masa, paket servis ve gel-al sipariş tiplerini kolayca yönetme',
      'Termal fiş yazıcılarına ve mutfak istasyonlarına otomatik fiş dağıtımı',
      'Nakit, Kredi Kartı veya Havale ödeme yöntemlerini yönetme',
      'Adisyona indirim, kupon, kurye ücreti ve KDV ekleme',
      'Müşteri veri tabanı oluşturma ve sadakat programı',
      'Hızlı ve güvenli işlem garantisi',
      'Bilgisayar, tablet ve dokunmatik POS ekranlarında kusursuz çalışır',
    ],

    waiterTitle: 'Garson Tablet & Masa Sipariş Sistemi',
    waiterDesc: 'Restoran içinde garsonların masalardan sipariş almasını hızlandıran, mutfak ekranı ve kasa ile tam senkronize çalışan akıllı tablet çözümü.',
    waiterSubtitle: 'Garsondan Mutfak Ekibine Doğrudan İletim:',
    waiterSubdesc: 'Garsonlar masalardan saniyeler içinde sipariş girer; sipariş anında mutfaktaki şef ekranına ve POS kasaya yansır, servis süresi yarıya iner.',
    waiterBadge: 'Kusursuz ve Hızlı Servis',
    waiterImgDesc: 'Anlık masa sipariş kaydı ve mutfak-kasa ekranına doğrudan iletim',

    kdsTitle: 'Mutfak Ekranı Sistemi (KDS)',
    kdsDesc: 'Mutfak ekibine ulaşan tüm siparişleri renk kodlarıyla netleştiren, hazırlık sürelerini takip eden ve sipariş karışıklıklarını sıfıra indiren şef yönetim ekranı.',
    kdsPoints: [
      'Gözü yormayan, net ve ergonomik mutfak arayüzü',
      'Şefin siparişleri istasyonlara göre filtreleyebilmesi',
      'Siparişleri birden fazla ekrana (ızgara, bar, tatlı vb.) dağıtma',
      'Şef ekranından mutfak fişi yazdırma imkanı',
      'Sipariş hazırlandığında müşteri çağrı ekranına anında otomatik sinyal gönderme',
    ],

    queueTitle: 'Müşteri Sıra & TV Çağrı Ekranı',
    queueDesc: 'Kasa, mutfak ve müşteri arasındaki iletişimi kusursuzlaştırır; müşterilere siparişlerinin hazır olduğunu görsel ve sesli uyarılarla TV ekranında duyurur.',
    queueSubtitle: 'Hazır ve Hazırlanan Siparişlerin Canlı Gösterimi:',
    queueSubdesc: 'Müşteriler sipariş numarasının durumunu TV ekranından rahatça takip eder; karmaşa biter, müşteri memnuniyeti artar.',

    servicesTag: '••• Profesyonel Ek Hizmetler •••',
    servicesTitle: 'İşletmenize Özel Ek Hizmet Paketleri',
    servicesDesc: 'Restoranınızın marka değerini yükselten, müşteri güvenini artıran ve satışlarınızı katlayan profesyonel dijital çözümler.',
    servicesCards: [
      {
        id: 'ads_design',
        badge: 'Grafik Tasarım 🎨',
        title: 'Reklam & Sosyal Medya Tasarımı',
        desc: 'Menünüz ve kampanyalarınız için profesyonel, göz alıcı görsel tasarımlar hazırlıyoruz.',
      },
      {
        id: 'menu_entry',
        badge: 'Hızlı Kurulum ⚡',
        title: 'Menü & Ürün Girişi Desteği',
        desc: 'Mevcut menünüzdeki tüm ürün, fiyat, görsel ve açıklamaları sisteme eksiksiz olarak biz yüklüyoruz.',
      },
      {
        id: 'google_maps_connect',
        badge: 'Müşteri Kazanımı 📍',
        title: 'Google Haritalar & İşletme Entegrasyonu',
        desc: 'Müşterilerinizin sizi kolayca bulması için Google Haritalar kaydınızı QR menünüze ve konumunuza bağlıyoruz.',
      },
      {
        id: 'custom_domain_connect',
        badge: 'Özel Alan Adı VIP 🌐',
        title: 'Özel Domain (alanadiniz.com) Bağlama',
        desc: 'Markanıza özel www.restoranadi.com alan adınızı tahsis edip menü sisteminize entegre ediyoruz.',
      },
      {
        id: 'delivery_connect',
        badge: 'Kurye Entegrasyonu 🛵',
        title: 'Teslimat & Kurye Şirketleri Entegrasyonu',
        desc: 'Bölgenizdeki teslimat ve kurye ağları ile işletmenizi entegre ederek sipariş teslimatını hızlandırıyoruz.',
      },
      {
        id: 'mobile_app_dev',
        badge: 'Özel Mobil Uygulama 📱',
        title: 'Restoranınıza Özel Mobil Uygulama (iOS & Android)',
        desc: 'Müşterilerinizin doğrudan telefonlarına indirip sipariş verebileceği native mobil uygulamanızı geliştiriyoruz.',
      },
    ],
    availableToOrder: 'Talep Edilebilir',
    integratedService: 'Entegre Hizmet',
    requestServiceContact: 'Hizmet Talebi İçin İletişime Geçin',

    pricingTag: '••• Paketler ve Fiyatlandırma •••',
    pricingTitle: 'İşletmeniz İçin En Uygun Planı Seçin',
    pricingDesc: 'Temel QR menüden başlayarak eksiksiz bulut POS, mutfak ve salon otomasyonuna kadar esnek paketler.',
    monthlyBilling: 'Aylık Ödeme',
    yearlyBilling: 'Yıllık Ödeme',
    savePercent: '%20 İndirim 🎉',
    perMonth: '/ Aylık',
    monthNoCommitment: 'Taahhütsüz aylık faturalandırma',
    litePlanName: 'Başlangıç Paketi (Lite)',
    liteCategory: 'Kafeler ve Yeni Girişimler ☕',
    litePeriodNote: 'Yıllık peşin ödeme: 4.200 TL',
    liteTables: '15 Masaya Kadar',
    plusPlanName: 'Standart Paket (Plus)',
    plusCategory: 'Restoranlar İçin En Popüler 🌟',
    plusPeriodNote: 'Yıllık peşin ödeme: 8.160 TL',
    plusTables: '35 Masaya Kadar',
    proPlanName: 'Tam Kapsamlı Pro Paket (Pro)',
    proCategory: 'Eksiksiz & Limitsiz Çözüm 🚀',
    proPeriodNote: 'Yıllık peşin ödeme: 12.600 TL',
    proTables: 'Sınırsız Masa 🚀',
    includedFeatures: 'Pakete Dahil Özellikler:',
    liteFeatures: [
      '15 masaya kadar interaktif QR menü sistemi',
      'Hızlı ve pratik sipariş alma',
      'Anında ürün, fiyat ve kategori güncelleme',
      'Ziyaretçi ve sipariş istatistikleri paneli',
      'Çoklu dil desteği (Türkçe, Arapça, İngilizce)',
      'WhatsApp teknik destek hattı',
    ],
    plusFeatures: [
      'Lite paketteki tüm özellikler',
      'Bulut POS Kasa & Adisyon Satış Sistemi',
      'Termal fiş ve fatura yazıcı desteği (80mm / 58mm)',
      'Masa, paket servis ve gel-al sipariş yönetimi',
      'Günlük ve aylık detaylı satış raporları',
      '35 masaya kadar masa yönetimi',
    ],
    proFeatures: [
      'Plus paketteki tüm özellikler (QR Menü + Bulut POS)',
      'Akıllı Mutfak Ekranı (KDS) sistemi',
      'Müşteri Sıra Çağrı TV Ekranı',
      'Garson Tablet Sipariş Uygulaması',
      'Kurye & Teslimat Takip Sistemi',
      'Sınırsız masa ve sipariş kapasitesi',
      '7/24 Öncelikli VIP Teknik Destek',
    ],
    selectPlanButton: 'Bu Paketi Seç ve Başla',

    footerDesc: 'Restoran, kafe ve işletmeler için yeni nesil bulut menü ve otomasyon teknolojileri.',
    footerProducts: 'Ürünlerimiz',
    footerSocial: 'Sosyal Medya',
    footerContactUs: 'İletişim',
    footerRights: 'Tüm Hakları Saklıdır © Menu Pro - Dijital Restoran Çözümleri',
    footerPrivacy: 'Gizlilik Politikası',
    footerTerms: 'Kullanım Koşulları',
    footerKvkk: 'KVKK ve Veri Koruma',
  },

  en: {
    dir: 'ltr',
    heroTitle: 'Digital QR Menu & Restaurant POS System',
    heroSubtitle: (brand) => `With the digital QR menu system from ${brand}, your customers order smoothly and fast while you manage your entire restaurant from one place... Paperless, effortless, and without delay.`,
    heroChecklist: [
      'Fully responsive across all devices (Mobile, Tablet, Desktop).',
      'Dedicated QR Code for faster and easier ordering.',
      'Secure ordering with phone number OTP verification.',
      'Multi-language menu display (Arabic, Turkish, English).',
      'Supports all order types (Dine-in, Takeaway, Home Delivery).',
      'Flexible payment options: Cash, Credit Card / POS, Bank Transfer, or COD.',
      'Working hours management and social media integration.',
    ],
    subscribeNow: 'Subscribe Now & Start',
    tryLiveMenu: 'Try Live Demo Menu',

    whatYouGetTag: 'More than just a POS | Comprehensive Restaurant Cloud Platform',
    whatYouGetTitle: 'What Will You Get With Menu Pro Subscription?',
    whatYouGetDesc: 'An all-in-one cloud platform syncing dining tables, cashier POS, kitchen display screens (KDS), waiter tablets, and delivery apps seamlessly.',
    featuresGrid: [
      {
        id: '01',
        num: '01',
        title: 'Digital QR Menu Website',
        category: 'For Customers',
        desc: 'Interactive digital menu allowing customers to browse dishes, view ingredients, and place orders smoothly.',
        tag: 'Included in Cloud Plan',
      },
      {
        id: '02',
        num: '02',
        title: 'Central Admin Dashboard',
        category: 'For Management',
        desc: 'Real-time management dashboard to update items, prices, categories, and business settings anytime.',
        tag: 'Included in Cloud Plan',
      },
      {
        id: '03',
        num: '03',
        title: 'Cloud POS Cashier System',
        category: 'For Cashier',
        desc: 'Fast sales processing, receipt printing, split bills, and touchscreen support for cashier staff.',
        tag: 'Included in Cloud Plan',
      },
      {
        id: '04',
        num: '04',
        title: 'Kitchen Display System (KDS)',
        category: 'For Kitchen',
        desc: 'Live kitchen screen to organize incoming tickets, track prep timers, and notify staff when orders are ready.',
        tag: 'Included in Cloud Plan',
      },
      {
        id: '05',
        num: '05',
        title: 'Waiter Tablet App',
        category: 'For Floor Staff',
        desc: 'Allows floor servers to take table orders directly and dispatch them immediately to the kitchen and POS.',
        tag: 'Included in Cloud Plan',
      },
      {
        id: '06',
        num: '06',
        title: 'Delivery Dispatch Hub',
        category: 'For Delivery Hub',
        desc: 'Enables managers to assign orders to delivery couriers and monitor live dispatch statuses and payments.',
        tag: 'Included in Cloud Plan',
      },
      {
        id: '07',
        num: '07',
        title: 'Mobile Driver App',
        category: 'For Drivers',
        desc: 'Lightweight driver app for one-touch pickup confirmation and GPS route navigation directly to customer addresses.',
        tag: 'Included in Cloud Plan',
      },
      {
        id: '08',
        num: '08',
        title: 'Order Queue Display Screen',
        category: 'For Waiting Area',
        desc: 'Shows live order readiness numbers with visual and audio chimes on TV screens for smooth pickups.',
        tag: 'Included in Cloud Plan',
      },
    ],

    dashboardTitle: 'Management Dashboard & Live Analytics',
    dashboardDesc: 'Comprehensive cloud dashboard displaying sales metrics, popular dishes, customer trends, and exportable financial reports to manage operations from anywhere.',
    dashboardPoints: [
      'Accurate real-time sales and revenue reports',
      'Staff performance tracking from any device',
      'Instant menu, pricing, and category editing',
      'Discount coupons, promos, and banner controls',
      'Continuous cloud updates and dedicated technical support',
      'WhatsApp and social media integration',
      'Rich operational tools to scale your business',
    ],

    posTitle: 'Cloud POS & Billing System',
    posDesc: 'Modern, high-speed cloud cashier system designed to streamline orders, split bills, and print kitchen thermal receipts.',
    posPoints: [
      'Instant sync with Waiter Tablets and QR table orders',
      'Unified management for Dine-in, Takeaway, and Delivery orders',
      'Automatic receipt routing to dedicated thermal printers (80mm / 58mm)',
      'Multiple payment methods: Cash, Credit Card, or Bank Transfer',
      'Discounts, custom delivery fees, and tax calculations',
      'Customer database and loyalty tracking',
      'Fast, reliable, and offline-resilient architecture',
      'Compatible with PCs, tablets, and touchscreen POS terminals',
    ],

    waiterTitle: 'Waiter Tablet Ordering System',
    waiterDesc: 'Empowers dining room servers to take orders tableside and relay them instantly to the kitchen display and POS cashier.',
    waiterSubtitle: 'Direct From Table to Kitchen Staff:',
    waiterSubdesc: 'Servers register table orders in seconds; orders appear immediately on the chef KDS display, cutting waiting time significantly.',
    waiterBadge: 'Fast Customer Service',
    waiterImgDesc: 'Instant order capture with real-time sync to kitchen and cashier',

    kdsTitle: 'Kitchen Display System (KDS)',
    kdsDesc: 'Digital kitchen display that organizes incoming food tickets by station, tracks preparation times, and eliminates paper ticket mess.',
    kdsPoints: [
      'Clean, high-contrast chef-friendly user interface',
      'Filter orders by preparation station (Grill, Bar, Desserts)',
      'Automatic thermal kitchen ticket printing capability',
      'Instant audio and visual alerts when food is ready',
      'Automatic status sync with the Customer TV Queue screen',
    ],

    queueTitle: 'Customer Queue & TV Call Screen',
    queueDesc: 'Keeps dining rooms orderly by displaying preparing vs. ready order ticket numbers clearly on customer-facing TV screens.',
    queueSubtitle: 'Live Status for Preparing & Ready Orders:',
    queueSubdesc: 'Customers see their exact order status on screen, with audio notifications when ready for pickup.',

    servicesTag: '••• Professional Value-Added Services •••',
    servicesTitle: 'Specialized Business Services',
    servicesDesc: 'We handle the fine technical and branding details so your restaurant delivers top-notch customer experiences.',
    servicesCards: [
      {
        id: 'ads_design',
        badge: 'Graphic Design 🎨',
        title: 'Promotional Ad Design',
        desc: 'Custom high-converting promotional banners and social media creatives for your restaurant.',
      },
      {
        id: 'menu_entry',
        badge: 'Turnkey Setup ⚡',
        title: 'Full Menu & Item Onboarding',
        desc: 'Our team will upload your entire menu, item descriptions, photos, and modifiers for you.',
      },
      {
        id: 'google_maps_connect',
        badge: 'Local SEO 📍',
        title: 'Google Maps & Business Setup',
        desc: 'We link your digital menu directly to your verified Google Business Profile to attract local searchers.',
      },
      {
        id: 'custom_domain_connect',
        badge: 'Custom Domain VIP 🌐',
        title: 'Custom Domain (yourname.com)',
        desc: 'Connect your own branded domain to your digital menu platform for maximum prestige.',
      },
      {
        id: 'delivery_connect',
        badge: 'Fleet Sync 🛵',
        title: 'Delivery Fleet Integration',
        desc: 'Connect your restaurant with local delivery courier systems to avoid dispatch delays.',
      },
      {
        id: 'mobile_app_dev',
        badge: 'Exclusive App 📱',
        title: 'Custom Mobile App (iOS & Android)',
        desc: 'Launch a dedicated native mobile app under your restaurant name on App Store & Google Play.',
      },
    ],
    availableToOrder: 'Available on Request',
    integratedService: 'Integrated Service',
    requestServiceContact: 'Request a Service - Contact Us',

    pricingTag: '••• Plans & Pricing •••',
    pricingTitle: 'Choose the Right Plan for Your Restaurant',
    pricingDesc: 'Flexible operational packages starting from digital QR menus to full-scale Cloud POS, Waiter, and Kitchen automation.',
    monthlyBilling: 'Monthly Billing',
    yearlyBilling: 'Yearly Billing',
    savePercent: 'Save 20% 🎉',
    perMonth: '/ month',
    monthNoCommitment: 'No commitment monthly invoice',
    litePlanName: 'Starter Plan (Lite)',
    liteCategory: 'For Cafes & Small Startups ☕',
    litePeriodNote: 'Billed annually at 4,200 TL',
    liteTables: 'Up to 15 Tables',
    plusPlanName: 'Standard Plan (Plus)',
    plusCategory: 'Most Popular for Restaurants 🌟',
    plusPeriodNote: 'Billed annually at 8,160 TL',
    plusTables: 'Up to 35 Tables',
    proPlanName: 'Full Professional Plan (Pro)',
    proCategory: 'Complete Unlimited Solution 🚀',
    proPeriodNote: 'Billed annually at 12,600 TL',
    proTables: 'Unlimited Tables 🚀',
    includedFeatures: 'Included Features:',
    liteFeatures: [
      'Interactive QR digital menu for up to 15 tables',
      'Flexible digital order receiving',
      'Instant item, price, and category updates',
      'Visitor and order analytics dashboard',
      'Multi-language support (Arabic / Turkish / English)',
      'Dedicated WhatsApp technical support',
    ],
    plusFeatures: [
      'All features in Lite Plan',
      'Cloud POS Cashier & Billing System',
      'Thermal receipt printer support (80mm / 58mm)',
      'Dine-in, Takeaway, and Delivery management',
      'Daily and monthly sales reports',
      'Support for up to 35 tables',
    ],
    proFeatures: [
      'All features in Plus Plan (QR Menu + Cloud POS)',
      'Smart Kitchen Display System (KDS)',
      'Customer Queue & TV Call Screen',
      'Waiter Tablet App for tableside ordering',
      'Delivery Driver & Courier App',
      'Unlimited tables and orders',
      '24/7 Priority VIP Technical Support',
    ],
    selectPlanButton: 'Choose Plan & Get Started',

    footerDesc: 'Next-generation cloud restaurant management and digital menu systems.',
    footerProducts: 'Products',
    footerSocial: 'Social Media',
    footerContactUs: 'Contact Us',
    footerRights: 'All Rights Reserved © Menu Pro - Cloud Restaurant Solutions',
    footerPrivacy: 'Privacy Policy',
    footerTerms: 'Terms of Use',
    footerKvkk: 'Data Protection (KVKK)',
  }
};
