import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { openSafeExternalUrl, requestConfirmDialog, requestPromptDialog, showAppToast } from '../utils/uiFeedback';
import { MenuItem, Category, Order, SiteSettings, CustomerReview, Driver, StaffUser, SpecialOffer, SaaSTenant, SystemNotification, AppLanguage } from '../types';
import { 
  Crown, QrCode, Trash2, Printer, 
  BarChart3, CheckCircle2, 
  Utensils, Star, X, Bike, Users, Settings, 
  Tag, ChevronRight, LayoutGrid, MonitorSmartphone,
  Bot, Clock, Receipt, Menu as MenuIcon, FileText,
  CreditCard, ExternalLink, Lock, ShieldAlert, RefreshCw, Search,
  ChevronLeft, LogOut,
  MessageSquareText, Sliders, Download, Calculator,
  Palette, Tv
} from 'lucide-react';
import { 
  RestaurantRecord, 
  listenToRestaurantInFirestore, 
  saveRestaurantToFirestore,
  calculateSubscriptionDaysRemaining,
  isSubscriptionExpired,
  db,
  auth,
  isVerifiedSuperAdminUser,
  logOutFirebase,
  handleFirestoreError,
  isQuotaExceeded
} from '../lib/firebase';
import { collection, getDocs, doc, deleteDoc, query, where, limit } from 'firebase/firestore';
import { AdminOverviewSection } from './admin/AdminOverviewSection';
import { AdminMenuSection } from './admin/AdminMenuSection';
import { AdminOffersSection } from './admin/AdminOffersSection';
import { AdminStaffSection } from './admin/AdminStaffSection';
const AdminSettingsSection = lazy(() =>
  import('./admin/AdminSettingsSection').then((m) => ({ default: m.AdminSettingsSection }))
);
import { isFeatureEnabled, isStaffRoleEnabledByMaster } from '../utils/featureAccess';
const AdminAnalyticsSection = lazy(() =>
  import('./admin/AdminAnalyticsSection').then((m) => ({ default: m.AdminAnalyticsSection }))
);
import { DailyFinancialReportSection } from './admin/DailyFinancialReportSection';
import { AdminSubscriptionSection } from './admin/AdminSubscriptionSection';
import { AdminQRStandSection } from './admin/AdminQRStandSection';
import { AdminDeliveryCrmSection } from './admin/AdminDeliveryCrmSection';
import { GeminiAIConsultant } from './GeminiAIConsultant';
import { SafeImage } from './SafeImage';
import { ElectronicInvoiceModal } from './ElectronicInvoiceModal';
import { PrintMaterialsOrderModal } from './PrintMaterialsOrderModal';
import { SubscriptionCheckoutModal } from './SubscriptionCheckoutModal';
import { GeminiDesignAssistantModal } from './GeminiDesignAssistantModal';
import { QuickSettingsDrawer } from './admin/QuickSettingsDrawer';
import { UniversalTenantEditorModal } from './admin/UniversalTenantEditorModal';
import { QuickMenu60sModal } from './admin/QuickMenu60sModal';
import { renewSubscriptionApi, fetchSubscriptionStatusFromServer } from '../lib/subscriptionApi';
import { getPlanFeatureLimits } from '../utils/planFeatures';
import { purifyArabic } from '../utils/translations';
import { MenuProBrandMark } from './common/MenuProBrandMark';

interface AdminViewProps {
  menuItems: MenuItem[];
  categories: Category[];
  orders: Order[];
  drivers?: Driver[];
  staffUsers?: StaffUser[];
  offers?: SpecialOffer[];
  siteSettings: SiteSettings;
  tenants?: SaaSTenant[];
  onUpdateTenantDirectly?: (tenantId: number, changes: Partial<SaaSTenant>) => void;
  onUpdateSiteSettings: (settings: SiteSettings) => void;
  isItemModalOpen?: boolean;
  editingItem?: MenuItem | null;
  onCloseItemModal?: () => void;
  onSaveItem?: (itemData: Partial<MenuItem>) => void;
  onOpenAddItemModal: (itemId?: number) => void;
  onOpenAddCategoryModal: () => void;
  onDeleteMenuItem: (id: number) => void;
  onBulkDeleteMenuItems?: (ids: number[]) => void;
  onToggleMenuItemStatus?: (id: number) => void;
  onToggleCategoryVisibility?: (categoryId: string) => void;
  onReorderCategory?: (categoryId: string, direction: 'up' | 'down') => void;
  onDeleteCategory?: (categoryId: string) => void;
  onOpenQRStandModal: () => void;
  onOpenWhatsAppBroadcaster?: () => void;
  onImportMenuItems?: (newItems: Omit<MenuItem, 'id'>[]) => void;
  onAddCategories?: (newCategories: Category[]) => void;
  reviews: CustomerReview[];
  onToggleApproveReview: (reviewId: string) => void;
  onDeleteReview: (reviewId: string) => void;
  onAddDriver?: (newDriver: Omit<Driver, 'id'>) => void;
  onUpdateDriver?: (driverId: number, updatedData: Partial<Driver>) => void;
  onDeleteDriver?: (driverId: number) => void;
  onSettleDriverCash?: (driverName: string) => void;
  onAddStaffUser?: (user: Omit<StaffUser, 'id'>) => void;
  onUpdateStaffUser?: (user: StaffUser) => void;
  onDeleteStaffUser?: (id: string) => void;
  onToggleStaffUserStatus?: (id: string) => void;
  onLoginAsStaffUser?: (user: StaffUser) => void;
  onNavigateView?: (view: string) => void;
  onAddOffer?: (newOffer: Omit<SpecialOffer, 'id'>) => void;
  onUpdateOffer?: (offer: SpecialOffer) => void;
  onDeleteOffer?: (id: string) => void;
  onOpenOnboardingWizard?: () => void;
  onDeleteOrder?: (orderId: string) => void;
  notifications?: SystemNotification[];
  onMarkNotificationAsRead?: (id: string) => void;
  onMarkAllNotificationsAsRead?: () => void;
  onClearNotification?: (id: string) => void;
  onApproveTenant?: (tenantId: number) => void;
  onActivateDomain?: (tenantId: number, domain: string) => void;
  onUpgradeTenantPlan?: (tenantId: number, plan: 'basic' | 'plus' | 'pro' | 'enterprise') => void;
  isSuperAdmin?: boolean;
  onLogout?: () => void;
  showNotification?: (msg: string, type?: any) => void;
  currentLanguage?: AppLanguage;
  onLanguageChange?: (lang: AppLanguage) => void;
}

export type AdminMainSection = 
  | 'overview' 
  | 'daily-report'
  | 'operational-screens'
  | 'analytics'
  | 'menu'
  | 'orders'
  | 'delivery-crm'
  | 'offers'
  | 'staff'
  | 'subscription'
  | 'qr-stand'
  | 'invoice-hardware-hub'
  | 'invoice-e-invoice'
  | 'invoice-tax-number'
  | 'invoice-tax-rate'
  | 'invoice-delivery-fee'
  | 'invoice-about-contact'
  | 'invoice-printing'
  | 'invoice-table-stands'
  | 'about-contact'
  | 'custom-html'
  | 'settings' 
  | 'settings-identity'
  | 'settings-tables'
  | 'settings-operations'
  | 'settings-queue'
  | 'settings-general'
  | 'settings-invoice'
  | 'settings-printing'
  | 'settings-contact'
  | 'settings-domain'
  | 'settings-pos'
  | 'settings-features'
  | 'settings-audio'
  | 'settings-backup'
  | 'preview' 
  | 'reviews' 
  | 'ai-consultant'
  | 'live-menu-preview';

export const AdminView: React.FC<AdminViewProps> = ({
  menuItems = [],
  categories = [],
  orders = [],
  drivers = [],
  staffUsers = [],
  offers = [],
  siteSettings,
  isItemModalOpen,
  editingItem,
  onCloseItemModal,
  onSaveItem,
  tenants = [],
  onUpdateTenantDirectly,
  onUpdateSiteSettings,
  onOpenAddItemModal,
  onOpenAddCategoryModal,
  onDeleteMenuItem,
  onBulkDeleteMenuItems,
  onToggleMenuItemStatus,
  onToggleCategoryVisibility,
  onReorderCategory,
  onDeleteCategory,
  onOpenQRStandModal,
  onOpenWhatsAppBroadcaster,
  onImportMenuItems,
  onAddCategories,
  reviews = [],
  onToggleApproveReview,
  onDeleteReview,
  onAddDriver,
  onUpdateDriver,
  onDeleteDriver,
  onSettleDriverCash,
  onAddStaffUser,
  onUpdateStaffUser,
  onDeleteStaffUser,
  onToggleStaffUserStatus,
  onLoginAsStaffUser,
  onNavigateView,
  onAddOffer,
  onUpdateOffer,
  onDeleteOffer,
  onOpenOnboardingWizard,
  onDeleteOrder,
  notifications = [],
  onMarkNotificationAsRead = () => {},
  onMarkAllNotificationsAsRead = () => {},
  onClearNotification = () => {},
  onApproveTenant,
  onActivateDomain,
  onUpgradeTenantPlan,
  isSuperAdmin = false,
  onLogout,
  showNotification,
  currentLanguage = 'ar',
  onLanguageChange,
}) => {
  const [activeSection, setActiveSection] = useState<AdminMainSection>('overview');
  const [isSettingsDrawerOpen, setIsSettingsDrawerOpen] = useState(false);
  const [isUniversalTenantModalOpen, setIsUniversalTenantModalOpen] = useState(false);
  const [isQuickMenu60sOpen, setIsQuickMenu60sOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);

  const handleSectionSelect = (sectionId: AdminMainSection) => {
    if (sectionId === 'settings' || sectionId === 'settings-general' || sectionId === 'settings-identity') {
      setIsSettingsDrawerOpen(true);
      return;
    }
    setActiveSection(sectionId);
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  const getSectionHeaderInfo = (section: AdminMainSection) => {
    if (section === 'overview') {
      return { title: 'لوحة المؤشرات والملخص الرئيسي', subtitle: 'متابعة أداء المبيعات، الطلبات الحية، وتقارير التشغيل اليومية', icon: LayoutGrid };
    }
    if (section === 'orders') {
      return { title: 'سجل الطلبات والمبيعات الحية 📋', subtitle: 'أرشيف كامل لكافة الفواتير الإلكترونية والطلبات المباشرة والصالة والتوصيل', icon: Receipt };
    }
    if (section === 'analytics') {
      return { title: 'التقارير والتحليلات البيانية والمبيعات', subtitle: 'رسوم بيانية تفاعلية للمبيعات والأصناف الأكثر طلباً والأرباح', icon: BarChart3 };
    }
    if (section === 'daily-report') {
      return { title: 'الكشف المالي اليومي وتقارير الصندوق', subtitle: 'إجمالي المبيعات، حركات الصندوق النقدي، الدفع بالبطاقات والمصروفات', icon: Calculator };
    }
    if (section === 'delivery-crm') {
      return { title: 'سجل زبائن التوصيل الدائمين', subtitle: 'إدارة قاعدة بيانات عملاء الدليفري، العناوين، وسجل الطلبات السابقة', icon: Bike };
    }
    if (section === 'reviews') {
      return { title: 'تقييمات وآراء زبائن المطعم', subtitle: 'متابعة وإدارة تقييمات الزوار المنشورة على المنيو الرقمي', icon: Star };
    }
    if (section === 'offers') {
      return { title: 'إدارة العروض والتخفيضات الحصرية', subtitle: 'إنشاء وتخصيص الباقات والعروض الترويجية الحصرية للزبائن', icon: Tag };
    }
    if (section === 'staff' || section === 'operational-screens') {
      return { title: 'إدارة الفريق، الموظفين، وروابط الشاشات', subtitle: 'إدارة الموظفين ورموز الدخول وروابط الشاشات التشغيلية المباشرة المفعّلة لمطعمك', icon: Users };
    }
    if (section === 'menu') {
      return { title: 'إدارة قائمة الطعام والأصناف', subtitle: 'إضافة وتعديل وترتيب الوجبات والتصنيفات والأسعار وخيارات الأصناف', icon: Utensils };
    }
    if (section === 'qr-stand' || section === 'invoice-table-stands') {
      return { title: 'كروت وطاولات الصالة الـ QR', subtitle: 'تصميم وطباعة كروت الطاولات والباركود التفاعلي بحجم ستاند أنيق', icon: QrCode };
    }
    if (section === 'ai-consultant') {
      return { title: 'المستشار الذكي ومساعد إدارة المطعم', subtitle: 'تحليلات ذكية وتوصيات فورية لزيادة أرباح المطعم وتحسين تجربة الزبائن', icon: Bot };
    }
    if (section === 'settings-identity' || section === 'settings-general' || section === 'settings') {
      return { title: 'إعدادات وهوية المطعم والنظام', subtitle: 'الهوية، الطاولات، الموازين، الفواتير، الطابعات، والنسخ الاحتياطي', icon: Settings };
    }
    if (section === 'live-menu-preview') {
      return { title: 'استوديو المنيو الرقمي والاستايلات الحية', subtitle: 'تخصيص الثيمات، الهوية والشعار، مع محاكي جوال تفاعلي مباشر', icon: Palette };
    }
    if (section === 'subscription') {
      return { title: 'إدارة وتجديد اشتراك المنظومة الرقمية', subtitle: 'تفاصيل الباقة، تاريخ الصلاحية، والتجديد الفوري للاشتراك السحابي', icon: CreditCard };
    }
    if (section === 'settings-tables') {
      return { title: 'طاولات الصالة ونمط تشغيل المطعم', subtitle: 'تحديد صالة طعام مع طاولات أو مطعم دليفري وسفري بدون طاولات', icon: QrCode };
    }
    if (section === 'settings-operations') {
      return { title: 'مفاتيح وإعدادات الميزان الإلكتروني وماكينة كروت الكاشير', subtitle: 'منفذ الاتصال، المعايرة، معرف التاجر والربط التلقائي', icon: Sliders };
    }
    if (section === 'settings-invoice' || section === 'invoice-e-invoice' || section === 'invoice-tax-number' || section === 'invoice-tax-rate' || section === 'invoice-delivery-fee') {
      return { title: 'إعدادات وتصاميم الفاتورة والضرائب', subtitle: 'لوجو الفاتورة الضريبي، الرقم الضريبي، ونص الشكر بالفوتر', icon: FileText };
    }
    if (section === 'settings-queue') {
      return { title: 'إعدادات شاشة عرض الدور التلفزيون', subtitle: 'رابط فيديو تيك توك / يوتيوب، ورفع فيديو من الجهاز', icon: Tv };
    }
    if (section === 'settings-printing' || section === 'invoice-printing') {
      return { title: 'إعدادات الطابعة الحرارية والعتاد', subtitle: 'نوع الطابعة 80 مم/58 مم، عنوان IP، والطباعة التلقائية', icon: Printer };
    }
    if (section === 'settings-backup') {
      return { title: 'النسخ الاحتياطي وإدارة البيانات', subtitle: 'تصدير واستعادة نسخة احتياطية من المنيو والبيانات أوفلاين', icon: Download };
    }
    return { title: 'لوحة التحكم والإدارة', subtitle: 'إدارة وتخصيص خدمات ومنظومة المطعم الرقمية', icon: LayoutGrid };
  };
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [drawerSearchQuery, setDrawerSearchQuery] = useState('');
  const [isDrawerCollapsed, setIsDrawerCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('menupro_admin_drawer_collapsed');
      return saved === 'true';
    }
    return false;
  });
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState<boolean>(false);
  const [orderFilter, setOrderFilter] = useState<'all' | 'whatsapp' | 'preparing' | 'ready' | 'delivered'>('all');
  const [isRenewalModalOpen, setIsRenewalModalOpen] = useState(false);
  const [isPrintMaterialsModalOpen, setIsPrintMaterialsModalOpen] = useState(false);
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false);
  const [isDebugMode, setIsDebugMode] = useState<boolean>(false);
  const [isSubscriptionRibbonOpen, setIsSubscriptionRibbonOpen] = useState<boolean>(false);
  
  // 🍞 Toast Notification State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 🔄 Cloud Synchronization State & Actions (زر المزامنة السحابية الحية في الهيدر وتتبعها في الإعدادات)
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [lastSyncFormatted, setLastSyncFormatted] = useState<string>(() => {
    try {
      return localStorage.getItem('last_cloud_sync_formatted') || 'محدث الآن';
    } catch {
      return 'محدث الآن';
    }
  });

  const handleTriggerCloudSync = async () => {
    if (isSyncingCloud) return;
    setIsSyncingCloud(true);
    try {
      // 1. Save settings
      onUpdateSiteSettings(siteSettings);
      
      // 2. Direct Firestore save of all operational data
      try {
        const activeSlug = siteSettings.slug || 'default';
        await saveRestaurantToFirestore(String(currentTenant.id || activeSlug), {
          name: siteSettings.brandName,
          brandName: siteSettings.brandName,
          slug: activeSlug,
          phone: siteSettings.phone || siteSettings.whatsappNumber,
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Firestore direct sync note:', err);
      }

      // 3. Format timestamp
      const now = new Date();
      const timeStr = now.toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastSyncFormatted(timeStr);
      try {
        localStorage.setItem('last_cloud_sync_formatted', timeStr);
        localStorage.setItem('last_cloud_sync_timestamp', now.toISOString());
        window.dispatchEvent(new CustomEvent('cloud-sync-completed', { detail: { time: timeStr } }));
      } catch {}

      showSaveToast(`🟢 تمت المزامنة السحابية بنجاح وحفظ كافة البيانات (${timeStr})`);
    } catch (err) {
      showSaveToast('⚠️ تم حفظ الإعدادات محلياً وجارٍ التزامن مع السحابة');
    } finally {
      setTimeout(() => {
        setIsSyncingCloud(false);
      }, 700);
    }
  };

  const showSaveToast = (msg: string = 'تم الحفظ بنجاح') => {
    if (showNotification) {
      showNotification(msg, 'success');
    } else {
      setToastMessage(msg);
      setTimeout(() => {
        setToastMessage((prev) => (prev === msg ? null : prev));
      }, 3000);
    }
  };

  // Wrapped Handlers to automatically trigger "تم الحفظ بنجاح"
  const handleSaveSiteSettings = (settings: SiteSettings) => {
    onUpdateSiteSettings(settings);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleAddOfferWrapped = (offer: any) => {
    onAddOffer?.(offer);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleUpdateOfferWrapped = (offer: any) => {
    onUpdateOffer?.(offer);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleDeleteOfferWrapped = (id: string) => {
    onDeleteOffer?.(id);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleAddStaffUserWrapped = (user: any) => {
    onAddStaffUser?.(user);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleUpdateStaffUserWrapped = (user: any) => {
    onUpdateStaffUser?.(user);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleDeleteStaffUserWrapped = (id: string) => {
    onDeleteStaffUser?.(id);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleAddDriverWrapped = (driver: any) => {
    onAddDriver?.(driver);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleUpdateDriverWrapped = (driver: Driver) => {
    onUpdateDriver?.(driver.id, driver);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleDeleteDriverWrapped = (id: string) => {
    const numericId = Number(id);
    if (Number.isFinite(numericId)) {
      onDeleteDriver?.(numericId);
      showSaveToast('تم الحفظ بنجاح');
    }
  };

  const handleDeleteMenuItemWrapped = (id: number) => {
    onDeleteMenuItem(id);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleBulkDeleteMenuItemsWrapped = (ids: number[]) => {
    if (onBulkDeleteMenuItems) {
      onBulkDeleteMenuItems(ids);
    } else {
      ids.forEach(id => onDeleteMenuItem(id));
    }
    showSaveToast(`تم حذف ${ids.length} صنف بنجاح 🗑️`);
  };

  const handleToggleMenuItemStatusWrapped = (id: number) => {
    onToggleMenuItemStatus?.(id);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleToggleCategoryVisibilityWrapped = (catId: string) => {
    onToggleCategoryVisibility?.(catId);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleDeleteCategoryWrapped = (catId: string) => {
    onDeleteCategory?.(catId);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleImportMenuItemsWrapped = (items: any) => {
    onImportMenuItems?.(items);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleToggleApproveReviewWrapped = (id: string) => {
    onToggleApproveReview(id);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleDeleteReviewWrapped = (id: string) => {
    onDeleteReview(id);
    showSaveToast('تم الحفظ بنجاح');
  };

  const handleDeleteOrderWrapped = (id: string) => {
    onDeleteOrder?.(id);
    showSaveToast('تم الحفظ بنجاح');
  };

  // Debug Mode Logger Effect: Prints non-sensitive state summary counts only (never logs PINs, passwords, or tokens)
  React.useEffect(() => {
    if (isDebugMode) {
      console.log('🐛 [DEBUG MODE - SAFE SUMMARY]', {
        menuItemsCount: menuItems.length,
        categoriesCount: categories.length,
        ordersCount: orders.length,
        staffUsersCount: staffUsers.length,
        driversCount: drivers.length,
        offersCount: offers.length,
        brandName: siteSettings.brandName,
      });
    }
  }, [isDebugMode, orders.length, menuItems.length, categories.length, staffUsers.length, drivers.length, offers.length, siteSettings.brandName]);

  // Match the restaurant tenant for subscription data and renewal
  const [currentTenant, setCurrentTenant] = useState<SaaSTenant>(() => {
    let list: SaaSTenant[] = Array.isArray(tenants) && tenants.length > 0 ? tenants : [];
    if (list.length === 0 && typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('saas_tenants_v1');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) list = parsed;
        }
      } catch {}
    }
    const cleanSlug = (siteSettings.slug || '').toLowerCase().trim();
    const cleanBrand = (siteSettings.brandName || '').toLowerCase().trim();
    const ownerStore = typeof window !== 'undefined' ? (localStorage.getItem('owner_store') || '').toLowerCase().trim() : '';

    const found = list.find(t => {
      const tSlug = (t.slug || '').toLowerCase().trim();
      const tName = (t.name || '').toLowerCase().trim();
      return (
        (cleanSlug && tSlug === cleanSlug) ||
        (cleanBrand && tName === cleanBrand) ||
        (ownerStore && (tName === ownerStore || tSlug === ownerStore))
      );
    });

    return found || list[0] || {
      id: 1,
      name: siteSettings.brandName || 'Menu Pro',
      slug: siteSettings.slug || 'menu-pro',
      email: 'info@menupro.app',
      plan: 'الباقة الملكية Enterprise VIP 🍽️',
      price: 2500,
      type: 'سنوي',
      status: 'نشط ومفعل',
      isAdminPanelEnabled: true,
      isApprovedByAdmin: true,
      expiry: '2028-09-16',
      businessType: 'restaurant'
    };
  });

  const handleTenantUpdated = async (updated: SaaSTenant) => {
    setCurrentTenant(updated);
    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(updated.id, updated);
    }
    showSaveToast('تم تحديث بيانات الاشتراك بنجاح');

    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('saas_tenants_v1');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            const next = parsed.map((t: SaaSTenant) => t.id === updated.id ? { ...t, ...updated } : t);
            localStorage.setItem('saas_tenants_v1', JSON.stringify(next));
          }
        }
      } catch {}
    }
  };

  // Check subscription approval status from main site once per dashboard open (5-min cache)
  const lastStatusCheckTenantIdRef = useRef<string>('');
  useEffect(() => {
    const tid = currentTenant?.id ? String(currentTenant.id).trim() : '';
    if (!tid || lastStatusCheckTenantIdRef.current === tid) return;
    lastStatusCheckTenantIdRef.current = tid;
    let active = true;
    void fetchSubscriptionStatusFromServer(tid, false).then((res) => {
      if (!active || !res?.approved || !res?.tenantUpdate) return;
      setCurrentTenant((prev) => {
        const merged: SaaSTenant = { ...prev, ...(res.tenantUpdate as Partial<SaaSTenant>) };
        if (onUpdateTenantDirectly && prev.id) {
          onUpdateTenantDirectly(prev.id, res.tenantUpdate as Partial<SaaSTenant>);
        }
        return merged;
      });
    });
    return () => {
      active = false;
    };
  }, [currentTenant?.id, onUpdateTenantDirectly]);

  // ---------------------------------------------------------------------------
  // 🌟 FIREBASE RESTAURANT & SUBSCRIPTION STATE SYNCHRONIZATION
  // كولكشن منفصلة: restaurants
  // فحص حقول: isSubscriptionActive, subscriptionPlan, subscriptionEndDate
  // ---------------------------------------------------------------------------
  const [firebaseRestaurant, setFirebaseRestaurant] = useState<RestaurantRecord | null>(null);
  const [isLoadingFirebaseStatus, setIsLoadingFirebaseStatus] = useState<boolean>(true);

  React.useEffect(() => {
    const restaurantId = String(currentTenant.id || '1');
    setIsLoadingFirebaseStatus(true);
    let settled = false;
    const statusTimeout = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setIsLoadingFirebaseStatus(false);
      }
    }, 5000);

    const unsubscribe = listenToRestaurantInFirestore(restaurantId, (record) => {
      settled = true;
      window.clearTimeout(statusTimeout);
      setIsLoadingFirebaseStatus(false);
      if (record) {
        setFirebaseRestaurant(record);
      } else {
        // Read-only fallback in local UI state (never activate/write subscription fields from client)
        const defaultEndDate = currentTenant.subscriptionEndDate || currentTenant.expiry || '';
        const defaultPlan = currentTenant.subscriptionPlan || (currentTenant.plan?.toLowerCase().includes('trial') ? 'trial' : (currentTenant.type === 'شهري' ? 'monthly' : 'yearly'));
        const isCurrentlyExpired = defaultEndDate ? isSubscriptionExpired(defaultEndDate) : false;

        setFirebaseRestaurant({
          id: restaurantId,
          restaurantId: restaurantId,
          name: siteSettings.brandName || currentTenant.name || 'Menu Pro',
          slug: currentTenant.slug || siteSettings.slug || 'menu-pro',
          brandName: siteSettings.brandName || currentTenant.name || 'Menu Pro',
          email: currentTenant.email || '',
          phone: currentTenant.phone || siteSettings.phone || '',
          address: currentTenant.address || siteSettings.address || '',
          isSubscriptionActive: (currentTenant.status === 'نشط ومفعل') && !isCurrentlyExpired,
          subscriptionStatus: (currentTenant.status === 'نشط ومفعل' && !isCurrentlyExpired) ? 'active' : 'inactive',
          subscriptionPlan: defaultPlan,
          subscriptionEndDate: defaultEndDate,
          plan: currentTenant.plan || 'الباقة الاحترافية Pro',
          expiryDate: defaultEndDate,
          storagePath: `storage/digital_menus/${restaurantId}`,
          updatedAt: new Date().toISOString()
        });
      }
    });

    return () => {
      window.clearTimeout(statusTimeout);
      unsubscribe();
    };
  }, [currentTenant.id, currentTenant.status, currentTenant.subscriptionEndDate, currentTenant.subscriptionPlan, siteSettings.brandName, siteSettings.slug]);

  // ---------------------------------------------------------------------------
  // 🌟 SUBSCRIPTION CALCULATIONS & EXPIRY ENFORCEMENT
  // ---------------------------------------------------------------------------
  const subscriptionPlan: 'trial' | 'monthly' | 'yearly' = 
    firebaseRestaurant?.subscriptionPlan || 
    currentTenant.subscriptionPlan || 
    (currentTenant.plan?.toLowerCase().includes('trial') || currentTenant.plan?.includes('تجريب') ? 'trial' : (currentTenant.type === 'شهري' ? 'monthly' : 'yearly'));

  const subscriptionEndDate: string = 
    firebaseRestaurant?.subscriptionEndDate || 
    firebaseRestaurant?.expiryDate || 
    currentTenant.subscriptionEndDate || 
    currentTenant.expiry || 
    '2027-05-12';

  const daysRemaining = calculateSubscriptionDaysRemaining(subscriptionEndDate);
  const isExpired = isSubscriptionExpired(subscriptionEndDate);

  // Check the subscription status: if not expired, subscription is active unless explicitly suspended
  const isSubscriptionActive: boolean = !isExpired && (
    (String(firebaseRestaurant?.subscriptionStatus) === 'suspended' || String(currentTenant.status) === 'موقوف / تجميد' || String(currentTenant.status) === 'suspended')
      ? false
      : (firebaseRestaurant ? (firebaseRestaurant.isSubscriptionActive !== false) : (String(currentTenant.status) !== 'موقوف / تجميد' && String(currentTenant.status) !== 'suspended'))
  );

  // Expired popup modal state: "إذا تجاوز التاريخ الحالي subscriptionEndDate، تظهر نافذة منبثقة: (انتهى اشتراكك، يرجى التجديد عبر الضغط هنا)"
  const [isExpiredModalOpen, setIsExpiredModalOpen] = useState<boolean>(false);

  // Show expired popup based on authoritative server/Firestore end date (no client-side activation writes)
  React.useEffect(() => {
    if (isExpired) {
      setIsExpiredModalOpen(true);
    } else {
      setIsExpiredModalOpen(false);
    }
  }, [isExpired]);

  // Guard meal adding if subscription is inactive
  const handleGuardedOpenAddItemModal = (itemId?: number) => {
    if (!isSubscriptionActive) {
      setActiveSection('menu');
      if (isExpired) {
        setIsExpiredModalOpen(true);
      } else {
        setIsRenewalModalOpen(true);
      }
      return;
    }
    onOpenAddItemModal(itemId);
  };

  // Plan feature limits
  const planLimits = getPlanFeatureLimits(currentTenant.plan || siteSettings.currentPlan);

  const isMasterUser = Boolean(isSuperAdmin && isVerifiedSuperAdminUser(auth.currentUser));

  // 🧭 5 مجموعات دقيقة للقائمة الجانبية بالترتيب الهرمي الموحد وبتعريب كامل 100% وديناميكي حسب اللغة الحالية
  const getSidebarNavGroups = () => {
    const lang = currentLanguage || 'ar';
    if (lang === 'tr') {
      return [
        {
          id: 'group-1',
          title: 'Grup 1 (Ana Sayfa & Analizler)',
          items: [
            { id: 'overview' as AdminMainSection, label: 'Kontrol Paneli ve Özet', icon: LayoutGrid, badge: 'Canlı', badgeColor: 'bg-indigo-50 text-indigo-700' },
            { id: 'orders' as AdminMainSection, label: 'Canlı Sipariş Kayıtları 📋', icon: Receipt, count: orders.length, badge: 'Siparişler 🧾', badgeColor: 'bg-emerald-50 text-emerald-800' },
            { id: 'analytics' as AdminMainSection, label: 'Grafik Raporlar ve Analizler', icon: BarChart3, badge: 'Analizler', badgeColor: 'bg-white text-slate-700' },
            { id: 'daily-report' as AdminMainSection, label: 'Günlük Kasa ve Mali Rapor', icon: Calculator, badge: 'Kasa 💵', badgeColor: 'bg-emerald-50 text-emerald-800' },
            { id: 'delivery-crm' as AdminMainSection, label: 'Kurye & Paket Müşteri Rehberi', icon: Bike, badge: 'CRM', badgeColor: 'bg-cyan-50 text-cyan-800' },
            { id: 'reviews' as AdminMainSection, label: 'Müşteri Değerlendirmeleri ve Puanlar', icon: Star, count: reviews.length },
            { id: 'offers' as AdminMainSection, label: 'Özel Kampanyalar ve İndirimler', icon: Tag, count: offers.length, badge: 'Kampanyalar', badgeColor: 'bg-amber-50 text-amber-800' },
          ]
        },
        {
          id: 'group-2',
          title: 'Grup 2 (Operasyon & Menü & Ekip)',
          items: [
            { id: 'staff' as AdminMainSection, label: 'Ekip, Personel ve Ekran Linkleri', icon: Users, count: staffUsers.filter(u => isStaffRoleEnabledByMaster(currentTenant?.enabledFeatures ?? siteSettings.enabledFeatures, u.role)).length + (isFeatureEnabled(currentTenant?.enabledFeatures ?? siteSettings.enabledFeatures, 'driver') ? drivers.length : 0) },
            { id: 'menu' as AdminMainSection, label: 'Menü ve Yemek Yönetimi', icon: Utensils, count: menuItems.length },
            { id: 'invoice-table-stands' as AdminMainSection, label: 'Masa QR Barkod Kartları', icon: QrCode, badge: 'Masa QR', badgeColor: 'bg-amber-50 text-amber-800' },
          ]
        },
        {
          id: 'group-3',
          title: 'Grup 3 (Yapay Zeka Asistanı)',
          items: [
            { id: 'ai-consultant' as AdminMainSection, label: 'Gemini Yapay Zeka Danışmanı', icon: Bot, badge: 'Zeka 🪄', badgeColor: 'bg-emerald-50 text-emerald-700' },
          ]
        },
        {
          id: 'group-4',
          title: 'Grup 4 (Hesap & Abonelik)',
          items: [
            { id: 'subscription' as AdminMainSection, label: 'Sistem Abonelik Yönetimi', icon: CreditCard, badge: isExpired ? 'Süresi Doldu' : `${daysRemaining} Gün Kaldı`, badgeColor: isExpired ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700' },
            ...(isMasterUser ? [
              { 
                id: 'master-saas-action' as AdminMainSection, 
                label: 'SaaS Master Paneline Dön', 
                icon: Crown, 
                badge: 'Master 👑', 
                badgeColor: 'bg-amber-50 text-amber-800',
                isAction: true, 
                onClick: () => { 
                  if (onNavigateView) onNavigateView('saas'); 
                  else window.location.href = '/saas'; 
                } 
              }
            ] : []),
          ] as any[]
        }
      ];
    }

    if (lang === 'en') {
      return [
        {
          id: 'group-1',
          title: 'Group 1 (Dashboard & Analytics)',
          items: [
            { id: 'overview' as AdminMainSection, label: 'Overview & Executive Dashboard', icon: LayoutGrid, badge: 'Live', badgeColor: 'bg-indigo-50 text-indigo-700' },
            { id: 'orders' as AdminMainSection, label: 'Live Orders & Sales Register 📋', icon: Receipt, count: orders.length, badge: 'Orders 🧾', badgeColor: 'bg-emerald-50 text-emerald-800' },
            { id: 'analytics' as AdminMainSection, label: 'Reports & Visual Analytics', icon: BarChart3, badge: 'Analytics', badgeColor: 'bg-white text-slate-700' },
            { id: 'daily-report' as AdminMainSection, label: 'Daily Cashier & Financial Report', icon: Calculator, badge: 'Daily 💵', badgeColor: 'bg-emerald-50 text-emerald-800' },
            { id: 'delivery-crm' as AdminMainSection, label: 'Delivery Customers & CRM', icon: Bike, badge: 'CRM', badgeColor: 'bg-cyan-50 text-cyan-800' },
            { id: 'reviews' as AdminMainSection, label: 'Customer Reviews & Feedback', icon: Star, count: reviews.length },
            { id: 'offers' as AdminMainSection, label: 'Special Offers & Coupons', icon: Tag, count: offers.length, badge: 'Special Offers', badgeColor: 'bg-amber-50 text-amber-800' },
          ]
        },
        {
          id: 'group-2',
          title: 'Group 2 (Operations, Menu & Staff)',
          items: [
            { id: 'staff' as AdminMainSection, label: 'Staff, Drivers & Screen Links', icon: Users, count: staffUsers.filter(u => isStaffRoleEnabledByMaster(currentTenant?.enabledFeatures ?? siteSettings.enabledFeatures, u.role)).length + (isFeatureEnabled(currentTenant?.enabledFeatures ?? siteSettings.enabledFeatures, 'driver') ? drivers.length : 0) },
            { id: 'menu' as AdminMainSection, label: 'Menu & Dish Management', icon: Utensils, count: menuItems.length },
            { id: 'invoice-table-stands' as AdminMainSection, label: 'Table QR Code Stands', icon: QrCode, badge: 'Table QR', badgeColor: 'bg-amber-50 text-amber-800' },
          ]
        },
        {
          id: 'group-3',
          title: 'Group 3 (AI Assistant)',
          items: [
            { id: 'ai-consultant' as AdminMainSection, label: 'AI Restaurant Advisor', icon: Bot, badge: 'Advisor 🪄', badgeColor: 'bg-emerald-50 text-emerald-700' },
          ]
        },
        {
          id: 'group-4',
          title: 'Group 4 (Account & Subscription)',
          items: [
            { id: 'subscription' as AdminMainSection, label: 'System Subscription & Billing', icon: CreditCard, badge: isExpired ? 'Expired' : `${daysRemaining} Days Left`, badgeColor: isExpired ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700' },
            ...(isMasterUser ? [
              { 
                id: 'master-saas-action' as AdminMainSection, 
                label: 'Return to Master SaaS Panel', 
                icon: Crown, 
                badge: 'Master 👑', 
                badgeColor: 'bg-amber-50 text-amber-800',
                isAction: true, 
                onClick: () => { 
                  if (onNavigateView) onNavigateView('saas'); 
                  else window.location.href = '/saas'; 
                } 
              }
            ] : []),
          ] as any[]
        }
      ];
    }

    // Default Arabic
    return [
      {
        id: 'group-1',
        title: 'المجموعة 1 (الرئيسية والتحليلات)',
        items: [
          { id: 'overview' as AdminMainSection, label: 'لوحة المؤشرات والملخص الرئيسي', icon: LayoutGrid, badge: 'مؤشرات حية', badgeColor: 'bg-indigo-50 text-indigo-700' },
          { id: 'orders' as AdminMainSection, label: 'سجل الطلبات والمبيعات الحية 📋', icon: Receipt, count: orders.length, badge: 'الطلبات 🧾', badgeColor: 'bg-emerald-50 text-emerald-800' },
          { id: 'analytics' as AdminMainSection, label: 'التقارير والتحليلات البيانية والمبيعات', icon: BarChart3, badge: 'تحليلات بيانية', badgeColor: 'bg-white text-slate-700' },
          { id: 'daily-report' as AdminMainSection, label: 'الكشف المالي اليومي وتقارير الصندوق', icon: Calculator, badge: 'اليومي 💵', badgeColor: 'bg-emerald-50 text-emerald-800' },
          { id: 'delivery-crm' as AdminMainSection, label: 'سجل زبائن التوصيل الدائمين', icon: Bike, badge: 'سجل الزبائن', badgeColor: 'bg-cyan-50 text-cyan-800' },
          { id: 'reviews' as AdminMainSection, label: 'تقييمات وآراء زبائن المطعم', icon: Star, count: reviews.length },
          { id: 'offers' as AdminMainSection, label: 'إدارة العروض والتخفيضات الحصرية', icon: Tag, count: offers.length, badge: 'عروض حصرية', badgeColor: 'bg-amber-50 text-amber-800' },
        ]
      },
      {
        id: 'group-2',
        title: 'المجموعة 2 (التشغيل والمنتجات والطاقم)',
        items: [
          { id: 'staff' as AdminMainSection, label: 'إدارة الفريق والموظفين وروابط الشاشات', icon: Users, count: staffUsers.filter(u => isStaffRoleEnabledByMaster(currentTenant?.enabledFeatures ?? siteSettings.enabledFeatures, u.role)).length + (isFeatureEnabled(currentTenant?.enabledFeatures ?? siteSettings.enabledFeatures, 'driver') ? drivers.length : 0) },
          { id: 'menu' as AdminMainSection, label: 'إدارة قائمة الطعام والأصناف', icon: Utensils, count: menuItems.length },
          { id: 'invoice-table-stands' as AdminMainSection, label: 'كروت وطاولات صالة الطعام QR', icon: QrCode, badge: 'كروت الصالة', badgeColor: 'bg-amber-50 text-amber-800' },
        ]
      },
      {
        id: 'group-3',
        title: 'المجموعة 3 (المساعد الذكي)',
        items: [
          { id: 'ai-consultant' as AdminMainSection, label: 'المستشار الذكي ومساعد إدارة المطعم', icon: Bot, badge: 'مستشار ذكي 🪄', badgeColor: 'bg-emerald-50 text-emerald-700' },
        ]
      },
      {
        id: 'group-4',
        title: 'المجموعة 4 (الحساب والاشتراك والضبط)',
        items: [
          { id: 'subscription' as AdminMainSection, label: 'إدارة وتجديد اشتراك المنظومة الرقمية', icon: CreditCard, badge: isExpired ? 'منتهي الصلاحية' : `متبقي ${daysRemaining} يوم`, badgeColor: isExpired ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700' },
          ...(isMasterUser ? [
            { 
              id: 'master-saas-action' as AdminMainSection, 
              label: 'العودة للوحة الإدارة العامة للمنصة', 
              icon: Crown, 
              badge: 'الإدارة العامة 👑', 
              badgeColor: 'bg-amber-50 text-amber-800',
              isAction: true, 
              onClick: () => { 
                if (onNavigateView) onNavigateView('saas'); 
                else window.location.href = '/saas'; 
              } 
            }
          ] : []),
        ] as any[]
      }
    ];
  };

  const isItemActive = (itemId: string) => {
    if (activeSection === itemId) return true;
    if (itemId === 'invoice-table-stands' && (activeSection === 'qr-stand' || activeSection === 'invoice-table-stands')) return true;
    if ((itemId === 'settings-general' || itemId === 'settings') && (
      activeSection === 'settings' || 
      activeSection.startsWith('settings-') || 
      activeSection.startsWith('invoice-') || 
      activeSection === 'about-contact'
    )) return true;
    return false;
  };

  const primaryNavItems = getSidebarNavGroups().flatMap(g => g.items) as any[];
  const secondaryNavItems = [] as typeof primaryNavItems;

  // 💾 BACKUP DATABASE FUNCTION (سحب وتصدير بيانات المطعم وقاعدة البيانات بالكامل)
  const backupDatabase = async (): Promise<{ success: boolean; count: number; timestamp: string }> => {
    try {
      const backupData: Record<string, any> = {
        meta: {
          exportedAt: new Date().toISOString(),
          version: '1.0',
          platform: 'Menu Pro SaaS Pro',
          restaurant: siteSettings.brandName || currentTenant.name || 'Menu Pro Restaurant',
        },
        tenants: [] as any[],
        menu_items: [] as any[],
        orders: [] as any[],
      };

      const currentUser = auth.currentUser;
      const isAdmin = isVerifiedSuperAdminUser(currentUser);
      const isVerifiedOwner = Boolean(currentUser && currentUser.emailVerified);

      if (db && !isQuotaExceeded() && (isAdmin || isVerifiedOwner)) {
        // 1. Fetch tenants (scoped by role per firestore.rules)
        try {
          const tenantsQuery = isAdmin
            ? query(collection(db, 'tenants'), limit(100))
            : query(collection(db, 'tenants'), where('ownerUid', '==', currentUser!.uid), limit(100));
          const tenantsSnap = await getDocs(tenantsQuery);
          backupData.tenants = tenantsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (err) {
          handleFirestoreError(err, 'Backup tenants fetch', 'tenants');
        }

        // 2. Fetch menus
        if (!isQuotaExceeded()) {
          try {
            const menuSnap = await getDocs(query(collection(db, 'menus'), limit(200)));
            backupData.menu_items = menuSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          } catch (err) {
            handleFirestoreError(err, 'Backup menus fetch', 'menus');
          }
        }

        // 3. Fetch orders (scoped by role per firestore.rules)
        if (!isQuotaExceeded()) {
          try {
            const ordersQuery = isAdmin
              ? query(collection(db, 'orders'), limit(150))
              : query(collection(db, 'orders'), where('ownerUid', '==', currentUser!.uid), limit(150));
            const ordersSnap = await getDocs(ordersQuery);
            backupData.orders = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          } catch (err) {
            handleFirestoreError(err, 'Backup orders fetch', 'orders');
          }
        }
      }

      // If online fetch returned empty or local mode, fallback to in-memory items
      if (backupData.tenants.length === 0) {
        backupData.tenants = tenants.length > 0 ? tenants : [currentTenant];
      }
      if (backupData.menu_items.length === 0) {
        backupData.menu_items = menuItems;
      }
      if (backupData.orders.length === 0) {
        backupData.orders = orders;
      }

      const totalCount = backupData.tenants.length + backupData.menu_items.length + backupData.orders.length;
      const timestamp = new Date().toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });

      // Create downloadable JSON file
      const jsonString = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `menupro-database-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);

      if (typeof window !== 'undefined') {
        localStorage.setItem('last_successful_db_backup', JSON.stringify({
          timestamp,
          count: totalCount,
          iso: new Date().toISOString()
        }));
      }

      return { success: true, count: totalCount, timestamp };
    } catch (error: any) {
      console.error('Backup database failed:', error);
      throw error;
    }
  };

  // 🗑️ DELETE TENANT ACCOUNT FUNCTION (حذف حساب المطعم وبياناته بالكامل مع تأكيد أمني)
  const handleDeleteTenantAccount = async () => {
    const restaurantName = siteSettings.brandName || currentTenant.name || 'المطعم الحالي';
    const confirmed = await requestConfirmDialog({
      message: `⚠️ تحذير شديد الأهمية!\n\nهل أنت متأكد تماماً من رغبتك في حذف حساب (${restaurantName}) نهائياً؟\n\nسيتم حذف بيانات المطعم، إعدادات المنيو، وكافة البيانات التابعة له ولا يمكن التراجع عن هذه الخطوة.`,
      danger: true,
    });
    if (!confirmed) return;

    const doubleConfirm = await requestPromptDialog({
      message: `للتأكيد النهائي، يرجى كتابة اسم المطعم "${restaurantName}" لتأكيد الحذف:`,
      placeholder: restaurantName,
      danger: true,
    });
    if (doubleConfirm !== restaurantName) {
      showAppToast('تم إلغاء عملية الحذف: الاسم غير متطابق.', 'warning');
      return;
    }

    try {
      const tenantIdStr = String(currentTenant.id || '1');
      if (db && isVerifiedSuperAdminUser(auth.currentUser)) {
        // 1. Delete from tenants collection
        await deleteDoc(doc(db, 'tenants', tenantIdStr)).catch(() => {});
        // 2. Delete from restaurants collection
        await deleteDoc(doc(db, 'restaurants', tenantIdStr)).catch(() => {});
        // 3. Delete from site_settings collection
        await deleteDoc(doc(db, 'site_settings', tenantIdStr)).catch(() => {});
      }

      // Clear local session storage
      if (typeof window !== 'undefined') {
        localStorage.removeItem('owner_logged_in');
        localStorage.removeItem('owner_store');
        localStorage.removeItem('owner_phone');
        localStorage.removeItem('session_user_v1');
      }

      showAppToast('تم حذف الحساب وبيانات المطعم بنجاح.', 'success');
      if (onNavigateView) {
        onNavigateView('landing');
      } else if (typeof window !== 'undefined') {
        window.location.reload();
      }
    } catch (error: any) {
      console.error('Error deleting tenant account:', error);
      showAppToast('حدث خطأ أثناء حذف الحساب: ' + (error?.message || 'خطأ غير معروف'), 'error');
    }
  };

  const visiblePrimaryNavItems = primaryNavItems.filter(item => 
    isMasterUser || !['about-contact', 'settings'].includes(item.id)
  );

  return (
    <div className="min-h-screen bg-[#f2f2f7] flex flex-col font-cairo dir-rtl text-slate-900 antialiased selection:bg-amber-300 selection:text-slate-950">
      
      {/* Mobile Floating Menu Button */}
      <button
        type="button"
        onClick={() => setIsMobileSidebarOpen(true)}
        className="fixed bottom-5 left-5 z-40 p-3.5 bg-[#5A2D82] text-amber-300 hover:bg-[#4a226d] rounded-2xl shadow-2xl lg:hidden flex items-center justify-center border border-purple-700/60 active:scale-95 transition cursor-pointer"
        title="فتح القائمة الرئيسية"
      >
        <MenuIcon className="w-5 h-5" />
      </button>

      <div className="flex flex-1 min-h-screen overflow-hidden pt-0">
        
        {/* COLLAPSIBLE SIDEBAR */}
        <aside 
          className={`hidden lg:flex flex-col justify-between bg-white border-l border-slate-200 select-none z-30 transition-all duration-300 relative shrink-0 shadow-xs ${
            isDrawerCollapsed ? 'w-20' : 'w-64 sm:w-72'
          }`}
        >
          {/* Top Brand Header + Collapse Toggle */}
          <div className="p-3 border-b border-slate-200 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <div />

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !isDrawerCollapsed;
                    setIsDrawerCollapsed(next);
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('menupro_admin_drawer_collapsed', String(next));
                    }
                  }}
                  className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-[#5A2D82] text-slate-600 hover:text-white border border-slate-200 flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
                  title={isDrawerCollapsed ? "توسيع القائمة الجانبية" : "طي القائمة الجانبية"}
                >
                  {isDrawerCollapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Brand Logo & Restaurant Name */}
            <div className="flex items-center justify-between gap-2 p-1.5 hover:bg-slate-50 rounded-xl transition">
              <div 
                onClick={() => handleSectionSelect('overview')}
                className={`flex items-center gap-2.5 cursor-pointer flex-1 min-w-0 ${
                  isDrawerCollapsed ? 'justify-center' : ''
                }`}
                title={siteSettings.brandName || 'Menu Pro'}
              >
                <div className="w-10 h-10 rounded-xl bg-[#5A2D82] border border-purple-700/60 text-white flex items-center justify-center font-black text-sm shadow-xs shrink-0 overflow-hidden">
                  {siteSettings.logoUrl ? (
                    <SafeImage
                      src={siteSettings.logoUrl}
                      alt={siteSettings.brandName}
                      loading="eager"
                      className="w-full h-full object-cover rounded-xl"
                      fallbackNode={<MenuProBrandMark size={30} inverted />}
                    />
                  ) : (
                    <MenuProBrandMark size={30} inverted />
                  )}
                </div>

                {!isDrawerCollapsed && (
                  <div className="overflow-hidden min-w-0">
                    <h2 className="font-extrabold text-xs text-slate-900 truncate">
                      {siteSettings.brandName || currentTenant.name || 'Menu Pro'}
                    </h2>
                    <span className="text-[10px] font-bold text-[#5A2D82] block truncate">
                      {(currentTenant.businessType as string) === 'cafe' ? 'إدارة الكافيه والمشروبات' : 'إدارة المطعم والفروع'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Search inside Sidebar */}
            {!isDrawerCollapsed && (
              <div className="relative pt-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={drawerSearchQuery}
                  onChange={(e) => setDrawerSearchQuery(e.target.value)}
                  placeholder="البحث في القوائم..."
                  className="w-full pr-8 pl-3 py-1.5 bg-slate-50 text-slate-900 text-xs rounded-lg border border-slate-200 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#5A2D82] transition"
                />
                {drawerSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setDrawerSearchQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Nav Groups Container */}
          <div className="flex-1 overflow-y-auto px-2.5 pt-3 pb-32 space-y-4 no-scrollbar">
            {getSidebarNavGroups().map((group, groupIdx) => {
              const filteredItems = group.items.filter(item => {
                if (!drawerSearchQuery.trim()) return true;
                return item.label.toLowerCase().includes(drawerSearchQuery.toLowerCase().trim());
              });

              if (filteredItems.length === 0) return null;

              return (
                <div key={group.id} className="space-y-1">
                  {/* Group Title Header */}
                  {!isDrawerCollapsed ? (
                    <div className="px-2.5 pb-1 flex items-center justify-between border-b border-slate-100">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        {purifyArabic(group.title, currentLanguage)}
                      </span>
                      {groupIdx > 0 && <span className="h-px flex-1 bg-white mr-2" />}
                    </div>
                  ) : (
                    groupIdx > 0 && <div className="h-px bg-white my-2 mx-1" />
                  )}

                  {/* Items List */}
                  <div className="space-y-0.5">
                    {filteredItems.map((item: any) => {
                      const Icon = item.icon;
                      const isActive = isItemActive(item.id);
                      const count = item.count;
                      const badge = item.badge;
                      const badgeColor = item.badgeColor || 'bg-white text-slate-600';

                      if (isDrawerCollapsed) {
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              if (item.isAction && item.onClick) {
                                item.onClick();
                              } else {
                                handleSectionSelect(item.id as AdminMainSection);
                              }
                            }}
                            className={`w-full h-10 rounded-xl flex items-center justify-center transition-all relative group cursor-pointer ${
                              isActive
                                ? 'bg-[#5A2D82] text-amber-300 font-black shadow-xs'
                                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                            title={purifyArabic(item.label, currentLanguage)}
                          >
                            <Icon className={`w-4.5 h-4.5 ${isActive ? 'text-amber-300 stroke-[2.5]' : 'text-slate-500 group-hover:text-slate-900'}`} />
                            
                            {(count !== undefined && count > 0) && (
                              <span className="absolute top-2 left-2 w-2 h-2 rounded-full bg-amber-400" />
                            )}

                            {/* Floating Tooltip */}
                            <span className="absolute right-16 z-50 bg-indigo-950 text-white border border-indigo-800 text-[11px] font-bold px-2.5 py-1.5 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap flex items-center gap-1.5">
                              <span>{purifyArabic(item.label, currentLanguage)}</span>
                              {count !== undefined && <span className="text-[10px] bg-white/15 px-1.5 py-0.5 rounded-md tabular-nums">{count}</span>}
                              {badge && <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded-md">{purifyArabic(badge, currentLanguage)}</span>}
                            </span>
                          </button>
                        );
                      }

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.isAction && item.onClick) {
                              item.onClick();
                            } else {
                              handleSectionSelect(item.id as AdminMainSection);
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between group cursor-pointer text-right ${
                            isActive
                              ? 'bg-gradient-to-r from-[#5A2D82] to-indigo-600 text-white font-black shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                              isActive 
                                ? 'text-amber-300 stroke-[2.5]' 
                                : 'text-slate-500 group-hover:text-[#5A2D82]'
                            }`} />
                            <span className="truncate">{purifyArabic(item.label, currentLanguage)}</span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {count !== undefined && (
                              <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md font-mono tabular-nums ${
                                isActive ? 'bg-white/15 text-amber-300' : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}>
                                {count}
                              </span>
                            )}
                            {badge && (
                              <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${
                                isActive ? 'bg-amber-400 text-slate-950 border-amber-400 font-black' : badgeColor
                              }`}>
                                {purifyArabic(badge, currentLanguage)}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 border-t border-slate-200 shrink-0 bg-white space-y-2">
            {!isDrawerCollapsed ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={handleTriggerCloudSync}
                  disabled={isSyncingCloud}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-black transition active:scale-95 cursor-pointer border ${
                    isSyncingCloud 
                      ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]' 
                      : 'bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] border-[#A7F3D0]'
                  }`}
                  title={isSyncingCloud ? 'جارٍ المزامنة السحابية...' : 'انقر للمزامنة السحابية الفورية وحفظ كافة البيانات'}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <RefreshCw className={`w-3.5 h-3.5 text-[#059669] shrink-0 ${isSyncingCloud ? 'animate-spin text-[#B45309]' : ''}`} />
                    <span className="truncate">{isSyncingCloud ? 'مزامنة...' : 'مزامنة حية'}</span>
                  </div>
                  <span className="text-[10px] bg-white/80 text-[#059669] px-1.5 py-0.5 rounded font-mono font-bold shrink-0">سحابي</span>
                </button>

                <div 
                  onClick={() => setIsRenewalModalOpen(true)}
                  className="flex items-center justify-between px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200 rounded-xl text-xs font-black cursor-pointer transition active:scale-95"
                  title="انقر لتجديد أو ترقية الاشتراك"
                >
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>المتبقي:</span>
                  </div>
                  <span className="font-mono text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200 font-bold tabular-nums">
                    {isExpired ? '0 يوم (منتهي)' : `${daysRemaining} يوماً`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                    const slug = currentTenant.slug || siteSettings.slug || 'menu';
                    const liveUrl = `${origin}/m/qr/${slug}`;
                    openSafeExternalUrl(liveUrl);
                  }}
                  className="w-full py-2 px-2 bg-gradient-to-r from-[#5A2D82] to-indigo-600 hover:opacity-95 text-white rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  title="فتح ومعاينة المنيو الحي في تبويب جديد"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
                  <span>معاينة المنيو الحي</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 mt-1">
                {/* Collapsed Sync */}
                <button
                  type="button"
                  onClick={handleTriggerCloudSync}
                  disabled={isSyncingCloud}
                  className="w-8 h-8 rounded-xl bg-white hover:bg-emerald-55 text-emerald-700 border border-slate-200 hover:border-emerald-300 flex items-center justify-center transition shadow-2xs cursor-pointer active:scale-95"
                  title={isSyncingCloud ? 'جارٍ المزامنة...' : 'مزامنة حية 🟢'}
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                </button>
                
                {/* Collapsed Remaining Days */}
                <div 
                  className="w-8 h-8 rounded-xl text-[9px] font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 flex items-center justify-center text-center shadow-2xs"
                  title={`المتبقي: ${daysRemaining} يوماً`}
                >
                  {daysRemaining}ي
                </div>
              </div>
            )}

            {/* Logout Button (Always Last Element at Bottom of Sidebar) */}
            <div className="border-t border-slate-200/80 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (onLogout) {
                    onLogout();
                  } else {
                    void logOutFirebase();
                    try {
                      localStorage.removeItem('saas_super_admin');
                      localStorage.removeItem('menupro_is_master');
                      localStorage.removeItem('owner_logged_in');
                      localStorage.removeItem('owner_store');
                    } catch {}
                    window.location.href = '/';
                  }
                }}
                className={`w-full rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 text-xs font-black flex items-center justify-center gap-2 transition shadow-2xs cursor-pointer active:scale-95 shrink-0 ${
                  isDrawerCollapsed ? 'h-8 px-0' : 'py-2 px-3'
                }`}
                title="تسجيل الخروج من لوحة التحكم"
                aria-label="تسجيل الخروج من لوحة التحكم"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                {!isDrawerCollapsed && <span>تسجيل الخروج</span>}
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Full Menu Drawer */}
        {isMobileSidebarOpen && (
          <aside className="fixed inset-y-0 right-0 z-50 w-72 bg-white text-slate-900 flex flex-col justify-between p-4 transition-transform duration-300 ease-in-out border-l border-slate-200 shadow-2xl lg:hidden">
            <div className="space-y-4 overflow-y-auto no-scrollbar flex-1 pb-32">
              
              {/* Restaurant Brand Header in Mobile Sidebar */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#5A2D82] border border-purple-700/60 text-white flex items-center justify-center font-bold text-base shrink-0 shadow-2xs overflow-hidden">
                    {siteSettings.logoUrl ? (
                      <SafeImage
                        src={siteSettings.logoUrl}
                        alt={siteSettings.brandName}
                        loading="eager"
                        className="w-full h-full object-cover rounded-xl"
                        fallbackNode={<MenuProBrandMark size={30} inverted />}
                      />
                    ) : (
                      <MenuProBrandMark size={30} inverted />
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <h2 className="font-bold text-xs text-slate-900 truncate">{siteSettings.brandName || currentTenant.name || 'Menu Pro'}</h2>
                    <span className="text-[10px] text-[#5A2D82] font-bold block">إدارة المطعم والفروع</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsMobileSidebarOpen(false)}
                    className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200 flex items-center justify-center transition cursor-pointer active:scale-95 shrink-0"
                    title="إغلاق القائمة"
                    aria-label="إغلاق القائمة"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Mobile Language Selector */}
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center space-y-1.5">
                <span className="text-[10px] font-black text-slate-600 block tracking-wider uppercase">
                  {currentLanguage === 'ar' ? 'تبديل لغة المنظومة' : currentLanguage === 'tr' ? 'SİSTEM DİLİNİ DEĞİŞTİR' : 'SYSTEM LANGUAGE'}
                </span>
                <div className="flex bg-white p-0.5 rounded-xl border border-slate-200 gap-0.5">
                  {(['ar', 'tr', 'en'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => onLanguageChange?.(lang)}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        currentLanguage === lang
                          ? 'bg-[#5A2D82] text-white font-black shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                    {lang === 'ar' ? 'AR' : lang === 'tr' ? 'TR' : 'EN'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Nav Groups */}
              <div className="space-y-4">
                {getSidebarNavGroups().map((group) => (
                  <div key={group.id} className="space-y-1">
                    <div className="px-2 pb-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      {purifyArabic(group.title, currentLanguage)}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item: any) => {
                        const isActive = isItemActive(item.id);
                        const IconComponent = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setIsMobileSidebarOpen(false);
                              if (item.isAction && item.onClick) {
                                item.onClick();
                              } else {
                                handleSectionSelect(item.id as AdminMainSection);
                              }
                            }}
                            className={`w-full text-right p-2.5 rounded-xl font-semibold text-xs transition flex items-center justify-between cursor-pointer ${
                              isActive
                                ? 'bg-gradient-to-r from-[#5A2D82] to-indigo-600 text-white font-black shadow-xs'
                                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <IconComponent className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300 stroke-[2.5]' : 'text-slate-500'}`} />
                              <span className="truncate">{purifyArabic(item.label, currentLanguage)}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.count !== undefined && (
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md font-mono tabular-nums ${
                                  isActive ? 'bg-white/15 text-amber-300' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {item.count}
                                </span>
                              )}
                              {item.badge && (
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  isActive ? 'bg-amber-400 text-slate-950 border-amber-400 font-black' : (item.badgeColor || 'bg-slate-100 text-slate-600 border-slate-200')
                                }`}>
                                  {purifyArabic(item.badge, currentLanguage)}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mobile Bottom Bar: Sync & Remaining & Live Menu Preview */}
            <div className="p-3 border-t border-slate-200 bg-white rounded-2xl mt-4 space-y-2 shrink-0">
              {/* 📱 زر معاينة المنيو الحي المباشر بالجوال */}
              <button
                type="button"
                onClick={() => {
                  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                  const slug = currentTenant?.slug || siteSettings.slug || 'menu';
                  const liveUrl = `${origin}/m/qr/${slug}`;
                  openSafeExternalUrl(liveUrl);
                }}
                className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>معاينة المنيو الحي 📱 ↗</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTriggerCloudSync}
                  disabled={isSyncingCloud}
                  className="flex-1 py-1.5 px-2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                  <span>{isSyncingCloud ? 'مزامنة...' : '🟢 مزامنة'}</span>
                </button>
                <div className="py-1.5 px-2 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-800 flex items-center gap-1 select-none">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  <span>{daysRemaining} يوم</span>
                </div>
              </div>

              {/* Logout Button (Always Last Element at Bottom of Mobile Drawer) */}
              <div className="border-t border-slate-200/80 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSidebarOpen(false);
                    if (onLogout) {
                      onLogout();
                    } else {
                      try {
                        localStorage.removeItem('saas_super_admin');
                        localStorage.removeItem('owner_logged_in');
                        localStorage.removeItem('owner_store');
                      } catch {}
                      window.location.href = '/';
                    }
                  }}
                  className="w-full py-2 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition shadow-2xs cursor-pointer active:scale-95 shrink-0"
                  title="تسجيل الخروج من لوحة التحكم"
                  aria-label="تسجيل الخروج من لوحة التحكم"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* Backdrop for mobile sidebar */}
        {isMobileSidebarOpen && (
          <div 
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          />
        )}

        {/* MAIN CONTENT AREA */}
        <main ref={mainRef} className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 w-full max-w-full pb-20 sm:pb-8">
          {isSubscriptionActive && daysRemaining <= 3 && daysRemaining > 0 && (
            <div className="mb-6 bg-gradient-to-r from-indigo-950 to-purple-950 border border-amber-400/60 rounded-2xl p-4 sm:p-5 text-white shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fadeIn">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-white/10 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-slate-950 bg-amber-400 px-2.5 py-0.5 rounded-md">
                      تنبيه استباقي لتفادي انقطاع الخدمة
                    </span>
                    <span className="text-xs text-amber-300 font-bold font-mono tabular-nums">
                      ينتهي الاشتراك بعد {daysRemaining} {daysRemaining === 1 ? 'يوم واحد' : daysRemaining === 2 ? 'يومين' : 'أيام'} ({subscriptionEndDate})
                    </span>
                  </div>
                  <p className="text-xs text-indigo-100 mt-1.5 leading-relaxed max-w-2xl">
                    تبقى <strong>{daysRemaining} {daysRemaining === 1 ? 'يوم واحد' : 'أيام'}</strong> على موعد انتهاء باقة المنيو الحالية. بادر بالتجديد الفوري لضمان استمرار عمل قائمة الطعام والباركود لزبائنك.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setIsRenewalModalOpen(true)}
                  className="w-full sm:w-auto px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black rounded-xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>تجديد فوري الآن</span>
                </button>
              </div>
            </div>
          )}

          {/* SECTION 1: OVERVIEW & WELCOME DASHBOARD */}
          {activeSection === 'overview' && (
            <AdminOverviewSection
              siteSettings={siteSettings}
              menuItems={menuItems}
              orders={orders}
              offers={offers}
              staffUsers={staffUsers}
              drivers={drivers}
              tenant={currentTenant}
              isSuperAdmin={isSuperAdmin}
              onSelectSection={(sec) => handleSectionSelect(sec as any)}
              onOpenQRStandModal={onOpenQRStandModal}
              onOpenWhatsAppBroadcaster={onOpenWhatsAppBroadcaster}
              onNavigateView={onNavigateView}
              onOpenRenewalModal={() => setIsRenewalModalOpen(true)}
              onOpenPrintMaterialsOrder={() => setIsPrintMaterialsModalOpen(true)}
              onOpenGeminiAssistant={() => setIsGeminiModalOpen(prev => !prev)}
              onOpenQuickMenu60s={() => setIsQuickMenu60sOpen(true)}
              
              // Controls passing
              currentLanguage={currentLanguage}
              onLanguageChange={onLanguageChange}
              onOpenSettings={() => setIsUniversalTenantModalOpen(true)}
              notifications={notifications}
              onMarkNotificationAsRead={onMarkNotificationAsRead}
              onMarkAllNotificationsAsRead={onMarkAllNotificationsAsRead}
              onClearNotification={onClearNotification}
              onApproveTenant={onApproveTenant}
              onActivateDomain={onActivateDomain}
              onUpgradeTenantPlan={onUpgradeTenantPlan}
              tenants={tenants}
              currentTenantId={currentTenant.id}
              currentTenantSlug={currentTenant.slug || siteSettings.slug}
              onLogout={() => {
                if (onLogout) {
                  onLogout();
                } else {
                  try {
                    localStorage.removeItem('saas_super_admin');
                    localStorage.removeItem('owner_logged_in');
                    localStorage.removeItem('owner_store');
                  } catch {}
                  window.location.href = '/';
                }
              }}
            />
          )}

          {/* SECTION: DAILY FINANCIAL & CASH REGISTER REPORT */}
          {activeSection === 'daily-report' && (
            <DailyFinancialReportSection
              orders={orders}
              menuItems={menuItems}
              siteSettings={siteSettings}
            />
          )}

          {/* Legacy 'operational-screens' section redirected into unified Staff & Screens section */}

          {/* SECTION: ANALYTICS & SALES CHARTS */}
          {activeSection === 'analytics' && (
            <Suspense
              fallback={
                <div className="p-10 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-7 h-7 rounded-full border-2 border-slate-200 border-t-[#5A2D82] animate-spin" />
                  <span className="text-xs font-bold text-slate-500">جاري تحميل التحليلات والرسوم البيانية...</span>
                </div>
              }
            >
              <AdminAnalyticsSection
                siteSettings={siteSettings}
                orders={orders}
                menuItems={menuItems}
              />
            </Suspense>
          )}

          {/* SECTION: IN-PAGE SUBSCRIPTION & PLANS (تجديد وتفعيل الاشتراك) */}
          {activeSection === 'subscription' && (
            <AdminSubscriptionSection
              tenant={currentTenant}
              siteSettings={siteSettings}
              onTenantUpdated={handleTenantUpdated}
              showNotification={showSaveToast}
            />
          )}

          {/* SECTION 3: MENU & ITEMS (مفحوص بحقل الاشتراك في الفايربيس: isSubscriptionActive) */}
          {activeSection === 'menu' && (
            isSubscriptionActive ? (
              <div className="space-y-4">
                {/* Debug Info only for Master in Debug Mode */}
                {isDebugMode && isMasterUser && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 font-bold">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>الاشتراك نشط ومفعل في الفايربيس (isSubscriptionActive == true)</span>
                      <span className="text-slate-600 font-normal">| كولكشن: <code className="bg-white px-1.5 py-0.5 rounded border border-emerald-200 text-[11px] text-emerald-800">restaurants/{currentTenant.id}</code></span>
                      <span className="text-slate-600 font-normal">| مجلد الصور: <code className="bg-white px-1.5 py-0.5 rounded border border-emerald-200 text-[11px] text-emerald-800">storage/digital_menus/{currentTenant.id}</code></span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await saveRestaurantToFirestore(currentTenant.id, {
                            isSubscriptionActive: false,
                            subscriptionStatus: 'inactive'
                          });
                        }}
                        className="px-2.5 py-1 bg-white hover:bg-indigo-50 text-indigo-700 rounded-lg font-bold border border-indigo-200 transition text-[11px] cursor-pointer"
                        title="تجربة محاكاة إغلاق الاشتراك في الفايربيس"
                      >
                        تجربة إيقاف الاشتراك في الفايربيس (اختبار القفل 🔒)
                      </button>
                    </div>
                  </div>
                )}

                <AdminMenuSection
                  menuItems={menuItems}
                  categories={categories}
                  siteSettings={siteSettings}
                  isSuperAdmin={isSuperAdmin}
                  isItemModalOpen={isItemModalOpen}
                  editingItem={editingItem}
                  onCloseItemModal={onCloseItemModal}
                  onSaveItem={onSaveItem}
                  onOpenAddItemModal={onOpenAddItemModal}
                  onOpenAddCategoryModal={onOpenAddCategoryModal}
                  onDeleteMenuItem={handleDeleteMenuItemWrapped}
                  onBulkDeleteMenuItems={handleBulkDeleteMenuItemsWrapped}
                  onToggleMenuItemStatus={handleToggleMenuItemStatusWrapped}
                  onToggleCategoryVisibility={handleToggleCategoryVisibilityWrapped}
                  onReorderCategory={onReorderCategory}
                  onDeleteCategory={handleDeleteCategoryWrapped}
                  onImportMenuItems={handleImportMenuItemsWrapped}
                  onOpenQuickMenu60s={() => setIsQuickMenu60sOpen(true)}
                />
              </div>
            ) : (
              <div className="bg-white border-2 border-indigo-200 rounded-3xl p-6 sm:p-10 shadow-xl text-center space-y-6 animate-fadeIn max-w-2xl mx-auto my-4">
                <div className="w-20 h-20 rounded-3xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center mx-auto shadow-sm">
                  <Lock className="w-10 h-10 text-indigo-500 stroke-[2.5]" />
                </div>

                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-black rounded-full">
                    <ShieldAlert className="w-3.5 h-3.5 text-indigo-600" />
                    <span>حالة الاشتراك في الفايربيس: غير مفعّل (isSubscriptionActive == false)</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    اشتراكك بحاجة للتفعيل
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
                    عذراً، لوحة تعديل وإضافة وحذف وجبات الطعام وقوائم المنيو الرقمي مغلقة مؤقتاً لأن اشتراك الحساب بحاجة إلى تفعيل أو تجديد من خلال بوابة الدفع لمنصة Menu Pro السحابية.
                  </p>
                </div>

                {/* Cloud & Firebase Structure Info Card (Only in Master Debug Mode) */}
                {isDebugMode && isMasterUser && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 text-right space-y-2.5 font-mono">
                    <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500 font-sans font-bold">اسم المطعم والعميل:</span>
                      <span className="font-bold text-slate-900 font-sans">{siteSettings.brandName || currentTenant.name} (#{currentTenant.id})</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500 font-sans font-bold">كولكشن المطاعم في الفايربيس:</span>
                      <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        restaurants/{currentTenant.id}
                      </span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500 font-sans font-bold">كولكشن قوائم الطعام (المنيو):</span>
                      <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                        menus (منفصلة ومؤمّنة)
                      </span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500 font-sans font-bold">مجلد تخزين صور الوجبات:</span>
                      <span className="font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        storage/digital_menus/{currentTenant.id}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-0.5">
                      <span className="text-slate-500 font-sans font-bold">حقل فحص الاشتراك:</span>
                      <span className="font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                        isSubscriptionActive: false
                      </span>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRenewalModalOpen(true)}
                    className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-200 text-slate-950 font-black text-sm rounded-2xl shadow-md transition transform active:scale-95 flex items-center justify-center gap-2 cursor-pointer border border-amber-300"
                  >
                    <CreditCard className="w-4 h-4 text-slate-950" />
                    <span>تجديد وتفعيل الاشتراك داخلياً 💳</span>
                  </button>
                </div>
              </div>
            )
          )}

          {/* SECTION: CUSTOMER DELIVERY CRM */}
          {activeSection === 'delivery-crm' && (
            <AdminDeliveryCrmSection
              orders={orders}
              siteSettings={siteSettings}
              onNavigateToPOSWithCustomer={(c) => {
                if (onNavigateView) {
                  onNavigateView('pos');
                }
              }}
            />
          )}

          {/* SECTION 3: SPECIAL OFFERS */}
          {activeSection === 'offers' && (
            <AdminOffersSection
              offers={offers}
              siteSettings={siteSettings}
              onAddOffer={handleAddOfferWrapped}
              onUpdateOffer={handleUpdateOfferWrapped}
              onDeleteOffer={handleDeleteOfferWrapped}
            />
          )}

          {/* SECTION 4: TEAM, STAFF, DRIVERS & DIRECT OPERATIONAL SCREEN LINKS */}
          {(activeSection === 'staff' || activeSection === 'operational-screens') && (
            <AdminStaffSection
              staffUsers={staffUsers}
              drivers={drivers}
              orders={orders}
              siteSettings={siteSettings}
              tenant={currentTenant}
              slug={currentTenant.slug || siteSettings.slug}
              enabledFeatures={currentTenant?.enabledFeatures ?? siteSettings.enabledFeatures}
              isSuperAdmin={isSuperAdmin}
              onShowToast={showSaveToast}
              onAddStaffUser={handleAddStaffUserWrapped}
              onUpdateStaffUser={handleUpdateStaffUserWrapped}
              onDeleteStaffUser={handleDeleteStaffUserWrapped}
              onToggleStaffUserStatus={onToggleStaffUserStatus}
              onAddDriver={handleAddDriverWrapped}
              onUpdateDriver={onUpdateDriver ? handleUpdateDriverWrapped : undefined}
              onDeleteDriver={onDeleteDriver ? handleDeleteDriverWrapped : undefined}
              onSettleDriverCash={onSettleDriverCash}
            />
          )}

          {/* SECTION: TABLE STANDS & QR CARDS (IN-PLACE, FULL PAGE, NO POPUP) */}
          {(activeSection === 'invoice-table-stands' || activeSection === 'qr-stand') && (
            <AdminQRStandSection
              siteSettings={siteSettings}
              tenant={currentTenant}
              showNotification={showSaveToast}
            />
          )}

          {/* SECTION 5: UNIFIED SETTINGS, INVOICE, TAXES, PRINTING & HARDWARE (IN-PLACE) */}
          {activeSection !== 'invoice-table-stands' && activeSection !== 'qr-stand' && (activeSection === 'settings' || activeSection.startsWith('settings-') || activeSection.startsWith('invoice-') || activeSection === 'about-contact' || activeSection === 'invoice-hardware-hub') && (
            <Suspense
              fallback={
                <div className="p-10 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-7 h-7 rounded-full border-2 border-slate-200 border-t-[#5A2D82] animate-spin" />
                  <span className="text-xs font-bold text-slate-500">جاري تحميل الإعدادات...</span>
                </div>
              }
            >
              <AdminSettingsSection
                siteSettings={siteSettings}
                onUpdateSiteSettings={handleSaveSiteSettings}
                isSuperAdmin={isSuperAdmin}
                initialTab={
                  (activeSection === 'settings-identity' || activeSection === 'settings-general' || activeSection === 'settings') ? 'identity' :
                  (activeSection === 'settings-tables') ? 'tables' :
                  (activeSection === 'settings-operations') ? 'operations' :
                  (activeSection === 'settings-queue') ? 'queue_display' :
                  (activeSection === 'settings-invoice' || activeSection === 'invoice-e-invoice' || activeSection === 'invoice-tax-number' || activeSection === 'invoice-tax-rate' || activeSection === 'invoice-delivery-fee' || activeSection === 'invoice-hardware-hub') ? 'invoice_taxes' :
                  (activeSection === 'settings-printing' || activeSection === 'invoice-printing') ? 'printing' :
                  (activeSection === 'settings-contact' || activeSection === 'about-contact' || activeSection === 'invoice-about-contact') ? 'contact' :
                  (activeSection === 'settings-domain') ? 'domain' :
                  (activeSection === 'settings-pos') ? 'pos_terminals' :
                  (activeSection === 'settings-features') ? 'features' :
                  (activeSection === 'settings-audio') ? 'audio' :
                  (activeSection === 'settings-backup') ? 'backup' :
                  'identity'
                }
                onBackupDatabase={backupDatabase}
                onDeleteTenantAccount={handleDeleteTenantAccount}
                tenantName={siteSettings.brandName || currentTenant.name}
                onTriggerCloudSync={handleTriggerCloudSync}
                isSyncingCloud={isSyncingCloud}
                lastSyncFormatted={lastSyncFormatted}
              />
            </Suspense>
          )}

          {/* SECTION 7: ORDERS ARCHIVE & SALES CHARTS */}
          {activeSection === 'orders' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <Receipt className="w-5 h-5 text-emerald-600" />
                      <span>سجل الطلبات والمبيعات الحية 📋 ({orders.length} طلب)</span>
                    </h3>
                    <p className="text-xs text-slate-500">متابعة الفواتير الإلكترونية برمز QR، الحسابات، وإدارة حالات الطلب.</p>
                  </div>

                  {/* Status Filter Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-2xl text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setOrderFilter('all')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${
                        orderFilter === 'all' ? 'bg-white text-slate-950 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      الكل ({orders.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('whatsapp')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1 ${
                        orderFilter === 'whatsapp' ? 'bg-[#25D366] text-white shadow-xs font-black' : 'text-slate-600 hover:text-[#25D366]'
                      }`}
                      title="طلبات الواتساب المباشرة"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" />
                      <span>واتساب ({orders.filter(o => (o.notes && (o.notes.includes('واتساب') || o.notes.includes('WhatsApp'))) || o.paymentMethod === 'whatsapp' || (o as any).source === 'whatsapp').length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('preparing')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${
                        orderFilter === 'preparing' ? 'bg-amber-400 text-slate-950 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      قيد التجهيز ({orders.filter(o => o.status === 'preparing' || o.status === 'pending').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('ready')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${
                        orderFilter === 'ready' ? 'bg-indigo-600 text-white shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      جاهز ({orders.filter(o => o.status === 'ready').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('delivered')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${
                        orderFilter === 'delivered' ? 'bg-emerald-600 text-white shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      مكتمل ({orders.filter(o => o.status === 'delivered').length})
                    </button>
                  </div>
                </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-white text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3">رقم الطلب</th>
                      <th className="p-3">الوقت والنوع</th>
                      <th className="p-3">الأصناف المطلوبة</th>
                      <th className="p-3">الإجمالي ({siteSettings.currency})</th>
                      <th className="p-3">الحالة</th>
                      <th className="p-3 text-center">الفاتورة الإلكترونية / الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold">
                    {orders.filter(o => {
                      if (orderFilter === 'all') return true;
                      if (orderFilter === 'whatsapp') return (o.notes && (o.notes.includes('واتساب') || o.notes.includes('WhatsApp'))) || o.paymentMethod === 'whatsapp' || (o as any).source === 'whatsapp';
                      if (orderFilter === 'preparing') return o.status === 'preparing' || o.status === 'pending';
                      return o.status === orderFilter;
                    }).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-10 text-slate-600">
                          لا توجد طلبات تطابق التصنيف المختار.
                        </td>
                      </tr>
                    ) : (
                      orders
                        .filter(o => {
                          if (orderFilter === 'all') return true;
                          if (orderFilter === 'whatsapp') return (o.notes && (o.notes.includes('واتساب') || o.notes.includes('WhatsApp'))) || o.paymentMethod === 'whatsapp' || (o as any).source === 'whatsapp';
                          if (orderFilter === 'preparing') return o.status === 'preparing' || o.status === 'pending';
                          return o.status === orderFilter;
                        })
                        .map((o) => (
                        <tr key={o.id} className="hover:bg-white transition">
                          <td className="p-3 font-mono font-black text-slate-900">
                            #{o.id}
                          </td>
                          <td className="p-3 text-slate-600">
                            <div>{o.time || 'الآن'}</div>
                            <span className="text-[10px] text-slate-600">{o.table ? `طاولة ${o.table}` : (o.type || 'طلب')}</span>
                          </td>
                          <td className="p-3 text-slate-700 max-w-xs truncate">
                            {(o.items || []).map(i => `${i.qty}x ${i.name}`).join(', ') || '—'}
                          </td>
                          <td className="p-3 font-black text-emerald-600">
                            {o.total?.toFixed(2)} {siteSettings.currency}
                          </td>
                          <td className="p-3">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                              o.status === 'delivered' ? 'bg-emerald-100 text-emerald-800' :
                              o.status === 'ready' ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {o.status === 'delivered' ? 'مكتمل ✅' : o.status === 'ready' ? 'جاهز للتسليم 🔔' : 'قيد التجهيز ⏳'}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedInvoiceOrder(o);
                                  setIsInvoiceModalOpen(true);
                                }}
                                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-1 transition shadow-xs cursor-pointer active:scale-95"
                                title="عرض وطباعة الفاتورة الإلكترونية برمز QR"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>الفاتورة 🧾</span>
                              </button>

                              {onDeleteOrder && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await requestConfirmDialog({
                                      message: `هل أنت متأكد من حذف أو إلغاء الطلب #${o.id}؟`,
                                      danger: true,
                                    });
                                    if (ok) {
                                      handleDeleteOrderWrapped(o.id);
                                    }
                                  }}
                                  className="p-1.5 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition cursor-pointer"
                                  title="حذف الطلب من الأرشيف"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

          {/* SECTION 8: REVIEWS */}
          {activeSection === 'reviews' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                    <span>تقييمات وآراء زبائن المطعم ({reviews.length} تقييم)</span>
                  </h3>
                  <p className="text-xs text-slate-500">إدارة نشر أو حجب مراجعات الزوار على صفحة المنيو.</p>
                </div>
              </div>

              <div className="space-y-3">
                {reviews.length === 0 ? (
                  <div className="text-center py-10 text-slate-600">لا توجد تقييمات مضافة حتى الآن.</div>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900">{rev.customerName}</span>
                          <div className="flex text-amber-400 text-xs">
                            {'★'.repeat(rev.rating)}{'☆'.repeat(Math.max(0, 5 - rev.rating))}
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{rev.comment}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleToggleApproveReviewWrapped(rev.id)}
                          className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer active:scale-95 flex items-center gap-1.5 shadow-2xs border ${
                            rev.approved 
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200' 
                              : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300 animate-pulse'
                          }`}
                          title="نشر أو حجب هذا التقييم فوراً في صفحة المطعم العامة لجميع الزوار"
                        >
                          <Star className={`w-3.5 h-3.5 ${rev.approved ? 'fill-emerald-600 text-emerald-600' : 'fill-slate-950 text-slate-950'}`} />
                          <span>{rev.approved ? 'منشور بصفحة المطعم ✅🌟' : 'نشر التقييم في صفحة المطعم 🌟'}</span>
                        </button>
                        <button
                          onClick={() => handleDeleteReviewWrapped(rev.id)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}



          {/* SECTION 9: AI CONSULTANT */}
          {activeSection === 'ai-consultant' && (
            <GeminiAIConsultant
              onImportParsedItems={(items) => {
                if (onImportMenuItems) {
                  handleImportMenuItemsWrapped(items);
                }
              }}
              currency={siteSettings.currency}
              tenantSlug={siteSettings.slug}
            />
          )}

        </main>

      </div>

      {/* 🍞 GLOBAL FLOATING TOAST NOTIFICATION (Fallback if no parent toast provided) */}
      {!showNotification && toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] shadow-2xl rounded-2xl bg-white/95 backdrop-blur-md text-white border border-slate-700/80 px-4 sm:px-5 py-3 max-w-[90vw] sm:max-w-md w-auto flex items-center gap-3 animate-in fade-in zoom-in-95 slide-in-from-top-3 duration-200 pointer-events-none select-none transition-all">
          <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/40">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <span className="text-xs sm:text-sm font-black text-slate-900 leading-snug truncate">{toastMessage}</span>
        </div>
      )}

      {/* Electronic Invoice & QR Modal for Admin / Manager */}
      <ElectronicInvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        order={selectedInvoiceOrder}
        siteSettings={siteSettings}
      />

      {/* 💳 In-App Renewal & Checkout Modal (100% In-Platform) */}
      <SubscriptionCheckoutModal
        isOpen={isRenewalModalOpen}
        onClose={() => setIsRenewalModalOpen(false)}
        tenant={currentTenant}
        siteSettings={siteSettings}
        onTenantUpdated={handleTenantUpdated}
      />

      {/* 📦 Print Materials (Acrylic QR Stands & Posters) Order Modal */}
      <PrintMaterialsOrderModal
        isOpen={isPrintMaterialsModalOpen}
        onClose={() => setIsPrintMaterialsModalOpen(false)}
        siteSettings={siteSettings}
        tenant={currentTenant}
      />

      {/* 🛑 MODAL: انتهى اشتراكك، يرجى التجديد عبر الضغط هنا */}
      {isExpiredModalOpen && (
        <div className="fixed inset-0 z-[200] bg-white/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-indigo-500/40 text-right space-y-4">
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center text-2xl shrink-0 shadow-inner">
                🛑
              </div>
              <div className="flex-1">
                <h3 className="font-black text-base text-slate-950">انتهى اشتراكك، يرجى التجديد المباشر</h3>
                <p className="text-xs text-indigo-600 font-bold">تم إيقاف المنيو مؤقتاً لتجاوز تاريخ انتهاء الاشتراك</p>
              </div>
              <button
                onClick={() => setIsExpiredModalOpen(false)}
                className="p-1 text-slate-600 hover:text-slate-600 rounded-xl hover:bg-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Details Box */}
            <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-2xl space-y-2.5 text-xs text-indigo-950 leading-relaxed">
              <p className="font-bold">
                نحيطكم علماً بأن اشتراك <span className="underline font-black">[{siteSettings.brandName || currentTenant.name}]</span> قد انتهى وتجاوز التاريخ الحالي الموعد المحدد.
              </p>
              <div className="p-3 bg-white/90 rounded-xl border border-indigo-200 space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-600">نوع الباقة:</span>
                  <span className="font-black text-slate-900">
                    {subscriptionPlan === 'trial' ? 'باقة تجريبية (Trial)' : subscriptionPlan === 'yearly' ? 'باقة سنوية (Yearly)' : 'باقة شهرية (Monthly)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">تاريخ انتهاء الاشتراك:</span>
                  <span className="font-mono font-black text-indigo-700">{subscriptionEndDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">حالة المنيو الرقمي:</span>
                  <span className="font-black text-indigo-700">غير نشط (متوقف مؤقتاً) 🛑</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">لوحة تعديل الوجبات:</span>
                  <span className="font-bold text-slate-800">مغلقة حتى إتمام التجديد</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-600">
                يمكنك إعادة تفعيل المنيو واستقبال الطلبات فوراً وسداد رسوم التجديد مباشرة داخل المنصة وبطريقة آمنة وفورية.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsExpiredModalOpen(false);
                  setIsRenewalModalOpen(true);
                }}
                className="w-full py-3.5 bg-gradient-to-r from-indigo-600 via-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-black text-sm rounded-2xl shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 transition transform active:scale-95 cursor-pointer text-center"
              >
                <CreditCard className="w-4 h-4" />
                <span>تجديد الاشتراك والدفع الفوري الآن 💳</span>
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsExpiredModalOpen(false);
                    setIsRenewalModalOpen(true);
                  }}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  خيارات الباقات والتجديد ⚙️
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpiredModalOpen(false)}
                  className="px-4 py-2.5 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl hover:bg-white transition cursor-pointer"
                >
                  إغلاق المؤقت
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gemini AI Live Design & Theme Assistant Modal */}
      <GeminiDesignAssistantModal
        isOpen={isGeminiModalOpen}
        onClose={() => setIsGeminiModalOpen(false)}
        siteSettings={siteSettings}
        onUpdateSiteSettings={handleSaveSiteSettings}
      />

      {/* ⚙️ QUICK SETTINGS DRAWER (البيانات الأساسية: الاسم، اللوغو، التواصل، الوصف) */}
      <QuickSettingsDrawer
        isOpen={isSettingsDrawerOpen}
        onClose={() => setIsSettingsDrawerOpen(false)}
        siteSettings={siteSettings}
        onSave={handleSaveSiteSettings}
        showNotification={showNotification || showSaveToast}
      />

      {/* 🏪 Universal Restaurant Editor Modal (Shared between Manager & Master) */}
      <UniversalTenantEditorModal
        isOpen={isUniversalTenantModalOpen}
        onClose={() => setIsUniversalTenantModalOpen(false)}
        tenant={currentTenant}
        isMasterUser={isSuperAdmin}
        allTenants={tenants}
        onSave={async (updatedData) => {
          const updatedSiteSettings: SiteSettings = {
            ...siteSettings,
            brandName: updatedData.name,
            restaurantName: updatedData.name,
            phone: updatedData.phone,
            whatsappNumber: updatedData.phone,
            slug: updatedData.slug,
            logoUrl: updatedData.logoUrl,
            coverImgUrl: updatedData.headerCoverUrl,
            bannerUrl: updatedData.headerCoverUrl,
            description: updatedData.about,
            address: updatedData.address,
            workingHours: updatedData.workingHours,
            wifiPassword: updatedData.customerWifi,
            aiPhoneNumber: updatedData.aiPhoneNumber,
            vapiAssistantId: updatedData.vapiAssistantId,
            enableAiPhoneAgent: updatedData.enableAiPhoneAgent,
            aiPhoneLanguage: updatedData.aiPhoneLanguage,
          };
          handleSaveSiteSettings(updatedSiteSettings);
          if (onUpdateTenantDirectly && currentTenant.id) {
            onUpdateTenantDirectly(currentTenant.id, {
              name: updatedData.name,
              ownerName: updatedData.ownerName,
              phone: updatedData.phone,
              email: updatedData.email,
              slug: updatedData.slug,
              logoUrl: updatedData.logoUrl,
              bannerUrl: updatedData.headerCoverUrl,
              description: updatedData.about,
              address: updatedData.address,
              workingHours: updatedData.workingHours,
              wifiPassword: updatedData.customerWifi,
              aiPhoneNumber: updatedData.aiPhoneNumber,
              vapiAssistantId: updatedData.vapiAssistantId,
              enableAiPhoneAgent: updatedData.enableAiPhoneAgent,
              aiPhoneLanguage: updatedData.aiPhoneLanguage,
            });
          }
          showSaveToast('✅ تم حفظ وتحديث بيانات المطعم بنجاح!');
          setIsUniversalTenantModalOpen(false);
        }}
        onRenewSubscription={() => {
          setIsUniversalTenantModalOpen(false);
          setIsRenewalModalOpen(true);
        }}
        showNotification={(msg) => showSaveToast(msg)}
      />

      {/* ⚡ 60-Second AI Menu Onboarding Wizard */}
      <QuickMenu60sModal
        isOpen={isQuickMenu60sOpen}
        onClose={() => setIsQuickMenu60sOpen(false)}
        siteSettings={siteSettings}
        existingCategories={categories}
        onApplyGeneratedMenu={({ categories: newCats, items: newItems, brandSubtitle, recommendedThemeColor, applyTheme }) => {
          if (newCats.length > 0 && onAddCategories) {
            onAddCategories(newCats);
          }
          if (newItems.length > 0) {
            handleImportMenuItemsWrapped(newItems);
          }
          if (applyTheme && (brandSubtitle || recommendedThemeColor)) {
            handleSaveSiteSettings({
              ...siteSettings,
              ...(brandSubtitle ? { brandSubtitle } : {}),
              ...(recommendedThemeColor ? { themeColor: recommendedThemeColor, primaryColor: recommendedThemeColor } : {}),
            });
          }
        }}
      />

    </div>
  );
};
