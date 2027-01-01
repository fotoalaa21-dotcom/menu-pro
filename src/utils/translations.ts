export type AppLanguage = 'ar' | 'en' | 'tr';

export interface TranslationDictionary {
  // Navigation & Common
  home: string;
  navFeatures: string;
  navServices: string;
  navPricing: string;
  navSupport: string;
  menu: string;
  cart: string;
  checkout: string;
  myOrders: string;
  offers: string;
  restaurantInfo: string;
  about: string;
  reviews: string;
  table: string;
  open: string;
  openNow: string;
  closed: string;
  callWaiter: string;
  callWaiterPrompt: string;
  login: string;
  subscribe: string;
  subscribePlan: string;
  adminPanel: string;
  language: string;
  currency: string;
  
  // Search & Categories
  search: string;
  searchPlaceholder: string;
  allCategories: string;
  specialOffers: string;
  all: string;
  noItemsFound: string;
  
  // Dish & Item
  addToCart: string;
  addShort: string;
  outOfStock: string;
  available: string;
  price: string;
  details: string;
  ingredients: string;
  spicy: string;
  specialOffer: string;
  popular: string;
  popularBadge: string;
  beforeDiscount: string;
  vatIncluded: string;

  // Service Type & Header Badges
  deliveryService: string;
  takeawayService: string;
  dineInService: string;
  tableService: string;
  openNowBadge: string;
  closedNowBadge: string;
  
  // Waiter Call
  waiterModalTitle: string;
  waiterModalSubtitle: string;
  reasonBill: string;
  reasonWater: string;
  reasonCutlery: string;
  reasonHelp: string;
  reasonOrder: string;
  sendCall: string;
  callSentSuccess: string;
  cancel: string;
  close: string;
  
  // Cart & Order
  cartTitle: string;
  emptyCart: string;
  emptyCartPrompt: string;
  orderType: string;
  dineIn: string;
  takeaway: string;
  delivery: string;
  reservation: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  bookingDate: string;
  bookingTime: string;
  orderNotes: string;
  notesPlaceholder: string;
  paymentMethod: string;
  payCash: string;
  payCard: string;
  payOnline: string;
  subtotal: string;
  tax: string;
  serviceCharge: string;
  total: string;
  confirmOrder: string;
  orderSuccessTitle: string;
  orderSuccessMessage: string;
  
  // Orders & Invoice Tracking
  liveOrdersTitle: string;
  noActiveOrders: string;
  statusPending: string;
  statusPreparing: string;
  statusReady: string;
  statusServed: string;
  statusDelivered: string;
  orderNumber: string;
  orderTime: string;
  viewReceipt: string;
  downloadInvoice: string;
  
  // Reviews & Feedback
  rateExperience: string;
  reviewTitle: string;
  reviewCommentPlaceholder: string;
  submitReview: string;
  reviewSuccess: string;
  aspectFoodQuality: string;
  aspectSpeed: string;
  aspectCleanliness: string;
  aspectStaff: string;
  aspectVibe: string;
  
  // Restaurant Info
  aboutRestaurant: string;
  workingHours: string;
  address: string;
  contactNumber: string;
  wifiNetwork: string;
  wifiPassword: string;
  connectWifi: string;
  copyPassword: string;
  copied: string;
  socialMedia: string;
  openInMaps: string;
}

export const translations: Record<AppLanguage, TranslationDictionary> = {
  ar: {
    home: 'الرئيسية',
    navFeatures: 'المميزات',
    navServices: 'الخدمات',
    navPricing: 'الباقات والأسعار',
    navSupport: 'الدعم الفني',
    menu: 'قائمة الطعام',
    cart: 'سلة الطلبات',
    checkout: 'الدفع والطلب',
    myOrders: 'طلباتي والفاتورة',
    offers: 'العروض الخاصة',
    restaurantInfo: 'عن المطعم والواي فاي',
    about: 'عن المطعم',
    reviews: 'التقييمات والآراء',
    table: 'طاولة',
    open: 'مفتوح',
    openNow: 'مفتوح الآن',
    closed: 'مغلق حالياً',
    callWaiter: 'نداء النادل',
    callWaiterPrompt: 'اطلب مساعدة سريعة أو الفاتورة لطاولتك',
    login: 'تسجيل الدخول',
    subscribe: 'اشترك الآن',
    subscribePlan: 'اشترك في الباقة الآن',
    adminPanel: 'لوحة الإدارة',
    language: 'اللغة',
    currency: '₺',
    
    search: 'بحث',
    searchPlaceholder: 'ابحث عن طبق، وجبة، برجر، أو مشروب...',
    allCategories: 'الكل 🍽️',
    specialOffers: 'العروض الخاصة',
    all: 'الكل',
    noItemsFound: 'لم يتم العثور على أطباق مطابقة لبحثك',
    
    addToCart: 'إضافة للطلب',
    addShort: '+ إضافة',
    outOfStock: 'غير متوفر حالياً',
    available: 'متوفر',
    price: 'السعر',
    details: 'التفاصيل',
    ingredients: 'المكونات',
    spicy: 'حار 🌶️',
    specialOffer: 'عرض خاص',
    popular: 'الأكثر طلباً 🔥',
    popularBadge: 'الأكثر طلباً 🔥',
    beforeDiscount: 'قبل الخصم',
    vatIncluded: 'الأسعار شاملة ضريبة القيمة المضافة',

    deliveryService: 'توصيل',
    takeawayService: 'سفري',
    dineInService: 'صالة',
    tableService: 'طاولة',
    openNowBadge: 'مفتوح الآن',
    closedNowBadge: 'مغلق حالياً',
    
    waiterModalTitle: 'طلب خدمة أو نداء النادل 🔔',
    waiterModalSubtitle: 'سيصل النادل فوراً إلى طاولتك لخدمتك',
    reasonBill: 'طلب الحساب / الفاتورة 💳',
    reasonWater: 'طلب ماء أو كؤوس 💧',
    reasonCutlery: 'مناديل أو شوك إضافية 🍴',
    reasonHelp: 'مساعدة عامة في الطلب 🛎️',
    reasonOrder: 'أخذ الطلب يدوياً 📝',
    sendCall: 'إرسال نداء للنادل الآن',
    callSentSuccess: 'تم إرسال النداء بنجاح! النادل في طريقه إليك.',
    cancel: 'إلغاء',
    close: 'إغلاق',
    
    cartTitle: 'سلة الطلبات الخاصة بك',
    emptyCart: 'سلة طلباتك فارغة',
    emptyCartPrompt: 'استكشف قائمة الطعام اللذيذة وأضف وجباتك المفضلة!',
    orderType: 'نوع الطلب:',
    dineIn: 'صالة (على الطاولة)',
    takeaway: 'استلام سفري (Takeaway)',
    delivery: 'توصيل للمنزل (Delivery)',
    reservation: 'حجز طاولة مسبق',
    customerName: 'الاسم الكريم:',
    customerPhone: 'رقم الهاتف / الواتساب:',
    customerAddress: 'عنوان التوصيل بالتفصيل:',
    bookingDate: 'تاريخ الحجز:',
    bookingTime: 'وقت الحجز:',
    orderNotes: 'ملاحظات إضافية على الطلب:',
    notesPlaceholder: 'مثال: بدون بصل، صوص إضافي، درجة استواء...',
    paymentMethod: 'طريقة الدفع المفضلة:',
    payCash: 'دفع نقدي (كاش)',
    payCard: 'بطاقة بنكية (POS)',
    payOnline: 'دفع إلكتروني سريع',
    subtotal: 'المجموع الفرعي:',
    tax: 'ضريبة القيمة المضافة (15%):',
    serviceCharge: 'رسوم الخدمة:',
    total: 'الإجمالي النهائي:',
    confirmOrder: 'تأكيد وإرسال الطلب للمطبخ 🚀',
    orderSuccessTitle: 'تم استلام طلبك بنجاح!',
    orderSuccessMessage: 'تم إرسال طلبك إلى المطبخ فوراً وجاري تحضيره بأشهى مذاق.',
    
    liveOrdersTitle: 'متابعة الطلبات المباشرة والفاتورة',
    noActiveOrders: 'لا توجد طلبات نشطة حالياً لهذه الطاولة',
    statusPending: 'قيد الانتظار ⏳',
    statusPreparing: 'جاري التحضير في المطبخ 👨‍🍳',
    statusReady: 'جاهز للتقديم 🍽️',
    statusServed: 'تم التقديم على الطاولة ✨',
    statusDelivered: 'تم الاستلام / الدفع ✔️',
    orderNumber: 'رقم الطلب:',
    orderTime: 'الوقت:',
    viewReceipt: 'عرض الفاتورة الإلكترونية',
    downloadInvoice: 'تحميل الفاتورة PDF',
    
    rateExperience: 'قيم تجربتك معنا ⭐',
    reviewTitle: 'رأيك يهمنا ويساعدنا على التطور',
    reviewCommentPlaceholder: 'أخبرنا برأيك في جودة الطعام والخدمة...',
    submitReview: 'إرسال التقييم',
    reviewSuccess: 'شكراً جزيلاً لتقييمك الرائع!',
    aspectFoodQuality: 'طعم وجودة الأكل',
    aspectSpeed: 'سرعة التحضير',
    aspectCleanliness: 'نظافة المكان',
    aspectStaff: 'لباقة الموظفين',
    aspectVibe: 'أجواء المطعم',
    
    aboutRestaurant: 'معلومات المطعم والتواصل',
    workingHours: 'ساعات العمل:',
    address: 'العنوان والموقع:',
    contactNumber: 'رقم التواصل المباشر:',
    wifiNetwork: 'شبكة الواي فاي للضيوف (WiFi):',
    wifiPassword: 'كلمة مرور الواي فاي:',
    connectWifi: 'اتصل بالواي فاي',
    copyPassword: 'نسخ كلمة السر',
    copied: 'تم النسخ!',
    socialMedia: 'تابعنا على مواقع التواصل:',
    openInMaps: 'فتح الموقع في خرائط Google',
  },

  tr: {
    home: 'Ana Sayfa',
    navFeatures: 'Özellikler',
    navServices: 'Hizmetler',
    navPricing: 'Paketler & Fiyatlar',
    navSupport: 'Destek',
    menu: 'Menü',
    cart: 'Sepetim',
    checkout: 'Ödeme & Sipariş',
    myOrders: 'Siparişlerim & Fatura',
    offers: 'Özel Fırsatlar',
    restaurantInfo: 'Restoran & Wi-Fi',
    about: 'Hakkında',
    reviews: 'Yorumlar & Değerlendirmeler',
    table: 'Masa',
    open: 'Açık',
    openNow: 'Şimdi Açık',
    closed: 'Şu Anda Kapalı',
    callWaiter: 'Garson Çağır',
    callWaiterPrompt: 'Masanız için hızlı servis veya hesap isteyin',
    login: 'Giriş Yap',
    subscribe: 'Hemen Başla',
    subscribePlan: 'Pakete Şimdi Katılın',
    adminPanel: 'Yönetim Paneli',
    language: 'Dil',
    currency: '₺',
    
    search: 'Ara',
    searchPlaceholder: 'Yemek, burger, pizza, içecek veya tatlı ara...',
    allCategories: 'Tümü 🍽️',
    specialOffers: 'Özel Fırsatlar',
    all: 'Tümü',
    noItemsFound: 'Aramanızla eşleşen ürün bulunamadı',
    
    addToCart: 'Sepete Ekle',
    addShort: '+ Ekle',
    outOfStock: 'Tükendi',
    available: 'Mevcut',
    price: 'Fiyat',
    details: 'Detaylar',
    ingredients: 'İçindekiler',
    spicy: 'Acılı 🌶️',
    specialOffer: 'Özel Fırsat',
    popular: 'En Çok Satan 🔥',
    popularBadge: 'En Çok Satan 🔥',
    beforeDiscount: 'İndirim Öncesi',
    vatIncluded: 'Fiyatlara KDV dahildir',

    deliveryService: 'Teslimat',
    takeawayService: 'Gel-Al',
    dineInService: 'Masa Servisi',
    tableService: 'Masa',
    openNowBadge: 'Şimdi Açık',
    closedNowBadge: 'Şu An Kapalı',
    
    waiterModalTitle: 'Garson Çağır & Hizmet İste 🔔',
    waiterModalSubtitle: 'Garsonumuz masanıza hemen yönlendirilecektir',
    reasonBill: 'Hesap / Fatura İste 💳',
    reasonWater: 'Su veya Bardak İste 💧',
    reasonCutlery: 'Ekstra Peçete / Çatal Bıçak 🍴',
    reasonHelp: 'Sipariş için Yardım 🛎️',
    reasonOrder: 'Masada Sipariş Al 📝',
    sendCall: 'Garsonu Şimdi Çağır',
    callSentSuccess: 'Talebiniz iletildi! Garsonumuz masanıza geliyor.',
    cancel: 'İptal',
    close: 'Kapat',
    
    cartTitle: 'Sipariş Sepetiniz',
    emptyCart: 'Sepetiniz henüz boş',
    emptyCartPrompt: 'Lezzetli menümüzü inceleyin ve dilediğiniz yemekleri ekleyin!',
    orderType: 'Sipariş Türü:',
    dineIn: 'Masada Servis (Dine-in)',
    takeaway: 'Gel-Al (Paket)',
    delivery: 'Adrese Teslimat (Paket Servis)',
    reservation: 'Masa Rezervasyonu',
    customerName: 'Adınız Soyadınız:',
    customerPhone: 'Telefon / WhatsApp Numarası:',
    customerAddress: 'Teslimat Adresi (Açık Adres):',
    bookingDate: 'Rezervasyon Tarihi:',
    bookingTime: 'Rezervasyon Saati:',
    orderNotes: 'Sipariş Notu:',
    notesPlaceholder: 'Örn: Soğansız olsun, ekstra sos, pişme derecesi...',
    paymentMethod: 'Ödeme Yöntemi:',
    payCash: 'Nakit Ödeme',
    payCard: 'Kredi / Banka Kartı (POS)',
    payOnline: 'Hızlı Online Ödeme',
    subtotal: 'Ara Toplam:',
    tax: 'KDV (%15):',
    serviceCharge: 'Servis Bedeli:',
    total: 'Genel Toplam:',
    confirmOrder: 'Siparişi Onayla & Mutfağa Gönder 🚀',
    orderSuccessTitle: 'Siparişiniz Alındı!',
    orderSuccessMessage: 'Siparişiniz mutfağa iletildi ve özenle hazırlanıyor.',
    
    liveOrdersTitle: 'Canlı Sipariş Takibi & Fatura',
    noActiveOrders: 'Bu masa için şu anda aktif sipariş bulunmuyor',
    statusPending: 'Bekliyor ⏳',
    statusPreparing: 'Mutfakta Hazırlanıyor 👨‍🍳',
    statusReady: 'Servise Hazır 🍽️',
    statusServed: 'Masaya Sunuldu ✨',
    statusDelivered: 'Tamamlandı / Ödendi ✔️',
    orderNumber: 'Sipariş No:',
    orderTime: 'Saat:',
    viewReceipt: 'Elektronik Faturayı Görüntüle',
    downloadInvoice: 'Faturayı PDF İndir',
    
    rateExperience: 'Deneyiminizi Değerlendirin ⭐',
    reviewTitle: 'Görüşleriniz bizim için çok değerli',
    reviewCommentPlaceholder: 'Yemek kalitesi ve servis hakkındaki deneyiminizi yazın...',
    submitReview: 'Yorumu Gönder',
    reviewSuccess: 'Değerli yorumunuz için çok teşekkür ederiz!',
    aspectFoodQuality: 'Yemek Lezzeti & Kalitesi',
    aspectSpeed: 'Servis Hızı',
    aspectCleanliness: 'Mekan Temizliği',
    aspectStaff: 'Personel İlgisi & Nezaket',
    aspectVibe: 'Mekan Atmosferi',
    
    aboutRestaurant: 'Restoran Bilgileri & İletişim',
    workingHours: 'Çalışma Saatleri:',
    address: 'Adres & Konum:',
    contactNumber: 'Doğrudan İletişim Numarası:',
    wifiNetwork: 'Misafir Wi-Fi Ağı:',
    wifiPassword: 'Wi-Fi Şifresi:',
    connectWifi: 'Wi-Fi Ağına Bağlan',
    copyPassword: 'Şifreyi Kopyala',
    copied: 'Kopyalandı!',
    socialMedia: 'Sosyal Medyada Bizi Takip Edin:',
    openInMaps: 'Google Haritalar\'da Aç',
  },

  en: {
    home: 'Home',
    navFeatures: 'Features',
    navServices: 'Services',
    navPricing: 'Pricing & Plans',
    navSupport: 'Support',
    menu: 'Menu',
    cart: 'Cart',
    checkout: 'Checkout & Order',
    myOrders: 'My Orders & Bill',
    offers: 'Special Deals',
    restaurantInfo: 'About & Wi-Fi',
    about: 'About',
    reviews: 'Reviews & Ratings',
    table: 'Table',
    open: 'Open',
    openNow: 'Open Now',
    closed: 'Currently Closed',
    callWaiter: 'Call Waiter',
    callWaiterPrompt: 'Request quick assistance or your table bill',
    login: 'Login',
    subscribe: 'Get Started',
    subscribePlan: 'Subscribe to Plan',
    adminPanel: 'Admin Dashboard',
    language: 'Language',
    currency: '₺',
    
    search: 'Search',
    searchPlaceholder: 'Search for a dish, burger, pizza, drink...',
    allCategories: 'All 🍽️',
    specialOffers: 'Special Offers',
    all: 'All',
    noItemsFound: 'No dishes found matching your search',
    
    addToCart: 'Add to Order',
    addShort: '+ Add',
    outOfStock: 'Sold Out',
    available: 'Available',
    price: 'Price',
    details: 'Details',
    ingredients: 'Ingredients',
    spicy: 'Spicy 🌶️',
    specialOffer: 'Special Offer',
    popular: 'Best Seller 🔥',
    popularBadge: 'Best Seller 🔥',
    beforeDiscount: 'Original Price',
    vatIncluded: 'Prices include VAT',

    deliveryService: 'Delivery',
    takeawayService: 'Takeaway',
    dineInService: 'Dine-In',
    tableService: 'Table',
    openNowBadge: 'Open Now',
    closedNowBadge: 'Closed Now',
    
    waiterModalTitle: 'Call Server & Request Service 🔔',
    waiterModalSubtitle: 'A team member will attend to your table shortly',
    reasonBill: 'Request the Bill / Receipt 💳',
    reasonWater: 'Bring Water / Glasses 💧',
    reasonCutlery: 'Extra Napkins / Cutlery 🍴',
    reasonHelp: 'General Assistance 🛎️',
    reasonOrder: 'Take Order at Table 📝',
    sendCall: 'Call Waiter Now',
    callSentSuccess: 'Request sent! Your server is on the way.',
    cancel: 'Cancel',
    close: 'Close',
    
    cartTitle: 'Your Order Cart',
    emptyCart: 'Your cart is empty',
    emptyCartPrompt: 'Explore our delicious menu and add your favorite dishes!',
    orderType: 'Order Type:',
    dineIn: 'Dine-In (Table Service)',
    takeaway: 'Takeaway (Pick-up)',
    delivery: 'Home Delivery',
    reservation: 'Table Reservation',
    customerName: 'Your Name:',
    customerPhone: 'Phone / WhatsApp Number:',
    customerAddress: 'Detailed Delivery Address:',
    bookingDate: 'Reservation Date:',
    bookingTime: 'Reservation Time:',
    orderNotes: 'Special Instructions:',
    notesPlaceholder: 'E.g. No onions, extra sauce, cooking preference...',
    paymentMethod: 'Payment Method:',
    payCash: 'Cash Payment',
    payCard: 'Debit / Credit Card (POS)',
    payOnline: 'Fast Online Payment',
    subtotal: 'Subtotal:',
    tax: 'VAT (15%):',
    serviceCharge: 'Service Fee:',
    total: 'Grand Total:',
    confirmOrder: 'Confirm & Send Order to Kitchen 🚀',
    orderSuccessTitle: 'Order Placed Successfully!',
    orderSuccessMessage: 'Your order has been sent to the kitchen and is being freshly prepared.',
    
    liveOrdersTitle: 'Live Order Tracking & Invoice',
    noActiveOrders: 'No active orders found for this table',
    statusPending: 'Pending ⏳',
    statusPreparing: 'Preparing in Kitchen 👨‍🍳',
    statusReady: 'Ready to Serve 🍽️',
    statusServed: 'Served at Table ✨',
    statusDelivered: 'Completed & Paid ✔️',
    orderNumber: 'Order #:',
    orderTime: 'Time:',
    viewReceipt: 'View Digital Receipt',
    downloadInvoice: 'Download Invoice PDF',
    
    rateExperience: 'Rate Your Experience ⭐',
    reviewTitle: 'We value your feedback',
    reviewCommentPlaceholder: 'Share your thoughts on food quality, speed, and service...',
    submitReview: 'Submit Review',
    reviewSuccess: 'Thank you for your valuable feedback!',
    aspectFoodQuality: 'Food Flavor & Quality',
    aspectSpeed: 'Service Speed',
    aspectCleanliness: 'Cleanliness',
    aspectStaff: 'Staff Hospitality',
    aspectVibe: 'Atmosphere',
    
    aboutRestaurant: 'Restaurant Info & Contact',
    workingHours: 'Working Hours:',
    address: 'Location & Address:',
    contactNumber: 'Direct Contact Number:',
    wifiNetwork: 'Guest Wi-Fi Network:',
    wifiPassword: 'Wi-Fi Password:',
    connectWifi: 'Connect to Wi-Fi',
    copyPassword: 'Copy Password',
    copied: 'Copied!',
    socialMedia: 'Follow Us on Social Media:',
    openInMaps: 'Open in Google Maps',
  },
};

/**
 * Common Category dictionary for auto-translating standard categories if custom translations aren't defined
 */
export const CATEGORY_TRANSLATIONS: Record<string, { tr: string; en: string }> = {
  'الكل 🍽️': { tr: 'Tümü 🍽️', en: 'All 🍽️' },
  'الكل': { tr: 'Tümü', en: 'All' },
  'العروض الخاصة 🎁': { tr: 'Özel Fırsatlar 🎁', en: 'Special Offers 🎁' },
  'العروض الخاصة': { tr: 'Özel Fırsatlar', en: 'Special Offers' },
  'قسم الشاورما 🌯': { tr: 'Döner Çeşitleri 🌯', en: 'Shawarma Section 🌯' },
  'شاورما 🌯': { tr: 'Döner 🌯', en: 'Shawarma 🌯' },
  'شاورما': { tr: 'Döner & Dürüm', en: 'Shawarma' },
  'عس القورما': { tr: 'Özel Döner', en: 'Special Shawarma' },
  'مندووش القرى': { tr: 'Köy Sandviçi', en: 'Rustic Sandwich' },
  'الوجبات الكبرى': { tr: 'Büyük Menüler', en: 'Value Meals' },
  'سندويش الغربي والمشاوي 🥪': { tr: 'Batı & Izgara Dürümler 🥪', en: 'Western & Grill Sandwiches 🥪' },
  'سندويش 🥪': { tr: 'Sandviçler 🥪', en: 'Sandwiches 🥪' },
  'وجبات الغربي 🍗': { tr: 'Batı Usulü Yemekler 🍗', en: 'Western Meals 🍗' },
  'البرجر والشاورما 🍔': { tr: 'Burger & Döner 🍔', en: 'Burgers & Shawarma 🍔' },
  'البرجر والوجبات 🍔': { tr: 'Burger & Yemekler 🍔', en: 'Burgers & Meals 🍔' },
  'برجر': { tr: 'Burgerler', en: 'Burgers' },
  'البيتزا والوجبات 🍕': { tr: 'Pizza & Ana Yemekler 🍕', en: 'Pizza & Main Dishes 🍕' },
  'قسم البيتزا 🍕': { tr: 'Pizzalar 🍕', en: 'Pizza Section 🍕' },
  'بيتزا': { tr: 'Pizzalar', en: 'Pizza' },
  'الأرز والمناسف 🍚': { tr: 'Pilav & Menfese 🍚', en: 'Rice & Mansaf 🍚' },
  'المشويات واللحوم 🥩': { tr: 'Izgaralar & Etler 🥩', en: 'Grills & BBQ 🥩' },
  'مشاوي': { tr: 'Izgaralar', en: 'Grills' },
  'قسم المعكرونة 🍝': { tr: 'Makarnalar 🍝', en: 'Pasta Section 🍝' },
  'المقبلات والسلطات 🥗': { tr: 'Mezeler & Salatalar 🥗', en: 'Appetizers & Salads 🥗' },
  'قسم السلطات 🥗': { tr: 'Salatalar 🥗', en: 'Salads Section 🥗' },
  'المقبلات 🧆': { tr: 'Mezeler 🧆', en: 'Appetizers 🧆' },
  'مقبلات': { tr: 'Mezeler', en: 'Appetizers' },
  'سلطات': { tr: 'Salatalar', en: 'Salads' },
  'الأطباق الرئيسية 🍖': { tr: 'Ana Yemekler 🍖', en: 'Main Courses 🍖' },
  'القهوة والمشروبات الساخنة ☕': { tr: 'Kahve & Sıcak İçecekler ☕', en: 'Coffee & Hot Drinks ☕' },
  'المشروبات والحلويات 🥤': { tr: 'İçecekler & Tatlılar 🥤', en: 'Drinks & Desserts 🥤' },
  'المشروبات الباردة والعصائر 🍹': { tr: 'Soğuk İçecekler & Meyve Suları 🍹', en: 'Cold Drinks & Juices 🍹' },
  'مشروبات': { tr: 'İçecekler', en: 'Beverages' },
  'الكوكتيلات وسلطات الفواكه 🍨': { tr: 'Kokteyller & Meyve Tabakları 🍨', en: 'Cocktails & Fruit Salads 🍨' },
  'الحلويات والوافل والكريب 🧇': { tr: 'Tatlılar, Waffle & Krep 🧇', en: 'Sweets, Waffles & Crepes 🧇' },
  'حلويات': { tr: 'Tatlılar', en: 'Desserts' },
  'ميلك شيك 🥤': { tr: 'Milkshake Çeşitleri 🥤', en: 'Milkshakes 🥤' },
  'فطور': { tr: 'Kahvaltı', en: 'Breakfast' },
};

/**
 * Restaurant Name Translations Dictionary
 */
export const RESTAURANT_NAME_TRANSLATIONS: Record<string, { tr: string; en: string }> = {
  'مطعم الذواقة': { tr: 'Gurme Restoran', en: 'Gourmet Restaurant' },
  'الذواقة': { tr: 'Gurme Restoran', en: 'Gourmet Restaurant' },
  'Menu Pro': { tr: 'Menu Pro', en: 'Menu Pro' },
  'منيو برو': { tr: 'Menu Pro', en: 'Menu Pro' },
  'كافيه البن الأصيل (Al-Aseel Cafe)': { tr: 'Özgün Kahve Cafe', en: 'Al-Aseel Cafe' },
  'برجر ستيشن (Burger Station)': { tr: 'Burger İstasyonu', en: 'Burger Station' },
  'مطعم برجر هاوس (Burger House)': { tr: 'Burger Evi', en: 'Burger House' },
  'مقهى السعادة الكافيه': { tr: 'Mutluluk Cafe', en: 'Happiness Cafe' },
  'متجر أنوار للتسوق المصغر': { tr: 'Anwar Mini Market', en: 'Anwar Mini Mart' },
};

/**
 * Restaurant Subtitle Translations Dictionary
 */
export const RESTAURANT_SUBTITLE_TRANSLATIONS: Record<string, { tr: string; en: string }> = {
  'شور، سندويشات وحلويات والقهوة': { tr: 'Döner, Sandviç, Tatlılar ve Kahve', en: 'Shawarma, Sandwiches, Desserts & Coffee' },
  'شور، سندويشات وخصومات والتجربة': { tr: 'Döner, Sandviç, Fırsatlar ve Lezzet', en: 'Shawarma, Sandwiches, Offers & Taste' },
  'شاورما، سندويشات وحلويات والقهوة': { tr: 'Döner, Sandviç, Tatlılar ve Kahve', en: 'Shawarma, Sandwiches, Desserts & Coffee' },
  'المنظومة الرقمية السحابية لإدارة المطاعم ونقاط البيع الذكية 🍽️': { tr: 'Bulut Tabanlı Restoran ve POS Yönetim Sistemi 🍽️', en: 'Cloud Restaurant & Smart POS System 🍽️' },
};

/**
 * Common Food Dishe Auto-Translations Dictionary
 */
export const FOOD_DISH_TRANSLATIONS: Record<string, { nameTr: string; nameEn: string; descTr?: string; descEn?: string }> = {
  'ساندويتش فرانسيسكو': {
    nameTr: 'Francisco Sandviç',
    nameEn: 'Francisco Sandwich',
    descTr: 'Tavuk göğsü, mısır, eritilmiş peynir, mayonez ve özel baharatlı lezzet',
    descEn: 'Tender chicken breast, sweet corn, melted mozzarella, special house sauce',
  },
  'فرانسيسكو': {
    nameTr: 'Francisco Sandviç',
    nameEn: 'Francisco Sandwich',
    descTr: 'Özel soslu tavuklu sandviç',
    descEn: 'Special chicken francisco sandwich',
  },
  'بطاطس مقلية': {
    nameTr: 'Patates Kızartması',
    nameEn: 'French Fries',
    descTr: 'Çıtır altın sarısı patatesler, şefin özel baharat karışımı ile',
    descEn: 'Crispy golden fries tossed in chef signature seasoning blend',
  },
  'بطاطس': {
    nameTr: 'Patates Kızartması',
    nameEn: 'French Fries',
    descTr: 'Çıtır lezzetli patates kızartması',
    descEn: 'Crispy golden french fries',
  },
  'شاورما عادي': {
    nameTr: 'Sade Döner Dürüm',
    nameEn: 'Regular Chicken Shawarma Wrap',
    descTr: 'Lavaş ekmeğinde sarımsak sosu ve turşu ile taze tavuk döner',
    descEn: 'Fresh chicken shawarma wrap with garlic dip and crisp pickles',
  },
  'شاورما صاروخ': {
    nameTr: 'Büyük Döner Dürüm',
    nameEn: 'Jumbo Shawarma Wrap',
    descTr: 'Ekstra tavuk eti, sarımsak sosu ve çıtır patates ile doyurucu boy',
    descEn: 'Extra chicken shawarma with double garlic sauce and pickles',
  },
  'شاورما عربي دجاج': {
    nameTr: 'Arap Usulü Tavuk Döner Tabağı',
    nameEn: 'Arabic Chicken Shawarma Platter',
    descTr: 'Dilimlenmiş döner dürüm, sarımsak sosu, patates ve turşu tabağı',
    descEn: 'Sliced shawarma wrap served with garlic sauce, fries, and pickles',
  },
  'برجر لحم كلاسيك': {
    nameTr: 'Klasik Dana Burger',
    nameEn: 'Classic Beef Burger',
    descTr: 'Özel dana köftesi, taze marul, domates, çedar peyniri ve sos',
    descEn: 'Fresh beef patty, crisp lettuce, tomato, melted cheddar, house sauce',
  },
  'برجر دجاج مقرمش': {
    nameTr: 'Çıtır Tavuk Burger',
    nameEn: 'Crispy Chicken Burger',
    descTr: 'Çıtır tavuk fileto, lahana salatası ve özel burger sosu',
    descEn: 'Crunchy golden chicken fillet with coleslaw and secret sauce',
  },
  'بيتزا مارجريتا': {
    nameTr: 'Margarita Pizza',
    nameEn: 'Margherita Pizza',
    descTr: 'İtalyan domates sosu, taze fesleğen ve bol mozzarella',
    descEn: 'Italian tomato sauce, fresh basil, and generous mozzarella',
  },
  'بيتزا بيبيروني': {
    nameTr: 'Pepperoni Pizza',
    nameEn: 'Pepperoni Pizza',
    descTr: 'Fırınlanmış dana sucuk dilimleri, mozzarella ve domates sosu',
    descEn: 'Sliced beef pepperoni, melted mozzarella, and oregano sauce',
  },
  'سلطة سيزر دجاج': {
    nameTr: 'Tavuklu Sezar Salata',
    nameEn: 'Chicken Caesar Salad',
    descTr: 'Izgara tavuk dilimleri, marul, kruton ve parmesan peyniri',
    descEn: 'Grilled chicken strips, crisp romaine, croutons, parmesan flakes',
  },
  'كباب مشوي مشكل': {
    nameTr: 'Karışık Izgara Kebap',
    nameEn: 'Mixed Grill Kebab Platter',
    descTr: 'Kuzu kebap, tavuk şiş, ızgara sebzeler ve pilav ile servis',
    descEn: 'Selection of lamb kebab, shish tawook, grilled veggies and rice',
  },
  'شيش طاووق': {
    nameTr: 'Şiş Tavuk',
    nameEn: 'Shish Tawook',
    descTr: 'Özel baharatlarla marine edilmiş ızgara tavuk şiş',
    descEn: 'Charcoal grilled marinated tender chicken cubes',
  },
  'عصير برتقال طازج': {
    nameTr: 'Taze Portakal Suyu',
    nameEn: 'Fresh Orange Juice',
  },
  'كوكاكولا باردة': {
    nameTr: 'Soğuk Coca-Cola',
    nameEn: 'Chilled Coca-Cola',
  },
  'عيران تركي': {
    nameTr: 'Geleneksel Ayran',
    nameEn: 'Turkish Ayran Drink',
  },
  'وافل شوكولاتة نوتيلا': {
    nameTr: 'Nutellalı Waffle',
    nameEn: 'Nutella Chocolate Waffle',
    descTr: 'Sıcak çıtır waffle, bol nutella, çilek ve muz dilimleri',
    descEn: 'Warm crispy waffle topped with Nutella, banana, and fresh strawberries',
  },
};

/**
 * Localized Restaurant Name Helper
 */
export function getLocalizedRestaurantName(siteSettings?: any, lang: AppLanguage = 'ar'): string {
  if (!siteSettings) return 'Menu Pro';
  
  if (lang === 'tr') {
    if (siteSettings.brandNameTr?.trim()) return siteSettings.brandNameTr.trim();
    if (siteSettings.restaurantNameTr?.trim()) return siteSettings.restaurantNameTr.trim();
    const raw = siteSettings.brandName || siteSettings.restaurantName || '';
    if (RESTAURANT_NAME_TRANSLATIONS[raw]?.tr) return RESTAURANT_NAME_TRANSLATIONS[raw].tr;
    if (raw.includes('ذواقة') || raw.includes('الذواقة')) return 'Gurme Restoran';
    if (raw.includes('برجر ستيشن')) return 'Burger İstasyonu';
    if (raw.includes('برجر هاوس')) return 'Burger Evi';
    if (raw.includes('البن الأصيل')) return 'Özgün Kahve Cafe';
    if (raw.includes('مقهى السعادة')) return 'Mutluluk Cafe';
  } else if (lang === 'en') {
    if (siteSettings.brandNameEn?.trim()) return siteSettings.brandNameEn.trim();
    if (siteSettings.restaurantNameEn?.trim()) return siteSettings.restaurantNameEn.trim();
    const raw = siteSettings.brandName || siteSettings.restaurantName || '';
    if (RESTAURANT_NAME_TRANSLATIONS[raw]?.en) return RESTAURANT_NAME_TRANSLATIONS[raw].en;
    if (raw.includes('ذواقة') || raw.includes('الذواقة')) return 'Gourmet Restaurant';
    if (raw.includes('برجر ستيشن')) return 'Burger Station';
    if (raw.includes('برجر هاوس')) return 'Burger House';
    if (raw.includes('البن الأصيل')) return 'Al-Aseel Cafe';
    if (raw.includes('مقهى السعادة')) return 'Happiness Cafe';
  }
  
  return siteSettings.brandName || siteSettings.restaurantName || 'Menu Pro';
}

/**
 * Localized Restaurant Subtitle Helper
 */
export function getLocalizedRestaurantSubtitle(siteSettings?: any, lang: AppLanguage = 'ar'): string {
  if (!siteSettings) return lang === 'tr' ? 'Döner, Sandviç, Tatlılar ve Kahve' : lang === 'en' ? 'Shawarma, Sandwiches, Desserts & Coffee' : 'شور، سندويشات وحلويات والقهوة';
  
  if (lang === 'tr') {
    if (siteSettings.brandSubtitleTr?.trim()) return siteSettings.brandSubtitleTr.trim();
    if (siteSettings.restaurantTaglineTr?.trim()) return siteSettings.restaurantTaglineTr.trim();
    const raw = siteSettings.brandSubtitle || siteSettings.restaurantTagline || '';
    if (RESTAURANT_SUBTITLE_TRANSLATIONS[raw]?.tr) return RESTAURANT_SUBTITLE_TRANSLATIONS[raw].tr;
    if (raw.includes('شور') || raw.includes('شاورما') || raw.includes('سندويش')) {
      return 'Döner, Sandviç, Tatlılar ve Kahve';
    }
  } else if (lang === 'en') {
    if (siteSettings.brandSubtitleEn?.trim()) return siteSettings.brandSubtitleEn.trim();
    if (siteSettings.restaurantTaglineEn?.trim()) return siteSettings.restaurantTaglineEn.trim();
    const raw = siteSettings.brandSubtitle || siteSettings.restaurantTagline || '';
    if (RESTAURANT_SUBTITLE_TRANSLATIONS[raw]?.en) return RESTAURANT_SUBTITLE_TRANSLATIONS[raw].en;
    if (raw.includes('شور') || raw.includes('شاورما') || raw.includes('سندويش')) {
      return 'Shawarma, Sandwiches, Desserts & Coffee';
    }
  }

  return siteSettings.brandSubtitle || siteSettings.restaurantTagline || 'شور، سندويشات وحلويات والقهوة';
}

/**
 * LocalStorage key for saving language preference
 */
export const LANGUAGE_STORAGE_KEY = 'app_lang';

/**
 * Immediately syncs <html lang="..." dir="rtl|ltr"> and <body dir="...">
 */
export function applyDocumentLanguage(lang: AppLanguage): void {
  if (typeof document === 'undefined') return;
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
  if (document.body) {
    document.body.dir = dir;
  }
}

/**
 * Retrieve saved language from URL, localStorage, or auto-detect from browser language (tr / ar) on first visit
 */
export function getSavedLanguagePreference(): AppLanguage {
  try {
    // 1. Check URL query param (?lang=ar, ?lang=tr, ?lang=en)
    if (typeof window !== 'undefined' && window.location) {
      const urlParams = new URLSearchParams(window.location.search);
      const urlLang = urlParams.get('lang')?.toLowerCase();
      if (urlLang === 'ar' || urlLang === 'tr' || urlLang === 'en') {
        return urlLang;
      }
    }

    // 2. Check user's manual preference in localStorage (UI preferences only)
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as AppLanguage | null;
    if (saved === 'ar' || saved === 'tr' || saved === 'en') {
      return saved;
    }

    // 3. First visit auto-detect from browser language (navigator.language): Turkish (tr) or Arabic (ar)
    if (typeof navigator !== 'undefined') {
      const preferredLanguages: string[] = [];
      if (navigator.language) {
        preferredLanguages.push(navigator.language);
      }
      if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
        preferredLanguages.push(...navigator.languages);
      }
      // @ts-ignore
      if (navigator.userLanguage) {
        // @ts-ignore
        preferredLanguages.push(navigator.userLanguage);
      }

      for (const rawLang of preferredLanguages) {
        if (!rawLang) continue;
        const navLang = rawLang.toLowerCase();
        if (navLang.startsWith('ar')) {
          return 'ar';
        }
        if (navLang.startsWith('tr')) {
          return 'tr';
        }
        if (navLang.startsWith('en')) {
          return 'en';
        }
      }
      if (preferredLanguages.length > 0) {
        return 'en';
      }
    }
  } catch {}
  // Default fallback when browser language is unavailable
  return 'ar';
}

/**
 * Save user's manual language preference to localStorage (UI preference only)
 */
export function saveLanguagePreference(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {}
  applyDocumentLanguage(lang);
}

/**
 * Helper to get a localized dish name and description based on current language
 */
export function getLocalizedDish(
  item: { name: string; nameTr?: string; nameEn?: string; desc?: string; descTr?: string; descEn?: string },
  lang: AppLanguage
): { name: string; desc: string } {
  if (!item) return { name: '', desc: '' };

  let name = item.name || '';
  let desc = item.desc || '';

  if (lang === 'tr') {
    if (item.nameTr?.trim()) {
      name = item.nameTr.trim();
    } else if (FOOD_DISH_TRANSLATIONS[item.name]?.nameTr) {
      name = FOOD_DISH_TRANSLATIONS[item.name].nameTr;
    } else {
      // Smart keyword auto-translation for Turkish
      const cleanName = item.name.trim();
      if (cleanName.includes('فرانسيسكو')) name = 'Francisco Sandviç';
      else if (cleanName.includes('بطاطس') || cleanName.includes('بطاطا')) name = 'Patates Kızartması';
      else if (cleanName.includes('شاورما عربي')) name = 'Arap Döner Tabağı';
      else if (cleanName.includes('شاورما دجاج')) name = 'Tavuk Döner Dürüm';
      else if (cleanName.includes('شاورما لحم')) name = 'Et Döner Dürüm';
      else if (cleanName.includes('شاورما')) name = 'Tavuk Döner Dürüm';
      else if (cleanName.includes('برجر لحم')) name = 'Dana Burger';
      else if (cleanName.includes('برجر دجاج')) name = 'Tavuk Burger';
      else if (cleanName.includes('برجر')) name = 'Burger';
      else if (cleanName.includes('بيتزا')) name = 'Pizza';
      else if (cleanName.includes('سلطة سيزر')) name = 'Sezar Salata';
      else if (cleanName.includes('سلطة')) name = 'Salata';
      else if (cleanName.includes('كباب')) name = 'Izgara Kebap';
      else if (cleanName.includes('طاووق') || cleanName.includes('شيش')) name = 'Tavuk Şiş';
      else if (cleanName.includes('وافل')) name = 'Waffle';
      else if (cleanName.includes('كريب')) name = 'Krep';
      else if (cleanName.includes('عصير')) name = 'Taze Meyve Suyu';
      else if (cleanName.includes('عيران')) name = 'Ayran';
      else if (cleanName.includes('قهوة')) name = 'Kahve';
      else if (cleanName.includes('شاي')) name = 'Çay';
    }

    if (item.descTr?.trim()) {
      desc = item.descTr.trim();
    } else if (FOOD_DISH_TRANSLATIONS[item.name]?.descTr) {
      desc = FOOD_DISH_TRANSLATIONS[item.name].descTr!;
    }
  } else if (lang === 'en') {
    if (item.nameEn?.trim()) {
      name = item.nameEn.trim();
    } else if (FOOD_DISH_TRANSLATIONS[item.name]?.nameEn) {
      name = FOOD_DISH_TRANSLATIONS[item.name].nameEn;
    } else {
      // Smart keyword auto-translation for English
      const cleanName = item.name.trim();
      if (cleanName.includes('فرانسيسكو')) name = 'Francisco Sandwich';
      else if (cleanName.includes('بطاطس') || cleanName.includes('بطاطا')) name = 'French Fries';
      else if (cleanName.includes('شاورما عربي')) name = 'Arabic Shawarma Platter';
      else if (cleanName.includes('شاورما دجاج')) name = 'Chicken Shawarma Wrap';
      else if (cleanName.includes('شاورما لحم')) name = 'Beef Shawarma Wrap';
      else if (cleanName.includes('شاورما')) name = 'Shawarma Wrap';
      else if (cleanName.includes('برجر لحم')) name = 'Beef Burger';
      else if (cleanName.includes('برجر دجاج')) name = 'Chicken Burger';
      else if (cleanName.includes('برجر')) name = 'Burger';
      else if (cleanName.includes('بيتزا')) name = 'Pizza';
      else if (cleanName.includes('سلطة سيزر')) name = 'Caesar Salad';
      else if (cleanName.includes('سلطة')) name = 'Salad';
      else if (cleanName.includes('كباب')) name = 'Grilled Kebab';
      else if (cleanName.includes('طاووق') || cleanName.includes('شيش')) name = 'Shish Tawook';
      else if (cleanName.includes('وافل')) name = 'Waffle';
      else if (cleanName.includes('كريب')) name = 'Crepe';
      else if (cleanName.includes('عصير')) name = 'Fresh Juice';
      else if (cleanName.includes('عيران')) name = 'Ayran Drink';
      else if (cleanName.includes('قهوة')) name = 'Coffee';
      else if (cleanName.includes('شاي')) name = 'Tea';
    }

    if (item.descEn?.trim()) {
      desc = item.descEn.trim();
    } else if (FOOD_DISH_TRANSLATIONS[item.name]?.descEn) {
      desc = FOOD_DISH_TRANSLATIONS[item.name].descEn!;
    }
  }

  // Apply automatic purification when Arabic is the active language
  if (lang === 'ar') {
    return {
      name: purifyArabic(name, 'ar'),
      desc: purifyArabic(desc, 'ar')
    };
  }

  return { name, desc };
}

/**
 * Helper to get localized category name
 */
export function getLocalizedCategory(
  category: { id?: string; name: string; nameTr?: string; nameEn?: string },
  lang: AppLanguage
): string {
  if (!category) return '';

  if (category.id === 'all') {
    return t('allCategories', lang);
  }

  const rawName = category.name || '';
  const cleanName = rawName.replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F000}-\u{1F02F}\u{1F0A0}-\u{1F0FF}\u{1F100}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FAFF}]/gu, '').trim();

  if (lang === 'tr') {
    if (category.nameTr?.trim()) return category.nameTr.trim();
    if (CATEGORY_TRANSLATIONS[rawName]?.tr) return CATEGORY_TRANSLATIONS[rawName].tr;
    if (CATEGORY_TRANSLATIONS[cleanName]?.tr) return CATEGORY_TRANSLATIONS[cleanName].tr;
    if (cleanName.includes('شاورما') || cleanName.includes('القورما')) return 'Döner & Dürüm 🌯';
    if (cleanName.includes('برجر')) return 'Burger Çeşitleri 🍔';
    if (cleanName.includes('سندويش')) return 'Sandviçler 🥪';
    if (cleanName.includes('وجبات')) return 'Ana Yemekler 🍗';
    if (cleanName.includes('بيتزا')) return 'Pizzalar 🍕';
    if (cleanName.includes('مشاوي') || cleanName.includes('لحوم')) return 'Izgaralar & Etler 🥩';
    if (cleanName.includes('سلط')) return 'Salatalar 🥗';
    if (cleanName.includes('مقبلات')) return 'Mezeler 🧆';
    if (cleanName.includes('مشروبات') || cleanName.includes('عصائر')) return 'İçecekler 🥤';
    if (cleanName.includes('حلويات') || cleanName.includes('وافل')) return 'Tatlılar 🧇';
    if (cleanName.includes('قهوة')) return 'Kahve & Sıcak ☕';
  } else if (lang === 'en') {
    if (category.nameEn?.trim()) return category.nameEn.trim();
    if (CATEGORY_TRANSLATIONS[rawName]?.en) return CATEGORY_TRANSLATIONS[rawName].en;
    if (CATEGORY_TRANSLATIONS[cleanName]?.en) return CATEGORY_TRANSLATIONS[cleanName].en;
    if (cleanName.includes('شاورما') || cleanName.includes('القورما')) return 'Shawarma & Wraps 🌯';
    if (cleanName.includes('برجر')) return 'Burgers 🍔';
    if (cleanName.includes('سندويش')) return 'Sandwiches 🥪';
    if (cleanName.includes('وجبات')) return 'Meals 🍗';
    if (cleanName.includes('بيتزا')) return 'Pizza 🍕';
    if (cleanName.includes('مشاوي') || cleanName.includes('لحوم')) return 'Grills & BBQ 🥩';
    if (cleanName.includes('سلط')) return 'Salads 🥗';
    if (cleanName.includes('مقبلات')) return 'Appetizers 🧆';
    if (cleanName.includes('مشروبات') || cleanName.includes('عصائر')) return 'Beverages 🥤';
    if (cleanName.includes('حلويات') || cleanName.includes('وافل')) return 'Desserts 🧇';
    if (cleanName.includes('قهوة')) return 'Coffee ☕';
  }

  const result = category.name || '';
  return purifyArabic(result, lang);
}

/**
 * Returns the localized text of any property (e.g. name, nameTr, nameEn)
 */
export function getLocalizedField(
  obj: any,
  fieldBase: string,
  lang: AppLanguage
): string {
  if (!obj) return '';
  let result = '';
  if (fieldBase === 'name' || fieldBase === 'desc') {
    const localized = getLocalizedDish(obj, lang);
    result = fieldBase === 'name' ? localized.name : localized.desc;
  } else if (lang === 'tr' && obj[`${fieldBase}Tr`]) {
    result = obj[`${fieldBase}Tr`];
  } else if (lang === 'en' && obj[`${fieldBase}En`]) {
    result = obj[`${fieldBase}En`];
  } else {
    result = obj[fieldBase] || '';
  }
  return purifyArabic(result, lang);
}

/**
 * Helper function to translate a batch of menu items and categories
 */
export function translateMenuContent<T extends { name: string; nameTr?: string; nameEn?: string; desc?: string; descTr?: string; descEn?: string }>(
  items: T[],
  lang: AppLanguage
): Array<T & { localizedName: string; localizedDesc: string }> {
  return items.map(item => {
    const { name, desc } = getLocalizedDish(item, lang);
    return {
      ...item,
      localizedName: name,
      localizedDesc: desc,
    };
  });
}

/**
 * Helper to purify English abbreviations when the language is Arabic (ar)
 */
export function purifyArabic(text: string, lang: AppLanguage = 'ar'): string {
  if (lang !== 'ar' || !text) return text;
  return text
    // Strip specific english terms inside parentheses with surrounding spaces
    .replace(/\s*\((CMS|POS|KDS|CRM|KPIs|Uptime)\)/gi, '')
    // Replace standalone acronyms with clean Arabic equivalents
    .replace(/\bCMS\b/gi, 'إدارة المحتوى')
    .replace(/\bPOS\b/gi, 'نقاط البيع')
    .replace(/\bKDS\b/gi, 'شاشة المطبخ')
    .replace(/\bCRM\b/gi, 'إدارة العملاء')
    .replace(/\bKPIs\b/gi, 'مؤشرات الأداء')
    .replace(/\bUptime\b/gi, 'وقت التشغيل السحابي');
}

/**
 * Helper to get a translation token with fallback
 */
export function t(key: keyof TranslationDictionary, lang: AppLanguage = 'ar'): string {
  const currentDict = translations[lang] || translations.ar;
  const rawText = currentDict[key] || translations.ar[key] || String(key);
  return purifyArabic(rawText, lang);
}
