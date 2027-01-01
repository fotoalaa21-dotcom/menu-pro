export type AppLanguage = 'ar' | 'tr' | 'en';

export interface CustomerReview {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  date: string;
  approved: boolean;
  orderId?: string;
  photoUrl?: string;
}

export interface SpecialOffer {
  id: string;
  title: string;
  badge?: string;
  description: string;
  originalPrice?: number;
  offerPrice: number;
  imageUrl: string;
  active: boolean;
}

export interface MenuItem {
  id: number;
  name: string;
  nameTr?: string;
  nameEn?: string;
  category: string;
  price: number;
  desc: string;
  descTr?: string;
  descEn?: string;
  icon: string;
  imgUrl?: string;
  status: 'available' | 'out_of_stock';
  restaurantId?: string;
  ownerUid?: string;
}

export interface Booking {
  id: string;
  customerName: string;
  phone: string;
  date: string;
  time: string;
  service: string;
  status: 'confirmed' | 'pending' | 'cancelled';
  notes?: string;
}

export interface ClientAnalytics {
  todayVisits: number;
  qrScans: number;
  totalBookings: number;
  topDishName: string;
  topDishVisits: number;
}

export interface Category {
  id: string;
  name: string;
  nameTr?: string;
  nameEn?: string;
  icon?: string;
  hidden?: boolean;
}

export interface OrderItem {
  name: string;
  qty: number;
  price: number;
  category?: string;
  notes?: string;
  modifiers?: string[];
  station?: 'kitchen' | 'grill' | 'beverage' | 'dessert';
}

export interface Customer {
  name: string;
  phone: string;
  address: string;
}

export interface Order {
  id: string;
  table: string;
  items: OrderItem[];
  total: number;
  totalAmountTL?: number;
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'delivered' | 'cancelled';
  type: 'صالة' | 'سفري' | 'توصيل';
  orderType?: string;
  time: string;
  notes?: string;
  customer?: Customer;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  deliveryAddress?: string;
  paymentMethod?: string;
  paymentCategory?: 'cash' | 'pos_terminal' | 'iban_transfer' | 'online_qr';
  transactionReferenceId?: string;
  posTerminalDetails?: {
    terminalId?: string;
    authCode?: string;
    cardType?: string;
    maskedPan?: string;
    referenceNo?: string;
    connectionType?: 'lan_ip' | 'wifi' | 'manual' | 'cloud_api';
    timestamp?: string;
  };
  ownerUid?: string;
  assignedDriver?: string;
  driverAssignedAt?: string;
  deliveredByDriverName?: string;
  deliveredAt?: string;
  paymentCollectedByDriver?: boolean;
  driverCollectionNotes?: string;
  cashierHandoverConfirmed?: boolean;
  isWhatsAppOrder?: boolean;
  isAiPhoneOrder?: boolean;
  statusVersion?: number;
  orderNumber?: number;
  idempotencyKey?: string;
  aiPhoneDetails?: {
    callerPhone?: string;
    assistantId?: string;
    callDuration?: string;
    recordingUrl?: string;
    transcript?: string;
  };
  orderSource?: 'whatsapp' | 'pos' | 'qr_table' | 'online_link' | 'kiosk' | 'ai_phone_call';
}

export interface Driver {
  id: number;
  name: string;
  phone: string;
  vehicle: string;
  username?: string;
  pin?: string;
  password?: string;
  status?: 'نشط ومتاح' | 'مشغول بالتوصيل' | 'غير متاح';
  deliveredOrdersCount?: number;
}

export interface StaffUser {
  id: string;
  username: string;
  password?: string;
  pin?: string;
  name: string;
  role: 'cashier' | 'kitchen' | 'waiter' | 'delivery' | 'admin';
  active: boolean;
  allowedViews: string[];
}

export interface WaiterCall {
  table: string;
  time: string;
  reason?: string;
}

export interface SaaSTenant {
  id: number;
  ownerUid?: string; // Firebase Auth UID of the restaurant owner for strict RBAC isolation
  name: string;
  ownerName?: string;
  restaurantName?: string;
  slug?: string;
  username?: string;
  password?: string;
  pin?: string;
  email?: string;
  phone?: string;
  phoneNumber?: string;
  address?: string;
  plan: string;
  price: number;
  type: 'شهري' | 'سنوي';
  status: 'نشط ومفعل' | 'بانتظار التجديد' | 'موقوف / تجميد' | 'active' | 'suspended' | 'trial';
  isSubscriptionActive?: boolean;
  subscriptionPlan?: 'trial' | 'monthly' | 'yearly';
  subscriptionEndDate?: string;
  isAdminPanelEnabled?: boolean; // تفعيل أو تجميد/حظر لوحة التحكم للمطعم
  isApprovedByAdmin?: boolean; // إعطاء الصلاحية والموافقة اليدوية المغلقة من الإدارة (Strict Manual Approval Gate)
  isEmailVerified?: boolean; // تأكيد البريد الإلكتروني بالفايربيس (Firebase Email Verification)
  expiry: string;
  expiryDate?: string;
  theme?: string;
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
  cardBgColor?: string;
  textColor?: string;
  bannerUrl?: string;
  aiThemeConfig?: SiteSettings['aiThemeConfig'];
  enabledFeatures?: string[];
  businessType?: 'restaurant' | 'retail_store';
  country?: string;
  city?: string;
  languages?: string[];
  logoUrl?: string;
  logo?: string;
  coverImage?: string;
  headerStyle?: MenuHeaderStyle;
  description?: string;
  workingHours?: string;
  wifiName?: string;
  wifiPassword?: string;
  customDomain?: string;
  customDomainApproved?: boolean;
  subtitle?: string;
  customCss?: string;
  customHtmlTemplate?: string;
  customHtmlEnabled?: boolean;
  whatsappBusinessApiKey?: string;
  isWhatsAppBusinessApiEnabled?: boolean;
  whatsappBusinessApiPrice?: number;
  aiPhoneNumber?: string; // رقم هاتف الرد الآلي المخصص للمطعم
  vapiAssistantId?: string; // معرف الوكيل الصوتي بـ Vapi / Twilio
  enableAiPhoneAgent?: boolean; // مفتاح تفعيل/إيقاف الخدمة الهاتفية بالذكاء الاصطناعي
  aiPhoneLanguage?: 'ar' | 'tr' | 'en';
  aiPhoneWelcomeMessage?: string;
  aiDesignsUsed?: number;
  lastPaymentId?: string;
  lastPaymentDate?: string;
  paymentSource?: string;
  createdAt?: string;
}

export type MenuLayoutStyle = 'grid' | 'list' | 'luxury' | 'visual' | 'compact' | 'bistro_dark_list' | 'cozy_cafe_floating' | 'vibrant_delivery_blue' | 'shaheen_emerald_oval' | 'classic_grid_red';
export type MenuFontFamily = 'cairo' | 'tajawal' | 'almarai' | 'alexandria' | 'amiri';
export type MenuCardStyle = 'solid' | 'glass' | 'neon' | 'elevated' | 'bordered' | 'luxury' | 'minimal' | 'bento';
export type MenuHeaderStyle = 'banner' | 'minimal' | 'floating';

export interface SiteSettings {
  brandName: string;
  brandNameTr?: string;
  brandNameEn?: string;
  brandSubtitle: string;
  brandSubtitleTr?: string;
  brandSubtitleEn?: string;
  defaultLanguage?: AppLanguage;
  languages?: AppLanguage[];
  description?: string;
  bio?: string;
  enabledFeatures?: string[];
  aboutStory?: string;
  aboutVisionLabel?: string;
  aboutTitle?: string;
  aboutTitleAccent?: string;
  aboutStat1Value?: string;
  aboutStat1Label?: string;
  aboutStat2Value?: string;
  aboutStat2Label?: string;
  aboutFeatureHomeTitle?: string;
  aboutFeatureHomeDesc?: string;
  aboutWhyChooseTitle?: string;
  aboutFeature1Title?: string;
  aboutFeature1Desc?: string;
  aboutFeature2Title?: string;
  aboutFeature2Desc?: string;
  aboutFooterDesc?: string;
  aboutHeaderImg?: string;
  aboutGalleryImg1?: string;
  aboutGalleryImg2?: string;
  aboutGalleryImg3?: string;
  backgroundColor?: string;
  cartEmptyImg?: string;
  offersHeaderImg?: string;
  slug?: string;
  name?: string;
  restaurantName?: string;
  restaurantTagline?: string;
  logo?: string;
  coverImage?: string;
  taxRate?: number;
  serviceFeeRate?: number;
  logoEmoji: string;
  brandEmoji?: string;
  enableCardTerminal?: boolean;
  enableWhatsAppWebPOS?: boolean;
  logoUrl?: string;
  coverImgUrl?: string;
  bannerUrl?: string;
  currency: string;
  pin?: string;
  screensPin?: string; // Unified PIN for operational screens (POS/KDS/Waiter/Delivery)
  managerPassword?: string;
  password?: string;
  aiPhoneNumber?: string; // رقم هاتف الرد الآلي المخصص للمطعم
  vapiAssistantId?: string; // معرف الوكيل الصوتي بـ Vapi / Twilio
  enableAiPhoneAgent?: boolean; // مفتاح تفعيل/إيقاف الخدمة الهاتفية بالذكاء الاصطناعي
  aiPhoneLanguage?: 'ar' | 'tr' | 'en';
  aiPhoneWelcomeMessage?: string;
  googleMapsApiKey?: string;
  restaurantLatitude?: number;
  restaurantLongitude?: number;
  currentPlan?: 'basic' | 'plus' | 'pro' | 'enterprise';
  address: string;
  googleMapsUrl: string;
  phone: string;
  deliveryPhone: string;
  whatsappNumber: string;
  workingHours: string;
  wifiName: string;
  wifiPassword: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  snapchat?: string;
  totalTables?: number;
  allowTableOrdering?: boolean;
  enableCallWaiter?: boolean;
  supportedLanguages?: string[];
  primaryLanguage?: string;
  multiLangDesignTier?: 'single' | 'dual' | 'multi';
  multiLangDesignPrice?: number;
  themeColor: string;
  primaryColor?: string;
  secondaryColor?: string;
  cardBgColor?: string;
  textColor?: string;
  borderRadius?: string;
  layoutTemplate?: MenuLayoutStyle;
  layoutStyle?: MenuLayoutStyle;
  fontFamily?: MenuFontFamily;
  cardStyle?: MenuCardStyle;
  headerStyle?: MenuHeaderStyle;
  customDomain?: string;
  printerType?: 'thermal_80mm' | 'thermal_58mm' | 'network_ip' | 'bluetooth' | 'browser_direct';
  printerIp?: string;
  printerPaperWidth?: '80mm' | '58mm';
  autoPrintKitchenOrders?: boolean;
  autoPrintReceiptOnPay?: boolean;
  enableOnlineOrdering?: boolean;
  enableWaiterCall?: boolean;
  enableDeliveryService?: boolean;
  deliveryFee?: number;
  enableCustomerReviews?: boolean;
  enableKitchenDisplay?: boolean;
  enableTableReservation?: boolean;
  enableEInvoice?: boolean;
  enableTax?: boolean;
  enableTaxNumber?: boolean;
  enableTaxCalculation?: boolean;
  enableWeightScale?: boolean;
  enablePosMachine?: boolean;
  enableIbanPayment?: boolean;
  enableQrPayment?: boolean;
  enableDeliveryFee?: boolean;
  requireCustomerDataOnDelivery?: boolean;
  enableWifiSharing?: boolean;
  enableSocialLinks?: boolean;
  enableVoiceOrdering?: boolean;
  enableOffersBanner?: boolean;
  enableUpsellModal?: boolean;
  enableWhatsAppOrders?: boolean;
  enableWhatsAppOrdering?: boolean;
  enableQueueScreen?: boolean;
  enableQueueSound?: boolean;
  queueScreenTitle?: string;
  queueScreenMessage?: string;
  queueVideoSourceType?: 'reels' | 'video_link' | 'uploaded_video' | 'slideshow';
  queueVideoUrl?: string;
  queueVideoFileUrl?: string;
  queueSlideshowImages?: string[];
  queueDisplayMode?: 'split' | 'queue-only' | 'tiktok-only';
  queueBgColor?: string;
  queueAccentColor?: string;
  queueSoundTone?: 'ding' | 'bell' | 'voice' | 'chime';
  isDeliveryOnlyRestaurant?: boolean;
  invoiceAddress?: string;
  enableWhatsAppCloudAPI?: boolean;
  whatsappApiToken?: string;
  whatsappPhoneNumberId?: string;
  whatsappApiPrice?: number;
  taxNumber?: string;
  secondaryPhone?: string;
  customSocialLabel?: string;
  customSocialUrl?: string;
  invoiceFooterNote?: string;
  invoiceHeaderNote?: string;
  invoiceLogoUrl?: string;
  commercialRegisterNo?: string;
  invoiceTitle?: string;
  showInvoiceQr?: boolean;
  showLogoOnInvoice?: boolean;
  showTaxOnInvoice?: boolean;
  showDeliveryFeeOnInvoice?: boolean;
  showVatNumberOnInvoice?: boolean;
  showCommercialRegOnInvoice?: boolean;
  micSensitivity?: number;
  enableVoiceAssistantTTS?: boolean;
  notificationSoundTone?: 'sms_classic' | 'soft_bell' | 'cashier' | 'ascending_ding';
  taxPercentage?: number;
  serviceChargePercentage?: number;
  googleAnalyticsId?: string;
  googleMapsReviewUrl?: string;
  customQrTableCount?: number;
  themeMode?: 'dark' | 'light' | 'luxury';
  aiThemeStyle?: 'classic' | 'modern' | 'dark';
  customCss?: string;
  customHtmlTemplate?: string;
  customHtmlEnabled?: boolean;
  aiThemeConfig?: {
    themeName?: string;
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    cardBgColor: string;
    textColor: string;
    accentGradient: string;
    layoutStyle?: MenuLayoutStyle;
    fontFamily?: MenuFontFamily;
    cardStyle?: MenuCardStyle;
    headerStyle?: MenuHeaderStyle;
    borderRadius?: string;
    customCss?: string;
  };
  aiDesignsUsed?: number;
  socialMediaDesigns?: SocialMediaDesign[];
  landingContent?: LandingContentSettings;
  posTerminalConfig?: POSTerminalSDKConfig;
  merchantIban?: string;
  bankName?: string;
  ibanAccountName?: string;
  printShopPaymentUrl?: string; // رابط صفحة الدفع وتجديد الاشتراكات في منصة Menu Pro
  printShopWebhookSecret?: string; // مفتاح التحقق البرمجي للـ Webhook
  whatsappBusinessApiKey?: string; // مفتاح API لإرسال تنبيهات الواتساب الأوتوماتيكية (WhatsApp Business API Key)
  scaleIp?: string;
  scalePort?: number;
  scaleUnit?: 'gram' | 'kg';
  scaleCalibrationFactor?: number;
  scaleBaudRate?: number;
  onlinePaymentGateway?: 'stripe' | 'moyasar' | 'tap' | 'paymob' | 'geidea' | 'none';
  onlinePaymentApiKey?: string;
  onlinePaymentSecretKey?: string;
  onlinePaymentWebhookUrl?: string;
  onlinePaymentTestMode?: boolean;
  posMerchantId?: string;
  posTerminalIp?: string;
  posTerminalPort?: number;
  posAutoSendAmount?: boolean;
  whatsappWabaId?: string;
  whatsappPhoneId?: string;
  whatsappAutoNotify?: boolean;
  enableOnlinePayment?: boolean;
  onlinePaymentProvider?: 'stripe' | 'paytr' | 'iyzico' | 'myfatoorah' | 'moyasar' | 'hyperpay';
  onlinePaymentSandbox?: boolean;
  whatsappPermanentToken?: string;
  directPaymentRecipient?: 'restaurant' | 'platform';
  directPaymentUrl?: string;
  qrPaymentImageUrl?: string;
  requirePaymentReceiptUpload?: boolean;
}

export interface POSTerminalSDKConfig {
  enabled: boolean;
  connectionMode: 'lan_ip' | 'wifi' | 'manual' | 'cloud_api';
  terminalIp: string;
  terminalPort: number;
  terminalProtocol: 'generic_escpos' | 'ingenico_telium' | 'pax_pos' | 'geidea_api' | 'sunmi_pay' | 'beko_hugin' | 'json_rpc';
  autoSendAmount: boolean;
  autoCloseBillOnSuccess: boolean;
  timeoutSeconds: number;
  terminalId?: string;
  merchantId?: string;
  terminalName?: string;
  terminalModel?: string;
  status?: 'connected' | 'disconnected' | 'checking';
  lastPingAt?: string;
  latencyMs?: number;
  autoPrintReceipt?: boolean;
}

export interface LandingServiceItem {
  id: string;
  title: string;
  titleTr?: string;
  titleEn?: string;
  desc: string;
  descTr?: string;
  descEn?: string;
  iconName?: string;
  imageUrl?: string;
  badge?: string;
}

export interface LandingAdditionalServiceItem {
  id: string;
  title: string;
  titleTr?: string;
  titleEn?: string;
  desc: string;
  descTr?: string;
  descEn?: string;
  iconName?: string;
  price?: string;
  badge?: string;
  badgeTr?: string;
  badgeEn?: string;
  active?: boolean;
}

export interface LandingContentSettings {
  heroTitle?: string;
  heroSubtitle?: string;
  heroBadge?: string;
  heroImageUrl?: string;
  heroMockupMode?: 'full-screen' | 'standalone-image' | 'composite' | 'ecosystem';
  heroImageFit?: 'contain' | 'cover';
  heroPrimaryBtnText?: string;
  heroSecondaryBtnText?: string;
  heroDemoMenuLink?: string;
  navbarCtaText?: string;
  navbarLoginText?: string;
  featuresTitle?: string;
  featuresSubtitle?: string;
  featuresList?: LandingServiceItem[];
  additionalServicesTitle?: string;
  additionalServicesSubtitle?: string;
  additionalServicesList?: LandingAdditionalServiceItem[];
  posSectionTitle?: string;
  posSectionDesc?: string;
  posImageUrl?: string;
  kdsSectionTitle?: string;
  kdsSectionDesc?: string;
  kdsImageUrl?: string;
  waiterSectionTitle?: string;
  waiterSectionDesc?: string;
  waiterImageUrl?: string;
  deliverySectionTitle?: string;
  deliverySectionDesc?: string;
  deliveryImageUrl?: string;
  queueSectionTitle?: string;
  queueSectionDesc?: string;
  queueImageUrl?: string;
  pricingSectionBadge?: string;
  pricingSectionTitle?: string;
  pricingSectionDesc?: string;
  pricingButtonText?: string;
  supportSectionBadge?: string;
  supportSectionTitle?: string;
  supportSectionDesc?: string;
  supportImageUrl?: string;
  supportOnlineBadge?: string;
  supportCardTitle?: string;
  supportButtonText?: string;
  supportWhatsappNumber?: string;
  footerLogoUrl?: string;
  footerTagline?: string;
  footerDescription?: string;
  footerProductsTitle?: string;
  footerSocialTitle?: string;
  footerWhatsappNumber?: string;
  footerWhatsappButtonText?: string;
  footerSocialLinks?: {
    tiktok?: string;
    instagram?: string;
    threads?: string;
    youtube?: string;
    facebook?: string;
  };
  footerCopyrightText?: string;
  footerPrivacyText?: string;
  footerTermsText?: string;
  legalPrivacyText?: string;
  legalTermsText?: string;
  legalKvkkText?: string;
}

export interface SocialMediaDesign {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  caption: string;
  hashtags?: string[];
  aspectRatio?: '1:1' | '9:16' | '4:5' | '16:9';
  createdAt?: string;
  uploadedBy?: string;
  offerText?: string;
  targetDishName?: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  badge?: string;
  monthlyPrice: number;
  yearlyPrice: number; // Price per month if billed annually
  description: string;
  features: string[];
  popular?: boolean;
  maxTables: number;
  maxOrdersMonth: number | 'unlimited';
  color: string;
}

export interface AddOn {
  id: string;
  name: string;
  nameAr: string;
  nameTr?: string;
  nameEn?: string;
  icon: string;
  category: 'core_system' | 'ai' | 'customer' | 'hardware' | 'operations' | 'payments' | 'services';
  billingType?: 'recurring' | 'one_time' | 'monthly' | 'yearly';
  monthlyPrice: number;
  yearlyPrice: number;
  oneTimePrice?: number;
  shortDesc: string;
  fullDesc: string;
  features: string[];
  badge?: string;
  active: boolean;
  requiresConfig?: boolean;
  configData?: Record<string, string>;
  managedByAdminOnly?: boolean;
}

export interface ServiceRequest {
  id: string;
  tenantId?: number | string;
  restaurantName: string;
  serviceId?: string;
  addOnId?: string;
  serviceName?: string;
  addOnName?: string;
  serviceCategory?: string;
  billingCycle: 'monthly' | 'yearly' | 'one_time';
  price: number;
  currency: string;
  status: 'pending' | 'in_progress' | 'active' | 'rejected';
  requestDate?: string;
  createdAt?: string;
  notes?: string;
  clientNotes?: string;
  adminNotes?: string;
  customDetails?: Record<string, any>;
  contactPhone?: string;
  contactEmail?: string;
  updatedAt?: string;
}

export interface MerchantConfig {
  id: string;
  userId: string;
  slug: string;
  businessName: string;
  businessType: 'restaurant' | 'clinic' | 'company' | 'retail';
  logoUrl?: string;
  coverImgUrl?: string;
  bio?: string;
  tagline?: string;
  phone?: string;
  whatsappNumber?: string;
  address?: string;
  currency?: string;
  active: boolean;
  subscriptionStatus: 'active' | 'expired' | 'suspended';
  expiryDate?: string;
  themeConfig?: {
    primaryColor: string;
    backgroundColor: string;
    cardBgColor: string;
    textColor: string;
    accentGradient?: string;
  };
  categories: Category[];
  items: MenuItem[];
  imagesFolder?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  tenantId?: number;
  restaurantName?: string;
  date: string;
  dueDate?: string;
  amount: number;
  total?: number;
  taxAmount?: number;
  subtotal?: number;
  currency: string;
  description: string;
  planName?: string;
  paymentMethod?: 'stripe' | 'iyzico' | 'paypal' | 'bank_transfer' | 'cash';
  status: 'paid' | 'pending' | 'failed' | 'refunded';
  clientTaxId?: string;
  clientAddress?: string;
  downloadUrl?: string;
}

export interface SupportTicketMessage {
  id: string;
  sender: 'client' | 'admin';
  senderName: string;
  text: string;
  time: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  tenantId: number;
  restaurantName: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  subject: string;
  category: 'technical' | 'billing' | 'domain_ssl' | 'feature_request' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  createdAt: string;
  updatedAt: string;
  messages: SupportTicketMessage[];
}

export interface SystemBroadcast {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'maintenance';
  targetPlan: 'all' | 'starter' | 'pro' | 'enterprise';
  active: boolean;
  createdAt: string;
  expiresAt?: string;
  authorName?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  category: 'security' | 'tenant' | 'billing' | 'system' | 'auth';
  performedBy: string;
  targetTenant?: string;
  details: string;
  ipAddress: string;
  timestamp: string;
  status: 'success' | 'warning' | 'failed';
}

export interface SaaSServerMetrics {
  uptimePercentage: number | null;
  processUptimeSec?: number | null;
  cpuLoad: number | null;
  cpuSource?: 'cloud_monitoring' | 'os_loadavg' | 'unavailable';
  memoryUsage: number | null;
  processRssMb?: number | null;
  processHeapUsedMb?: number | null;
  processHeapTotalMb?: number | null;
  activeConnections: number | null;
  apiLatencyMs: number | null;
  databaseStatus: 'operational' | 'degraded' | 'unavailable' | 'maintenance';
  databaseLatencyMs?: number | null;
  databaseCheckCached?: boolean;
  databaseCheckSource?: 'admin_sdk' | 'client_sdk' | 'none';
  databaseErrorCode?: string | null;
  databaseCheckedAt?: string | null;
  lastBackup: string | null;
  backupStatusNote?: string | null;
  backupSource?: 'firestore_metadata' | 'unavailable';
  activeRequestsPerSec: number | null;
  requestsScope?: 'single_instance_process';
  cpuCores?: number | null;
  memoryUsedGb?: number | null;
  memoryTotalGb?: number | null;
  isCloudRunEnv?: boolean;
  cloudRunRevision?: string | null;
  cloudMonitoringEnabled?: boolean;
  cloudMonitoringAvailable?: boolean;
  cloudRunInstanceCount?: number | null;
  adminDbReady?: boolean;
  adminAuthReady?: boolean;
  source?: 'live' | 'unavailable';
  updatedAt?: string;

  // Group 1: Server & Host Resources
  storageTotalGb?: number | null;
  storageUsedGb?: number | null;
  storageFreeGb?: number | null;
  storageUsagePct?: number | null;
  networkBytesInMb?: number | null;
  networkBytesOutMb?: number | null;
  serverStartTime?: string | null;
  gpuStatus?: 'unsupported' | 'available';

  // Group 2: Firebase & Database
  firestoreReadsCount?: number | null;
  firestoreWritesCount?: number | null;
  firestoreDeletesCount?: number | null;
  firestoreErrorsCount?: number | null;
  firestoreCollectionCount?: number | null;

  // Group 3: Users & Active Sessions
  onlineUsersCount?: number | null;
  activeSessionsCount?: number | null;
  successfulLoginsCount?: number | null;
  failedLoginsCount?: number | null;

  // Group 4: Media & Storage
  uploadedImagesCount?: number | null;
  uploadedVideosCount?: number | null;
  mediaStorageUsedMb?: number | null;

  // Group 5: API & Application Health
  totalApiRequests?: number | null;
  http4xxCount?: number | null;
  http5xxCount?: number | null;
  avgResponseTimeMs?: number | null;
  slowEndpointsCount?: number | null;

  // Group 6: Cloud Cost & Billing
  cloudBillingStatus?: 'free_tier_active' | 'budget_normal' | 'alert' | 'unavailable';
  cloudBillingCurrency?: string;
  estimatedMonthlyCost?: number | null;
  cloudProjectName?: string | null;
  cloudRegion?: string | null;
}

export interface AIAdCreativeTemplate {
  id: string;
  number: number;
  titleAr: string;
  titleEn: string;
  category: string;
  icon: string;
  defaultAspectRatio: '--ar 4:5' | '--ar 1:1' | '--ar 9:16' | '--ar 16:9';
  recommendedFormat: string;
  prompt: string;
  usageDescriptionAr: string;
  sampleImageUrl: string;
  accentColor: string;
}

export interface ClientAdStudioState {
  remainingQuota: number;
  totalQuota: number;
  savedDesignsCount: number;
  lastGeneratedPrompt?: string;
}

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  type: 
    | 'activation_request' 
    | 'whatsapp_message' 
    | 'registration' 
    | 'order' 
    | 'order_ready'
    | 'delivery_ready'
    | 'service_request' 
    | 'system'
    | 'upgrade_request'
    | 'domain_activation'
    | 'domain_approved'
    | 'plan_renewed'
    | 'addon_order'
    | 'broadcast';
  tenantId?: number;
  tenantSlug?: string;
  tenantName?: string;
  tenantEmail?: string;
  tenantPhone?: string;
  targetRole?: 'super_admin' | 'owner' | 'all' | 'cashier' | 'waiter' | 'kitchen' | 'delivery';
  targetTenantId?: number;
  targetTenantSlug?: string;
  requestedPlan?: 'basic' | 'plus' | 'pro' | 'enterprise';
  requestedDomain?: string;
  requestedService?: string;
  read: boolean;
  timestamp: string;
  actionUrl?: string;
  actionType?: 'activate_tenant' | 'activate_plan' | 'activate_domain' | 'open_link' | 'none';
  actionPayload?: any;
}

