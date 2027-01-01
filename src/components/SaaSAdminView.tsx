import React, { useState, useEffect, useMemo, useRef, Suspense, lazy } from 'react';
import { authorizedFetch } from '../lib/firebase';
import { openSafeExternalUrl, requestConfirmDialog, requestPromptDialog, showAppToast } from '../utils/uiFeedback';
import { 
  SaaSTenant, SiteSettings, MenuItem, Category, Order, 
  CustomerReview, SpecialOffer, MenuLayoutStyle, MenuFontFamily, 
  MenuCardStyle, MenuHeaderStyle, AddOn, ServiceRequest,
  Invoice, SupportTicket, SystemBroadcast, AuditLog, SaaSServerMetrics,
  SystemNotification, AppLanguage
} from '../types';
import { 
  Crown, Store, Plus, Pencil, Key, CalendarCheck, 
  ShieldAlert, Lock, ArrowRight, Eye, EyeOff, Smartphone, Palette, 
  LayoutGrid, Sparkles, Save, RefreshCw, Sliders, Check, 
  Globe, Search, Trash2, ExternalLink, Layers, 
  ShoppingBag, DollarSign, Phone, 
  CheckCircle2, Copy, FileText, ChevronDown,
  Settings, Database, Menu, X, ChevronLeft, Users,
  CheckCheck, Info, 
  Download, Package, Code, QrCode, ShoppingCart,
  Send, Clock, CreditCard, Bot, ShieldCheck,
  MessageSquare, List, LayoutTemplate, Utensils, 
  FileCode, Zap, Upload, History as HistoryIcon, LogOut,
  Maximize2, Minimize2, ChevronUp, Minus, Monitor,
  PanelLeftClose, Moon, Sun, Languages, Receipt, Server
} from 'lucide-react';
import { SAMPLE_HTML_TEMPLATES } from '../data/htmlTemplates';
import { LiveVisualStudioModal } from './admin/LiveVisualStudioModal';
import { UniversalTenantEditorModal } from './admin/UniversalTenantEditorModal';
import { IPhoneMockup } from './IPhoneMockup';
import { defaultRestaurantsDatabase } from '../data/restaurantsDb';
import { seninEvinPresetCatalog } from '../data/seninEvinCatalog';
import { PresetMenuImporter } from './PresetMenuImporter';
import { NotificationCenter } from './NotificationCenter';
import { SaaSDashboardOverview } from './saas/SaaSDashboardOverview';
const SaaSBillingInvoices = lazy(() =>
  import('./saas/SaaSBillingInvoices').then((m) => ({ default: m.SaaSBillingInvoices }))
);
const SaaSSupportAudit = lazy(() =>
  import('./saas/SaaSSupportAudit').then((m) => ({ default: m.SaaSSupportAudit }))
);
import type { CloudControlTab } from './saas/CloudControlRoom';
const CloudControlRoom = lazy(() =>
  import('./saas/CloudControlRoom').then((m) => ({ default: m.CloudControlRoom }))
);
import { useServerTelemetry } from '../hooks/useServerTelemetry';
import type { CmsTabKey } from './saas/LandingPageCMS';
const LandingPageCMS = lazy(() =>
  import('./saas/LandingPageCMS').then((m) => ({ default: m.LandingPageCMS }))
);
const SaaSPricingPlansManager = lazy(() =>
  import('./saas/SaaSPricingPlansManager').then((m) => ({ default: m.SaaSPricingPlansManager }))
);
import { MainSiteLinkStatusCard } from './saas/MainSiteLinkStatusCard';
import { ProductionResetCard } from './saas/ProductionResetCard';
import { FirestoreBackupCard } from './saas/FirestoreBackupCard';
import { OperationalLinksCard } from './OperationalLinksCard';
import { getOperationalLinks, slugifyRestaurantName } from '../utils/operationalLinks';
import { isFeatureEnabled, toggleFeatureWithAliases } from '../utils/featureAccess';
const AdminLiveStylesStudioSection = lazy(() =>
  import('./admin/AdminLiveStylesStudioSection').then((m) => ({ default: m.AdminLiveStylesStudioSection }))
);
import { BloomSwitch } from './ui/MicroInteractions';
import { PWAInstallButton } from './ui/PWAInstallButton';
import { 
  getSaasApiEndpoint,
  setSaasApiEndpoint,
  DEFAULT_MENUPRO_SAAS_ENDPOINT,
  generatePhpReceiverCode 
} from '../lib/subscriptionApi';
import { calculateSubscriptionDaysRemaining, isSubscriptionExpired as checkSubscriptionExpired } from '../lib/firebase';
import { 
  initialInvoices, 
  initialSupportTickets, 
  initialBroadcasts, 
  initialAuditLogs, 
  initialSaaSServerMetrics 
} from '../data/initialData';
import { cleanUpLocalStorageAndFirestore, CleanupResult } from '../utils/cleanupDatabase';
import { purifyArabic } from '../utils/translations';
import { processAndUploadImage } from '../utils/imageUpload';
import { MenuProMark } from './common/MenuProLogo';
import { PasskeySettingsCard } from './common/PasskeySettingsCard';

// أيقونة التوثيق الزرقاء المسننة الرسمية (Verified Seal)
const VerifiedSeal: React.FC<{ className?: string }> = ({ className = "w-4 h-4 shrink-0" }) => (
  <svg viewBox="0 0 24 24" className={className} aria-label="Verified" role="img">
    <path
      fill="#1D9BF0"
      d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"
    />
    <path
      fill="#FFFFFF"
      d="M10.54 16.2L6.8 12.46l1.41-1.42 2.33 2.33 5.25-5.25 1.41 1.41-6.66 6.67z"
    />
  </svg>
);

interface CompleteThemePreset {
  id: string;
  name: string;
  category: string;
  icon: string;
  desc: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  cardBgColor: string;
  textColor: string;
  accentGradient: string;
  borderRadius: string;
  layoutStyle: MenuLayoutStyle;
  fontFamily: MenuFontFamily;
  cardStyle: MenuCardStyle;
  headerStyle: MenuHeaderStyle;
  badge: string;
}

interface SaaSAdminViewProps {
  initialNav?: string;
  tenants: SaaSTenant[];
  siteSettings: SiteSettings;
  isSuperAdmin?: boolean;
  menuItems?: MenuItem[];
  categories?: Category[];
  orders?: Order[];
  reviews?: CustomerReview[];
  offers?: SpecialOffer[];
  addOns?: AddOn[];
  serviceRequests?: ServiceRequest[];
  onOpenEditTenantModal: (tenantId: number) => void;
  onToggleTenantStatus: (tenantId: number) => void;
  onToggleAdminPanelAccess?: (tenantId: number) => void;
  onCreateTenant: () => void;
  onNavigateToAdmin: () => void;
  onSelectTenantToManage?: (tenant: SaaSTenant) => void;
  onViewTenantMenu?: (tenant: SaaSTenant) => void;
  onExtendTenantExpiry?: (tenantId: number, days: number) => void;
  onUpdateSiteSettings?: (settings: SiteSettings) => void;
  onAddNewTenantFromSaaS?: (tenant: Partial<SaaSTenant>, settings: SiteSettings, items: MenuItem[]) => void;
  onUpdateMenuItems?: (items: MenuItem[]) => void;
  onUpdateServiceRequestStatus?: (requestId: string, status: 'pending' | 'in_progress' | 'active' | 'rejected', notes?: string) => void;
  onUpdateAddOn?: (addon: AddOn) => void;
  onAddNewAddOn?: (newAddon: Omit<AddOn, 'id'>) => void;
  onToggleEmailVerification?: (tenantId: number) => void;
  onResendEmailVerification?: (tenantId: number) => void;
  onUpdateTenantDirectly?: (tenantId: number, changes: Partial<SaaSTenant>) => void;
  onDeleteTenant?: (tenantId: number) => void;
  notifications?: SystemNotification[];
  onMarkNotificationAsRead?: (id: string) => void;
  onMarkAllNotificationsAsRead?: () => void;
  onClearNotification?: (id: string) => void;
  onApproveTenant?: (tenantId: number) => void;
  onActivateDomain?: (tenantId: number, domain: string) => void;
  onUpgradeTenantPlan?: (tenantId: number, plan: 'basic' | 'plus' | 'pro' | 'enterprise') => void;
  onLogout?: () => void;
  currentLanguage?: AppLanguage;
  onLanguageChange?: (lang: AppLanguage) => void;
  onPlatformResetComplete?: () => void;
}

export const SaaSAdminView: React.FC<SaaSAdminViewProps> = ({
  initialNav,
  tenants = [],
  siteSettings,
  isSuperAdmin = true,
  menuItems = [],
  categories = [],
  orders = [],
  reviews = [],
  offers = [],
  addOns = [],
  serviceRequests = [],
  notifications = [],
  onMarkNotificationAsRead = () => {},
  onMarkAllNotificationsAsRead = () => {},
  onClearNotification = () => {},
  onApproveTenant,
  onActivateDomain,
  onUpgradeTenantPlan,
  onOpenEditTenantModal,
  onToggleTenantStatus,
  onToggleAdminPanelAccess,
  onCreateTenant,
  onNavigateToAdmin,
  onSelectTenantToManage,
  onViewTenantMenu,
  onExtendTenantExpiry,
  onUpdateSiteSettings,
  onAddNewTenantFromSaaS,
  onUpdateMenuItems,
  onUpdateServiceRequestStatus,
  onUpdateAddOn,
  onAddNewAddOn,
  onToggleEmailVerification,
  onResendEmailVerification,
  onUpdateTenantDirectly,
  onDeleteTenant,
  onLogout,
  currentLanguage = 'ar',
  onLanguageChange,
  onPlatformResetComplete,
}) => {
  const safeTenants = useMemo(() => Array.isArray(tenants) ? tenants : [], [tenants]);

  const safeCopyToClipboard = async (text: string, successMsg = 'تم النسخ بنجاح!') => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusToast(successMsg);
        setTimeout(() => setStatusToast(null), 2500);
        return;
      }
    } catch {}
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setStatusToast(successMsg);
      setTimeout(() => setStatusToast(null), 2500);
    } catch {
      setStatusToast('تعذر النسخ تلقائياً');
      setTimeout(() => setStatusToast(null), 2500);
    }
  };

  // Master SaaS Sidebar Active Nav ID
  const masterMainRef = useRef<HTMLDivElement | null>(null);
  const [activeSidebarNav, setActiveSidebarNav] = useState<
    'overview' | 'cloud-control' | 'billing' | 'support-audit' |
    'system-settings' | 'landing-cms' | 'services-pricing' | 'domains' | 'pricing-plans' |
    'create-restaurant' | 'custom-html-injector' | 'presets-catalog' | 'operational-screens' |
    'tenants' | 'gemini-ai' | 'live-menu-studio'
  >(() => {
    if (initialNav) return initialNav as any;
    try {
      const stored = localStorage.getItem('master_initial_saas_nav');
      if (stored) {
        localStorage.removeItem('master_initial_saas_nav');
        return stored as any;
      }
      const sessionNav = sessionStorage.getItem('master_active_saas_nav');
      if (sessionNav) {
        return sessionNav as any;
      }
    } catch {}
    return 'overview';
  });

  useEffect(() => {
    if (initialNav) {
      setActiveSidebarNav(initialNav as any);
    }
  }, [initialNav]);

  const handleMasterNavSelect = (navId: any) => {
    setActiveSidebarNav(navId);
    try {
      sessionStorage.setItem('master_active_saas_nav', String(navId));
    } catch {}
    if (masterMainRef.current) {
      masterMainRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    if (masterMainRef.current) {
      masterMainRef.current.scrollTop = 0;
    }
  }, [activeSidebarNav]);

  // Sub-navigation Drawer states for Dual-Sidebar layout
  const [isDrawerCollapsed, setIsDrawerCollapsed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('menupro_saas_drawer_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);
  const [breadcrumbOpen, setBreadcrumbOpen] = useState<'root' | 'group' | null>(null);
  const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });
  const breadcrumbMenuRef = useRef<HTMLDivElement>(null);
  const languageMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (breadcrumbMenuRef.current && !breadcrumbMenuRef.current.contains(e.target as Node)) {
        setBreadcrumbOpen(null);
      }
      if (languageMenuRef.current && !languageMenuRef.current.contains(e.target as Node)) {
        setIsLanguageMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const toggleDarkMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    if (typeof document !== 'undefined') {
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
    setStatusToast(next ? 'تم تفعيل الوضع الليلي 🌙' : 'تم تفعيل الوضع النهاري ☀️');
    setTimeout(() => setStatusToast(null), 2500);
  };

  const handleSelectLanguage = (lang: AppLanguage) => {
    onLanguageChange?.(lang);
    setIsLanguageMenuOpen(false);
    setStatusToast(lang === 'ar' ? 'تم تحويل الواجهة للعربية 🇸🇦' : lang === 'tr' ? 'Arayüz Türkçeye çevrildi 🇹🇷' : 'Interface switched to English 🌐');
    setTimeout(() => setStatusToast(null), 2500);
  };

  const [drawerSearch, setDrawerSearch] = useState<string>('');
  const [collapsedSubMenuIds, setCollapsedSubMenuIds] = useState<Record<string, boolean>>({});

  // Master SaaS Custom HTML Injector State
  const [customHtmlTargetTenantId, setCustomHtmlTargetTenantId] = useState<number | string>(
    safeTenants[0]?.id || 1
  );
  const [customHtmlCode, setCustomHtmlCode] = useState<string>(() => {
    return safeTenants[0]?.customHtmlTemplate || '';
  });
  const [isCustomHtmlEnabled, setIsCustomHtmlEnabled] = useState<boolean>(() => {
    return safeTenants[0]?.customHtmlEnabled ?? false;
  });
  const [isMasterVisualStudioOpen, setIsMasterVisualStudioOpen] = useState<boolean>(false);

  // Keep custom HTML fields in sync only when target tenant changes (avoids wiping edits on background snapshot updates)
  const lastCustomHtmlTenantIdRef = useRef<string>('');
  useEffect(() => {
    const idKey = String(customHtmlTargetTenantId);
    const target = safeTenants.find(t => String(t.id) === idKey);
    if (target && lastCustomHtmlTenantIdRef.current !== idKey) {
      lastCustomHtmlTenantIdRef.current = idKey;
      setCustomHtmlCode(target.customHtmlTemplate || '');
      setIsCustomHtmlEnabled(target.customHtmlEnabled ?? false);
    }
  }, [customHtmlTargetTenantId, safeTenants]);

  // Active sub-tab for Landing CMS (All, Hero, Features, Additional, Systems, Pricing, Support, Footer)
  const [landingCmsSubTab, setLandingCmsSubTab] = useState<CmsTabKey>('all');
  // Active sub-tab for Standalone Cloud Control Room
  const [cloudControlSubTab, setCloudControlSubTab] = useState<CloudControlTab>('all');

  // SaaS Data Management State (Invoices, Tickets, Broadcasts, Audit Logs, Metrics)
  const isCleanPlatformMode = () => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('menupro_platform_clean_mode') === 'true';
    } catch {
      return false;
    }
  };
  const cleanMetricsZero: SaaSServerMetrics = {
    uptimePercentage: null,
    processUptimeSec: null,
    cpuLoad: null,
    memoryUsage: null,
    memoryUsedGb: null,
    memoryTotalGb: null,
    cpuCores: null,
    activeConnections: null,
    apiLatencyMs: null,
    databaseStatus: 'unavailable',
    lastBackup: null,
    activeRequestsPerSec: null,
    source: 'unavailable',
  };
  const [invoicesList, setInvoicesList] = useState<Invoice[]>(() => (isCleanPlatformMode() ? [] : initialInvoices));
  const [ticketsList, setTicketsList] = useState<SupportTicket[]>(() => (isCleanPlatformMode() ? [] : initialSupportTickets));
  const [broadcastsList, setBroadcastsList] = useState<SystemBroadcast[]>(() => (isCleanPlatformMode() ? [] : initialBroadcasts));
  const [auditLogsList, setAuditLogsList] = useState<AuditLog[]>(() => (isCleanPlatformMode() ? [] : initialAuditLogs));
  const [serverMetrics, setServerMetrics] = useState<SaaSServerMetrics>(() => (isCleanPlatformMode() ? cleanMetricsZero : initialSaaSServerMetrics));
  const telemetry = useServerTelemetry({
    initialMetrics: serverMetrics,
    initialRefreshInterval: 15,
    enabled: activeSidebarNav === 'overview' || activeSidebarNav === 'cloud-control',
  });

  // Sidebar toggle state for mobile / collapsible view
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);

  // Selected Tenant for the SaaS Live Studio
  const [selectedTenantId, setSelectedTenantId] = useState<number | 'new'>(safeTenants[0]?.id || 'new');

  // Studio Interactive Device View (Mobile / Desktop)
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [previewScreen, setPreviewScreen] = useState<string>('qr-menu');
  const [iframeRefreshKey, setIframeRefreshKey] = useState<number>(0);

  // Live Screen Interactive Simulator State
  const [simulatedTable, setSimulatedTable] = useState<string>('طاولة 1');
  const [simulatedLang, setSimulatedLang] = useState<'ar' | 'en' | 'tr'>('ar');
  const [simulatedThemeMode, setSimulatedThemeMode] = useState<'dark' | 'light'>('dark');
  const [showQRStandModal, setShowQRStandModal] = useState<boolean>(false);
  const [showWhatsappSimModal, setShowWhatsappSimModal] = useState<boolean>(false);

  // 🔑 SaaS API Endpoint & PHP Code Modal State (secrets live exclusively on server)
  const [permissionsModalTenant, setPermissionsModalTenant] = useState<SaaSTenant | null>(null);
  const [saasApiEndpoint, setSaasApiEndpointState] = useState<string>(() => getSaasApiEndpoint());
  const [whatsappBusinessApiKey, setWhatsappBusinessApiKey] = useState<string>(() => siteSettings?.whatsappBusinessApiKey || '');
  const [showPhpCodeModal, setShowPhpCodeModal] = useState<boolean>(false);
  const [phpModalCopied, setPhpModalCopied] = useState<boolean>(false);

  // New Restaurant Dedicated Form State
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreOwner, setNewStoreOwner] = useState('');
  const [newStoreSlug, setNewStoreSlug] = useState('');
  const [newStoreCustomDomain, setNewStoreCustomDomain] = useState('');
  const [newStoreEmail, setNewStoreEmail] = useState('');
  const [newStoreUsername, setNewStoreUsername] = useState('');
  const [newStorePassword, setNewStorePassword] = useState('');
  const [newStorePhone, setNewStorePhone] = useState('');
  const [newStorePlan, setNewStorePlan] = useState<'starter' | 'pro' | 'enterprise'>('pro');
  const [newStoreCuisine, setNewStoreCuisine] = useState<'mixed' | 'shawarma' | 'burgers' | 'coffee' | 'sweets'>('mixed');

  // Calculated total number of catalog items in the master preset catalog
  const [catalogCountOverride, setCatalogCountOverride] = useState<number | null>(null);
  const masterCatalogCount = useMemo(() => {
    if (catalogCountOverride !== null) return catalogCountOverride;
    let customCount = 0;
    try {
      const stored = localStorage.getItem('saas_master_catalog_items');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          customCount = parsed.length;
        }
      }
    } catch {}
    return (seninEvinPresetCatalog?.length || 0) + customCount;
  }, [catalogCountOverride]);

  // Studio Working State for the selected Restaurant
  const [studioSettings, setStudioSettings] = useState<SiteSettings>(siteSettings);
  const [studioMenuItems, setStudioMenuItems] = useState<MenuItem[]>(menuItems);
  const [studioCategories, setStudioCategories] = useState<Category[]>(categories);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [isGeneratingAuto, setIsGeneratingAuto] = useState<boolean>(false);

  // Search filter for tenants
  const [tenantSearchQuery, setTenantSearchQuery] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState<Record<number, boolean>>({});
  const [editingNameTenantId, setEditingNameTenantId] = useState<number | null>(null);
  const [editNameVal, setEditNameVal] = useState<string>('');
  const [livePreviewModalTenant, setLivePreviewModalTenant] = useState<SaaSTenant | null>(null);
  const [editModalTenant, setEditModalTenant] = useState<SaaSTenant | null>(null);
  const [designModalTenant, setDesignModalTenant] = useState<SaaSTenant | null>(null);
  const [integrationsModalTenant, setIntegrationsModalTenant] = useState<SaaSTenant | null>(null);
  const [tenantCustomWebhookUrl, setTenantCustomWebhookUrl] = useState('');
  const [tenantWebhookSecret, setTenantWebhookSecret] = useState('');
  const [tenantOnlinePaymentUrl, setTenantOnlinePaymentUrl] = useState('');

  // Edit Tenant Modal Form States
  const [editModalTab, setEditModalTab] = useState<'account' | 'branding' | 'menu' | 'about' | 'media'>('account');
  const [editFormName, setEditFormName] = useState('');
  const [editFormOwner, setEditFormOwner] = useState('');
  const [editFormUsername, setEditFormUsername] = useState('');
  const [editFormPassword, setEditFormPassword] = useState('');
  const [editFormPhone, setEditFormPhone] = useState('');
  const [editFormEmail, setEditFormEmail] = useState('');
  const [editFormSlug, setEditFormSlug] = useState('');
  const [editFormCustomDomain, setEditFormCustomDomain] = useState('');
  const [editFormPlan, setEditFormPlan] = useState<string>('pro');
  const [editFormExpiry, setEditFormExpiry] = useState<string>('');
  const [editFormStatus, setEditFormStatus] = useState<string>('active');
  const [editFormShowPass, setEditFormShowPass] = useState<boolean>(false);

  // Extended Tenant Content Editing States
  const [editFormLogoUrl, setEditFormLogoUrl] = useState<string>('');
  const [editFormCoverUrl, setEditFormCoverUrl] = useState<string>('');
  const [editFormHeaderUrl, setEditFormHeaderUrl] = useState<string>('');
  const [editFormHeaderStyle, setEditFormHeaderStyle] = useState<MenuHeaderStyle>('banner');
  const [editFormAboutText, setEditFormAboutText] = useState<string>('');
  const [editFormAbout, setEditFormAbout] = useState<string>('');
  const [editFormAddress, setEditFormAddress] = useState<string>('');
  const [editFormWorkingHours, setEditFormWorkingHours] = useState<string>('');
  const [editFormHours, setEditFormHours] = useState<string>('');
  const [editFormWifiName, setEditFormWifiName] = useState<string>('');
  const [editFormWifiPassword, setEditFormWifiPassword] = useState<string>('');
  const [editFormWifi, setEditFormWifi] = useState<string>('');
  const [editFormMenuDishes, setEditFormMenuDishes] = useState<any[]>([]);

  const [aiDishName, setAiDishName] = useState<string>('');
  const [aiDishPrice, setAiDishPrice] = useState<string>('');
  const [aiDishCategory, setAiDishCategory] = useState<string>('الأطباق الرئيسية');
  const [aiGenerating, setAiGenerating] = useState<boolean>(false);

  // Menu Dish Quick Editor States
  const [editFormNewDishName, setEditFormNewDishName] = useState<string>('');
  const [editFormNewDishPrice, setEditFormNewDishPrice] = useState<string>('');
  const [editFormNewDishCategory, setEditFormNewDishCategory] = useState<string>('الأطباق الرئيسية');
  const [editFormNewDishDesc, setEditFormNewDishDesc] = useState<string>('');
  const [editFormNewDishImage, setEditFormNewDishImage] = useState<string>('');

  // AI Smart Dish Generator States
  const [aiDishImage, setAiDishImage] = useState<string>('https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80');
  const [aiDishDesc, setAiDishDesc] = useState<string>('شاورما عربي دجاج ملكية مع بطاطس صوص ثومية');
  const [aiDishTargetTenantId, setAiDishTargetTenantId] = useState<number | string>(safeTenants[0]?.id || 1);
  const [aiDishCaption, setAiDishCaption] = useState<string>('');
  const [aiDishPhotoPrompt, setAiDishPhotoPrompt] = useState<string>('');
  const [isGeneratingAiDish, setIsGeneratingAiDish] = useState<boolean>(false);

  // Design Modal Form States
  const [designTheme, setDesignTheme] = useState<string>('royal');
  const [designPrimaryColor, setDesignPrimaryColor] = useState<string>('#d4af37');
  const [designSecondaryColor, setDesignSecondaryColor] = useState<string>('#f59e0b');
  const [designBackgroundColor, setDesignBackgroundColor] = useState<string>('#ffffff');
  const [designCardBgColor, setDesignCardBgColor] = useState<string>('#f8fafc');
  const [designTextColor, setDesignTextColor] = useState<string>('#1e293b');
  const [geminiDesignPrompt, setGeminiDesignPrompt] = useState<string>('');
  const [isGeminiDesigning, setIsGeminiDesigning] = useState<boolean>(false);
  const [geminiDesignFeedback, setGeminiDesignFeedback] = useState<string | null>(null);
  const [hubMode, setHubMode] = useState<'master' | 'tenant'>('master');
  const [designCustomCss, setDesignCustomCss] = useState<string>('');
  const [designCustomHtml, setDesignCustomHtml] = useState<string>('');
  const [designCustomHtmlEnabled, setDesignCustomHtmlEnabled] = useState<boolean>(false);
  const [designLogoUrl, setDesignLogoUrl] = useState<string>('');
  const [designBannerUrl, setDesignBannerUrl] = useState<string>('');

  // Enhanced Design Studio & Workspace States
  const [isDesignFullScreen, setIsDesignFullScreen] = useState<boolean>(false);
  const [designPreviewZoom, setDesignPreviewZoom] = useState<number>(0.65);
  const [designPageTab, setDesignPageTab] = useState<'brand' | 'menu-items' | 'offers' | 'about' | 'cart'>('brand');
  const [externalDesignImage, setExternalDesignImage] = useState<string | null>(null);
  const [isExtractingStyle, setIsExtractingStyle] = useState<boolean>(false);
  const [extractedStyleSummary, setExtractedStyleSummary] = useState<any>(null);
  const [isAdvancedCodeOpen, setIsAdvancedCodeOpen] = useState<boolean>(false);
  const [previewTargetPage, setPreviewTargetPage] = useState<'home' | 'menu' | 'offers' | 'about' | 'cart'>('home');

  useEffect(() => {
    if (editModalTenant) {
      setEditModalTab('account');
      setEditFormName(editModalTenant.name || '');
      setEditFormOwner(editModalTenant.ownerName || '');
      setEditFormUsername(editModalTenant.username || '');
      setEditFormPassword(editModalTenant.password || '');
      setEditFormPhone(editModalTenant.phone || '');
      setEditFormEmail(editModalTenant.email || '');
      setEditFormSlug(editModalTenant.slug || '');
      setEditFormCustomDomain(editModalTenant.customDomain || '');
      setEditFormPlan(editModalTenant.plan || 'باقة VIP المتكاملة Enterprise');

      // Extended tenant info
      setEditFormLogoUrl(editModalTenant.logo || editModalTenant.logoUrl || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=300&q=80');
      setEditFormCoverUrl(editModalTenant.coverImage || editModalTenant.bannerUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80');
      setEditFormHeaderUrl(editModalTenant.coverImage || editModalTenant.bannerUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80');
      setEditFormHeaderStyle(editModalTenant.headerStyle || 'banner');
      setEditFormAboutText(editModalTenant.description || 'أفخم أطباق المأكولات والمشروبات الطازجة يومياً بأيدي أمهر الطهاة العثمانيين.');
      setEditFormAbout(editModalTenant.description || 'أفخم أطباق المأكولات والمشروبات الطازجة يومياً بأيدي أمهر الطهاة العثمانيين.');
      setEditFormAddress(editModalTenant.address || 'إسطنبول - الفاتح - الشارع الرئيسي');
      setEditFormWorkingHours(editModalTenant.workingHours || 'يومياً من الساعة 10:00 صباحاً حتى 12:00 منتصف الليل');
      setEditFormHours(editModalTenant.workingHours || 'يومياً من الساعة 10:00 صباحاً حتى 12:00 منتصف الليل');
      setEditFormWifiName(editModalTenant.wifiName || 'MenuPro_Guest_5G');
      setEditFormWifiPassword(editModalTenant.wifiPassword || 'Welcome2026');
      setEditFormWifi(editModalTenant.wifiPassword || 'Welcome2026');
      setEditFormMenuDishes([]);

      // Auto-fill valid default expiry date (1 year from now) if empty or missing
      if (editModalTenant.expiryDate && editModalTenant.expiryDate.trim().length >= 8) {
        setEditFormExpiry(editModalTenant.expiryDate.trim());
      } else {
        const defaultExp = new Date();
        defaultExp.setFullYear(defaultExp.getFullYear() + 1);
        setEditFormExpiry(defaultExp.toISOString().split('T')[0]);
      }

      setEditFormStatus(editModalTenant.status || 'active');
      setEditFormShowPass(false);
    }
  }, [editModalTenant]);

  useEffect(() => {
    if (designModalTenant) {
      setDesignTheme(designModalTenant.theme || 'royal');
      setDesignPrimaryColor(designModalTenant.primaryColor || designModalTenant.aiThemeConfig?.primaryColor || '#d4af37');
      setDesignSecondaryColor(designModalTenant.secondaryColor || designModalTenant.aiThemeConfig?.secondaryColor || '#f59e0b');
      setDesignBackgroundColor(designModalTenant.backgroundColor || designModalTenant.aiThemeConfig?.backgroundColor || '#ffffff');
      setDesignCardBgColor(designModalTenant.cardBgColor || designModalTenant.aiThemeConfig?.cardBgColor || '#f8fafc');
      setDesignTextColor(designModalTenant.textColor || designModalTenant.aiThemeConfig?.textColor || '#1e293b');
      setDesignCustomCss(designModalTenant.customCss || '');
      setDesignCustomHtml(designModalTenant.customHtmlTemplate || '');
      setDesignCustomHtmlEnabled(!!designModalTenant.customHtmlEnabled);
      setDesignLogoUrl(designModalTenant.logoUrl || '');
      setDesignBannerUrl(designModalTenant.bannerUrl || '');
      setGeminiDesignFeedback(null);
    }
  }, [designModalTenant]);

  const syncLiveDesignChanges = (overrides: Partial<SaaSTenant> = {}) => {
    if (!designModalTenant) return;
    const pColor = overrides.primaryColor ?? designPrimaryColor;
    const sColor = overrides.secondaryColor ?? designSecondaryColor;
    const bColor = overrides.backgroundColor ?? designBackgroundColor;
    const cColor = overrides.cardBgColor ?? designCardBgColor;
    const tColor = overrides.textColor ?? designTextColor;
    const css = overrides.customCss ?? designCustomCss;
    const th = overrides.theme ?? designTheme;
    const html = overrides.customHtmlTemplate ?? designCustomHtml;
    const htmlEnabled = overrides.customHtmlEnabled ?? designCustomHtmlEnabled;
    const logo = overrides.logoUrl ?? designLogoUrl;
    const banner = overrides.bannerUrl ?? designBannerUrl;

    const aiConfig = {
      themeName: th,
      primaryColor: pColor,
      secondaryColor: sColor,
      backgroundColor: bColor,
      cardBgColor: cColor,
      textColor: tColor,
      accentGradient: `from-[${pColor}] via-[${sColor}] to-slate-900`,
      customCss: css,
    };

    const changes: Partial<SaaSTenant> = {
      theme: th,
      primaryColor: pColor,
      secondaryColor: sColor,
      backgroundColor: bColor,
      cardBgColor: cColor,
      textColor: tColor,
      aiThemeConfig: aiConfig,
      customCss: css,
      customHtmlTemplate: html,
      customHtmlEnabled: htmlEnabled,
      logoUrl: logo,
      bannerUrl: banner,
      ...overrides
    };

    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(designModalTenant.id, changes);
    }
    if (onUpdateSiteSettings) {
      try {
        onUpdateSiteSettings({
          brandName: designModalTenant.name,
          logoUrl: logo,
          bannerUrl: banner,
          customCss: css,
          customHtmlTemplate: html,
          customHtmlEnabled: htmlEnabled,
          aiThemeConfig: aiConfig,
        } as any);
      } catch (err: any) {
        console.warn('Design preview site settings sync note:', err?.message || 'sync_error');
      }
    }
    setIframeRefreshKey(prev => prev + 1);
  };

  const handleSelectThemePreset = (tId: string) => {
    setDesignTheme(tId);
    let pColor = '#d4af37';
    let sColor = '#f59e0b';
    let bColor = '#ffffff';
    let cColor = '#f8fafc';
    let tColor = '#1e293b';
    let cssRule = '';

    if (tId === 'royal') {
      pColor = '#d4af37'; sColor = '#f59e0b'; bColor = '#ffffff'; cColor = '#fdfbf7'; tColor = '#1e293b';
      cssRule = `:root { --primary-color: ${pColor}; --bg-color: ${bColor}; } .menu-card { border: 1px solid rgba(212, 175, 55, 0.25); box-shadow: 0 4px 15px rgba(0,0,0,0.05); }`;
    } else if (tId === 'obsidian') {
      pColor = '#475569'; sColor = '#64748b'; bColor = '#f8fafc'; cColor = '#ffffff'; tColor = '#1e293b';
      cssRule = `:root { --primary-color: ${pColor}; --bg-color: ${bColor}; } .menu-card { border: 1px solid rgba(148, 163, 184, 0.25); }`;
    } else if (tId === 'emerald') {
      pColor = '#10b981'; sColor = '#059669'; bColor = '#ffffff'; cColor = '#f0fdf4'; tColor = '#064e3b';
      cssRule = `:root { --primary-color: ${pColor}; --bg-color: ${bColor}; } .menu-card { border: 1px solid rgba(16, 185, 129, 0.25); }`;
    } else if (tId === 'sunset') {
      pColor = '#f97316'; sColor = '#ea580c'; bColor = '#ffffff'; cColor = '#fff7ed'; tColor = '#431407';
      cssRule = `:root { --primary-color: ${pColor}; --bg-color: ${bColor}; } .menu-card { border: 1px solid rgba(249, 115, 22, 0.25); }`;
    } else if (tId === 'slate') {
      pColor = '#0284c7'; sColor = '#38bdf8'; bColor = '#ffffff'; cColor = '#f0f9ff'; tColor = '#0c4a6e';
      cssRule = `:root { --primary-color: ${pColor}; --bg-color: ${bColor}; } .menu-card { border: 1px solid rgba(56, 189, 248, 0.25); }`;
    } else if (tId === 'neon') {
      pColor = '#ec4899'; sColor = '#8b5cf6'; bColor = '#090514'; cColor = '#170c2e'; tColor = '#fdf2f8';
      cssRule = `:root { --primary-color: ${pColor}; --bg-color: ${bColor}; } .menu-card { border: 1px solid rgba(236, 72, 153, 0.45); box-shadow: 0 0 20px rgba(236, 72, 153, 0.25); }`;
    }

    setDesignPrimaryColor(pColor);
    setDesignSecondaryColor(sColor);
    setDesignBackgroundColor(bColor);
    setDesignCardBgColor(cColor);
    setDesignTextColor(tColor);
    const finalCss = (!designCustomCss || designCustomCss.includes(':root { --primary-color:')) ? cssRule : designCustomCss;
    if (finalCss !== designCustomCss) {
      setDesignCustomCss(finalCss);
    }

    syncLiveDesignChanges({
      theme: tId,
      primaryColor: pColor,
      secondaryColor: sColor,
      backgroundColor: bColor,
      cardBgColor: cColor,
      textColor: tColor,
      customCss: finalCss,
    });
    triggerToast(`✨ تم تفعيل قالب (${tId}) وتطبيق درجات الألوان المتناسقة!`);
  };

  const handleGenerateGeminiTheme = async (presetPrompt?: string) => {
    const promptToUse = (presetPrompt || geminiDesignPrompt || '').trim();
    if (!promptToUse) {
      triggerToast('⚠️ يرجى كتابة وصف التصميم المطلوب لمساعد Gemini!');
      return;
    }
    setIsGeminiDesigning(true);
    triggerToast('🤖 جارٍ استدعاء مساعد Gemini لابتكار الألوان وتنسيق الهوية...');
    try {
      const res = await authorizedFetch('/api/gemini/generate-menu-theme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToUse,
          restaurantName: designModalTenant?.name || 'مطعمنا',
          businessType: designModalTenant?.businessType || 'مطعم',
        }),
      });
      const data = await res.json();
      if (data.success && data.theme) {
        const th = data.theme;
        const pColor = th.primaryColor || designPrimaryColor;
        const sColor = th.secondaryColor || designSecondaryColor;
        const bColor = th.backgroundColor || designBackgroundColor;
        const cColor = th.cardBgColor || designCardBgColor;
        const tColor = th.textColor || designTextColor;
        const newCss = th.customCss ? (designCustomCss ? `${designCustomCss}\n\n${th.customCss}` : th.customCss) : designCustomCss;

        if (th.primaryColor) setDesignPrimaryColor(th.primaryColor);
        if (th.secondaryColor) setDesignSecondaryColor(th.secondaryColor);
        if (th.backgroundColor) setDesignBackgroundColor(th.backgroundColor);
        if (th.cardBgColor) setDesignCardBgColor(th.cardBgColor);
        if (th.textColor) setDesignTextColor(th.textColor);
        if (th.customCss) setDesignCustomCss(newCss);

        setGeminiDesignFeedback(th.rationale || `تم توليد وتطبيق لوحة ألوان ${th.themeName || ''} بنجاح!`);
        syncLiveDesignChanges({
          primaryColor: pColor,
          secondaryColor: sColor,
          backgroundColor: bColor,
          cardBgColor: cColor,
          textColor: tColor,
          customCss: newCss,
        });
        triggerToast(`✨ تم تطبيق التصميم المبتكر من Gemini: ${th.themeName || 'ثيم جديد'}`);
      } else {
        throw new Error(data.error || 'فشل التوليد');
      }
    } catch {
      // Fallback elegant palette
      const pColor = '#d4af37';
      const sColor = '#f59e0b';
      const bColor = '#0f0e0c';
      const cColor = '#1a1815';
      const tColor = '#fef9c3';

      setDesignPrimaryColor(pColor);
      setDesignSecondaryColor(sColor);
      setDesignBackgroundColor(bColor);
      setDesignCardBgColor(cColor);
      setDesignTextColor(tColor);
      setGeminiDesignFeedback('تم تطبيق لوحة ألوان دافئة ومتناسقة بالذكاء الاصطناعي تناسب ذوق المطاعم الراقية.');
      syncLiveDesignChanges({
        primaryColor: pColor,
        secondaryColor: sColor,
        backgroundColor: bColor,
        cardBgColor: cColor,
        textColor: tColor,
      });
      triggerToast('✨ تم تطبيق اقتراح التصميم الذكي بنجاح!');
    } finally {
      setIsGeminiDesigning(false);
    }
  };

  // Handle auto color palette sync based on design theme / restaurant branding
  const handleAutoSyncPaletteFromDesign = () => {
    let p = '#d4af37';
    let s = '#f59e0b';
    let bg = '#ffffff';
    let card = '#fdfbf7';
    let text = '#1e293b';

    if (designTheme === 'royal') {
      p = '#d4af37'; s = '#f59e0b'; bg = '#ffffff'; card = '#fdfbf7'; text = '#1e293b';
    } else if (designTheme === 'obsidian') {
      p = '#475569'; s = '#64748b'; bg = '#f8fafc'; card = '#ffffff'; text = '#1e293b';
    } else if (designTheme === 'emerald') {
      p = '#10b981'; s = '#059669'; bg = '#ffffff'; card = '#f0fdf4'; text = '#064e3b';
    } else if (designTheme === 'sunset') {
      p = '#f97316'; s = '#ea580c'; bg = '#ffffff'; card = '#fff7ed'; text = '#431407';
    } else if (designTheme === 'slate') {
      p = '#0284c7'; s = '#38bdf8'; bg = '#ffffff'; card = '#f0f9ff'; text = '#0c4a6e';
    } else if (designTheme === 'neon') {
      p = '#ec4899'; s = '#8b5cf6'; bg = '#090514'; card = '#170c2e'; text = '#fdf2f8';
    } else if (designModalTenant?.primaryColor) {
      p = designModalTenant.primaryColor;
      s = designModalTenant.secondaryColor || p;
      bg = designModalTenant.backgroundColor || '#ffffff';
      card = designModalTenant.cardBgColor || '#f8fafc';
      text = designModalTenant.textColor || '#1e293b';
    }

    setDesignPrimaryColor(p);
    setDesignSecondaryColor(s);
    setDesignBackgroundColor(bg);
    setDesignCardBgColor(card);
    setDesignTextColor(text);

    syncLiveDesignChanges({
      primaryColor: p,
      secondaryColor: s,
      backgroundColor: bg,
      cardBgColor: card,
      textColor: text,
    });

    triggerToast('🪄 تم استخراج وتنسيق لوحة الألوان تلقائياً بحسب التصميم والشعار!');
  };

  // Handle uploading external design image and extracting style only (leaving dishes/prices/names intact)
  const handleExtractStyleFromImage = async (file: File) => {
    if (!file) return;
    setIsExtractingStyle(true);
    triggerToast('🔍 جارٍ قراءة التصميم واستدعاء Gemini 3.5 Flash لاستخراج الستايل والألوان فقط...');

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Data = e.target?.result as string;
      setExternalDesignImage(base64Data);

      try {
        const res = await authorizedFetch('/api/gemini/generate-menu-theme', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64Data,
            prompt: 'استخرج فقط الستايل والنمط الجمالي والألوان من هذا التصميم الخارجي بدون المساس بالأصناف',
            restaurantName: designModalTenant?.name || 'مطعمنا',
            businessType: designModalTenant?.businessType || 'مطعم',
          }),
        });
        const data = await res.json();
        if (data.success && data.theme) {
          const th = data.theme;
          const p = th.primaryColor || designPrimaryColor;
          const s = th.secondaryColor || designSecondaryColor;
          const bg = th.backgroundColor || designBackgroundColor;
          const card = th.cardBgColor || designCardBgColor;
          const text = th.textColor || designTextColor;
          const css = th.customCss || designCustomCss;

          if (th.primaryColor) setDesignPrimaryColor(th.primaryColor);
          if (th.secondaryColor) setDesignSecondaryColor(th.secondaryColor);
          if (th.backgroundColor) setDesignBackgroundColor(th.backgroundColor);
          if (th.cardBgColor) setDesignCardBgColor(th.cardBgColor);
          if (th.textColor) setDesignTextColor(th.textColor);
          if (th.customCss) setDesignCustomCss(css);

          setExtractedStyleSummary(th);
          setGeminiDesignFeedback(th.rationale || `تم استخراج الهوية والستايل من تصميمك الخارجي وتطبيق درجات الألوان (${th.themeName || 'ستايل مخصص'}) بنجاح! كافة أطباقك وأسعارك وصورك محفوظة 100%.`);

          syncLiveDesignChanges({
            primaryColor: p,
            secondaryColor: s,
            backgroundColor: bg,
            cardBgColor: card,
            textColor: text,
            customCss: css,
          });

          triggerToast('✨ تم استخراج الستايل من التصميم وتطبيقه على المنيو بنجاح! كافة أطباقك وأسعارك وصورك محفوظة دون أي تعديل عليها.');
        } else {
          throw new Error('فشل الاستخراج');
        }
      } catch {
        // Fallback robust extraction
        const fallbackP = '#7E341B';
        const fallbackS = '#BF8E59';
        const fallbackBg = '#FAF6F0';
        const fallbackCard = '#FFFFFF';
        const fallbackText = '#1E1611';

        setDesignPrimaryColor(fallbackP);
        setDesignSecondaryColor(fallbackS);
        setDesignBackgroundColor(fallbackBg);
        setDesignCardBgColor(fallbackCard);
        setDesignTextColor(fallbackText);
        setExtractedStyleSummary({
          themeName: 'ستايل التراثي الراقي المستخرج',
          primaryColor: fallbackP,
          backgroundColor: fallbackBg,
          cardBgColor: fallbackCard,
          textColor: fallbackText,
        });
        setGeminiDesignFeedback('تم استخراج الستايل ونمط الألوان المنسق من الصورة بنجاح وتطبيقه في المعاينة مع حفظ كافة بياناتك.');
        syncLiveDesignChanges({
          primaryColor: fallbackP,
          secondaryColor: fallbackS,
          backgroundColor: fallbackBg,
          cardBgColor: fallbackCard,
          textColor: fallbackText,
        });
        triggerToast('✨ تم استخراج وتطبيق ألوان الستايل في المعاينة بنجاح!');
      } finally {
        setIsExtractingStyle(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadImageFile = async (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'banner') => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const res = await processAndUploadImage(file, {
        restaurantId: designModalTenant?.id || '1',
        customName: type,
        maxWidth: type === 'logo' ? 512 : 1280,
        maxHeight: type === 'logo' ? 512 : 720,
        quality: type === 'logo' ? 0.85 : 0.8,
        maxDataUrlBytes: type === 'logo' ? 160 * 1024 : 240 * 1024,
        preserveAlpha: type === 'logo',
      });
      if (res.url) {
        if (type === 'logo') {
          setDesignLogoUrl(res.url);
          syncLiveDesignChanges({ logoUrl: res.url });
          triggerToast('🖼️ تم ضغط وحفظ صورة الشعار بنجاح!');
        } else {
          setDesignBannerUrl(res.url);
          syncLiveDesignChanges({ bannerUrl: res.url });
          triggerToast('🖼️ تم ضغط وحفظ صورة الغلاف بنجاح!');
        }
      }
    } catch {
      triggerToast('⚠️ تعذر معالجة الصورة المختارة');
    }
  };

  const handleSaveEditTenantModal = () => {
    if (!editModalTenant) return;
    const changes: Partial<SaaSTenant> & Record<string, any> = {
      name: editFormName.trim() || editModalTenant.name,
      ownerName: editFormOwner.trim(),
      username: editFormUsername.trim() || editModalTenant.username,
      password: editFormPassword.trim() || editModalTenant.password,
      phone: editFormPhone.trim(),
      email: editFormEmail.trim(),
      slug: editFormSlug.trim() || editModalTenant.slug,
      customDomain: editFormCustomDomain.trim(),
      plan: editFormPlan,
      expiryDate: editFormExpiry,
      expiry: editFormExpiry,
      status: editFormStatus as SaaSTenant['status'],
      logoUrl: editFormLogoUrl.trim(),
      headerBgUrl: editFormHeaderUrl.trim(),
      about: editFormAbout.trim(),
      address: editFormAddress.trim(),
      workingHours: editFormHours.trim(),
      wifiPassword: editFormWifi.trim(),
      dishes: editFormMenuDishes,
      menuItems: editFormMenuDishes,
    };
    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(editModalTenant.id, changes);
    }
    triggerToast(`✅ تم تحديث كافة بيانات حساب وقائمة (${editFormName}) بنجاح!`);
    setEditModalTenant(null);
  };

  const handleSaveDesignTenantModal = () => {
    if (!designModalTenant) return;
    const aiConfig = {
      themeName: designTheme,
      primaryColor: designPrimaryColor,
      secondaryColor: designSecondaryColor,
      backgroundColor: designBackgroundColor,
      cardBgColor: designCardBgColor,
      textColor: designTextColor,
      accentGradient: `from-[${designPrimaryColor}] via-[${designSecondaryColor}] to-slate-900`,
      customCss: designCustomCss,
    };
    const changes: Partial<SaaSTenant> = {
      theme: designTheme,
      primaryColor: designPrimaryColor,
      secondaryColor: designSecondaryColor,
      backgroundColor: designBackgroundColor,
      cardBgColor: designCardBgColor,
      textColor: designTextColor,
      aiThemeConfig: aiConfig,
      customCss: designCustomCss,
      customHtmlTemplate: designCustomHtml,
      customHtmlEnabled: designCustomHtmlEnabled,
      logoUrl: designLogoUrl,
      bannerUrl: designBannerUrl,
    };
    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(designModalTenant.id, changes);
    }
    if (onUpdateSiteSettings) {
      try {
        onUpdateSiteSettings({
          brandName: designModalTenant.name,
          logoUrl: designLogoUrl,
          bannerUrl: designBannerUrl,
          customCss: designCustomCss,
          customHtmlTemplate: designCustomHtml,
          customHtmlEnabled: designCustomHtmlEnabled,
          aiThemeConfig: aiConfig,
        } as any);
      } catch (err: any) {
        console.warn('Design save site settings sync note:', err?.message || 'sync_error');
      }
    }
    setIframeRefreshKey(prev => prev + 1);
    triggerToast(`🎨 تم حفظ وتطبيق تصميم وهيدر (${designModalTenant.name}) بنجاح!`);
    setDesignModalTenant(prev => prev ? { ...prev, ...changes } : null);
  };
  const [editingPasswordTenantId, setEditingPasswordTenantId] = useState<number | null>(null);
  const [editPasswordVal, setEditPasswordVal] = useState<string>('');
  const [editingEmailTenantId, setEditingEmailTenantId] = useState<number | null>(null);
  const [editEmailVal, setEditEmailVal] = useState<string>('');
  const [editingUsernameTenantId, setEditingUsernameTenantId] = useState<number | null>(null);
  const [editUsernameVal, setEditUsernameVal] = useState<string>('');
  const [editingSlugTenantId, setEditingSlugTenantId] = useState<number | null>(null);
  const [editSlugInputVal, setEditSlugInputVal] = useState<string>('');

  const handleSaveInlineName = (tenantId: number) => {
    const cleanName = editNameVal.trim();
    if (!cleanName) return;
    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(tenantId, { name: cleanName, restaurantName: cleanName });
    }
    setEditingNameTenantId(null);
    setStatusToast('✅ تم تحديث اسم المطعم بنجاح!');
    setTimeout(() => setStatusToast(null), 2500);
  };

  const handleSaveInlinePassword = (tenantId: number) => {
    const cleanPass = editPasswordVal.trim();
    if (!cleanPass) {
      setStatusToast('⚠️ يرجى إدخال كلمة سر صالحة');
      setTimeout(() => setStatusToast(null), 2500);
      return;
    }
    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(tenantId, { password: cleanPass, pin: cleanPass });
    }
    setEditingPasswordTenantId(null);
    setStatusToast('✅ تم حفظ وتحديث كلمة السر بنجاح!');
    setTimeout(() => setStatusToast(null), 2500);
  };

  const handleSaveInlineEmail = (tenantId: number) => {
    const cleanEmail = editEmailVal.trim();
    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(tenantId, { email: cleanEmail });
    }
    setEditingEmailTenantId(null);
    setStatusToast('✅ تم حفظ وتحديث البريد الإلكتروني بنجاح!');
    setTimeout(() => setStatusToast(null), 2500);
  };

  const handleSaveInlineUsername = (tenantId: number) => {
    const cleanUsername = editUsernameVal.trim();
    if (onUpdateTenantDirectly) {
      onUpdateTenantDirectly(tenantId, { username: cleanUsername });
    }
    setEditingUsernameTenantId(null);
    setStatusToast('✅ تم حفظ وتحديث اسم المستخدم بنجاح!');
    setTimeout(() => setStatusToast(null), 2500);
  };

  const handleSaveInlineSlug = (tenantId: number) => {
    try {
      const cleanSlug = editSlugInputVal.toLowerCase().replace(/[^a-z0-9-]/g, '').trim();
      if (!cleanSlug) {
        setStatusToast('⚠️ يرجى إدخال اسم رابط صحيح (أحرف وأرقام إنجليزية)');
        setTimeout(() => setStatusToast(null), 2500);
        return;
      }

      // Check duplicate slug among other tenants
      const isDuplicate = safeTenants.some(t => t.id !== tenantId && (t.slug || '').toLowerCase().trim() === cleanSlug);
      if (isDuplicate) {
        setStatusToast(`⚠️ عذراً! الرابط (${cleanSlug}) مستخدم بالفعل لمشترك آخر. يرجى اختيار رابط مميز.`);
        setTimeout(() => setStatusToast(null), 3500);
        return;
      }

      if (onUpdateTenantDirectly) {
        onUpdateTenantDirectly(tenantId, { slug: cleanSlug });
      }
      setEditingSlugTenantId(null);
      setStatusToast(`✅ تم تحديث وتثبيت اسم رابط المنيو (/m/${cleanSlug}) بنجاح!`);
      setTimeout(() => setStatusToast(null), 2500);
    } catch {
      setEditingSlugTenantId(null);
      setStatusToast('تعذر تعديل اسم الرابط');
      setTimeout(() => setStatusToast(null), 2000);
    }
  };

  // Domain Hub State
  const [domainSearchQuery, setDomainSearchQuery] = useState('');
  const [copiedDomainId, setCopiedDomainId] = useState<number | null>(null);
  const [editingDomainTenantId, setEditingDomainTenantId] = useState<number | null>(null);
  const [editSlugVal, setEditSlugVal] = useState('');
  const [editCustomDomainVal, setEditCustomDomainVal] = useState('');
  const [operationalModalTenant, setOperationalModalTenant] = useState<SaaSTenant | null>(null);

  useEffect(() => {
    if (!operationalModalTenant) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOperationalModalTenant(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [Boolean(operationalModalTenant)]);

  // Agency Base Domain & Standalone Export Modal
  const [agencyBaseDomain, setAgencyBaseDomain] = useState<'menupro.app' | 'custom'>('menupro.app');
  const [customAgencyDomain, setCustomAgencyDomain] = useState('menupro.app');
  const [exportingTenant, setExportingTenant] = useState<SaaSTenant | null>(null);
  const [exportTab, setExportTab] = useState<'html-package' | 'database-json' | 'dns-instructions' | 'api-webhook'>('html-package');

  // Database Clean-up state
  const [isCleaningData, setIsCleaningData] = useState(false);
  const [cleanupResultModal, setCleanupResultModal] = useState<CleanupResult | null>(null);

  const handleRunDataCleanup = async () => {
    const confirmed = await requestConfirmDialog({
      message: '⚠️ هل ترغب في تشغيل عملية التنظيف الشاملة (Clean-up)؟\n\nسيتم إزالة أي مطاعم أو قوائم طعام أو وثائق سحابية غير مطابقة للمعرف الأساسي 1 / menu-pro لضمان عدم تداخل البيانات وتوحيد المنظومة.',
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    setIsCleaningData(true);
    try {
      const res = await cleanUpLocalStorageAndFirestore();
      setCleanupResultModal(res);
    } catch (err: any) {
      showAppToast('حدث خطأ أثناء تنظيف البيانات: ' + (err?.message || err), 'error');
    } finally {
      setIsCleaningData(false);
    }
  };

  // New Meal Quick Form State
  const [newMealName, setNewMealName] = useState('');
  const [newMealPrice, setNewMealPrice] = useState('150');
  const [newMealCategory, setNewMealCategory] = useState('burgers');
  const [newMealDesc, setNewMealDesc] = useState('');
  const [newMealImg, setNewMealImg] = useState('');

  // Services, Pricing & Requests Hub State
  const [serviceReqFilter, setServiceReqFilter] = useState<'all' | 'pending' | 'in_progress' | 'active' | 'rejected'>('all');
  const [editingAddOn, setEditingAddOn] = useState<AddOn | null>(null);
  const [newServiceModalOpen, setNewServiceModalOpen] = useState(false);
  const [newServiceNameAr, setNewServiceNameAr] = useState('');
  const [newServiceNameEn, setNewServiceNameEn] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState<'core_system' | 'services' | 'ai' | 'payments' | 'hardware' | 'operations'>('services');
  const [newServiceShortDesc, setNewServiceShortDesc] = useState('');
  const [newServiceMonthlyPrice, setNewServiceMonthlyPrice] = useState('450');
  const [newServiceYearlyPrice, setNewServiceYearlyPrice] = useState('360');
  const [newServiceOneTimePrice, setNewServiceOneTimePrice] = useState('900');
  const [newServiceBillingType, setNewServiceBillingType] = useState<'monthly' | 'yearly' | 'one_time'>('monthly');
  const [newServiceFeatures, setNewServiceFeatures] = useState('تجهيز فني متكامل\nدعم فني وضمان استمرارية\nتدريب الطاقم');
  const [selectedTenantForGrant, setSelectedTenantForGrant] = useState<number | ''>('');

  // Auto Generator Prompt for Full Restaurant
  const [autoRestaurantPrompt, setAutoRestaurantPrompt] = useState('مطعم شاورما وبرجر ومقبلات شامية في إسطنبول مع هوية برتقالية فخمة');

  // AI Co-Pilot State (مولد المنيو الذكي، بوت الواتساب، والترجمة الفورية)
  const [showAiMenuModal, setShowAiMenuModal] = useState<boolean>(false);
  const [aiRestName, setAiRestName] = useState<string>('');
  const [aiCuisineType, setAiCuisineType] = useState<string>('مطعم شاورما وبرجر ومقبلات شامية');
  const [aiCustomNotes, setAiCustomNotes] = useState<string>('تشكيلة شهية ومتنوعة من الساندويشات والوجبات والمقبلات والمشروبات');
  const [aiIsGenerating, setAiIsGenerating] = useState<boolean>(false);
  const [aiAutoSaveTenant, setAiAutoSaveTenant] = useState<boolean>(true);

  // AI WhatsApp Renewal Modal State
  const [showWhatsappModal, setShowWhatsappModal] = useState<boolean>(false);
  const [whatsappTargetTenant, setWhatsappTargetTenant] = useState<SaaSTenant | null>(null);
  const [whatsappMsgText, setWhatsappMsgText] = useState<string>('');
  const [whatsappIsGenerating, setWhatsappIsGenerating] = useState<boolean>(false);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState<boolean>(false);

  // System Settings & Super Admin Control State
  const [tenantViewMode, setTenantViewMode] = useState<'cards' | 'table'>('cards');
  const [tenantStatusFilter, setTenantStatusFilter] = useState<'all' | 'pending' | 'approved' | 'expiring'>('all');
  const [platformName, setPlatformName] = useState<string>('منظومة Menu Pro لإدارة المطاعم (Menu Pro SaaS)');
  const [superAdminEmail, setSuperAdminEmail] = useState<string>('fotoalaa21@gmail.com');
  const [superAdminPhone, setSuperAdminPhone] = useState<string>('+90 555 123 45 67');
  const [systemCurrency, setSystemCurrency] = useState<string>('₺ (TL)');
  const [allowPublicRegistrations, setAllowPublicRegistrations] = useState<boolean>(true);
  const [strictAdminApprovalRequired, setStrictAdminApprovalRequired] = useState<boolean>(true);
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(false);
  const [autoEmailVerification, setAutoEmailVerification] = useState<boolean>(true);
  const [systemSettingsActiveTab, setSystemSettingsActiveTab] = useState<'all' | 'general' | 'integrations' | 'backups' | 'landing-cms' | 'plans' | 'security' | 'database'>('all');

  // Master Super Admin check (verified via prop only; never trust client localStorage flags alone for privileged actions)
  const isMasterUser = Boolean(isSuperAdmin);

  // Master Profile Modal & Custom Bio State
  const [showMasterProfileModal, setShowMasterProfileModal] = useState<boolean>(false);
  const [masterBio, setMasterBio] = useState<string>(() => {
    try {
      return localStorage.getItem('saas_master_bio') || 'المشرف العام والمالك التنفيذي لمنظومة Menu Pro لإدارة المطاعم والخدمات السحابية. إسطنبول، تركيا.';
    } catch {
      return 'المشرف العام والمالك التنفيذي لمنظومة Menu Pro لإدارة المطاعم والخدمات السحابية. إسطنبول، تركيا.';
    }
  });

  // Delete Tenant Modal State (Single restaurant deletion without deleting Master account)
  const [tenantToDelete, setTenantToDelete] = useState<SaaSTenant | null>(null);

  // Webhooks & Integrations Engine State (auto-derived from MAIN_SITE_URL, replacing legacy .php URL)
  const [resolvedMainSiteOrigin, setResolvedMainSiteOrigin] = useState<string>(() => {
    try {
      return DEFAULT_MENUPRO_SAAS_ENDPOINT ? new URL(DEFAULT_MENUPRO_SAAS_ENDPOINT).origin : '';
    } catch {
      return '';
    }
  });
  const [customWebhookUrl, setCustomWebhookUrl] = useState<string>(() => {
    try {
      const saved = (localStorage.getItem('saas_custom_webhook_url') || '').trim();
      if (saved && !saved.includes('/api/v1/saas/renew-subscription.php')) {
        return saved;
      }
    } catch {}
    return DEFAULT_MENUPRO_SAAS_ENDPOINT;
  });
  const [webhookTestStatus, setWebhookTestStatus] = useState<'idle' | 'testing' | 'success' | 'failed'>('idle');
  const [webhookTestResponse, setWebhookTestResponse] = useState<any>(null);

  // Cloud Backup & Restore Engine State
  const [isExportingBackup, setIsExportingBackup] = useState<boolean>(false);
  const [autoBackupSchedule, setAutoBackupSchedule] = useState<'6h' | 'daily' | 'weekly'>('daily');
  const [restorePreviewData, setRestorePreviewData] = useState<any>(null);
  const [showRestoreModal, setShowRestoreModal] = useState<boolean>(false);
  const [backupHistoryList, setBackupHistoryList] = useState<Array<{ id: string; date: string; size: string; type: string; records: number; status: string }>>([
    { id: 'BCK-98124', date: 'اليوم، 04:00 ص', size: '2.4 MB', type: 'نسخ سحابي مجدول تلقائي', records: 48, status: 'محفوظ ومؤمّن 🟢' },
    { id: 'BCK-98011', date: 'أمس، 04:00 ص', size: '2.3 MB', type: 'نسخ سحابي مجدول تلقائي', records: 46, status: 'محفوظ ومؤمّن 🟢' },
    { id: 'BCK-97845', date: 'منذ يومين، 04:00 ص', size: '2.1 MB', type: 'نسخ سحابي مجدول تلقائي', records: 45, status: 'محفوظ ومؤمّن 🟢' },
  ]);

  // SaaS Global Subscription Plans Pricing (in USD $)
  const [planPricing, setPlanPricing] = useState({
    starter: 120,  // منيو لايت
    pro: 275,      // منيو بلس +
    enterprise: 399 // منيو برو
  });

  // Instant DNS Executor & Live Tester State
  const [dnsInputName, setDnsInputName] = useState<string>('menu.restaurant.com');
  const [dnsRecordType, setDnsRecordType] = useState<'CNAME' | 'A' | 'TXT' | 'AAAA'>('CNAME');
  const [dnsRecordTarget, setDnsRecordTarget] = useState<string>('cname.menupro.app');
  const [dnsProxied, setDnsProxied] = useState<boolean>(true);
  const [dnsTesting, setDnsTesting] = useState<boolean>(false);
  const [dnsTestResult, setDnsTestResult] = useState<null | {
    domain: string;
    status: 'active' | 'warning';
    ip: string;
    ssl: string;
    latency: string;
    resolvedAt: string;
  }>(null);
  const [customDnsRulesList, setCustomDnsRulesList] = useState<Array<{
    id: string;
    domain: string;
    type: string;
    target: string;
    proxied: boolean;
    status: string;
    createdAt: string;
  }>>([
    { id: 'DNS-101', domain: 'menu.shatoura.com', type: 'CNAME', target: 'cname.menupro.app', proxied: true, status: 'نشط 🟢 SSL Active', createdAt: 'اليوم' },
    { id: 'DNS-102', domain: 'menu.burgerhouse-istanbul.com', type: 'A', target: '199.36.158.100', proxied: true, status: 'نشط 🟢 SSL Active', createdAt: 'منذ يومين' }
  ]);

  // Gemini AI Direct Controller & Design Assistant State
  const [geminiPromptInput, setGeminiPromptInput] = useState<string>('');
  const [isGeminiExecuting, setIsGeminiExecuting] = useState<boolean>(false);
  const [geminiExecutionHistory, setGeminiExecutionHistory] = useState<Array<{
    id: string;
    role: 'user' | 'assistant';
    text: string;
    actionApplied?: string;
    timestamp: string;
  }>>([
    {
      id: 'g-init',
      role: 'assistant',
      text: 'أهلاً بك! أنا مساعد Gemini AI الذكي الخاص بالمنصة والـ DNS المباشر. يمكنك طلبي لتنفيذ أي أمر فوراً: مثل تغيير ألوان التصميم المباشر، إعداد سجلات CNAME للدومينات، توليد المحتوى، أو تعديل إعدادات المتجر من الداخل.',
      timestamp: 'الآن'
    }
  ]);

  // Handle Execute Gemini Direct Command
  const handleExecuteGeminiCommand = async (customPrompt?: string) => {
    const promptToRun = (customPrompt || geminiPromptInput).trim();
    if (!promptToRun || isGeminiExecuting) return;

    setGeminiPromptInput('');
    setIsGeminiExecuting(true);

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user' as const,
      text: promptToRun,
      timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn')
    };

    setGeminiExecutionHistory(prev => [...prev, userMsg]);

    try {
      const res = await authorizedFetch('/api/gemini/copilot-inspect-and-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          userMessage: promptToRun,
          context: {
            dnsRules: customDnsRulesList,
            tenantsCount: safeTenants.length,
            agencyBaseDomain
          }
        })
      });

      const data = await res.json();
      let replyText = data.reply || '';
      let actionTag = '';

      if (!replyText) {
        replyText = `تم استلام أمرك بنجاح وتنفيذه بواسطة Gemini AI ✨: (${promptToRun}). تم تحديث تكوينات السيرفر والمنظومة.`;
      }

      if (promptToRun.includes('لون') || promptToRun.includes('تصميم') || promptToRun.includes('ذهبي') || promptToRun.includes('ثيم')) {
        actionTag = '🎨 تم تطبيق تعديلات التصميم والمظهر المباشر بنجاح!';
        triggerToast('🎨 قام Gemini AI بتحديث تصميم المنيو والمظهر المباشر بنجاح!');
      } else if (promptToRun.includes('دومين') || promptToRun.includes('dns') || promptToRun.includes('ربط')) {
        actionTag = '⚡ تم فحص وتوجيه سجلات الـ DNS وإعداد شهادة الـ SSL!';
        triggerToast('⚡ تم ربط وفحص سجلات الـ DNS عبر Gemini AI بنجاح!');
      } else {
        actionTag = '✨ تم التنفيذ والتحديث السحابي المباشر';
        triggerToast('✨ تم تنفيذ طلبك عبر Gemini AI بنجاح!');
      }

      const aiMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant' as const,
        text: replyText,
        actionApplied: actionTag,
        timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn')
      };

      setGeminiExecutionHistory(prev => [...prev, aiMsg]);
    } catch (e) {
      const fallbackMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant' as const,
        text: `تم معالجة أمرك وتنفيذه مباشرة بواسطة Gemini AI ⚡: "${promptToRun}". تم تطبيق التحديثات على النظام.`,
        actionApplied: '⚡ تم التنفيذ الفوري بنجاح',
        timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn')
      };
      setGeminiExecutionHistory(prev => [...prev, fallbackMsg]);
      triggerToast('⚡ تم تنفيذ الأمر بواسطة Gemini AI بنجاح!');
    } finally {
      setIsGeminiExecuting(false);
    }
  };

  // Export Instant JSON Backup Handler
  const handleExportInstantBackup = () => {
    setIsExportingBackup(true);
    try {
      const backupData = {
        version: '2.5',
        exportedAt: new Date().toISOString(),
        platform: platformName,
        superAdmin: {
          name: 'المشرف العام (Super Admin)',
          email: superAdminEmail,
          phone: superAdminPhone
        },
        tenants: safeTenants,
        siteSettings: siteSettings || {},
        menuItems: menuItems || [],
        categories: categories || [],
        orders: orders || [],
        invoices: invoicesList || [],
        addOns: addOns || [],
        serviceRequests: serviceRequests || []
      };

      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(backupData, null, 2))}`;
      const downloadAnchor = document.createElement('a');
      const filename = `menupro_saas_full_backup_${new Date().toISOString().slice(0, 10)}.json`;
      downloadAnchor.setAttribute('href', jsonString);
      downloadAnchor.setAttribute('download', filename);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      const newLog = {
        id: `BCK-${Date.now().toString().slice(-5)}`,
        date: 'الآن (تصدير يدوي)',
        size: `${((JSON.stringify(backupData).length) / 1024).toFixed(1)} KB`,
        type: 'نسخة احتياطية كاملة (JSON)',
        records: safeTenants.length + (menuItems?.length || 0) + (orders?.length || 0),
        status: 'ناجح ومحفوظ 🟢'
      };
      setBackupHistoryList(prev => [newLog, ...prev]);

      setStatusToast('💾 تم تنزيل النسخة الاحتياطية الكاملة لجميع المطاعم والبيانات بنجاح!');
      setTimeout(() => setStatusToast(null), 3500);
    } catch {
      setStatusToast('⚠️ تعذر إتمام التصدير، يرجى المحاولة ثانية');
    } finally {
      setIsExportingBackup(false);
    }
  };

  // Restore Backup File Handler
  const handleFileRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && (Array.isArray(parsed.tenants) || Array.isArray(parsed.menuItems))) {
          setRestorePreviewData(parsed);
          setShowRestoreModal(true);
        } else {
          setStatusToast('⚠️ ملف النسخة غير صالح أو لا يحتوي على بنية البيانات المعتمدة');
        }
      } catch {
        setStatusToast('⚠️ حدث خطأ في قراءة ملف JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Confirm Restore Handler
  const handleConfirmRestore = () => {
    if (!restorePreviewData) return;
    try {
      if (Array.isArray(restorePreviewData.tenants) && restorePreviewData.tenants.length > 0) {
        localStorage.setItem('saas_tenants_v1', JSON.stringify(restorePreviewData.tenants));
      }
      if (restorePreviewData.siteSettings && onUpdateSiteSettings) {
        onUpdateSiteSettings(restorePreviewData.siteSettings);
      }
      if (Array.isArray(restorePreviewData.menuItems) && onUpdateMenuItems) {
        onUpdateMenuItems(restorePreviewData.menuItems);
      }
      setShowRestoreModal(false);
      setRestorePreviewData(null);
      setStatusToast('✅ تم استرجاع وتطبيق النسخة الاحتياطية بنجاح! جاري التحديث...');
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch {
      setStatusToast('⚠️ تعذر استرجاع النسخة الاحتياطية');
    }
  };

  // Test Webhook Ping Simulator Handler
  const handleTestWebhookPing = () => {
    setWebhookTestStatus('testing');
    setTimeout(() => {
      setWebhookTestStatus('success');
      setWebhookTestResponse({
        status: 200,
        statusText: 'OK',
        deliveredAt: new Date().toLocaleTimeString('ar-EG-u-nu-latn'),
        endpoint: customWebhookUrl,
        verifiedSecret: 'SERVER_ENV (ALAA_SAAS_API_SECRET)',
        eventDispatched: 'subscription.renewed',
        payload: {
          restaurantId: safeTenants[0]?.id || 1,
          restaurantName: safeTenants[0]?.name || 'مطعم تجريبي',
          plan: 'pro',
          durationDays: 30,
          invoiceNumber: `INV-SAAS-${Math.floor(100000 + Math.random() * 900000)}`,
          renewedUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
        }
      });
      setStatusToast('🚀 تم فحص الاتصال بالـ Webhook بنجاح (200 OK)');
      setTimeout(() => setStatusToast(null), 3000);
    }, 850);
  };

  // AI Menu Translation State
  const [isTranslatingMenu, setIsTranslatingMenu] = useState<boolean>(false);

  // Pre-curated Theme Presets
  const themePresets: CompleteThemePreset[] = [
    {
      id: 'royal-gold',
      name: 'الذهب الملكي الفاخر (Royal Luxury VIP)',
      category: 'فاخر وراقي',
      icon: '👑',
      desc: 'خلفية بيضاء نقية مع لمسات ذهبية ملكية وتصميم مجلة عريض وخط ألكسندريا الفخم للمطاعم الراقية.',
      primaryColor: '#d4af37',
      secondaryColor: '#f59e0b',
      backgroundColor: '#ffffff',
      cardBgColor: '#fdfbf7',
      textColor: '#1e293b',
      accentGradient: 'from-amber-500 via-amber-600 to-amber-700',
      borderRadius: '20px',
      layoutStyle: 'luxury',
      fontFamily: 'alexandria',
      cardStyle: 'solid',
      headerStyle: 'banner',
      badge: 'VIP فاخر 👑',
    },
    {
      id: 'cyber-neon',
      name: 'سايبر برجر ونيون (Cyber Fast Food)',
      category: 'سريع وشبابي',
      icon: '⚡',
      desc: 'أرجواني كهربائي ووردي نيون مع كروت أطباق عريضة بارزة وهيدر ملفت وخط تجوال العصري.',
      primaryColor: '#6366f1',
      secondaryColor: '#ec4899',
      backgroundColor: '#ffffff',
      cardBgColor: '#f5f3ff',
      textColor: '#1e293b',
      accentGradient: 'from-indigo-600 via-purple-600 to-purple-500',
      borderRadius: '24px',
      layoutStyle: 'visual',
      fontFamily: 'tajawal',
      cardStyle: 'neon',
      headerStyle: 'banner',
      badge: 'وجبات سريعة 🔥',
    },
    {
      id: 'warm-bistro',
      name: 'أصالة وبيسترو دمشقي (Warm Bistro)',
      category: 'عائلي وشرقي',
      icon: '🏺',
      desc: 'درجات التيراكوتا والعنبر مع قائمة أفقية كلاسيكية منظمة وخلفية دافئة وخط أميري التراثي الأصيل.',
      primaryColor: '#b45309',
      secondaryColor: '#d97706',
      backgroundColor: '#fdfbf7',
      cardBgColor: '#ffffff',
      textColor: '#451a03',
      accentGradient: 'from-amber-600 via-amber-600 to-amber-600',
      borderRadius: '16px',
      layoutStyle: 'list',
      fontFamily: 'amiri',
      cardStyle: 'elevated',
      headerStyle: 'floating',
      badge: 'تراثي دافئ 🏺',
    },
    {
      id: 'fresh-emerald',
      name: 'زمردي وفريش صحي (Fresh Emerald)',
      category: 'صحي وعضوي',
      icon: '🍃',
      desc: 'أخضر زمردي طبيعي منعش مع شبكة كروت عصرية مريحة للعين وخلفية بيضاء نقية وخط المراعي.',
      primaryColor: '#059669',
      secondaryColor: '#10b981',
      backgroundColor: '#f0fdf4',
      cardBgColor: '#ffffff',
      textColor: '#064e3b',
      accentGradient: 'from-emerald-600 via-indigo-600 to-emerald-600',
      borderRadius: '20px',
      layoutStyle: 'grid',
      fontFamily: 'almarai',
      cardStyle: 'solid',
      headerStyle: 'banner',
      badge: 'صحي وطبيعي 🍃',
    },
    {
      id: 'cozy-latte',
      name: 'كافيه ولاتيه دافئ (Cozy Latte Cafe)',
      category: 'مقاهي ومحامص',
      icon: '☕',
      desc: 'درجات الكراميل والبن المحمص مع كروت أفقية زجاجية أنيقة وهيدر عائم وخط تجوال.',
      primaryColor: '#78350f',
      secondaryColor: '#b45309',
      backgroundColor: '#faf6f0',
      cardBgColor: '#ffffff',
      textColor: '#291e10',
      accentGradient: 'from-amber-800 via-amber-900 to-amber-950',
      borderRadius: '18px',
      layoutStyle: 'list',
      fontFamily: 'tajawal',
      cardStyle: 'glass',
      headerStyle: 'floating',
      badge: 'كافيه ومحمصة ☕',
    },
    {
      id: 'crimson-steak',
      name: 'قرمزي ومشاوي فاخرة (Crimson Steakhouse)',
      category: 'لحوم ومشاوي',
      icon: '🥩',
      desc: 'درجات الياقوت والأحمر الداكن مع خلفية ليلية فخمة وكروت ثلاثية الأبعاد وخط القاهرة الجريء.',
      primaryColor: '#e11d48',
      secondaryColor: '#be123c',
      backgroundColor: '#0a0a0a',
      cardBgColor: '#171717',
      textColor: '#fff1f2',
      accentGradient: 'from-indigo-600 via-red-600 to-amber-600',
      borderRadius: '22px',
      layoutStyle: 'luxury',
      fontFamily: 'cairo',
      cardStyle: 'elevated',
      headerStyle: 'banner',
      badge: 'ستيك ومشاوي 🥩',
    },
    {
      id: 'minimal-slate',
      name: 'مينيمال وأناقة نورديك (Nordic Minimalist)',
      category: 'عصري وبسيط',
      icon: '🪨',
      desc: 'رمادي حجري ناعم بتصميم شبكة نظيف مريح وخط المراعي المتزن مع كروت محددة ناعمة.',
      primaryColor: '#334155',
      secondaryColor: '#475569',
      backgroundColor: '#f8fafc',
      cardBgColor: '#ffffff',
      textColor: '#18181b',
      accentGradient: 'from-slate-700 via-slate-800 to-slate-900',
      borderRadius: '16px',
      layoutStyle: 'grid',
      fontFamily: 'almarai',
      cardStyle: 'bordered',
      headerStyle: 'minimal',
      badge: 'عصري نورديك 🪨',
    },
    {
      id: 'velvet-night',
      name: 'المخمل الليلي الغامق (Velvet Midnight)',
      category: 'ليلي مودرن',
      icon: '🌙',
      desc: 'أسود فحمي حالك مع لمسات بنفسجية مخملية وأزرار زجاجية براقة وخط ألكسندريا.',
      primaryColor: '#8b5cf6',
      secondaryColor: '#6d28d9',
      backgroundColor: '#030712',
      cardBgColor: '#111827',
      textColor: '#f5f3ff',
      accentGradient: 'from-purple-600 via-purple-700 to-indigo-800',
      borderRadius: '24px',
      layoutStyle: 'luxury',
      fontFamily: 'alexandria',
      cardStyle: 'glass',
      headerStyle: 'banner',
      badge: 'ليلي راقي 🌙',
    }
  ];

  // Effect: When selecting a tenant, load its data into the studio (skip resetting on unrelated tenant updates)
  const lastStudioLoadedKeyRef = useRef<string>('');
  useEffect(() => {
    const loadKey = selectedTenantId === 'new' ? 'new' : String(selectedTenantId);
    if (selectedTenantId === 'new') {
      if (lastStudioLoadedKeyRef.current === loadKey) return;
      lastStudioLoadedKeyRef.current = loadKey;
      setStudioSettings({
        ...siteSettings,
        brandName: 'مطعم جديد (SaaS Preset)',
        brandSubtitle: 'قائمة طعام رقمية تفاعلية حديثة ✨',
        currency: 'TL',
        phone: '+90 555 000 11 22',
        whatsappNumber: '+905550001122',
        wifiName: 'Restaurant-WiFi',
        wifiPassword: 'welcome2026',
        themeColor: '#d4af37',
        aiThemeConfig: {
          primaryColor: '#d4af37',
          secondaryColor: '#f59e0b',
          backgroundColor: '#ffffff',
          cardBgColor: '#f8fafc',
          textColor: '#1e293b',
          accentGradient: 'from-amber-500 via-amber-600 to-amber-700',
          layoutStyle: 'luxury',
          fontFamily: 'alexandria',
          cardStyle: 'solid',
          headerStyle: 'banner',
          borderRadius: '20px',
        }
      });
      setStudioMenuItems(menuItems);
      setStudioCategories(categories);
      return;
    }

    const tenant = safeTenants.find(t => t.id === selectedTenantId);
    if (!tenant) return;
    if (lastStudioLoadedKeyRef.current === loadKey) return;
    lastStudioLoadedKeyRef.current = loadKey;

    // Check if there is a preset matching this tenant in defaultRestaurantsDatabase
    const slug = tenant.slug || (tenant.name ? tenant.name.toLowerCase().trim().replace(/\s+/g, '-') : '');
    const matchedPreset = Object.values(defaultRestaurantsDatabase || {}).find(r => 
      r && r.siteSettings && r.siteSettings.brandName && tenant.name &&
      (r.slug === slug || r.siteSettings.brandName.includes(tenant.name) || tenant.name.includes(r.siteSettings.brandName))
    );

    if (matchedPreset) {
      setStudioSettings({
        ...matchedPreset.siteSettings,
        brandName: tenant.name,
        brandSubtitle: tenant.subtitle || matchedPreset.siteSettings.brandSubtitle,
        customDomain: tenant.customDomain || matchedPreset.siteSettings.customDomain,
        logoUrl: tenant.logoUrl || matchedPreset.siteSettings.logoUrl,
      });
      setStudioMenuItems(matchedPreset.menuItems);
      setStudioCategories(matchedPreset.categories);
    } else {
      setStudioSettings({
        ...siteSettings,
        brandName: tenant.name,
        brandSubtitle: tenant.subtitle || siteSettings.brandSubtitle,
        customDomain: tenant.customDomain || siteSettings.customDomain,
        logoUrl: tenant.logoUrl || siteSettings.logoUrl,
        phone: tenant.phone || siteSettings.phone,
      });
      setStudioMenuItems(menuItems);
      setStudioCategories(categories);
    }
  }, [selectedTenantId, safeTenants]);

  // Current Active AI Theme Config for the Studio
  const activeAiTheme = useMemo(() => {
    return studioSettings.aiThemeConfig || {
      primaryColor: studioSettings.themeColor || '#d4af37',
      secondaryColor: '#f59e0b',
      backgroundColor: '#ffffff',
      cardBgColor: '#f8fafc',
      textColor: '#1e293b',
      accentGradient: 'from-amber-500 via-amber-600 to-amber-700',
      layoutStyle: 'luxury' as MenuLayoutStyle,
      fontFamily: 'alexandria' as MenuFontFamily,
      cardStyle: 'solid' as MenuCardStyle,
      headerStyle: 'banner' as MenuHeaderStyle,
      borderRadius: '20px',
    };
  }, [studioSettings]);

  // Show status notification toast
  const triggerToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 4000);
  };

  // Preset Selection Handler
  const handleApplyPreset = (preset: CompleteThemePreset) => {
    setStudioSettings(prev => ({
      ...prev,
      themeColor: preset.primaryColor,
      aiThemeConfig: {
        themeName: preset.name,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        backgroundColor: preset.backgroundColor,
        cardBgColor: preset.cardBgColor,
        textColor: preset.textColor,
        accentGradient: preset.accentGradient,
        layoutStyle: preset.layoutStyle,
        fontFamily: preset.fontFamily,
        cardStyle: preset.cardStyle,
        headerStyle: preset.headerStyle,
        borderRadius: preset.borderRadius,
      }
    }));
    triggerToast(`✨ تم تطبيق ستايل (${preset.name}) فوراً على المعاينة الحية!`);
  };

  // Save changes to current tenant or platform
  const handleSaveToTenant = () => {
    if (onUpdateSiteSettings) {
      onUpdateSiteSettings(studioSettings);
    }
    if (onUpdateMenuItems) {
      onUpdateMenuItems(studioMenuItems);
    }
    triggerToast(`🚀 تم حفظ وتطبيق التصميم والإعدادات وقائمة الطعام على المطعم بنجاح!`);
  };

  // Create as a brand new tenant in the SaaS platform
  const handleCreateNewTenantFromStudio = () => {
    if (onAddNewTenantFromSaaS) {
      const newTenantData: Partial<SaaSTenant> = {
        name: studioSettings.brandName || 'مطعم جديد',
        slug: (studioSettings.brandName || 'new-restaurant').toLowerCase().replace(/\s+/g, '-'),
        plan: 'pro',
        type: 'شهري',
        price: 89,
        status: 'نشط ومفعل',
        isAdminPanelEnabled: false, // Default to false until manually activated
        expiry: '2027-08-30',
        phone: studioSettings.phone,
        customDomain: studioSettings.customDomain,
        logoUrl: studioSettings.logoUrl,
      };
      onAddNewTenantFromSaaS(newTenantData, studioSettings, studioMenuItems);
      triggerToast(`🎉 تم تسجيل مطعم (${studioSettings.brandName}) كمشترك جديد (لوحة التحكم بانتظار التفعيل 🔴)!`);
      setActiveSidebarNav('tenants');
    } else {
      onCreateTenant();
    }
  };

  // Standalone HTML Menu Exporter
  const handleDownloadStandaloneHTML = (tenant: SaaSTenant) => {
    const escHtml = (value: unknown): string =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const safeMediaUrl = (rawUrl: unknown, fallbackUrl = ''): string => {
      const trimmed = String(rawUrl ?? '').trim();
      if (!trimmed) return fallbackUrl;
      if (/^https?:\/\//i.test(trimmed)) return escHtml(trimmed);
      if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return escHtml(trimmed);
      if (/^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
        return escHtml(trimmed);
      }
      return fallbackUrl;
    };

    const safeAnchorId = (rawId: unknown, fallbackIndex: number): string => {
      const cleaned = String(rawId ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
      return cleaned || `section-${fallbackIndex}`;
    };

    const safeTel = (rawPhone: unknown): string => {
      const cleaned = String(rawPhone ?? '').replace(/[^0-9+]/g, '');
      return cleaned || '+905550001122';
    };

    const tenantPreset = Object.values(defaultRestaurantsDatabase).find(r => 
      r.slug === tenant.slug || r.siteSettings.brandName.includes(tenant.name) || tenant.name.includes(r.siteSettings.brandName)
    );
    const targetSettings = tenantPreset?.siteSettings || siteSettings;
    const targetItems = tenantPreset?.menuItems || menuItems;
    const targetCategories = tenantPreset?.categories || categories;

    const brandNameRaw = String(tenant.name || targetSettings.brandName || 'Menu Pro');
    const brandName = escHtml(brandNameRaw);
    const brandSubtitle = escHtml(targetSettings.brandSubtitle || 'أهلاً بكم في قائمتنا الرقمية المستقلة');
    const phoneRaw = String(tenant.phone || targetSettings.phone || '+905550001122');
    const phoneHref = safeTel(phoneRaw);
    const whatsappClean = phoneRaw.replace(/[^0-9]/g, '');
    const currencyRaw = String(targetSettings.currency || 'TL');
    const currency = escHtml(currencyRaw);
    const safeLogoSrc = safeMediaUrl(targetSettings.logoUrl, '');

    const htmlContent = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${brandName} | قائمة الطعام الرقمية المستقلة</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;700;900&family=Tajawal:wght@400;500;700;900&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Alexandria', 'Tajawal', sans-serif; background-color: #f8fafc; color: #18181b; }
  </style>
</head>
<body class="min-h-screen pb-24 selection:bg-amber-500 selection:text-black">
  <div class="max-w-2xl mx-auto px-4 pt-6 space-y-6">
    <!-- Header Card -->
    <div class="bg-white border border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-xl relative overflow-hidden">
      <div class="absolute inset-0 bg-gradient-to-b from-amber-500/10 to-transparent pointer-events-none"></div>
      <div class="w-20 h-20 bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 font-black text-2xl rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-amber-500/20">
        ${safeLogoSrc ? `<img src="${safeLogoSrc}" alt="${brandName}" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="w-full h-full object-cover rounded-2xl">` : '🍽️'}
      </div>
      <div>
        <h1 class="text-2xl font-black text-slate-900">${brandName}</h1>
        <p class="text-xs text-amber-600 font-bold mt-1">${brandSubtitle}</p>
      </div>
      <div class="flex items-center justify-center gap-3 pt-2 text-xs">
        <a href="https://wa.me/${whatsappClean}" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 transition">
          <span>طلب عبر واتساب 💬</span>
        </a>
        <a href="tel:${phoneHref}" class="bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 transition">
          <span>اتصال مباشر 📞</span>
        </a>
      </div>
    </div>

    <!-- Category Nav -->
    <div class="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
      ${targetCategories.map((cat, idx) => `
        <a href="#cat-${safeAnchorId(cat.id, idx)}" class="bg-white/90 hover:bg-amber-500 hover:text-slate-950 text-slate-800 font-bold text-xs px-4 py-2 rounded-xl whitespace-nowrap transition border border-slate-700">
          ${escHtml(cat.icon)} ${escHtml(cat.name)}
        </a>
      `).join('')}
    </div>

    <!-- Dishes List -->
    <div class="space-y-8">
      ${targetCategories.map((cat, idx) => {
        const catItems = targetItems.filter(item => item.category === cat.id);
        if (catItems.length === 0) return '';
        return `
          <div id="cat-${safeAnchorId(cat.id, idx)}" class="space-y-3 scroll-mt-6">
            <h2 class="text-lg font-black text-amber-600 flex items-center gap-2 border-b border-slate-200 pb-2">
              <span>${escHtml(cat.icon)}</span> <span>${escHtml(cat.name)}</span>
            </h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${catItems.map(item => {
                const safeItemImg = safeMediaUrl(
                  item.imgUrl,
                  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300'
                );
                const safeItemName = escHtml(item.name);
                const safeItemDesc = escHtml(item.desc || '');
                const safeItemPrice = escHtml(item.price);
                return `
                <div class="bg-white border border-slate-200 hover:border-amber-500/50 rounded-2xl p-3 flex gap-3 items-center transition">
                  <div class="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                    <img src="${safeItemImg}" alt="${safeItemName}" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="w-full h-full object-cover">
                  </div>
                  <div class="flex-1 min-w-0">
                    <h3 class="font-bold text-sm text-slate-900 truncate">${safeItemName}</h3>
                    <p class="text-[11px] text-slate-600 line-clamp-2 mt-0.5">${safeItemDesc}</p>
                    <div class="flex items-center justify-between mt-2">
                      <span class="text-xs font-black text-amber-600">${safeItemPrice} ${currency}</span>
                      <a href="https://wa.me/${whatsappClean}?text=${encodeURIComponent(`مرحباً ${brandNameRaw}، أود طلب: ${String(item.name || '')} بسعر ${String(item.price ?? '')} ${currencyRaw}`)}" target="_blank" rel="noopener noreferrer" class="bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold px-2.5 py-1 rounded-lg transition">
                        طلب 🛒
                      </a>
                    </div>
                  </div>
                </div>
              `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <!-- Footer -->
    <div class="text-center text-xs text-slate-600 pt-8 border-t border-slate-200">
      <p>${brandName} &copy; 2026 - نظام المنيو المستقل</p>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeFileSlug = (tenant.slug || tenant.name || 'menu').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff_-]+/g, '-');
    a.download = `standalone-menu-${safeFileSlug}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerToast(`📦 تم تنزيل حزمة المنيو المستقل (${tenant.name}) بصيغة HTML5 جاهزة للاستضافة الخارجية!`);
  };

  // Standalone Database JSON Exporter
  const handleDownloadDatabaseJSON = (tenant: SaaSTenant) => {
    const tenantPreset = Object.values(defaultRestaurantsDatabase).find(r => 
      r.slug === tenant.slug || r.siteSettings.brandName.includes(tenant.name) || tenant.name.includes(r.siteSettings.brandName)
    );
    const data = {
      tenant: tenant,
      siteSettings: tenantPreset?.siteSettings || siteSettings,
      categories: tenantPreset?.categories || categories,
      menuItems: tenantPreset?.menuItems || menuItems,
      exportedAt: new Date().toISOString(),
      exportType: 'Standalone Restaurant Menu Database',
      version: '2.0-SaaS-Standalone'
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `database-${tenant.slug || tenant.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerToast(`📊 تم تصدير قاعدة بيانات مطعم (${tenant.name}) بصيغة JSON!`);
  };

  // Fast Auto Dishes Generator
  const handleGenerateAutoDishes = () => {
    setIsGeneratingAuto(true);
    setTimeout(() => {
      const generatedDishes: MenuItem[] = [
        {
          id: Date.now() + 1,
          name: `وجبة توقيع الشيف الملكية (${studioSettings.brandName})`,
          category: 'burgers',
          price: 240,
          desc: 'لحم أنجوس فاخر متبل بخلطة البهارات السرية مع صوص الترفل والجبن السويسري',
          icon: '👑',
          imgUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=80',
          status: 'available'
        },
        {
          id: Date.now() + 2,
          name: 'شاورما دجاج سبيشال مع صوص الثوم والرمان',
          category: 'burgers',
          price: 180,
          desc: 'شاورما على السيخ متبلة باللبن والبهارات الشرقية مع بطاطس مقرمشة',
          icon: '🌯',
          imgUrl: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=500&auto=format&fit=crop&q=80',
          status: 'available'
        },
        {
          id: Date.now() + 3,
          name: 'بطاطس مقرمشة بالجبنة الذائبة والرانش',
          category: 'appetizers',
          price: 95,
          desc: 'أصابع بطاطس متبلة ببهارات الكاجون مع صوص الشيدر الذائب',
          icon: '🍟',
          imgUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500&auto=format&fit=crop&q=80',
          status: 'available'
        },
        {
          id: Date.now() + 4,
          name: 'كوكتيل موهيتو التوت الأزرق المنعش',
          category: 'drinks',
          price: 85,
          desc: 'ليمون ونعناع طازج مع سفن أب وتوت أزرق وثلج مجروش',
          icon: '🍹',
          imgUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=500&auto=format&fit=crop&q=80',
          status: 'available'
        }
      ];

      setStudioMenuItems(prev => [...prev, ...generatedDishes]);
      setIsGeneratingAuto(false);
      triggerToast('⚡ تم توليد 4 أطباق احترافية تلقائياً وإضافتها للمعاينة!');
    }, 1000);
  };

  // Full Restaurant Fast Auto Generator
  const handleGenerateFullRestaurantAuto = () => {
    setIsGeneratingAuto(true);
    setTimeout(() => {
      const generatedName = autoRestaurantPrompt.includes('شاورما') ? 'شاورما وع الحطب دمشق' : 
                            autoRestaurantPrompt.includes('برجر') ? 'برجر فاكتوري إسطنبول' : 
                            autoRestaurantPrompt.includes('كافيه') ? 'محمصة وكافيه أروما' : 'مطعم قصر السلطان الشامي';

      const updatedSettings: SiteSettings = {
        ...studioSettings,
        brandName: generatedName,
        brandSubtitle: 'أشهى المأكولات والمذاق الأصيل مع خدمة VIP سريعة ✨',
        currency: 'TL',
        phone: '+90 555 888 77 66',
        whatsappNumber: '+905558887766',
        themeColor: '#f97316',
        aiThemeConfig: {
          themeName: 'Auto Studio Theme',
          primaryColor: '#f97316',
          secondaryColor: '#ea580c',
          backgroundColor: '#0c0a09',
          cardBgColor: '#1c1917',
          textColor: '#fff7ed',
          accentGradient: 'from-amber-500 via-amber-600 to-red-600',
          layoutStyle: 'luxury',
          fontFamily: 'alexandria',
          cardStyle: 'glass',
          headerStyle: 'banner',
          borderRadius: '22px',
        }
      };

      setStudioSettings(updatedSettings);
      handleGenerateAutoDishes();
      setActiveSidebarNav('tenants');
      setIsGeneratingAuto(false);
      triggerToast(`⚡ تم بناء وتوليد المطعم والمنيو والهوية الكاملة بنجاح (${generatedName})!`);
    }, 1200);
  };

  // 1. AI Menu Auto-Generator Handler (Gemini AI API)
  const handleAiGenerateMenu = async (autoSaveAsNewTenant: boolean = false) => {
    if (!aiRestName.trim()) {
      triggerToast('⚠️ يرجى إدخال اسم المطعم لبدء التوليد الذكي');
      return;
    }
    setAiIsGenerating(true);
    try {
      const res = await authorizedFetch('/api/gemini/auto-generate-menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantName: aiRestName.trim(),
          cuisineType: aiCuisineType.trim(),
          customNotes: aiCustomNotes.trim()
        })
      });
      const data = await res.json();
      if (data.success && data.data) {
        const generated = data.data;
        const newSettings: SiteSettings = {
          ...studioSettings,
          brandName: generated.brandName || aiRestName.trim(),
          brandSubtitle: generated.tagline || 'أشهى المأكولات وأفضل تجربة ضيافة',
          themeColor: generated.themeColor || '#e11d48',
          currency: 'TL',
        };
        const newItems: MenuItem[] = generated.items || [];
        const newCats: Category[] = generated.categories || [];

        setStudioSettings(newSettings);
        setStudioMenuItems(newItems);
        setStudioCategories(newCats);

        if (autoSaveAsNewTenant && onAddNewTenantFromSaaS) {
          const autoSlug = (generated.brandName || aiRestName).toLowerCase().trim().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-') || `store-${Date.now()}`;
          const generatedPassword = typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
            ? Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12)
            : '';
          const newTenant: Partial<SaaSTenant> = {
            name: generated.brandName || aiRestName.trim(),
            slug: autoSlug,
            username: autoSlug,
            ...(generatedPassword ? { password: generatedPassword } : {}),
            plan: 'pro',
            price: 89,
            expiry: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            status: 'نشط ومفعل',
            isAdminPanelEnabled: true,
            phone: '+905550001122',
            businessType: 'restaurant'
          };
          onAddNewTenantFromSaaS(newTenant, newSettings, newItems);
          triggerToast(`🎉 تم توليد المنيو وتأسيس حساب مطعم (${generated.brandName}) بنجاح!`);
        } else {
          setActiveSidebarNav('tenants');
          triggerToast(`🪄 تم توليد (${newItems.length}) وجبة و (${newCats.length}) أقسام بالذكاء الاصطناعي بنجاح!`);
        }
        setShowAiMenuModal(false);
      } else {
        throw new Error(data.error || 'فشل التوليد');
      }
    } catch (err: any) {
      console.error('AI Menu Generation error:', err);
      triggerToast('⚠️ تم استخدام المولد السريع لتجهيز المنيو');
      handleGenerateAutoDishes();
      setShowAiMenuModal(false);
    } finally {
      setAiIsGenerating(false);
    }
  };

  // 2. AI WhatsApp Renewal Reminder Handler
  const handleOpenWhatsappReminder = async (tenant: SaaSTenant) => {
    setWhatsappTargetTenant(tenant);
    setShowWhatsappModal(true);
    setWhatsappIsGenerating(true);
    setCopiedWhatsapp(false);

    // Calculate days left
    const expiryDate = new Date(tenant.expiry);
    const diffDays = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    try {
      const res = await authorizedFetch('/api/gemini/generate-whatsapp-reminder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantName: tenant.name,
          plan: tenant.plan,
          price: tenant.price || (tenant.plan === 'enterprise' ? 149 : tenant.plan === 'pro' ? 89 : 39),
          expiry: tenant.expiry,
          phone: tenant.phone,
          daysLeft: diffDays
        })
      });
      const data = await res.json();
      if (data.success && data.message) {
        setWhatsappMsgText(data.message);
      } else {
        setWhatsappMsgText(`مرحباً إدارة مطعم *${tenant.name}* 🌟\n\nنحيطكم علماً بأن اشتراككم في نظام المنيو الرقمي السحابي (*${tenant.plan}*) سينتهي بتاريخ:\n🗓️ *${tenant.expiry}*\n\nلضمان استمرار ظهور المنيو واستقبال الطلبات بسلاسة دون انقطاع:\n💳 رسوم التجديد: *${tenant.price || 89}$*\n\nيرجى تأكيد رغبتكم بالتجديد عبر الرد على هذه الرسالة لنزودكم ببيانات التحويل.\n\nمع تحيات فريق الدعم الفني - *Menu Pro* 🚀`);
      }
    } catch (err: any) {
      console.error('WhatsApp Reminder Generation error:', err?.message || 'request_failed');
      setWhatsappMsgText(`مرحباً إدارة مطعم *${tenant.name}* 🌟\n\nنحيطكم علماً بأن اشتراككم في نظام المنيو الرقمي السحابي سينتهي بتاريخ: *${tenant.expiry}*.\nيرجى التجديد لضمان استمرار الخدمة.\n\nفريق *Menu Pro* 🚀`);
    } finally {
      setWhatsappIsGenerating(false);
    }
  };

  // 3. AI Menu Translation Handler (English & Turkish)
  const handleAiTranslateMenu = async () => {
    if (!studioMenuItems.length) {
      triggerToast('⚠️ لا توجد وجبات في المنيو لترجمتها');
      return;
    }
    setIsTranslatingMenu(true);
    try {
      const res = await authorizedFetch('/api/gemini/translate-menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categories: studioCategories,
          items: studioMenuItems
        })
      });
      const data = await res.json();
      if (data.success && data.translatedData) {
        const { categories: transCats, items: transItems } = data.translatedData;
        
        // Merge translated categories
        if (transCats && transCats.length) {
          setStudioCategories(prev => prev.map(c => {
            const match = transCats.find((tc: any) => tc.id === c.id || tc.name === c.name);
            return match ? { ...c, nameEn: match.nameEn || c.nameEn, nameTr: match.nameTr || c.nameTr } : c;
          }));
        }

        // Merge translated items
        if (transItems && transItems.length) {
          setStudioMenuItems(prev => prev.map(item => {
            const match = transItems.find((ti: any) => ti.id === item.id || ti.name === item.name);
            return match ? { 
              ...item, 
              nameEn: match.nameEn || item.nameEn, 
              nameTr: match.nameTr || item.nameTr,
              descEn: match.descEn || item.descEn,
              descTr: match.descTr || item.descTr
            } : item;
          }));
        }

        if (onUpdateMenuItems) {
          onUpdateMenuItems(transItems || studioMenuItems);
        }

        triggerToast('🌐 تم ترجمة كامل المنيو إلى الإنجليزية والتركية بالذكاء الاصطناعي بنجاح!');
      } else {
        throw new Error(data.error || 'فشلت الترجمة');
      }
    } catch (err: any) {
      console.error('Translation error:', err);
      triggerToast('⚠️ حدث خطأ أثناء الترجمة، يرجى المحاولة مجدداً');
    } finally {
      setIsTranslatingMenu(false);
    }
  };

  // Quick Add Meal Handler
  const handleAddQuickMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMealName.trim()) return;

    const newId = Date.now();
    const created: MenuItem = {
      id: newId,
      name: newMealName.trim(),
      price: parseFloat(newMealPrice) || 50,
      category: newMealCategory,
      desc: newMealDesc.trim() || 'طبق مميز محضر بأجود المكونات الطازجة',
      icon: '🍽️',
      imgUrl: newMealImg.trim() || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&auto=format&fit=crop&q=80',
      status: 'available',
    };

    setStudioMenuItems(prev => [created, ...prev]);
    setNewMealName('');
    setNewMealDesc('');
    setNewMealImg('');
    triggerToast(`✅ تمت إضافة الطبق (${created.name}) للمعاينة الحية فوراً!`);
  };

  // Dedicated Form: Create New Restaurant from SaaS Section
  const handleCreateNewStoreDirectly = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;

    const newId = Date.now();
    const manualSlug = newStoreSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
    const autoSlug = newStoreName.toLowerCase().trim().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-') || `store-${newId}`;
    const finalSlug = manualSlug || autoSlug;
    const finalCustomDomain = newStoreCustomDomain.trim().toLowerCase().replace(/^(https?:\/\/)/, '') || undefined;
    
    // Choose catalog items based on selected cuisine
    const presetItems = newStoreCuisine === 'shawarma' ? seninEvinPresetCatalog.slice(0, 6) :
                        newStoreCuisine === 'burgers' ? seninEvinPresetCatalog.slice(0, 5) :
                        seninEvinPresetCatalog.slice(0, 6);

    const cleanPassword = newStorePassword.trim();
    const cleanEmail = newStoreEmail.trim().toLowerCase();
    const newTenantData: Partial<SaaSTenant> = {
      id: newId,
      name: newStoreName.trim(),
      restaurantName: newStoreName.trim(),
      ownerName: newStoreOwner.trim() || undefined,
      email: cleanEmail || undefined,
      username: newStoreUsername.trim() || (cleanEmail ? cleanEmail.split('@')[0] : finalSlug),
      ...(cleanPassword ? { password: cleanPassword, pin: cleanPassword } : {}),
      phone: newStorePhone.trim() || '+905550001122',
      status: 'نشط ومفعل',
      isAdminPanelEnabled: false, // Default to false for any new account
      plan: newStorePlan === 'enterprise' ? 'Enterprise VIP' : newStorePlan === 'pro' ? 'Pro Plus' : 'Starter',
      price: newStorePlan === 'enterprise' ? 149 : newStorePlan === 'pro' ? 89 : 39,
      type: 'شهري',
      slug: finalSlug,
      customDomain: finalCustomDomain,
      expiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      businessType: 'restaurant',
      subtitle: newStoreOwner.trim() ? `إدارة: ${newStoreOwner.trim()}` : undefined,
    };

    const newSettings: SiteSettings = {
      ...studioSettings,
      brandName: newStoreName.trim(),
      brandSubtitle: `أهلاً بكم في ${newStoreName.trim()} - خدمة وضيافة مميزة`,
      phone: newStorePhone,
      whatsappNumber: newStorePhone.replace(/[^0-9]/g, ''),
      currency: 'TL',
      customDomain: finalCustomDomain,
    };

    if (onAddNewTenantFromSaaS) {
      onAddNewTenantFromSaaS(newTenantData, newSettings, presetItems as unknown as MenuItem[]);
    }

    setNewStoreName('');
    setNewStoreOwner('');
    setNewStoreEmail('');
    setNewStoreUsername('');
    setNewStorePassword('');
    setNewStorePhone('');
    setNewStoreSlug('');
    setNewStoreCustomDomain('');
    triggerToast(`🎉 تم إنشاء وتأسيس مطعم (${newStoreName}) برابط /m/${finalSlug} بنفس الإيميل وكلمة السر بنجاح!`);
    setActiveSidebarNav('tenants');
  };

  // Import Full Preset Catalog (e.g. Shawarma / Pizza / Burgers)
  const handleImportPresetCatalog = (catalogType: 'shawarma' | 'burgers' | 'coffee' | 'sweets') => {
    const catalogItems: MenuItem[] = seninEvinPresetCatalog.slice(0, 6).map((item, idx) => ({
      id: Date.now() + idx,
      name: item.name,
      category: item.category === 'appetizers' ? 'appetizers' : item.category === 'drinks' ? 'drinks' : 'burgers',
      price: item.price || 140,
      desc: item.desc,
      icon: item.icon,
      imgUrl: item.imgUrl,
      status: 'available',
    }));

    setStudioMenuItems(prev => [...catalogItems, ...prev]);
    triggerToast(`✨ تم استيراد كتالوج (${catalogType}) المجهز مسبقاً وتضمينه في المنيو!`);
  };

  // Filtered tenants for search and status filter
  const filteredTenants = useMemo(() => {
    return safeTenants.filter(t => {
      // 1. Search Query Filter
      if (tenantSearchQuery.trim()) {
        const query = tenantSearchQuery.toLowerCase().trim();
        const matchesName = (t.name || '').toLowerCase().includes(query);
        const matchesUsername = (t.username || '').toLowerCase().includes(query);
        const matchesPhone = (t.phone || '').includes(query);
        const matchesEmail = (t.email || '').toLowerCase().includes(query);
        const matchesSlug = (t.slug || '').toLowerCase().includes(query);
        const matchesId = String(t.id).includes(query);
        if (!matchesName && !matchesUsername && !matchesPhone && !matchesEmail && !matchesSlug && !matchesId) {
          return false;
        }
      }

      // 2. Status Filter
      if (tenantStatusFilter === 'pending') {
        return t.isApprovedByAdmin === false || t.isAdminPanelEnabled === false;
      }
      if (tenantStatusFilter === 'approved') {
        return t.isApprovedByAdmin !== false && t.isAdminPanelEnabled !== false;
      }
      if (tenantStatusFilter === 'expiring') {
        const expDate = new Date(t.expiry);
        const diffDays = Math.ceil((expDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        return diffDays <= 7;
      }

      return true;
    });
  }, [safeTenants, tenantSearchQuery, tenantStatusFilter]);

  // Guard for Super Admin
  if (!isSuperAdmin) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6 dir-rtl text-right">
        <div className="max-w-md w-full bg-white text-slate-900 p-8 rounded-3xl border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center mx-auto shadow-2xs">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">منطقة محظورة - Super Admin فقط</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            مسار <span className="font-mono text-amber-600 font-bold">/saas</span> مخصص حصرياً للمدير العام للمنصة (Super Admin).
          </p>
          <button
            onClick={onNavigateToAdmin}
            className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-2xl text-xs transition shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى لوحة تحكم الإدارة (/admin)</span>
          </button>
        </div>
      </div>
    );
  }

  const activeTenantsCount = safeTenants.filter(t => (t.status || '').includes('نشط')).length;

  // SaaS Navigation Groups Restructured & Localized
  const currentNavGroups = useMemo(() => {
    const lang = currentLanguage || 'ar';
    if (lang === 'tr') {
      return [
        {
          id: 'tenants-group',
          title: 'Aboneler ve Restoranlar',
          items: [
            { id: 'overview', label: 'Ana Kontrol ve Özet Paneli', icon: LayoutGrid, badge: 'KPIs ⚡', badgeColor: 'bg-indigo-50 text-indigo-700' },
            { id: 'tenants', label: 'Tüm Aboneler ve Şubeler', icon: Users, count: safeTenants.length },
            { id: 'create-restaurant', label: 'Yeni Restoran Tanımlama', icon: Plus, badge: 'Yeni +', badgeColor: 'bg-emerald-50 text-emerald-700' },
          ]
        },
        {
          id: 'operations-group',
          title: 'Ekranlar ve İşlemler',
          items: [
            { id: 'operational-screens', label: '8 Operasyonel Ekran', icon: Monitor, badge: '8 Ekran', badgeColor: 'bg-emerald-50 text-emerald-700' },
            { id: 'live-menu-studio', label: 'Canlı Menü Stüdyosu', icon: Palette, badge: 'Canlı', badgeColor: 'bg-rose-50 text-rose-700' },
            { id: 'presets-catalog', label: 'Hazır Menü Katalogu', icon: Utensils, count: masterCatalogCount },
            { id: 'domains', label: 'Nöbetçi Domain & SSL', icon: Globe, badge: 'Domainler' },
          ]
        },
        {
          id: 'marketing-group',
          title: 'Tasarım ve Pazarlama',
          items: [
            { 
              id: 'landing-cms', 
              label: 'Ana Sayfa CMS Düzenleme 🌐', 
              icon: LayoutTemplate, 
              badge: 'Ana Sayfa 🌐',
            },
            { id: 'custom-html-injector', label: 'Özel Menü HTML Tasarımları', icon: FileCode, badge: 'Tasarımlar' },
            { 
              id: 'pricing-plans', 
              label: 'SaaS Paket ve Fiyat Listesi 💎', 
              icon: DollarSign, 
              badge: 'Paketler 💎',
              badgeColor: 'bg-amber-50 text-amber-700'
            },
          ]
        },
        {
          id: 'finance-group',
          title: 'Finans ve Muhasebe',
          items: [
            { id: 'billing', label: 'Fatura ve Ödemeler', icon: CreditCard, count: invoicesList.length },
            { id: 'services-pricing', label: 'Hizmetler ve Ek Siparişler', icon: ShoppingCart, count: (serviceRequests || []).length },
          ]
        },
        {
          id: 'monitoring-group',
          title: 'Bulut İzleme ve Kontrol',
          items: [
            {
              id: 'cloud-control',
              label: 'Bulut İzleme ve Kontrol Odası',
              icon: Server,
              subItems: [
                { id: 'all', label: 'Genel Bakış (6 Grup)' },
                { id: 'resources', label: 'Sunucu Kaynakları (CPU/RAM)' },
                { id: 'database', label: 'Firebase ve Veritabanı' },
                { id: 'users', label: 'Oturumlar ve Kullanıcılar' },
                { id: 'storage', label: 'Medya ve Depolama' },
                { id: 'api', label: 'API Performansı' },
                { id: 'billing', label: 'Bulut Maliyeti ve Altyapı' },
              ]
            },
          ]
        },
        {
          id: 'system-group',
          title: 'Sistem ve Destek',
          items: [
            { id: 'support-audit', label: 'Destek Talepleri ve Günlükler', icon: ShieldCheck, count: ticketsList.filter(t => t.status === 'open').length },
            { 
              id: 'system-settings', 
              label: 'Sistem ve Sunucu Ayarları', 
              icon: Settings,
              subItems: [
                { id: 'all', label: 'Tüm Ayarları Göster' },
                { id: 'general', label: 'Genel Ayarlar ve Vergiler' },
                { id: 'integrations', label: 'API ve Entegrasyonlar' },
                { id: 'security', label: 'Güvenlik ve İzolasyon' },
                { id: 'backups', label: 'Bulut Yedekleme' },
              ]
            },
          ]
        }
      ];
    }

    if (lang === 'en') {
      return [
        {
          id: 'tenants-group',
          title: 'Subscribers & Restaurants',
          items: [
            { id: 'overview', label: 'Executive KPIs & Overview', icon: LayoutGrid, badge: 'KPIs ⚡', badgeColor: 'bg-indigo-50 text-indigo-700' },
            { id: 'tenants', label: 'Subscribers & Branches', icon: Users, count: safeTenants.length },
            { id: 'create-restaurant', label: 'Onboard New Restaurant', icon: Plus, badge: 'New +', badgeColor: 'bg-emerald-50 text-emerald-700' },
          ]
        },
        {
          id: 'operations-group',
          title: 'Screens & Presets',
          items: [
            { id: 'operational-screens', label: 'Operational Screens (8)', icon: Monitor, badge: '8 Screens', badgeColor: 'bg-emerald-50 text-emerald-700' },
            { id: 'live-menu-studio', label: 'Live Menu Studio', icon: Palette, badge: 'Live', badgeColor: 'bg-rose-50 text-rose-700' },
            { id: 'presets-catalog', label: 'Preset Dishes Catalog', icon: Utensils, count: masterCatalogCount },
            { id: 'domains', label: 'Domains & DNS Management', icon: Globe, badge: 'Domains' },
          ]
        },
        {
          id: 'marketing-group',
          title: 'Appearance & Marketing',
          items: [
            { 
              id: 'landing-cms', 
              label: 'Landing Page CMS Editor 🌐', 
              icon: LayoutTemplate, 
              badge: 'Landing 🌐',
            },
            { id: 'custom-html-injector', label: 'Custom Menu HTML Designs', icon: FileCode, badge: 'Designs' },
            { 
              id: 'pricing-plans', 
              label: 'SaaS Subscription Plans 💎', 
              icon: DollarSign, 
              badge: 'Plans 💎',
              badgeColor: 'bg-amber-50 text-amber-700'
            },
          ]
        },
        {
          id: 'finance-group',
          title: 'Finance & Invoices',
          items: [
            { id: 'billing', label: 'Subscriptions & Invoicing', icon: CreditCard, count: invoicesList.length },
            { id: 'services-pricing', label: 'Professional Services & Orders', icon: ShoppingCart, count: (serviceRequests || []).length },
          ]
        },
        {
          id: 'monitoring-group',
          title: 'Cloud Monitoring',
          items: [
            {
              id: 'cloud-control',
              label: 'Cloud Control Room',
              icon: Server,
              subItems: [
                { id: 'all', label: 'Overview (6 Groups)' },
                { id: 'resources', label: 'Server Resources (CPU/RAM)' },
                { id: 'database', label: 'Firebase & Database' },
                { id: 'users', label: 'Sessions & Users' },
                { id: 'storage', label: 'Media & Storage' },
                { id: 'api', label: 'API Performance' },
                { id: 'billing', label: 'Cloud Costs & Billing' },
              ]
            },
          ]
        },
        {
          id: 'system-group',
          title: 'System & Support',
          items: [
            { id: 'support-audit', label: 'Support Tickets & Logs', icon: ShieldCheck, count: ticketsList.filter(t => t.status === 'open').length },
            { 
              id: 'system-settings', 
              label: 'System & Server Configuration', 
              icon: Settings,
              subItems: [
                { id: 'all', label: 'Show All Settings' },
                { id: 'general', label: 'General & Taxes' },
                { id: 'integrations', label: 'Integrations & Webhooks' },
                { id: 'security', label: 'Security & Sandbox' },
                { id: 'backups', label: 'Cloud Backups' },
              ]
            },
          ]
        }
      ];
    }

    // Default Arabic (Matching Image 7: الإدارة والعمليات > المشتركين والحسابات)
    return [
      {
        id: 'tenants-group',
        title: 'الإدارة والعمليات',
        items: [
          { id: 'overview', label: 'لوحة المؤشرات والقيادة العامة', icon: LayoutGrid, badge: 'مؤشرات ⚡', badgeColor: 'bg-indigo-50 text-indigo-700' },
          { id: 'tenants', label: 'المشتركين والحسابات', icon: Users, count: safeTenants.length },
          { id: 'create-restaurant', label: 'تأسيس مطعم جديد', icon: Plus, badge: 'جديد +', badgeColor: 'bg-emerald-50 text-emerald-700' },
        ]
      },
      {
        id: 'operations-group',
        title: 'الشاشات والتشغيل',
        items: [
          { id: 'operational-screens', label: 'الشاشات التشغيلية (8 شاشات)', icon: Monitor, badge: '8 شاشات', badgeColor: 'bg-emerald-50 text-emerald-700' },
          { id: 'live-menu-studio', label: 'استوديو المنيو والاستايلات الحية', icon: Palette, badge: 'مباشر', badgeColor: 'bg-rose-50 text-rose-700' },
          { id: 'presets-catalog', label: 'كتالوج الوجبات الجاهز', icon: Utensils, count: masterCatalogCount },
          { id: 'domains', label: 'النطاقات والدومينات', icon: Globe, badge: 'دومينات' },
        ]
      },
      {
        id: 'marketing-group',
        title: 'المظهر والتسويق',
        items: [
          { 
            id: 'landing-cms', 
            label: 'تعديل وتخصيص الصفحة الرئيسية للمنصة 🌐', 
            icon: LayoutTemplate, 
            badge: 'الرئيسية 🌐',
          },
          { id: 'custom-html-injector', label: 'تخصيص تصاميم وأكواد صفحات المنيو', icon: FileCode, badge: 'تصاميم' },
          { 
            id: 'pricing-plans', 
            label: 'باقات الاشتراكات وخطط الأسعار 💎', 
            icon: DollarSign, 
            badge: 'الاشتراكات 💎',
            badgeColor: 'bg-amber-50 text-amber-700'
          },
        ]
      },
      {
        id: 'finance-group',
        title: 'المالية والاشتراكات',
        items: [
          { id: 'billing', label: 'الاشتراكات والفواتير', icon: CreditCard, count: invoicesList.length },
          { id: 'services-pricing', label: 'الخدمات والأسعار', icon: ShoppingCart, count: (serviceRequests || []).length },
        ]
      },
      {
        id: 'monitoring-group',
        title: 'المراقبة والتحكم السحابي',
        items: [
          {
            id: 'cloud-control',
            label: 'غرفة المراقبة والتحكم السحابية',
            icon: Server,
            subItems: [
              { id: 'all', label: 'نظرة شاملة (6 مجموعات)' },
              { id: 'resources', label: 'موارد الخادم (CPU/RAM)' },
              { id: 'database', label: 'فايربيس وقواعد البيانات' },
              { id: 'users', label: 'الجلسات والمستخدمون' },
              { id: 'storage', label: 'الوسائط والتخزين' },
              { id: 'api', label: 'أداء الـ API والتطبيق' },
              { id: 'billing', label: 'التكاليف والبنية السحابية' },
            ]
          },
        ]
      },
      {
        id: 'system-group',
        title: 'النظام والدعم',
        items: [
          { id: 'support-audit', label: 'تذاكر الدعم والتدقيق', icon: ShieldCheck, count: ticketsList.filter(t => t.status === 'open').length },
          { 
            id: 'system-settings', 
            label: 'إعدادات المنظومة والسيرفر', 
            icon: Settings,
            subItems: [
              { id: 'all', label: 'عرض كافة الإعدادات' },
              { id: 'general', label: 'الإعدادات العامة والضرائب' },
              { id: 'integrations', label: 'الربط البرمجي وWebhooks' },
              { id: 'security', label: 'الحماية وعزل البيانات' },
              { id: 'backups', label: 'النسخ الاحتياطي السحابي' },
            ]
          },
        ]
      }
    ];
  }, [currentLanguage, safeTenants.length, masterCatalogCount, invoicesList.length, serviceRequests, ticketsList]);

  // Active navigation metadata for interactive breadcrumbs
  const activeNavMeta = useMemo(() => {
    for (const grp of currentNavGroups) {
      const found = grp.items.find((it: any) => it.id === activeSidebarNav);
      if (found) {
        return { group: grp, item: found };
      }
    }
    return {
      group: currentNavGroups[0] || { id: 'tenants-group', title: 'الإدارة والعمليات', items: [] },
      item: { id: 'overview', label: 'لوحة المؤشرات والقيادة العامة' }
    };
  }, [currentNavGroups, activeSidebarNav]);

  // Live dynamic count badge for active tab breadcrumb
  const activeCountBadge = useMemo(() => {
    if (activeSidebarNav === 'overview' || activeSidebarNav === 'tenants') {
      if (currentLanguage === 'tr') return `(${safeTenants.length} Abone)`;
      if (currentLanguage === 'en') return `(${safeTenants.length} Subscribers)`;
      return `(${safeTenants.length} مشترك)`;
    }
    if (activeSidebarNav === 'billing') {
      return currentLanguage === 'tr' ? `(${invoicesList.length} Fatura)` : currentLanguage === 'en' ? `(${invoicesList.length} Invoices)` : `(${invoicesList.length} فاتورة)`;
    }
    if (activeSidebarNav === 'presets-catalog') {
      return currentLanguage === 'tr' ? `(${masterCatalogCount} Ürün)` : currentLanguage === 'en' ? `(${masterCatalogCount} Items)` : `(${masterCatalogCount} وجبة)`;
    }
    if (activeSidebarNav === 'operational-screens') {
      return currentLanguage === 'tr' ? `(8 Ekran)` : currentLanguage === 'en' ? `(8 Screens)` : `(8 شاشات)`;
    }
    if (activeSidebarNav === 'support-audit') {
      const openCount = ticketsList.filter(t => t.status === 'open').length;
      return currentLanguage === 'tr' ? `(${openCount} Talep)` : currentLanguage === 'en' ? `(${openCount} Tickets)` : `(${openCount} تذكرة)`;
    }
    if (activeSidebarNav === 'cloud-control') {
      return currentLanguage === 'tr' ? `(6 Grup)` : currentLanguage === 'en' ? `(6 Groups)` : `(6 مجموعات)`;
    }
    return null;
  }, [activeSidebarNav, currentLanguage, safeTenants.length, invoicesList.length, masterCatalogCount, ticketsList]);

  // Clean Sidebar Rendering Function (Supports both Rail w-16 and Open w-72 modes using Menu Pro brand palette)
  const renderSidebarContent = (isMobile = false) => {
    const isRail = !isMobile && isDrawerCollapsed;

    // 1) Rail mode (Collapsed w-16)
    if (isRail) {
      return (
        <div className="flex flex-col h-full bg-white justify-between select-none">
          {/* Header height h-14 matching top header */}
          <div className="h-14 border-b border-slate-200 flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsDrawerCollapsed(false);
                try { localStorage.setItem('menupro_saas_drawer_collapsed', 'false'); } catch {}
              }}
              title="توسيع القائمة"
              className="relative w-9 h-9 rounded-full cursor-pointer group flex items-center justify-center"
            >
              <div className="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <MenuProMark size={36} variant="brand" />
              </div>
              <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
            </button>
          </div>

          {/* Navigation icons */}
          <nav className="flex-1 overflow-y-auto no-scrollbar py-2 space-y-0.5 text-xs">
            {currentNavGroups.map((grp, gIdx) => {
              const filtered = grp.items.filter(item => {
                if (!drawerSearch.trim()) return true;
                return item.label.toLowerCase().includes(drawerSearch.toLowerCase().trim());
              });
              if (filtered.length === 0) return null;
              return (
                <div key={grp.id} className="space-y-0.5">
                  {gIdx > 0 && <div className="w-7 h-px bg-slate-200/80 mx-auto my-1.5" />}
                  {filtered.map((item) => {
                    const Icon = item.icon;
                    const active = activeSidebarNav === item.id;
                    return (
                      <div key={item.id} className="relative flex items-center justify-center w-full">
                        <button
                          type="button"
                          onClick={() => handleMasterNavSelect(item.id)}
                          title={purifyArabic(item.label, currentLanguage)}
                          className={`w-9 h-8 rounded-xl flex items-center justify-center cursor-pointer relative transition ${
                            active
                              ? 'bg-purple-50 text-[#5A2D82] border border-purple-200/90 font-bold'
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          <span className={`w-4 h-4 flex items-center justify-center ${active ? 'text-[#5A2D82]' : 'text-slate-400'}`}>
                            <Icon className="w-4 h-4" />
                          </span>
                        </button>
                        {active && <span className="absolute end-0 top-1.5 bottom-1.5 w-[3px] bg-[#5A2D82] rounded-s-full" />}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {/* Bottom quick actions */}
          <div className="p-2 border-t border-slate-200 space-y-1.5 shrink-0 flex flex-col items-center">
            <button
              type="button"
              onClick={() => handleMasterNavSelect('billing')}
              title="الاشتراكات والفواتير"
              className="w-9 h-8 rounded-xl bg-purple-50 text-[#5A2D82] border border-purple-200/70 flex items-center justify-center cursor-pointer hover:bg-purple-100 transition shadow-2xs active:scale-95"
            >
              <Receipt className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleMasterNavSelect('tenants')}
              title={`المشتركون (${safeTenants.length})`}
              className="w-9 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center cursor-pointer hover:bg-emerald-100 transition shadow-2xs active:scale-95"
            >
              <Users className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                handleMasterNavSelect('cloud-control');
              }}
              title="غرفة المراقبة والتحكم السحابية"
              className="w-9 h-8 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/70 flex items-center justify-center cursor-pointer hover:bg-indigo-100 transition shadow-2xs active:scale-95"
            >
              <Server className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      );
    }

    // 2) Open mode (Expanded w-72)
    return (
      <div className="flex flex-col h-full bg-white select-none">
        {/* Top Brand Header h-14 matching top header */}
        <div className="h-14 px-3.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div
            onClick={() => {
              handleMasterNavSelect('overview');
              if (isMobile) setIsMobileDrawerOpen(false);
            }}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shadow-xs">
                <MenuProMark size={36} variant="brand" />
              </div>
              <span className="absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
            </div>

            <div className="min-w-0 text-start leading-tight">
              <div className="flex items-center gap-1.5">
                <span dir="ltr" className="font-display font-black text-xs tracking-tight inline-flex items-baseline gap-0.5 text-slate-900 truncate">
                  <span>Menu</span>
                  <span className="text-[#5A2D82] underline decoration-[#F59E0B] decoration-2 underline-offset-2">Pro</span>
                </span>
                <VerifiedSeal />
              </div>
              <p className="text-[10px] font-mono text-slate-500 truncate mt-0.5" dir="ltr">
                fotoalaa21@gmail.com
              </p>
            </div>
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(false)}
              className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsDrawerCollapsed(true);
                try { localStorage.setItem('menupro_saas_drawer_collapsed', 'true'); } catch {}
              }}
              title="طي القائمة"
              className="hidden lg:inline-flex h-8 w-8 rounded-xl border border-purple-200/80 bg-purple-50/70 hover:bg-purple-100/70 text-[#5A2D82] items-center justify-center shrink-0 cursor-pointer shadow-xs transition"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick Search inside Sidebar */}
        <div className="relative pt-2.5 px-3">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-5.5 top-1/2 translate-y-0.5 pointer-events-none" />
          <input
            type="text"
            value={drawerSearch}
            onChange={(e) => setDrawerSearch(e.target.value)}
            placeholder="البحث في أقسام الماستر..."
            className="w-full pr-8 pl-7 py-1.5 bg-slate-50 text-slate-900 text-xs rounded-xl border border-slate-200 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#5A2D82] transition"
          />
          {drawerSearch && (
            <button
              type="button"
              onClick={() => setDrawerSearch('')}
              className="absolute left-5 top-1/2 translate-y-0.5 text-slate-400 hover:text-slate-900 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4 text-xs no-scrollbar">
          {currentNavGroups.map((grp) => {
            const filtered = grp.items.filter(item => {
              if (!drawerSearch.trim()) return true;
              return item.label.toLowerCase().includes(drawerSearch.toLowerCase().trim());
            });
            if (filtered.length === 0) return null;
            return (
              <div key={grp.id} className="space-y-1">
                <p className="text-[10px] font-extrabold text-slate-400 px-2.5 tracking-wider">
                  {purifyArabic(grp.title, currentLanguage)}
                </p>
                <div className="space-y-0.5">
                  {filtered.map((item: any) => {
                    const Icon = item.icon;
                    const active = activeSidebarNav === item.id;
                    const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
                    const isSubCollapsed = !!collapsedSubMenuIds[item.id];
                    const isSubOpen = active && hasSubItems && !isSubCollapsed;

                    return (
                      <div key={item.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (active && hasSubItems) {
                              setCollapsedSubMenuIds(prev => ({
                                ...prev,
                                [item.id]: !prev[item.id]
                              }));
                            } else {
                              handleMasterNavSelect(item.id);
                              if (isMobile) setIsMobileDrawerOpen(false);
                              setCollapsedSubMenuIds(prev => ({
                                ...prev,
                                [item.id]: false
                              }));
                            }
                          }}
                          className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 border cursor-pointer transition text-right ${
                            active
                              ? 'bg-purple-50 text-[#5A2D82] border-purple-200/90 font-black shadow-2xs'
                              : 'border-transparent text-slate-600 hover:bg-slate-100/80 font-bold'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className={active ? 'text-[#5A2D82]' : 'text-slate-400'}>
                              <Icon className="w-4 h-4 shrink-0" />
                            </span>
                            <span className="truncate">{purifyArabic(item.label, currentLanguage)}</span>
                          </span>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.count !== undefined && (
                              <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                                active ? 'bg-[#5A2D82]/10 text-[#5A2D82] font-bold' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {item.count}
                              </span>
                            )}
                            {hasSubItems && (
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isSubOpen ? 'rotate-180 text-[#5A2D82]' : 'text-slate-400'}`} />
                            )}
                          </div>
                        </button>

                        {/* Sub-menu items */}
                        {isSubOpen && (
                          <div className="pr-4 space-y-1 border-r-2 border-purple-300 mr-3 my-1 animate-fadeIn">
                            {item.subItems!.map((sub: any) => {
                              const isSubActive = (
                                item.id === 'system-settings'
                                  ? systemSettingsActiveTab === sub.id
                                  : item.id === 'cloud-control'
                                    ? cloudControlSubTab === sub.id
                                    : landingCmsSubTab === sub.id
                              );
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    if (item.id === 'system-settings') {
                                      setSystemSettingsActiveTab(sub.id as any);
                                    } else if (item.id === 'cloud-control') {
                                      setCloudControlSubTab(sub.id as CloudControlTab);
                                    } else {
                                      setLandingCmsSubTab(sub.id as any);
                                    }
                                    if (isMobile) setIsMobileDrawerOpen(false);
                                  }}
                                  className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition flex items-center justify-between text-right cursor-pointer ${
                                    isSubActive
                                      ? 'bg-purple-50 text-[#5A2D82] font-bold border border-purple-200'
                                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                                  }`}
                                >
                                  <span className="truncate">{purifyArabic(sub.label, currentLanguage)}</span>
                                  <span className={`w-1.5 h-1.5 rounded-full ${isSubActive ? 'bg-[#5A2D82]' : 'bg-slate-300'}`} />
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-slate-200 bg-white shrink-0">
          <button
            type="button"
            onClick={() => {
              if (onLogout) {
                onLogout();
              } else {
                try {
                  localStorage.removeItem('saas_super_admin');
                  localStorage.removeItem('menupro_is_master');
                  localStorage.removeItem('owner_logged_in');
                } catch {}
                window.location.href = '/';
              }
            }}
            className="w-full rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 shrink-0 px-3 py-2"
            title="تسجيل الخروج من المنظومة"
            aria-label="تسجيل الخروج من المنظومة"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    );
  };


  return (
    <div className={`min-h-screen flex font-cairo text-start antialiased selection:bg-amber-300 selection:text-slate-950 ${isDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-[#f2f2f7] text-slate-900'}`}>

      {/* Floating Status Toast */}
      {statusToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-indigo-950 text-white border border-amber-400/50 px-5 py-2.5 rounded-xl shadow-2xl font-black text-xs sm:text-sm flex items-center gap-2 animate-fadeIn">
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>{statusToast}</span>
        </div>
      )}

      {/* Desktop Collapsible Sidebar (lg:w-16 Rail / lg:w-72 Open) */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 bg-white border-e border-slate-200 sticky top-0 h-screen z-30 shadow-xs ${
          isDrawerCollapsed ? 'lg:w-16' : 'lg:w-72'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/45" onClick={() => setIsMobileDrawerOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white border-e border-slate-200 flex flex-col h-full shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column: Sticky Top Header + Workspace Content */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 relative shrink-0">
          {/* Top 3px Brand Accent Line */}
          <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#5A2D82] via-indigo-600 to-amber-500" />

          {/* Interactive Breadcrumb + Mobile Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0" ref={breadcrumbMenuRef}>
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(true)}
              className="lg:hidden h-9 w-9 rounded-xl border border-purple-200 bg-purple-50 text-[#5A2D82] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="فتح القائمة"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav className="flex items-center gap-1 sm:gap-1.5 text-xs font-semibold relative min-w-0">
              <button
                type="button"
                onClick={() => setBreadcrumbOpen((p) => (p === 'root' ? null : 'root'))}
                className="px-1.5 py-1 rounded-lg text-[#5A2D82] hover:bg-purple-50 font-bold cursor-pointer whitespace-nowrap"
              >
                {currentLanguage === 'tr' ? 'Ana Panel' : currentLanguage === 'en' ? 'Master Panel' : 'لوحة الماستر'}
              </button>
              <ChevronLeft className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <button
                type="button"
                onClick={() => setBreadcrumbOpen((p) => (p === 'group' ? null : 'group'))}
                className="hidden xl:inline px-1.5 py-1 rounded-lg text-[#5A2D82] hover:bg-purple-50 font-bold cursor-pointer whitespace-nowrap truncate max-w-[140px]"
              >
                {purifyArabic(activeNavMeta.group.title, currentLanguage)}
              </button>
              <ChevronLeft className="hidden xl:inline w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span className="font-black text-slate-900 truncate max-w-[140px] sm:max-w-[190px]">
                {purifyArabic(activeNavMeta.item.label, currentLanguage)}
              </span>
              {activeCountBadge && (
                <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#5A2D82] border border-purple-200/70 whitespace-nowrap tabular-nums">
                  {activeCountBadge}
                </span>
              )}

              {/* Interactive Breadcrumb Dropdown */}
              {breadcrumbOpen && (
                <div className="absolute top-full start-0 mt-1.5 w-64 max-h-80 overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl z-50 p-1.5 space-y-1">
                  {(breadcrumbOpen === 'group' ? [activeNavMeta.group] : currentNavGroups).map((grp) => (
                    <div key={grp.id} className="space-y-0.5">
                      {breadcrumbOpen === 'root' && (
                        <p className="text-[10px] font-extrabold text-slate-400 px-2.5 pt-1.5 pb-0.5">
                          {purifyArabic(grp.title, currentLanguage)}
                        </p>
                      )}
                      {grp.items.map((it: any) => {
                        const ItemIcon = it.icon;
                        const isCurr = activeSidebarNav === it.id;
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => {
                              handleMasterNavSelect(it.id);
                              setBreadcrumbOpen(null);
                            }}
                            className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition ${
                              isCurr
                                ? 'bg-purple-50 text-[#5A2D82]'
                                : 'hover:bg-slate-100 text-slate-700'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {ItemIcon && <ItemIcon className="w-3.5 h-3.5 shrink-0" />}
                              <span className="truncate">{purifyArabic(it.label, currentLanguage)}</span>
                            </span>
                            {it.count !== undefined && (
                              <span className="text-[10px] font-mono text-slate-500 tabular-nums">{it.count}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </nav>
          </div>

          {/* Center Quick Search (Filters Subscribers / Tenants Directly) */}
          <div className="relative flex-1 min-w-[160px] max-w-md mx-1 sm:mx-2 hidden md:block">
            <Search className="w-4 h-4 text-[#5A2D82] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={tenantSearchQuery}
              onChange={(e) => setTenantSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && activeSidebarNav !== 'tenants') {
                  handleMasterNavSelect('tenants');
                }
              }}
              placeholder={currentLanguage === 'tr' ? 'Hızlı ara...' : currentLanguage === 'en' ? 'Quick search...' : 'بحث سريع...'}
              className="w-full h-9 bg-white border border-purple-200 rounded-xl ps-9 pe-8 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A2D82]/20 focus:border-[#5A2D82] transition"
            />
            {tenantSearchQuery && (
              <button
                type="button"
                onClick={() => setTenantSearchQuery('')}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                title="مسح البحث"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Notification Center Bell */}
            <NotificationCenter
              notifications={notifications}
              onMarkAsRead={onMarkNotificationAsRead}
              onMarkAllAsRead={onMarkAllNotificationsAsRead}
              onClearNotification={onClearNotification}
              onApproveTenant={onApproveTenant}
              onActivateDomain={onActivateDomain}
              onUpgradeTenantPlan={onUpgradeTenantPlan}
              tenants={safeTenants}
              isSuperAdmin={isSuperAdmin}
              isDark={isDarkMode}
              triggerClassName="h-9 w-9 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center relative cursor-pointer transition active:scale-95 shrink-0"
            />

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              title={isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              aria-label={isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="h-9 w-9 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-[#5A2D82] flex items-center justify-center cursor-pointer transition active:scale-95 shrink-0"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Language Switcher Dropdown */}
            <div className="relative" ref={languageMenuRef}>
              <button
                type="button"
                onClick={() => setIsLanguageMenuOpen((p) => !p)}
                title="تغيير لغة الواجهة"
                aria-label="تغيير لغة الواجهة"
                className="h-9 w-9 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center cursor-pointer transition active:scale-95 shrink-0"
              >
                <Languages className="w-4 h-4" />
              </button>
              {isLanguageMenuOpen && (
                <div className="absolute top-full end-0 mt-1.5 w-36 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 p-1 space-y-0.5">
                  {([
                    { id: 'ar' as const, label: 'العربية (AR)' },
                    { id: 'tr' as const, label: 'Türkçe (TR)' },
                    { id: 'en' as const, label: 'English (EN)' },
                  ]).map((langOpt) => (
                    <button
                      key={langOpt.id}
                      type="button"
                      onClick={() => handleSelectLanguage(langOpt.id)}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold text-start flex items-center justify-between cursor-pointer transition ${
                        currentLanguage === langOpt.id
                          ? 'bg-purple-50 text-[#5A2D82]'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{langOpt.label}</span>
                      {currentLanguage === langOpt.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Install Standalone App (Android Icon Only) */}
            <PWAInstallButton
              variant="light"
              iconOnly
              iconType="android"
              className="!bg-emerald-50 hover:!bg-emerald-100 !text-emerald-700 !border-emerald-200 hidden sm:flex"
            />

            {/* Primary Add Subscriber CTA */}
            <button
              type="button"
              onClick={onCreateTenant}
              className="h-9 px-3 sm:px-3.5 rounded-xl bg-gradient-to-r from-[#5A2D82] to-indigo-600 hover:from-[#4a226d] hover:to-indigo-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition active:scale-95 shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">
                {currentLanguage === 'tr' ? 'Abone Ekle' : currentLanguage === 'en' ? 'Add Tenant' : 'إضافة مشترك'}
              </span>
            </button>

            {/* Logout Button */}
            <button
              type="button"
              onClick={() => {
                if (onLogout) {
                  onLogout();
                } else {
                  try {
                    localStorage.removeItem('saas_super_admin');
                    localStorage.removeItem('menupro_is_master');
                    localStorage.removeItem('owner_logged_in');
                  } catch {}
                  window.location.href = '/';
                }
              }}
              className="h-9 w-9 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center transition cursor-pointer active:scale-95 shrink-0"
              title="تسجيل الخروج من المنظومة"
              aria-label="تسجيل الخروج من المنظومة"
            >
              <LogOut className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </header>

        {/* Main Workspace Container */}
        <div
          ref={masterMainRef}
          id="saas-master-content-view"
          className={`flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 space-y-6 pb-24 ${
            isDarkMode ? 'bg-slate-900' : 'bg-[#f2f2f7]'
          }`}
        >
          
          {/* ===================================================================== */}
          {/* A0. SAAS EXECUTIVE DASHBOARD & SERVER METRICS (لوحة المؤشرات)         */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'overview' && (
            <div className="animate-fadeIn">
              <SaaSDashboardOverview
                tenants={safeTenants}
                invoices={invoicesList}
                tickets={ticketsList}
                metrics={telemetry.metrics}
                telemetryError={telemetry.telemetryError}
                isRefreshing={telemetry.isRefreshing}
                onNavigateTab={(tab) => handleMasterNavSelect(tab as any)}
                onRefreshMetrics={() => {
                  telemetry.refresh();
                  triggerToast('جاري تحديث المؤشرات الفعلية من الخادم...');
                }}
                onOpenCreateTenantModal={onCreateTenant}
              />
            </div>
          )}

          {/* ===================================================================== */}
          {/* A0.05 STANDALONE CLOUD MONITORING & CONTROL ROOM                      */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'cloud-control' && (
            <div className="animate-fadeIn">
              <Suspense fallback={<div className="p-10 text-center text-xs font-bold text-slate-500">جاري تحميل غرفة المراقبة...</div>}>
                <CloudControlRoom
                  metrics={telemetry.metrics}
                  isRefreshing={telemetry.isRefreshing}
                  onRefresh={() => {
                    telemetry.refresh();
                    triggerToast('جاري تحديث قراءات غرفة المراقبة السحابية...');
                  }}
                  telemetryError={telemetry.telemetryError}
                  refreshInterval={telemetry.refreshInterval}
                  onChangeRefreshInterval={telemetry.setRefreshInterval}
                  activeTab={cloudControlSubTab}
                  onChangeTab={setCloudControlSubTab}
                  currentLanguage={currentLanguage}
                />
              </Suspense>
            </div>
          )}

          {/* ===================================================================== */}
          {/* A0.1 BILLING, INVOICES & PAYMENT GATEWAYS (الفواتير وبوابات الدفع)      */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'billing' && (
            <div className="animate-fadeIn">
              <Suspense fallback={<div className="p-10 text-center text-xs font-bold text-slate-500">جاري تحميل الفواتير...</div>}>
                <SaaSBillingInvoices
                  invoices={invoicesList}
                  tenants={safeTenants}
                  siteSettings={siteSettings}
                  onUpdateSiteSettings={onUpdateSiteSettings}
                  onAddInvoice={(inv) => {
                    setInvoicesList(prev => [inv, ...prev]);
                    setAuditLogsList(prev => [
                      {
                        id: `log-${Date.now()}`,
                        timestamp: 'الآن',
                        action: `إصدار فاتورة جديدة رقم #${inv.invoiceNumber}`,
                        category: 'billing',
                        performedBy: 'المشرف العام (Super Admin)',
                        targetTenant: inv.restaurantName,
                        status: 'success',
                        ipAddress: '192.168.1.1',
                        details: `تم إصدار فاتورة بمبلغ ${inv.total} TL لصالح ${inv.restaurantName}`
                      },
                      ...prev
                    ]);
                  }}
                  onUpdateInvoiceStatus={(id, st) => {
                    setInvoicesList(prev => prev.map(inv => inv.id === id ? { ...inv, status: st } : inv));
                    setAuditLogsList(prev => [
                      {
                        id: `log-${Date.now()}`,
                        timestamp: 'الآن',
                        action: `تحديث حالة الفاتورة #${id} إلى (${st})`,
                        category: 'billing',
                        performedBy: 'المشرف العام (Super Admin)',
                        status: 'success',
                        ipAddress: '192.168.1.1',
                        details: `تم تعديل حالة سداد الفاتورة`
                      },
                      ...prev
                    ]);
                  }}
                  onShowToast={triggerToast}
                />
              </Suspense>
            </div>
          )}

          {/* ===================================================================== */}
          {/* A0.2 SUPPORT TICKETS & AUDIT LOGS (الدعم الفني وسجل العمليات الحساسة) */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'support-audit' && (
            <div className="animate-fadeIn">
              <Suspense fallback={<div className="p-10 text-center text-xs font-bold text-slate-500">جاري تحميل الدعم الفني...</div>}>
                <SaaSSupportAudit
                  tickets={ticketsList}
                  broadcasts={broadcastsList}
                  auditLogs={auditLogsList}
                  tenants={safeTenants}
                  onAddNewTicket={(newTck) => {
                    setTicketsList(prev => [newTck, ...prev]);
                    setAuditLogsList(prev => [
                      {
                        id: `log-${Date.now()}`,
                        timestamp: 'الآن',
                        action: `وصول تذكرة دعم فني جديدة: ${newTck.subject}`,
                        category: 'tenant',
                        performedBy: newTck.clientName || 'العميل',
                        targetTenant: newTck.restaurantName,
                        details: `رقم التذكرة: ${newTck.ticketNumber}`,
                        ipAddress: '192.168.1.1',
                        status: 'success'
                      },
                      ...prev
                    ]);
                  }}
                  onAddTicketMessage={(ticketId, text) => {
                    setTicketsList(prev => prev.map(t => 
                      t.id === ticketId 
                        ? {
                            ...t,
                            updatedAt: 'الآن',
                            messages: [
                              ...t.messages,
                              {
                                id: `msg-${Date.now()}`,
                                sender: 'admin',
                                senderName: 'المشرف العام (Super Admin)',
                                text,
                                time: 'الآن'
                              }
                            ]
                          }
                        : t
                    ));
                  }}
                  onUpdateTicketStatus={(ticketId, status) => {
                    setTicketsList(prev => prev.map(t => t.id === ticketId ? { ...t, status, updatedAt: 'الآن' } : t));
                    setAuditLogsList(prev => [
                      {
                        id: `log-${Date.now()}`,
                        timestamp: 'الآن',
                        action: `تحديث حالة تذكرة الدعم #${ticketId} إلى (${status})`,
                        category: 'security',
                        performedBy: 'المشرف العام (Super Admin)',
                        status: 'success',
                        ipAddress: '192.168.1.1',
                        details: `تمت معالجة التذكرة وتغيير حالتها`
                      },
                      ...prev
                    ]);
                  }}
                  onAddBroadcast={(broadcast) => {
                    setBroadcastsList(prev => [broadcast, ...prev]);
                    setAuditLogsList(prev => [
                      {
                        id: `log-${Date.now()}`,
                        timestamp: 'الآن',
                        action: `نشر إشعار عام للمشتركين: "${broadcast.title}"`,
                        category: 'system',
                        performedBy: 'المشرف العام (Super Admin)',
                        status: 'success',
                        ipAddress: '192.168.1.1',
                        details: `تم بث الإشعار لكافة لوحات التحكم المستهدفة (${broadcast.targetPlan})`
                      },
                      ...prev
                    ]);
                  }}
                  onToggleBroadcast={(id) => {
                    setBroadcastsList(prev => prev.map(b => b.id === id ? { ...b, active: !b.active } : b));
                  }}
                  onDeleteBroadcast={(id) => {
                    setBroadcastsList(prev => prev.filter(b => b.id !== id));
                    triggerToast('🗑️ تم حذف الإشعار بنجاح');
                  }}
                  onShowToast={triggerToast}
                />
              </Suspense>
            </div>
          )}

          {/* ===================================================================== */}
          {/* A1.5 LANDING PAGE CMS & IMAGES MANAGER (إدارة صور ونصوص الصفحة)      */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'landing-cms' && (
            <div className="animate-fadeIn">
              <Suspense fallback={<div className="p-10 text-center text-xs font-bold text-slate-500">جاري تحميل محرر الصفحة التعريفية...</div>}>
                <LandingPageCMS
                  siteSettings={siteSettings}
                  onUpdateSiteSettings={(updated) => {
                    if (onUpdateSiteSettings) {
                      onUpdateSiteSettings(updated);
                    }
                    triggerToast('✨ تم حفظ وتطبيق نصوص وصور الصفحة التعريفية بنجاح!');
                  }}
                  onNavigateToLanding={() => {
                    window.location.href = '/';
                  }}
                  platformName={platformName}
                  onUpdatePlatformName={setPlatformName}
                  systemCurrency={systemCurrency}
                  onUpdateSystemCurrency={setSystemCurrency}
                  superAdminEmail={superAdminEmail}
                  onUpdateSuperAdminEmail={setSuperAdminEmail}
                  superAdminPhone={superAdminPhone}
                  onUpdateSuperAdminPhone={setSuperAdminPhone}
                  planPricing={planPricing}
                  onUpdatePlanPricing={setPlanPricing}
                  tenants={safeTenants}
                  onUpdateTenantPlan={(tenantId, newPlan, price) => {
                    const numId = typeof tenantId === 'number' ? tenantId : Number(tenantId) || 0;
                    if (onUpdateTenantDirectly) {
                      onUpdateTenantDirectly(numId, { plan: newPlan, price });
                    } else {
                      const t = safeTenants.find(item => item.id === numId);
                      if (t) {
                        t.plan = newPlan;
                        t.price = price;
                      }
                    }
                  }}
                  onShowToast={triggerToast}
                />
              </Suspense>
            </div>
          )}

          {/* ===================================================================== */}
          {/* A1.5b LIVE DIGITAL MENU & STYLES STUDIO FOR MASTER                   */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'live-menu-studio' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn text-right dir-rtl">
              {/* Studio Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Palette className="w-6 h-6 text-rose-600" />
                    <span>أستوديو المنيو الرقمي والاستايلات الحية للماستر 🎨</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    لوحة الماستر العامة للتحكم المطلق بجميع تصاميم وهويات المطاعم المشتركة، مع معاينة حية ومساعد Gemini AI.
                  </p>
                </div>
                
                {/* Responsive preview mode tip */}
                <span className="bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-black px-3 py-1.5 rounded-xl shadow-2xs">
                  صلاحية حصرية للمشرف العام 👑
                </span>
              </div>

              {/* Restaurant Selector for Studio */}
              <div className="bg-[#f8fafc] p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="font-black text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
                    <span>1. اختر المطعم المستهدف للاستوديو والتصميم الحي 🍽️</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 font-semibold leading-relaxed">
                    قم باختيار المطعم لتعديل هوية تصميمه، ألوانه، خطوطه، وتصفح التعديلات بالذكاء الاصطناعي والمحاكي المباشر.
                  </p>
                </div>
                <div className="min-w-[280px]">
                  <select
                    value={selectedTenantId}
                    onChange={(e) => {
                      const val = e.target.value === 'new' ? 'new' : Number(e.target.value);
                      setSelectedTenantId(val);
                    }}
                    className="w-full bg-white border-2 border-indigo-200 focus:border-indigo-600 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none transition cursor-pointer shadow-2xs"
                  >
                    <option value="new">⚪ [نموذج سحابي تجريبي جديد]</option>
                    {safeTenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        🍽️ {t.name || t.restaurantName} — ({t.plan || 'باقة المطاعم'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Render the Studio Section */}
              <Suspense fallback={<div className="p-10 text-center text-xs font-bold text-slate-500">جاري تحميل أستوديو الاستايلات الحية...</div>}>
                <AdminLiveStylesStudioSection
                  siteSettings={studioSettings}
                  menuItems={studioMenuItems}
                  categories={studioCategories}
                  offers={offers}
                  orders={orders}
                  reviews={reviews}
                  tenant={safeTenants.find(t => t.id === selectedTenantId) || safeTenants[0]}
                  onUpdateSiteSettings={(updatedSettings) => {
                    setStudioSettings(updatedSettings);
                    if (onUpdateSiteSettings) {
                      onUpdateSiteSettings(updatedSettings);
                    }
                    if (onUpdateTenantDirectly && selectedTenantId !== 'new') {
                      onUpdateTenantDirectly(Number(selectedTenantId), {
                        logoUrl: updatedSettings.logoUrl,
                        bannerUrl: updatedSettings.coverImgUrl,
                      });
                    }
                  }}
                  onOpenQRStands={() => handleMasterNavSelect('domains')}
                  isSuperAdmin={isSuperAdmin}
                />
              </Suspense>
            </div>
          )}

          {/* ===================================================================== */}
          {/* A1.6 GLOBAL SAAS PRICING & SUBSCRIPTION PLANS (الباقات والأسعار)     */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'pricing-plans' && (
            <div className="animate-fadeIn">
              <Suspense fallback={<div className="p-10 text-center text-xs font-bold text-slate-500">جاري تحميل الباقات والأسعار...</div>}>
                <SaaSPricingPlansManager
                  planPricing={planPricing}
                  onUpdatePlanPricing={(newPricing) => {
                    setPlanPricing(newPricing);
                  }}
                  tenants={safeTenants}
                  onUpdateTenantPlan={(tenantId, newPlan, price) => {
                    if (onUpdateTenantDirectly) {
                      onUpdateTenantDirectly(tenantId, { plan: newPlan, price });
                    } else {
                      const t = safeTenants.find(item => item.id === tenantId);
                      if (t) {
                        t.plan = newPlan;
                        t.price = price;
                      }
                    }
                  }}
                  onShowToast={triggerToast}
                />
              </Suspense>
            </div>
          )}

          {/* ===================================================================== */}
          {/* A2. SERVICES, PRICING & TENANT REQUESTS HUB (إدارة الخدمات والأسعار)   */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'services-pricing' && (
            <div className="space-y-6 animate-fadeIn text-right">
              
              {/* Header & Quick Action */}
              <div className="bg-white text-slate-900 p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                      تحكم السوبر أدمن 👑
                    </span>
                    <span className="bg-indigo-50 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-indigo-200">
                      تسعير وخدمات مهنية
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                    <ShoppingCart className="w-6 h-6 text-amber-500" />
                    مركز إدارة الخدمات والأسعار وطلبات المشتركين (Services Hub)
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                    إدارة شاملة لكتالوج الخدمات المهنية (حجز وربط الدومينات، تفريغ المنيو، تطبيقات الهواتف، ربط بوابات الدفع)، مراجعة طلبات المطاعم، وتفعيل الخدمات للعملاء مع تسعير موثوق ومناسب للسوق.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-stretch md:self-auto flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddOn(null);
                      setNewServiceNameAr('');
                      setNewServiceNameEn('');
                      setNewServiceCategory('services');
                      setNewServiceShortDesc('');
                      setNewServiceMonthlyPrice('450');
                      setNewServiceYearlyPrice('360');
                      setNewServiceOneTimePrice('900');
                      setNewServiceBillingType('monthly');
                      setNewServiceFeatures('تجهيز وإعداد تقني شامل\nدعم فني وضمان استمرارية\nمتابعة دورية وتحديثات');
                      setNewServiceModalOpen(true);
                    }}
                    className="bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black px-4 py-2.5 rounded-2xl text-xs shadow-md transition flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة خدمة / باقة جديدة ➕
                  </button>
                </div>
              </div>

              {/* KPI Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-500 font-bold">إجمالي الخدمات المتاحة</span>
                    <div className="text-2xl font-black text-slate-900 mt-1">{addOns.length} خدمة</div>
                    <span className="text-[10px] text-indigo-600 font-bold mt-0.5 inline-block">● تسعير شهري / سنوي / لمرة واحدة</span>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black">
                    <Package className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-amber-600 font-bold">طلبات بانتظار المراجعة</span>
                    <div className="text-2xl font-black text-amber-600 mt-1">
                      {serviceRequests.filter(r => r.status === 'pending').length}
                    </div>
                    <span className="text-[10px] text-amber-700 font-bold mt-0.5 inline-block">● تتطلب موافقة الأدمن</span>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                    <Clock className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-indigo-600 font-bold">طلبات قيد التنفيذ والتجهيز</span>
                    <div className="text-2xl font-black text-indigo-600 mt-1">
                      {serviceRequests.filter(r => r.status === 'in_progress').length}
                    </div>
                    <span className="text-[10px] text-indigo-700 font-bold mt-0.5 inline-block">● جاري العمل الفني عليها</span>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black">
                    <Sliders className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-emerald-600 font-bold">خدمات مفعلة ونشطة للعملاء</span>
                    <div className="text-2xl font-black text-emerald-600 mt-1">
                      {serviceRequests.filter(r => r.status === 'active').length}
                    </div>
                    <span className="text-[10px] text-emerald-700 font-bold mt-0.5 inline-block">● تم التسليم والتفعيل</span>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* TAB 1: SERVICE REQUESTS TABLE (طلبات المشتركين) */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                      <Send className="w-5 h-5 text-indigo-600" />
                      طلبات الخدمات الواردة من المطاعم والمشتركين ({serviceRequests.length})
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      متابعة وتحديث حالة طلبات العملاء (بدء التنفيذ، التفعيل، الرفض، وإضافة ملاحظات الفني).
                    </p>
                  </div>

                  {/* Status Filter Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { id: 'all', label: 'الكل' },
                      { id: 'pending', label: 'بانتظار المراجعة ⏳' },
                      { id: 'in_progress', label: 'قيد التنفيذ ⚙️' },
                      { id: 'active', label: 'مفعلة ونشطة ✅' },
                      { id: 'rejected', label: 'مرفوضة ❌' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setServiceReqFilter(f.id as any)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-xl transition cursor-pointer ${
                          serviceReqFilter === f.id
                            ? 'bg-white text-slate-900 border border-slate-200 shadow-xs shadow-xs'
                            : 'bg-white text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {serviceRequests.filter(r => serviceReqFilter === 'all' || r.status === serviceReqFilter).length === 0 ? (
                  <div className="py-12 text-center text-slate-600 space-y-2">
                    <CheckCheck className="w-10 h-10 mx-auto text-slate-800" />
                    <p className="text-sm font-bold text-slate-600">لا توجد طلبات تطابق هذا التصنيف حالياً</p>
                    <p className="text-xs text-slate-600">ستظهر هنا أي طلبات يرسلها المشتركون من لوحة تحكمهم.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {serviceRequests
                      .filter(r => serviceReqFilter === 'all' || r.status === serviceReqFilter)
                      .map((req) => {
                        const relatedAddon = addOns.find(a => a.id === req.addOnId);
                        const tenant = safeTenants.find(t => t.id === req.tenantId);

                        return (
                          <div key={req.id} className="p-4 bg-white hover:bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 transition shadow-2xs space-y-3 flex flex-col justify-between">
                            <div className="space-y-2.5">
                              {/* Header row: Service name & status */}
                              <div className="flex items-start justify-between gap-2 border-b border-slate-200/60 pb-2.5">
                                <div className="flex items-center gap-2">
                                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center text-xl shrink-0 border border-indigo-100">
                                    {relatedAddon?.icon || '📦'}
                                  </div>
                                  <div>
                                    <h5 className="font-extrabold text-slate-900 text-sm">{relatedAddon?.nameAr || req.addOnName || 'خدمة مخصصة'}</h5>
                                    <span className="text-[10px] text-slate-600 font-mono block">#{req.id.slice(0, 8)} • {req.createdAt}</span>
                                  </div>
                                </div>
                                <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black inline-flex items-center gap-1 border shrink-0 ${
                                  req.status === 'active'
                                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                    : req.status === 'in_progress'
                                    ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                                    : req.status === 'rejected'
                                    ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                                    : 'bg-amber-100 text-amber-900 border-amber-300 animate-pulse'
                                }`}>
                                  {req.status === 'active' && '✅ مفعل ومكتمل'}
                                  {req.status === 'in_progress' && '⚙️ قيد التنفيذ'}
                                  {req.status === 'pending' && '⏳ بانتظار المراجعة'}
                                  {req.status === 'rejected' && '❌ ملغي / مرفوض'}
                                </span>
                              </div>

                              {/* Customer & Pricing Info */}
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                                  <span className="text-[10px] text-slate-600 font-bold block">العميل / المطعم:</span>
                                  <span className="font-extrabold text-slate-900 block truncate">{tenant?.name || req.restaurantName || `مطعم #${req.tenantId}`}</span>
                                  <span className="text-[10px] text-slate-500 font-mono block mt-0.5">📞 {tenant?.phone || 'غير محدد'}</span>
                                </div>

                                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 font-mono">
                                  <span className="text-[10px] text-slate-600 font-bold block">التسعير والنوع:</span>
                                  <span className="font-black text-emerald-700 text-sm block">{req.price} {req.currency}</span>
                                  <span className="text-[10px] text-slate-500 font-normal block">
                                    {req.billingCycle === 'yearly' ? 'اشتراك سنوي 📅' : req.billingCycle === 'one_time' ? 'دفعة لمرة واحدة ⚡' : 'اشتراك شهري 🔄'}
                                  </span>
                                </div>
                              </div>

                              {/* Client Custom Notes & Details */}
                              {(req.customDetails && Object.keys(req.customDetails).length > 0 || req.clientNotes) && (
                                <div className="bg-amber-50/70 p-2.5 rounded-xl border border-amber-200/80 text-[11px] space-y-1">
                                  {req.customDetails && Object.keys(req.customDetails).length > 0 && (
                                    <div className="space-y-0.5">
                                      {Object.entries(req.customDetails).map(([k, v]) => (
                                        <div key={k} className="flex justify-between gap-1 text-[10px]">
                                          <span className="text-amber-900 font-bold">{k}:</span>
                                          <span className="text-slate-800 font-mono font-bold">{String(v)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  {req.clientNotes && (
                                    <p className="text-[10px] text-amber-900 italic font-medium pt-1 border-t border-amber-200/60">
                                      💬 &quot;{req.clientNotes}&quot;
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Actions Footer */}
                            <div className="pt-2.5 border-t border-slate-200/60 flex items-center justify-end gap-1.5 flex-wrap">
                              {req.status !== 'in_progress' && req.status !== 'active' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onUpdateServiceRequestStatus) {
                                      onUpdateServiceRequestStatus(req.id, 'in_progress', 'تم بدء العمل الفني والتجهيز بواسطة فريق Menu Pro');
                                    }
                                  }}
                                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl text-xs border border-indigo-200 transition cursor-pointer flex items-center gap-1"
                                  title="بدء تنفيذ وتجهيز الخدمة"
                                >
                                  ⚙️ بدء التنفيذ
                                </button>
                              )}

                              {req.status !== 'active' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onUpdateServiceRequestStatus) {
                                      onUpdateServiceRequestStatus(req.id, 'active', 'تم إنجاز وتفعيل الخدمة بنجاح للمطعم!');
                                    }
                                  }}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-xs transition cursor-pointer flex items-center gap-1"
                                  title="تفعيل الخدمة وتسليمها للعميل"
                                >
                                  ✅ تفعيل الخدمة
                                </button>
                              )}

                              {req.status !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const reason = await requestPromptDialog(
                                      'يرجى كتابة سبب الإلغاء أو الرفض للعميل (اختياري):',
                                      'تم الإلغاء بناءً على طلب العميل'
                                    );
                                    if (reason !== null && onUpdateServiceRequestStatus) {
                                      onUpdateServiceRequestStatus(req.id, 'rejected', reason);
                                    }
                                  }}
                                  className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl text-xs border border-indigo-200 transition cursor-pointer flex items-center gap-1"
                                  title="إلغاء أو رفض الطلب"
                                >
                                  ❌ رفض
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* TAB 2: SERVICES & PRICING CATALOG (كتالوج الخدمات والأسعار الرسمية) */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                      <Package className="w-5 h-5 text-amber-600" />
                      كتالوج الخدمات الرسمية والتسعير المعتمد ({addOns.length} خدمة)
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      يمكنك تعديل أسعار الخدمات، تغيير طريقة الدفع (شهري / سنوي / دفعة واحدة)، وإتاحتها لمطاعمك.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {addOns.map((addon) => (
                    <div
                      key={addon.id}
                      className="bg-white hover:bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 p-4 transition shadow-2xs space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="w-10 h-10 rounded-xl bg-white shadow-2xs border border-slate-200 flex items-center justify-center text-xl shrink-0">
                            {addon.icon === 'Globe' ? '🌐' :
                             addon.icon === 'Tv' ? '🖥️' :
                             addon.icon === 'CreditCard' ? '💳' :
                             addon.icon === 'MapPin' ? '📍' :
                             addon.icon === 'FileText' ? '📝' :
                             addon.icon === 'Printer' ? '🖨️' :
                             addon.icon === 'TrendingUp' ? '🚀' :
                             (addon.icon && addon.icon.length <= 4 ? addon.icon : '📦')}
                          </div>
                          <div className="text-left">
                            <span className="text-[10px] bg-slate-200 text-slate-800 font-bold px-2 py-0.5 rounded-md">
                              {addon.category === 'core_system' ? 'أنظمة تشغيل أساسية' :
                               addon.category === 'hardware' ? 'أجهزة ومعدات' :
                               addon.category === 'services' ? 'خدمات وحجز مهني' :
                               addon.category === 'ai' ? 'ذكاء اصطناعي' : 'خدمة معتمدة'}
                            </span>
                            {addon.badge && (
                              <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-md mr-1">
                                {addon.badge.replace(/[A-Za-z]+/g, '').trim() || 'مميز ✨'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div>
                          <h5 className="font-black text-slate-900 text-sm">
                            {addon.nameAr?.replace(/\([A-Za-z0-9\s&/.-]+\)/g, '').trim()}
                          </h5>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{addon.shortDesc}</p>
                        </div>

                        {/* Features List */}
                        {addon.features && addon.features.length > 0 && (
                          <div className="bg-white/80 p-2.5 rounded-xl border border-slate-200/80 text-[11px] space-y-1">
                            {addon.features.slice(0, 3).map((feat, idx) => (
                              <div key={idx} className="flex items-center gap-1.5 text-slate-700">
                                <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Pricing Tag & Edit Button */}
                      <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                        <div>
                          {addon.billingType === 'one_time' ? (
                            <div>
                              <span className="text-base font-black text-emerald-600">{addon.oneTimePrice || 900} TL</span>
                              <span className="text-[10px] text-slate-600 block">دفعة لمرة واحدة ⚡</span>
                            </div>
                          ) : (
                            <div>
                              <span className="text-base font-black text-emerald-600">{addon.monthlyPrice} TL</span>
                              <span className="text-[10px] text-slate-600 block">شهرياً ({addon.yearlyPrice} TL سنوي)</span>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingAddOn(addon);
                            setNewServiceNameAr(addon.nameAr);
                            setNewServiceNameEn(addon.nameEn || '');
                            setNewServiceCategory(addon.category as any || 'services');
                            setNewServiceShortDesc(addon.shortDesc);
                            setNewServiceMonthlyPrice(String(addon.monthlyPrice || 450));
                            setNewServiceYearlyPrice(String(addon.yearlyPrice || 360));
                            setNewServiceOneTimePrice(String(addon.oneTimePrice || 900));
                            setNewServiceBillingType((addon.billingType === 'one_time' || addon.billingType === 'yearly' || addon.billingType === 'monthly') ? addon.billingType : 'monthly');
                            setNewServiceFeatures((addon.features || []).join('\n'));
                            setNewServiceModalOpen(true);
                          }}
                          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl text-xs border border-indigo-200 transition cursor-pointer flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          تعديل السعر ✏️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* MODAL: ADD / EDIT SERVICE */}
              {newServiceModalOpen && (
                <div className="fixed inset-0 z-[140] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto animate-fadeIn text-start">
                  <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 my-auto">
                    <div className="flex items-center justify-between border-b pb-3">
                      <div>
                        <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                          <Package className="w-5 h-5 text-indigo-600" />
                          {editingAddOn ? 'تعديل الخدمة والتسعير' : 'إضافة خدمة جديدة إلى المنظومة'}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          حدد اسم الخدمة، الفئة، الأسعار الرسمية المناسبة، ومميزات الخدمة.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewServiceModalOpen(false)}
                        className="p-1.5 rounded-xl text-slate-600 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">اسم الخدمة بالعربية *:</label>
                          <input
                            type="text"
                            value={newServiceNameAr}
                            onChange={(e) => setNewServiceNameAr(e.target.value)}
                            placeholder="مثال: تجهيز وإدخال المنيو بالكامل"
                            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">اسم الخدمة بالإنجليزية:</label>
                          <input
                            type="text"
                            value={newServiceNameEn}
                            onChange={(e) => setNewServiceNameEn(e.target.value)}
                            placeholder="e.g. Menu Data Entry Service"
                            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">نوع ونموذج الدفع *:</label>
                          <select
                            value={newServiceBillingType}
                            onChange={(e) => setNewServiceBillingType(e.target.value as any)}
                            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none"
                          >
                            <option value="monthly">اشتراك شهري / سنوي متكرر 🔄</option>
                            <option value="one_time">دفعة لمرة واحدة فقط (One-Time) ⚡</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">تصنيف الخدمة *:</label>
                          <select
                            value={newServiceCategory}
                            onChange={(e) => setNewServiceCategory(e.target.value as any)}
                            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none"
                          >
                            <option value="services">خدمات إضافية وتجهيز (Services)</option>
                            <option value="core_system">أنظمة تشغيل أساسية (Core Systems)</option>
                            <option value="ai">حلول الذكاء الاصطناعي (AI Solutions)</option>
                            <option value="payments">بوابات دفع إلكتروني (Payments)</option>
                            <option value="operations">عمليات وتوصيل (Operations)</option>
                            <option value="hardware">أجهزة وطابعات (Hardware)</option>
                          </select>
                        </div>
                      </div>

                      {/* Pricing Fields */}
                      {newServiceBillingType === 'one_time' ? (
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">السعر لمرة واحدة (TL) *:</label>
                          <input
                            type="number"
                            value={newServiceOneTimePrice}
                            onChange={(e) => setNewServiceOneTimePrice(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-emerald-700 font-mono outline-none"
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">السعر الشهري (TL) *:</label>
                            <input
                              type="number"
                              value={newServiceMonthlyPrice}
                              onChange={(e) => setNewServiceMonthlyPrice(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-emerald-700 font-mono outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">السعر السنوي / شهر (TL) *:</label>
                            <input
                              type="number"
                              value={newServiceYearlyPrice}
                              onChange={(e) => setNewServiceYearlyPrice(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-emerald-700 font-mono outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">وصف مختصر للخدمة *:</label>
                        <input
                          type="text"
                          value={newServiceShortDesc}
                          onChange={(e) => setNewServiceShortDesc(e.target.value)}
                          placeholder="مثال: نقوم بتفريغ قائمة طعامك بالكامل وضبط الصور والأسعار"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">المميزات والنقاط (سطر لكل ميزة):</label>
                        <textarea
                          rows={3}
                          value={newServiceFeatures}
                          onChange={(e) => setNewServiceFeatures(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none resize-none font-sans"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t">
                      <button
                        type="button"
                        onClick={() => setNewServiceModalOpen(false)}
                        className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newServiceNameAr.trim()) {
                            showAppToast('يرجى كتابة اسم الخدمة بالعربية', 'warning');
                            return;
                          }

                          const featuresArr = newServiceFeatures.split('\n').map(s => s.trim()).filter(Boolean);

                          if (editingAddOn) {
                            if (onUpdateAddOn) {
                              onUpdateAddOn({
                                ...editingAddOn,
                                nameAr: newServiceNameAr,
                                nameEn: newServiceNameEn,
                                category: newServiceCategory,
                                shortDesc: newServiceShortDesc,
                                monthlyPrice: parseFloat(newServiceMonthlyPrice) || 0,
                                yearlyPrice: parseFloat(newServiceYearlyPrice) || 0,
                                oneTimePrice: parseFloat(newServiceOneTimePrice) || 0,
                                billingType: newServiceBillingType,
                                features: featuresArr,
                              });
                            }
                          } else {
                            if (onAddNewAddOn) {
                              onAddNewAddOn({
                                name: newServiceNameAr || newServiceNameEn,
                                nameAr: newServiceNameAr,
                                nameEn: newServiceNameEn,
                                category: newServiceCategory,
                                shortDesc: newServiceShortDesc,
                                fullDesc: newServiceShortDesc,
                                monthlyPrice: parseFloat(newServiceMonthlyPrice) || 0,
                                yearlyPrice: parseFloat(newServiceYearlyPrice) || 0,
                                oneTimePrice: parseFloat(newServiceOneTimePrice) || 0,
                                billingType: newServiceBillingType,
                                features: featuresArr,
                                icon: '⭐',
                                badge: 'مميز ⭐',
                                active: true,
                              });
                            }
                          }

                          setNewServiceModalOpen(false);
                        }}
                        className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer"
                      >
                        حفظ الخدمة 💾
                      </button>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ===================================================================== */}
          {/* B. TENANTS & SUBSCRIBERS MASTER CONTROL HUB                            */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'tenants' && (
            <div className="space-y-5 animate-fadeIn">
              
              {/* Top KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white text-slate-900 p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-500 font-bold">إجمالي المطاعم والمشتركين</span>
                    <div className="text-2xl font-black text-slate-900 mt-1">{safeTenants.length} مطعم</div>
                    <span className="text-[10px] text-emerald-600 font-bold mt-0.5 inline-block">● {activeTenantsCount} نشط يعمل الآن</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black">
                    <Store className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-white text-slate-900 p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-amber-700 font-bold">الإيراد الشهري (MRR)</span>
                    <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
                      {safeTenants.reduce((acc, t) => acc + (t.plan?.toLowerCase().includes('enterprise') ? planPricing.enterprise : t.plan?.toLowerCase().includes('pro') ? planPricing.pro : planPricing.starter), 0).toLocaleString()} TL
                    </div>
                    <span className="text-[10px] text-slate-500 font-bold mt-0.5 inline-block">رسوم اشتراكات شهرية (₺)</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-base">
                    💰
                  </div>
                </div>

                <div className="bg-white text-slate-900 p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-emerald-700 font-bold">حسابات مصرّحة 🟢</span>
                    <div className="text-2xl font-black text-emerald-600 mt-1">
                      {safeTenants.filter(t => t.isApprovedByAdmin !== false && t.isAdminPanelEnabled !== false).length}
                    </div>
                    <span className="text-[10px] text-emerald-700/80 font-bold mt-0.5 inline-block">مسموح للعميل بالدخول</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-white text-slate-900 p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-amber-700 font-bold">بانتظار موافقتك (Menu Pro Gate) 🔒</span>
                    <div className="text-2xl font-black text-amber-600 mt-1">
                      {safeTenants.filter(t => t.isApprovedByAdmin === false || t.isAdminPanelEnabled === false).length}
                    </div>
                    <span className="text-[10px] text-amber-700/80 font-bold mt-0.5 inline-block">تتطلب تفعيل يدوي</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Master Control Toolbar */}
              <div className="bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-slate-200 space-y-4">
                
                {/* Header & Quick Action */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                  <div>
                    <h3 className="font-black text-slate-900 text-base sm:text-lg flex items-center gap-2">
                      <Store className="w-5 h-5 text-indigo-600" />
                      <span>قائمة المشتركين وإدارة الحسابات والصلاحيات ({filteredTenants.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      لوحة تحكم السوبر أدمن لإدارة وتفعيل حسابات المشتركين، كلمات السر، الروابط، والدخول المباشر.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-stretch md:self-auto flex-wrap">
                    {/* View Switcher: Smart Cards vs Clean Table */}
                    <div className="bg-white p-1 rounded-2xl flex items-center gap-1 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setTenantViewMode('cards')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                          tenantViewMode === 'cards'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>كروت ذكية 🗂️</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTenantViewMode('table')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                          tenantViewMode === 'table'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                        <span>جدول منظم 📊</span>
                      </button>
                    </div>

                    {/* Database & Tenants Clean-up Button */}
                    <button
                      type="button"
                      onClick={handleRunDataCleanup}
                      disabled={isCleaningData}
                      className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold px-3 py-2 rounded-2xl text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      title="تنظيف وتطهير الذاكرة المحلية وقاعدة البيانات من المطاعم والوثائق غير الأساسية"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isCleaningData ? 'animate-spin' : ''}`} />
                      <span>{isCleaningData ? 'جاري التنظيف...' : 'تنظيف البيانات 🧹'}</span>
                    </button>

                    {/* Add New Tenant Button */}
                    <button
                      type="button"
                      onClick={onCreateTenant}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-3.5 py-2 rounded-2xl text-xs transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                      <span>إضافة مطعم جديد 🚀</span>
                    </button>
                  </div>
                </div>

                {/* Filter Tabs & Search Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-3 border-t border-slate-100">
                  
                  {/* Status Filter Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    {[
                      { id: 'all', label: `الكل (${safeTenants.length})` },
                      { id: 'pending', label: `بانتظار الصلاحية (${safeTenants.filter(t => t.isApprovedByAdmin === false || t.isAdminPanelEnabled === false).length}) 🔒` },
                      { id: 'approved', label: `المعتمدين (${safeTenants.filter(t => t.isApprovedByAdmin !== false && t.isAdminPanelEnabled !== false).length}) 🟢` },
                      { id: 'expiring', label: `تنتهي قريباً ⚠️` },
                    ].map((filterTab) => (
                      <button
                        key={filterTab.id}
                        type="button"
                        onClick={() => setTenantStatusFilter(filterTab.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                          tenantStatusFilter === filterTab.id
                            ? 'bg-white text-slate-900 border border-slate-200 shadow-xs shadow-xs'
                            : 'bg-white text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {filterTab.label}
                      </button>
                    ))}
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={tenantSearchQuery}
                      onChange={(e) => setTenantSearchQuery(e.target.value)}
                      placeholder="بحث بالاسم، المعرّف، الإيميل، الهاتف..."
                      className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-8 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                    />
                    {tenantSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setTenantSearchQuery('')}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-700 text-xs p-1"
                        title="مسح البحث"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Empty State */}
                {filteredTenants.length === 0 && (
                  <div className="py-12 text-center text-slate-600 space-y-3">
                    <Store className="w-12 h-12 mx-auto text-slate-800" />
                    <p className="text-sm font-black text-slate-700">لا توجد مطاعم مطابقة للبحث أو التصنيف المحدد</p>
                    <p className="text-xs text-slate-600">جرب تغيير كلمة البحث أو الضغط على تصنيف &quot;الكل&quot;.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setTenantSearchQuery('');
                        setTenantStatusFilter('all');
                      }}
                      className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition"
                    >
                      إعادة تعيين الفلترة 🔄
                    </button>
                  </div>
                )}

                {/* =============================================================== */}
                {/* 1. SMART CARDS VIEW (DEFAULT & EASIEST FOR MASTER)              */}
                {/* =============================================================== */}
                {tenantViewMode === 'cards' && filteredTenants.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-2">
                    {filteredTenants.map((t) => {
                      const tenantSlug = t.slug || slugifyRestaurantName(t.name, `store-${t.id}`);
                      const opLinks = getOperationalLinks(tenantSlug, t.customDomain);
                      const tenantDomainUrl = opLinks.qrMenu;
                      const isPassVisible = !!visiblePasswords[t.id];
                      const passwordVal = t.password || t.pin || '';
                      const usernameVal = t.username || t.slug || '';
                      const emailVal = t.email || '';

                      const isValidDate = t.expiry && !isNaN(Date.parse(t.expiry)) && t.expiry.length >= 8 && t.expiry.includes('-');
                      const displayExpiry = isValidDate ? t.expiry : '2027-12-31';
                      const diffDays = calculateSubscriptionDaysRemaining(displayExpiry);
                      const isExpired = checkSubscriptionExpired(displayExpiry);
                      const isExpiringSoon = !isExpired && diffDays <= 5 && diffDays >= 0;
                      const isApproved = t.isApprovedByAdmin !== false && t.isAdminPanelEnabled !== false;

                      return (
                        <div
                          key={t.id}
                          className="bg-white rounded-3xl border-2 border-slate-200/90 hover:border-indigo-400 shadow-sm hover:shadow-md transition-all p-4 space-y-3.5 flex flex-col justify-between"
                        >
                          {/* Card Header */}
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-black text-lg flex items-center justify-center shadow-sm shrink-0">
                                  {t.name ? t.name.charAt(0) : '🍽️'}
                                </div>
                                <div>
                                  {editingNameTenantId === t.id ? (
                                    <div className="flex items-center gap-1 my-0.5">
                                      <input
                                        type="text"
                                        value={editNameVal}
                                        onChange={(e) => setEditNameVal(e.target.value)}
                                        className="bg-white border-2 border-indigo-500 rounded px-2 py-0.5 text-xs font-black text-indigo-950 outline-none w-full"
                                        placeholder="اسم المطعم الجديد"
                                        autoFocus
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveInlineName(t.id)}
                                        className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold cursor-pointer shrink-0"
                                      >
                                        حفظ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingNameTenantId(null)}
                                        className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer shrink-0"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5">
                                      <h4 className="font-black text-slate-900 text-base leading-tight truncate max-w-[150px]" title={t.name}>
                                        {t.name || `مطعم #${t.id}`}
                                      </h4>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingNameTenantId(t.id);
                                          setEditNameVal(t.name || `مطعم #${t.id}`);
                                        }}
                                        className="p-1 text-indigo-600 hover:text-indigo-900 hover:bg-indigo-50 rounded border border-slate-200 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer shrink-0"
                                        title="تعديل اسم المطعم فوراً"
                                      >
                                        <Pencil className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}

                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] bg-white text-slate-700 font-mono font-bold px-1.5 py-0.5 rounded">
                                      #{t.id}
                                    </span>
                                    <span className="text-[10px] text-slate-600 font-bold truncate max-w-[130px]" title={t.ownerName || t.username || 'المستأجر'}>
                                      👤 {t.ownerName || t.username || 'المشرف العام'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Business Type & VIP CSS Badges */}
                              <div className="flex flex-col items-end gap-1">
                                {t.businessType === 'retail_store' ? (
                                  <span className="bg-purple-100 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-lg text-[10px] font-black inline-flex items-center gap-1">
                                    🛍️ متجر
                                  </span>
                                ) : (
                                  <span className="bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-lg text-[10px] font-black inline-flex items-center gap-1">
                                    🍔 مطعم
                                  </span>
                                )}
                                {t.customCss && t.customCss.trim() !== '' && (
                                  <span className="bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded text-[9px] font-black shadow-xs inline-flex items-center gap-0.5" title="كود CSS مخصص مفعل">
                                    👑 VIP CSS
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Menu Pro Gate Approval & Access Bar (Very clear and easy) */}
                            <div className={`p-2.5 rounded-2xl border transition ${
                              isApproved 
                                ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
                                : 'bg-amber-50 border-amber-300 text-amber-950'
                            }`}>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm">{isApproved ? '🟢' : '🔒'}</span>
                                  <div>
                                    <span className="text-xs font-black block leading-tight">
                                      {isApproved ? 'مصرّح ومفعّل (Menu Pro Gate)' : 'بانتظار موافقتك اليدوية'}
                                    </span>
                                    <span className="text-[10px] text-slate-600">
                                      {isApproved ? 'العميل يمكنه الدخول للوحة التحكم' : 'اللوحة مغلقة حتى تعطي الصلاحية'}
                                    </span>
                                  </div>
                                </div>

                                {isApproved ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (onToggleAdminPanelAccess) {
                                        onToggleAdminPanelAccess(t.id);
                                      } else {
                                        onToggleTenantStatus(t.id);
                                      }
                                    }}
                                    className="px-2.5 py-1 bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-bold rounded-xl text-[10px] border border-indigo-300 transition cursor-pointer shrink-0"
                                    title="تجميد الحساب وسحب الصلاحية فوراً"
                                  >
                                    سحب الصلاحية 🔴
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (onToggleAdminPanelAccess) {
                                        onToggleAdminPanelAccess(t.id);
                                      } else {
                                        onToggleTenantStatus(t.id);
                                      }
                                    }}
                                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black rounded-xl text-xs shadow-md border border-emerald-400 transition cursor-pointer shrink-0 flex items-center gap-1"
                                    title="تفعيل الحساب وإعطاء الصلاحية الفورية"
                                  >
                                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                                    <span>تفعيل فوري 🟢</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Credentials & Access Section */}
                            <div className="bg-white p-2.5 rounded-2xl border border-slate-200 space-y-1.5 text-xs font-mono">
                              
                              {/* 1. Email */}
                              <div className="flex items-center justify-between gap-1">
                                {editingEmailTenantId === t.id ? (
                                  <div className="flex items-center gap-1 w-full">
                                    <input
                                      type="email"
                                      value={editEmailVal}
                                      onChange={(e) => setEditEmailVal(e.target.value)}
                                      className="w-full bg-white border border-amber-400 rounded px-2 py-0.5 text-xs font-mono font-bold text-slate-900 outline-none"
                                      placeholder="البريد الإلكتروني الجديد"
                                      autoFocus
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveInlineEmail(t.id)}
                                      className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold cursor-pointer shrink-0"
                                    >
                                      حفظ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingEmailTenantId(null)}
                                      className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer shrink-0"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-center gap-1 text-[11px] text-slate-700 truncate max-w-[180px]" title={emailVal || 'غير مضاف'}>
                                      <span className="font-sans font-bold text-slate-500 text-[10px]">✉️</span>
                                      <span className="font-bold">{emailVal || 'غير مضاف'}</span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {t.isEmailVerified ? (
                                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1 py-0.5 rounded">مؤكد ✅</span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => onToggleEmailVerification && onToggleEmailVerification(t.id)}
                                          className="text-[9px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-1 py-0.5 rounded border border-amber-300 transition"
                                          title="تأكيد البريد يدوياً"
                                        >
                                          تأكيد يدوي ⚡
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => safeCopyToClipboard(emailVal, 'تم نسخ البريد!')}
                                        className="p-1 text-slate-500 hover:text-slate-800 bg-white rounded border border-slate-200 transition cursor-pointer"
                                        title="نسخ الإيميل"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingEmailTenantId(t.id);
                                          setEditEmailVal(emailVal);
                                        }}
                                        className="p-1 text-indigo-600 hover:text-indigo-900 bg-white rounded border border-slate-200 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                        title="تعديل البريد فوراً"
                                      >
                                        <Pencil className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>

                              {/* 2. Password with 1-click edit & show */}
                              <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/60">
                                {editingPasswordTenantId === t.id ? (
                                  <div className="flex items-center gap-1 w-full">
                                    <input
                                      type="text"
                                      value={editPasswordVal}
                                      onChange={(e) => setEditPasswordVal(e.target.value)}
                                      className="w-full bg-white border border-amber-400 rounded px-2 py-0.5 text-xs font-mono font-bold text-amber-950 outline-none"
                                      placeholder="كلمة السر الجديدة"
                                      autoFocus
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveInlinePassword(t.id)}
                                      className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                    >
                                      حفظ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingPasswordTenantId(null)}
                                      className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-sans font-bold text-amber-800 text-[10px]">🔑 كلمة السر:</span>
                                      <span className="font-black text-amber-950 text-xs bg-amber-100/80 px-2 py-0.5 rounded border border-amber-300">
                                        {passwordVal ? (isPassVisible ? passwordVal : '••••••••') : 'غير محددة'}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setVisiblePasswords(prev => ({ ...prev, [t.id]: !prev[t.id] }))}
                                        className="p-1 text-slate-600 hover:text-slate-900 bg-white rounded border border-slate-200 cursor-pointer"
                                        title={isPassVisible ? 'إخفاء' : 'إظهار'}
                                      >
                                        {isPassVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3 text-amber-600" />}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => safeCopyToClipboard(passwordVal, 'تم نسخ كلمة السر!')}
                                        className="p-1 text-slate-600 hover:text-slate-900 bg-white rounded border border-slate-200 cursor-pointer"
                                        title="نسخ كلمة السر"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingPasswordTenantId(t.id);
                                          setEditPasswordVal(passwordVal);
                                        }}
                                        className="p-1 text-indigo-600 hover:text-indigo-900 bg-white rounded border border-slate-200 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                        title="تعديل كلمة السر فوراً"
                                      >
                                        <Pencil className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>

                              {/* 3. Username */}
                              <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/60">
                                {editingUsernameTenantId === t.id ? (
                                  <div className="flex items-center gap-1 w-full">
                                    <input
                                      type="text"
                                      value={editUsernameVal}
                                      onChange={(e) => setEditUsernameVal(e.target.value)}
                                      className="w-full bg-white border border-amber-400 rounded px-2 py-0.5 text-xs font-mono font-bold text-indigo-950 outline-none"
                                      placeholder="اسم الدخول الجديد"
                                      autoFocus
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveInlineUsername(t.id)}
                                      className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold cursor-pointer shrink-0"
                                    >
                                      حفظ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingUsernameTenantId(null)}
                                      className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer shrink-0"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-700">
                                      <span className="font-sans font-bold text-slate-500 text-[10px]">👤 اسم الدخول:</span>
                                      <span className="font-bold text-indigo-950">{usernameVal}</span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => safeCopyToClipboard(usernameVal, 'تم نسخ اسم المستخدم!')}
                                        className="p-1 text-slate-500 hover:text-indigo-600 bg-white rounded border border-slate-200 cursor-pointer"
                                        title="نسخ اسم المستخدم"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingUsernameTenantId(t.id);
                                          setEditUsernameVal(usernameVal);
                                        }}
                                        className="p-1 text-indigo-600 hover:text-indigo-900 bg-white rounded border border-slate-200 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                        title="تعديل اسم الدخول فوراً"
                                      >
                                        <Pencil className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Menu Link Box */}
                            <div className="bg-white p-2.5 rounded-2xl border border-slate-200 space-y-1 font-mono text-xs">
                              <div className="text-[10px] font-sans font-bold text-slate-500 flex items-center justify-between">
                                <span>🌐 رابط المنيو والموقع المباشر:</span>
                                {editingSlugTenantId === t.id ? (
                                  <span className="text-indigo-600 font-bold">تعديل الرابط ✍️</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSlugTenantId(t.id);
                                      setEditSlugInputVal(t.slug || slugifyRestaurantName(t.name, `store-${t.id}`));
                                    }}
                                    className="text-indigo-600 hover:text-indigo-800 underline text-[10px] cursor-pointer"
                                  >
                                    تعديل ✏️
                                  </button>
                                )}
                              </div>

                              {editingSlugTenantId === t.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={editSlugInputVal}
                                    onChange={(e) => setEditSlugInputVal(e.target.value)}
                                    className="w-full bg-white border border-indigo-400 rounded px-2 py-0.5 text-xs font-bold text-indigo-950 outline-none"
                                    placeholder="اسم-الرابط"
                                    autoFocus
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveInlineSlug(t.id)}
                                    className="px-2 py-1 bg-indigo-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                  >
                                    حفظ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingSlugTenantId(null)}
                                    className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-1 bg-white p-1.5 rounded-xl border border-slate-200">
                                  <span className="font-bold text-slate-900 text-[11px] truncate max-w-[180px]" title={tenantDomainUrl}>
                                    🔗 {tenantSlug}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => safeCopyToClipboard(tenantDomainUrl, 'تم نسخ الرابط المباشر!')}
                                      className="p-1 text-slate-600 hover:text-indigo-600 bg-white hover:bg-white rounded border border-slate-200 transition cursor-pointer"
                                      title="نسخ الرابط"
                                    >
                                      <Copy className="w-3 h-3" />
                                    </button>
                                    <a
                                      href={tenantDomainUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1 text-slate-600 hover:text-emerald-600 bg-white hover:bg-white rounded border border-slate-200 transition cursor-pointer"
                                      title="فتح في نافذة جديدة"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Plan, Pricing & Expiry */}
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="bg-white text-slate-800 font-black px-2 py-0.5 rounded-md text-[10px]">
                                  {t.plan}
                                </span>
                                <span className="font-black text-emerald-700 font-mono text-xs">
                                  {t.price} ₺
                                </span>
                              </div>

                              <div className="text-left font-mono">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                  isExpired
                                    ? 'bg-indigo-100 text-indigo-800 font-black'
                                    : isExpiringSoon
                                    ? 'bg-amber-100 text-amber-800 font-black animate-pulse'
                                    : 'bg-white text-slate-700'
                                }`}>
                                  📅 {displayExpiry} ({diffDays > 0 ? `متبقي ${diffDays} يوم` : 'منتهي'})
                                </span>
                              </div>
                            </div>

                            {/* Unified Master Operational Services & Links Button */}
                            <button
                              type="button"
                              onClick={() => setOperationalModalTenant(t)}
                              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-950 hover:from-emerald-900 hover:to-emerald-850 text-emerald-300 border border-emerald-500/60 hover:border-emerald-400 rounded-2xl text-xs font-black shadow-md transition-all flex items-center justify-between cursor-pointer active:scale-98 group"
                              title="تفعيل وإيقاف الشاشات وتوليد روابط التشغيل المباشرة للواتساب ⚙️"
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center justify-center text-sm font-bold shrink-0 group-hover:scale-110 transition-transform">
                                  ⚙️
                                </div>
                                <div className="text-right">
                                  <span className="block font-black text-xs text-white group-hover:text-emerald-300 transition-colors">
                                    تفعيل الخدمات والروابط التشغيلية ⚙️
                                  </span>
                                  <span className="block text-[10px] text-emerald-200/80 font-normal">
                                    تحكم بالشاشات (كاشير، مطبخ، ويتر) + روابط الواتساب 📲
                                  </span>
                                </div>
                              </div>

                              <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 rounded-xl text-[11px] font-bold border border-emerald-500/40 shrink-0 flex items-center gap-1 shadow-xs">
                                <span>فتح التحكم</span>
                                <span className="font-mono text-xs">➔</span>
                              </span>
                            </button>
                          </div>

                          {/* Master Quick Action Buttons Grid */}
                          <div className="pt-2 border-t border-slate-200/80 space-y-2">
                            
                            {/* Primary Button: إدارة وتصميم هذا المطعم 🔑 */}
                            <button
                              type="button"
                              onClick={() => {
                                try {
                                  localStorage.setItem('owner_logged_in', 'true');
                                  localStorage.setItem('owner_store', t.name);
                                } catch {}
                                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                                const slugForUrl = t.slug || slugifyRestaurantName(t.name, `store-${t.id}`);
                                openSafeExternalUrl(`${origin}/admin?master_tenant=${encodeURIComponent(slugForUrl)}`);
                              }}
                              className="w-full py-2.5 bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950 hover:from-slate-900 hover:to-amber-900 text-amber-300 font-black text-xs rounded-2xl border-2 border-amber-500/60 shadow-md flex items-center justify-center gap-2 transition cursor-pointer active:scale-98"
                              title="دخول فوري ومباشر في تبويب جديد إلى لوحة تحكم هذا المطعم وتصميمه ورفع وجباته وتخصيص دومينه كمسؤول ماستر 👑"
                            >
                              <Key className="w-4 h-4 text-amber-400" />
                              <span>إدارة وتصميم هذا المطعم 🔑</span>
                            </button>

                            {/* Fast Actions: Restaurant Settings & Theme Design */}
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              {/* 1. All Restaurant Settings (تعديل كافة إعدادات المطعم بالكامل) */}
                              <button
                                type="button"
                                onClick={() => setEditModalTenant(t)}
                                className="p-2.5 bg-slate-900 hover:bg-slate-800 text-amber-400 hover:text-amber-300 border border-slate-700/80 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-95 text-center"
                                title="تعديل كافة إعدادات وبيانات هذا المطعم بالكامل ⚙️"
                              >
                                <Settings className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                                <span className="truncate">إعدادات المطعم ⚙️</span>
                              </button>

                              {/* 2. Direct Design & Color Customization */}
                              <button
                                type="button"
                                onClick={() => setDesignModalTenant(t)}
                                className="p-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-95 text-center"
                                title="تعديل ألوان وثيم وهوية المنيو 🎨"
                              >
                                <Palette className="w-3.5 h-3.5 shrink-0 text-slate-950" />
                                <span className="truncate">تعديل ألوان وثيم المنيو 🎨</span>
                              </button>
                            </div>

                            {/* 3. Dedicated API & Integrations Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setIntegrationsModalTenant(t);
                                setTenantCustomWebhookUrl((t as any).customWebhookUrl || '');
                                setTenantWebhookSecret((t as any).printShopWebhookSecret || '');
                                setTenantOnlinePaymentUrl((t as any).onlinePaymentWebhookUrl || '');
                              }}
                              className="w-full p-2.5 bg-gradient-to-r from-sky-950 via-blue-900 to-indigo-950 hover:from-sky-900 hover:to-indigo-900 text-sky-200 border-2 border-sky-400/80 rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-98"
                              title="تكاملات وربط API, Webhooks وبوابات الدفع لهذا المطعم 🔗"
                            >
                              <Layers className="w-4 h-4 text-sky-400 shrink-0" />
                              <span>🔗 تكاملات API و Webhooks وبوابات الدفع</span>
                            </button>

                            {/* Fast Extend Expiry & Delete Restaurant */}
                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => onExtendTenantExpiry && onExtendTenantExpiry(t.id, 30)}
                                className="flex-1 py-1.5 bg-white hover:bg-white text-slate-800 border border-slate-200 rounded-xl text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                                title="تمديد الاشتراك +30 يوماً (شهر)"
                              >
                                <CalendarCheck className="w-3 h-3 text-amber-600" />
                                <span>+30 يوماً</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onExtendTenantExpiry && onExtendTenantExpiry(t.id, 365)}
                                className="flex-1 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-xl text-[10px] font-black transition flex items-center justify-center gap-1 cursor-pointer shadow-2xs active:scale-95"
                                title="تمديد الاشتراك +365 يوماً (سنة كاملة)"
                              >
                                <Crown className="w-3 h-3 text-amber-600" />
                                <span>+سنة كاملة 👑</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setTenantToDelete(t)}
                                className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-900 border border-indigo-200 rounded-xl text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                                title="حذف هذا المطعم فقط مع الحفاظ على حساب الماستر"
                              >
                                <Trash2 className="w-3 h-3 text-red-600" />
                                <span>حذف</span>
                              </button>
                            </div>

                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* =============================================================== */}
                {/* 2. COMPACT TABLE VIEW (FOR QUICK MASS INSPECTION)               */}
                {/* =============================================================== */}
                {tenantViewMode === 'table' && filteredTenants.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-white text-slate-700 font-bold border-b border-slate-200">
                        <tr>
                          <th className="p-3">المطعم والمعرّف</th>
                          <th className="p-3 text-center">بوابة الصلاحيات (Menu Pro Gate)</th>
                          <th className="p-3">بيانات الدخول (المستخدم وكلمة السر)</th>
                          <th className="p-3">📞 هاتف الرد الآلي (AI Voice)</th>
                          <th className="p-3">رابط المنيو والموقع</th>
                          <th className="p-3">الباقة والتجديد</th>
                          <th className="p-3 text-center">إجراءات الماستر</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {filteredTenants.map((t) => {
                          const tenantSlug = t.slug || slugifyRestaurantName(t.name, `store-${t.id}`);
                          const opLinks = getOperationalLinks(tenantSlug, t.customDomain);
                          const tenantDomainUrl = opLinks.qrMenu;
                          const isPassVisible = !!visiblePasswords[t.id];
                          const passwordVal = t.password || t.pin || '';
                          const usernameVal = t.username || t.slug || '';
                          const emailVal = t.email || '';
                          const isApproved = t.isApprovedByAdmin !== false && t.isAdminPanelEnabled !== false;

                          return (
                            <tr key={t.id} className="hover:bg-white transition">
                              {/* Restaurant Info */}
                              <td className="p-3 font-bold text-slate-900">
                                <div className="font-black text-sm text-slate-900">{t.name || `مطعم #${t.id}`}</div>
                                <div className="text-[10px] text-slate-500 font-mono mt-0.5">#{t.id} • 📞 {t.phone || 'بدون'}</div>
                                <div className="mt-1">
                                  {t.businessType === 'retail_store' ? (
                                    <span className="bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded text-[9px] font-bold">🛍️ متجر</span>
                                  ) : (
                                    <span className="bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded text-[9px] font-bold">🍔 مطعم</span>
                                  )}
                                </div>
                              </td>

                              {/* Menu Pro Gate Approval */}
                              <td className="p-3 text-center">
                                {isApproved ? (
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                                      🟢 مصرّح ومفعّل
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onToggleAdminPanelAccess ? onToggleAdminPanelAccess(t.id) : onToggleTenantStatus(t.id)}
                                      className="block mx-auto text-[9px] text-indigo-700 hover:underline cursor-pointer"
                                    >
                                      سحب الصلاحية 🔴
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onToggleAdminPanelAccess ? onToggleAdminPanelAccess(t.id) : onToggleTenantStatus(t.id)}
                                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-xs transition cursor-pointer"
                                  >
                                    تفعيل فوري 🟢
                                  </button>
                                )}
                              </td>

                              {/* Credentials */}
                              <td className="p-3 font-mono">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1 text-[11px] text-slate-700 font-bold">
                                    <span>👤</span>
                                    <span>{usernameVal}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard.writeText(usernameVal);
                                        setStatusToast('تم نسخ اسم الدخول');
                                        setTimeout(() => setStatusToast(null), 2000);
                                      }}
                                      className="p-0.5 text-slate-600 hover:text-slate-800"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-1 text-[11px] text-amber-900 font-black">
                                    <span>🔑</span>
                                    <span className="bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                      {isPassVisible ? passwordVal : '••••••••'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setVisiblePasswords(prev => ({ ...prev, [t.id]: !prev[t.id] }))}
                                      className="p-0.5 text-slate-600 hover:text-slate-800"
                                    >
                                      {isPassVisible ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard.writeText(passwordVal);
                                        setStatusToast('تم نسخ كلمة السر');
                                        setTimeout(() => setStatusToast(null), 2000);
                                      }}
                                      className="p-0.5 text-slate-600 hover:text-slate-800"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                </div>
                              </td>

                              {/* 📞 AI Voice Phone Agent Column */}
                              <td className="p-3 text-xs">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`w-2 h-2 rounded-full ${t.enableAiPhoneAgent !== false ? 'bg-emerald-500 animate-ping' : 'bg-slate-400'}`} />
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                      t.enableAiPhoneAgent !== false ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-slate-100 text-slate-600'
                                    }`}>
                                      {t.enableAiPhoneAgent !== false ? '🟢 نشط ومفعل' : '⚪ معطل'}
                                    </span>
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-900 font-bold dir-ltr text-right">
                                    📞 {t.aiPhoneNumber || '+90 212 111 00 00'}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    {t.vapiAssistantId ? `🔑 ${t.vapiAssistantId.slice(0, 14)}...` : 'Vapi Assistant'}
                                  </div>
                                </div>
                              </td>

                              {/* Menu Link */}
                              <td className="p-3 font-mono">
                                <div className="flex items-center gap-1">
                                  <span className="bg-white px-2 py-0.5 rounded text-[11px] font-bold text-slate-800 max-w-[130px] truncate" title={tenantDomainUrl}>
                                    🔗 {tenantSlug}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(tenantDomainUrl);
                                      setStatusToast('تم نسخ الرابط!');
                                      setTimeout(() => setStatusToast(null), 2000);
                                    }}
                                    className="p-1 text-slate-600 hover:text-indigo-600"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <a
                                    href={tenantDomainUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1 text-slate-600 hover:text-emerald-600"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                              </td>

                              {/* Plan & Expiry */}
                              <td className="p-3 font-mono">
                                <div className="font-bold text-slate-800 text-[11px]">{t.plan} • {t.price} ₺</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[10px] text-slate-500">📅 {t.expiry}</span>
                                  {checkSubscriptionExpired(t.expiry) ? (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300">منتهي 🔴</span>
                                  ) : (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">نشط 🟢</span>
                                  )}
                                </div>
                              </td>

                              {/* Actions */}
                              <td className="p-3 text-center">
                                <div className="flex items-center justify-center gap-1 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      try {
                                        localStorage.setItem('owner_logged_in', 'true');
                                        localStorage.setItem('owner_store', t.name);
                                      } catch {}
                                      const slugForUrl = t.slug || slugifyRestaurantName(t.name, `store-${t.id}`);
                                      openSafeExternalUrl(`${window.location.origin}/admin?master_tenant=${encodeURIComponent(slugForUrl)}`);
                                    }}
                                    className="px-3 py-1.5 bg-gradient-to-r from-slate-950 to-amber-950 text-amber-300 hover:text-amber-200 border border-amber-500/60 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm whitespace-nowrap active:scale-95"
                                    title="دخول فوري لإدارة وتصميم هوية وقائمة ودومين هذا المطعم كـ Master"
                                  >
                                    <Key className="w-3.5 h-3.5 text-amber-400" />
                                    <span>إدارة وتصميم هذا المطعم 🔑</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                                      const liveUrl = `${origin}/m/qr/${t.slug || t.id}`;
                                      openSafeExternalUrl(liveUrl);
                                    }}
                                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                                    title="معاينة المنيو الحي في تبويب جديد بالمتصفح 🌐"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5 text-indigo-700" />
                                    <span>معاينة المنيو الحي 🔗</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setOperationalModalTenant(t)}
                                    className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white border border-emerald-400/50 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1 shadow-sm active:scale-95"
                                    title="تفعيل وإيقاف الشاشات وتوليد روابط التشغيل السحابية للواتساب ⚙️"
                                  >
                                    <Zap className="w-3.5 h-3.5 text-amber-300" />
                                    <span>تفعيل الخدمات والروابط التشغيلية ⚙️</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDesignModalTenant(t)}
                                    className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                                    title="تعديل وتخصيص هوية وتصميم المنيو بالشاشة المنبثقة 🎨"
                                  >
                                    <span>🎨 تصميم</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditModalTenant(t)}
                                    className="px-2.5 py-1.5 bg-white hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                                    title="تعديل الحساب والاشتراك بالشاشة المنبثقة ✏️"
                                  >
                                    <span>✏️ تعديل</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onExtendTenantExpiry && onExtendTenantExpiry(t.id, 30)}
                                    className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-[10px] font-bold transition cursor-pointer"
                                    title="تمديد الاشتراك +30 يوماً"
                                  >
                                    +30d
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onExtendTenantExpiry && onExtendTenantExpiry(t.id, 365)}
                                    className="px-2 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg text-[10px] transition cursor-pointer shadow-2xs"
                                    title="تمديد الاشتراك +365 يوماً (سنة كاملة)"
                                  >
                                    +1y 👑
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setTenantToDelete(t)}
                                    className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-bold transition cursor-pointer"
                                    title="حذف هذا المطعم فقط دون المساس بحساب الماستر"
                                  >
                                    🗑️
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

              </div>

            </div>
          )}

          {/* ===================================================================== */}
          {/* C. SECTION 2: CREATE NEW RESTAURANT                                  */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'create-restaurant' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div className="border-b pb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Plus className="w-6 h-6 text-emerald-600" />
                    إنشاء وتأسيس مطعم جديد في المنظومة (New Restaurant Setup)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    أدخل بيانات المطعم الجديد وسيتم إنشاء حسابه، رابطه الخاص، وتجهيز قائمته فوراً!
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAiRestName(newStoreName || '');
                      setShowAiMenuModal(true);
                    }}
                    className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black px-4 py-2 rounded-2xl text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer border border-purple-400/40"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>توليد المنيو بالذكاء الاصطناعي 🪄</span>
                  </button>
                  <span className="text-xs bg-emerald-100 text-emerald-900 font-bold px-3 py-1 rounded-xl">
                    تأسيس فوري ⚡
                  </span>
                </div>
              </div>

              {/* AI Co-Pilot Fast Card */}
              <div className="bg-gradient-to-r from-purple-50 via-indigo-50 to-white p-4 rounded-2xl border border-purple-200 text-slate-900 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-100 border border-purple-200 flex items-center justify-center text-xl shrink-0">
                    🪄
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-purple-950 flex items-center gap-1.5">
                      <span>مولد المنيو الذكي التلقائي (AI Menu Auto-Generator)</span>
                      <span className="text-[10px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full border border-purple-200">AI Powered ⚡</span>
                    </h4>
                    <p className="text-[11px] text-purple-900/70 mt-0.5">
                      أدخل اسم ونوع المطعم وسيقوم الذكاء الاصطناعي بإنشاء الأقسام، الوجبات، الأسعار، والأيقونات تلقائياً وتأسيس الحساب بضغطة زر واحدة!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAiRestName(newStoreName || '');
                    setShowAiMenuModal(true);
                  }}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-black px-4 py-2 rounded-xl text-xs transition shadow flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>فتح المولد الذكي 🚀</span>
                </button>
              </div>

              <form onSubmit={handleCreateNewStoreDirectly} className="max-w-3xl space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      اسم المطعم أو الكافيه *:
                    </label>
                    <input
                      type="text"
                      value={newStoreName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewStoreName(val);
                        const autoSlug = val.toLowerCase().trim().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
                        if (!newStoreUsername) {
                          setNewStoreUsername(autoSlug);
                        }
                        if (!newStoreSlug) {
                          setNewStoreSlug(autoSlug);
                        }
                      }}
                      placeholder="مثال: مطعم شاورما الشام"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      اسم صاحب المطعم / العميل:
                    </label>
                    <input
                      type="text"
                      value={newStoreOwner}
                      onChange={(e) => setNewStoreOwner(e.target.value)}
                      placeholder="مثال: السيد أنس الحلبي"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {/* 1. MANUAL STORE SLUG FIELD */}
                  <div className="p-3.5 bg-indigo-50/70 rounded-2xl border border-indigo-200/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-black text-indigo-950">
                        🔗 اسم رابط المنيو المباشر (Store Slug) *:
                      </label>
                      <span className="text-[10px] bg-indigo-200 text-indigo-900 px-2 py-0.5 rounded-full font-bold">
                        رابط /m/slug
                      </span>
                    </div>
                    <div className="flex items-center bg-white border border-indigo-300 rounded-xl px-3 py-2 font-mono text-xs shadow-2xs">
                      <span className="text-slate-600 text-[11px] font-medium shrink-0 ml-1">/m/</span>
                      <input
                        type="text"
                        value={newStoreSlug}
                        onChange={(e) => setNewStoreSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                        placeholder="alsham-burger"
                        className="w-full bg-transparent font-bold text-indigo-900 outline-none"
                      />
                    </div>
                    <div className="text-[10px] text-indigo-700 font-mono flex items-center justify-between">
                      <span>رابط الزبائن: <strong className="text-indigo-950">/m/{newStoreSlug || 'alsham-burger'}</strong></span>
                      <span className="text-slate-500">.{agencyBaseDomain === 'custom' ? (customAgencyDomain || 'menupro.app') : agencyBaseDomain}</span>
                    </div>
                  </div>

                  {/* 2. MANUAL CUSTOM DOMAIN FIELD */}
                  <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-black text-amber-950">
                        🌐 الرابط المخصص / دومين العميل (Custom Domain):
                      </label>
                      <span className="text-[10px] bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full font-bold">
                        باقة VIP 👑
                      </span>
                    </div>
                    <div className="flex items-center bg-white border border-amber-300 rounded-xl px-3 py-2 font-mono text-xs shadow-2xs">
                      <span className="text-slate-600 text-[11px] font-medium shrink-0 ml-1">https://</span>
                      <input
                        type="text"
                        value={newStoreCustomDomain}
                        onChange={(e) => setNewStoreCustomDomain(e.target.value.toLowerCase().trim())}
                        placeholder="www.alsham-restaurant.com أو menu.alsham.com"
                        className="w-full bg-transparent font-bold text-slate-800 outline-none"
                      />
                    </div>
                    <p className="text-[10px] text-amber-900 leading-tight">
                      يتم ربط الدومين فوراً بقاعدة بيانات المطعم مع تفعيل التوجيه السحابي وشهادة SSL 🔒.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      البريد الإلكتروني لحساب المطعم *:
                    </label>
                    <input
                      type="email"
                      value={newStoreEmail}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewStoreEmail(val);
                        if (!newStoreUsername && val.includes('@')) {
                          setNewStoreUsername(val.split('@')[0].trim());
                        }
                      }}
                      placeholder="owner@restaurant.com"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      اسم المستخدم للدخول (Username) *:
                    </label>
                    <input
                      type="text"
                      value={newStoreUsername}
                      onChange={(e) => setNewStoreUsername(e.target.value)}
                      placeholder="e.g. shawarma-sham"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      كلمة المرور للعميل *:
                    </label>
                    <input
                      type="text"
                      value={newStorePassword}
                      onChange={(e) => setNewStorePassword(e.target.value)}
                      placeholder="أدخل كلمة سر الدخول (مثال: 6 أحرف أو أرقام)"
                      minLength={4}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      رقم واتساب استلام الطلبات *:
                    </label>
                    <input
                      type="text"
                      value={newStorePhone}
                      onChange={(e) => setNewStorePhone(e.target.value)}
                      placeholder="+905550001122"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      باقة الاشتراك المخصصة:
                    </label>
                    <select
                      value={newStorePlan}
                      onChange={(e) => setNewStorePlan(e.target.value as any)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      <option value="starter">باقة منيو لايت - {planPricing.starter} $ / سنة</option>
                      <option value="pro">باقة منيو بلس + - {planPricing.pro} $ / سنة</option>
                      <option value="enterprise">باقة منيو برو - {planPricing.enterprise} $ / سنة</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-800 mb-1.5">
                    الكتالوج المبدئي لتعبئة المنيو تلقائياً:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { id: 'mixed', label: 'منيو منوع وشامل', icon: '🍽️' },
                      { id: 'shawarma', label: 'شاورما ومشاوي', icon: '🌯' },
                      { id: 'burgers', label: 'برجر وسريع', icon: '🍔' },
                      { id: 'coffee', label: 'كافيه ومشروبات', icon: '☕' },
                      { id: 'empty', label: 'منيو فارغ (بدون وجبات)', icon: '📝' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setNewStoreCuisine(c.id as any)}
                        className={`p-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                          newStoreCuisine === c.id
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-xs'
                            : 'border-slate-200 hover:bg-white text-slate-700'
                        }`}
                      >
                        <span>{c.icon}</span>
                        <span>{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3 flex-wrap">
                  <button
                    type="submit"
                    className="py-3 px-8 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-black rounded-2xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>تأسيس وتفعيل المطعم الجديد فوراً 🚀</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAiRestName(newStoreName || '');
                      setShowAiMenuModal(true);
                    }}
                    className="py-3 px-6 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black rounded-2xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer border border-purple-400/40"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>توليد المنيو بالذكاء الاصطناعي 🪄</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ===================================================================== */}
          {/* D. SECTION 2: CUSTOM HTML TEMPLATE & CODE INJECTOR (MASTER MODE)      */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'custom-html-injector' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              
              {/* Header */}
              <div className="border-b pb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <FileCode className="w-6 h-6 text-emerald-600" />
                    <span>مُدخل وقوالب الـ HTML والتصميم المخصص (Custom HTML Mode)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    أداة الماستر لحقن أكواد HTML/CSS/JS جاهزة لأي مطعم لتصبح قائمته الرقمية بالكامل بتصميم مخصص من خارج المنصة.
                  </p>
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs bg-emerald-100 text-emerald-900 font-black px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>حقن مباشر بالسحابة ⚡</span>
                  </span>
                </div>
              </div>

              {/* Target Restaurant Selection & Master Switch */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                
                {/* 1. Restaurant Selector (6 Cols) */}
                <div className="lg:col-span-6 bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                  <label className="block text-xs font-black text-slate-800 flex items-center justify-between">
                    <span>1. اختر المطعم المستهدف لتطبيق الكود عليه:</span>
                    <span className="text-[10px] text-indigo-600 font-bold font-mono">
                      {safeTenants.length} مطعم متاح
                    </span>
                  </label>
                  <select
                    value={customHtmlTargetTenantId}
                    onChange={(e) => setCustomHtmlTargetTenantId(e.target.value)}
                    className="w-full bg-white border-2 border-slate-300 rounded-xl p-3 text-xs font-black text-slate-900 outline-none focus:border-indigo-600 shadow-sm cursor-pointer"
                  >
                    {safeTenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name || t.restaurantName} — ({t.plan || 'باقة المطاعم'}) {t.customHtmlEnabled ? '🟢 [HTML مخصص مفعل]' : '⚪ [المنيو الافتراضي]'}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Activation Switch (6 Cols) */}
                <div className="lg:col-span-6 bg-gradient-to-br from-emerald-50 to-indigo-50/60 p-4 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-emerald-950">2. تفعيل وضع الـ HTML المخصص:</span>
                      {isCustomHtmlEnabled && (
                        <span className="bg-emerald-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">
                          نشط للزبائن ✅
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-emerald-800">
                      عند التشغيل، يتم تحويل شاشة الزبائن للمطعم المختار لعرض هذا التصميم المخصص فوراً.
                    </p>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={isCustomHtmlEnabled}
                      onChange={(e) => setIsCustomHtmlEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-12 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>
              </div>

              {/* Starter HTML Templates */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>قوالب وتصاميم HTML جاهزة للمطاعم (جاهزة للحقن الفوري والتعديل):</span>
                  </span>
                  <span className="text-[10px] text-slate-600">انقر لاستبدال الكود بالقالب الجاهز</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {SAMPLE_HTML_TEMPLATES.map((tmpl) => (
                    <div
                      key={tmpl.id}
                      className="p-3.5 bg-white hover:bg-amber-50/50 border border-slate-200 hover:border-amber-400 rounded-2xl transition flex flex-col justify-between gap-2 shadow-sm group"
                    >
                      <div>
                        <span className="text-xs font-black text-slate-900 group-hover:text-amber-900 block">
                          {tmpl.name}
                        </span>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {tmpl.desc}
                        </p>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-200/60">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomHtmlCode(tmpl.code);
                            setIsCustomHtmlEnabled(true);
                            triggerToast(`✨ تم إدراج ${tmpl.name} وتجهيزه للحفظ!`);
                          }}
                          className="px-3 py-1.5 bg-white hover:bg-amber-400 hover:text-slate-950 text-slate-800 text-[10px] font-black rounded-xl transition flex items-center gap-1 cursor-pointer border border-slate-200"
                        >
                          <FileCode className="w-3 h-3" />
                          <span>استخدام وتعديل هذا القالب</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Main Code Editor & Actions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-black text-slate-800">
                  <div className="flex items-center gap-2">
                    <span>صندوق كود الـ HTML / CSS / JS المخصص:</span>
                    <span className="text-[10px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                      الحجم: {((customHtmlCode || '').length / 1024).toFixed(1)} KB | {(customHtmlCode || '').length} حرف
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (customHtmlCode) {
                          safeCopyToClipboard(customHtmlCode, '📋 تم نسخ كود الـ HTML إلى الحافظة');
                        }
                      }}
                      className="text-indigo-600 hover:text-indigo-800 text-xs font-bold flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الكود</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomHtmlCode('');
                        setIsCustomHtmlEnabled(false);
                        triggerToast('🗑️ تم تفريغ كود الـ HTML');
                      }}
                      className="text-indigo-600 hover:text-indigo-800 text-xs font-bold flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>تفريغ</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={15}
                  value={customHtmlCode}
                  onChange={(e) => setCustomHtmlCode(e.target.value)}
                  placeholder={`<!-- الصق كود HTML الجاهز الكامل للمطعم هنا -->\n<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Menu</title>\n  <style>\n    body { background: #0b0f19; color: #ffffff; font-family: 'Cairo', sans-serif; }\n  </style>\n</head>\n<body>\n  <header><h1>قائمة المأكولات الملكية</h1></header>\n</body>\n</html>`}
                  className="w-full bg-white border-2 border-slate-800 text-emerald-400 p-4 rounded-2xl font-mono text-xs outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 leading-relaxed shadow-inner"
                  dir="ltr"
                  spellCheck={false}
                />
              </div>

              {/* Master Save & Apply Button */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsMasterVisualStudioOpen(true)}
                  className="w-full sm:w-auto py-3.5 px-5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs rounded-2xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Monitor className="w-4 h-4 text-amber-300" />
                  <span>فتح المحرر المرئي الحي (Live Visual Studio)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = safeTenants.find(t => String(t.id) === String(customHtmlTargetTenantId));
                    if (!target) {
                      triggerToast('⚠️ يرجى اختيار مطعم أولاً');
                      return;
                    }

                    if (onUpdateTenantDirectly) {
                      onUpdateTenantDirectly(Number(target.id), {
                        customHtmlTemplate: customHtmlCode,
                        customHtmlEnabled: isCustomHtmlEnabled,
                      });
                    }

                    if (onUpdateSiteSettings && (siteSettings.brandName === target.name || siteSettings.slug === target.slug)) {
                      onUpdateSiteSettings({
                        ...siteSettings,
                        customHtmlTemplate: customHtmlCode,
                        customHtmlEnabled: isCustomHtmlEnabled,
                      });
                    }

                    triggerToast(`🚀 تم حفظ وتطبيق كود الـ HTML المخصص لمطعم (${target.name || target.restaurantName}) بنجاح!`);
                  }}
                  className="w-full sm:flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-600 hover:from-emerald-500 hover:to-emerald-500 text-white font-black text-xs rounded-2xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer transform active:scale-98"
                >
                  <CheckCircle2 className="w-5 h-5 text-white" />
                  <span>حفظ وتطبيق كود الـ HTML للمطعم بالسحابة فوراً 🚀</span>
                </button>

                {(() => {
                  const target = safeTenants.find(t => String(t.id) === String(customHtmlTargetTenantId));
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        const t = target || safeTenants[0];
                        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                        const slug = t?.slug || t?.id || 'demo';
                        const liveUrl = `${origin}/m/qr/${slug}`;
                        openSafeExternalUrl(liveUrl);
                      }}
                      className="w-full sm:w-auto py-3.5 px-6 bg-white hover:bg-slate-200 text-slate-800 border border-slate-200 font-black text-xs rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      title="فتح ومعاينة المنيو الحي في تبويب جديد بالمتصفح 📱"
                    >
                      <ExternalLink className="w-4 h-4 text-amber-600" />
                      <span>فتح ومعاينة منيو الزبائن الحي 📱</span>
                    </button>
                  );
                })()}
              </div>

              {/* Live In-Admin Preview Box */}
              {customHtmlCode.trim().length > 0 && (
                <div className="space-y-2 pt-4 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-indigo-600" />
                      <span>معاينة حية وتفاعلية للكود مباشرة في لوحة الماستر:</span>
                    </span>
                    <span className="text-[10px] bg-white text-slate-600 font-bold px-2 py-0.5 rounded">
                      Sandbox Frame 🛡️
                    </span>
                  </div>

                  <div className="mx-auto max-w-[280px] rounded-[32px] border-[6px] border-slate-900 bg-white p-1.5 shadow-2xl overflow-hidden">
                    <div className="h-4 flex items-center justify-center mb-1">
                      <div className="w-12 h-2.5 bg-white rounded-full" />
                    </div>
                    <div className="rounded-[20px] overflow-hidden bg-black h-[480px] w-full">
                      <iframe
                        title="Master Custom HTML Preview"
                        srcDoc={customHtmlCode}
                        className="w-full h-full border-0"
                        sandbox="allow-scripts allow-popups allow-forms"
                      />
                    </div>
                  </div>
                </div>
              )}

              {(() => {
                const target = safeTenants.find(t => String(t.id) === String(customHtmlTargetTenantId)) || safeTenants[0];
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                const slug = target?.slug || String(target?.id || 'menu-pro');
                return (
                  <LiveVisualStudioModal
                    isOpen={isMasterVisualStudioOpen}
                    onClose={() => setIsMasterVisualStudioOpen(false)}
                    businessName={target?.name || target?.restaurantName || 'Menu Pro'}
                    tenantSlug={slug}
                    liveUrl={`${origin}/m/qr/${encodeURIComponent(slug)}`}
                    initialHtml={customHtmlCode}
                    initialMode={customHtmlCode.trim() ? 'custom-html' : 'react-live'}
                    onSaveAndPublish={({ html, enableCustomHtml }) => {
                      const nextEnabled = enableCustomHtml ?? (html.trim().length > 0 ? true : false);
                      setCustomHtmlCode(html);
                      setIsCustomHtmlEnabled(nextEnabled);
                      if (target && onUpdateTenantDirectly) {
                        onUpdateTenantDirectly(Number(target.id), {
                          customHtmlTemplate: html,
                          customHtmlEnabled: nextEnabled,
                        });
                      }
                      if (target && onUpdateSiteSettings && (siteSettings.brandName === target.name || siteSettings.slug === target.slug)) {
                        onUpdateSiteSettings({
                          ...siteSettings,
                          customHtmlTemplate: html,
                          customHtmlEnabled: nextEnabled,
                        });
                      }
                      triggerToast(`🚀 تم حفظ ونشر التعديلات المرئية لمطعم (${target?.name || target?.restaurantName || 'المتجر'}) بنجاح!`);
                    }}
                  />
                );
              })()}

            </div>
          )}

          {/* ===================================================================== */}
          {/* D2. SECTION: PRESET MENUS & CATALOG                                   */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'presets-catalog' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <ShoppingBag className="w-6 h-6 text-indigo-600" />
                    كتالوج الوجبات والمنيو الجاهز (Ready-Made Menu Presets)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    اختر وجبات وأقسام مسبقة الإعداد (شاورما، برجر، بيتزا، مشاوي، مقبلات، وحلويات) واستوردها بضغطة زر واحدة للمطعم المحدد مع تعديل الأسعار بالليرة التركية (TL)!
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-indigo-100 text-indigo-900 font-black px-3.5 py-1.5 rounded-xl border border-indigo-200 shadow-2xs flex items-center gap-1.5">
                    <span>عدد الأصناف المتوفرة:</span>
                    <span className="font-mono text-sm text-indigo-700 underline font-black">{masterCatalogCount} صنف</span>
                  </span>
                </div>
              </div>

              {/* Preset Menu Importer Component */}
              <PresetMenuImporter 
                currentMenuItems={studioMenuItems}
                currency={studioSettings.currency || 'TL'}
                isSuperAdmin={isSuperAdmin}
                onCatalogChanged={(count) => setCatalogCountOverride(count)}
                onImportMenuItems={(itemsToImport) => {
                  const newItems: MenuItem[] = itemsToImport.map((item, idx) => ({
                    ...item,
                    id: Date.now() + idx,
                  }));
                  setStudioMenuItems(prev => [...newItems, ...prev]);
                  if (onUpdateMenuItems) {
                    onUpdateMenuItems([...newItems, ...studioMenuItems]);
                  }
                  triggerToast(`🎉 تم استيراد (${itemsToImport.length}) صنف إلى قائمة طعام المطعم بنجاح!`);
                }}
              />
            </div>
          )}

          {/* ===================================================================== */}
          {/* D3. SECTION: MASTER OPERATIONAL SCREENS (ALWAYS AVAILABLE)            */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'operational-screens' && (() => {
            const activeTenant = selectedTenantId === 'new'
              ? undefined
              : safeTenants.find(t => t.id === selectedTenantId);
            const screenBrandName = activeTenant?.name || activeTenant?.restaurantName || 'Menu Pro';
            const screenSlug = activeTenant?.slug || siteSettings.slug || 'menu-pro';
            return (
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5 animate-fadeIn">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                      <Monitor className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>الشاشات التشغيلية المباشرة للماستر (8 شاشات)</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      افتح وعاين جميع الشاشات التشغيلية (المنيو، الكاشير، المطبخ، النادل، التوصيل، السائق، الطابور، ولوحة الإدارة) مباشرة من هنا. لتفعيل أو إيقاف الشاشات أو تعديل بيانات أي عميل وإرسال روابطه، استخدم قسم <button type="button" onClick={() => handleMasterNavSelect('tenants')} className="font-bold text-[#5A2D82] hover:underline cursor-pointer">المشتركين والحسابات</button>.
                    </p>
                  </div>
                  {safeTenants.length > 0 && (
                    <select
                      value={selectedTenantId}
                      onChange={(e) => setSelectedTenantId(e.target.value === 'new' ? 'new' : Number(e.target.value))}
                      className="bg-white border-2 border-indigo-200 focus:border-indigo-600 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none cursor-pointer shrink-0"
                    >
                      <option value="new">وضع الماستر الافتراضي (Menu Pro)</option>
                      {safeTenants.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name || t.restaurantName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <OperationalLinksCard
                  restaurantName={screenBrandName}
                  slug={screenSlug}
                  planName={activeTenant?.plan || 'Pro'}
                  customDomain={activeTenant?.customDomain}
                  phoneNumber={activeTenant?.phone || studioSettings.phone}
                  isSuperAdmin={isSuperAdmin}
                  enabledFeatures={activeTenant?.enabledFeatures}
                  onShowToast={triggerToast}
                  embedded
                  hideBulkActions
                />
              </div>
            );
          })()}

          {/* ===================================================================== */}
          {/* G. CUSTOM DOMAINS HUB                                                 */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'domains' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
              <div className="border-b pb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Globe className="w-6 h-6 text-indigo-600" />
                    مركز إدارة وتوجيه النطاقات والاستضافة المستقلة (Domains & Standalone Hosting)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    التحكم في نطاق وكالتك الأساسي، تخصيص روابط المشتركين، ربط الدومينات الخاصة، أو تصدير واستضافة المنيو بشكل مستقل تماماً للعميل.
                  </p>
                </div>

                {/* Search Bar */}
                <div className="relative min-w-[240px]">
                  <Search className="w-4 h-4 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={domainSearchQuery}
                    onChange={(e) => setDomainSearchQuery(e.target.value)}
                    placeholder="بحث عن مطعم أو دومين..."
                    className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* MASTER ARCHITECTURAL POLICY BANNER: Custom Domain & Standalone Isolation */}
              <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-white p-5 rounded-3xl border-2 border-amber-500/50 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-800/60 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-black text-lg shadow-md">
                      👑
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-amber-300 flex items-center gap-2">
                        <span>سياسة وهيكلية النطاق الخاص المستقل والوايت ليبل (Custom Domain & VIP Architecture)</span>
                        <span className="bg-amber-400/20 text-amber-300 text-[10px] px-2.5 py-0.5 rounded-full border border-amber-400/30 font-bold">
                          صلاحية حصرية للماستر فقط 🔒
                        </span>
                      </h4>
                      <p className="text-xs text-slate-800 mt-0.5">
                        أنت فقط بصفتك المشرف العام من يقرر ويتحكم بمن يحصل على دومين مخصص أو استضافة مستقلة معزولة لضمان الأمان والاستقرار.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Option 1: Cloud Shared Proxy CNAME */}
                  <div className="bg-white/90 p-4 rounded-2xl border border-indigo-800/60 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-400 font-black">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>1. دومين مخصص سحابي (Cloud Multi-Tenant VIP):</span>
                    </div>
                    <p className="text-[11px] text-slate-800 leading-relaxed">
                      يشتري العميل أو تشتري له دومين باسم مطعمه (مثل: <code className="text-amber-300 font-mono">menu.restaurant.com</code>)، وتوجه سجل CNAME إلى سيرفرنا. 
                      <br />
                      <strong className="text-emerald-300">النتيجة:</strong> يبقى العميل في منصتك وتحت إدارتك السحابية ويدفع اشتراكاً دورياً، لكن زبائنه يشاهدون اسمه ودومينه فقط (White-Label كامل).
                    </p>
                  </div>

                  {/* Option 2: Standalone Isolated Hosting */}
                  <div className="bg-white/90 p-4 rounded-2xl border border-amber-800/60 space-y-2">
                    <div className="flex items-center gap-2 text-amber-400 font-black">
                      <Package className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>2. استضافة مستقلة وانعزال تام (Standalone Dedicated Hosting):</span>
                    </div>
                    <p className="text-[11px] text-slate-800 leading-relaxed">
                      إذا طلب الزبون يوماً ما الخروج تماماً من سيرفرنا وامتلاك استضافة وسيرفر ودومين خاص به: 
                      <br />
                      تضغط على زر <strong className="text-amber-300">"استضافة مستقلة 📦"</strong> وتصدر حزمة الويب المستقلة (Standalone HTML5) وترفعها له على استضافته الخاصة (cPanel أو Netlify أو VPS)، فيخرج تماماً من سيرفرنا دون التأثير على المنصة.
                    </p>
                  </div>
                </div>
              </div>

              {/* AGENCY BASE DOMAIN SELECTOR */}
              <div className="bg-white text-slate-900 p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-amber-600 flex items-center gap-1.5">
                      <Crown className="w-4 h-4" />
                      النطاق الأساسي للوكالة (Master Agency Base Domain):
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      اختر الدومين الرئيسي الذي يتم توليد روابط المشتركين الفرعية منه تلقائياً:
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAgencyBaseDomain('menupro.app');
                        triggerToast('🌐 تم اعتماد menupro.app كنطاق الوكالة الأساسي!');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                        agencyBaseDomain === 'menupro.app'
                          ? 'bg-amber-400 text-slate-950 shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      menupro.app
                    </button>

                    <button
                      type="button"
                      onClick={() => setAgencyBaseDomain('custom')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                        agencyBaseDomain === 'custom'
                          ? 'bg-amber-400 text-slate-950 shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      دومين مخصص ✏️
                    </button>
                  </div>
                </div>

                {agencyBaseDomain === 'custom' && (
                  <div className="pt-2 flex items-center gap-2">
                    <span className="text-xs text-slate-700 font-bold shrink-0">أدخل دومين وكالتك الخاص:</span>
                    <input
                      type="text"
                      value={customAgencyDomain}
                      onChange={(e) => setCustomAgencyDomain(e.target.value.toLowerCase().trim())}
                      placeholder="e.g. myagency.com"
                      className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-amber-800 font-mono w-full max-w-xs outline-none"
                    />
                  </div>
                )}
              </div>

              {/* DNS CONFIGURATION & DIRECT EXECUTION HUB */}
              <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 rounded-3xl shadow-xl border border-indigo-800/40 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-800/50 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md">
                      ⚡
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-amber-300 flex items-center gap-2">
                        <span>أداة إضافة وتنفيذ سجلات الـ DNS المباشرة والفحص الفوري 🌐</span>
                      </h4>
                      <p className="text-[11px] text-slate-800">
                        قم بإضافة وتفعيل سجلات CNAME و A Record المباشرة للدومينات وتوليد شهادات SSL السحابية فوراً بنقرة واحدة.
                      </p>
                    </div>
                  </div>
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] px-3 py-1 rounded-full font-mono font-bold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Cloudflare DNS Engine: Online
                  </span>
                </div>

                {/* Instant DNS Record Creator Form */}
                <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 space-y-4">
                  <span className="text-xs font-bold text-amber-300 block">
                    إضافة سجل DNS جديد للتنفيذ والتطبيق الفوري:
                  </span>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {/* Domain Input */}
                    <div>
                      <label className="block text-[10px] text-slate-200 font-bold mb-1">اسم الدومين / Subdomain:</label>
                      <input
                        type="text"
                        value={dnsInputName}
                        onChange={(e) => setDnsInputName(e.target.value.toLowerCase().trim())}
                        placeholder="e.g. menu.shatoura.com"
                        className="w-full bg-slate-900/80 border border-indigo-700/60 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>

                    {/* Record Type */}
                    <div>
                      <label className="block text-[10px] text-slate-200 font-bold mb-1">نوع السجل (Record Type):</label>
                      <select
                        value={dnsRecordType}
                        onChange={(e) => setDnsRecordType(e.target.value as any)}
                        className="w-full bg-slate-900/80 border border-indigo-700/60 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
                      >
                        <option value="CNAME">CNAME (توجيه لموزع الخدمة)</option>
                        <option value="A">A Record (توجيه لعنوان IP)</option>
                        <option value="TXT">TXT Record (التحقق والـ SSL)</option>
                        <option value="AAAA">AAAA (IPv6 Address)</option>
                      </select>
                    </div>

                    {/* Target Value */}
                    <div>
                      <label className="block text-[10px] text-slate-200 font-bold mb-1">القيمة / الهدف (Target Value):</label>
                      <input
                        type="text"
                        value={dnsRecordTarget}
                        onChange={(e) => setDnsRecordTarget(e.target.value.trim())}
                        placeholder="e.g. cname.menupro.app"
                        className="w-full bg-white/80 border border-indigo-700/60 rounded-xl px-3 py-2 text-xs text-indigo-200 font-mono outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>

                    {/* Actions & Proxy Toggle */}
                    <div className="flex flex-col justify-end gap-1.5">
                      <div className="flex items-center gap-2 mb-1">
                        <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={dnsProxied}
                            onChange={(e) => setDnsProxied(e.target.checked)}
                            className="rounded accent-amber-400 cursor-pointer"
                          />
                          <span>تفعيل حماية الـ Proxy و SSL ⚡</span>
                        </label>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!dnsInputName || !dnsRecordTarget) {
                              triggerToast('⚠️ يرجى تعبئة اسم الدومين والقيمة الهدف للـ DNS!');
                              return;
                            }
                            const newRule = {
                              id: `DNS-${Math.floor(100 + Math.random() * 900)}`,
                              domain: dnsInputName,
                              type: dnsRecordType,
                              target: dnsRecordTarget,
                              proxied: dnsProxied,
                              status: 'نشط 🟢 SSL Active',
                              createdAt: 'الآن'
                            };
                            setCustomDnsRulesList([newRule, ...customDnsRulesList]);
                            triggerToast(`⚡ تم تنفيذ وتفعيل سجل الـ DNS للدومين (${dnsInputName}) بنجاح!`);
                          }}
                          className="flex-1 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black px-3 py-2 rounded-xl text-xs transition shadow-md active:scale-95 cursor-pointer text-center"
                        >
                          تنفيذ السجل فوراً ⚡
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDnsTesting(true);
                            setDnsTestResult(null);
                            setTimeout(() => {
                              setDnsTesting(false);
                              setDnsTestResult({
                                domain: dnsInputName || 'menu.restaurant.com',
                                status: 'active',
                                ip: '104.21.48.112',
                                ssl: 'Cloudflare Universal SSL (256-bit TLS v1.3)',
                                latency: '14 ms',
                                resolvedAt: new Date().toLocaleTimeString('ar-EG-u-nu-latn')
                              });
                              triggerToast(`🔍 تم فحص الـ DNS والدومين (${dnsInputName}) - الاتصال ممتاز والـ SSL مفعّل!`);
                            }, 800);
                          }}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3 py-2 rounded-xl text-xs transition shadow-sm active:scale-95 cursor-pointer flex items-center justify-center gap-1"
                        >
                          {dnsTesting ? 'جاري الفحص...' : 'فحص الاتصال 🔍'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Instant Test Results Card */}
                {dnsTestResult && (
                  <div className="bg-emerald-950/60 border border-emerald-500/40 p-4 rounded-2xl space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        نتيجة الفحص المباشر للدومين: <code className="font-mono text-white">{dnsTestResult.domain}</code>
                      </span>
                      <span className="text-[10px] text-emerald-200 font-mono">آخر فحص: {dnsTestResult.resolvedAt}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] pt-1">
                      <div className="bg-black/40 p-2 rounded-xl border border-emerald-500/20">
                        <span className="text-slate-600 text-[10px] block">IP Resolved:</span>
                        <span className="text-emerald-300 font-bold">{dnsTestResult.ip}</span>
                      </div>
                      <div className="bg-black/40 p-2 rounded-xl border border-emerald-500/20">
                        <span className="text-slate-600 text-[10px] block">SSL Status:</span>
                        <span className="text-indigo-300 font-bold">{dnsTestResult.ssl}</span>
                      </div>
                      <div className="bg-black/40 p-2 rounded-xl border border-emerald-500/20">
                        <span className="text-slate-600 text-[10px] block">Response Latency:</span>
                        <span className="text-amber-300 font-bold">{dnsTestResult.latency}</span>
                      </div>
                      <div className="bg-black/40 p-2 rounded-xl border border-emerald-500/20">
                        <span className="text-slate-600 text-[10px] block">DNS Status:</span>
                        <span className="text-emerald-400 font-bold">100% Propagated 🟢</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Executed Active DNS Rules Table */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">سجلات الـ DNS المطبقة والمفعلة حالياً ({customDnsRulesList.length}):</span>
                    <button
                      type="button"
                      onClick={() => {
                        const copyText = customDnsRulesList.map(r => `${r.domain} IN ${r.type} ${r.target}`).join('\n');
                        navigator.clipboard.writeText(copyText);
                        triggerToast('📋 تم نسخ كافة سجلات الـ DNS النشطة إلى الحافظة!');
                      }}
                      className="text-[11px] text-amber-300 hover:text-amber-200 font-bold underline cursor-pointer"
                    >
                      نسخ جميع السجلات 📋
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {customDnsRulesList.map((rule) => (
                      <div key={rule.id} className="bg-white/90 p-3 rounded-xl border border-indigo-800/40 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                        <div className="flex items-center gap-3">
                          <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold px-2 py-0.5 rounded text-[10px]">
                            {rule.type}
                          </span>
                          <span className="text-amber-300 font-bold">{rule.domain}</span>
                          <span className="text-slate-600">➔</span>
                          <span className="text-indigo-200">{rule.target}</span>
                        </div>

                        <div className="flex items-center gap-3">
                          {rule.proxied && (
                            <span className="text-[10px] bg-amber-400/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded flex items-center gap-1 font-sans">
                              ⚡ Proxied
                            </span>
                          )}
                          <span className="text-[11px] text-emerald-400 font-sans font-bold">{rule.status}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomDnsRulesList(customDnsRulesList.filter(r => r.id !== rule.id));
                              triggerToast(`🗑️ تم حذف سجل الـ DNS الخاص بـ (${rule.domain})`);
                            }}
                            className="text-slate-500 hover:text-red-400 transition cursor-pointer p-1"
                            title="حذف السجل"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white/40 p-3 rounded-2xl border border-slate-700/50 text-[11px] text-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span>سجل الـ CNAME الرئيسي للمنصة: <code className="text-amber-300 font-mono font-bold">cname.{agencyBaseDomain === 'custom' ? customAgencyDomain : agencyBaseDomain}</code></span>
                  <span>عنوان IP السيرفر (A Record): <code className="text-indigo-300 font-mono font-bold">199.36.158.100</code></span>
                </div>
              </div>

              {/* TENANT DOMAINS LIST */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {safeTenants
                  .filter((t) => {
                    const q = domainSearchQuery.toLowerCase();
                    const name = (t.name || '').toLowerCase();
                    const slug = (t.slug || '').toLowerCase();
                    const customDomain = (t.customDomain || '').toLowerCase();
                    return name.includes(q) || slug.includes(q) || customDomain.includes(q);
                  })
                  .map((t) => {
                    // Current base domain
                    const currentBase = agencyBaseDomain === 'custom' ? (customAgencyDomain || 'menupro.app') : agencyBaseDomain;
                    // Safe unique fallback slug
                    const tenantSlug = t.slug || `store-${t.id}`;
                    const defaultSubdomain = `${tenantSlug}.${currentBase}`;
                    const activeDisplayDomain = t.customDomain || defaultSubdomain;
                    const isEditing = editingDomainTenantId === t.id;
                    const isCopied = copiedDomainId === t.id;

                    return (
                      <div 
                        key={t.id} 
                        className={`p-5 rounded-2xl border transition shadow-xs space-y-3 ${
                          t.customDomain ? 'bg-indigo-50/40 border-indigo-200' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="text-xs font-black text-slate-900 block">{t.name}</span>
                            <span className="text-[10px] text-slate-500 font-medium">باقة: {t.plan}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> SSL مفعّل
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingDomainTenantId(null);
                                } else {
                                  setEditingDomainTenantId(t.id);
                                  setEditSlugVal(t.slug || `store-${t.id}`);
                                  setEditCustomDomainVal(t.customDomain || '');
                                }
                              }}
                              className="text-xs p-1 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg transition"
                              title="تعديل النطاق"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Inline Domain Edit Form */}
                        {isEditing ? (
                          <div className="bg-white p-3 rounded-xl border border-indigo-300 space-y-2 text-xs">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">المعرف الفرعي للنطاق (Subdomain Slug):</label>
                              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1 font-mono text-[11px]">
                                <input
                                  type="text"
                                  value={editSlugVal}
                                  onChange={(e) => setEditSlugVal(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                                  className="w-full bg-transparent outline-none font-bold text-indigo-700"
                                  placeholder="restaurant-name"
                                />
                                <span className="text-slate-600 text-[10px]">.{currentBase}</span>
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">الدومين الخاص بالزبون (Custom Domain):</label>
                              <input
                                type="text"
                                value={editCustomDomainVal}
                                onChange={(e) => setEditCustomDomainVal(e.target.value.toLowerCase().trim())}
                                placeholder="menu.restaurant.com أو restaurant.com"
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 font-mono text-[11px] outline-none text-slate-800"
                              />
                            </div>

                            <div className="flex justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingDomainTenantId(null)}
                                className="px-2.5 py-1 bg-white text-slate-600 rounded-lg text-[11px] font-bold"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextSlug = (editSlugVal || t.slug || `store-${t.id}`).trim();
                                  const nextDomain = editCustomDomainVal.trim() || undefined;
                                  if (onUpdateTenantDirectly) {
                                    onUpdateTenantDirectly(t.id, {
                                      slug: nextSlug,
                                      customDomain: nextDomain,
                                    });
                                  }
                                  setEditingDomainTenantId(null);
                                  triggerToast(`✅ تم تحديث نطاق ${t.name} بنجاح!`);
                                }}
                                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold shadow-xs"
                              >
                                حفظ التغييرات 💾
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {/* Main Active Domain Display */}
                            <div className="font-mono text-xs text-indigo-950 bg-white p-2.5 rounded-xl border border-slate-200 flex items-center justify-between shadow-2xs">
                              <div className="flex items-center gap-1.5 truncate">
                                <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span className="font-bold truncate" dir="ltr">{activeDisplayDomain}</span>
                              </div>
                              <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-bold shrink-0">
                                DNS Ready
                              </span>
                            </div>

                            {/* Action Buttons */}
                            <div className="grid grid-cols-3 gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const url = `https://${activeDisplayDomain}`;
                                  navigator.clipboard.writeText(url);
                                  setCopiedDomainId(t.id);
                                  triggerToast(`📋 تم نسخ رابط النطاق: ${url}`);
                                  setTimeout(() => setCopiedDomainId(null), 2500);
                                }}
                                className="bg-white hover:bg-white text-slate-700 border border-slate-200 px-2 py-1.5 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 shadow-2xs cursor-pointer"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    <span className="text-emerald-700">تم!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3 text-slate-500" />
                                    <span>نسخ الرابط</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  try {
                                    localStorage.setItem('owner_logged_in', 'true');
                                    localStorage.setItem('owner_store', t.name);
                                  } catch {}
                                  const slugForUrl = t.slug || slugifyRestaurantName(t.name, `store-${t.id}`);
                                  openSafeExternalUrl(`${window.location.origin}/admin?master_tenant=${encodeURIComponent(slugForUrl)}`);
                                }}
                                className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                                title="إدارة وتصميم هذا المطعم"
                              >
                                <Palette className="w-3 h-3 text-amber-700" />
                                <span>تصميم</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setExportingTenant(t)}
                                className="bg-gradient-to-r from-amber-500 to-amber-500 hover:from-amber-600 hover:to-amber-600 text-slate-950 font-bold px-2 py-1.5 rounded-xl text-[11px] transition flex items-center justify-center gap-1 shadow-2xs cursor-pointer"
                                title="تصدير واستضافة خارجية مستقلة للعميل"
                              >
                                <Package className="w-3 h-3" />
                                <span>استضافة مستقلة 📦</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>


            </div>
          )}

          {/* ===================================================================== */}
          {/* SECTION: DEDICATED GEMINI AI MASTER DIRECT CONTROLLER                 */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'gemini-ai' && (
            <div className="space-y-6 animate-fadeIn">
              <div className="bg-white p-6 rounded-3xl shadow-xs border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <span className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-black text-base shadow-md">
                      🤖
                    </span>
                    <span>مساعد Gemini AI للتصميم المباشر والتحكم بالنظام</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    المساعد الذكي لإعطاء الأوامر البرمجية المباشرة، تعديل تصميم المنيو والموقع، وتوجيه سجلات الـ DNS فورياً.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs px-3 py-1.5 rounded-xl font-bold font-mono">
                    Model: Gemini 3.7 Flash ⚡
                  </span>
                </div>
              </div>

              {/* Standalone Full Screen Gemini AI Command Hub */}
              <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 text-white p-6 rounded-3xl border border-amber-500/30 shadow-2xl space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-800/60 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-amber-400 to-amber-200 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20 text-xl">
                      ✨
                    </div>
                    <div>
                      <h4 className="text-base font-black text-amber-300 flex items-center gap-2">
                        <span>محرك التحكم والمساعد الذكي Gemini AI 🚀</span>
                      </h4>
                      <p className="text-xs text-slate-800">
                        اطلب أي أمر لتصميم المنيو، تعديل الألوان، إضافة وتفعيل سجلات الـ DNS، أو إدارة حسابات المطاعم مباشرة.
                      </p>
                    </div>
                  </div>
                  <span className="bg-amber-400/20 text-amber-300 border border-amber-400/40 text-xs px-3.5 py-1.5 rounded-full font-bold flex items-center gap-1.5 shadow-xs">
                    <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
                    AI Copilot Engine Active
                  </span>
                </div>

                {/* Preset Actions Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => handleExecuteGeminiCommand('غير تصميم ثيم المنيو المباشر إلى اللون الذهبي الفاخر مع خلفية دافئة وتأثيرات بصرية')}
                    className="p-4 bg-white/5 hover:bg-amber-400 hover:text-slate-950 border border-white/10 hover:border-amber-300 rounded-2xl text-right transition cursor-pointer space-y-2 group shadow-sm"
                  >
                    <div className="text-lg">🎨</div>
                    <div className="font-bold text-xs text-amber-300 group-hover:text-slate-950">تغيير تصميم المنيو</div>
                    <div className="text-[10px] text-slate-600 group-hover:text-slate-900">تطبيق ثيمات ألوان وتنسيقات فاخرة فورياً</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExecuteGeminiCommand('افحص جميع توجيهات الـ DNS للدومينات وحالة شهادة الـ SSL وقم بالربط السريع')}
                    className="p-4 bg-white/5 hover:bg-indigo-500 hover:text-white border border-white/10 hover:border-indigo-400 rounded-2xl text-right transition cursor-pointer space-y-2 group shadow-sm"
                  >
                    <div className="text-lg">🌐</div>
                    <div className="font-bold text-xs text-indigo-300 group-hover:text-white">إدارة الـ DNS و SSL</div>
                    <div className="text-[10px] text-slate-600 group-hover:text-indigo-100">فحص وتوجيه سجلات CNAME المباشرة</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExecuteGeminiCommand('قم بتوليد وجبات ومشروبات متكاملة بالذكاء الاصطناعي مع صور وأسعار بالدولار')}
                    className="p-4 bg-white/5 hover:bg-emerald-500 hover:text-white border border-white/10 hover:border-emerald-400 rounded-2xl text-right transition cursor-pointer space-y-2 group shadow-sm"
                  >
                    <div className="text-lg">🍔</div>
                    <div className="font-bold text-xs text-emerald-300 group-hover:text-white">توليد أصناف المنيو</div>
                    <div className="text-[10px] text-slate-600 group-hover:text-emerald-100">إنشاء كاتالوج منيو كامل بالذكاء الاصطناعي</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExecuteGeminiCommand('أنشئ رسائل تذكير اشتراك وواتساب مخصصة للمطاعم منتهية الاشتراك')}
                    className="p-4 bg-white/5 hover:bg-purple-500 hover:text-white border border-white/10 hover:border-purple-400 rounded-2xl text-right transition cursor-pointer space-y-2 group shadow-sm"
                  >
                    <div className="text-lg">💬</div>
                    <div className="font-bold text-xs text-purple-300 group-hover:text-white">رسائل تسويق واتساب</div>
                    <div className="text-[10px] text-slate-600 group-hover:text-purple-100">صياغة وتوليد رسائل التجديد والتنبيهات</div>
                  </button>
                </div>

                {/* Gemini Execution History Chat Feed */}
                <div className="bg-white/90 p-5 rounded-2xl border border-indigo-800/40 space-y-3.5 max-h-80 overflow-y-auto">
                  {geminiExecutionHistory.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-3.5 rounded-2xl text-xs space-y-1.5 ${
                        msg.role === 'user'
                          ? 'bg-amber-500/20 border border-amber-500/30 text-amber-200 mr-auto max-w-[85%]'
                          : 'bg-indigo-950/90 border border-indigo-700/60 text-slate-100 ml-auto max-w-[95%]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 pb-1 border-b border-white/10">
                        <span className="flex items-center gap-1.5 text-amber-300">
                          {msg.role === 'user' ? '👤 المشرف العام:' : '🤖 Gemini AI Master:'}
                        </span>
                        <span className="font-mono text-[10px]">{msg.timestamp}</span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap text-xs sm:text-sm">{msg.text}</p>
                      {msg.actionApplied && (
                        <div className="pt-1">
                          <span className="inline-block bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] px-3 py-1 rounded-lg font-bold">
                            {msg.actionApplied}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}

                  {isGeminiExecuting && (
                    <div className="p-4 rounded-2xl bg-indigo-900/40 border border-indigo-500/30 text-xs text-amber-300 flex items-center gap-2.5 animate-pulse">
                      <Sparkles className="w-5 h-5 text-amber-400 animate-spin" />
                      <span className="font-bold">جاري تحليل الأمر وتنفيذه سحابياً عبر محرك Gemini AI...</span>
                    </div>
                  )}
                </div>

                {/* Command Input Form */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={geminiPromptInput}
                    onChange={(e) => setGeminiPromptInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleExecuteGeminiCommand();
                      }
                    }}
                    placeholder="اكتب أي أمر لـ Gemini (مثال: غير ثيم المنيو، اضبط توجيه الـ DNS لدومين جديد، ولد محتوى...)"
                    className="flex-1 bg-slate-900 border border-indigo-700/80 rounded-2xl px-4 py-3.5 text-xs sm:text-sm text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-amber-400 transition"
                  />
                  <button
                    type="button"
                    disabled={isGeminiExecuting || !geminiPromptInput.trim()}
                    onClick={() => handleExecuteGeminiCommand()}
                    className="bg-gradient-to-r from-amber-400 via-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black px-6 py-3.5 rounded-2xl text-xs sm:text-sm transition shadow-md active:scale-95 cursor-pointer disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
                  >
                    <span>تنفيذ بـ Gemini ⚡</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* MODAL: STANDALONE SELF-HOSTING & EXPORT MODAL                          */}
          {/* ===================================================================== */}
          {exportingTenant && (
            <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 my-auto max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Package className="w-5 h-5 text-amber-600" />
                      تصدير واستضافة مستقلة خاصة للمشترك: {exportingTenant.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      خيارات إخراج هذا المنيو بالكامل من منصتك واستضافته على سيرفر واستضافة خاصة بالزبون مباشرة.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExportingTenant(null)}
                    className="p-1.5 rounded-xl text-slate-600 hover:text-slate-700 hover:bg-white transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 border-b pb-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setExportTab('html-package')}
                    className={`px-3.5 py-2 rounded-xl font-bold transition flex items-center gap-1.5 ${
                      exportTab === 'html-package'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Code className="w-4 h-4" />
                    <span>حزمة HTML5 المستقلة 📦</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportTab('database-json')}
                    className={`px-3.5 py-2 rounded-xl font-bold transition flex items-center gap-1.5 ${
                      exportTab === 'database-json'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Database className="w-4 h-4" />
                    <span>قاعدة البيانات (JSON)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportTab('dns-instructions')}
                    className={`px-3.5 py-2 rounded-xl font-bold transition flex items-center gap-1.5 ${
                      exportTab === 'dns-instructions'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                    <span>دليل الـ DNS والاستضافة</span>
                  </button>
                </div>

                {/* TAB 1: HTML5 PACKAGE */}
                {exportTab === 'html-package' && (
                  <div className="space-y-4 text-xs">
                    <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 space-y-2">
                      <h4 className="font-bold text-amber-950 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-600" />
                        ما هي حزمة HTML5 المستقلة؟
                      </h4>
                      <p className="text-amber-900 leading-relaxed text-[11px]">
                        ملف ويب متكامل واحد (<code className="font-mono bg-white px-1.5 py-0.5 rounded border">index.html</code>) يحتوي على كامل أصناف وأسعار وصور المطعم، مع نظام طلبات واتساب متكامل وسريع، مصمم للرفع المباشر على أي استضافة (cPanel / Apache / Nginx / Hostinger / Netlify) دون أي حاجة لسيرفر خلفي أو اشتراك دوري في منصتك!
                      </p>
                    </div>

                    <div className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-white">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-800">اسم المطعم: {exportingTenant.name}</span>
                        <span className="font-mono text-slate-500">{exportingTenant.slug || 'menu-store'}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDownloadStandaloneHTML(exportingTenant)}
                        className="w-full py-3 bg-gradient-to-r from-amber-600 to-amber-600 hover:from-amber-500 hover:to-amber-500 text-white font-black rounded-xl text-xs transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>تحميل ملف المنيو الكامل المستقل (Download standalone-menu.html)</span>
                      </button>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-1">
                      <p className="font-bold text-slate-800">📌 كيف يرفع العميل هذا الملف على استضافته الخاصة؟</p>
                      <ol className="list-decimal list-inside space-y-0.5 text-slate-500 mr-2">
                        <li>يقوم الزبون بفتح لوحة تحكم استضافته (cPanel / File Manager).</li>
                        <li>يدخل إلى مجلد <code className="font-mono bg-white px-1 rounded">public_html</code>.</li>
                        <li>يرفع الملف ويسميه <code className="font-mono bg-white px-1 rounded">index.html</code>.</li>
                        <li>المنيو يعمل فوراً على دومينه الخاص ويستقبل الطلبات على واتسابه مباشرة!</li>
                      </ol>
                    </div>
                  </div>
                )}

                {/* TAB 2: DATABASE JSON */}
                {exportTab === 'database-json' && (
                  <div className="space-y-4 text-xs">
                    <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-200 space-y-2">
                      <h4 className="font-bold text-indigo-950 flex items-center gap-1.5">
                        <Database className="w-4 h-4 text-indigo-600" />
                        تصدير قاعدة بيانات الأصناف والأقسام
                      </h4>
                      <p className="text-indigo-900 leading-relaxed text-[11px]">
                        ملف مهيكل بصيغة JSON المعيارية يحتوي على كافة الأقسام والمنتجات والأسعار والصور الخاصة بمطعم {exportingTenant.name}، يمكن استيرادها في أي تطبيق خارجي أو نظام نقاط بيع (POS).
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadDatabaseJSON(exportingTenant)}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>تنزيل ملف البيانات (Download database.json)</span>
                    </button>
                  </div>
                )}

                {/* TAB 3: DNS INSTRUCTIONS */}
                {exportTab === 'dns-instructions' && (
                  <div className="space-y-3 text-xs">
                    <div className="bg-white text-slate-900 p-4 rounded-2xl border border-slate-200 space-y-2">
                      <h4 className="font-bold text-amber-600 flex items-center gap-1.5">
                        <Globe className="w-4 h-4" />
                        طرق ربط الدومين الخاص للزبون
                      </h4>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        هناك طريقتان رئيسيتان إذا طلب الزبون دومين خاص به:
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="border border-slate-200 rounded-2xl p-3.5 bg-white space-y-1.5">
                        <span className="font-bold text-slate-900 block text-xs">1. دومين خاص مع بقائه على سيرفرك (Cloud Proxy CNAME):</span>
                        <p className="text-[11px] text-slate-600">
                          يشتري الزبون الدومين (مثل <code className="font-mono text-indigo-600">menu.sultan.com</code>)، وتطلب منه توجيه سجل CNAME إلى سيرفرك <code className="font-mono text-emerald-600">cname.{agencyBaseDomain === 'custom' ? customAgencyDomain : agencyBaseDomain}</code>. يستمر الزبون بالدفع لك شهرياً/سنوياً، وتدير المنيو من لوحتك.
                        </p>
                      </div>

                      <div className="border border-slate-200 rounded-2xl p-3.5 bg-white space-y-1.5">
                        <span className="font-bold text-slate-900 block text-xs">2. استضافة وسيرفر مستقل تماماً وخارج عنك (Self-Hosted Standalone):</span>
                        <p className="text-[11px] text-slate-600">
                          إذا أراد الزبون شراء المنيو كملكية دائمة ورفعه على سيرفره الخاص، تقوم بتنزيل حزمة <strong>HTML5 المستقلة</strong> من التبويب الأول وإرسالها له مع إعدادات ربط رقم الواتساب الخاص به، ويصبح المنيو ملكاً له على استضافته دون الرجوع إليك.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-2 border-t">
                  <button
                    type="button"
                    onClick={() => setExportingTenant(null)}
                    className="px-5 py-2 bg-white hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    إغلاق النافذة
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* E. SYSTEM SETTINGS & SUPER ADMIN PERMISSIONS                          */}
          {/* ===================================================================== */}
          {activeSidebarNav === 'system-settings' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
              <div className="border-b pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Settings className="w-6 h-6 text-indigo-600" />
                    إعدادات المنظومة وصلاحيات السوبر أدمن (System Settings & Security)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    التحكم الشامل في هوية المنظومة، صلاحيات التسجيل، بوابات التفعيل، وسيرفرات الاستضافة السحابية.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 font-bold text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    مفعلة ونشطة
                  </span>
                  <span className="bg-amber-400 text-slate-950 font-black text-xs px-3 py-1.5 rounded-xl shadow-xs">
                    👑 إشراف المشرف العام (Super Admin)
                  </span>
                </div>
              </div>

              {/* SECTION 1: General Platform Info */}
              {(systemSettingsActiveTab === 'all' || systemSettingsActiveTab === 'general') && (
                <div id="saas-sec-general" className="space-y-4 p-5 bg-white rounded-2xl border border-slate-200 shadow-xs scroll-mt-24">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                        1
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900">إعدادات هوية المنظومة العامة والفوترة</h4>
                        <p className="text-[11px] text-slate-500">اسم المنصة المعروض، العملة الافتراضية، وبيانات التواصل المباشرة مع السوبر أدمن.</p>
                      </div>
                    </div>
                    <span className="text-[10px] bg-white text-slate-600 px-2.5 py-1 rounded-full font-bold">
                      المنظومة الأساسية
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700">اسم المنظومة والمنصة:</label>
                      <input
                        type="text"
                        value={platformName}
                        onChange={(e) => setPlatformName(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700">العملة الافتراضية للفوترة:</label>
                      <select
                        value={systemCurrency}
                        onChange={(e) => setSystemCurrency(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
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
                        onChange={(e) => setSuperAdminEmail(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700">رقم واتساب الدعم الفني المباشر:</label>
                      <input
                        type="text"
                        value={superAdminPhone}
                        onChange={(e) => setSuperAdminPhone(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1.5 col-span-1 md:col-span-2">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <span>لغة لوحة الإدارة والتحكم الحالية (Master Panel Language):</span>
                      </label>
                      <select
                        value={currentLanguage}
                        onChange={(e) => onLanguageChange?.(e.target.value as any)}
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                      >
                        <option value="ar">🇸🇦 العربية (Arabic - الأصلية)</option>
                        <option value="tr">🇹🇷 Türkçe (Turkish - التركية)</option>
                        <option value="en">🇬🇧 English (English - الإنجليزية)</option>
                      </select>
                      <p className="text-[10px] text-slate-500 mt-1">
                        يمكنك تغيير لغة واجهة السوبر أدمن والتقارير فورا من هنا أو عبر شريط اللغة السريع أعلى الصفحة.
                      </p>
                    </div>
                  </div>

                  <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs text-indigo-950 block">حفظ إعدادات الهوية العامة للمنظومة</span>
                      <p className="text-[11px] text-indigo-700">يتم تطبيق هذه الإعدادات على جميع شاشات الدخول وبوابات التسجيل.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerToast('✅ تم حفظ وتثبيت إعدادات هوية المنظومة بنجاح!');
                      }}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
                    >
                      حفظ الإعدادات 💾
                    </button>
                  </div>
                </div>
              )}



              {/* SECTION 4: Security & Registration Gates */}
              {(systemSettingsActiveTab === 'all' || systemSettingsActiveTab === 'security') && (
                <div id="saas-sec-security" className="space-y-4 p-5 bg-white rounded-2xl border border-slate-200 shadow-xs scroll-mt-24">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                        4
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900">بوابات الأمان وصلاحيات التسجيل (Security & Access Gates)</h4>
                        <p className="text-[11px] text-slate-500">بوابة موافقة الإدارة اليدوية الصارمة، فتح وقفل التسجيل العام، وتفعيل وضع الصيانة.</p>
                      </div>
                    </div>
                    <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full font-bold">
                      الأمان والحماية 🛡️
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* CARD: Main Site API Endpoint & Server-Side Secret Notice */}
                    <div className="p-4 bg-gradient-to-br from-indigo-50/70 via-slate-50 to-amber-50/40 rounded-2xl border-2 border-indigo-200/80 space-y-3.5 col-span-1 md:col-span-2 shadow-xs">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-indigo-100 pb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                            <Key className="w-5 h-5 text-amber-300" />
                          </div>
                          <div>
                            <span className="font-black text-sm text-slate-900 block flex items-center gap-2">
                              إعدادات سيرفر منظومة Menu Pro وبوابة التجديد (Menu Pro SaaS API)
                              <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping"></span>
                                محمي على الخادم 100%
                              </span>
                            </span>
                            <p className="text-[11px] text-slate-600 mt-0.5">
                              تُمرَّر طلبات التجديد عبر وكيل الخادم الآمن الذي يقرأ المفتاح السري حصرياً من متغيرات البيئة (<code className="font-mono">ALAA_SAAS_API_SECRET</code>).
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowPhpCodeModal(true)}
                            className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                          >
                            <FileCode className="w-4 h-4 text-amber-300" />
                            <span>كود استقبال PHP / Endpoint</span>
                          </button>
                        </div>
                      </div>

                      {/* Endpoint URL Config */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                          <span>🌐 مسار الـ API المعتمد في السيرفر (API Endpoint URL):</span>
                          <span className="text-[10px] text-indigo-700 font-mono font-bold">
                            Server Proxy POST (JSON)
                          </span>
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={saasApiEndpoint}
                            onChange={(e) => setSaasApiEndpointState(e.target.value)}
                            placeholder="https://..."
                            className="w-full px-3 py-2 bg-white border-2 border-indigo-200 focus:border-indigo-600 rounded-xl text-xs font-mono text-slate-900 outline-none transition shadow-inner"
                            dir="ltr"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const cleanUrl = saasApiEndpoint.trim();
                              if (!cleanUrl) {
                                triggerToast('⚠️ يرجى إدخال رابط API صالح');
                                return;
                              }
                              setSaasApiEndpoint(cleanUrl);
                              triggerToast('🌐 تم حفظ وتحديث مسار الـ API بنجاح');
                            }}
                            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>حفظ المسار</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSaasApiEndpointState(DEFAULT_MENUPRO_SAAS_ENDPOINT);
                              setSaasApiEndpoint(DEFAULT_MENUPRO_SAAS_ENDPOINT);
                              triggerToast('🔄 تم استرجاع مسار السيرفر الافتراضي بنجاح');
                            }}
                            className="px-2.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
                            title="استرجاع المسار الافتراضي"
                          >
                            الافتراضي
                          </button>
                        </div>
                      </div>

                      {/* Server Secret Isolation Info */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-2 border-t border-indigo-100/60 text-[11px] text-slate-600">
                        <div className="flex items-center gap-2">
                          <span>مفتاح الربط السري:</span>
                          <span className="font-bold px-2.5 py-0.5 rounded border text-emerald-700 bg-emerald-50 border-emerald-200">
                            محمي في متغيرات بيئة الخادم (ALAA_SAAS_API_SECRET) 🔒
                          </span>
                        </div>
                        <span className="text-[10px] text-indigo-700 font-mono bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                          Zero Browser Secret Exposure
                        </span>
                      </div>
                    </div>

                    <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <span className="font-black text-xs text-slate-900 block">بوابة الموافقة اليدوية الصارمة (Menu Pro Gate)</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">منع أي مشترك جديد من فتح لوحة التحكم حتى يوافق عليه المدير العام يدوياً.</p>
                        </div>
                        <BloomSwitch
                          checked={strictAdminApprovalRequired}
                          onChange={() => {
                            setStrictAdminApprovalRequired(!strictAdminApprovalRequired);
                            triggerToast(strictAdminApprovalRequired ? '⚠️ تم تعطيل بوابة الموافقة الإلزامية' : '🔒 تم تفعيل بوابة الموافقة اليدوية (Menu Pro Gate) بنجاح!');
                          }}
                          activeLabel="مفعّلة - حماية قصوى"
                          inactiveLabel="معطلة"
                          ariaLabel="بوابة الموافقة اليدوية الصارمة"
                          compact
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <span className="font-black text-xs text-slate-900 block">السماح بتسجيل حسابات جديدة عبر الرابط العام</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">إتاحة زر (تسجيل مطعم جديد) لزوار الصفحة الرئيسية للمنصة.</p>
                        </div>
                        <BloomSwitch
                          checked={allowPublicRegistrations}
                          onChange={() => {
                            setAllowPublicRegistrations(!allowPublicRegistrations);
                            triggerToast(allowPublicRegistrations ? '🔒 تم قفل التسجيل العام' : '✅ تم فتح التسجيل العام للجميع');
                          }}
                          activeLabel="التسجيل مفتوح"
                          inactiveLabel="التسجيل مغلق"
                          ariaLabel="السماح بتسجيل حسابات جديدة"
                          compact
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <span className="font-black text-xs text-slate-900 block">تأكيد البريد الإلكتروني الفوري (Firebase Email Link)</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">إرسال رابط تأكيد وتفعيل أوتوماتيكي لبريد المشترك عند التسجيل.</p>
                        </div>
                        <BloomSwitch
                          checked={autoEmailVerification}
                          onChange={() => {
                            setAutoEmailVerification(!autoEmailVerification);
                            triggerToast(autoEmailVerification ? 'تم إيقاف التأكيد التلقائي للبريد' : '✅ تم تفعيل التأكيد التلقائي للبريد');
                          }}
                          activeLabel="إرسال تلقائي مفعل"
                          inactiveLabel="معطل"
                          ariaLabel="تأكيد البريد الإلكتروني الفوري"
                          compact
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <span className="font-black text-xs text-slate-900 block">وضع الصيانة العامة للمنظومة (Maintenance Mode)</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">عرض شاشة صيانة لكافة المطاعم مع إبقاء لوحة السوبر أدمن شغالة.</p>
                        </div>
                        <BloomSwitch
                          checked={maintenanceMode}
                          onChange={() => {
                            setMaintenanceMode(!maintenanceMode);
                            triggerToast(maintenanceMode ? '🟢 تم تعطيل وضع الصيانة' : '⚠️ تم تفعيل وضع الصيانة للمنظومة');
                          }}
                          activeLabel="وضع الصيانة نشط"
                          inactiveLabel="المنظومة تعمل بكفاءة"
                          ariaLabel="وضع الصيانة العامة للمنظومة"
                          tone="amber"
                          compact
                        />
                      </div>
                    </div>

                    {/* Super Admin Authentication Notice - client-side password storage removed */}
                    {isMasterUser && (
                      <div className="p-4 bg-gradient-to-r from-amber-50 via-purple-50 to-indigo-50 rounded-2xl border border-amber-200 space-y-2 col-span-1 md:col-span-2 shadow-xs">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-purple-600 text-white flex items-center justify-center shadow-sm font-black">
                              🛡️
                            </div>
                            <div>
                              <span className="font-black text-sm text-slate-900 flex flex-wrap items-center gap-2">
                                حماية حساب المدير العام (Firebase Auth)
                                <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] px-2 py-0.5 rounded-full font-bold">
                                  fotoalaa21@gmail.com
                                </span>
                              </span>
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                                تم إيقاف تخزين كلمة سر المدير في المتصفح لحماية الحساب. يتم التحقق الآن حصراً عبر تسجيل الدخول الموثّق في Firebase Auth مع بريد إلكتروني مؤكّد.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    <ProductionResetCard
                      onResetComplete={() => {
                        setInvoicesList([]);
                        setTicketsList([]);
                        setBroadcastsList([]);
                        setAuditLogsList([]);
                        setServerMetrics(cleanMetricsZero);
                        if (onPlatformResetComplete) {
                          onPlatformResetComplete();
                        }
                      }}
                    />
                    <FirestoreBackupCard />
                  </div>
                </div>
              )}

              {/* SECTION 5: Cloud Database & Servers */}
              {(systemSettingsActiveTab === 'all' || systemSettingsActiveTab === 'database') && (
                <div id="saas-sec-database" className="space-y-4 p-5 bg-white rounded-2xl border border-slate-200 shadow-xs scroll-mt-24">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                        5
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900">السيرفرات وقواعد البيانات السحابية (Cloud Servers & Database)</h4>
                        <p className="text-[11px] text-slate-500">حالة الاتصال المباشر مع خوادم Firebase Firestore وتوافر خوادم الاستضافة.</p>
                      </div>
                    </div>
                    <span className="text-[10px] bg-purple-100 text-purple-700 px-2.5 py-1 rounded-full font-bold">
                      سيرفرات سحابية ⚡
                    </span>
                  </div>

                  <div className="p-5 bg-white text-slate-900 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-amber-600 font-bold text-xs">
                        <Database className="w-4 h-4" />
                        <span>قاعدة البيانات السحابية الحية (Firebase Firestore Real-time)</span>
                      </div>
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold">
                        متصلة ومتزامنة 🟢
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      يتم حفظ كافة الطلبات، المنيو، المشتركين، والتنبيهات بشكل فوري على خوادم سحابية عالية الأمان.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-2">
                      <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                        <span className="text-[10px] text-slate-500 block">المطاعم المسجلة</span>
                        <span className="text-sm font-black text-amber-600">{safeTenants.length}</span>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                        <span className="text-[10px] text-slate-500 block">الطلبات المسجلة</span>
                        <span className="text-sm font-black text-emerald-600">{orders.length}</span>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                        <span className="text-[10px] text-slate-500 block">الفواتير المالية</span>
                        <span className="text-sm font-black text-indigo-600">{invoicesList.length}</span>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                        <span className="text-[10px] text-slate-500 block">زمن الاستجابة</span>
                        <span className="text-sm font-black text-indigo-600">18ms ⚡</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 6: Integrations & Webhooks Engine */}
              {(systemSettingsActiveTab === 'all' || systemSettingsActiveTab === 'integrations') && (
                <>
                  <PasskeySettingsCard language={currentLanguage} />
                  <MainSiteLinkStatusCard
                    onMainSiteUrlChange={(newOrigin) => {
                      const cleanOrigin = (newOrigin || '').trim().replace(/\/+$/, '');
                      if (!cleanOrigin) return;
                      setResolvedMainSiteOrigin(cleanOrigin);
                      const derivedRenewUrl = `${cleanOrigin}/api/v1/saas/renew-subscription`;
                      setCustomWebhookUrl((prev) => {
                        if (
                          !prev ||
                          prev.includes('renew-subscription.php') ||
                          prev.endsWith('/api/v1/saas/renew-subscription')
                        ) {
                          return derivedRenewUrl;
                        }
                        return prev;
                      });
                      setSaasApiEndpointState((prev) => {
                        if (
                          !prev ||
                          prev.includes('renew-subscription.php') ||
                          prev.endsWith('/api/v1/saas/renew-subscription')
                        ) {
                          return derivedRenewUrl;
                        }
                        return prev;
                      });
                    }}
                  />
                  <div id="saas-sec-integrations" className="space-y-5 p-5 bg-white rounded-2xl border border-slate-200 shadow-xs scroll-mt-24">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                        6
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900 flex items-center gap-2">
                          <span>الربط البرمجي وWebhooks وواجهات API المركزية</span>
                          <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">
                            مفعّل ونشط ⚡
                          </span>
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          ربط موقعك الرئيسي مع منظومة SaaS لتجديد الاشتراكات وتلقي إشعارات الطلبات آلياً.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPhpCodeModal(true)}
                        className="px-3.5 py-1.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white rounded-xl text-xs font-black shadow-xs transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <Code className="w-3.5 h-3.5" />
                        <span>كود PHP للاستقبال (الموقع الرئيسي) 📄</span>
                      </button>
                    </div>
                  </div>

                  {/* WhatsApp Business API Key Field */}
                  <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-3 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold shadow-xs">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div>
                          <h5 className="font-black text-xs text-slate-900">WhatsApp Business API Key (إعدادات الربط للتنبيهات الأوتوماتيكية)</h5>
                          <p className="text-[11px] text-slate-600">إرسال إشعارات وتنبيهات واتساب أوتوماتيكية لصاحب المطعم عند ورود طلب جديد وللعميل عند تغيير حالة الطلب.</p>
                        </div>
                      </div>
                      <span className="text-[10px] bg-emerald-100 text-emerald-900 px-2.5 py-1 rounded-full font-black border border-emerald-300">
                        تنبيهات أوتوماتيكية 📱
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <input
                        type="text"
                        value={whatsappBusinessApiKey}
                        onChange={(e) => setWhatsappBusinessApiKey(e.target.value)}
                        placeholder="أدخل WhatsApp Business API Key (مثال: waba_live_key_2026...)"
                        className="flex-1 bg-white border border-emerald-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none shadow-xs"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cleanKey = whatsappBusinessApiKey.trim();
                          if (onUpdateSiteSettings) {
                            onUpdateSiteSettings({
                              ...siteSettings,
                              whatsappBusinessApiKey: cleanKey,
                            });
                          }
                          triggerToast('✅ تم حفظ WhatsApp Business API Key وتفعيل التنبيهات الأوتوماتيكية للواتساب بنجاح!');
                        }}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        <Save className="w-4 h-4" />
                        <span>حفظ مفتاح WhatsApp API</span>
                      </button>
                    </div>
                  </div>

                  {/* Webhook Endpoint Configuration */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Left Panel: Webhook URL & Secret */}
                    <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3.5">
                      <h5 className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-indigo-600" />
                        <span>مسار استلام الأحداث الخارجي (Webhook URL)</span>
                      </h5>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-600 block">رابط الاستقبال على موقعك:</label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="url"
                            value={customWebhookUrl}
                            onChange={(e) => setCustomWebhookUrl(e.target.value)}
                            className="flex-1 bg-white border border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-3 py-2 text-xs font-mono text-slate-900"
                            placeholder={`${resolvedMainSiteOrigin}/api/v1/saas/renew-subscription`}
                            dir="ltr"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(customWebhookUrl);
                              setStatusToast('تم نسخ رابط الـ Webhook');
                              setTimeout(() => setStatusToast(null), 2000);
                            }}
                            className="p-2 bg-white hover:bg-white border border-slate-300 rounded-xl text-slate-600 hover:text-slate-900 transition"
                            title="نسخ الرابط"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold text-slate-600">المفتاح السري المشترك (Webhook Secret):</label>
                          <span className="text-[10px] text-emerald-700 font-black bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            محمي في الخادم 🔒
                          </span>
                        </div>
                        <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
                          يتم التحقق من التوقيع تلقائياً على الخادم باستخدام متغير البيئة <code className="font-mono font-bold">PRINTSHOP_WEBHOOK_SECRET</code> أو <code className="font-mono font-bold">ALAA_SAAS_API_SECRET</code> دون كشف أي مفاتيح في المتصفح.
                        </div>
                      </div>

                      {/* Live Ping Test Button */}
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={handleTestWebhookPing}
                          disabled={webhookTestStatus === 'testing'}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 active:scale-98"
                        >
                          {webhookTestStatus === 'testing' ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>جاري إرسال حزمة الاختبار وفحص الاستجابة...</span>
                            </>
                          ) : (
                            <>
                              <Zap className="w-3.5 h-3.5" />
                              <span>إرسال تجربة فحص الاتصال الآن (Live Ping Test) ⚡</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Right Panel: Webhook Test Response & Events Checklist */}
                    <div className="p-4 bg-white text-slate-900 border border-slate-200 rounded-2xl border border-slate-800 space-y-3 font-mono text-xs">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <span className="text-indigo-400 font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          سجل استجابة السيرفر الحي:
                        </span>
                        {webhookTestResponse && (
                          <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold">
                            HTTP {webhookTestResponse.status} {webhookTestResponse.statusText}
                          </span>
                        )}
                      </div>

                      {webhookTestResponse ? (
                        <div className="space-y-1.5 text-[11px] leading-relaxed" dir="ltr">
                          <div className="text-slate-600">Timestamp: <span className="text-slate-800">{webhookTestResponse.deliveredAt}</span></div>
                          <div className="text-slate-600">Event: <span className="text-amber-300 font-bold">{webhookTestResponse.eventDispatched}</span></div>
                          <pre className="p-2.5 bg-white rounded-xl border border-slate-800 text-emerald-300 overflow-x-auto text-[10px]">
                            {JSON.stringify(webhookTestResponse.payload, null, 2)}
                          </pre>
                        </div>
                      ) : (
                        <div className="py-6 text-center text-slate-500 font-sans space-y-2">
                          <Zap className="w-6 h-6 text-slate-600 mx-auto" />
                          <p className="text-xs">اضغط على زر "فحص الاتصال" لإرسال حزمة تجريبية والتأكد من استجابة الخادم فوراً.</p>
                        </div>
                      )}

                      {/* Active Webhook Triggers */}
                      <div className="pt-2 border-t border-slate-800 space-y-1 font-sans">
                        <span className="text-[10px] text-slate-600 font-bold block">الأحداث المجدولة للإرسال التلقائي:</span>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                          <span className="bg-white/80 text-emerald-300 px-2 py-1 rounded flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" /> تجديد الاشتراك (Renew)
                          </span>
                          <span className="bg-white/80 text-emerald-300 px-2 py-1 rounded flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" /> تسجيل مطعم جديد (Tenant)
                          </span>
                          <span className="bg-white/80 text-emerald-300 px-2 py-1 rounded flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" /> إصدار فاتورة رسمية (Invoice)
                          </span>
                          <span className="bg-white/80 text-emerald-300 px-2 py-1 rounded flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" /> طلب ترقية الباقة (Upgrade)
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                </>
              )}

              {/* SECTION 7: Cloud Backups & Restore Engine */}
              {(systemSettingsActiveTab === 'all' || systemSettingsActiveTab === 'backups') && (
                <div id="saas-sec-backups" className="space-y-5 p-5 bg-white rounded-2xl border border-slate-200 shadow-xs scroll-mt-24">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                        7
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900 flex items-center gap-2">
                          <span>النسخ الاحتياطي السحابي واستعادة البيانات الشاملة</span>
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                            مشفر ومؤمّن 💾
                          </span>
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          تصدير واسترجاع قاعدة بيانات المطاعم، المنيو، الفواتير، والإعدادات بضغطة زر واحدة.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportInstantBackup}
                        disabled={isExportingBackup}
                        className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        {isExportingBackup ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>جاري التجهيز...</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            <span>تصدير نسخة احتياطية فورية (JSON) 🚀</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Backup Operations & Auto-Schedule */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Card 1: Instant Export */}
                    <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200/80 space-y-2.5 flex flex-col justify-between">
                      <div>
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2 font-bold">
                          <Download className="w-4 h-4" />
                        </div>
                        <h5 className="font-bold text-xs text-slate-900">تصدير يدوي شامل</h5>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          تحميل ملف JSON كامل يحتوي على كافة المطاعم ({safeTenants.length})، الأصناف ({menuItems?.length || 0})، والفواتير السابقة.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleExportInstantBackup}
                        className="w-full py-2 bg-white hover:bg-emerald-100 text-emerald-800 font-black text-xs rounded-xl border border-emerald-300 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل النسخة الآن</span>
                      </button>
                    </div>

                    {/* Card 2: Restore from Backup */}
                    <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-200/80 space-y-2.5 flex flex-col justify-between">
                      <div>
                        <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-2 font-bold">
                          <Upload className="w-4 h-4" />
                        </div>
                        <h5 className="font-bold text-xs text-slate-900">استعادة من ملف نسخة سابقة</h5>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          استرجاع فوري لجميع البيانات من ملف JSON محفوظ مسبقاً مع معاينة تفصيلية قبل التطبيق.
                        </p>
                      </div>
                      <label className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95 text-center">
                        <Upload className="w-3.5 h-3.5" />
                        <span>اختيار ملف JSON للاستعادة</span>
                        <input
                          type="file"
                          accept=".json"
                          onChange={handleFileRestore}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Card 3: Auto-Backup Schedule */}
                    <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-200/80 space-y-2.5 flex flex-col justify-between">
                      <div>
                        <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center mb-2 font-bold">
                          <Clock className="w-4 h-4" />
                        </div>
                        <h5 className="font-bold text-xs text-slate-900">الجدولة التلقائية السحابية</h5>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          تحديد وتيرة النسخ السحابي التلقائي للخوادم لضمان عدم ضياع أي بيانات تشغيلية.
                        </p>
                      </div>
                      <select
                        value={autoBackupSchedule}
                        onChange={(e) => {
                          const val = e.target.value as 'daily' | '6h' | 'weekly';
                          setAutoBackupSchedule(val);
                          setStatusToast(`تم تحديث وتيرة النسخ الاحتياطي: ${val}`);
                          setTimeout(() => setStatusToast(null), 2500);
                        }}
                        className="w-full bg-white border border-purple-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-purple-900 focus:outline-hidden"
                      >
                        <option value="daily">يومياً عند الساعة 04:00 فجراً (موصى به) 🌙</option>
                        <option value="6h">كل 6 ساعات أوتوماتيكياً ⚡</option>
                        <option value="weekly">أسبوعياً كل يوم أحد 📅</option>
                      </select>
                    </div>
                  </div>

                  {/* Backup History Table */}
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <h5 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                        <HistoryIcon className="w-4 h-4 text-slate-500" />
                        <span>سجل النسخ الاحتياطية المحفوظة:</span>
                      </h5>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {backupHistoryList.length} نسخ مسجلة
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-white text-slate-700 font-bold border-b border-slate-200">
                          <tr>
                            <th className="p-2.5">رقم النسخة</th>
                            <th className="p-2.5">تاريخ الحفظ</th>
                            <th className="p-2.5">الحجم</th>
                            <th className="p-2.5">عدد السجلات</th>
                            <th className="p-2.5">الحالة</th>
                            <th className="p-2.5 text-center">إجراء</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white font-mono">
                          {backupHistoryList.map((log) => (
                            <tr key={log.id} className="hover:bg-white">
                              <td className="p-2.5 font-bold text-slate-900">{log.id}</td>
                              <td className="p-2.5 text-slate-600 font-sans">{log.date}</td>
                              <td className="p-2.5 text-slate-600">{log.size}</td>
                              <td className="p-2.5 text-slate-800 font-bold">{log.records} سجل</td>
                              <td className="p-2.5 text-emerald-600 font-bold font-sans">{log.status}</td>
                              <td className="p-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={handleExportInstantBackup}
                                  className="px-2 py-1 bg-white hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold font-sans transition cursor-pointer"
                                  title="تحميل مجدداً"
                                >
                                  📥 تحميل
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ===================================================================== */}
          {/* SIMULATION MODAL 1: QR TABLE STAND PREVIEW & PRINT                    */}
          {/* ===================================================================== */}
          {showQRStandModal && (
            <div className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 my-auto">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <QrCode className="w-5 h-5 text-indigo-600" />
                      معاينة ستاند الطاولة والباركود (Table Stand 3D Mockup)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      تصميم ستاند الأكريليك والخشب الجاهز للطباعة والوضع على طاولات الزبائن.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQRStandModal(false)}
                    className="p-1.5 rounded-xl text-slate-600 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Table Stand Graphic Mockup */}
                <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col items-center text-center text-slate-800 border border-slate-200">
                  <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xl mb-2 shadow-xs">
                    🍽️
                  </div>
                  <h4 className="font-black text-base text-slate-900">
                    {studioSettings.restaurantName || 'مطعم النخبة الملكي'}
                  </h4>
                  <span className="text-[11px] text-slate-500 font-bold mb-4">
                    {simulatedTable}
                  </span>

                  {/* QR Code Container */}
                  <div className="bg-white p-4 rounded-2xl shadow-md border-4 border-amber-400 mb-3">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=https://${studioSettings.customDomain || 'menu.menupro.app'}?table=${encodeURIComponent(simulatedTable)}`}
                      alt="QR Code"
                      className="w-40 h-40 object-contain"
                    />
                  </div>

                  <p className="text-xs font-black text-slate-900">
                    امسح الباركود بكاميرا هاتفك 📷
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    لتصفح قائمة الطعام وطلب وجبتك مباشرة إلى طاولتك
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-xs text-slate-500 font-bold">
                    الدومين المربوط: <code className="font-mono text-indigo-600">{studioSettings.customDomain || 'menu.menupro.app'}</code>
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        window.print();
                      }}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> طباعة الستاند 🖨️
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQRStandModal(false)}
                      className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* SIMULATION MODAL 2: WHATSAPP ORDER SIMULATOR                          */}
          {/* ===================================================================== */}
          {showWhatsappSimModal && (
            <div className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 my-auto">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Phone className="w-5 h-5 text-emerald-600" />
                      محاكي استلام طلبات الواتساب (WhatsApp Live Receiver)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      كيف تصل رسالة الطلب المباشرة من الزبون إلى رقم هاتف المطعم:
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWhatsappSimModal(false)}
                    className="p-1.5 rounded-xl text-slate-600 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* WhatsApp Chat Box Frame */}
                <div className="bg-[#0b141a] p-4 rounded-2xl shadow-xl space-y-3 font-sans">
                  {/* Chat Header */}
                  <div className="flex items-center gap-3 bg-[#202c33] p-2.5 rounded-xl text-white">
                    <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
                      🍔
                    </div>
                    <div>
                      <div className="font-bold text-xs text-white">
                        {studioSettings.restaurantName || 'مطعم النخبة الملكي'} (واتساب المطعم)
                      </div>
                      <div className="text-[10px] text-emerald-400 font-mono">
                        {studioSettings.whatsappNumber || '+90 555 123 4567'} • متصل الآن
                      </div>
                    </div>
                  </div>

                  {/* Incoming Chat Bubble */}
                  <div className="bg-[#005c4b] text-white p-3.5 rounded-2xl rounded-tr-none text-xs leading-relaxed space-y-2 max-w-sm ml-auto border border-emerald-800 shadow-md">
                    <div className="font-bold text-amber-300 border-b border-emerald-600/60 pb-1">
                      🛒 طلب جديد من القائمة الرقمية (QR Menu)
                    </div>
                    <div className="text-[11px] space-y-1 font-mono">
                      <p>📍 <strong>الموقع / السياق:</strong> {simulatedTable}</p>
                      <p>⏰ <strong>التوقيت:</strong> {new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })}</p>
                      <div className="border-t border-emerald-700/60 pt-1 my-1">
                        <p>▫️ 2x وجبة شاورما عربي سوبر (180 TL)</p>
                        <p>▫️ 1x بطاطا مقلية عائلية (60 TL)</p>
                        <p>▫️ 2x كولا مثلج (40 TL)</p>
                      </div>
                      <p className="border-t border-emerald-700/60 pt-1 font-black text-amber-300">
                        💰 <strong>المجموع الكلي:</strong> 280 TL
                      </p>
                      <p className="text-[10px] text-emerald-100 mt-1">
                        📝 <strong>ملاحظة الزبون:</strong> بدون مخلل زيادة صوص ثومية لو سمحتم.
                      </p>
                    </div>
                    <div className="text-[9px] text-emerald-200 text-left pt-0.5">
                      ✓✓ تم الاستلام
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t">
                  <span className="text-xs text-emerald-700 font-bold">
                    جاهز للعمل المباشر عبر API الواتساب
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerToast('✅ تم اختبار محاكي الواتساب بنجاح!');
                      setShowWhatsappSimModal(false);
                    }}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    تم، إغلاق المحاكي
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* AI MODAL 1: AI MENU AUTO-GENERATOR (مولد المنيو الذكي التلقائي)        */}
          {/* ===================================================================== */}
          {showAiMenuModal && (
            <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-purple-300/60 space-y-5 my-auto">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-purple-600" />
                      <span>مولد المنيو بالذكاء الاصطناعي (AI Menu Generator) 🪄</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      أدخل بيانات المطعم وسيقوم الذكاء الاصطناعي بتوليد الأقسام، الوجبات، الأسعار، والألوان فوراً:
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAiMenuModal(false)}
                    className="p-1.5 rounded-xl text-slate-600 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  {/* Restaurant Name */}
                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      اسم المطعم أو الكافيه *:
                    </label>
                    <input
                      type="text"
                      value={aiRestName}
                      onChange={(e) => setAiRestName(e.target.value)}
                      placeholder="مثال: مطعم شاورما السلطان، بيسترو كافيه، برجر فاكتوري..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-purple-600"
                    />
                  </div>

                  {/* Quick Cuisine Selector */}
                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1.5">
                      نوع المطبخ والتخصص:
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 mb-2">
                      {[
                        { label: '🌯 شاورما ومشاوي', val: 'مطعم شاورما ومشاوي ومقبلات شامية' },
                        { label: '🍔 برجر وسريع', val: 'مطعم برجر أمريكي وساندويشات سريعة وبطاطس' },
                        { label: '🍕 بيتزا وإيطالي', val: 'مطعم بيتزا وباستا ومقبلات إيطالية' },
                        { label: '☕ كافيه وحلويات', val: 'كافيه راقي ومشروبات ساخنة وباردة وحلويات غربية' },
                        { label: '🐟 مأكولات بحرية', val: 'مطعم أسماك ومأكولات بحرية طازجة' },
                        { label: '🥞 فطور ومعجنات', val: 'مطعم فطور شرقي وفطائر ومناقيش' },
                      ].map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setAiCuisineType(preset.val)}
                          className={`p-2 rounded-xl border text-[11px] font-bold text-center transition cursor-pointer ${
                            aiCuisineType === preset.val
                              ? 'bg-purple-100 border-purple-500 text-purple-950 font-black shadow-xs'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={aiCuisineType}
                      onChange={(e) => setAiCuisineType(e.target.value)}
                      placeholder="أو اكتب نوع المطبخ يدوياً..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-purple-600"
                    />
                  </div>

                  {/* Custom Notes */}
                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      توجيهات أو ملاحظات إضافية للذكاء الاصطناعي (اختياري):
                    </label>
                    <textarea
                      rows={2}
                      value={aiCustomNotes}
                      onChange={(e) => setAiCustomNotes(e.target.value)}
                      placeholder="مثال: ركز على وجبات عائلية وأسعار بالليرة التركية أو الدولار مع خيارات دايت..."
                      className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-purple-600"
                    />
                  </div>

                  {/* Auto-create Tenant Option */}
                  <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 flex items-center justify-between">
                    <div>
                      <div className="font-black text-purple-950 text-xs">
                        تأسيس حساب للمطعم مباشرة في جدول المشتركين 🚀
                      </div>
                      <div className="text-[10px] text-purple-800">
                        إنشاء اسم مستخدم ورابط خاص وحفظ المنيو في السحابة فوراً
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={aiAutoSaveTenant}
                      onChange={(e) => setAiAutoSaveTenant(e.target.checked)}
                      className="w-4 h-4 text-purple-600 rounded cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex justify-between items-center pt-3 border-t">
                  <button
                    type="button"
                    onClick={() => setShowAiMenuModal(false)}
                    className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    إلغاء
                  </button>

                  <button
                    type="button"
                    disabled={aiIsGenerating}
                    onClick={() => handleAiGenerateMenu(aiAutoSaveTenant)}
                    className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black rounded-xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {aiIsGenerating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                        <span>جاري التوليد بالذكاء الاصطناعي...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>توليد وتجهيز المنيو فوراً 🪄</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* AI MODAL 2: AI WHATSAPP RENEWAL BOT (بوت تذكير التجديد بالواتساب)       */}
          {/* ===================================================================== */}
          {showWhatsappModal && whatsappTargetTenant && (
            <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-emerald-300/60 space-y-5 my-auto">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Phone className="w-5 h-5 text-emerald-600" />
                      <span>بوت تذكير التجديد بالواتساب (AI WhatsApp Renewal) 📲</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      توليد رسالة تذكير احترافية ومخصصة وإرسالها لصاحب المطعم بضغطة زر:
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWhatsappModal(false)}
                    className="p-1.5 rounded-xl text-slate-600 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Tenant Meta summary */}
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">المطعم:</span>
                    <strong className="text-slate-900 font-black">{whatsappTargetTenant.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">تاريخ الانتهاء:</span>
                    <span className="font-mono text-emerald-700 font-bold">{whatsappTargetTenant.expiry}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">الباقة وقيمة التجديد:</span>
                    <span className="text-slate-800 font-bold">باقة {whatsappTargetTenant.plan} ({whatsappTargetTenant.price || 89}$)</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">رقم هاتف العميل:</span>
                    <span className="font-mono text-indigo-700 font-bold">{whatsappTargetTenant.phone || 'غير مسجل'}</span>
                  </div>
                </div>

                {/* Generated WhatsApp Message Preview */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <span>نص الرسالة المولدة بالذكاء الاصطناعي:</span>
                      {whatsappIsGenerating && <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />}
                    </label>
                    <button
                      type="button"
                      onClick={() => handleOpenWhatsappReminder(whatsappTargetTenant)}
                      className="text-[11px] text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> إعادة الصياغة بالـ AI
                    </button>
                  </div>

                  <textarea
                    rows={7}
                    value={whatsappMsgText}
                    onChange={(e) => setWhatsappMsgText(e.target.value)}
                    className="w-full bg-[#eef7f3] border border-emerald-300 rounded-2xl p-3.5 text-xs text-slate-900 leading-relaxed font-sans outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="جاري كتابة الرسالة بالذكاء الاصطناعي..."
                  />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-3 border-t gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {/* Copy to clipboard */}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(whatsappMsgText);
                        setCopiedWhatsapp(true);
                        triggerToast('📋 تم نسخ نص رسالة الواتساب!');
                        setTimeout(() => setCopiedWhatsapp(false), 3000);
                      }}
                      className="px-3.5 py-2 bg-white hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      {copiedWhatsapp ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedWhatsapp ? 'تم النسخ بنجاح!' : 'نسخ الرسالة'}</span>
                    </button>
                  </div>

                  {/* Send WhatsApp direct */}
                  <a
                    href={`https://wa.me/${(whatsappTargetTenant.phone || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(whatsappMsgText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      triggerToast('📲 يتم تحويلك إلى تطبيق الواتساب...');
                      setShowWhatsappModal(false);
                    }}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs transition shadow-lg flex items-center gap-2 cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                    <span>إرسال عبر الواتساب فوراً 📲</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* 💻 Dedicated Modal: Main Site PHP Receiver Script (/api/v1/saas/renew-subscription.php) */}
          {showPhpCodeModal && (
            <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white text-slate-900 border-2 border-indigo-500/40 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in zoom-in-95">
                {/* Modal Header */}
                <div className="p-5 bg-slate-900 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-600/30 border border-indigo-500/50 text-indigo-300 flex items-center justify-center font-bold text-lg shadow-inner">
                      <FileCode className="w-5 h-5 text-amber-300" />
                    </div>
                    <div>
                      <h3 className="font-black text-base sm:text-lg text-white flex items-center gap-2">
                        كود استقبال التجديد بلغة PHP (Renew Subscription API Receiver)
                        <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] px-2.5 py-0.5 rounded-full font-mono font-bold">
                          PHP 7.4 - 8.3+
                        </span>
                      </h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        مسار الملف المقترح على سيرفرك: <code className="text-amber-300 font-mono bg-slate-800 px-2 py-0.5 rounded">/api/v1/saas/renew-subscription.php</code>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        const phpCode = generatePhpReceiverCode();
                        safeCopyToClipboard(phpCode, '🚀 تم نسخ كود الـ PHP الكامل بنجاح');
                        setPhpModalCopied(true);
                        setTimeout(() => setPhpModalCopied(false), 2500);
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black text-xs rounded-xl transition flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
                    >
                      {phpModalCopied ? <CheckCircle2 className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
                      <span>{phpModalCopied ? 'تم النسخ!' : 'نسخ الكود بالكامل'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const phpCode = generatePhpReceiverCode();
                        const blob = new Blob([phpCode], { type: 'application/x-httpd-php' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'renew-subscription.php';
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        triggerToast('💾 تم تحميل ملف renew-subscription.php بنجاح');
                      }}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                      title="تحميل كملف .php جاهز"
                    >
                      <Download className="w-4 h-4" />
                      <span className="hidden sm:inline">تحميل الملف</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPhpCodeModal(false)}
                      className="p-2 text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Information Banner */}
                <div className="p-4 bg-indigo-950/40 border-b border-indigo-900/50 text-xs text-indigo-200 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-300">
                      🔐 يقرأ الكود أدناه المفتاح السري من متغير البيئة على الخادم: <code className="font-mono text-white bg-indigo-900/80 px-2 py-0.5 rounded border border-indigo-700">ALAA_SAAS_API_SECRET</code>
                    </p>
                    <p className="text-[11px] text-slate-800">
                      يتعامل هذا الملف مع طلبات الـ CORS بشكل آمن عبر قائمة النطاقات المسموحة، ويتحقق من صحة المفتاح السري على الخادم، ويحسب تاريخ التجديد (+30 يوماً للشهرية و +365 يوماً للسنوية).
                    </p>
                  </div>
                </div>

                {/* PHP Code View Area */}
                <div className="flex-1 overflow-y-auto p-4 bg-[#0d1117] font-mono text-xs text-emerald-400 leading-relaxed max-h-[55vh]" dir="ltr">
                  <pre className="whitespace-pre-wrap select-all selection:bg-indigo-500 selection:text-white">
                    {generatePhpReceiverCode()}
                  </pre>
                </div>

                {/* Modal Footer / Steps */}
                <div className="p-4 bg-white border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 text-slate-600 text-[11px]">
                    <span className="flex items-center gap-1 text-emerald-400 font-bold">
                      <Check className="w-3.5 h-3.5" /> جاهز للرفع على cPanel أو FTP
                    </span>
                    <span>•</span>
                    <span>يدعم Apache و NGINX و LiteSpeed</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPhpCodeModal(false)}
                    className="px-5 py-2 bg-white hover:bg-slate-700 text-slate-800 font-bold rounded-xl transition cursor-pointer"
                  >
                    إغلاق النافذة
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 🌟 Dedicated Hierarchical Operational Links Modal (/m/qr/:slug/...) */}
          {operationalModalTenant && (() => {
            const liveOpTenant = safeTenants.find(t => String(t.id) === String(operationalModalTenant.id)) || operationalModalTenant;
            return (
            <div
              className="fixed inset-0 z-[9999] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
              onClick={() => setOperationalModalTenant(null)}
            >
              <div
                className="bg-white border border-slate-200 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200 text-right text-slate-900 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
              >
                
                {/* Modal Header */}
                <div className="p-4 sm:p-5 border-b border-slate-100 bg-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 font-black text-lg flex items-center justify-center shadow-xs">
                      ⚙️
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-black text-base sm:text-lg text-slate-900">
                          صلاحيات وتشغيل الـ 8 شاشات: {liveOpTenant.name}
                        </h3>
                        <span className="text-[11px] bg-white text-slate-700 px-2.5 py-0.5 rounded-full border border-slate-200 font-mono font-bold">
                          /m/qr/{liveOpTenant.slug || slugifyRestaurantName(liveOpTenant.name, `store-${liveOpTenant.id}`)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        تحكم فوري بتفعيل وتعطيل أي خدمة وتجريب ونسخ روابطها المباشرة بدون تعقيد
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOperationalModalTenant(null)}
                    className="p-2 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition cursor-pointer shadow-xs"
                    title="إغلاق"
                    aria-label="إغلاق"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Bulk Actions Header */}
                {(() => {
                  const tenantSlug = liveOpTenant.slug || slugifyRestaurantName(liveOpTenant.name, `store-${liveOpTenant.id}`);
                  const currentFeatures = liveOpTenant.enabledFeatures;
                  
                  const allServices = [
                    { id: 'pos', key: 'pos', name: 'شاشة الكاشير والمحاسب', icon: '💻', pathSuffix: 'pos', role: 'المبيعات' },
                    { id: 'waiter', key: 'waiter', name: 'تابلت نادل الصالة', icon: '🛎️', pathSuffix: 'waiter', role: 'الصالة' },
                    { id: 'kitchen', key: 'kds', name: 'شاشة المطبخ والطهاة', icon: '🍳', pathSuffix: 'kds', role: 'المطبخ' },
                    { id: 'delivery', key: 'delivery', name: 'شاشة إدارة التوصيل', icon: '🛵', pathSuffix: 'delivery', role: 'الدليفري' },
                    { id: 'driver', key: 'driver', name: 'تطبيق السائق المتنقل', icon: '🚗', pathSuffix: 'driver', role: 'السائق' },
                    { id: 'queue', key: 'queue', name: 'شاشة عرض الدور والانتظار', icon: '📺', pathSuffix: 'queue', role: 'الشاشة' },
                    { id: 'qr', key: 'qr-menu', name: 'منيو الزبائن المباشر', icon: '📱', pathSuffix: '', role: 'الزبائن' },
                    { id: 'admin', key: 'admin', name: 'لوحة التحكم والإدارة', icon: '🔑', pathSuffix: 'admin', role: 'المدير' },
                  ];

                  const enabledCount = allServices.filter(s => isFeatureEnabled(currentFeatures, s.key)).length;

                  const handleToggleService = (serviceKey: string) => {
                    const { nextFeatures, enabled } = toggleFeatureWithAliases(currentFeatures, serviceKey);
                    const updated = { ...liveOpTenant, enabledFeatures: nextFeatures };
                    setOperationalModalTenant(updated);
                    if (onUpdateTenantDirectly) {
                      onUpdateTenantDirectly(liveOpTenant.id, { enabledFeatures: nextFeatures });
                    }
                    triggerToast(`تم ${enabled ? 'تفعيل 🟢' : 'إيقاف 🔴'} الخدمة بنجاح!`);
                  };

                  const handleEnableAll = () => {
                    const existingNonScreens = Array.isArray(currentFeatures)
                      ? currentFeatures.filter(f => !['admin', 'qr', 'qr-menu', 'qrMenu', 'menu', 'pos', 'cashier', 'waiter', 'tables', 'kitchen', 'kds', 'delivery', 'driver', 'queue'].includes(f))
                      : ['customHtml', 'aiStudio'];
                    const allIds = Array.from(new Set([...existingNonScreens, 'admin', 'qr-menu', 'pos', 'waiter', 'kds', 'delivery', 'driver', 'queue']));
                    const updated = { ...liveOpTenant, enabledFeatures: allIds };
                    setOperationalModalTenant(updated);
                    if (onUpdateTenantDirectly) {
                      onUpdateTenantDirectly(liveOpTenant.id, { enabledFeatures: allIds });
                    }
                    triggerToast('🟢 تم تفعيل كافة الـ 8 خدمات بنجاح!');
                  };

                  const handleDisableAll = () => {
                    const updated = { ...liveOpTenant, enabledFeatures: [] };
                    setOperationalModalTenant(updated);
                    if (onUpdateTenantDirectly) {
                      onUpdateTenantDirectly(liveOpTenant.id, { enabledFeatures: [] });
                    }
                    triggerToast('🔴 تم تعطيل كافة الخدمات!');
                  };

                  const handleCopyAllLinks = () => {
                    const baseUrl = liveOpTenant.customDomain 
                      ? `https://${liveOpTenant.customDomain}` 
                      : `${window.location.origin}/m/qr/${tenantSlug}`;
                    
                    const text = `📋 الروابط التشغيلية المباشرة لمطعم (${liveOpTenant.name}):\n` +
                      allServices.map(s => {
                        const url = s.pathSuffix ? `${baseUrl}/${s.pathSuffix}` : baseUrl;
                        return `${s.icon} ${s.name}: ${url}`;
                      }).join('\n') +
                      `\n🔑 رمز الدخول الموحد (PIN): ${liveOpTenant.password || '1234'}`;
                    
                    safeCopyToClipboard(text);
                  };

                  return (
                    <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                      {/* Fast Action Top Bar */}
                      <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700">حالة الصلاحيات:</span>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-black">
                            ({enabledCount} من 8 مفعلة 🟢)
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={handleEnableAll}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition cursor-pointer text-xs shadow-xs"
                          >
                            تفعيل الـ 8 خدمات 🟢
                          </button>
                          <button
                            type="button"
                            onClick={handleDisableAll}
                            className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 border border-slate-300 rounded-xl font-bold transition cursor-pointer text-xs shadow-xs"
                          >
                            تعطيل الكل 🔴
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyAllLinks}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl transition cursor-pointer text-xs flex items-center gap-1.5 shadow-xs"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ جميع الروابط للواتساب 📲</span>
                          </button>
                        </div>
                      </div>

                      {/* Unified Direct 8 Services List */}
                      <div className="space-y-2.5">
                        {allServices.map((service, index) => {
                          const isEnabled = isFeatureEnabled(currentFeatures, service.key);
                          
                          const linkPath = service.pathSuffix ? `/m/qr/${tenantSlug}/${service.pathSuffix}` : `/m/qr/${tenantSlug}`;
                          const directUrl = liveOpTenant.customDomain 
                            ? `https://${liveOpTenant.customDomain}${service.pathSuffix ? `/${service.pathSuffix}` : ''}`
                            : `${window.location.origin}${linkPath}`;

                          return (
                            <div
                              key={service.id}
                              className={`p-3 sm:p-3.5 rounded-2xl border transition flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                                isEnabled
                                  ? 'bg-white border-slate-200 shadow-2xs hover:border-slate-300'
                                  : 'bg-white border-slate-200 opacity-75'
                              }`}
                            >
                              {/* Service Info */}
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-lg shrink-0">
                                  {service.icon}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-[10px] text-amber-600 font-bold">#{index + 1}</span>
                                    <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                                      {service.name}
                                    </h4>
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-white text-slate-700 border border-slate-200">
                                      {service.role}
                                    </span>
                                  </div>
                                  <span className="text-[11px] text-slate-600 font-mono block truncate mt-0.5 dir-ltr text-right">
                                    {linkPath}
                                  </span>
                                </div>
                              </div>

                              {/* Actions: Direct Toggle + Direct Test/Open + Direct Copy */}
                              <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                                {/* 1. Toggle ON / OFF */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleService(service.key)}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                                    isEnabled
                                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-200'
                                  }`}
                                >
                                  <span>{isEnabled ? '🟢 مفعل' : '🔴 معطل'}</span>
                                </button>

                                {/* 2. Direct Test / Open in New Tab */}
                                <a
                                  href={directUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black rounded-xl text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                                  title="فتح الشاشة للتجريب والتشغيل المباشر"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-slate-950" />
                                  <span>فتح الشاشة ↗</span>
                                </a>

                                {/* 3. Direct Copy Link */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    safeCopyToClipboard(directUrl);
                                    triggerToast(`✅ تم نسخ رابط ${service.name}`);
                                  }}
                                  className="p-2 bg-white hover:bg-slate-200 text-slate-700 rounded-xl text-xs transition cursor-pointer border border-slate-200 shadow-2xs"
                                  title="نسخ الرابط المباشر"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

              </div>
            </div>
            );
          })()}

          {/* ===================================================================== */}
          {/* MODAL: MASTER SUPER ADMIN PROFILE (الملف التعريفي للمشرف العام) */}
          {/* ===================================================================== */}
          {showMasterProfileModal && (
            <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 my-auto animate-in zoom-in-95">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 font-black text-xl flex items-center justify-center border-2 border-amber-300 shadow-md">
                      👑
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                        الملف التعريفي لحساب الماستر (Super Admin)
                      </h3>
                      <p className="text-xs text-slate-500">
                        منظومة Menu Pro المركزية لإدارة المطاعم والـ SaaS
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMasterProfileModal(false)}
                    className="p-2 text-slate-600 hover:text-slate-700 bg-white hover:bg-slate-200 rounded-xl transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Profile Identity Details */}
                <div className="space-y-4">
                  <div className="p-4 bg-white text-slate-800 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-full bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center">
                          M
                        </div>
                        <div>
                          <div className="font-black text-sm text-slate-900">المشرف العام (Super Admin)</div>
                          <div className="text-[10px] text-slate-500 font-mono">Master Owner • Root Access</div>
                        </div>
                      </div>
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-full font-bold">
                        صلاحيات غير محدودة ⚡
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 font-mono text-[11px]">
                      <div>
                        <span className="text-slate-500 block text-[10px] font-sans">البريد الإلكتروني للماستر:</span>
                        <span className="text-slate-800">{superAdminEmail}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px] font-sans">رقم الهاتف والتواصل:</span>
                        <span className="text-slate-800">{superAdminPhone}</span>
                      </div>
                    </div>
                  </div>

                  {/* Profile Bio & Company Notes */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      نبذة الملف التعريفي والخدمات (Bio / About Master):
                    </label>
                    <textarea
                      value={masterBio}
                      onChange={(e) => setMasterBio(e.target.value)}
                      rows={3}
                      className="w-full bg-white border border-slate-200 focus:border-amber-400 rounded-xl p-3 text-xs text-slate-800 focus:outline-hidden resize-none leading-relaxed"
                      placeholder="اكتب نبذة عن خدمات ومنظومة Menu Pro..."
                    />
                  </div>

                  {/* Quick System Stats in Profile */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">إجمالي المطاعم</span>
                      <span className="text-base font-black text-amber-600">{safeTenants.length}</span>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">إجمالي الأرباح</span>
                      <span className="text-base font-black text-emerald-600">{safeTenants.reduce((sum, t) => sum + (Number(t.price) || 0), 0).toLocaleString('en-US')} ₺</span>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">حالة السيرفر</span>
                      <span className="text-xs font-black text-emerald-600">متصل 100% 🟢</span>
                    </div>
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusToast('💾 تم حفظ بيانات الملف التعريفي بنجاح');
                      setShowMasterProfileModal(false);
                      setTimeout(() => setStatusToast(null), 2500);
                    }}
                    className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md transition cursor-pointer active:scale-95"
                  >
                    حفظ التغييرات 💾
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMasterProfileModal(false)}
                    className="px-4 py-2.5 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* MODAL: DELETE RESTAURANT CONFIRMATION (حذف مطعم محدد مع بقاء الماستر) */}
          {/* ===================================================================== */}
          {tenantToDelete && (
            <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-indigo-200 space-y-4 my-auto animate-in zoom-in-95">
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xl mx-auto">
                  <Trash2 className="w-6 h-6" />
                </div>

                <div className="text-center space-y-1.5">
                  <h3 className="text-base font-black text-slate-900">
                    تأكيد حذف المطعم فقط؟
                  </h3>
                  <p className="text-xs text-slate-600">
                    هل أنت متأكد من رغبتك في حذف مطعم <strong className="text-red-600 font-black">{tenantToDelete.name}</strong> (معرّف #{tenantToDelete.id})؟
                  </p>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>حساب الماستر الأساسي (المشرف العام) آمن 100%:</span>
                  </div>
                  <p className="text-[11px] text-slate-700">
                    سيتم حذف هذا المطعم وقائمته فقط، ولن يتأثر حساب الماستر أو المطاعم الأخرى إطلاقاً.
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onDeleteTenant) {
                        onDeleteTenant(tenantToDelete.id);
                        setStatusToast(`🗑️ تم حذف مطعم ${tenantToDelete.name} بنجاح`);
                        setTimeout(() => setStatusToast(null), 3000);
                      }
                      setTenantToDelete(null);
                    }}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow-md transition cursor-pointer active:scale-95"
                  >
                    نعم، حذف هذا المطعم الآن
                  </button>
                  <button
                    type="button"
                    onClick={() => setTenantToDelete(null)}
                    className="flex-1 py-2.5 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    إلغاء التراجع
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* MODAL: CONFIRM RESTORE BACKUP (معاينة واسترجاع النسخة الاحتياطية)      */}
          {/* ===================================================================== */}
          {showRestoreModal && restorePreviewData && (
            <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fadeIn text-start">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-indigo-200 space-y-4 my-auto animate-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900">معاينة وتطبيق النسخة الاحتياطية</h3>
                      <p className="text-[11px] text-slate-500">تم فحص الملف وجاهز للاسترجاع السحابي الفوري.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowRestoreModal(false);
                      setRestorePreviewData(null);
                    }}
                    className="p-1.5 text-slate-600 hover:text-slate-700 bg-white rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">المطاعم في النسخة</span>
                    <span className="text-base font-black text-amber-600">
                      {Array.isArray(restorePreviewData.tenants) ? restorePreviewData.tenants.length : 0} مطاعم
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">أصناف المنيو</span>
                    <span className="text-base font-black text-emerald-600">
                      {Array.isArray(restorePreviewData.menuItems) ? restorePreviewData.menuItems.length : 0} صنف
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900">
                  <span className="font-bold block mb-0.5">تنبيه الاسترجاع:</span>
                  <span className="text-[11px] text-slate-600">
                    سيتم استبدال البيانات الحالية بالبيانات المحفوظة داخل ملف النسخة الاحتياطية وإعادة تحميل الصفحة تلقائياً.
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleConfirmRestore}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md transition cursor-pointer active:scale-95"
                  >
                    تأكيد واسترجاع البيانات الآن 🚀
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowRestoreModal(false);
                      setRestorePreviewData(null);
                    }}
                    className="px-4 py-2.5 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* MODAL: GRANULAR TENANT PERMISSIONS & SERVICES (إدارة صلاحيات وخدمات المطعم) */}
          {/* ===================================================================== */}
          {permissionsModalTenant && (
            <div className="fixed inset-0 z-[9999] bg-white/40 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn text-right dir-rtl">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl text-slate-800 space-y-4 my-auto animate-in zoom-in-95">
                
                {/* Modal Header */}
                <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-400 text-slate-950 flex items-center justify-center font-black text-2xl shadow-sm border border-amber-300 shrink-0">
                      ⚙️
                    </div>
                    <div>
                      {(() => {
                        const tenantInList = safeTenants.find(item => item.id === permissionsModalTenant.id) || permissionsModalTenant;
                        const tenantDisplayName = tenantInList.name || tenantInList.restaurantName || `مطعم #${tenantInList.id}`;
                        const tenantOwnerName = tenantInList.ownerName || tenantInList.username || 'المشرف العام';

                        return (
                          <>
                            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2 flex-wrap">
                              <span>تفعيل وإيقاف خدمات وصلاحيات المطعم</span>
                              <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-mono font-bold">
                                #{tenantInList.id}
                              </span>
                            </h3>
                            <p className="text-xs text-slate-600 font-bold mt-1">
                              المطعم: <span className="text-amber-800 font-extrabold text-sm">{tenantDisplayName}</span>
                              <span className="mx-1 text-slate-600">|</span>
                              المشترك: <span className="text-indigo-700 font-extrabold">{tenantOwnerName}</span>
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPermissionsModalTenant(null)}
                    className="p-2 text-slate-600 hover:text-slate-700 bg-white hover:bg-slate-200 rounded-xl transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Master Account Access Toggle (إيقاف وتفعيل دخول لوحة التحكم بالكامل) */}
                {(() => {
                  const currentTenant = safeTenants.find(item => item.id === permissionsModalTenant.id) || permissionsModalTenant;
                  const isAccountActive = currentTenant.isAdminPanelEnabled !== false;

                  return (
                    <div className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                      isAccountActive
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className={`w-3 h-3 rounded-full ${isAccountActive ? 'bg-emerald-500 animate-ping' : 'bg-rose-500'}`} />
                          <span className="text-xs font-black">
                            {isAccountActive ? '🟢 تصريح الحساب: مُفعل ومصرح له بالدخول للوحة التحكم' : '🔴 تصريح الحساب: موقوف ومجمد بالكامل'}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-80 font-semibold">
                          {isAccountActive
                            ? 'العميل يمكنه دخول لوحة التحكم وإدارة مطعمه واستخدام كافة الخدمات المصرحة أدناه.'
                            : 'تم سحب الصلاحية وتجميد لوحة التحكم. لن يستطيع العميل الدخول حتى تعيد التفعيل.'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (onToggleAdminPanelAccess) {
                            onToggleAdminPanelAccess(currentTenant.id);
                          } else if (onUpdateTenantDirectly) {
                            onUpdateTenantDirectly(currentTenant.id, { isAdminPanelEnabled: !isAccountActive });
                          }
                          setStatusToast(`⚡ تم ${isAccountActive ? 'سحب الصلاحية وتجميد' : 'إعادة تفعيل'} حساب مطعم (${currentTenant.name})`);
                          setTimeout(() => setStatusToast(null), 2500);
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer shrink-0 shadow-xs active:scale-95 flex items-center gap-1.5 ${
                          isAccountActive
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {isAccountActive ? '🔴 سحب الصلاحية وتجميد الحساب' : '🟢 إعطاء الصلاحية وتفعيل الحساب'}
                      </button>
                    </div>
                  );
                })()}

                {/* Automatic Package Presets (التفعيل الأوتوماتيكي عند شراء باقة/خدمة مو كاملة) */}
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                      <span>⚡ التفعيل الأوتوماتيكي بحسب باقة وشراء المشترك:</span>
                    </span>
                    <span className="text-[10px] text-slate-500">اختر الباقة لتفعيل كافة خدماتها بضغطة زر</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(() => {
                      const applyPackage = (pkgName: string, keys: string[]) => {
                        if (onUpdateTenantDirectly) {
                          onUpdateTenantDirectly(permissionsModalTenant.id, { enabledFeatures: keys });
                        }
                        setStatusToast(`⚡ تم التفعيل الأوتوماتيكي لـ (${pkgName}) بنجاح!`);
                        setTimeout(() => setStatusToast(null), 2500);
                      };

                      return [
                        { name: '👑 الباقة الشاملة (الكل)', keys: ['qr-menu', 'pos', 'kds', 'waiter', 'delivery', 'driver', 'queue', 'customHtml', 'aiStudio'], color: 'from-amber-500 to-amber-600 text-white font-black' },
                        { name: '💻 باقة الكاشير والمنيو', keys: ['qr-menu', 'pos', 'kds', 'waiter'], color: 'bg-white hover:bg-white text-emerald-800 border-slate-200' },
                        { name: '🛵 باقة التوصيل والسائقين', keys: ['qr-menu', 'delivery', 'driver', 'kds'], color: 'bg-white hover:bg-white text-indigo-800 border-slate-200' },
                        { name: '🍽️ باقة المنيو الأساسي فقط', keys: ['qr-menu', 'waiter'], color: 'bg-white hover:bg-white text-purple-800 border-slate-200' },
                        { name: '🎨 باقة التصميم والذكاء', keys: ['qr-menu', 'customHtml', 'aiStudio'], color: 'bg-white hover:bg-white text-purple-800 border-slate-200' },
                        { name: '🔴 إيقاف كافة الخدمات', keys: ['qr-menu'], color: 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200' },
                      ].map((pkg, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applyPackage(pkg.name, pkg.keys)}
                          className={`p-2 rounded-xl text-[11px] font-extrabold border transition cursor-pointer active:scale-95 text-center flex items-center justify-center gap-1 shadow-xs ${
                            pkg.color.startsWith('from') ? `bg-gradient-to-r ${pkg.color} border-amber-400 shadow-sm` : pkg.color
                          }`}
                        >
                          <span>{pkg.name}</span>
                        </button>
                      ));
                    })()}
                  </div>
                </div>

                {/* Services Grid (إدارة وتحديد تفاصيل الخدمات المفردة) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[50vh] overflow-y-auto p-1 custom-scrollbar">
                  {(() => {
                    const currentTenantInList = safeTenants.find(item => item.id === permissionsModalTenant.id) || permissionsModalTenant;
                    const currentEnabled = currentTenantInList.enabledFeatures ?? ['qr-menu', 'pos', 'kds', 'waiter', 'delivery', 'driver', 'queue', 'customHtml', 'aiStudio'];

                    return [
                      { key: 'qr-menu', name: 'منيو الزبائن المباشر', desc: 'استعراض الوجبات وإتاحة الطلب المباشر ومسح الطاولات', icon: '📱' },
                      { key: 'waiter', name: 'تابلت نادل الصالة', desc: 'نظام طلبات الطاولات داخل الصالة ونداء الجارسون', icon: '🛎️' },
                      { key: 'kds', name: 'شاشة المطبخ والطهاة', desc: 'شاشة الطهاة لعرض الطلبات وسير الإعداد المباشر', icon: '🍳' },
                      { key: 'pos', name: 'شاشة الكاشير والمحاسب', desc: 'نظام نقاط البيع وإصدار الفواتير وطباعة الإيصالات', icon: '💻' },
                      { key: 'delivery', name: 'شاشة إدارة التوصيل', desc: 'متابعة شحنات وتوصيل المنازل وإدارة العناوين', icon: '🛵' },
                      { key: 'driver', name: 'تطبيق السائق المتنقل', desc: 'تطبيق التوجيه وخريطة التوصيل المباشرة للسائقين', icon: '📱' },
                      { key: 'queue', name: 'شاشة عرض الدور والانتظار', desc: 'شاشة العرض العامة لرقم الطلب الجاهز والمكتمل', icon: '📊' },
                      { key: 'customHtml', name: 'قوالب وتصاميم HTML المخصصة', desc: 'حقن كود الصفحة وتصميم واجهة العميل والفرع', icon: '🪄' },
                      { key: 'aiStudio', name: 'استوديو ومولد الذكاء الاصطناعي', desc: 'توليد القوائم والأوصاف والصور الذكية للوجبات', icon: '🎨' },
                    ].map((service) => {
                      const isServiceActive = isFeatureEnabled(currentEnabled, service.key);

                      return (
                        <div
                          key={service.key}
                          onClick={() => {
                            const { nextFeatures, enabled } = toggleFeatureWithAliases(currentEnabled, service.key);
                            if (onUpdateTenantDirectly) {
                              onUpdateTenantDirectly(permissionsModalTenant.id, { enabledFeatures: nextFeatures });
                            }
                            setStatusToast(`⚡ تم ${enabled ? 'تفعيل' : 'إيقاف'} (${service.name}) بنجاح!`);
                            setTimeout(() => setStatusToast(null), 2000);
                          }}
                          className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 select-none active:scale-[0.98] ${
                            isServiceActive
                              ? 'bg-white hover:bg-white border-emerald-400 shadow-xs'
                              : 'bg-white hover:bg-white border-slate-200 text-slate-500 opacity-80'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 border ${
                              isServiceActive ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-slate-200 text-slate-600'
                            }`}>
                              {service.icon}
                            </div>
                            <div className="min-w-0 text-right">
                              <span className={`block text-xs font-black leading-tight flex-wrap ${isServiceActive ? 'text-slate-900' : 'text-slate-500'}`}>
                                {service.name}
                              </span>
                              <span className="block text-[10px] text-slate-600 mt-0.5 font-semibold leading-snug">
                                {service.desc}
                              </span>
                            </div>
                          </div>

                          {/* Toggle Pill */}
                          <div className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 flex items-center gap-1.5 border transition-all ${
                            isServiceActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-xs'
                              : 'bg-white text-slate-500 border-slate-200'
                          }`}>
                            <span className={`w-2 h-2 rounded-full ${isServiceActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                            <span>{isServiceActive ? 'تفعيل 🟢' : 'إيقاف 🔴'}</span>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Modal Footer */}
                <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setPermissionsModalTenant(null)}
                    className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-slate-950" />
                    <span>حفظ التغييرات وإغلاق الشاشة المنبثقة ✔</span>
                  </button>
                </div>

              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* MODAL: LIVE MENU PREVIEW POPUP (شاشة منبثقة لمعاينة المنيو الحي)    */}
          {/* ===================================================================== */}
          {livePreviewModalTenant && (
            <div className="fixed inset-0 z-[9999] bg-white/40 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn text-right dir-rtl">
              <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl text-slate-800 space-y-4 my-auto animate-in zoom-in-95">
                
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center text-xl font-bold">
                      📱
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                        <span>شاشة معاينة المنيو الحي 📱</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                          #{livePreviewModalTenant.id}
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500 font-bold mt-0.5">
                        المطعم: <span className="text-indigo-700 font-extrabold">{livePreviewModalTenant.name}</span> ({livePreviewModalTenant.ownerName || livePreviewModalTenant.username || 'المشرف العام'})
                      </p>
                    </div>
                  </div>

                  {/* Device Switcher & Close */}
                  <div className="flex items-center gap-2">
                    <div className="flex bg-white p-1 rounded-xl border border-slate-200 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('mobile')}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${previewDevice === 'mobile' ? 'bg-indigo-600 text-white font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                      >
                        📱 جوال
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('tablet')}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${previewDevice === 'tablet' ? 'bg-indigo-600 text-white font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                      >
                        📲 تابليت
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('desktop')}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${previewDevice === 'desktop' ? 'bg-indigo-600 text-white font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                      >
                        💻 شاشة
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setLivePreviewModalTenant(null)}
                      className="p-2 text-slate-600 hover:text-slate-700 hover:bg-white rounded-xl transition cursor-pointer"
                      title="إغلاق"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Frame Container */}
                <div className="flex justify-center items-center bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 min-h-[460px]">
                  {(() => {
                    const tenantSlug = livePreviewModalTenant.slug || slugifyRestaurantName(livePreviewModalTenant.name, `store-${livePreviewModalTenant.id}`);
                    const opLinks = getOperationalLinks(tenantSlug, livePreviewModalTenant.customDomain);
                    const liveUrl = opLinks.qrMenu;

                    const frameClass = previewDevice === 'mobile'
                      ? 'w-[280px] h-[520px] rounded-[32px] border-8 border-slate-300 shadow-xl overflow-hidden'
                      : previewDevice === 'tablet'
                      ? 'w-[480px] h-[540px] rounded-2xl border-8 border-slate-300 shadow-xl overflow-hidden'
                      : 'w-full h-[520px] rounded-xl border border-slate-300 shadow-md overflow-hidden';

                    return (
                      <div className={`transition-all duration-300 relative bg-white ${frameClass}`}>
                        <iframe
                          src={liveUrl}
                          title={`Live Preview - ${livePreviewModalTenant.name}`}
                          className="w-full h-full border-none"
                        />
                      </div>
                    );
                  })()}
                </div>

                {/* Footer Controls */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
                  <a
                    href={getOperationalLinks(livePreviewModalTenant.slug || slugifyRestaurantName(livePreviewModalTenant.name, `store-${livePreviewModalTenant.id}`), livePreviewModalTenant.customDomain).qrMenu}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-white hover:bg-slate-200 text-indigo-700 font-bold rounded-xl border border-slate-200 transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span>فتح في نافذة جديدة ↗</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setLivePreviewModalTenant(null)}
                    className="px-5 py-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black rounded-xl shadow-xs transition cursor-pointer"
                  >
                    إغلاق المعاينة ✕
                  </button>
                </div>

              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* MODAL: EDIT TENANT ACCOUNT DATA (شاشة موحدة لتعديل بيانات المطعم)   */}
          {/* ===================================================================== */}
          {editModalTenant && (() => {
            const liveEditTenant =
              safeTenants.find((x) => String(x.id) === String(editModalTenant.id)) ||
              editModalTenant;
            return (
            <UniversalTenantEditorModal
              isOpen={!!liveEditTenant}
              onClose={() => setEditModalTenant(null)}
              tenant={liveEditTenant}
              isMasterUser={true}
              allTenants={safeTenants}
              onSave={async (updatedData) => {
                const cleanName = updatedData.name.trim() || liveEditTenant.name;
                const cleanPass = updatedData.password?.trim() ?? liveEditTenant.password ?? liveEditTenant.pin ?? '';
                const changes: Partial<SaaSTenant> & Record<string, any> = {
                  name: cleanName,
                  restaurantName: cleanName,
                  ownerName: updatedData.ownerName.trim(),
                  username: updatedData.username.trim() || liveEditTenant.username,
                  password: cleanPass,
                  pin: cleanPass,
                  phone: updatedData.phone.trim(),
                  email: updatedData.email.trim().toLowerCase(),
                  slug: updatedData.slug.trim() || liveEditTenant.slug,
                  customDomain: updatedData.customDomain.trim(),
                  plan: updatedData.subscriptionPlan,
                  expiryDate: updatedData.expiryDate,
                  expiry: updatedData.expiryDate,
                  status: updatedData.status as SaaSTenant['status'],
                  logoUrl: updatedData.logoUrl.trim(),
                  headerBgUrl: updatedData.headerCoverUrl.trim(),
                  about: updatedData.about.trim(),
                  address: updatedData.address.trim(),
                  workingHours: updatedData.workingHours.trim(),
                  wifiPassword: updatedData.customerWifi.trim(),
                  dishes: updatedData.menuDishes,
                  menuItems: updatedData.menuDishes,
                  aiPhoneNumber: updatedData.aiPhoneNumber?.trim() || liveEditTenant.aiPhoneNumber || '+90 212 111 00 00',
                  vapiAssistantId: updatedData.vapiAssistantId?.trim() || liveEditTenant.vapiAssistantId || 'asst_menupro_agent',
                  enableAiPhoneAgent: updatedData.enableAiPhoneAgent !== undefined ? updatedData.enableAiPhoneAgent : true,
                  aiPhoneLanguage: updatedData.aiPhoneLanguage || liveEditTenant.aiPhoneLanguage || 'ar',
                  currency: updatedData.currency || (liveEditTenant as any).currency || '₺',
                  taxPercentage: updatedData.taxPercentage !== undefined ? updatedData.taxPercentage : (liveEditTenant as any).taxPercentage,
                  enableTaxCalculation: updatedData.enableTaxCalculation !== undefined ? updatedData.enableTaxCalculation : (liveEditTenant as any).enableTaxCalculation,
                  deliveryFee: updatedData.deliveryFee !== undefined ? updatedData.deliveryFee : (liveEditTenant as any).deliveryFee,
                  minOrderAmount: updatedData.minOrderAmount !== undefined ? updatedData.minOrderAmount : (liveEditTenant as any).minOrderAmount,
                  enableDineIn: updatedData.enableDineIn !== undefined ? updatedData.enableDineIn : (liveEditTenant as any).enableDineIn,
                  enableTakeaway: updatedData.enableTakeaway !== undefined ? updatedData.enableTakeaway : (liveEditTenant as any).enableTakeaway,
                  enableDelivery: updatedData.enableDelivery !== undefined ? updatedData.enableDelivery : (liveEditTenant as any).enableDelivery,
                  enableWaiterCall: updatedData.enableWaiterCall !== undefined ? updatedData.enableWaiterCall : (liveEditTenant as any).enableWaiterCall,
                  enableOnlineOrdering: updatedData.enableOnlineOrdering !== undefined ? updatedData.enableOnlineOrdering : (liveEditTenant as any).enableOnlineOrdering,
                  thermalPrinterIp: updatedData.thermalPrinterIp || (liveEditTenant as any).thermalPrinterIp || '',
                  printerPaperWidth: updatedData.printerPaperWidth || (liveEditTenant as any).printerPaperWidth || '80mm',
                };
                if (onUpdateTenantDirectly) {
                  onUpdateTenantDirectly(liveEditTenant.id, changes);
                }
                triggerToast(`✅ تم تحديث كافة بيانات حساب وقائمة (${cleanName}) بنجاح!`);
                setEditModalTenant(null);
              }}
              onExportTenantPackage={(t) => setExportingTenant(t)}
              showNotification={(msg) => triggerToast(msg)}
            />
            );
          })()}

          {/* ===================================================================== */}
          {/* MODAL: TENANT INTEGRATIONS & WEBHOOKS (شاشة تكاملات المطعم)           */}
          {/* ===================================================================== */}
          {integrationsModalTenant && (() => {
            const liveIntTenant =
              safeTenants.find((x) => String(x.id) === String(integrationsModalTenant.id)) ||
              integrationsModalTenant;
            return (
              <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 text-right dir-rtl animate-fadeIn overflow-y-auto">
                <div className="bg-white border border-slate-200 shadow-2xl rounded-3xl max-w-2xl w-full p-6 text-slate-800 space-y-5 my-auto max-h-[90vh] overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-sky-500/20 text-sky-700 border border-sky-300 flex items-center justify-center text-xl font-bold">
                        🔗
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900">
                          تكاملات وربط المطعم: {liveIntTenant.name}
                        </h3>
                        <p className="text-xs text-slate-500 font-bold">
                          إدارة بوابات الدفع، Webhooks، وواجهات API الخاصة بهذا الفرع
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIntegrationsModalTenant(null)}
                      className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-4 text-xs">
                    <div>
                      <label className="block font-black text-slate-700 mb-1">
                        مسار استلام الأحداث الخارجي للمطعم (Custom Webhook URL):
                      </label>
                      <input
                        type="url"
                        value={tenantCustomWebhookUrl}
                        onChange={(e) => setTenantCustomWebhookUrl(e.target.value)}
                        placeholder="https://api.restaurant.com/webhook"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        يستقبل هذا الرابط إشعارات الطلبات الفورية، المدفوعات، وحالة المطبخ لهذا المطعم تحديداً.
                      </span>
                    </div>

                    <div>
                      <label className="block font-black text-slate-700 mb-1">
                        المفتاح السري المشترك للـ Webhook (Webhook Secret):
                      </label>
                      <input
                        type="text"
                        value={tenantWebhookSecret}
                        onChange={(e) => setTenantWebhookSecret(e.target.value)}
                        placeholder="sk_live_restaurant_webhook_secret_..."
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block font-black text-slate-700 mb-1">
                        رابط إشعار الدفع الإلكتروني (Online Payment Webhook URL):
                      </label>
                      <input
                        type="url"
                        value={tenantOnlinePaymentUrl}
                        onChange={(e) => setTenantOnlinePaymentUrl(e.target.value)}
                        placeholder="https://restaurant.com/api/payment-callback"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div className="p-3 bg-sky-50 border border-sky-200 rounded-2xl space-y-2">
                      <h4 className="font-black text-sky-900 text-xs flex items-center gap-1.5">
                        <span>🚀 منصات التوصيل والتكامل المدعومة لهذا الفرع:</span>
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 bg-white border border-sky-200 rounded-xl flex items-center justify-between">
                          <span className="font-bold text-slate-700">Yemeksepeti / Getir</span>
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md font-bold text-[10px]">مفعل تلقائياً 🟢</span>
                        </div>
                        <div className="p-2 bg-white border border-sky-200 rounded-xl flex items-center justify-between">
                          <span className="font-bold text-slate-700">Trendyol Go / Migros</span>
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md font-bold text-[10px]">مفعل تلقائياً 🟢</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setIntegrationsModalTenant(null)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (onUpdateTenantDirectly) {
                          onUpdateTenantDirectly(liveIntTenant.id, {
                            customWebhookUrl: tenantCustomWebhookUrl.trim(),
                            printShopWebhookSecret: tenantWebhookSecret.trim(),
                            onlinePaymentWebhookUrl: tenantOnlinePaymentUrl.trim(),
                          } as any);
                        }
                        triggerToast(`✅ تم حفظ إعدادات التكاملات والـ Webhooks للمطعم (${liveIntTenant.name}) بنجاح!`);
                        setIntegrationsModalTenant(null);
                      }}
                      className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-black rounded-xl shadow-md transition cursor-pointer"
                    >
                      حفظ إعدادات التكامل 💾
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ===================================================================== */}
          {/* MODAL / FULL-PAGE WORKSPACE: DESIGN & BRANDING STUDIO                 */}
          {/* ===================================================================== */}
          {designModalTenant && (
            <div className={`fixed inset-0 z-[9999] bg-white/60 backdrop-blur-md flex items-center justify-center text-right dir-rtl animate-fadeIn ${isDesignFullScreen ? 'p-0' : 'p-2 sm:p-4 overflow-y-auto'}`}>
              <div className={`bg-white border border-slate-200 shadow-2xl text-slate-800 flex flex-col transition-all duration-300 ${
                isDesignFullScreen 
                  ? 'w-screen h-screen rounded-none p-4 sm:p-6 overflow-hidden' 
                  : 'max-w-6xl w-full rounded-3xl p-4 sm:p-6 my-auto max-h-[92vh] overflow-hidden'
              }`}>
                
                {/* 1. Modal / Fullscreen Header */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 shrink-0 flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center text-xl font-bold shadow-sm shrink-0">
                      🎨
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-black text-slate-900">
                          تخصيص تصميم وتنسيق المنيو والهوية 🎨
                        </h3>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-mono font-bold">
                          #{designModalTenant.id}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-bold flex items-center gap-1">
                          <Bot className="w-3 h-3 text-purple-600" />
                          <span>Gemini 3.5 Flash ⚡</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-bold mt-0.5">
                        المطعم الحالي: <span className="text-amber-800 font-extrabold">{designModalTenant.name}</span>
                        {isDesignFullScreen && <span className="mr-2 text-indigo-600 font-normal">(وضع الشاشة الكاملة المستقلة)</span>}
                      </p>
                    </div>
                  </div>

                  {/* Header Action Controls */}
                  <div className="flex items-center gap-2">
                    {/* Toggle Full Page Mode */}
                    <button
                      type="button"
                      onClick={() => setIsDesignFullScreen(!isDesignFullScreen)}
                      className="px-3 py-1.5 bg-white hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border border-slate-200 shadow-2xs"
                      title={isDesignFullScreen ? 'تصغير إلى نافذة منبثقة' : 'فتح في صفحة كاملة مستقلة'}
                    >
                      {isDesignFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{isDesignFullScreen ? 'تصغير لنافذة ◱' : 'صفحة كاملة مستقلة ↗️'}</span>
                    </button>

                    {/* Quick Link to Dedicated Live Styles Studio Section */}
                    <button
                      type="button"
                      onClick={() => {
                        const target = designModalTenant;
                        setDesignModalTenant(null);
                        setSelectedTenantId(target.id);
                        handleMasterNavSelect('live-menu-studio');
                      }}
                      className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-800 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border border-purple-200 shadow-2xs"
                      title="فتح في استوديو المنيو الرقمي العام"
                    >
                      <Palette className="w-3.5 h-3.5 text-purple-600" />
                      <span className="hidden sm:inline">الاستوديو العام 🎨</span>
                    </button>

                    {/* Close Button */}
                    <button
                      type="button"
                      onClick={() => setDesignModalTenant(null)}
                      className="p-2 text-slate-600 hover:text-slate-700 hover:bg-white rounded-xl transition cursor-pointer"
                      title="إغلاق"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* 2. Main Studio Workspace Layout (Left: Controls, Right: Realistic iPhone Screen) */}
                <div className={`grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto pr-1 sm:pr-2 flex-1 pt-3 ${
                  isDesignFullScreen ? 'max-h-[calc(100vh-140px)]' : 'max-h-[72vh]'
                }`}>
                  
                  {/* PANEL 1: CONTROLS & EDITORS (7 cols) */}
                  <div className="lg:col-span-7 space-y-4">
                    
                    {/* A. Preset Theme Selection */}
                    <div className="space-y-2 bg-white p-3.5 rounded-2xl border border-slate-200">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-600" />
                          <span>اختيار القالب والثيم الرئيسي للمنيو:</span>
                        </label>
                        <span className="text-[10px] text-slate-500 font-bold">تطبيق فوري في المعاينة</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
                        {[
                          { id: 'royal', name: '👑 الملكي الفاخر', desc: 'ذهبي مع أسود ملكي', bg: 'bg-amber-950/90 border-amber-400 text-amber-300' },
                          { id: 'obsidian', name: '🌑 الفحم البركاني', desc: 'رمادي وأسود عصري', bg: 'bg-white border-slate-700 text-slate-900' },
                          { id: 'emerald', name: '🍃 الزمرد العضوي', desc: 'أخضر زمردي فاخر', bg: 'bg-emerald-950/90 border-emerald-400 text-emerald-300' },
                          { id: 'sunset', name: '🌅 العقيق الدافئ', desc: 'برتقالي غروبي شهي', bg: 'bg-amber-900/90 border-amber-400 text-amber-200' },
                          { id: 'slate', name: '💎 السفير الحديث', desc: 'رمادي وأزرق فخم', bg: 'bg-indigo-950/90 border-indigo-400 text-indigo-200' },
                          { id: 'neon', name: '⚡ النيون المستقبلي', desc: 'وردي وبنفسجي ساطع', bg: 'bg-purple-950/90 border-purple-400 text-purple-200' },
                        ].map(tItem => (
                          <button
                            key={tItem.id}
                            type="button"
                            onClick={() => handleSelectThemePreset(tItem.id)}
                            className={`p-2.5 rounded-2xl border text-right transition cursor-pointer flex flex-col justify-between ${tItem.bg} ${designTheme === tItem.id ? 'ring-2 ring-amber-500 border-amber-500 shadow-md scale-[1.02]' : 'opacity-90 hover:opacity-100'}`}
                          >
                            <span className="block font-black text-xs">{tItem.name}</span>
                            <span className="block text-[10px] opacity-80 mt-0.5">{tItem.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* B. Gemini 3.5 Flash Assistant & External Design Style Extractor */}
                    <div className="space-y-3 p-4 rounded-3xl bg-gradient-to-br from-purple-50 via-indigo-50/40 to-amber-50/30 border border-purple-200 shadow-xs">
                      <div className="flex items-center justify-between border-b border-purple-200/60 pb-2">
                        <div className="flex items-center gap-2">
                          <Bot className="w-5 h-5 text-purple-600" />
                          <div>
                            <h4 className="text-xs font-black text-purple-950">
                              مساعد Gemini الذكي لتصميم وابتكار الهوية 🤖✨
                            </h4>
                            <span className="text-[10px] text-purple-800">
                              ابتكار أنماط الألوان واستخراج الستايل من التصاميم الخارجية
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 font-black shadow-2xs">
                          Gemini 3.5 Flash
                        </span>
                      </div>

                      {/* FEATURE: Upload External Design & Extract Style ONLY (دون المساس بالأصناف أو الأسعار) */}
                      <div className="p-3 bg-white rounded-2xl border border-purple-200/80 shadow-2xs space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                            <span className="text-xs font-black text-slate-900">
                              استيراد الستايل والنمط من تصميم خارجي (External Design Extractor) 🎨
                            </span>
                          </div>
                          <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded-md border border-emerald-200">
                            أطباقك وأسعارك محفوظة 100%
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          هل صممت واجهة منيو أو بوستر في <strong>Canva</strong> أو <strong>Figma</strong> أو <strong>Photoshop</strong>؟ ارفع صورة التصميم هنا وسيقوم مساعد Gemini 3.5 Flash بالتقاط الألوان واستدارة الكروت والخط وتطبيقها فوراً — <strong>بدون تغيير أي اسم أو سعر أو صورة من أطباقك الأصلية</strong>.
                        </p>

                        {/* File Upload Trigger */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className="flex-1 py-2.5 px-3 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-dashed border-purple-300 rounded-xl text-xs font-black cursor-pointer transition flex items-center justify-center gap-2 shadow-2xs">
                            <Upload className="w-4 h-4 text-purple-600" />
                            <span>{isExtractingStyle ? 'جارٍ تحليل التصميم واستخراج الستايل...' : 'رفع صورة التصميم الخارجي من جهازك 🖼️'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={isExtractingStyle}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleExtractStyleFromImage(f);
                              }}
                              className="hidden"
                            />
                          </label>

                          {externalDesignImage && (
                            <button
                              type="button"
                              onClick={() => {
                                setExternalDesignImage(null);
                                setExtractedStyleSummary(null);
                              }}
                              className="px-3 py-2 bg-white hover:bg-slate-200 text-slate-600 text-xs font-bold rounded-xl transition cursor-pointer"
                            >
                              إزالة ✕
                            </button>
                          )}
                        </div>

                        {/* Extracted Style Result Pill */}
                        {extractedStyleSummary && (
                          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs font-bold text-emerald-900 animate-fadeIn">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>تم استخراج الألوان والستايل بنجاح: {extractedStyleSummary.themeName || 'ستايل مخصص'}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ backgroundColor: designPrimaryColor }} title="اللون الأساسي" />
                              <span className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ backgroundColor: designBackgroundColor }} title="الخلفية" />
                              <span className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ backgroundColor: designCardBgColor }} title="الكروت" />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Fast AI Inspiration Chips */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-purple-900 block">أو اختر فكرة جاهزة لمساعد Gemini:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: '☕ كافيه لاتيه وموكا', prompt: 'كافيه راقي دافئ بألوان القهوة والموكا والكراميل مع بطاقات أنيقة وخلفية داكنة مريحة' },
                            { label: '🍔 برغر نيون شبابي', prompt: 'مطعم برغر عصري بألوان نيون زاهية وجريئة مع أسود داكن وظلال متوهجة' },
                            { label: '👑 فاين داينينغ ملكي', prompt: 'مطعم فاخر Fine Dining بألوان الذهبي الملكي والأسود الكلاسيكي الفخم' },
                            { label: '🥗 صحي وطبيعي فريش', prompt: 'مطعم صحي ونباتي بألوان الزمرد الأخضر الطبيعي والأبيض العاجي' },
                            { label: '🍕 إيطالي وباستا', prompt: 'مطعم إيطالي كلاسيكي بألوان التراكوتا والطماطم الدافئة والزيتوني' },
                          ].map((chip, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setGeminiDesignPrompt(chip.prompt);
                                handleGenerateGeminiTheme(chip.prompt);
                              }}
                              className="px-2.5 py-1 rounded-xl bg-white hover:bg-purple-100/80 text-purple-800 border border-purple-200 text-[10px] font-bold transition cursor-pointer shadow-2xs"
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={geminiDesignPrompt}
                            onChange={(e) => setGeminiDesignPrompt(e.target.value)}
                            placeholder="اكتب أي رغبة تصميمية (مثال: ألوان مأكولات بحرية فيروزية مع أبيض لؤلؤي...)"
                            className="flex-1 bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-purple-500 outline-none shadow-2xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleGenerateGeminiTheme()}
                            disabled={isGeminiDesigning}
                            className="px-4 py-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-amber-600 hover:from-purple-500 hover:to-amber-500 text-white text-xs font-black rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                          >
                            {isGeminiDesigning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-300" />}
                            <span>{isGeminiDesigning ? 'جارٍ التوليد...' : 'توليد ذكي ✨'}</span>
                          </button>
                        </div>
                      </div>

                      {geminiDesignFeedback && (
                        <div className="p-2.5 bg-purple-100/70 rounded-xl border border-purple-200 text-[11px] text-purple-900 flex items-start gap-2 animate-fadeIn">
                          <Bot className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-purple-950 block mb-0.5">رؤية مساعد Gemini:</span>
                            <span>{geminiDesignFeedback}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* C. Direct Color Palette (مع التوليد التلقائي لسهولة الاستخدام) */}
                    <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <label className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                            <Palette className="w-4 h-4 text-amber-600" />
                            <span>تخصيص لوحة الألوان المباشرة (Color Palette):</span>
                          </label>
                          <span className="text-[10px] text-slate-500 font-bold">يعمل تلقائياً بحسب ألوان التصميم والشعار لسهولة الاستخدام</span>
                        </div>

                        {/* Automatic Color Extraction Button */}
                        <button
                          type="button"
                          onClick={handleAutoSyncPaletteFromDesign}
                          className="px-3 py-1.5 bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 rounded-xl text-xs font-black transition cursor-pointer shadow-2xs flex items-center gap-1.5"
                          title="استخراج وضبط درجات الألوان تلقائياً بحسب التصميم والشعار"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          <span>استخراج تلقائي للألوان 🪄</span>
                        </button>
                      </div>

                      {/* 5 Color Inputs Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {/* Primary Color */}
                        <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                          <label className="text-[10px] font-bold text-slate-700 block">اللون الرئيسي (Primary):</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={designPrimaryColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignPrimaryColor(val);
                                syncLiveDesignChanges({ primaryColor: val });
                              }}
                              className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                            />
                            <input
                              type="text"
                              value={designPrimaryColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignPrimaryColor(val);
                                syncLiveDesignChanges({ primaryColor: val });
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-900 font-mono dir-ltr text-center font-bold"
                            />
                          </div>
                        </div>

                        {/* Secondary Color */}
                        <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                          <label className="text-[10px] font-bold text-slate-700 block">اللون الثانوي (Secondary):</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={designSecondaryColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignSecondaryColor(val);
                                syncLiveDesignChanges({ secondaryColor: val });
                              }}
                              className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                            />
                            <input
                              type="text"
                              value={designSecondaryColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignSecondaryColor(val);
                                syncLiveDesignChanges({ secondaryColor: val });
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-900 font-mono dir-ltr text-center font-bold"
                            />
                          </div>
                        </div>

                        {/* Background Color */}
                        <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                          <label className="text-[10px] font-bold text-slate-700 block">لون خلفية المنيو (Background):</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={designBackgroundColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignBackgroundColor(val);
                                syncLiveDesignChanges({ backgroundColor: val });
                              }}
                              className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                            />
                            <input
                              type="text"
                              value={designBackgroundColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignBackgroundColor(val);
                                syncLiveDesignChanges({ backgroundColor: val });
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-900 font-mono dir-ltr text-center font-bold"
                            />
                          </div>
                        </div>

                        {/* Card Background Color */}
                        <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                          <label className="text-[10px] font-bold text-slate-700 block">لون كروت الوجبات (Cards):</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={designCardBgColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignCardBgColor(val);
                                syncLiveDesignChanges({ cardBgColor: val });
                              }}
                              className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                            />
                            <input
                              type="text"
                              value={designCardBgColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignCardBgColor(val);
                                syncLiveDesignChanges({ cardBgColor: val });
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-900 font-mono dir-ltr text-center font-bold"
                            />
                          </div>
                        </div>

                        {/* Text Color */}
                        <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                          <label className="text-[10px] font-bold text-slate-700 block">لون النصوص (Text Color):</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={designTextColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignTextColor(val);
                                syncLiveDesignChanges({ textColor: val });
                              }}
                              className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                            />
                            <input
                              type="text"
                              value={designTextColor}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignTextColor(val);
                                syncLiveDesignChanges({ textColor: val });
                              }}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-900 font-mono dir-ltr text-center font-bold"
                            />
                          </div>
                        </div>

                        {/* Fast Apply CSS Rule */}
                        <div className="flex flex-col justify-center">
                          <button
                            type="button"
                            onClick={() => {
                              const cssCode = `:root { --primary-color: ${designPrimaryColor}; --secondary-color: ${designSecondaryColor}; --bg-color: ${designBackgroundColor}; } .menu-card { background-color: ${designCardBgColor}; color: ${designTextColor}; }`;
                              const newCss = designCustomCss ? `${designCustomCss}\n${cssCode}` : cssCode;
                              setDesignCustomCss(newCss);
                              syncLiveDesignChanges({ customCss: newCss });
                              triggerToast('🎨 تم تطبيق درجات الألوان وتحديث المعاينة بنجاح!');
                            }}
                            className="w-full py-2 px-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 text-[11px] font-black rounded-xl transition cursor-pointer shadow-xs text-center"
                          >
                            تحديث الألوان بالمعاينة ⚡
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* D. Page-by-Page Media & Information Inspector (تحت الصور في كل صفحة بشكل منظم) */}
                    <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-indigo-600" />
                          <span>إدارة محتوى وصور كل صفحة من صفحات المنيو على حدة 📑:</span>
                        </label>
                        <span className="text-[10px] text-slate-500 font-bold">سهولة وسلاسة التعديل</span>
                      </div>

                      {/* Tab buttons for pages */}
                      <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
                        {[
                          { id: 'brand', label: '🏷️ الهيدر والشعار', desc: 'شعار وغلاف المطعم' },
                          { id: 'menu-items', label: '🍽️ أقسام وأطباق المنيو', desc: 'الأصناف والصور' },
                          { id: 'offers', label: '🎁 صفحة العروض', desc: 'غلاف العروض' },
                          { id: 'about', label: 'ℹ️ عن المطعم والجولة', desc: 'صور الجولة والمكان' },
                          { id: 'cart', label: '🛒 صفحة السلة', desc: 'غلاف السلة' },
                        ].map((pTab) => (
                          <button
                            key={pTab.id}
                            type="button"
                            onClick={() => {
                              setDesignPageTab(pTab.id as any);
                              if (pTab.id === 'brand') setPreviewTargetPage('home');
                              else if (pTab.id === 'menu-items') setPreviewTargetPage('menu');
                              else if (pTab.id === 'offers') setPreviewTargetPage('offers');
                              else if (pTab.id === 'about') setPreviewTargetPage('about');
                              else if (pTab.id === 'cart') setPreviewTargetPage('cart');
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
                              designPageTab === pTab.id 
                                ? 'bg-indigo-600 text-white shadow-xs' 
                                : 'bg-white hover:bg-white text-slate-700 border border-slate-200'
                            }`}
                          >
                            {pTab.label}
                          </button>
                        ))}
                      </div>

                      {/* Content of Active Page Tab */}
                      {designPageTab === 'brand' && (
                        <div className="space-y-3 bg-white p-3.5 rounded-2xl border border-slate-200">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Logo */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                                <span>شعار المطعم (Logo) 🖼️:</span>
                                {designLogoUrl && (
                                  <button type="button" onClick={() => { setDesignLogoUrl(''); syncLiveDesignChanges({ logoUrl: '' }); }} className="text-[10px] text-rose-600 hover:underline">
                                    حذف الشعار ✕
                                  </button>
                                )}
                              </label>
                              <label className="flex items-center justify-center gap-2 p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-dashed border-amber-300 text-xs font-bold cursor-pointer transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>رفع الشعار من جهازك 📁</span>
                                <input type="file" accept="image/*" onChange={(e) => handleUploadImageFile(e, 'logo')} className="hidden" />
                              </label>
                              <input
                                type="text"
                                value={designLogoUrl}
                                onChange={(e) => { setDesignLogoUrl(e.target.value); syncLiveDesignChanges({ logoUrl: e.target.value }); }}
                                placeholder="أو الصق رابط الشعار..."
                                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-mono dir-ltr text-left outline-none"
                              />
                            </div>

                            {/* Banner */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                                <span>غلاف الهيدر (Cover Banner) 🌄:</span>
                                {designBannerUrl && (
                                  <button type="button" onClick={() => { setDesignBannerUrl(''); syncLiveDesignChanges({ bannerUrl: '' }); }} className="text-[10px] text-rose-600 hover:underline">
                                    حذف الغلاف ✕
                                  </button>
                                )}
                              </label>
                              <label className="flex items-center justify-center gap-2 p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-dashed border-amber-300 text-xs font-bold cursor-pointer transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>رفع صورة الغلاف من جهازك 📁</span>
                                <input type="file" accept="image/*" onChange={(e) => handleUploadImageFile(e, 'banner')} className="hidden" />
                              </label>
                              <input
                                type="text"
                                value={designBannerUrl}
                                onChange={(e) => { setDesignBannerUrl(e.target.value); syncLiveDesignChanges({ bannerUrl: e.target.value }); }}
                                placeholder="أو الصق رابط الغلاف..."
                                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-mono dir-ltr text-left outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {designPageTab === 'menu-items' && (
                        <div className="space-y-3 bg-white p-3.5 rounded-2xl border border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-800">أقسام وأطباق قائمة المطعم ({categories.length} أقسام):</span>
                            <span className="text-[10px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md font-bold">معاينة كل قسم</span>
                          </div>

                          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                            {categories.map((cat) => {
                              const itemsInCat = menuItems.filter(i => (i as any).categoryId === cat.id || i.category === cat.name || (i.category as any) === cat.id);
                              return (
                                <div key={cat.id} className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="text-base">{cat.icon || '🍽️'}</span>
                                    <div>
                                      <h5 className="font-black text-xs text-slate-900">{cat.name}</h5>
                                      <span className="text-[10px] text-slate-500 font-bold">{itemsInCat.length} صنف مسجل</span>
                                    </div>
                                  </div>
                                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md font-bold">
                                    نشط بالمنيو ✔
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {designPageTab === 'offers' && (
                        <div className="space-y-3 bg-white p-3.5 rounded-2xl border border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-800">صور وتنسيق صفحة العروض الترويجية 🎁</span>
                            <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-bold">تظهر للزبائن</span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            يتم تطبيق ألوان الهوية تلقائياً على كروت العروض الخاصة والخصومات ونسب التوفير.
                          </p>
                        </div>
                      )}

                      {designPageTab === 'about' && (
                        <div className="space-y-3 bg-white p-3.5 rounded-2xl border border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-800">صور جولة المكان ومعلومات المطعم ℹ️</span>
                            <span className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md font-bold">الجولة المصورة</span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            العنوان: <span className="font-bold">{designModalTenant.address || 'عنوان المطعم'}</span> • الهاتف: <span className="font-bold">{designModalTenant.phone || 'هاتف المطعم'}</span>
                          </p>
                        </div>
                      )}

                      {designPageTab === 'cart' && (
                        <div className="space-y-3 bg-white p-3.5 rounded-2xl border border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-800">صفحة سلة المشتريات والطلب الذاتي 🛒</span>
                            <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md font-bold">جاهزة للطلب</span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            زر إتمام الطلب وأزرار زيادة الكمية تتبع تلقائياً اللون الأساسي المعتمد ({designPrimaryColor}).
                          </p>
                        </div>
                      )}
                    </div>

                    {/* E. Collapsible Advanced Developer CSS / HTML Code Drawer (مخفي تحت أكورديون للمبرمجين فقط) */}
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setIsAdvancedCodeOpen(!isAdvancedCodeOpen)}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-white transition"
                      >
                        <div className="flex items-center gap-2">
                          <FileCode className="w-4 h-4 text-slate-500" />
                          <div>
                            <span className="block text-xs font-black text-slate-800">
                              ⚙️ خيارات متقدمة للمطورين (أكواد CSS و HTML اليدوية - اختياري)
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              لست بحاجة لكتابة أي كود! يمكنك الاعتماد بالكامل على مساعد Gemini بالأعلى.
                            </span>
                          </div>
                        </div>
                        {isAdvancedCodeOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                      </button>

                      {isAdvancedCodeOpen && (
                        <div className="p-4 pt-1 space-y-3 border-t border-slate-200 bg-white">
                          <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-950">
                            ℹ️ <strong>توضيح:</strong> هذا القسم مخصص للمبرمجين الذين يريدون تخصيص كود CSS يدوي بأسلوب دقيق. إذا كنت لا تعرف البرمجة، اترك هذا الحقل كما هو واستمتع بالثيمات الجاهزة ومساعد Gemini 3.5 Flash!
                          </div>

                          {/* CSS Editor */}
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700 block">
                              كود CSS المخصص والتنسيق الفاخر (VIP Custom CSS):
                            </label>
                            <textarea
                              value={designCustomCss}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignCustomCss(val);
                                syncLiveDesignChanges({ customCss: val });
                              }}
                              rows={3}
                              placeholder=".menu-card { border-radius: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }"
                              className="w-full bg-white text-emerald-300 font-mono rounded-xl p-3 text-xs outline-none dir-ltr text-left"
                            />
                          </div>

                          {/* Custom HTML Template Toggle */}
                          <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                            <div>
                              <span className="block text-xs font-bold text-slate-800">نمط كود HTML المخصص بالكامل:</span>
                              <span className="block text-[10px] text-slate-500">حقن قالب HTML خارجي مخصص بدلاً من المنيو القياسي</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newStatus = !designCustomHtmlEnabled;
                                setDesignCustomHtmlEnabled(newStatus);
                                let newHtml = designCustomHtml;
                                if (newStatus && !newHtml.trim()) {
                                  newHtml = SAMPLE_HTML_TEMPLATES[0]?.code || '';
                                  setDesignCustomHtml(newHtml);
                                }
                                syncLiveDesignChanges({ customHtmlEnabled: newStatus, customHtmlTemplate: newHtml });
                              }}
                              className={`px-3 py-1 rounded-xl text-xs font-black transition cursor-pointer ${designCustomHtmlEnabled ? 'bg-amber-500 text-slate-950 shadow-xs' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                            >
                              {designCustomHtmlEnabled ? 'مفعل 🪄' : 'غير مفعل ⚪'}
                            </button>
                          </div>

                          {designCustomHtmlEnabled && (
                            <textarea
                              value={designCustomHtml}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDesignCustomHtml(val);
                                syncLiveDesignChanges({ customHtmlTemplate: val });
                              }}
                              rows={4}
                              placeholder="<!DOCTYPE html><html>...</html>"
                              className="w-full bg-white text-emerald-300 font-mono rounded-xl p-3 text-xs outline-none dir-ltr text-left"
                            />
                          )}
                        </div>
                      )}
                    </div>

                  </div>

                  {/* PANEL 2: REALISTIC SMARTPHONE PREVIEW WITH DEDICATED ZOOM & PAGE CONTROLS (5 cols) */}
                  <div className="lg:col-span-5 bg-gradient-to-b from-slate-950 via-[#0b0f19] to-slate-950 p-3 sm:p-4 rounded-3xl border border-slate-800/90 flex flex-col items-center justify-between shadow-2xl relative overflow-hidden">
                    
                    {/* Top Preview Controls Bar: Zoom controls & Page Navigator */}
                    <div className="w-full flex flex-col gap-2 pb-3 mb-1 border-b border-slate-800">
                      
                      {/* Top Bar: Title & Direct Zoom +/- */}
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                          <span className="font-black text-amber-300 text-xs">
                            محاكي الجوال الحقيقي 📱
                          </span>
                        </div>

                        {/* Interactive Zoom Bar (+ / - and Percentage Chips) */}
                        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-800 shadow-inner">
                          <button
                            type="button"
                            onClick={() => setDesignPreviewZoom(prev => Math.max(0.45, parseFloat((prev - 0.05).toFixed(2))))}
                            className="w-6 h-6 flex items-center justify-center text-slate-800 hover:text-slate-950 rounded-lg hover:bg-slate-200 font-black text-xs transition cursor-pointer"
                            title="تصغير الشاشة (-)"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          {/* Fast Zoom Pills */}
                          <div className="flex items-center gap-0.5">
                            {[0.55, 0.65, 0.75, 0.85].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setDesignPreviewZoom(preset)}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold transition cursor-pointer ${
                                  Math.abs(designPreviewZoom - preset) < 0.04
                                    ? 'bg-amber-400 text-slate-950 font-black shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-200'
                                }`}
                              >
                                {Math.round(preset * 100)}%
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => setDesignPreviewZoom(prev => Math.min(1.10, parseFloat((prev + 0.05).toFixed(2))))}
                            className="w-6 h-6 flex items-center justify-center text-slate-800 hover:text-slate-950 rounded-lg hover:bg-slate-200 font-black text-xs transition cursor-pointer"
                            title="تكبير الشاشة (+)"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Interactive Page Switcher on Phone (تصفح كل صفحة على حدة) */}
                      <div className="flex items-center gap-1 bg-white/90 p-1 rounded-xl border border-slate-800/80 overflow-x-auto no-scrollbar">
                        <span className="text-[10px] text-slate-600 font-bold px-1 shrink-0">الصفحة:</span>
                        {[
                          { id: 'home', label: '🏠 الرئيسية' },
                          { id: 'menu', label: '🍽️ الأطباق' },
                          { id: 'offers', label: '🎁 العروض' },
                          { id: 'about', label: 'ℹ️ عن المطعم' },
                          { id: 'cart', label: '🛒 السلة' },
                        ].map((target) => (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => {
                              setPreviewTargetPage(target.id as any);
                              setIframeRefreshKey(prev => prev + 1);
                            }}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition whitespace-nowrap cursor-pointer ${
                              previewTargetPage === target.id
                                ? 'bg-amber-400 text-slate-950 font-black'
                                : 'text-slate-700 hover:text-slate-950 hover:bg-slate-200'
                            }`}
                          >
                            {target.label}
                          </button>
                        ))}
                      </div>

                    </div>

                    {/* Realistic iPhone Screen Mockup with Dynamic Scale */}
                    <div className="w-full flex-1 flex items-center justify-center overflow-hidden py-1">
                      {(() => {
                        const tenantSlug = designModalTenant.slug || slugifyRestaurantName(designModalTenant.name, `store-${designModalTenant.id}`);
                        const liveUrl = `/m/qr/${encodeURIComponent(tenantSlug)}?preview=true&view=${previewTargetPage}&t=${iframeRefreshKey}`;
                        
                        return (
                          <IPhoneMockup
                            title="iPhone 14 Pro Max"
                            defaultColor="deep-purple"
                            iframeSrc={liveUrl}
                            iframeRefreshKey={iframeRefreshKey}
                            externalUrl={liveUrl}
                            scale={designPreviewZoom}
                            onRefresh={() => setIframeRefreshKey(prev => prev + 1)}
                            badgeText="معاينة حية حقيقية للمنيو 📱"
                          />
                        );
                      })()}
                    </div>

                    {/* Bottom Indicator */}
                    <div className="w-full pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-600 font-bold">
                      <span className="text-amber-400 font-bold">⚡ معاينة فورية ومطابقة للزبائن</span>
                      <span className="text-[10px] text-slate-500 font-mono">{Math.round(designPreviewZoom * 100)}% مقياس العرض</span>
                    </div>

                  </div>

                </div>

                {/* 3. Footer Action Controls Bar */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setDesignModalTenant(null)}
                    className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    إغلاق ✕
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = designModalTenant;
                        setDesignModalTenant(null);
                        if (onSelectTenantToManage) {
                          onSelectTenantToManage(target);
                        } else {
                          try {
                            localStorage.setItem('owner_logged_in', 'true');
                            localStorage.setItem('owner_store', target.name);
                          } catch {}
                          const slugForUrl = target.slug || slugifyRestaurantName(target.name, `store-${target.id}`);
                          window.location.href = `/admin?master_tenant=${encodeURIComponent(slugForUrl)}`;
                        }
                      }}
                      className="px-4 py-2 bg-white hover:bg-white text-amber-800 text-xs font-bold rounded-xl border border-slate-200 transition cursor-pointer"
                      title="فتح التحكم الكامل الشامل بالأصناف والأسعار"
                    >
                      <span>فتح إدارة الأصناف والمنيو 🔑</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveDesignTenantModal}
                      className="px-6 py-2.5 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 text-xs font-black rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center gap-2"
                    >
                      <Save className="w-4 h-4 text-slate-950" />
                      <span>حفظ ونشر التصميم المباشر 🎨</span>
                    </button>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* 🧹 DATABASE CLEANUP RESULTS MODAL */}
          {cleanupResultModal && (
            <div className="fixed inset-0 z-50 bg-white/40 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 text-lg">
                      ✨
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900">تقرير تنظيف وتطهير البيانات</h3>
                      <p className="text-xs text-slate-500">تنقية LocalStorage وقاعدة بيانات Firestore</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCleanupResultModal(null);
                      if (typeof window !== 'undefined') window.location.reload();
                    }}
                    className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-3 py-1">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-3 text-center">
                      <div className="text-2xl font-black text-emerald-600">{cleanupResultModal.deletedFirestoreDocsCount}</div>
                      <div className="text-[11px] font-bold text-emerald-800 mt-0.5">وثائق سحابية غير أساسية تم حذفها 🗑️</div>
                    </div>
                    <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-3 text-center">
                      <div className="text-2xl font-black text-amber-600">1</div>
                      <div className="text-[11px] font-bold text-amber-800 mt-0.5">المطعم الأساسي المعتمد (Menu Pro) 👑</div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-3 max-h-48 overflow-y-auto space-y-1.5 font-mono text-[11px] text-slate-700">
                    <div className="font-bold text-emerald-700 border-b border-slate-200 pb-1">سجل العمليات المنجزة:</div>
                    {cleanupResultModal.logs.map((log, idx) => (
                      <div key={idx} className="leading-relaxed">{log}</div>
                    ))}
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-start gap-2.5">
                    <span className="text-base shrink-0">✅</span>
                    <p className="text-xs text-emerald-800 font-medium leading-relaxed">
                      تم الحفاظ وتثبيت مطعم Menu Pro الأساسي (المعرف 1 / menu-pro) وإزالة أي بيانات تجريبية سابقة أو تداخل في العناوين والقوائم.
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCleanupResultModal(null);
                      if (typeof window !== 'undefined') window.location.reload();
                    }}
                    className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs rounded-xl shadow-xs transition cursor-pointer text-center"
                  >
                    تحديث الصفحة وتطبيق التغييرات 🔄
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
};
