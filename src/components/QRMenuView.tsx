import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MenuItem, Category, SiteSettings, Order, CustomerReview, SpecialOffer, MenuLayoutStyle, MenuFontFamily, MenuCardStyle, MenuHeaderStyle } from '../types';
import { RestaurantInfoView } from './RestaurantInfoView';
import { AppLanguage, t, getLocalizedDish, getLocalizedCategory, getLocalizedField, saveLanguagePreference, getLocalizedRestaurantName, getLocalizedRestaurantSubtitle } from '../utils/translations';
import { ElectronicInvoiceModal } from './ElectronicInvoiceModal';
import { isSubscriptionExpired, calculateSubscriptionDaysRemaining } from '../lib/firebase';
import { triggerHapticFeedback } from '../utils/haptic';
import { findCustomerByPhone, saveOrUpdateCustomerCRM } from '../utils/customerCrm';
import { loadCustomerMemory, saveCustomerMemory, clearCustomerMemory, CustomerOrderMemory } from '../utils/customerMemory';
import { HorizontalScrollContainer } from './common/HorizontalScrollContainer';
import { generateUnifiedOrderId } from '../utils/orderNumber';
import { CurrencySwitcher } from './CurrencySwitcher';
import { SafeImage } from './SafeImage';
import { FALLBACK_RESTAURANT_COVER, FALLBACK_DISH_IMAGE } from '../utils/imageUpload';
import { openSafeExternalUrl } from '../utils/uiFeedback';
import {
  AddBurstButton,
  AnimatedCount,
  LiveStepTrack,
  PaperPlaneSendButton
} from './ui/MicroInteractions';
import { 
  getSelectedMenuCurrency, 
  convertCurrency, 
  normalizeCurrencyCode, 
  SUPPORTED_CURRENCIES, 
  ExchangeRatesData, 
  getLiveExchangeRates 
} from '../lib/currencyService';
import { 
  Search, Plus, Minus, ShoppingBasket, Info, Armchair, Send, X, Bell, 
  MapPin, Phone, Wifi, Utensils, MessageSquare, MessageSquareText, ExternalLink, CreditCard, 
  DollarSign, CheckCircle2, Clock, Receipt, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, SlidersHorizontal, Copy, Check, Sparkles, AlertCircle, QrCode, Star, ShoppingBag, Calendar, User, Tag, FileText, Download, Printer, Globe, Lock, ShieldAlert, RotateCw, RotateCcw,
  Home, Gift
} from 'lucide-react';

interface QRMenuViewProps {
  menuItems: MenuItem[];
  categories: Category[];
  siteSettings: SiteSettings;
  selectedTable: string;
  onTableChange: (table: string) => void;
  cart: { item: MenuItem; qty: number; notes?: string }[];
  onAddToCart: (item: MenuItem) => void;
  onChangeQty: (itemId: number, delta: number) => void;
  onUpdateCartItemNotes?: (itemId: number, notes: string) => void;
  onConfirmOrder: (notes: string, generatedOrder?: Order) => void;
  onNavigateToInfo: () => void;
  isCartOpen: boolean;
  onToggleCart: () => void;
  onTriggerWaiterCall: (reason?: string) => void;
  orders: Order[];
  reviews: CustomerReview[];
  onAddReview: (review: Omit<CustomerReview, 'id' | 'date' | 'approved'>) => void;
  hasQRTableContext?: boolean;
  activeTab?: 'menu' | 'cart' | 'info' | 'orders' | 'payment' | 'offers';
  onTabChange?: (tab: 'menu' | 'cart' | 'info' | 'orders' | 'payment' | 'offers') => void;
  offers?: SpecialOffer[];
  isMobileMockup?: boolean;
  language?: AppLanguage;
  onLanguageChange?: (lang: AppLanguage) => void;
  isSubscriptionActive?: boolean;
  subscriptionPlan?: 'trial' | 'monthly' | 'yearly';
  subscriptionEndDate?: string;
  printShopPaymentUrl?: string;
}

// Helper to extract a leading emoji and return the emoji + clean text separately
const extractEmojiAndCleanText = (text: string): { emoji: string | null; cleanText: string } => {
  if (!text) return { emoji: null, cleanText: '' };
  
  // Robust regex that matches leading emojis
  const emojiRegex = /^([\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F000}-\u{1F02F}\u{1F0A0}-\u{1F0FF}\u{1F100}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FAFF}]+)\s*(.*)$/u;
  
  const match = text.trim().match(emojiRegex);
  if (match) {
    return {
      emoji: match[1],
      cleanText: match[2].trim()
    };
  }
  
  return { emoji: null, cleanText: text.trim() };
};

export const QRMenuView: React.FC<QRMenuViewProps> = ({
  menuItems = [],
  categories = [],
  siteSettings,
  selectedTable = 'طاولة 1',
  onTableChange,
  cart = [],
  onAddToCart,
  onChangeQty,
  onUpdateCartItemNotes,
  onConfirmOrder,
  onNavigateToInfo,
  isCartOpen,
  onToggleCart,
  onTriggerWaiterCall,
  orders = [],
  reviews = [],
  onAddReview,
  hasQRTableContext = false,
  activeTab: externalActiveTab,
  onTabChange,
  offers = [],
  isMobileMockup = false,
  language = 'ar',
  onLanguageChange,
  isSubscriptionActive = true,
  subscriptionPlan,
  subscriptionEndDate,
  printShopPaymentUrl
}) => {
  const currentLang: AppLanguage = (language === 'en' || language === 'tr' || language === 'ar') ? language : 'ar';
  const isRTL = currentLang === 'ar';

  // Subscription expiry check: "إذا تجاوز التاريخ الحالي subscriptionEndDate، يتم إيقاف المنيو وتحويل حالته إلى غير نشط، وتظهر نافذة منبثقة: (انتهى اشتراكك، يرجى التجديد عبر الضغط هنا)"
  const isExpired = subscriptionEndDate ? isSubscriptionExpired(subscriptionEndDate) : false;
  const isEffectiveSubscriptionActive = isSubscriptionActive && !isExpired;
  const daysRemaining = subscriptionEndDate ? calculateSubscriptionDaysRemaining(subscriptionEndDate) : 7;
  const [isSubscriptionExpiredPopupOpen, setIsSubscriptionExpiredPopupOpen] = useState<boolean>(!isEffectiveSubscriptionActive);
  const [showOwnerRenewalDetails, setShowOwnerRenewalDetails] = useState<boolean>(false);

  const finalPaymentUrl = printShopPaymentUrl || `/renew?slug=${encodeURIComponent(siteSettings.slug || 'menu-pro')}&plan=${subscriptionPlan || 'monthly'}`;

  const handleSelectLanguage = (lang: AppLanguage) => {
    saveLanguagePreference(lang);
    if (onLanguageChange) {
      onLanguageChange(lang);
    }
  };

  // Main Tab Navigation: 'menu' | 'cart' | 'info' | 'orders' | 'payment' | 'offers'
  const [internalActiveTab, setInternalActiveTab] = useState<'menu' | 'cart' | 'info' | 'orders' | 'payment' | 'offers'>('menu');
  const activeTab = externalActiveTab || internalActiveTab;

  const setActiveTab = (tab: 'menu' | 'cart' | 'info' | 'orders' | 'payment' | 'offers') => {
    setInternalActiveTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isFilterBarExpanded, setIsFilterBarExpanded] = useState<boolean>(true);

  // Live Currency Exchange Conversion (متزامن مع الموقع الرئيسي عبر ExchangeRate-API)
  const [activeCurrency, setActiveCurrency] = useState<string>(() => getSelectedMenuCurrency());
  const [exchangeRates, setExchangeRates] = useState<ExchangeRatesData | null>(null);

  React.useEffect(() => {
    getLiveExchangeRates().then(setExchangeRates);
    const handleCurr = (e: any) => {
      if (e?.detail?.currency) setActiveCurrency(e.detail.currency);
    };
    window.addEventListener('menupro-currency-changed', handleCurr);
    return () => window.removeEventListener('menupro-currency-changed', handleCurr);
  }, []);

  const formatItemPrice = (basePrice: number) => {
    const baseCurr = siteSettings.currency || 'TRY';
    const normBase = normalizeCurrencyCode(baseCurr);
    const normTarget = normalizeCurrencyCode(activeCurrency);
    if (normBase === normTarget) {
      return `${basePrice.toFixed(2)} ${SUPPORTED_CURRENCIES[normBase]?.symbol || siteSettings.currency || '₺'}`;
    }
    const converted = convertCurrency(basePrice, normBase, normTarget, exchangeRates || undefined);
    const targetSymbol = SUPPORTED_CURRENCIES[normTarget]?.symbol || normTarget;
    return `${converted.toFixed(2)} ${targetSymbol}`;
  };
  
  // Cart Order Customization State - Defaults to 'توصيل' for external public links and 'صالة' for table QR scans
  const [orderType, setOrderType] = useState<'صالة' | 'توصيل' | 'حجز' | 'سفري'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const hasTable = !!(urlParams.get('table') || urlParams.get('t') || urlParams.get('tbl'));
        const mode = urlParams.get('mode') || urlParams.get('type');
        if (mode === 'delivery' || mode === 'توصيل') return 'توصيل';
        if (mode === 'takeaway' || mode === 'سفري') return 'سفري';
        if (hasTable || hasQRTableContext) return 'صالة';
        return 'توصيل';
      } catch {
        // fallback
      }
    }
    return hasQRTableContext ? 'صالة' : 'توصيل';
  });
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [isLoyalCustomer, setIsLoyalCustomer] = useState<boolean>(false);
  const [customerMemory, setCustomerMemory] = useState<CustomerOrderMemory | null>(() =>
    loadCustomerMemory(siteSettings?.slug)
  );

  // Toast & Bell Shake States
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isBellShaking, setIsBellShaking] = useState<boolean>(false);

  const showToastNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const triggerBellShake = () => {
    setIsBellShaking(true);
    setTimeout(() => setIsBellShaking(false), 750);

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([60, 40, 90, 40, 130]);
      } catch (e) {}
    }

    onTriggerWaiterCall();
    showToastNotification(
      isTableScan 
        ? `🔔 تم تنبيه طاقم الضيافة ونادل الصالة لطاولة ${selectedTable || 'طاولتك'}!` 
        : '🔔 تم تنبيه طاقم الضيافة والاستقبال بنجاح!'
    );
  };

  // Auto-detect URL table scan parameter
  const [isUrlTablePresent] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      return !!(urlParams.get('table') || urlParams.get('t') || urlParams.get('tbl'));
    } catch {
      return false;
    }
  });

  const isTableScan = hasQRTableContext || isUrlTablePresent;

  // Customer Checkout Modal State for External / Delivery Orders
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState<boolean>(false);
  const [pendingCheckoutAction, setPendingCheckoutAction] = useState<'pos' | 'whatsapp' | null>(null);
  const [customerModalError, setCustomerModalError] = useState<string>('');
  const [isGpsLoading, setIsGpsLoading] = useState<boolean>(false);

  const handleGetGPSLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCustomerModalError("عذراً، متصفحك لا يدعم خاصية الـ GPS المباشر.");
      return;
    }
    
    setIsGpsLoading(true);
    setCustomerModalError("");
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const coordinatesText = `📍 موقع مباشر GPS (خط العرض: ${latitude.toFixed(6)}, خط الطول: ${longitude.toFixed(6)})`;
        setCustomerAddress(coordinatesText);
        
        try {
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=ar`);
          if (response.ok) {
            const data = await response.json();
            if (data && data.display_name) {
              setCustomerAddress(`📍 ${data.display_name} (${latitude.toFixed(6)}, ${longitude.toFixed(6)})`);
              showToastNotification("🎯 تم تحديد موقعك التلقائي عبر الـ GPS بدقة!");
            } else {
              showToastNotification("🎯 تم التقاط إحداثيات موقعك الجغرافي بنجاح!");
            }
          } else {
            showToastNotification("🎯 تم التقاط إحداثيات موقعك الجغرافي بنجاح!");
          }
        } catch (e) {
          console.warn("Osm Nominatim error:", e);
          showToastNotification("🎯 تم تحديد الإحداثيات المباشرة عبر الـ GPS.");
        } finally {
          setIsGpsLoading(false);
        }
      },
      (error) => {
        setIsGpsLoading(false);
        let msg = "فشل في تحديد موقعك تلقائياً. يرجى كتابة عنوانك يدوياً.";
        if (error.code === error.PERMISSION_DENIED) {
          msg = "إذن الوصول للموقع الجغرافي مرفوض. يرجى تفعيل الموقع بهاتفك وضغط الزر ثانية.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          msg = "إشارة الـ GPS غير متاحة حالياً. يرجى إدخال عنوانك يدوياً.";
        } else if (error.code === error.TIMEOUT) {
          msg = "انتهت مهلة جلب إحداثيات الـ GPS. أعد المحاولة أو اكتب عنوانك يدوياً.";
        }
        setCustomerModalError(msg);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Auto-detect CRM returning loyal customer
  React.useEffect(() => {
    if (customerPhone && customerPhone.trim().length >= 5) {
      const found = findCustomerByPhone(customerPhone);
      if (found) {
        setIsLoyalCustomer(true);
        if (!customerName || customerName === 'عميل' || customerName === 'عميل دائم') {
          setCustomerName(found.name);
        }
        if (!customerAddress && found.address) {
          setCustomerAddress(found.address);
        }
      } else {
        setIsLoyalCustomer(false);
      }
    } else {
      setIsLoyalCustomer(false);
    }
  }, [customerPhone]);
  const [bookingDate, setBookingDate] = useState<string>('');
  const [bookingTime, setBookingTime] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [isLangMenuOpen, setIsLangMenuOpen] = useState<boolean>(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'cash' | 'pos' | 'online'>('cash');

  // Post Order Rating Modal State
  const [isRatingModalOpen, setIsRatingModalOpen] = useState<boolean>(false);
  const [ratingVal, setRatingVal] = useState<number>(5);
  const [reviewNameInput, setReviewNameInput] = useState<string>('');
  const [reviewCommentInput, setReviewCommentInput] = useState<string>('');
  const [reviewSentSuccess, setReviewSentSuccess] = useState<boolean>(false);
  const [selectedAspects, setSelectedAspects] = useState<string[]>([]);

  const toggleAspect = (aspect: string) => {
    setSelectedAspects(prev => 
      prev.includes(aspect) ? prev.filter(a => a !== aspect) : [...prev, aspect]
    );
  };

  // Call Waiter Modal & Reason State
  const [isWaiterModalOpen, setIsWaiterModalOpen] = useState<boolean>(false);
  const [waiterReason, setWaiterReason] = useState<string>('طلب عام / مساعدة');
  const [waiterCallSent, setWaiterCallSent] = useState<boolean>(false);

  // Brief Order Completion Notification Popup State
  const [orderSuccessPopup, setOrderSuccessPopup] = useState<boolean>(false);

  // E-Invoice State
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState<boolean>(false);
  const [isStaffLoginModalOpen, setIsStaffLoginModalOpen] = useState<boolean>(false);

  const getCategoryIcon = (catName: string, catIcon?: string): string => {
    if (catIcon && catIcon.trim() && catIcon.length <= 4) return catIcon;
    const name = (catName || '').toLowerCase();
    if (name.includes('جاتوه') || name.includes('كيك') || name.includes('حلى') || name.includes('حلويات') || name.includes('تورتة') || name.includes('dessert')) return '🍰';
    if (name.includes('آيس') || name.includes('ايس') || name.includes('بوظة') || name.includes('مثلجات') || name.includes('ice')) return '🍦';
    if (name.includes('مخبوزات') || name.includes('معجنات') || name.includes('فطائر') || name.includes('خبز') || name.includes('كرواسون') || name.includes('bakery')) return '🥐';
    if (name.includes('مشاوي') || name.includes('لحوم') || name.includes('كباب') || name.includes('شواء') || name.includes('bbq') || name.includes('grill')) return '🥩';
    if (name.includes('برغر') || name.includes('برجر') || name.includes('ساندوتش') || name.includes('burger') || name.includes('sandwich')) return '🍔';
    if (name.includes('بيتزا') || name.includes('إيطالي') || name.includes('pizza')) return '🍕';
    if (name.includes('سلطة') || name.includes('سلطات') || name.includes('مقبلات') || name.includes('salad')) return '🥗';
    if (name.includes('قهوة') || name.includes('ساخنة') || name.includes('كافيه') || name.includes('شاي') || name.includes('coffee')) return '☕';
    if (name.includes('مشروب') || name.includes('عصير') || name.includes('عصائر') || name.includes('باردة') || name.includes('كوكتيل') || name.includes('drink')) return '🥤';
    if (name.includes('عرض') || name.includes('عروض') || name.includes('وجبة') || name.includes('وجبات')) return '🎁';
    return '🍽️';
  };

  // Smart Upselling & Cross-selling State
  const [upsellModal, setUpsellModal] = useState<{
    triggerItem: MenuItem;
    discountPct: number;
  } | null>(null);

  // Curated smart add-on suggestions for upselling
  const smartAddons: MenuItem[] = [
    {
      id: 9901,
      name: currentLang === 'tr' ? 'Çıtır Patates Kızartması' : currentLang === 'en' ? 'Crispy French Fries' : 'بطاطس مقرمشة ذهبية 🍟',
      nameTr: 'Çıtır Patates Kızartması',
      nameEn: 'Crispy French Fries',
      price: 12,
      category: 'مقبلات',
      desc: currentLang === 'tr' ? 'Özel baharatlı çıtır patates' : currentLang === 'en' ? 'Seasoned golden fries' : 'بطاطس مقرمشة متبلة ببهارات الشيف الخاصة',
      icon: '🍟',
      status: 'available'
    },
    {
      id: 9902,
      name: currentLang === 'tr' ? 'Buz Gibi Meşrubat' : currentLang === 'en' ? 'Cold Soft Drink' : 'مشروب غازي بارد منعش 🥤',
      nameTr: 'Buz Gibi Meşrubat',
      nameEn: 'Cold Soft Drink',
      price: 6,
      category: 'مشروبات',
      desc: currentLang === 'tr' ? 'Buz gibi serinletici içecek' : currentLang === 'en' ? 'Chilled refreshing soft drink' : 'مشروب بارد ومنعش يكمل متعة وجبتك',
      icon: '🥤',
      status: 'available'
    },
    {
      id: 9903,
      name: currentLang === 'tr' ? 'Özel Sarımsaklı & Çedar Sos' : currentLang === 'en' ? 'Signature Garlic & Cheddar' : 'صوصات الشيف (ثومية وشيدر) 🧄',
      nameTr: 'Özel Sarımsaklı & Çedar Sos',
      nameEn: 'Signature Garlic & Cheddar',
      price: 4,
      category: 'صوصات',
      desc: currentLang === 'tr' ? 'Özel sos ikilisi' : currentLang === 'en' ? 'Dipping sauce combo' : 'مزيج صوصات غنية لإضافة نكهة استثنائية',
      icon: '🧄',
      status: 'available'
    },
    {
      id: 9904,
      name: currentLang === 'tr' ? 'Sıcak Çikolatalı Tatlı / Kurabiye' : currentLang === 'en' ? 'Warm Cookie / Sweet Treat' : 'حلى الشيف الساخن اللذيذ 🍰',
      nameTr: 'Sıcak Çikolatalı Tatlı / Kurabiye',
      nameEn: 'Warm Cookie / Sweet Treat',
      price: 15,
      category: 'حلويات',
      desc: currentLang === 'tr' ? 'Enfes tatlı kapanış' : currentLang === 'en' ? 'Delicious chef dessert' : 'اختتام فاخر ومثالي لوجبتك بحلاوة مميزة',
      icon: '🍰',
      status: 'available'
    }
  ];

  const handleAddToCartWithUpsell = (item: MenuItem) => {
    if (item.status === 'out_of_stock') {
      return;
    }
    triggerHapticFeedback(25);
    onAddToCart(item);
  };

  const handleAcceptComboUpsell = () => {
    if (upsellModal) {
      // Add fries and cold drink as combo add-ons with combo discount
      onAddToCart(smartAddons[0]);
      onAddToCart(smartAddons[1]);
      setUpsellModal(null);
    }
  };

  // Only visible categories for customer (excluding duplicate 'الكل' / 'all' from database)
  const visibleCategories = categories.filter(c => !c.hidden && c.name !== 'الكل' && c.name?.toLowerCase() !== 'all' && c.id !== 'all');
  const hiddenCategoryNames = new Set(categories.filter(c => c.hidden).map(c => c.name));

  // Filter Items with enhanced smart matching (across Arabic, Turkish, English)
  const filteredItems = menuItems.filter(item => {
    if (hiddenCategoryNames.has(item.category)) return false;
    const query = searchQuery.trim().toLowerCase();
    const matchesCat = activeCategory === 'all' || item.category === activeCategory;
    if (!query) return matchesCat;

    const matchAr = (item.name && item.name.toLowerCase().includes(query)) || (item.desc && item.desc.toLowerCase().includes(query));
    const matchTr = (item.nameTr && item.nameTr.toLowerCase().includes(query)) || (item.descTr && item.descTr.toLowerCase().includes(query));
    const matchEn = (item.nameEn && item.nameEn.toLowerCase().includes(query)) || (item.descEn && item.descEn.toLowerCase().includes(query));
    const matchCat = (item.category && item.category.toLowerCase().includes(query));
    return matchesCat && (matchAr || matchTr || matchEn || matchCat);
  });

  // Cart Calculations
  const cartItemCount = (cart || []).reduce((sum, c) => sum + (c?.qty || 0), 0);
  const cartSubtotal = (cart || []).reduce((sum, c) => sum + ((c?.item?.price || 0) * (c?.qty || 0)), 0);
  const isTaxEnabled = siteSettings.enableTax !== false && siteSettings.enableTaxCalculation !== false && (siteSettings.taxPercentage ?? 15) > 0;
  const taxPercentage = isTaxEnabled ? (siteSettings.taxPercentage ?? 15) : 0;
  const effectiveTaxRate = isTaxEnabled ? (taxPercentage / 100) : 0;
  const cartTax = isTaxEnabled ? (cartSubtotal * effectiveTaxRate) : 0;
  const isDelivery = orderType === 'توصيل';
  const appliedDeliveryFee = isDelivery && siteSettings.enableDeliveryFee !== false && siteSettings.deliveryFee ? siteSettings.deliveryFee : 0;
  const cartGrandTotal = cartSubtotal + (isTaxEnabled ? cartTax : 0) + appliedDeliveryFee;

  // Smart Table Orders: Only show active unpaid orders on the live invoice tab so when paid at POS it resets for the next guest
  const tableOrders = (orders || []).filter(o => o?.table === selectedTable && o?.status !== 'delivered');
  const pastPaidOrders = (orders || []).filter(o => o?.table === selectedTable && o?.status === 'delivered');
  const tableGrandTotal = (tableOrders || []).reduce((sum, o) => sum + (o?.total || 0), 0);

  // In-Cart Complementary Upsell Recommendations (Fries, Appetizers, Juices, Desserts)
  const cartItemIds = new Set((cart || []).map(c => c.item.id));
  const suggestedSides = (menuItems || []).filter(item => {
    if (cartItemIds.has(item.id)) return false;
    const cat = (item.category || '').toLowerCase();
    const name = (item.name || '').toLowerCase();
    return (
      cat.includes('مشروب') || cat.includes('عصير') || cat.includes('مقبل') ||
      cat.includes('حلو') || name.includes('بطاطا') || name.includes('عصير') ||
      name.includes('كولا') || name.includes('ماء') || name.includes('سلطة')
    );
  }).slice(0, 4);

  const fallbackSuggestedSides = suggestedSides.length >= 2
    ? suggestedSides
    : (menuItems || []).filter(item => !cartItemIds.has(item.id)).slice(0, 4);

  // Live Order Status Progress Bar (تم الاستلام -> قيد التحضير -> جاهز ويصلك -> بالهناء والشفاء)
  const renderLiveOrderProgressBar = (order: Order) => (
    <LiveStepTrack orderId={order.id} status={order.status} isRtl={isRTL} />
  );

  // Auto-detect table and order type from URL parameter (?table=X or ?t=X or ?mode=delivery)
  React.useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlTable = urlParams.get('table') || urlParams.get('t') || urlParams.get('tbl');
      const urlMode = urlParams.get('mode') || urlParams.get('type');

      if (urlTable && onTableChange) {
        const formattedTable = urlTable.startsWith('طاولة') || urlTable.toLowerCase().startsWith('table') 
          ? urlTable 
          : `طاولة ${urlTable}`;
        onTableChange(formattedTable);
        setOrderType('صالة');
      } else if (urlMode === 'delivery' || urlMode === 'توصيل') {
        setOrderType('توصيل');
      } else if (urlMode === 'takeaway' || urlMode === 'سفري') {
        setOrderType('سفري');
      }
    } catch (e) {
      console.warn('Could not parse URL parameters', e);
    }
  }, [onTableChange]);

  // Auto-trigger Rating Modal when order status changes to 'delivered'
  React.useEffect(() => {
    const deliveredOrder = (orders || []).find(o => (o?.table === selectedTable || (customerName && o?.customer?.name === customerName)) && o?.status === 'delivered');
    if (deliveredOrder) {
      const promptedKey = `rating_prompted_${deliveredOrder.id}`;
      if (!localStorage.getItem(promptedKey) && !isRatingModalOpen && !reviewSentSuccess) {
        localStorage.setItem(promptedKey, 'true');
        setIsRatingModalOpen(true);
      }
    }
  }, [orders, selectedTable, customerName]);

  const handleSendWaiterCall = (reason: string) => {
    triggerHapticFeedback(30);
    setWaiterReason(reason);
    onTriggerWaiterCall();
    setWaiterCallSent(true);
    setTimeout(() => {
      setWaiterCallSent(false);
      setIsWaiterModalOpen(false);
    }, 2000);
  };

  // Check if mandatory customer data modal is required for external / delivery orders
  const checkCustomerDataForExternalOrder = (isWhatsApp: boolean): boolean => {
    const isExternal = orderType === 'توصيل' || orderType === 'سفري' || orderType === 'حجز' || !isTableScan;
    const isRequireData = siteSettings.requireCustomerDataOnDelivery !== false;

    if (isExternal && isRequireData) {
      const needsName = !customerName.trim();
      const needsPhone = !customerPhone.trim();
      const needsAddress = orderType === 'توصيل' && !customerAddress.trim();

      if (needsName || needsPhone || needsAddress) {
        setPendingCheckoutAction(isWhatsApp ? 'whatsapp' : 'pos');
        setCustomerModalError('');
        setIsCustomerModalOpen(true);
        return true;
      }
    }
    return false;
  };

  const handleSaveCustomerModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setCustomerModalError('يرجى إدخال الاسم الكريم لاستكمال الطلب.');
      return;
    }
    if (!customerPhone.trim() || customerPhone.trim().length < 5) {
      setCustomerModalError('يرجى إدخال رقم هاتف / واتساب صحيح للتواصل.');
      return;
    }
    if (orderType === 'توصيل' && !customerAddress.trim()) {
      setCustomerModalError('يرجى إدخال عنوان التوصيل التفصيلي (الحي، الشارع، البناء).');
      return;
    }

    setCustomerModalError('');
    setIsCustomerModalOpen(false);

    saveOrUpdateCustomerCRM({
      name: customerName.trim(),
      phone: customerPhone.trim(),
      address: customerAddress.trim(),
    });

    const isWhatsApp = pendingCheckoutAction === 'whatsapp';
    setPendingCheckoutAction(null);

    if (isWhatsApp) {
      handleSendWhatsAppOrderDirect();
    } else {
      handleConfirmCartOrderDirect(false);
    }
  };

  const handleConfirmCartOrderDirect = (isWhatsApp: boolean) => {
    if (cart.length === 0) return;
    triggerHapticFeedback([40, 60, 40]);

    if (customerPhone && customerPhone.trim()) {
      saveOrUpdateCustomerCRM({
        name: customerName || 'عميل كريم',
        phone: customerPhone,
        address: customerAddress,
      });
    }

    let fullNotes = isWhatsApp ? '[📱 طلب محول عبر الواتساب] ' : '';
    if (orderNotes.trim()) fullNotes += `[ملاحظات العميل: ${orderNotes.trim()}] `;
    if (orderType === 'توصيل') {
      fullNotes += `[طلب توصيل] الاسم: ${customerName || 'عميل'} | هاتف: ${customerPhone} | العنوان: ${customerAddress}`;
    } else if (orderType === 'حجز') {
      fullNotes += `[حجز طاولة مسبق] التاريخ: ${bookingDate} | الوقت: ${bookingTime} | الاسم: ${customerName} | هاتف: ${customerPhone}`;
    } else if (orderType === 'سفري') {
      fullNotes += `[استلام سفري] الاسم: ${customerName} | هاتف: ${customerPhone}`;
    }

    // Build snapshot with unified order ID matching all POS, Kitchen, and Delivery screens
    const unifiedId = generateUnifiedOrderId(orders);
    const newSnapshotOrder: Order = {
      id: unifiedId,
      table: selectedTable,
      items: cart.map(c => ({
        itemId: c.item.id,
        name: c.item.name,
        qty: c.qty,
        price: c.item.price,
        category: c.item.category
      } as any)),
      total: cartGrandTotal,
      status: 'preparing',
      type: orderType === 'توصيل' ? 'توصيل' : orderType === 'سفري' ? 'سفري' : 'صالة',
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      notes: fullNotes,
      customerName: customerName || undefined,
      customerPhone: customerPhone || undefined,
      customerAddress: customerAddress || undefined,
      deliveryAddress: customerAddress || undefined,
      isWhatsAppOrder: isWhatsApp,
      orderSource: isWhatsApp ? 'whatsapp' : 'qr_table',
    };

    if (orderType === 'حجز' && bookingDate && bookingTime && typeof navigator !== 'undefined' && navigator.onLine) {
      void fetch('/api/public/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: siteSettings?.slug || undefined,
          restaurantId: (siteSettings as any)?.restaurantId || undefined,
          customerName: customerName || 'عميل',
          customerPhone: customerPhone || '-',
          date: bookingDate,
          time: bookingTime,
          notes: fullNotes,
        }),
      }).catch(() => {});
    }

    onConfirmOrder(fullNotes, newSnapshotOrder);
    setSelectedInvoiceOrder(newSnapshotOrder);

    saveCustomerMemory(
      siteSettings?.slug,
      cart.map((c) => ({
        id: c.item.id,
        name: c.item.name,
        qty: c.qty,
        price: c.item.price,
      })),
      orderNotes,
      orderType,
      cartGrandTotal
    );
    setCustomerMemory(loadCustomerMemory(siteSettings?.slug));

    // Show brief, elegant confirmation popup as requested by the user
    setOrderSuccessPopup(true);
    setTimeout(() => {
      setOrderSuccessPopup(false);
      setActiveTab('orders');
    }, 2800);

    // Set default reviewer name
    if (customerName) {
      setReviewNameInput(customerName);
    }
  };

  const handleConfirmCartOrder = (isWhatsAppArg?: boolean | React.MouseEvent) => {
    const isWhatsApp = typeof isWhatsAppArg === 'boolean' ? isWhatsAppArg : false;
    if (cart.length === 0) return;

    if (checkCustomerDataForExternalOrder(isWhatsApp)) {
      return;
    }

    handleConfirmCartOrderDirect(isWhatsApp);
  };

  const handleSendWhatsAppOrderDirect = () => {
    if (cart.length === 0) return;
    triggerHapticFeedback([50, 50]);

    const storeName = siteSettings.brandName || 'مطعمنا';
    const rawPhone = siteSettings.whatsappNumber || siteSettings.phone || '905528888888';
    const cleanPhone = rawPhone.replace(/\D/g, '');

    const itemsListText = cart
      .map((c, i) => `${i + 1}. *${c.item.name}* (العدد: ${c.qty}) - بسعر: ${(c.item.price * c.qty).toFixed(2)} ${siteSettings.currency}`)
      .join('\n');

    let orderMetaDetails = `نوع الطلب: *${orderType}*\n`;
    if (orderNotes.trim()) {
      orderMetaDetails += `📝 ملاحظات خاصة: *${orderNotes.trim()}*\n`;
    }
    if (orderType === 'صالة') {
      orderMetaDetails += `رقم الطاولة: *${selectedTable}*\n`;
    } else if (orderType === 'توصيل') {
      orderMetaDetails += `الاسم: *${customerName || 'عميل'}*\nالهاتف: *${customerPhone}*\nالعنوان: *${customerAddress}*\n`;
    } else if (orderType === 'حجز') {
      orderMetaDetails += `الاسم: *${customerName}*\nالتاريخ: *${bookingDate}* | الوقت: *${bookingTime}*\nالهاتف: *${customerPhone}*\n`;
    }

    const fullMsg = `السلام عليكم ورحمة الله وبركاته 🌸
أود إرسال طلب جديد من المنيو الرقمي الخاص بـ *${storeName}* 🍽️

📋 *تفاصيل الطلب:*
${itemsListText}

-----------------------------
💵 المجموع الفرعي: ${cartSubtotal.toFixed(2)} ${siteSettings.currency}
${(orderType === 'توصيل' && siteSettings.deliveryFee) ? `🛵 أجرة التوصيل: ${siteSettings.deliveryFee.toFixed(2)} ${siteSettings.currency}\n` : ''}💰 الإجمالي المالي: *${cartGrandTotal.toFixed(2)} ${siteSettings.currency}*
-----------------------------
📍 *بيانات العميل والتوصيل:*
${orderMetaDetails}
شكراً لكم منتظر تأكيدكم اللطيف! ✨`;

    const encodedMsg = encodeURIComponent(fullMsg);
    const waUrl = `https://wa.me/${cleanPhone.startsWith('0') ? '90' + cleanPhone.slice(1) : cleanPhone}?text=${encodedMsg}`;

    // Also register order in POS system with isWhatsApp flag
    handleConfirmCartOrderDirect(true);

    // Open WhatsApp URL safely without window.open
    openSafeExternalUrl(waUrl);
  };

  const handleSendWhatsAppOrder = () => {
    if (cart.length === 0) return;

    if (checkCustomerDataForExternalOrder(true)) {
      return;
    }

    handleSendWhatsAppOrderDirect();
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewNameInput.trim() || (!reviewCommentInput.trim() && selectedAspects.length === 0)) return;

    let finalComment = reviewCommentInput;
    if (selectedAspects.length > 0) {
      finalComment = `[نقاط تميز: ${selectedAspects.join('، ')}] ${reviewCommentInput}`;
    }

    onAddReview({
      customerName: reviewNameInput,
      rating: ratingVal,
      comment: finalComment || 'خدمة ممتازة وطعام لذيذ!',
    });

    setReviewSentSuccess(true);
    setTimeout(() => {
      setReviewSentSuccess(false);
      setIsRatingModalOpen(false);
      setReviewCommentInput('');
      setSelectedAspects([]);
      setActiveTab('orders');
    }, 3000);
  };

  // 1. Intelligent HTML / CSS Design Extractor
  // Extracts ONLY styling (colors, fonts, CSS) from any uploaded / custom template
  // Never renders raw HTML body/mock products; always preserves the real React menu and real DB items
  const extractedDesign = React.useMemo(() => {
    const rawHtml = siteSettings.customHtmlTemplate || '';
    if (!rawHtml || !rawHtml.trim()) return null;

    const result: {
      primaryColor?: string;
      backgroundColor?: string;
      cardBgColor?: string;
      textColor?: string;
      fontFamily?: MenuFontFamily;
      borderRadius?: string;
      customCss?: string;
      hasColors: boolean;
    } = { hasColors: false };

    // 1. Extract CSS rules inside <style> tags
    const styleTagRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let accumulatedCss = '';
    let match: RegExpExecArray | null;
    while ((match = styleTagRegex.exec(rawHtml)) !== null) {
      if (match[1]) accumulatedCss += match[1].trim() + '\n\n';
    }

    // 2. Extract colors (Hex, RGB) from CSS and inline styles
    const colorHexRegex = /#(?:[0-9a-fA-F]{3}){1,2}\b/g;
    const hexColors = rawHtml.match(colorHexRegex) || [];

    // Detect specific rust/terracotta/amber patterns explicitly first
    if (/#7E341B|#782F16|#632511/i.test(rawHtml)) {
      result.primaryColor = '#7E341B';
    }
    if (/#FAF6F0|#FAF3EC|#FCF9F4/i.test(rawHtml)) {
      result.backgroundColor = '#FAF6F0';
    }

    // Tailwind extend config block extraction for extreme precision
    const tailwindBgMatch = rawHtml.match(/(?:bg|app-bg|appBg)\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/i);
    if (tailwindBgMatch && tailwindBgMatch[1]) {
      result.backgroundColor = tailwindBgMatch[1];
    }
    const tailwindCardBgMatch = rawHtml.match(/(?:cardBg|card-bg|app-card-bg)\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/i);
    if (tailwindCardBgMatch && tailwindCardBgMatch[1]) {
      result.cardBgColor = tailwindCardBgMatch[1];
    }
    const tailwindRustMatch = rawHtml.match(/(?:rust|rustDark|primary|themeColor)\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/i);
    if (tailwindRustMatch && tailwindRustMatch[1]) {
      result.primaryColor = tailwindRustMatch[1];
    }

    // Background color pattern (standard CSS)
    const bgMatch = rawHtml.match(/(?:background(?:-color)?|bg)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/i);
    if (bgMatch && bgMatch[1] && bgMatch[1].startsWith('#') && !result.backgroundColor) {
      result.backgroundColor = bgMatch[1];
    }

    // Text color pattern
    const textMatch = rawHtml.match(/(?:color|text(?:-color)?)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/i);
    if (textMatch && textMatch[1] && textMatch[1].startsWith('#')) {
      result.textColor = textMatch[1];
    }

    // Primary / Theme / Accent color pattern
    const primaryMatch = rawHtml.match(/(?:--primary|--accent|primary(?:-color)?|theme(?:-color)?|btn-primary)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8})/i);
    if (primaryMatch && primaryMatch[1] && !result.primaryColor) {
      result.primaryColor = primaryMatch[1];
    }

    // Fallback extraction from list of hex colors found in document, ignoring light background/white colors for primary
    if (hexColors.length > 0) {
      const distinct = Array.from(new Set(hexColors)).filter(c => {
        const lower = c.toLowerCase();
        return !['#ffffff', '#faf6f0', '#faf3ec', '#fcf9f4', '#fff', '#f3f4f6', '#f9fafb'].includes(lower);
      });
      if (distinct[0] && !result.primaryColor) result.primaryColor = distinct[0];
    }

    // Default card background color if bg-white or app-card-bg is used
    if (/bg-white/i.test(rawHtml) || /app-card-bg|cardBg/i.test(rawHtml)) {
      result.cardBgColor = '#ffffff';
    }

    // Card background pattern in styles
    const cardBgMatch = rawHtml.match(/(?:\.card|\.dish|\.item|\.meal)[^{]*\{[^}]*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,8})/i);
    if (cardBgMatch && cardBgMatch[1]) {
      result.cardBgColor = cardBgMatch[1];
    }

    // Font family pattern
    if (/cairo/i.test(rawHtml)) result.fontFamily = 'cairo';
    else if (/tajawal/i.test(rawHtml)) result.fontFamily = 'tajawal';
    else if (/almarai/i.test(rawHtml)) result.fontFamily = 'almarai';
    else if (/alexandria/i.test(rawHtml)) result.fontFamily = 'alexandria';
    else if (/amiri/i.test(rawHtml)) result.fontFamily = 'amiri';

    // Border radius pattern
    if (/border-radius\s*:\s*(?:0px|0)\b/i.test(rawHtml)) result.borderRadius = 'rounded-none';
    else if (/border-radius\s*:\s*(?:24px|1\.5rem|30px|32px)\b/i.test(rawHtml)) result.borderRadius = 'rounded-3xl';
    else if (/border-radius\s*:\s*(?:16px|1rem|18px|20px)\b/i.test(rawHtml)) result.borderRadius = 'rounded-2xl';
    else if (/border-radius\s*:\s*(?:8px|10px|12px|0\.75rem)\b/i.test(rawHtml)) result.borderRadius = 'rounded-xl';

    if (accumulatedCss.trim()) {
      result.customCss = accumulatedCss.trim();
    }

    result.hasColors = Boolean(result.primaryColor || result.backgroundColor || result.cardBgColor || hexColors.length > 0);
    return result;
  }, [siteSettings.customHtmlTemplate]);

  const aiTheme = siteSettings.aiThemeConfig;
  const currentLayout: MenuLayoutStyle = aiTheme?.layoutStyle || 'grid';
  const currentFont: MenuFontFamily = extractedDesign?.fontFamily || aiTheme?.fontFamily || siteSettings.fontFamily || 'cairo';
  const currentCardStyle: MenuCardStyle = aiTheme?.cardStyle || 'solid';
  const currentHeaderStyle: MenuHeaderStyle = aiTheme?.headerStyle || 'banner';
  const currentBorderRadius = extractedDesign?.borderRadius || aiTheme?.borderRadius || siteSettings.borderRadius || '20px';

  // Helper function to check if a hex color is light for smart high-contrast text
  const isLightHex = (hex?: string): boolean => {
    if (!hex) return false;
    const color = hex.toLowerCase().trim().replace('#', '');
    if (['fff', 'ffffff', 'f8fafc', 'f1f5f9', 'f0f0f0', 'fafafa', 'fdfbf7', 'f5f3ff', 'e2e8f0', 'faf6f0', 'faf3ec', 'fcf9f4'].includes(color)) return true;
    if (color.length === 6) {
      const r = parseInt(color.substring(0, 2), 16);
      const g = parseInt(color.substring(2, 4), 16);
      const b = parseInt(color.substring(4, 6), 16);
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        return (r * 299 + g * 587 + b * 114) / 1000 > 165;
      }
    } else if (color.length === 3) {
      const r = parseInt(color[0] + color[0], 16);
      const g = parseInt(color[1] + color[1], 16);
      const b = parseInt(color[2] + color[2], 16);
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        return (r * 299 + g * 587 + b * 114) / 1000 > 165;
      }
    }
    return false;
  };

  const pageBg = extractedDesign?.backgroundColor || aiTheme?.backgroundColor || siteSettings.backgroundColor || '#fcf9f4';
  const cardBg = extractedDesign?.cardBgColor || aiTheme?.cardBgColor || siteSettings.cardBgColor || '#ffffff';
  const isPageLight = isLightHex(pageBg);
  const isCardLight = isLightHex(cardBg);

  // Quick layout switcher on the customer menu
  const [customerSelectedLayout, setCustomerSelectedLayout] = useState<MenuLayoutStyle | null>(null);
  const activeEffectiveLayout = customerSelectedLayout || currentLayout;

  const getFontClass = (f: MenuFontFamily) => {
    switch(f) {
      case 'cairo': return 'font-cairo';
      case 'tajawal': return 'font-tajawal';
      case 'almarai': return 'font-almarai';
      case 'alexandria': return 'font-alexandria';
      case 'amiri': return 'font-amiri';
      default: return 'font-cairo';
    }
  };

  const getCardStyleClasses = (s: MenuCardStyle) => {
    switch (s) {
      case 'glass':
        return 'backdrop-blur-md border shadow-lg';
      case 'neon':
        return 'border-2 shadow-[0_0_15px_rgba(212,175,55,0.25)]';
      case 'elevated':
        return 'shadow-2xl border border-white/5 hover:shadow-amber-500/10';
      case 'bordered':
        return 'border-2 shadow-xs';
      case 'solid':
      default:
        return 'border shadow-md';
    }
  };

  // Dynamic Custom HTML Bridge & PostMessage Listener
  React.useEffect(() => {
    const safeImageUrl = (raw: unknown): string => {
      if (typeof raw !== 'string') return '';
      const trimmed = raw.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('/')) return trimmed;
      try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? trimmed : '';
      } catch {
        return '';
      }
    };

    const handleMessage = (event: MessageEvent) => {
      // Accept only same-origin messages or sandboxed srcDoc iframe origin ('null')
      if (event.origin !== window.location.origin && event.origin !== 'null') return;
      const data = event.data;
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;

      if (data.type === 'MENUPRO_ADD_TO_CART') {
        const item = (menuItems || []).find(i => i.id === data.itemId || String(i.id) === String(data.itemId));
        if (item) {
          onAddToCart(item);
        } else if (typeof data.title === 'string' && data.title.trim()) {
          const numericPrice = Number(data.price);
          const safePrice = Number.isFinite(numericPrice) && numericPrice >= 0 && numericPrice <= 100000 ? numericPrice : 0;
          onAddToCart({
            id: Number.isFinite(Number(data.itemId)) ? Number(data.itemId) : Date.now(),
            name: data.title.trim().slice(0, 120),
            price: safePrice,
            desc: typeof data.desc === 'string' ? data.desc.slice(0, 300) : '',
            category: typeof data.category === 'string' ? data.category.slice(0, 60) : 'sandwiches',
            icon: '🍔',
            imgUrl: safeImageUrl(data.image ?? data.img),
            status: 'available'
          });
        }
      } else if (data.type === 'MENUPRO_OPEN_CART') {
        setInternalActiveTab('cart');
      } else if (data.type === 'MENUPRO_CALL_WAITER') {
        if (onTriggerWaiterCall) {
          onTriggerWaiterCall('مساعدة من الطاولة');
        } else if (isTableScan && orderType === 'صالة') {
          setIsWaiterModalOpen(true);
        }
      } else if (data.type === 'MENUPRO_FILTER_CAT') {
        if (typeof data.categoryId === 'string' && data.categoryId.trim()) {
          setActiveCategory(data.categoryId.trim().slice(0, 60));
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [menuItems, onAddToCart, onTriggerWaiterCall, isTableScan, orderType]);

  if (!isEffectiveSubscriptionActive) {
    return (
      <div 
        dir={isRTL ? 'rtl' : 'ltr'}
        className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-6 bg-slate-50 text-slate-900 font-sans"
      >
        <div className="w-20 h-20 bg-white border border-slate-200 rounded-3xl flex items-center justify-center text-3xl shadow-sm text-slate-500">
          📡
        </div>

        <div className="space-y-2 max-w-xs mx-auto">
          <h2 className="text-lg font-black text-slate-900 tracking-tight">
            تعذر الاتصال بالخادم
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            يرجى التأكد من الاتصال بشبكة الإنترنت أو إعادة تحميل الصفحة لاحقاً.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-6 py-2.5 bg-white hover:bg-slate-100 active:scale-95 text-slate-800 text-xs font-bold rounded-2xl border border-slate-300 transition cursor-pointer flex items-center gap-2 shadow-sm"
        >
          <span>إعادة التحميل</span>
          <RotateCw className="w-3.5 h-3.5 text-slate-600" />
        </button>
      </div>
    );
  }

  return (
    <div 
      dir={isRTL ? 'rtl' : 'ltr'}
      className={`transition-colors duration-300 ${getFontClass(currentFont)} text-[#1c1917] w-full ${
        isMobileMockup 
          ? 'min-h-full pb-20 space-y-3' 
          : 'min-h-screen pb-20 max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto px-3 sm:px-6 space-y-4 sm:space-y-5'
      }`}
      style={{
        backgroundColor: pageBg,
        color: extractedDesign?.textColor || siteSettings.textColor || aiTheme?.textColor || '#1c1917',
      }}
    >
      {/* Global Embedded Styles for Bell Shake and Fade */}
      <style>{`
        @keyframes bellShake {
          0% { transform: scale(1) rotate(0deg); }
          15% { transform: scale(1.18) rotate(-22deg); }
          30% { transform: scale(1.18) rotate(22deg); }
          45% { transform: scale(1.12) rotate(-16deg); }
          60% { transform: scale(1.08) rotate(14deg); }
          75% { transform: scale(1.03) rotate(-7deg); }
          90% { transform: scale(1.01) rotate(4deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        .bell-ring-active {
          animation: bellShake 0.75s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
        }
      `}</style>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[250] bg-[#7E341B] text-amber-50 px-5 py-2.5 rounded-full text-xs font-bold shadow-2xl transition-all duration-300 flex items-center gap-2 border border-amber-300/40 animate-fadeIn font-cairo">
          <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {(siteSettings.customCss || aiTheme?.customCss || extractedDesign?.customCss) && (
        <style>{siteSettings.customCss || aiTheme?.customCss || extractedDesign?.customCss}</style>
      )}

      {/* Admin Notice if custom HTML template was uploaded but no colors were found */}
      {siteSettings.customHtmlTemplate && extractedDesign && !extractedDesign.hasColors && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs px-3.5 py-2.5 rounded-2xl flex items-center gap-2 font-bold shadow-xs">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>لم يتم العثور على ألوان بالملف المرفوع، يرجى تعديل الألوان يدوياً من الإعدادات.</span>
        </div>
      )}

      {/* 1. RESPONSIVE ADAPTIVE LUXURY HERO COVER BANNER (مطابق تماماً للشكل المطلوب) */}
      {activeTab === 'menu' && (
        <div className={`relative w-full overflow-hidden shadow-xl border-b border-[#e7dfd5] bg-[#1a1714] ${
          isMobileMockup
            ? 'rounded-b-[28px]'
            : 'rounded-b-[28px] sm:rounded-3xl sm:mt-2 sm:border sm:border-[#e7dfd5]'
        }`}>
          {/* Background Cover Image with Responsive Proportions */}
          <div className={`relative w-full overflow-hidden group ${
            isMobileMockup 
              ? 'h-40' 
              : 'h-44 sm:h-52 md:h-56'
          }`}>
            <SafeImage 
              src={siteSettings.coverImgUrl || siteSettings.bannerUrl || FALLBACK_RESTAURANT_COVER} 
              fallbackSrc={FALLBACK_RESTAURANT_COVER}
              loading="eager"
              fetchPriority="high"
              width={1280}
              height={714}
              alt={getLocalizedRestaurantName(siteSettings, currentLang)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            {/* Top & Bottom Dark Shadow Gradients for perfect text contrast */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/30 to-black/80" />

            {/* Integrated Top Header Navigation Over Image - Matching Exact Design */}
            <div className={`absolute top-3.5 sm:top-4 inset-x-3.5 sm:inset-x-5 flex items-center justify-between gap-2 z-20 font-cairo ${isRTL ? 'flex-row' : 'flex-row-reverse'}`}>
              {/* Left Pill Group in RTL: Golden Delivery Capsule + Language Capsule */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* 1. Golden Delivery / Service Capsule Pill */}
                <button
                  type="button"
                  onClick={() => {
                    const nextType = isTableScan
                      ? (orderType === 'توصيل' ? 'صالة' : 'توصيل')
                      : (orderType === 'توصيل' ? 'صالة' : orderType === 'صالة' ? 'سفري' : 'توصيل');
                    setOrderType(nextType);
                  }}
                  className="bg-[#E7BE83] hover:bg-[#dfb274] text-[#632511] px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-md font-extrabold text-[11px] sm:text-xs cursor-pointer transition active:scale-95 border border-[#dfa95c]"
                  title={currentLang === 'tr' ? 'Hizmet türünü değiştir' : currentLang === 'en' ? 'Change order service type' : 'انقر لتغيير نوع الخدمة'}
                >
                  <span>
                    {orderType === 'توصيل' 
                      ? (currentLang === 'tr' ? 'Teslimat 🛵' : currentLang === 'en' ? 'Delivery 🛵' : 'توصيل 🛵')
                      : orderType === 'سفري' 
                      ? (currentLang === 'tr' ? 'Gel-Al 🛍️' : currentLang === 'en' ? 'Takeaway 🛍️' : 'سفري 🛍️')
                      : isTableScan 
                      ? (currentLang === 'tr' ? `📍 Masa ${selectedTable.replace(/[^0-9]/g, '') || selectedTable}` : currentLang === 'en' ? `📍 Table ${selectedTable.replace(/[^0-9]/g, '') || selectedTable}` : `📍 #${selectedTable.replace(/[^0-9]/g, '') || selectedTable}`)
                      : (currentLang === 'tr' ? 'Masa 🍽️' : currentLang === 'en' ? 'Dine-In 🍽️' : 'صالة 🍽️')
                    }
                  </span>
                </button>

                {/* 2. Live Currency Switcher (ExchangeRate-API) */}
                <CurrencySwitcher variant="menu-header" />

                {/* 3. Language Selector Capsule Pill with Blue Globe Badge */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                    className="bg-[#F8F3ED] hover:bg-white text-stone-800 font-black px-2.5 py-1.5 rounded-full flex items-center gap-1.5 text-[11px] sm:text-xs shadow-sm border border-amber-900/15 transition cursor-pointer active:scale-95"
                    title={currentLang === 'tr' ? 'Dil Değiştir' : currentLang === 'en' ? 'Change Language' : 'تغيير اللغة'}
                  >
                    <ChevronDown className="w-2.5 h-2.5 text-stone-500" />
                    <span className="tracking-wide font-black">{currentLang.toUpperCase()}</span>
                    <div className="w-4 h-4 rounded-full bg-[#1E6FD9] text-white flex items-center justify-center text-[9px] shadow-2xs">
                      <Globe className="w-2.5 h-2.5" />
                    </div>
                  </button>

                  {isLangMenuOpen && (
                    <div className={`absolute ${isRTL ? 'left-0' : 'right-0'} mt-1.5 w-32 bg-white border border-[#e7dfd5] rounded-2xl shadow-2xl p-1.5 z-50 animate-fadeIn space-y-1 text-[#1c1917]`}>
                      <button
                        type="button"
                        onClick={() => { handleSelectLanguage('ar'); setIsLangMenuOpen(false); }}
                        className={`w-full px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-between cursor-pointer ${currentLang === 'ar' ? 'bg-[#782f16] text-white font-black' : 'text-[#1c1917] hover:bg-[#f2ece2]'}`}
                      >
                        <span>العربية</span>
                        <span>🇸🇦</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { handleSelectLanguage('tr'); setIsLangMenuOpen(false); }}
                        className={`w-full px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-between cursor-pointer ${currentLang === 'tr' ? 'bg-[#782f16] text-white font-black' : 'text-[#1c1917] hover:bg-[#f2ece2]'}`}
                      >
                        <span>Türkçe</span>
                        <span>🇹🇷</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { handleSelectLanguage('en'); setIsLangMenuOpen(false); }}
                        className={`w-full px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-between cursor-pointer ${currentLang === 'en' ? 'bg-[#782f16] text-white font-black' : 'text-[#1c1917] hover:bg-[#f2ece2]'}`}
                      >
                        <span>English</span>
                        <span>🇬🇧</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Restaurant Identity in RTL: Name + Subtitle + Logo */}
              <div className={`flex items-center gap-2 min-w-0 ${isRTL ? 'text-right' : 'text-left flex-row-reverse'}`}>
                <div className="min-w-0 flex flex-col justify-center">
                  <h1 className="font-black text-xs sm:text-sm text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] leading-tight truncate max-w-[130px] sm:max-w-[190px]">
                    {getLocalizedRestaurantName(siteSettings, currentLang)}
                  </h1>
                  <p className="text-[8.5px] sm:text-[9.5px] text-amber-200/95 font-bold leading-tight mt-0.5 truncate max-w-[120px] sm:max-w-[180px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {getLocalizedRestaurantSubtitle(siteSettings, currentLang)}
                  </p>
                </div>

                {/* Decorated Circular Gold-Banded Logo */}
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1F1916] border-2 border-amber-400/90 flex items-center justify-center text-amber-300 shadow-md text-xs shrink-0 ring-1 ring-amber-300/30 overflow-hidden">
                  {siteSettings.logoUrl ? (
                    <SafeImage
                      src={siteSettings.logoUrl}
                      loading="eager"
                      fetchPriority="high"
                      width={80}
                      height={80}
                      alt={getLocalizedRestaurantName(siteSettings, currentLang)}
                      className="w-full h-full object-cover rounded-full"
                      fallbackNode={<span className="text-base sm:text-lg">{siteSettings.logoEmoji || '🍽️'}</span>}
                    />
                  ) : (
                    <span className="text-base sm:text-lg">{siteSettings.logoEmoji || '🍽️'}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: MENU VIEW (المنيو الرقمي) */}
      {/* ========================================================================= */}
      {activeTab === 'menu' && (
        <div className="space-y-3.5 font-cairo pt-2">
          {/* 3. CATEGORY ICON CIRCLES BAR (ONLY IN MENU TAB) */}
          <div className="space-y-1.5">
            <HorizontalScrollContainer arrowTheme={isPageLight ? "slate" : "amber"} className="gap-3.5 sm:gap-4 pb-2 pt-1 px-1">
              {/* Special Offers Circle */}
              <button
                type="button"
                onClick={() => setActiveTab('offers')}
                className="flex flex-col items-center shrink-0 group cursor-pointer"
              >
                <div 
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-xl sm:text-2xl font-black transition-all active:scale-95 shadow-md border-2 relative bg-white text-[#782f16] border-[#782f16] hover:scale-105`}
                >
                  <span>🎁</span>
                </div>
                <span className="text-[10px] sm:text-xs font-black mt-1 text-center text-[#782f16] max-w-[75px] truncate">
                  {t('specialOffers', currentLang)}
                </span>
              </button>

              {/* "All" Category Option */}
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className="flex flex-col items-center shrink-0 group cursor-pointer"
              >
                <div 
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-xl sm:text-2xl font-black transition-all active:scale-95 shadow-md border-2 ${
                    activeCategory === 'all'
                      ? 'bg-[#782f16] text-[#fef3c7] border-[#782f16] ring-4 ring-[#782f16]/20 scale-105'
                      : 'bg-white text-[#1c1917] border-[#e7dfd5] hover:border-[#782f16] shadow-xs'
                  }`}
                >
                  🍽️
                </div>
                <span className={`text-[10px] sm:text-xs font-black mt-1 text-center transition ${
                  activeCategory === 'all' 
                    ? 'text-[#782f16] font-black'
                    : 'text-[#57534e]'
                }`}>
                  {t('all', currentLang)}
                </span>
              </button>

              {/* Visible Categories Circles */}
              {visibleCategories.map((cat) => {
                const isActive = activeCategory === cat.id;
                const localizedCatName = getLocalizedCategory(cat, currentLang);
                
                // Extract emoji from category name if any, otherwise fallback to standard category icon matching
                const { emoji: extractedEmoji, cleanText: cleanCatName } = extractEmojiAndCleanText(localizedCatName);
                const icon = extractedEmoji || getCategoryIcon(cleanCatName, cat.icon);

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className="flex flex-col items-center shrink-0 group cursor-pointer"
                  >
                    <div 
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-xl sm:text-2xl font-black transition-all active:scale-95 shadow-md border-2 ${
                        isActive
                          ? 'bg-[#782f16] text-[#fef3c7] border-[#782f16] ring-4 ring-[#782f16]/20 scale-105'
                          : 'bg-white text-[#1c1917] border-[#e7dfd5] hover:border-[#782f16] shadow-xs'
                      }`}
                    >
                      {icon}
                    </div>
                    <span 
                      className={`block text-[10px] sm:text-xs font-black mt-1 text-center w-[75px] max-w-[75px] truncate transition ${
                        isActive 
                          ? 'text-[#782f16] font-black'
                          : 'text-[#57534e]'
                      }`}
                      title={cleanCatName}
                    >
                      {cleanCatName}
                    </span>
                  </button>
                );
              })}
            </HorizontalScrollContainer>
          </div>

          {/* Quick Search Bar (Terracotta Capsule as in Image) */}
          <div className="relative my-2">
            <Search className={`w-4 h-4 absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 pointer-events-none text-[#fcdcd0]`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder', currentLang)}
              className={`w-full text-xs font-black ${isRTL ? 'pr-11 pl-9 text-right' : 'pl-11 pr-9 text-left'} py-2.5 rounded-full border border-[#632410] transition shadow-md bg-[#782f16] text-[#fef3c7] placeholder-[#fcdcd0]/80 focus:outline-none focus:ring-2 focus:ring-[#fcdcd0]/40`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-[#fcdcd0] hover:text-white text-xs font-black p-0.5 cursor-pointer`}
              >
                ✕
              </button>
            )}
          </div>

          {/* Quick Reorder Memory Bar (Claude-Mem Zero-Quota Customer Memory) */}
          {customerMemory && customerMemory.lastItems.length > 0 && !isMobileMockup && (() => {
            const matchedItems = customerMemory.lastItems
              .map((saved) => ({
                saved,
                liveItem: menuItems.find(
                  (m) =>
                    m.status !== 'out_of_stock' &&
                    ((saved.id && m.id === saved.id) || m.name.trim() === saved.name.trim())
                ),
              }))
              .filter((x): x is { saved: typeof customerMemory.lastItems[number]; liveItem: MenuItem } => Boolean(x.liveItem));

            if (matchedItems.length === 0) return null;

            const summaryText = matchedItems
              .slice(0, 3)
              .map((x) => `${getLocalizedField(x.liveItem, 'name', currentLang)} × ${x.saved.qty}`)
              .join(' · ');

            return (
              <div className="bg-white/95 border border-[#e7dfd5] rounded-2xl px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black text-[#782f16] flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {currentLang === 'tr' ? 'Son Siparişini Tekrarla' : currentLang === 'en' ? 'Reorder Your Last Meal' : 'اطلب طلبك السابق بضغطة زر'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#57534e] truncate mt-0.5">
                    {summaryText}
                    {customerMemory.lastNotes ? ` · ${customerMemory.lastNotes}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      matchedItems.forEach(({ saved, liveItem }) => {
                        for (let i = 0; i < Math.max(1, saved.qty); i++) {
                          onAddToCart(liveItem);
                        }
                      });
                      if (customerMemory.lastNotes && !orderNotes) {
                        setOrderNotes(customerMemory.lastNotes);
                      }
                      triggerHapticFeedback(30);
                      showToastNotification(
                        currentLang === 'tr'
                          ? 'Önceki siparişin sepete eklendi!'
                          : currentLang === 'en'
                          ? 'Previous order restored to your cart!'
                          : 'تمت استعادة طلبك السابق إلى السلة!'
                      );
                      setActiveTab('cart');
                    }}
                    className="px-3 py-1.5 bg-[#782f16] hover:bg-[#632410] text-white text-[11px] font-black rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    {currentLang === 'tr' ? 'Tekrarla' : currentLang === 'en' ? 'Reorder' : 'اطلب مجدداً'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearCustomerMemory(siteSettings?.slug);
                      setCustomerMemory(null);
                    }}
                    aria-label="Clear saved order"
                    className="p-1.5 text-[#57534e] hover:text-[#1c1917] rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* ========================================================================= */}
          {/* MENU ITEMS RENDERING (RESPECTING THE SELECTED LAYOUT STYLE) */}
          {/* ========================================================================= */}
          {filteredItems.length === 0 ? (
            <div 
              className="p-8 rounded-3xl border border-dashed text-center space-y-3"
              style={{
                backgroundColor: aiTheme?.cardBgColor || '#1a1815',
                borderColor: (aiTheme?.primaryColor || '#d4af37') + '30',
                borderRadius: currentBorderRadius,
              }}
            >
              <div className="w-12 h-12 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full flex items-center justify-center mx-auto text-xl font-black">
                🔍
              </div>
              <h3 className="font-extrabold text-slate-800 text-sm">
                {currentLang === 'tr' ? `"${searchQuery}" ile eşleşen ürün bulunamadı` : currentLang === 'en' ? `No items matched "${searchQuery}"` : `لم نجد أصناف تطابق كلمة "${searchQuery}"`}
              </h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                {currentLang === 'tr' ? 'Lütfen farklı bir arama yapın veya yukarıdaki kategorilerden birini seçin.' : currentLang === 'en' ? 'Try searching for general terms or choose a category from above.' : 'جرّب البحث بكلمات عامة أو اختر قسماً من الأقسام أعلاه.'}
              </p>
              <button
                onClick={() => { setSearchQuery(''); setActiveCategory('all'); }}
                className="font-black text-xs px-4 py-2 rounded-xl transition shadow-xs text-slate-950 cursor-pointer"
                style={{ backgroundColor: aiTheme?.primaryColor || '#fbbf24' }}
              >
                {t('allCategories', currentLang)} 📜
              </button>
            </div>
          ) : (
            <>
              {/* LAYOUT 1: GRID BENTO */}
              {activeEffectiveLayout === 'grid' && (
                <div className={`grid gap-2.5 sm:gap-4 md:gap-5 ${
                  isMobileMockup 
                    ? 'grid-cols-2' 
                    : 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                }`}>
                  {filteredItems.map((item) => {
                    const inCart = cart.find(c => c.item.id === item.id);
                    const itemName = getLocalizedField(item, 'name', currentLang);
                    const itemDesc = getLocalizedField(item, 'desc', currentLang);
                    return (
                      <div 
                        key={item.id} 
                        className={`p-3 sm:p-3.5 shadow-md hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 animate-fadeIn border flex flex-col justify-between h-full group ${getCardStyleClasses(currentCardStyle)}`}
                        style={{
                          backgroundColor: cardBg,
                          borderColor: isCardLight ? '#e2e8f0' : ((aiTheme?.primaryColor || '#d4af37') + '25'),
                          borderRadius: currentBorderRadius,
                        }}
                      >
                        <div className="flex-1 flex flex-col">
                          <div 
                            className="w-full aspect-[4/3] bg-white overflow-hidden flex items-center justify-center text-2xl sm:text-3xl mb-2.5 group-hover:scale-[1.02] transition transform shadow-inner relative border border-slate-200 cursor-pointer shrink-0"
                            style={{ borderRadius: `calc(${currentBorderRadius} - 4px)` }}
                            onClick={() => handleAddToCartWithUpsell(item)}
                          >
                            {item.imgUrl ? (
                              <SafeImage
                                src={item.imgUrl}
                                alt={itemName}
                                className="w-full h-full object-cover"
                                fallbackNode={<span className="text-2xl sm:text-4xl">{item.icon || '🍽️'}</span>}
                              />
                            ) : (
                              <span className="text-2xl sm:text-4xl">{item.icon}</span>
                            )}
                          </div>
                          <h3 className={`font-black text-xs sm:text-sm mb-1 line-clamp-1 leading-snug transition ${
                            isCardLight ? 'text-slate-900 group-hover:text-amber-600' : 'text-slate-900 group-hover:text-amber-300'
                          }`} title={itemName}>{itemName}</h3>
                          <p className={`text-[10px] sm:text-xs line-clamp-2 mb-2 leading-relaxed min-h-[2.25rem] ${
                            isCardLight ? 'text-slate-600 font-medium' : 'text-slate-600'
                          }`}>{itemDesc}</p>
                        </div>

                        <div className="flex justify-between items-center pt-2 border-t border-[#f2ece2] gap-1.5 shrink-0 mt-auto">
                          <span className="font-black text-xs sm:text-sm text-[#782f16] shrink-0 truncate">
                            {formatItemPrice(item.price)}
                          </span>

                          {item.status === 'out_of_stock' ? (
                            <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded-lg bg-rose-500/20 text-rose-600 border border-rose-500/30 shrink-0">
                              {t('outOfStock', currentLang)}
                            </span>
                          ) : inCart ? (
                            <div className="flex items-center gap-1 bg-[#fcfaf6] p-0.5 rounded-xl border border-[#782f16]/40 shrink-0">
                              <button
                                onClick={(e) => { e.stopPropagation(); onChangeQty(item.id, -1); }}
                                className="w-6 h-6 rounded-lg bg-[#f2ece2] text-[#1c1917] hover:bg-rose-100 hover:text-rose-700 flex items-center justify-center text-xs font-black cursor-pointer active:scale-90"
                              >
                                -
                              </button>
                              <AnimatedCount value={inCart.qty} className="text-xs font-black px-1.5 text-[#782f16]" />
                              <button
                                onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                                className="w-6 h-6 rounded-lg bg-[#782f16] text-white flex items-center justify-center text-xs font-black cursor-pointer active:scale-90"
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <AddBurstButton
                              onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                              label={t('addToCart', currentLang)}
                              addedLabel={currentLang === 'tr' ? 'Eklendi' : currentLang === 'en' ? 'Added' : 'أُضيف'}
                              title={t('addToCart', currentLang)}
                              className="bg-[#782f16] hover:bg-[#632410] text-white px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-black transition shadow-xs shrink-0 cursor-pointer"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LAYOUT 2: LIST / BISTRO HORIZONTAL */}
              {activeEffectiveLayout === 'list' && (
                <div className={`grid gap-2.5 sm:gap-3.5 ${isMobileMockup ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
                  {filteredItems.map((item) => {
                    const itemName = getLocalizedField(item, 'name', currentLang);
                    const itemDesc = getLocalizedField(item, 'desc', currentLang);
                    return (
                      <div 
                        key={item.id} 
                        onClick={() => handleAddToCartWithUpsell(item)}
                        className={`p-2.5 sm:p-3.5 transition border flex items-center gap-2.5 sm:gap-3.5 group cursor-pointer active:scale-[0.99] ${getCardStyleClasses(currentCardStyle)}`}
                        style={{
                          backgroundColor: cardBg,
                          borderColor: isCardLight ? '#e2e8f0' : ((aiTheme?.primaryColor || '#d4af37') + '25'),
                          borderRadius: currentBorderRadius,
                        }}
                      >
                        <div 
                          className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 bg-white overflow-hidden flex items-center justify-center text-2xl shadow-inner border border-slate-200"
                          style={{ borderRadius: `calc(${currentBorderRadius} - 4px)` }}
                        >
                          {item.imgUrl ? (
                            <SafeImage
                              src={item.imgUrl}
                              alt={itemName}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                              fallbackNode={<span>{item.icon || '🍽️'}</span>}
                            />
                          ) : (
                            <span>{item.icon}</span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className={`font-extrabold text-xs sm:text-sm transition truncate ${
                              isCardLight ? 'text-slate-900 group-hover:text-amber-600' : 'text-slate-900 group-hover:text-amber-400'
                            }`}>{itemName}</h3>
                            <span className="font-black text-xs sm:text-sm shrink-0" style={{ color: isCardLight ? '#b45309' : (aiTheme?.primaryColor || '#fbbf24') }}>
                              {formatItemPrice(item.price)}
                            </span>
                          </div>
                          <p className={`text-[10px] sm:text-xs line-clamp-1 leading-relaxed ${
                            isCardLight ? 'text-slate-600 font-medium' : 'text-slate-600'
                          }`}>{itemDesc}</p>
                          
                          <div className="flex justify-end pt-0.5">
                            {item.status === 'out_of_stock' ? (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-600 border border-rose-500/30">
                                {t('outOfStock', currentLang)}
                              </span>
                            ) : (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                                className="text-slate-950 font-black text-[10px] sm:text-xs px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl shadow-md transition flex items-center gap-1 active:scale-95 cursor-pointer"
                                style={{ backgroundColor: aiTheme?.primaryColor || '#fbbf24' }}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{t('addToCart', currentLang)}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LAYOUT 3: LUXURY MAGAZINE */}
              {activeEffectiveLayout === 'luxury' && (
                <div className={`grid gap-2.5 sm:gap-4 md:gap-5 ${
                  isMobileMockup 
                    ? 'grid-cols-2' 
                    : 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                }`}>
                  {filteredItems.map((item) => {
                    const itemName = getLocalizedField(item, 'name', currentLang);
                    const itemDesc = getLocalizedField(item, 'desc', currentLang);
                    return (
                      <div 
                        key={item.id} 
                        onClick={() => handleAddToCartWithUpsell(item)}
                        className={`p-2.5 sm:p-4 transition border relative overflow-hidden group cursor-pointer flex flex-col justify-between ${getCardStyleClasses(currentCardStyle)}`}
                        style={{
                          backgroundColor: cardBg,
                          borderColor: isCardLight ? '#e2e8f0' : ((aiTheme?.primaryColor || '#d4af37') + '35'),
                          borderRadius: currentBorderRadius,
                        }}
                      >
                        <div 
                          className="w-full h-24 sm:h-44 bg-white overflow-hidden relative mb-2 shadow-sm border border-slate-200 shrink-0"
                          style={{ borderRadius: `calc(${currentBorderRadius} - 4px)` }}
                        >
                          {item.imgUrl ? (
                            <SafeImage
                              src={item.imgUrl}
                              alt={itemName}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
                              fallbackNode={<span className="w-full h-full flex items-center justify-center text-3xl">{item.icon || '🍽️'}</span>}
                            />
                          ) : (
                            <span className="w-full h-full flex items-center justify-center text-3xl">{item.icon}</span>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                          <div 
                            className="absolute top-1.5 right-1.5 text-[8px] sm:text-[10px] font-black px-1.5 sm:px-2.5 py-0.5 rounded-full text-slate-950 shadow-md"
                            style={{ backgroundColor: aiTheme?.primaryColor || '#fbbf24' }}
                          >
                            VIP 👑
                          </div>
                        </div>

                        <div className="flex-1 flex flex-col justify-between">
                          <div className="min-w-0">
                            <h3 className={`font-black text-xs sm:text-base truncate ${
                              isCardLight ? 'text-slate-900' : 'text-amber-200'
                            }`}>{itemName}</h3>
                            <p className={`text-[9px] sm:text-xs mt-0.5 leading-tight line-clamp-2 min-h-[2rem] ${
                              isCardLight ? 'text-slate-600 font-medium' : 'text-slate-800'
                            }`}>{itemDesc}</p>
                          </div>
                          <div className={`flex justify-between items-center pt-2 border-t mt-2 shrink-0 ${
                            isCardLight ? 'border-slate-100' : 'border-white/10'
                          }`}>
                            <span className="font-black text-xs sm:text-sm block" style={{ color: isCardLight ? '#b45309' : (aiTheme?.primaryColor || '#fbbf24') }}>
                              {formatItemPrice(item.price)}
                            </span>
                            {item.status === 'out_of_stock' ? (
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-lg bg-rose-500/20 text-rose-600 border border-rose-500/30">
                                {t('outOfStock', currentLang)}
                              </span>
                            ) : (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                                className="px-2 py-1 text-[10px] sm:text-xs font-black text-slate-950 rounded-lg sm:rounded-xl shadow-md transition active:scale-95 flex items-center gap-1 cursor-pointer"
                                style={{ backgroundColor: aiTheme?.primaryColor || '#fbbf24' }}
                              >
                                <Plus className="w-3 h-3" /> {t('addToCart', currentLang)}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LAYOUT 4: VISUAL FAST FOOD */}
              {activeEffectiveLayout === 'visual' && (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {filteredItems.map((item) => {
                    const itemName = getLocalizedField(item, 'name', currentLang);
                    const itemDesc = getLocalizedField(item, 'desc', currentLang);
                    return (
                      <div 
                        key={item.id} 
                        onClick={() => handleAddToCartWithUpsell(item)}
                        className={`p-2.5 sm:p-3.5 transition border flex flex-col justify-between group cursor-pointer active:scale-[0.98] ${getCardStyleClasses(currentCardStyle)}`}
                        style={{
                          backgroundColor: cardBg,
                          borderColor: isCardLight ? '#e2e8f0' : ((aiTheme?.primaryColor || '#d4af37') + '40'),
                          borderRadius: currentBorderRadius,
                        }}
                      >
                        <div 
                          className="w-full aspect-[4/3] rounded-xl overflow-hidden shadow-xl border-2 shrink-0 group-hover:rotate-1 transition duration-300 relative mb-1.5"
                          style={{ borderColor: aiTheme?.primaryColor || '#fbbf24' }}
                        >
                          {item.imgUrl ? (
                            <SafeImage
                              src={item.imgUrl}
                              alt={itemName}
                              className="w-full h-full object-cover"
                              fallbackNode={<span className="text-3xl flex items-center justify-center h-full">{item.icon || '🍽️'}</span>}
                            />
                          ) : (
                            <span className="text-3xl flex items-center justify-center h-full">{item.icon}</span>
                          )}
                          <span 
                            className="absolute top-1 right-1 text-[8px] font-black px-1.5 py-0.5 rounded text-white shadow-xs"
                            style={{ backgroundColor: aiTheme?.secondaryColor || '#f59e0b' }}
                          >
                            🔥
                          </span>
                        </div>

                        <div className="flex-1 min-w-0 space-y-1 flex flex-col justify-between">
                          <div>
                            <h3 className={`text-xs sm:text-sm font-black truncate ${
                              isCardLight ? 'text-slate-900' : 'text-slate-900'
                            }`}>{itemName}</h3>
                            <p className={`text-[9px] sm:text-xs line-clamp-2 leading-tight min-h-[1.75rem] ${
                              isCardLight ? 'text-slate-600 font-medium' : 'text-slate-600'
                            }`}>{itemDesc}</p>
                          </div>
                          
                          <div className={`flex items-center justify-between pt-1.5 border-t mt-1 ${
                            isCardLight ? 'border-slate-100' : 'border-white/10'
                          }`}>
                            <span className="font-black text-xs sm:text-sm" style={{ color: isCardLight ? '#b45309' : (aiTheme?.primaryColor || '#fbbf24') }}>
                              {formatItemPrice(item.price)}
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                              className="px-2 py-1 text-[10px] sm:text-xs font-black text-slate-950 rounded-lg sm:rounded-xl shadow-md flex items-center gap-1 active:scale-90 cursor-pointer"
                              style={{ backgroundColor: aiTheme?.primaryColor || '#fbbf24' }}
                            >
                              <Plus className="w-3 h-3" /> {t('addToCart', currentLang)}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LAYOUT 5: COMPACT QUICK ORDER */}
              {activeEffectiveLayout === 'compact' && (
                <div className="space-y-2">
                  {filteredItems.map((item) => {
                    const inCart = cart.find(c => c.item.id === item.id);
                    const itemName = getLocalizedField(item, 'name', currentLang);
                    return (
                      <div 
                        key={item.id} 
                        className={`p-3 transition border flex items-center justify-between gap-3 ${getCardStyleClasses(currentCardStyle)}`}
                        style={{
                          backgroundColor: cardBg,
                          borderColor: isCardLight ? '#e2e8f0' : ((aiTheme?.primaryColor || '#d4af37') + '20'),
                          borderRadius: currentBorderRadius,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-slate-200 bg-white flex items-center justify-center">
                            {item.imgUrl ? (
                              <SafeImage
                                src={item.imgUrl}
                                alt={itemName}
                                className="w-full h-full object-cover"
                                fallbackNode={<span className="text-lg">{item.icon || '🍽️'}</span>}
                              />
                            ) : (
                              <span className="text-lg">{item.icon}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className={`text-xs sm:text-sm font-bold line-clamp-1 ${
                              isCardLight ? 'text-slate-900' : 'text-slate-900'
                            }`}>{itemName}</h3>
                            <span className="text-xs font-black" style={{ color: isCardLight ? '#b45309' : (aiTheme?.primaryColor || '#fbbf24') }}>
                              {formatItemPrice(item.price)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {inCart ? (
                            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-700">
                              <button
                                onClick={() => onChangeQty(item.id, -1)}
                                className="w-6 h-6 rounded-lg bg-white text-slate-900 border border-slate-200 flex items-center justify-center text-xs font-black cursor-pointer"
                              >
                                -
                              </button>
                              <span className="text-xs font-black px-2 text-white">{inCart.qty}</span>
                              <button
                                onClick={() => handleAddToCartWithUpsell(item)}
                                className="w-6 h-6 rounded-lg text-slate-950 flex items-center justify-center text-xs font-black cursor-pointer"
                                style={{ backgroundColor: aiTheme?.primaryColor || '#fbbf24' }}
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleAddToCartWithUpsell(item)}
                              className="px-3 py-1.5 text-xs font-black text-slate-950 rounded-xl shadow-xs cursor-pointer"
                              style={{ backgroundColor: aiTheme?.primaryColor || '#fbbf24' }}
                            >
                              + {t('addToCart', currentLang)}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LAYOUT 6: BISTRO DARK LIST (صورة 1 📸) */}
              {activeEffectiveLayout === 'bistro_dark_list' && (
                <div className="space-y-3">
                  {filteredItems.map((item) => {
                    const itemName = getLocalizedField(item, 'name', currentLang);
                    const itemDesc = getLocalizedField(item, 'desc', currentLang);
                    return (
                      <div
                        key={item.id}
                        onClick={() => handleAddToCartWithUpsell(item)}
                        className="p-3.5 bg-white text-zinc-900 rounded-2xl border border-zinc-200 shadow-md hover:shadow-xl transition-all duration-300 flex items-center justify-between gap-3 group cursor-pointer"
                      >
                        <div className="flex-1 min-w-0 space-y-1">
                          <h3 className="font-extrabold text-sm text-zinc-900 group-hover:text-orange-600 transition truncate">{itemName}</h3>
                          <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">{itemDesc}</p>
                          <div className="flex items-center gap-2 pt-1.5 flex-wrap">
                            <span className="bg-black text-white px-3 py-1 rounded-full text-xs font-black shadow-xs">
                              {formatItemPrice(item.price)}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-zinc-600 border border-zinc-200">
                              {t('beforeDiscount', currentLang)}
                            </span>
                          </div>
                        </div>
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-white shrink-0 border border-zinc-200 shadow-inner">
                          {item.imgUrl ? (
                            <SafeImage
                              src={item.imgUrl}
                              alt={itemName}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                              fallbackNode={<span className="text-3xl flex items-center justify-center h-full">{item.icon || '🍽️'}</span>}
                            />
                          ) : (
                            <span className="text-3xl flex items-center justify-center h-full">{item.icon}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LAYOUT 7: COZY CAFE FLOATING OVERLAY (صورة 2 📸) */}
              {activeEffectiveLayout === 'cozy_cafe_floating' && (
                <div className="space-y-3">
                  <div className="bg-white text-stone-900 p-4 rounded-3xl shadow-xl border border-stone-200/80 space-y-3 text-center relative overflow-hidden">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">☕ 28 نوفمبر</span>
                      <div className="flex items-center gap-2 text-stone-600 text-xs font-bold">
                        <span>تواصل معنا 📲</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button className="py-2 bg-white hover:bg-stone-200 text-stone-800 text-xs font-bold rounded-xl border border-stone-200 transition cursor-pointer">
                        📅 حجوزات الطاولات
                      </button>
                      <button className="py-2 bg-white hover:bg-stone-200 text-stone-800 text-xs font-bold rounded-xl border border-stone-200 transition cursor-pointer">
                        📋 قائمة الانتظار
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {filteredItems.map((item) => {
                      const itemName = getLocalizedField(item, 'name', currentLang);
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleAddToCartWithUpsell(item)}
                          className="p-3 bg-white text-stone-900 rounded-2xl border border-stone-200 shadow-sm hover:shadow-md transition flex items-center justify-between gap-3 cursor-pointer group"
                        >
                          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-white shrink-0 border border-stone-200">
                            {item.imgUrl ? (
                              <SafeImage
                                src={item.imgUrl}
                                alt={itemName}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                                fallbackNode={<span className="text-2xl flex items-center justify-center h-full">{item.icon || '🍽️'}</span>}
                              />
                            ) : (
                              <span className="text-2xl flex items-center justify-center h-full">{item.icon}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-extrabold text-xs sm:text-sm text-stone-900 truncate">{itemName}</h3>
                            <div className="text-xs font-black text-amber-800 mt-1">
                              {formatItemPrice(item.price)}
                            </div>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                            className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center font-black text-base shadow hover:bg-amber-600 transition shrink-0 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LAYOUT 8: VIBRANT FAST FOOD DELIVERY (صورة 3 📸) */}
              {activeEffectiveLayout === 'vibrant_delivery_blue' && (
                <div className="space-y-3">
                  <div className="bg-blue-600 text-white p-3.5 rounded-2xl shadow-lg border border-blue-400 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-lg">
                        🛵
                      </div>
                      <div>
                        <div className="text-xs font-black">عنوان التوصيل وميعاد الاستلام</div>
                        <div className="text-[10px] text-blue-100">وسوف يصلك الطلب في أسرع وقت</div>
                      </div>
                    </div>
                    <button className="px-3 py-1.5 bg-amber-400 text-slate-950 text-xs font-black rounded-xl shadow-sm hover:bg-amber-300 transition cursor-pointer">
                      اطلب أونلاين 🛒
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {filteredItems.map((item) => {
                      const itemName = getLocalizedField(item, 'name', currentLang);
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleAddToCartWithUpsell(item)}
                          className="p-3 bg-white text-blue-950 rounded-2xl border-2 border-amber-200 shadow-md hover:shadow-xl transition flex flex-col justify-between cursor-pointer group"
                        >
                          <div className="w-full aspect-square rounded-xl overflow-hidden bg-amber-50 mb-2 border border-amber-100 flex items-center justify-center">
                            {item.imgUrl ? (
                              <SafeImage
                                src={item.imgUrl}
                                alt={itemName}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                                fallbackNode={<span className="text-3xl">{item.icon || '🍽️'}</span>}
                              />
                            ) : (
                              <span className="text-3xl">{item.icon}</span>
                            )}
                          </div>
                          <h3 className="font-black text-xs text-slate-900 truncate">{itemName}</h3>
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-1">
                            <span className="font-black text-xs text-blue-700">{item.price.toFixed(2)} {siteSettings.currency}</span>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                              className="px-2.5 py-1 bg-blue-600 text-white text-[10px] font-black rounded-lg shadow-sm hover:bg-blue-700 transition cursor-pointer"
                            >
                              + إضافه
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LAYOUT 9: SHAHEEN EMERALD OVAL (صورة 2 📸 - شاهين البيضاوي الفاخر) */}
              {activeEffectiveLayout === 'shaheen_emerald_oval' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {filteredItems.map((item) => {
                      const inCart = cart.find(c => c.item.id === item.id);
                      const itemName = getLocalizedField(item, 'name', currentLang);
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleAddToCartWithUpsell(item)}
                          className="p-3 bg-white text-[#083e2f] rounded-[32px] sm:rounded-[38px] border-2 border-[#094232] shadow-xl hover:shadow-2xl transition-all duration-300 flex flex-col items-center text-center cursor-pointer group relative justify-between h-full"
                        >
                          <div className="w-full flex flex-col items-center">
                            {/* Arched Oval Frame for Image */}
                            <div className="w-28 h-36 sm:w-32 sm:h-40 rounded-[38px] overflow-hidden border-2 border-[#083e2f] shadow-md bg-[#05281e] mb-2 relative group-hover:scale-105 transition duration-500 flex items-center justify-center shrink-0">
                              {item.imgUrl ? (
                                <SafeImage
                                  src={item.imgUrl}
                                  alt={itemName}
                                  className="w-full h-full object-cover"
                                  fallbackNode={<span className="text-3xl">{item.icon || '🍽️'}</span>}
                                />
                              ) : (
                                <span className="text-3xl">{item.icon}</span>
                              )}
                            </div>

                            {/* Title */}
                            <h3 className="font-black text-xs sm:text-sm text-[#083e2f] line-clamp-1 w-full text-center mt-1">
                              {itemName}
                            </h3>

                            {/* Price Badge */}
                            <div className="mt-1 px-3 py-0.5 rounded-full bg-emerald-50 text-[#083e2f] font-black text-xs border border-emerald-200/80 shadow-2xs">
                              {item.price.toFixed(2)} {siteSettings.currency || 'ريال'}
                            </div>
                          </div>

                          {/* Clear, High-Contrast Add Button */}
                          <div className="w-full mt-2.5">
                            {item.status === 'out_of_stock' ? (
                              <span className="block text-center text-[10px] font-black px-2 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                                {t('outOfStock', currentLang)}
                              </span>
                            ) : inCart ? (
                              <div className="flex items-center justify-between bg-emerald-50 p-1 rounded-full border border-emerald-300 shadow-xs">
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onChangeQty(item.id, -1); }}
                                  className="w-6 h-6 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 font-black text-xs flex items-center justify-center cursor-pointer active:scale-90"
                                >
                                  -
                                </button>
                                <span className="text-xs font-black text-[#083e2f]">{inCart.qty}</span>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                                  className="w-6 h-6 rounded-full bg-[#083e2f] hover:bg-[#05281e] text-white font-black text-xs flex items-center justify-center cursor-pointer active:scale-90"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                                className="w-full bg-[#083e2f] hover:bg-[#05281e] text-white font-black text-xs py-2 px-3 rounded-full flex items-center justify-center gap-1.5 shadow-md border border-emerald-400/80 active:scale-95 transition cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                                <span>{t('addShort', currentLang)}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LAYOUT 10: CLASSIC GRID CATEGORIES (صورة 5 📸) */}
              {activeEffectiveLayout === 'classic_grid_red' && (
                <div className="space-y-3">
                  <div className="bg-rose-700 text-white p-3 rounded-2xl shadow-lg border border-rose-500 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">🍕</span>
                      <span className="text-xs font-black">{t('vatIncluded', currentLang)}</span>
                    </div>
                    <span className="bg-rose-950 text-rose-200 text-[10px] font-black px-2 py-0.5 rounded-full">
                      {t('allCategories', currentLang)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {filteredItems.map((item) => {
                      const itemName = getLocalizedField(item, 'name', currentLang);
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleAddToCartWithUpsell(item)}
                          className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition overflow-hidden cursor-pointer group flex flex-col justify-between"
                        >
                          <div className="w-full h-28 sm:h-36 overflow-hidden bg-white relative flex items-center justify-center">
                            {item.imgUrl ? (
                              <SafeImage
                                src={item.imgUrl}
                                alt={itemName}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                                fallbackNode={<span className="text-3xl">{item.icon || '🍽️'}</span>}
                              />
                            ) : (
                              <span className="text-3xl">{item.icon}</span>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                            <span className="absolute bottom-1.5 right-2 text-xs font-black text-white drop-shadow">
                              {itemName}
                            </span>
                          </div>
                          <div className="p-2.5 flex items-center justify-between border-t border-slate-100">
                            <span className="font-black text-xs text-rose-700">{item.price.toFixed(2)} {siteSettings.currency}</span>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleAddToCartWithUpsell(item); }}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black rounded-lg shadow-xs transition cursor-pointer"
                            >
                              إضافة +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* End of Menu List */}
            </>
          )}

          {/* Persistent Floating Cart Bar inside Menu View */}
          {cartItemCount > 0 && activeTab === 'menu' && (
            <div className="sticky bottom-[76px] z-30 px-2.5 sm:px-4 py-1.5 animate-slideUp">
              <div 
                style={{ backgroundColor: '#7E341B' }}
                className="w-full text-white rounded-2xl p-2.5 sm:p-3 shadow-xl border border-amber-300/40 flex items-center justify-between gap-2 backdrop-blur-md"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 font-black flex items-center justify-center shrink-0 shadow-md">
                    <ShoppingBasket className="w-4.5 h-4.5" />
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-extrabold text-xs text-white flex items-center gap-1">
                        <AnimatedCount value={cartItemCount} />
                        <span>{currentLang === 'tr' ? 'ürün sepette' : currentLang === 'en' ? 'items' : 'وجبات محددة'}</span>
                      </span>
                      <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-200 shadow-2xs">
                        {cartSubtotal.toFixed(2)} {siteSettings.currency}
                      </span>
                    </div>
                    <p className="text-[9px] text-[#fcdcd0] font-bold mt-0.5">المبلغ الحالي لطلبك متاح للمعاينة الفورية ⚡</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('cart');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3 py-1.5 rounded-xl transition shadow-md flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer"
                >
                  <span>عرض السلة</span>
                  <ChevronLeft className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB: SPECIAL OFFERS VIEW (قسم العروض والخصومات) */}
      {/* ========================================================================= */}
      {activeTab === 'offers' && (
        <div className="space-y-4 font-cairo">
          <div 
            style={{ backgroundColor: '#7E341B' }}
            className="text-white py-3.5 text-center font-black text-sm sm:text-base rounded-b-[24px] shadow-sm"
          >
            عروض حصرية وخصومات
          </div>

          {offers.filter(o => o.active !== false).length === 0 ? (
            <div className="bg-white p-8 rounded-3xl border border-dashed border-[#e7dfd5] text-center space-y-3 shadow-sm">
              <div className="w-12 h-12 bg-[#fdf2ee] text-[#a84223] border border-[#f5c7b9] rounded-full flex items-center justify-center mx-auto text-xl font-black">
                🎁
              </div>
              <h3 className="font-extrabold text-[#1c1917] text-sm">لا توجد عروض حالياً</h3>
              <p className="text-xs text-[#78716c]">تابعنا دائماً للحصول على أحدث التخفيضات والوجبات العائلية.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {offers.filter(o => o.active !== false).map((offer) => (
                <div key={offer.id} className="bg-white rounded-3xl border border-[#e7dfd5] overflow-hidden shadow-sm hover:border-[#a84223] transition flex flex-col justify-between group">
                  <div>
                    <div className="w-full h-44 sm:h-48 relative overflow-hidden bg-[#fcfaf6]">
                      <SafeImage
                        src={offer.imageUrl || FALLBACK_DISH_IMAGE}
                        fallbackSrc={FALLBACK_DISH_IMAGE}
                        alt={offer.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                      {offer.badge && (
                        <span className="absolute top-3 right-3 bg-[#a84223] text-white font-black text-xs px-3 py-1 rounded-full shadow-md flex items-center gap-1 border border-white/30">
                          🔥 {offer.badge}
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-1.5">
                      <h3 className="font-black text-[#1c1917] text-base">{offer.title}</h3>
                      <p className="text-xs text-[#57534e] leading-relaxed font-medium">{offer.description}</p>
                    </div>
                  </div>

                  <div className="p-4 pt-2 border-t border-[#f2ece2] flex items-center justify-between gap-2 mt-2">
                    <div>
                      {offer.originalPrice && (
                        <span className="text-[#a8a29e] text-xs line-through block font-bold">
                          {offer.originalPrice.toFixed(2)} {siteSettings.currency || 'TL'}
                        </span>
                      )}
                      <span className="text-[#a84223] font-black text-lg">
                        {offer.offerPrice.toFixed(2)} <span className="text-xs font-black text-[#57534e]">{siteSettings.currency || 'TL'}</span>
                      </span>
                    </div>

                    <button
                      onClick={() => onAddToCart({
                        id: Number(offer.id.replace(/\D/g, '')) || Date.now(),
                        name: offer.title,
                        category: 'burgers',
                        price: offer.offerPrice,
                        desc: offer.description,
                        icon: '🎁',
                        imgUrl: offer.imageUrl,
                        status: 'available'
                      })}
                      className="bg-[#a84223] hover:bg-[#94381b] active:scale-95 text-white font-black text-xs px-4 py-2.5 rounded-2xl shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>أضف للطلب ➕</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CART & CHECKOUT VIEW (قائمة طلباتي وإكمال الطلب) */}
      {/* ========================================================================= */}
      {activeTab === 'cart' && (
        <div className="space-y-4">
          {/* 🚀 LIVE ORDER TRACKER IN CART (شريط متابعة تقدم الطلب المباشر داخل سلة الطلبات) */}
          {tableOrders.length > 0 && (
            <div className="bg-gradient-to-r from-[#1a1815] via-[#221e19] to-[#1a1815] p-4 rounded-3xl border-2 border-amber-500/50 shadow-xl space-y-2.5 animate-fadeIn">
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                  <h4 className="font-black text-slate-900 text-xs sm:text-sm">
                    متابعة طلبك المباشر في المطبخ 🍳
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-[10px] bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-black px-2.5 py-1 rounded-xl transition border border-amber-500/30 cursor-pointer"
                >
                  عرض الفاتورة والطلب 🧾
                </button>
              </div>
              {renderLiveOrderProgressBar(tableOrders[tableOrders.length - 1])}
            </div>
          )}

          <div className="bg-white p-5 rounded-3xl border border-[#e7dfd5] shadow-md space-y-6 text-[#1c1917] font-cairo">
            <div className="flex justify-between items-center border-b border-[#f2ece2] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#fdf2ee] text-[#a84223] flex items-center justify-center font-bold">
                  <ShoppingBasket className="w-4 h-4" />
                </div>
                <h2 className="font-black text-[#1c1917] text-base">سلة طلباتي 🛒</h2>
              </div>
              <span className="text-xs bg-[#fdf2ee] text-[#a84223] font-black px-3 py-1 rounded-full border border-[#f5c7b9]">
                {cartItemCount} أصناف محددة
              </span>
            </div>

          {cart.length === 0 ? (
            <div className="text-center py-10 space-y-4 bg-white p-6 rounded-3xl border border-[#e7dfd5] shadow-xs">
              <div className="w-full max-w-[200px] aspect-[4/3] mx-auto rounded-2xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center">
                {siteSettings.cartEmptyImg ? (
                  <SafeImage
                    src={siteSettings.cartEmptyImg}
                    alt="سلة التسوق فارغة"
                    className="w-full h-full object-cover"
                    fallbackNode={<div className="text-4xl">🛒</div>}
                  />
                ) : (
                  <div className="text-4xl">🛒</div>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-xs font-black text-[#1c1917]">سلة طلباتك فارغة حالياً 🛍️</p>
                <p className="text-[10px] text-[#78716c] font-bold max-w-xs mx-auto leading-relaxed">لم تقم بإضافة أي وجبات أو مشروبات إلى قائمة طلباتك بعد. تصفح المنيو الآن واختر ما تشتهيه!</p>
              </div>
              <button 
                onClick={() => setActiveTab('menu')}
                className="bg-[#a84223] text-white text-xs font-black px-6 py-3 rounded-xl shadow-md hover:bg-[#94381b] transition cursor-pointer active:scale-95"
                style={{ backgroundColor: siteSettings.aiThemeConfig?.primaryColor || '#a84223' }}
              >
                تصفح المنيو وإضافة أطباق 🍕
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Order Items List */}
              <div className="space-y-2.5">
                {cart.map(({ item, qty, notes }) => (
                  <div key={item.id} className="p-3 bg-[#fcfaf6] rounded-2xl border border-[#e7dfd5] shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white border border-[#e7dfd5] flex items-center justify-center text-xl shrink-0 overflow-hidden">
                          {item.imgUrl ? (
                            <SafeImage
                              src={item.imgUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                              fallbackNode={<span>{item.icon || '🍽️'}</span>}
                            />
                          ) : (
                            <span>{item.icon || '🍽️'}</span>
                          )}
                        </div>
                        <div>
                          <h4 className="font-black text-xs text-[#1c1917]">{item.name}</h4>
                          <span className="text-[#a84223] font-black text-xs">
                            {(item.price * qty).toFixed(2)} {siteSettings.currency || 'TL'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-xl border border-[#e7dfd5] text-xs shadow-xs">
                        <button onClick={() => onChangeQty(item.id, -1)} className="w-6 h-6 rounded-lg bg-[#f2ece2] text-[#1c1917] font-black flex items-center justify-center hover:bg-rose-100 hover:text-rose-700 cursor-pointer active:scale-90 transition">-</button>
                        <AnimatedCount value={qty} className="font-black text-[#1c1917] px-1 text-xs" />
                        <button onClick={() => onChangeQty(item.id, 1)} className="w-6 h-6 rounded-lg bg-[#a84223] text-white font-black flex items-center justify-center hover:bg-[#94381b] cursor-pointer active:scale-90 transition">+</button>
                      </div>
                    </div>
                    {/* Notes per plate input */}
                    <div className="pt-1.5 border-t border-dashed border-[#e7dfd5]">
                      <input
                        type="text"
                        placeholder="📝 ملاحظات وتخصيص الطبق (مثل: بدون بصل، ثوم زيادة)..."
                        value={notes || ''}
                        onChange={(e) => onUpdateCartItemNotes && onUpdateCartItemNotes(item.id, e.target.value)}
                        className="w-full bg-white border border-[#e7dfd5] rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-[#1c1917] placeholder-[#a8a29e] outline-none focus:border-[#a84223] transition shadow-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* ⚡ SMART UPSELLING & CROSS-SELLING SECTION (البيع الإضافي الذكي في السلة) */}
              <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <h3 className="text-xs font-black text-amber-800">
                      {currentLang === 'tr' ? 'Özel Ekstra Öneriler (%15-%25 İndirim)' : currentLang === 'en' ? 'Smart Upsell Add-ons (15-25% Off)' : 'البيع الإضافي الذكي / يفضل زبائننا أيضاً إضافة:'}
                    </h3>
                  </div>
                  <span className="text-[10px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                    {currentLang === 'tr' ? 'Fırsat İndirimi ⚡' : currentLang === 'en' ? 'Special Bundle ⚡' : 'خصم خاص مع الوجبة ⚡'}
                  </span>
                </div>
                
                <p className="text-[11px] text-slate-600">
                  {currentLang === 'tr' ? 'Yemeğinizi çıtır patates, serinletici içecek veya özel soslarla zenginleştirin:' : currentLang === 'en' ? 'Complete your meal with crispy fries, cold beverage, or signature sauces:' : 'أكمل وجبتك ببطاطس مقرمشة، مشروب منعش أو صصوصات الشيف الخاصة بأسعار مخفضة:'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {smartAddons.map(addon => {
                    const alreadyInCart = (cart || []).some(c => c.item.id === addon.id);
                    return (
                      <div key={addon.id} className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200 hover:border-amber-400/40 shadow-xs transition">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{addon.icon}</span>
                          <div>
                            <h4 className="text-xs font-bold text-slate-800">{addon.name}</h4>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-amber-600 font-extrabold text-xs">
                                {addon.price.toFixed(2)} {siteSettings.currency}
                              </span>
                              <span className="text-[10px] text-slate-600 line-through">
                                {(addon.price * 1.25).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onAddToCart(addon)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center gap-1 ${
                            alreadyInCart
                              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                              : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs active:scale-95'
                          }`}
                        >
                          {alreadyInCart ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>+1 بالسلة</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" />
                              <span>{currentLang === 'tr' ? 'Ekle' : currentLang === 'en' ? 'Add' : 'إضافة'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Order Type Selection (صالة / توصيل / حجز) */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 shadow-xs">
                <label className="block text-xs font-extrabold text-slate-800">نوع الطلب والخدمة المطلوب:</label>
                
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setOrderType('صالة')}
                    className={`p-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                      orderType === 'صالة' 
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <Armchair className="w-4 h-4" />
                    <span>تناول في الصالة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrderType('توصيل')}
                    className={`p-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                      orderType === 'توصيل' 
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                    <span>توصيل للمنزل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrderType('حجز')}
                    className={`p-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                      orderType === 'حجز' 
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-sm' 
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <Calendar className="w-4 h-4" />
                    <span>حجز طاولة مسبق</span>
                  </button>
                </div>

                {/* Conditional Fields Based on Order Type */}
                {orderType === 'صالة' && (
                  <div className="pt-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">اختر رقم طاولتك:</label>
                    <select
                      value={selectedTable}
                      onChange={(e) => onTableChange(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs font-extrabold text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    >
                      {Array.from({ length: siteSettings.totalTables || 25 }, (_, i) => `طاولة ${i + 1}`).map(t => (
                        <option key={t} value={t} className="bg-white text-slate-800">{t}</option>
                      ))}
                    </select>
                  </div>
                )}

                {orderType === 'توصيل' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-0.5">الاسم الكامل:</label>
                      <input 
                        type="text" 
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="مثال: خالد إبراهيم"
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="block text-[11px] font-bold text-slate-800">رقم الهاتف التواصل:</label>
                        {isLoyalCustomer && (
                          <span className="text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                            🌟 زبون دائم مسجل
                          </span>
                        )}
                      </div>
                      <input 
                        type="tel" 
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+90 555..."
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-0.5">العنوان بالتفصيل:</label>
                      <input 
                        type="text" 
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="المنطقة، الشارع، البناء..."
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                  </div>
                )}

                {orderType === 'حجز' && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-0.5">الاسم:</label>
                      <input 
                        type="text" 
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="اسم الحجز"
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-0.5">رقم الهاتف:</label>
                      <input 
                        type="tel" 
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+90 5..."
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-0.5">تاريخ الحجز:</label>
                      <input 
                        type="date" 
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-0.5">الوقت:</label>
                      <input 
                        type="time" 
                        value={bookingTime}
                        onChange={(e) => setBookingTime(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 🌟 IN-CART UPSELLING & RECOMMENDATIONS (زيادة المبيعات واقتراحات الوجبة) */}
              {fallbackSuggestedSides.length > 0 && (
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-amber-700 font-extrabold text-xs">
                      <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                      <span>ما رأيك بتجربة بطاطا مقرمشة أو عصير منعش مع وجبتك؟</span>
                    </div>
                    <span className="text-[10px] bg-amber-500/15 text-amber-700 font-black px-2 py-0.5 rounded-full border border-amber-500/30">
                      إضافة سريعة ⚡
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    أضف هذه الأطباق والمشروبات بضغطة زر لإكمال تجربة طعام لذيذة ومميزة:
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {fallbackSuggestedSides.map((sItem) => (
                      <div key={sItem.id} className="bg-white p-2.5 rounded-xl border border-slate-200 flex flex-col justify-between hover:border-amber-400/40 shadow-xs transition">
                        <div className="space-y-1">
                          <div className="w-full h-16 rounded-lg bg-white overflow-hidden relative border border-slate-200">
                            {sItem.imgUrl ? (
                              <SafeImage
                                src={sItem.imgUrl}
                                alt={sItem.name}
                                className="w-full h-full object-cover"
                                fallbackNode={
                                  <div className="w-full h-full flex items-center justify-center text-2xl">
                                    {sItem.icon || '🍟'}
                                  </div>
                                }
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-2xl">
                                {sItem.icon || '🍟'}
                              </div>
                            )}
                          </div>
                          <h5 className="text-[11px] font-bold text-slate-800 truncate">{sItem.name}</h5>
                          <span className="text-[10px] font-black text-amber-600 block">{sItem.price.toFixed(2)} {siteSettings.currency}</span>
                        </div>

                        <AddBurstButton
                          onClick={() => onAddToCart(sItem)}
                          label="إضافة"
                          addedLabel="تمت الإضافة"
                          className="mt-2 w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] py-1.5 rounded-lg transition shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 📝 Additional Order Notes Input Field */}
              <div className="bg-[#fcfaf6] p-4 rounded-2xl border border-[#e7dfd5] space-y-2 shadow-xs">
                <label className="block text-xs font-black text-[#1c1917] flex items-center justify-between">
                  <span>📝 ملاحظات إضافية على الطلب:</span>
                  <span className="text-[10px] text-[#78716c] font-bold">(اختياري)</span>
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="مثال: بدون بصل، صوص ثوم إضافي، درجة الاستواء متوسطة..."
                  className="w-full bg-white border border-[#e7dfd5] rounded-xl p-3 text-xs text-[#1c1917] placeholder-[#a8a29e] focus:outline-none focus:border-[#a84223] resize-none shadow-xs"
                />
              </div>

              {/* Price Totals */}
              <div className="bg-[#fcfaf6] p-4 rounded-2xl border border-[#e7dfd5] space-y-2 text-xs shadow-xs font-cairo">
                <div className="flex justify-between text-[#57534e]">
                  <span>المجموع الفرعي:</span>
                  <span className="font-bold text-[#1c1917]">{cartSubtotal.toFixed(2)} {siteSettings.currency || 'TL'}</span>
                </div>
                {isTaxEnabled && taxPercentage > 0 && (
                  <div className="flex justify-between text-[#57534e]">
                    <span>ضريبة القيمة المضافة ({taxPercentage}%):</span>
                    <span className="font-bold text-[#1c1917]">{cartTax.toFixed(2)} {siteSettings.currency || 'TL'}</span>
                  </div>
                )}
                {isDelivery && (
                  appliedDeliveryFee > 0 ? (
                    <div className="flex justify-between text-[#a84223] font-bold border-t border-[#e7dfd5] pt-1.5">
                      <span>أجرة التوصيل الثابتة:</span>
                      <span>{appliedDeliveryFee.toFixed(2)} {siteSettings.currency || 'TL'}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-emerald-700 font-bold border-t border-[#e7dfd5] pt-1.5">
                      <span>أجرة التوصيل:</span>
                      <span>توصيل مجاني 🆓</span>
                    </div>
                  )
                )}
                <div className="flex justify-between text-sm font-black text-[#1c1917] pt-2 border-t border-[#e7dfd5]">
                  <span>الإجمالي الكلي:</span>
                  <span className="text-[#a84223] text-lg font-black">{cartGrandTotal.toFixed(2)} {siteSettings.currency || 'TL'}</span>
                </div>
              </div>

              {/* Submit Order Buttons (Direct POS & WhatsApp) */}
              <div className="space-y-2.5">
                <PaperPlaneSendButton
                  onClick={() => handleConfirmCartOrder(false)}
                  label="تأكيد وإرسال الطلب ⚡"
                  sentLabel="جاري إرسال الطلب..."
                  icon={<Send className="w-4 h-4" />}
                  className="w-full bg-[#a84223] hover:bg-[#94381b] text-white font-black py-3.5 rounded-2xl text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                />

                {!isTableScan && (
                  <PaperPlaneSendButton
                    onClick={handleSendWhatsAppOrder}
                    label="إرسال الطلب عبر الواتساب 💬"
                    sentLabel="جاري فتح واتساب..."
                    icon={<MessageSquareText className="w-4 h-4" />}
                    className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-black py-3 rounded-2xl text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer border border-emerald-600/40"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    )}

      {/* ========================================================================= */}
      {/* TAB: ACTIVE ORDERS & BILL (فاتورة طاولتي وحالة الطلبات) */}
      {/* ========================================================================= */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-md space-y-4 text-slate-900">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-600" />
                <h2 className="font-extrabold text-slate-900 text-sm sm:text-base">
                  فاتورة الطلبات والخدمة الخاصة بك ({selectedTable})
                </h2>
              </div>
              <span className="text-xs bg-amber-50 text-amber-900 font-extrabold px-3 py-1 rounded-full border border-amber-200 tabular-nums">
                المجموع: {tableGrandTotal.toFixed(2)} {siteSettings.currency}
              </span>
            </div>

            {tableOrders.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <Receipt className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-xs font-bold text-slate-600">لا توجد طلبات نشطة مسجلة حالياً لهذه الطاولة</p>
                <button 
                  onClick={() => setActiveTab('menu')}
                  className="bg-amber-500 text-slate-950 text-xs font-black px-4 py-2 rounded-xl shadow-sm hover:bg-amber-400"
                >
                  تصفح المنيو وإضافة أطباق
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Request Bill Call-to-Action Box */}
                <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 p-4 rounded-2xl text-slate-950 flex flex-wrap sm:flex-nowrap justify-between items-center gap-3 shadow-md border border-amber-300">
                  <div>
                    <h3 className="font-black text-xs sm:text-sm flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-slate-950" />
                      طلب الفاتورة والمحاسبة عند الطاولة 💳
                    </h3>
                    <p className="text-[11px] font-bold text-slate-900 mt-0.5">
                      اضغط أدناه لاستدعاء النادل مع جهاز الشبكة POS أو تحصيل الكاش وطباعة الفاتورة فوراً.
                    </p>
                  </div>
                  <button
                    onClick={() => handleSendWaiterCall('طلب الفاتورة والحساب 💳')}
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl transition shadow flex items-center gap-1 shrink-0 active:scale-95"
                  >
                    <span>إرسال طلب الفاتورة للنادل 🧾</span>
                  </button>
                </div>

                {tableOrders.map((order) => (
                  <div key={order.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-2 text-xs">
                      <span className="font-mono font-extrabold text-amber-700">رقم الطلب: {order.id}</span>
                      <span className={`px-2.5 py-0.5 rounded-full font-extrabold text-[10px] ${
                        order.status === 'preparing' ? 'bg-amber-500/20 text-amber-800 border border-amber-500/30' :
                        order.status === 'ready' ? 'bg-emerald-500/20 text-emerald-800 border border-emerald-500/30' :
                        'bg-blue-500/20 text-blue-800 border border-blue-500/30'
                      }`}>
                        {order.status === 'preparing' && '🍳 قيد التحضير في المطبخ'}
                        {order.status === 'ready' && '✨ جاهز للتقديم'}
                        {order.status === 'delivered' && '✅ تم التسليم'}
                      </span>
                    </div>

                    {/* Interactive Live Progress Bar */}
                    <div className="py-1">
                      {renderLiveOrderProgressBar(order)}
                    </div>

                    <div className="space-y-1 text-xs text-slate-600 pt-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>{item.qty}x {item.name}</span>
                          <span className="font-bold text-amber-700">{(item.price * item.qty).toFixed(2)} {siteSettings.currency}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between items-center border-t border-slate-100 pt-2 text-xs font-black text-slate-900">
                      <span>إجمالي الطلب:</span>
                      <span className="text-amber-700 text-sm">{order.total.toFixed(2)} {siteSettings.currency}</span>
                    </div>

                    {siteSettings.enableEInvoice !== false && (
                      <div className="pt-2 border-t border-[#d4af37]/15 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInvoiceOrder(order);
                            setIsInvoiceModalOpen(true);
                          }}
                          className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] px-3 py-1.5 rounded-xl transition shadow flex items-center gap-1.5 cursor-pointer active:scale-95"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>عرض الفاتورة الإلكترونية والـ QR 🧾</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: PAYMENT METHODS (طرق التسديد والدفع) */}
      {/* ========================================================================= */}
      {activeTab === 'payment' && (
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 text-slate-800">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CreditCard className="w-5 h-5 text-amber-500" />
            <h2 className="font-extrabold text-slate-900 text-sm sm:text-base">
              خيارات طرق الدفع المتاحة لدى {siteSettings.brandName}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div 
              onClick={() => setSelectedPaymentMethod('cash')}
              className={`p-4 rounded-2xl border cursor-pointer transition space-y-2 ${
                selectedPaymentMethod === 'cash' 
                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-400/20' 
                  : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 flex items-center justify-center font-bold">
                💵
              </div>
              <h3 className="font-extrabold text-xs text-slate-800">الدفع نقداً (كاش)</h3>
              <p className="text-[11px] text-slate-500">التسديد مباشره للنادل عند طاولة الخدمة</p>
            </div>

            <div 
              onClick={() => setSelectedPaymentMethod('pos')}
              className={`p-4 rounded-2xl border cursor-pointer transition space-y-2 ${
                selectedPaymentMethod === 'pos' 
                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-400/20' 
                  : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold">
                💳
              </div>
              <h3 className="font-extrabold text-xs text-slate-800">الدفع بالبطاقة البنكية</h3>
              <p className="text-[11px] text-slate-500">طلب احضار جهاز الدفع الإلكتروني للطاولة</p>
            </div>

            <div 
              onClick={() => setSelectedPaymentMethod('online')}
              className={`p-4 rounded-2xl border cursor-pointer transition space-y-2 ${
                selectedPaymentMethod === 'online' 
                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-400/20' 
                  : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-700 flex items-center justify-center font-bold">
                📱
              </div>
              <h3 className="font-extrabold text-xs text-slate-800">الدفع الإلكتروني QR</h3>
              <p className="text-[11px] text-slate-500">الدفع السريع المباشر عبر الجوال</p>
            </div>
          </div>

          <button 
            onClick={() => {
              onTriggerWaiterCall();
              // Open interactive rating modal right away after requesting payment/settlement
              setIsRatingModalOpen(true);
            }}
            className="w-full bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black py-3.5 rounded-2xl text-xs sm:text-sm hover:opacity-95 shadow-lg transition flex items-center justify-center gap-2"
          >
            <CreditCard className="w-4 h-4 text-slate-950" />
            <span>تسديد الحساب وتأكيد الدفع (تقييم التجربة 🌟)</span>
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB: RESTAURANT INFO (معلومات وهوية المطعم) */}
      {/* ========================================================================= */}
      {activeTab === 'info' && (
        <RestaurantInfoView 
          siteSettings={siteSettings}
          onNavigateToMenu={() => setActiveTab('menu')}
          reviews={reviews}
          onAddReview={onAddReview}
        />
      )}

      {/* ========================================================================= */}
      {/* POST-ORDER & PAYMENT REVIEW & RATING PROMPT MODAL */}
      {/* ========================================================================= */}
      {isRatingModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 py-6 pb-36 sm:pb-8 overflow-y-auto font-cairo">
          <div className="bg-white text-slate-900 rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl animate-scaleUp border border-slate-200 dir-rtl overflow-hidden relative max-h-[88vh] flex flex-col my-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-500 border border-amber-200 flex items-center justify-center font-black">
                  <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">
                    تقييم التجربة لدى {siteSettings.brandName}
                  </h3>
                  <span className="text-[10px] text-amber-700 font-extrabold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    طلب إلكتروني عبر QR 📱
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setIsRatingModalOpen(false)} 
                className="text-slate-600 hover:text-slate-700 bg-white p-1.5 rounded-full transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reviewSentSuccess ? (
              <div className="text-center py-8 space-y-3">
                <div className="w-16 h-16 bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 rounded-full flex items-center justify-center mx-auto animate-bounce">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h4 className="font-black text-slate-900 text-base">شكراً جزيلاً لتقييمك وملاحظاتك! 🎉</h4>
                <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
                  تم تسجيل انطباعك بنجاح لمساعدة فريقنا على تقديم أفضل جودة لك دائماً.
                </p>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-4 overflow-y-auto flex-1 pb-4">
                <div className="bg-gradient-to-r from-amber-500 to-amber-600 p-3.5 rounded-2xl text-slate-950 shadow-sm flex items-center gap-3">
                  <Sparkles className="w-8 h-8 shrink-0 text-slate-950 animate-pulse" />
                  <p className="text-xs font-black leading-relaxed">
                    يسعدنا سماع انطباعك بعد طلب وتسديد وجبتك! كيف كانت جودة الطعام والخدمة اليوم؟
                  </p>
                </div>

                {/* Rating Stars */}
                <div className="space-y-1.5 text-center">
                  <label className="block text-xs font-extrabold text-slate-800">حدد تقييمك الإجمالي:</label>
                  <div className="flex items-center justify-center gap-2 bg-white p-3 rounded-2xl border border-slate-200">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setRatingVal(star)}
                        className="p-1.5 hover:scale-125 active:scale-95 transition"
                        title={`${star} نجوم`}
                      >
                        <Star className={`w-8 h-8 ${star <= ratingVal ? 'fill-amber-400 text-amber-400 drop-shadow-xs' : 'text-slate-800'}`} />
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] font-extrabold text-amber-600">
                    {ratingVal === 5 && '🌟 ممتاز جداً - تجربة رائعة!'}
                    {ratingVal === 4 && '😊 جيد جداً - طعام وسرعة ممتازة'}
                    {ratingVal === 3 && '😐 مقبول - تجربة عادية'}
                    {ratingVal === 2 && '😕 يحتاج بعض التحسين'}
                    {ratingVal === 1 && '🙁 غير راضٍ'}
                  </p>
                </div>

                {/* Aspect Chips */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-slate-800">ما الذي أعجبك بشكل خاص؟ (اختياري):</label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      '⚡ سرعة تلبية الطلب',
                      '🍲 جودة ولذاذة الطعام',
                      '📱 سهولة المنيو الرقمي QR',
                      '🧹 نظافة الطاولة والمكان',
                      '👨‍🍳 حسن معاملة النادل'
                    ].map((aspect) => {
                      const isSelected = selectedAspects.includes(aspect);
                      return (
                        <button
                          key={aspect}
                          type="button"
                          onClick={() => toggleAspect(aspect)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                            isSelected 
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-xs' 
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                          }`}
                        >
                          {isSelected ? '✓ ' : ''}{aspect}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Name */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">الاسم الكريم:</label>
                  <input 
                    type="text" 
                    required
                    value={reviewNameInput}
                    onChange={(e) => setReviewNameInput(e.target.value)}
                    placeholder="مثال: عبد العزيز علي"
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>

                {/* Comment / Feedback */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">ملاحظاتك وانطباعك المباشر:</label>
                  <textarea 
                    rows={2}
                    value={reviewCommentInput}
                    onChange={(e) => setReviewCommentInput(e.target.value)}
                    placeholder="اكتب انطباعك البسيط عن جودة الأكل، السرعة، أو النظافة..."
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                  />
                </div>

                {/* Action buttons with safe bottom margin */}
                <div className="flex gap-2 pt-2 pb-2">
                  <button
                    type="submit"
                    className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3 rounded-2xl text-xs transition shadow-md flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <Send className="w-4 h-4 text-slate-950" />
                    <span>إرسال التقييم للمطعم 🌟</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRatingModalOpen(false);
                      setActiveTab('orders');
                    }}
                    className="px-4 py-3 bg-white text-slate-700 font-bold rounded-2xl text-xs hover:bg-slate-700 transition"
                  >
                    تخطي
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CALL WAITER MODAL */}
      {/* ========================================================================= */}
      {isWaiterModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 py-6 pb-36 sm:pb-8 overflow-y-auto font-cairo">
          <div className="bg-white text-slate-900 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl animate-fadeIn border border-slate-200 max-h-[88vh] overflow-y-auto my-auto flex flex-col">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-500" />
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                  نداء النادل إلى ({selectedTable})
                </h3>
              </div>
              <button onClick={() => setIsWaiterModalOpen(false)} className="text-slate-600 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {waiterCallSent ? (
              <div className="text-center py-6 space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto animate-bounce" />
                <p className="font-extrabold text-slate-900 text-sm">تم نداء النادل بنجاح!</p>
                <p className="text-xs text-slate-500">سيتوجه الموظف إلى {selectedTable} فوراً</p>
              </div>
            ) : (
              <div className="space-y-2 pb-2">
                <p className="text-xs text-slate-700 font-bold">حدد سبب الاستدعاء لسرعة الخدمة:</p>
                <div className="grid grid-cols-1 gap-2">
                  <button 
                    onClick={() => handleSendWaiterCall('طلب الفاتورة والحساب')}
                    className="p-3 bg-white hover:bg-white hover:border-amber-400 border border-slate-200 rounded-2xl text-xs font-bold text-right transition flex items-center justify-between text-slate-800"
                  >
                    <span>🧾 طلب الفاتورة والحساب</span>
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>

                  <button 
                    onClick={() => handleSendWaiterCall('طلب أدوات مائدة / مناديل')}
                    className="p-3 bg-white hover:bg-white hover:border-amber-400 border border-slate-200 rounded-2xl text-xs font-bold text-right transition flex items-center justify-between text-slate-800"
                  >
                    <span>🍽️ طلب أدوات مائدة / مناديل / صصوصات</span>
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>

                  <button 
                    onClick={() => handleSendWaiterCall('طلب مياه أو مشروبات')}
                    className="p-3 bg-white hover:bg-white hover:border-amber-400 border border-slate-200 rounded-2xl text-xs font-bold text-right transition flex items-center justify-between text-slate-800"
                  >
                    <span>🥤 طلب مياه أو مشروبات إضافية</span>
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>

                  <button 
                    onClick={() => handleSendWaiterCall('طلب مساعدة من الموظف')}
                    className="p-3 bg-white hover:bg-white hover:border-amber-400 border border-slate-200 rounded-2xl text-xs font-bold text-right transition flex items-center justify-between text-slate-800"
                  >
                    <span>👨‍🍳 استفسار أو مساعدة عامة</span>
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🌟 BRIEF ORDER SUCCESS POPUP MODAL (شاشة تأكيد الطلب السريعة) */}
      {/* ========================================================================= */}
      {orderSuccessPopup && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-3xl max-w-sm w-full p-6 text-center space-y-3.5 shadow-2xl border border-slate-200 animate-scaleUp">
            <div className="w-16 h-16 bg-gradient-to-tr from-amber-400 to-amber-300 text-slate-950 rounded-2xl flex items-center justify-center mx-auto text-3xl font-black shadow-lg animate-bounce">
              🌟
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-amber-700">
                تم إرسال طلبك بنجاح للمطبخ! 👨‍🍳
              </h3>
              <p className="text-xs font-bold text-slate-700 leading-relaxed">
                شكراً لاختياركم {siteSettings.brandName}! نسعد بخدمتكم دائماً 🌟
              </p>
            </div>

            {/* Quick Live Progress Bar Preview */}
            {selectedInvoiceOrder && (
              <div className="text-right pt-1">
                {renderLiveOrderProgressBar(selectedInvoiceOrder)}
              </div>
            )}

            {siteSettings.enableEInvoice !== false && selectedInvoiceOrder && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOrderSuccessPopup(false);
                    setIsInvoiceModalOpen(true);
                  }}
                  className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs py-2.5 px-3 rounded-xl transition shadow flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <FileText className="w-4 h-4" />
                  <span>عرض الفاتورة الإلكترونية والـ QR 🧾</span>
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-600 font-medium">
              نظام إدارة المطاعم الإلكتروني - Menu Pro
            </div>
          </div>
        </div>
      )}



      {/* Electronic Invoice & QR Modal for Customers */}
      <ElectronicInvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        order={selectedInvoiceOrder}
        siteSettings={siteSettings}
        customerInfo={{
          name: customerName,
          phone: customerPhone,
          address: customerAddress
        }}
      />

      {/* 🛑 MODAL: إيقاف المنيو المؤقت عند انتهاء الاشتراك */}
      {isSubscriptionExpiredPopupOpen && !isEffectiveSubscriptionActive && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl border border-slate-200 animate-scaleUp">
            
            {!showOwnerRenewalDetails ? (
              /* ========================================================= */
              /* 1. PUBLIC DINER VIEW (عرض الزبائن والزوار - محترم ولبق) */
              /* ========================================================= */
              <>
                <div className="w-16 h-16 bg-amber-50 text-amber-600 border border-amber-200 rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-xs">
                  🍽️
                </div>

                <div className="space-y-2">
                  <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold px-3 py-1 rounded-full inline-block">
                    خدمة المنيو غير متاحة مؤقتاً 🛎️
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    عذراً، المنيو الرقمي غير متاح حالياً
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    أهلاً بك! نعتذر لزبائننا الكرام عن عدم إمكانية استعراض القائمة الرقمية المباشرة في الوقت الحالي. يرجى التكرم بطلب قائمة الطعام المطبوعة من طاقم الخدمة والضيافة في المطعم.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsSubscriptionExpiredPopupOpen(false)}
                    className="w-full bg-white hover:bg-slate-200 text-slate-800 text-xs font-bold py-3 px-4 rounded-xl transition cursor-pointer shadow-xs"
                  >
                    حسناً، فهمت ذلك
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowOwnerRenewalDetails(true)}
                    className="text-[11px] text-amber-600 hover:text-amber-700 underline block mx-auto transition cursor-pointer pt-1"
                  >
                    🔑 هل أنت صاحب المطعم أو الإدارة؟ إعدادات التجديد
                  </button>
                </div>
              </>
            ) : (
              /* ========================================================= */
              /* 2. RESTAURANT OWNER RENEWAL VIEW (خاص بإدارة المطعم فقط) */
              /* ========================================================= */
              <>
                <div className="w-16 h-16 bg-rose-50 text-rose-600 border border-rose-200 rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-xs">
                  🔒
                </div>

                <div className="space-y-2">
                  <span className="bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black px-2.5 py-0.5 rounded-full inline-block">
                    لوحة إدارة اشتراك المطعم 💳
                  </span>
                  <h3 className="text-base font-black text-rose-600">
                    حساب المنيو غير نشط (لإدارة المطعم)
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    تم إيقاف المنيو الرقمي مؤقتاً لانتهاء فترة الاشتراك. يرجى التجديد المباشر لاستعادة خدمة المنيو واستقبال الطلبات فوراً.
                  </p>
                </div>

                {(subscriptionPlan || subscriptionEndDate) && (
                  <div className="bg-white p-3 rounded-2xl border border-slate-200 text-xs text-right space-y-1">
                    {subscriptionPlan && (
                      <div className="flex justify-between text-slate-500">
                        <span>نوع الباقة:</span>
                        <span className="text-slate-800 font-bold">
                          {subscriptionPlan === 'trial' ? 'باقة تجريبية (Trial)' : subscriptionPlan === 'yearly' ? 'باقة سنوية (Yearly)' : 'باقة شهرية (Monthly)'}
                        </span>
                      </div>
                    )}
                    {subscriptionEndDate && (
                      <div className="flex justify-between text-slate-500">
                        <span>تاريخ النهاية:</span>
                        <span className="font-mono text-rose-600 font-bold">{subscriptionEndDate}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSubscriptionExpiredPopupOpen(false);
                      if (onNavigateToInfo) onNavigateToInfo();
                    }}
                    className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs py-3.5 px-4 rounded-xl shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer text-center"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>تجديد وتفعيل الاشتراك الآن 💳</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowOwnerRenewalDetails(false)}
                    className="w-full bg-white hover:bg-slate-200 text-slate-600 text-xs font-bold py-2 rounded-xl transition cursor-pointer"
                  >
                    الرجوع لشاشة الزوار
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      )}

      {/* STAFF & LOGIN MODAL */}
      <AnimatePresence>
        {isStaffLoginModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#181613] border border-amber-500/30 rounded-3xl p-5 max-w-sm w-full space-y-4 text-center shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setIsStaffLoginModalOpen(false)}
                className="absolute top-4 left-4 text-slate-600 hover:text-white text-sm font-black p-1 bg-white rounded-full cursor-pointer"
              >
                ✕
              </button>

              <div className="w-12 h-12 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-full flex items-center justify-center mx-auto text-2xl font-black">
                👤
              </div>

              <div>
                <h3 className="text-base font-black text-slate-900">تسجيل الدخول / البوابة</h3>
                <p className="text-xs text-slate-600 mt-1">اختر نوع الدخول للوصول للخدمات المطلوبة</p>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsStaffLoginModalOpen(false);
                    if (onNavigateToInfo) onNavigateToInfo();
                  }}
                  className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black rounded-2xl text-xs hover:brightness-110 transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>دخول الكاشير والمدير والطاقم 🔑</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsStaffLoginModalOpen(false);
                    setActiveTab('orders');
                  }}
                  className="w-full py-3 bg-white hover:bg-slate-700 text-slate-800 font-bold rounded-2xl text-xs transition border border-slate-700 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>عرض طلباتي ومشترياتي 🛒</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MANDATORY CUSTOMER CHECKOUT MODAL FOR EXTERNAL / DELIVERY ORDERS */}
      {isCustomerModalOpen && (
        <div className="fixed inset-0 z-[150] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto font-cairo">
          <div className="bg-white text-slate-900 rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-slate-200 animate-fadeIn my-auto">
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center font-black text-xl shrink-0">
                  🛵
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                    تعبئة بيانات الزبون للتوصيل والطلب الخارجي
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    يرجى إدخال اسمك ورقم جوالك وعنوانك لتسليم طلبك بدقة وسرعة
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setIsCustomerModalOpen(false)}
                className="text-slate-600 hover:text-slate-700 p-1 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {customerModalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-700 flex items-center gap-2">
                <span>⚠️</span>
                <span>{customerModalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCustomerModal} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1 flex items-center gap-1">
                  <span>الاسم الكريم (Customer Name):</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثال: أسامة الأحمد"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1 flex items-center gap-1">
                  <span>رقم الجوال / الواتساب (Phone Number):</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="مثال: 05551234567"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-extrabold text-slate-800 flex items-center gap-1">
                    <span>عنوان التوصيل التفصيلي (Delivery Address):</span>
                    {orderType === 'توصيل' && <span className="text-rose-500">*</span>}
                  </label>
                  <span className="text-[10px] text-amber-700 font-bold">(المدينة، الحي، الشارع)</span>
                </div>

                {orderType === 'توصيل' && (
                  <button
                    type="button"
                    onClick={handleGetGPSLocation}
                    disabled={isGpsLoading}
                    className="w-full mb-2 bg-[#7E341B]/10 hover:bg-[#7E341B]/20 text-[#7E341B] border border-[#7E341B]/35 font-black text-xs py-2 rounded-xl transition flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer disabled:opacity-50"
                  >
                    <span>{isGpsLoading ? '🔄 جاري تحديد موقعك عبر الأقمار الصناعية...' : '📍 تحديد موقعي التلقائي عبر الـ GPS والخريطة'}</span>
                  </button>
                )}

                <textarea
                  rows={2}
                  required={orderType === 'توصيل'}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="مثال: اسطنبول، الفاتح، شارع المظفر، بناء رقم 12 شقة 4"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 font-bold focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomerModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-white hover:bg-slate-200 transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-black text-slate-950 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 transition shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4 text-slate-950" />
                  <span>تأكيد البيانات وإرسال الطلب 🚀</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🌟 ORIENTAL CARAMEL-GOLD NOTCHED BOTTOM BAR (IDENTICAL TO TEMPLATE) */}
      {/* ========================================================================= */}
      <div 
        className={`z-40 pointer-events-none flex flex-col items-center px-2 max-w-md mx-auto w-full font-cairo select-none ${
          isMobileMockup 
            ? 'sticky bottom-0 pb-1 pt-4 bg-gradient-to-t from-[#fcf9f4] via-[#fcf9f4]/90 to-transparent' 
            : 'fixed bottom-0 left-0 right-0 pb-1.5 sm:pb-3 pt-4'
        }`}
      >
        <nav 
          className="pointer-events-auto w-full max-w-md h-[68px] select-none flex items-center justify-around px-2 relative"
        >
          {/* SVG Notched Background */}
          <svg 
            className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_-6px_16px_rgba(100,50,20,0.22)]" 
            viewBox="0 0 390 70" 
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="goldCaramelBar" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#E5BC85" />
                <stop offset="40%" stopColor="#DAAC74" />
                <stop offset="100%" stopColor="#BF8D52" />
              </linearGradient>
            </defs>
            <path 
              d="M 0,26 C 0,11 12,0 26,0 L 142,0 C 160,0 168,14 174,23 C 181,35 187,41 195,41 C 203,41 209,35 216,23 C 222,14 230,0 248,0 L 364,0 C 378,0 390,11 390,26 L 390,70 L 0,70 Z" 
              fill="url(#goldCaramelBar)" 
            />
          </svg>

          {/* 1. قائمة الطعام / الرئيسية (Utensils in Rust circle when active) */}
          <button 
            type="button"
            onClick={() => {
              setActiveTab('menu');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="relative z-10 flex items-center justify-center cursor-pointer transition active:scale-90"
            title={currentLang === 'tr' ? 'Ana Sayfa' : currentLang === 'en' ? 'Home' : 'الرئيسية'}
          >
            <div className={`w-11 h-11 rounded-full flex items-center justify-center text-lg transition ${
              activeTab === 'menu'
                ? 'bg-[#7E341B] text-amber-900 shadow-md border-2 border-amber-300/40'
                : 'text-[#281810] hover:bg-black/5'
            }`}>
              <Utensils className="w-5 h-5 stroke-[2.4]" />
            </div>
          </button>

          {/* 2. العروض الخاصة (%) */}
          <button 
            type="button"
            onClick={() => {
              setActiveTab('offers');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="relative z-10 flex items-center justify-center cursor-pointer transition active:scale-90"
            title={currentLang === 'tr' ? 'Fırsatlar' : currentLang === 'en' ? 'Offers' : 'العروض الخاصة'}
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-black transition ${
              activeTab === 'offers'
                ? 'bg-[#7E341B] text-amber-100 shadow-md border-2 border-amber-300/40'
                : 'text-[#281810] hover:bg-black/5'
            }`}>
              <span className="text-xl font-black leading-none">%</span>
            </div>
          </button>

          {/* 3. زر الجرس الذهبي المنبثق في التجويف الأوسط (مع رجّة واهتزاز للهاتف ونطق تنبيه النادل) */}
          <div className="relative -top-4 z-20 flex items-center justify-center cursor-pointer">
            <button 
              type="button"
              id="btn-bell"
              onClick={triggerBellShake} 
              className={`w-[54px] h-[54px] rounded-full bg-[#7E341B] text-[#FCD385] flex items-center justify-center shadow-[0_8px_18px_rgba(126,52,27,0.55)] border-[2.5px] border-[#F2C991] active:scale-90 transition transform ${
                isBellShaking ? 'bell-ring-active scale-110' : ''
              }`}
              title={currentLang === 'tr' ? 'Garson Çağır' : currentLang === 'en' ? 'Call Waiter' : 'استدعاء النادل / تنبيه الطاقم'}
            >
              <Bell id="bell-icon" className="w-6 h-6 text-[#FFD478] fill-current drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]" />
            </button>
          </div>

          {/* 4. سلة المشتريات (أيقونة السلة مع شارة العدد) */}
          <button 
            type="button"
            onClick={() => {
              setActiveTab('cart');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="relative z-10 flex items-center justify-center cursor-pointer transition active:scale-90"
            title={currentLang === 'tr' ? 'Sepet' : currentLang === 'en' ? 'Cart' : 'السلة'}
          >
            <div className={`relative w-10 h-10 rounded-full flex items-center justify-center text-lg transition ${
              activeTab === 'cart'
                ? 'bg-[#7E341B] text-amber-100 shadow-md border-2 border-amber-300/40'
                : 'text-[#281810] hover:bg-black/5'
            }`}>
              <ShoppingBasket className="w-5 h-5 stroke-[2.4]" />
              {cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#7E341B] text-white text-[9px] font-black w-4.5 h-4.5 min-w-[18px] rounded-full flex items-center justify-center border border-amber-200 shadow-xs">
                  <AnimatedCount value={cartItemCount} />
                </span>
              )}
            </div>
          </button>

          {/* 5. عن المطعم (أيقونة المعلومات i) */}
          <button 
            type="button"
            onClick={() => {
              setActiveTab('info');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="relative z-10 flex items-center justify-center cursor-pointer transition active:scale-90"
            title={currentLang === 'tr' ? 'Hakkımızda' : currentLang === 'en' ? 'About' : 'عن المطعم'}
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition ${
              activeTab === 'info'
                ? 'bg-[#7E341B] text-amber-100 shadow-md border-2 border-amber-300/40'
                : 'text-[#281810] hover:bg-black/5'
            }`}>
              <Info className="w-5 h-5 stroke-[2.4]" />
            </div>
          </button>
        </nav>
      </div>

    </div>
  );
};
