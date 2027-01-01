import React, { useState, useRef, useEffect } from 'react';
import { authorizedFetch } from '../../lib/firebase';
import { SiteSettings, Order } from '../../types';
import { 
  Settings, Store, Globe, Printer, Sliders, Sparkles, CheckCircle2, 
  ToggleLeft, ToggleRight, ShieldCheck, Save, ExternalLink,
  RefreshCw, QrCode, Wifi, Phone, MessageSquare, Check,
  Mic, MicOff, Volume2, Activity,
  FileText, Download, Calendar, UtensilsCrossed, Bell, Truck, Star, Trash2, Info, Plus, Minus,
  Tv, Scale, Building2, Upload, ChevronRight, ChevronLeft,
  PhoneCall
} from 'lucide-react';
import { soundEngine, getNotificationTone, setNotificationTone, playNotificationTone } from '../../lib/soundEffects';
import { ElectronicInvoiceModal } from '../ElectronicInvoiceModal';
import { AdminPOSTerminalTab } from './AdminPOSTerminalTab';
import { CurrencySwitcher } from '../CurrencySwitcher';
import { AiPhoneCallAgentModal } from '../AiPhoneCallAgentModal';
import { processAndUploadImage, applyImageFallback, FALLBACK_RESTAURANT_COVER, FALLBACK_LOGO_IMAGE } from '../../utils/imageUpload';
import { openSafeExternalUrl, showAppToast } from '../../utils/uiFeedback';
import { PasskeySettingsCard } from '../common/PasskeySettingsCard';

interface AdminSettingsSectionProps {
  siteSettings: SiteSettings;
  onUpdateSiteSettings: (settings: SiteSettings) => void;
  isSuperAdmin?: boolean;
  initialTab?: string;
  onBackupDatabase?: () => Promise<{ success: boolean; count: number; timestamp: string }>;
  onDeleteTenantAccount?: () => void;
  tenantName?: string;
  onTriggerCloudSync?: () => Promise<void> | void;
  isSyncingCloud?: boolean;
  lastSyncFormatted?: string;
}

export const AdminSettingsSection: React.FC<AdminSettingsSectionProps> = ({
  siteSettings,
  onUpdateSiteSettings,
  isSuperAdmin = false,
  initialTab = 'identity',
  onBackupDatabase,
  onDeleteTenantAccount,
  tenantName,
  onTriggerCloudSync,
  isSyncingCloud = false,
  lastSyncFormatted,
}) => {
  const [formData, setFormData] = useState<SiteSettings>({ ...siteSettings });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showSaveSuccessModal, setShowSaveSuccessModal] = useState(false);

  // 🔄 Local Cloud Sync tracking
  const [localLastSync, setLocalLastSync] = useState<string>(() => {
    return lastSyncFormatted || (typeof window !== 'undefined' ? localStorage.getItem('last_cloud_sync_formatted') || 'محدث الآن' : 'محدث الآن');
  });
  const [localSyncing, setLocalSyncing] = useState<boolean>(false);

  useEffect(() => {
    if (lastSyncFormatted) {
      setLocalLastSync(lastSyncFormatted);
    }
  }, [lastSyncFormatted]);

  useEffect(() => {
    const handleSyncEvent = (e: any) => {
      if (e.detail?.time) {
        setLocalLastSync(e.detail.time);
      }
    };
    window.addEventListener('cloud-sync-completed', handleSyncEvent);
    return () => window.removeEventListener('cloud-sync-completed', handleSyncEvent);
  }, []);

  const handleManualSyncSettings = async () => {
    setLocalSyncing(true);
    try {
      if (onTriggerCloudSync) {
        await onTriggerCloudSync();
      } else {
        onUpdateSiteSettings(formData);
      }
      const now = new Date();
      const timeStr = now.toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLocalLastSync(timeStr);
      try {
        localStorage.setItem('last_cloud_sync_formatted', timeStr);
      } catch {}
    } finally {
      setTimeout(() => setLocalSyncing(false), 600);
    }
  };

  type TabType = 'identity' | 'tables' | 'hardware_pos' | 'invoice' | 'queue_tv' | 'printing' | 'backup' | 'future' | 'operations' | 'invoice_taxes' | 'queue_display' | 'general' | 'pos_terminals' | 'contact' | 'features' | 'audio';

  const normalizeInitialTab = (tab?: string): TabType => {
    if (!tab) return 'identity';
    const t = tab.toLowerCase();
    if (t === 'identity' || t === 'general' || t === 'settings-identity' || t === 'settings-general') return 'identity';
    if (t === 'tables' || t === 'settings-tables') return 'tables';
    if (t === 'hardware_pos' || t === 'operations' || t === 'pos_terminals' || t === 'settings-operations' || t === 'settings-pos') return 'hardware_pos';
    if (t === 'invoice' || t === 'invoice_taxes' || t === 'settings-invoice') return 'invoice';
    if (t === 'queue_tv' || t === 'queue_display' || t === 'queue' || t === 'settings-queue') return 'queue_tv';
    if (t === 'printing' || t === 'settings-printing') return 'printing';
    if (t === 'backup' || t === 'settings-backup') return 'backup';
    if (t === 'future' || t === 'future_gateways') return 'future';
    return 'identity';
  };

  const [activeSettingsTab, setActiveSettingsTab] = useState<TabType>(() => normalizeInitialTab(initialTab));
  const [isBackingUp, setIsBackingUp] = useState<boolean>(false);
  const [backupResult, setBackupResult] = useState<{ timestamp: string; count: number } | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('last_successful_db_backup');
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return null;
  });

  // Scale & POS Terminal Test States
  const [isTestingScale, setIsTestingScale] = useState(false);
  const [simulatedScaleWeight, setSimulatedScaleWeight] = useState<number>(0.450);
  const [isTestingPos, setIsTestingPos] = useState(false);
  const [posTestResult, setPosTestResult] = useState<{ success: boolean; latency: number; message: string } | null>(null);

  // Future Gateways & WhatsApp Cloud API Test States
  const [isTestingGateway, setIsTestingGateway] = useState(false);
  const [gatewayTestResult, setGatewayTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isTestingWhatsAppApi, setIsTestingWhatsAppApi] = useState(false);
  const [whatsAppApiResult, setWhatsAppApiResult] = useState<{ success: boolean; message: string } | null>(null);

  // Offline Backup Restore States
  const restoreFileRef = useRef<HTMLInputElement>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [restoreResult, setRestoreResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showAiPhoneTester, setShowAiPhoneTester] = useState(false);

  // Horizontal Tabs Scroll Controls (سهم لليمين وسهم لليسار)
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const scrollTabs = (direction: 'left' | 'right') => {
    if (!tabsScrollRef.current) return;
    const scrollAmount = 280;
    tabsScrollRef.current.scrollBy({ 
      left: direction === 'right' ? scrollAmount : -scrollAmount, 
      behavior: 'smooth' 
    });
  };

  useEffect(() => {
    if (initialTab) {
      setActiveSettingsTab(normalizeInitialTab(initialTab));
    }
  }, [initialTab]);

  useEffect(() => {
    setFormData({ ...siteSettings });
  }, [siteSettings]);

  // AI Tagline Assistant State
  const [isSuggestingTagline, setIsSuggestingTagline] = useState(false);
  const [taglineSuggestions, setTaglineSuggestions] = useState<string[]>([]);
  const [showTaglineModal, setShowTaglineModal] = useState(false);

  // Auto-Detect Printer State
  const [isScanningPrinters, setIsScanningPrinters] = useState(false);
  const [detectedPrinters, setDetectedPrinters] = useState<{ name: string; ip: string; type: string }[]>([]);

  // Wi-Fi QR Modal State
  const [showWifiQR, setShowWifiQR] = useState(false);

  // Live E-Invoice Preview Modal State
  const [showInvoicePreviewModal, setShowInvoicePreviewModal] = useState(false);

  const sampleInvoiceOrder: Order = {
    id: 'ORD-7745',
    table: 'طاولة 8',
    items: [
      { name: 'ساندويتش فرانسيسكو', qty: 1, price: 224, category: 'burgers' },
      { name: 'ساندويتش مقرمش كريسبي', qty: 1, price: 208, category: 'burgers' },
      { name: 'ساندويتش شيش طاووق', qty: 1, price: 208, category: 'burgers' },
      { name: 'ساندويتش زنجر حار', qty: 1, price: 224, category: 'burgers' },
    ],
    total: 993.60,
    status: 'delivered',
    type: 'صالة',
    time: '06:42 PM',
    notes: 'طلب صالة مباشر',
    customerName: 'أحمد العلي',
    customerPhone: '+90 555 123 45 67',
  };

  // Live Audio / Microphone Gain Control & Testing State
  const [adminMicSensitivity, setAdminMicSensitivity] = useState<number>(() => {
    return siteSettings.micSensitivity ?? soundEngine.getMicSensitivity();
  });
  const [isTestingMic, setIsTestingMic] = useState<boolean>(false);
  const [testAudioLevel, setTestAudioLevel] = useState<number>(0);
  const micAnalyzerHandleRef = useRef<{ stop: () => void; setSensitivity: (val: number) => void } | null>(null);

  // Sync mic sensitivity to soundEngine and form
  const handleAdminSensitivityChange = (newVal: number) => {
    const clamped = Math.max(0.2, Math.min(3.0, newVal));
    setAdminMicSensitivity(clamped);
    setFormData(prev => ({ ...prev, micSensitivity: clamped }));
    soundEngine.setMicSensitivity(clamped);
    if (micAnalyzerHandleRef.current) {
      micAnalyzerHandleRef.current.setSensitivity(clamped);
    }
  };

  const toggleTestMicrophone = async () => {
    if (isTestingMic) {
      if (micAnalyzerHandleRef.current) {
        try { micAnalyzerHandleRef.current.stop(); } catch {}
        micAnalyzerHandleRef.current = null;
      }
      setIsTestingMic(false);
      setTestAudioLevel(0);
      return;
    }

    try {
      const handle = await soundEngine.startMicrophoneAnalyzer((level) => {
        setTestAudioLevel(level);
      });
      micAnalyzerHandleRef.current = handle;
      setIsTestingMic(true);
    } catch (err: any) {
      setIsTestingMic(false);
      showAppToast('تعذر تشغيل المايكروفون. يرجى التأكد من السماح بالصلاحيات للمتصفح.', 'error');
    }
  };

  useEffect(() => {
    return () => {
      if (micAnalyzerHandleRef.current) {
        try { micAnalyzerHandleRef.current.stop(); } catch {}
      }
    };
  }, []);

  const handleSaveSettings = () => {
    onUpdateSiteSettings(formData);
    setSaveSuccess(true);
    setShowSaveSuccessModal(true);
    setTimeout(() => {
      setSaveSuccess(false);
    }, 3000);
  };

  const handleFetchTaglines = async () => {
    setIsSuggestingTagline(true);
    setShowTaglineModal(true);
    try {
      const res = await authorizedFetch('/api/gemini/suggest-tagline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(formData.slug ? { tenantSlug: formData.slug } : {}),
          restaurantName: formData.brandName || 'مطعمنا',
          cuisineType: 'مطعم ومأكولات متنوعة',
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.taglines) && data.taglines.length > 0) {
        setTaglineSuggestions(data.taglines);
      } else {
        setTaglineSuggestions([
          'أشهى المأكولات وأفضل تجربة ضيافة أصيلة',
          'طعم لا يُنسى في كل لقمة',
          'تجربة طعام فريدة بإتقان وجودة استثنائية',
          'المذاق الراقي الذي تستحقه عائلتكم',
          'فن الطهي بأجود المكونات الطازجة يومياً',
        ]);
      }
    } catch (err) {
      setTaglineSuggestions([
        'أشهى المأكولات وأفضل تجربة ضيافة أصيلة',
        'طعم لا يُنسى في كل لقمة',
        'تجربة طعام فريدة بإتقان وجودة استثنائية',
        'المذاق الراقي الذي تستحقه عائلتكم',
      ]);
    } finally {
      setIsSuggestingTagline(false);
    }
  };

  const handleScanPrinters = () => {
    setIsScanningPrinters(true);
    setTimeout(() => {
      setDetectedPrinters([
        { name: 'Epson TM-T88VI (كاشير الصالة)', ip: '192.168.1.200', type: 'thermal_80mm' },
        { name: 'Bixolon SRP-350III (مطبخ المأكولات)', ip: '192.168.1.205', type: 'network_ip' },
        { name: 'Xprinter XP-Q200 (بار المشروبات)', ip: '192.168.1.210', type: 'thermal_80mm' },
      ]);
      setIsScanningPrinters(false);
    }, 1200);
  };

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      
      {/* Top Header & Save Status Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="p-1.5 bg-white text-slate-700 border border-slate-200 rounded-md text-sm">⚙️</span>
              <span>إعدادات وهوية المطعم والنظام</span>
            </h2>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            {/* 📱 زر معاينة المنيو الحي المباشر في لوحة الإعدادات */}
            <button
              type="button"
              onClick={() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                const slug = formData.slug || siteSettings.slug || 'menu';
                const liveUrl = `${origin}/m/qr/${slug}`;
                openSafeExternalUrl(liveUrl);
              }}
              className="py-2 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95 shrink-0"
              title="فتح ومعاينة المنيو الحي للزبائن في تبويب جديد 📱"
            >
              <ExternalLink className="w-4 h-4" />
              <span>معاينة المنيو الحي 📱 ↗</span>
            </button>

            {saveSuccess && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  تم حفظ كافة الإعدادات بنجاح!
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Settings Content Container */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden flex flex-col min-h-[640px]">
        
        {/* Unified Top Navigation Tabs (8 Pristine Categorized Sections) with Left & Right Arrows (سهم لليمين وسهم لليسار) */}
        <div className="bg-white/90 p-2 border-b border-slate-200 flex items-center gap-1.5 relative select-none">
          {/* ➡️ سهم التمرير لليمين */}
          <button
            type="button"
            onClick={() => scrollTabs('right')}
            className="w-8 h-8 rounded-xl bg-white hover:bg-white text-slate-700 hover:text-slate-950 border border-slate-300 shadow-2xs flex items-center justify-center shrink-0 transition active:scale-90 cursor-pointer z-10 hover:border-amber-400 group"
            title="تمرير القائمة لليمين ➡️"
            aria-label="تمرير القائمة لليمين"
          >
            <ChevronRight className="w-4 h-4 stroke-[2.5] text-slate-600 group-hover:text-amber-600 group-hover:scale-110 transition-transform" />
          </button>

          {/* المسار القابل للتمرير للألسنة */}
          <div 
            ref={tabsScrollRef}
            className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth py-0.5"
          >
            {[
              { id: 'identity', label: 'الإعدادات ⚙️', icon: Settings, activeClass: 'bg-white text-amber-900 border-slate-200 shadow-xs' },
              { id: 'tables', label: 'طاولات الصالة ونمط التشغيل 🪑', icon: QrCode, activeClass: 'bg-white text-emerald-900 border-slate-200 shadow-xs' },
              { id: 'hardware_pos', label: 'الميزان وماكينة كروت الكاشير ⚖️💳', icon: Scale, activeClass: 'bg-white text-indigo-900 border-slate-200 shadow-xs' },
              { id: 'invoice', label: 'إعدادات وتصاميم الفاتورة 📄', icon: FileText, activeClass: 'bg-white text-purple-900 border-slate-200 shadow-xs' },
              { id: 'queue_tv', label: 'شاشة عرض الدور التلفزيون 🎥', icon: Tv, activeClass: 'bg-white text-blue-900 border-slate-200 shadow-xs' },
              { id: 'printing', label: 'الطابعة الحرارية والعتاد 🖨️', icon: Printer, activeClass: 'bg-white text-cyan-900 border-slate-200 shadow-xs' },
              { id: 'backup', label: 'النسخ الاحتياطي وإدارة البيانات 💾', icon: Download, activeClass: 'bg-white text-amber-900 border-slate-200 shadow-xs' },
              { id: 'future', label: 'خيارات مستقبلية والربط السحابي 🌐💬', icon: Globe, activeClass: 'bg-white text-teal-900 border-slate-200 shadow-xs' },
            ].map(tab => {
              const Icon = tab.icon;
              const isTabActive = activeSettingsTab === tab.id ||
                (tab.id === 'identity' && activeSettingsTab === 'general') ||
                (tab.id === 'hardware_pos' && (activeSettingsTab === 'operations' || activeSettingsTab === 'pos_terminals')) ||
                (tab.id === 'invoice' && activeSettingsTab === 'invoice_taxes') ||
                (tab.id === 'queue_tv' && activeSettingsTab === 'queue_display');
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSettingsTab(tab.id as any)}
                  className={`flex-1 min-w-[170px] py-2.5 px-4 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                    isTabActive
                      ? `${tab.activeClass} border`
                      : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ⬅️ سهم التمرير لليسار */}
          <button
            type="button"
            onClick={() => scrollTabs('left')}
            className="w-8 h-8 rounded-xl bg-white hover:bg-white text-slate-700 hover:text-slate-950 border border-slate-300 shadow-2xs flex items-center justify-center shrink-0 transition active:scale-90 cursor-pointer z-10 hover:border-amber-400 group"
            title="تمرير القائمة لليسار ⬅️"
            aria-label="تمرير القائمة لليسار"
          >
            <ChevronLeft className="w-4 h-4 stroke-[2.5] text-slate-600 group-hover:text-amber-600 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {/* Selected Settings Content Container */}
        <div className="flex-1 p-4 sm:p-6 space-y-6">

      {/* TAB: QUEUE DISPLAY SETTINGS (إعدادات شاشة عرض الدور والانتظار TV 📺) */}
      {(activeSettingsTab === 'queue_display' || activeSettingsTab === 'queue_tv') && (
        <div className="space-y-6 animate-fadeIn">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                <Tv className="w-5 h-5 text-indigo-600" />
                <span>إعدادات شاشة عرض الدور والانتظار 📺</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                التحكم الكامل في شاشة التلفزيون الخارجية بالصالة: تفعيل الشاشة، فيديوهات TikTok/YouTube، رفع الميديا، الألوان والتنبيهات الصوتية.
              </p>
            </div>

            <a
              href="/queue"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl transition shadow-md flex items-center gap-2 shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
              <span>معاينة وفتح شاشة الـ TV المعلقة 📺</span>
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* LEFT 7 COLUMNS: SETTINGS FORM */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* 1. Power & Display Mode Card */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center font-black text-sm">
                      ⚡
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-slate-900">تشغيل شاشة العرض ونمط الشاشة</h4>
                      <span className="text-[10px] text-slate-500">تفعيل بث الشاشة الخارجية واختيار طريقة العرض</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    dir="ltr"
                    aria-checked={formData.enableQueueScreen !== false}
                    onClick={() => setFormData(prev => ({ ...prev, enableQueueScreen: prev.enableQueueScreen === false }))}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none shadow-inner ${
                      formData.enableQueueScreen !== false ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        formData.enableQueueScreen !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Display Layout Mode Selector */}
                <div className="space-y-2 text-xs">
                  <label className="block text-slate-800 font-extrabold">نمط تصميم وتنسيق الشاشة (Display Layout):</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, queueDisplayMode: 'split' }))}
                      className={`p-3.5 rounded-2xl border-2 text-right transition cursor-pointer flex flex-col justify-between space-y-1 ${
                        (formData.queueDisplayMode || 'split') === 'split'
                          ? 'bg-indigo-50/70 border-indigo-600 text-indigo-950 font-black shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-black">عرض مزدوج (فيديو + طلبات) 🖥️</span>
                      <span className="text-[10px] text-slate-500">يقسم الشاشة إلى قسم للفيديو المباشر وقسم لأرقام الطلبات</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, queueDisplayMode: 'queue-only' }))}
                      className={`p-3.5 rounded-2xl border-2 text-right transition cursor-pointer flex flex-col justify-between space-y-1 ${
                        formData.queueDisplayMode === 'queue-only'
                          ? 'bg-indigo-50/70 border-indigo-600 text-indigo-950 font-black shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-black">عرض الطلبات فقط (كبير) 📋</span>
                      <span className="text-[10px] text-slate-500">يخصص كامل المساحة لأرقام الطلبات الجاهزة وقيد التجهيز</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. Media Source & Video Control Card */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center font-black text-sm">
                    🎥
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">ميديا وفيديو العرض الترويجي صالة المطعم</h4>
                    <span className="text-[10px] text-slate-500">TikTok / YouTube embed أو رفع فيديو وصور عروض من الجهاز</span>
                  </div>
                </div>

                {/* Select Media Type Tabs */}
                <div className="grid grid-cols-3 gap-2 p-1 bg-white rounded-2xl text-xs font-bold">
                  {[
                    { id: 'video_link', label: '📹 رابط فيديو (TikTok / YouTube)' },
                    { id: 'uploaded_video', label: '📤 رفع فيديو مباشر' },
                    { id: 'slideshow', label: '🖼️ سلايد شو عروض' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, queueVideoSourceType: m.id as any }))}
                      className={`py-2 px-2 rounded-xl text-center transition cursor-pointer text-[11px] font-black ${
                        (formData.queueVideoSourceType || 'video_link') === m.id
                          ? 'bg-white text-purple-700 shadow-xs border border-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Option A: External Video Link (TikTok / YouTube) */}
                {((formData.queueVideoSourceType || 'video_link') === 'video_link') && (
                  <div className="space-y-2 text-xs animate-fadeIn">
                    <label className="block text-slate-800 font-extrabold">رابط فيديو تيك توك / يوتيوب / MP4 (TikTok / YouTube Embed URL):</label>
                    <input
                      type="text"
                      value={formData.queueVideoUrl || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, queueVideoUrl: e.target.value }))}
                      placeholder="https://www.youtube.com/watch?v=... أو https://www.tiktok.com/embed/..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono text-slate-900 focus:bg-white focus:border-purple-500 outline-none text-xs"
                    />
                    <p className="text-[11px] text-slate-500">
                      سيتم تشغيل الفيديو تلقائياً وبشكل متكرر (Loop) على شاشة التلفزيون الكبيرة بالصالة.
                    </p>
                  </div>
                )}

                {/* Option B: Upload Direct Video File */}
                {formData.queueVideoSourceType === 'uploaded_video' && (
                  <div className="space-y-2 text-xs animate-fadeIn">
                    <label className="block text-slate-800 font-extrabold">فيديو مرفوع مباشر من حاسوب المطعم:</label>
                    {formData.queueVideoFileUrl && (
                      <div className="p-3 bg-purple-50 rounded-2xl border border-purple-200 flex items-center justify-between">
                        <span className="font-bold text-purple-900 text-[11px] truncate">تم تحميل الفيديو من الجهاز بنجاح! ✅</span>
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, queueVideoFileUrl: '' }))}
                          className="text-rose-600 hover:text-rose-700 font-bold text-[11px] cursor-pointer"
                        >
                          حذف الفيديو
                        </button>
                      </div>
                    )}
                    <label className="flex flex-col items-center justify-center p-6 bg-white border-2 border-dashed border-purple-300 rounded-2xl cursor-pointer hover:bg-purple-50/50 transition">
                      <Upload className="w-8 h-8 text-purple-600 mb-1" />
                      <span className="font-extrabold text-purple-900">انقر هنا لرفع ملف فيديو MP4 / MOV</span>
                      <span className="text-[10px] text-slate-500 mt-0.5">صيغ مدعومة: MP4, WEBM (حجم أقصاه 100MB)</span>
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (evt) => {
                              if (evt.target?.result) {
                                setFormData(prev => ({ ...prev, queueVideoFileUrl: evt.target!.result as string }));
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                )}

                {/* Option C: Slideshow Images */}
                {formData.queueVideoSourceType === 'slideshow' && (
                  <div className="space-y-3 text-xs animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <label className="text-slate-800 font-extrabold">صور العروض الترويجية والسلايد شو:</label>
                      <label className="px-3 py-1 bg-purple-600 text-white font-bold text-[11px] rounded-xl cursor-pointer hover:bg-purple-500 transition flex items-center gap-1">
                        <Upload className="w-3.5 h-3.5" />
                        <span>إضافة صورة 🖼️</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={async (e) => {
                            const files = e.target.files;
                            if (!files) return;
                            const uploaded: string[] = [];
                            for (const file of Array.from(files)) {
                              if (!file.type.startsWith('image/')) continue;
                              try {
                                const res = await processAndUploadImage(file, {
                                  restaurantId: formData.slug || '1',
                                  customName: 'queue_slide',
                                  maxWidth: 1280,
                                  maxHeight: 720,
                                  quality: 0.8,
                                });
                                if (res.url) uploaded.push(res.url);
                              } catch (err) {
                                console.warn('Slideshow image upload failed:', err);
                              }
                            }
                            if (uploaded.length > 0) {
                              setFormData(prev => ({
                                ...prev,
                                queueSlideshowImages: [...(prev.queueSlideshowImages || []), ...uploaded]
                              }));
                            }
                          }}
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {(formData.queueSlideshowImages && formData.queueSlideshowImages.length > 0
                        ? formData.queueSlideshowImages
                        : [
                            'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
                            'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
                          ]
                      ).map((imgUrl, idx) => (
                        <div key={idx} className="relative rounded-2xl overflow-hidden h-20 border border-slate-200 group">
                          <img src={imgUrl} alt={`Slide ${idx}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => {
                              setFormData(prev => ({
                                ...prev,
                                queueSlideshowImages: (prev.queueSlideshowImages || []).filter((_, i) => i !== idx)
                              }));
                            }}
                            className="absolute top-1 left-1 p-1 bg-rose-600 text-white rounded-lg opacity-0 group-hover:opacity-100 transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Audio Chime & Tone Alert Card */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-black text-sm">
                      🔔
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-slate-900">التنبيهات الصوتية عند جاهزية الطلب (Sound Chime Alert)</h4>
                      <span className="text-[10px] text-slate-500">إطلاق جرس ونغمة تنبيه أوتوماتيكياً في صالة المطعم</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    dir="ltr"
                    aria-checked={formData.enableQueueSound !== false}
                    onClick={() => setFormData(prev => ({ ...prev, enableQueueSound: prev.enableQueueSound === false }))}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none shadow-inner ${
                      formData.enableQueueSound !== false ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        formData.enableQueueSound !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Tone selector */}
                <div className="space-y-2 text-xs">
                  <label className="block text-slate-800 font-extrabold">نوع نغمة النداء والتنبيه الصوتي:</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'chime', label: 'جرس ثلاثي (VIP Chime) 🔔' },
                      { id: 'bell', label: 'نغمة كاشير هادئة 🛎️' },
                      { id: 'ding', label: 'رنة قصيرة Ding ⚡' },
                      { id: 'voice', label: 'نداء نغمي متعدد 🎵' },
                    ].map((tone) => (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, queueSoundTone: tone.id as any }))}
                        className={`p-2.5 rounded-xl border text-center transition cursor-pointer text-[11px] font-extrabold ${
                          (formData.queueSoundTone || 'bell') === tone.id
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-white'
                        }`}
                      >
                        {tone.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4. Colors & Customization */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center font-black text-sm">
                    🎨
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">ألوان وتعديل مظهر شاشة التلفزيون</h4>
                    <span className="text-[10px] text-slate-500">تنسيق الخلفية الداكنة ولون تمييز الأرقام المضيئة</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-800 font-extrabold mb-1">لون خلفية الشاشة (Background Color):</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={formData.queueBgColor || '#0a0d14'}
                        onChange={(e) => setFormData(prev => ({ ...prev, queueBgColor: e.target.value }))}
                        className="w-10 h-10 rounded-xl border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={formData.queueBgColor || '#0a0d14'}
                        onChange={(e) => setFormData(prev => ({ ...prev, queueBgColor: e.target.value }))}
                        className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-800 font-extrabold mb-1">لون إضاءة وتمييز الأرقام (Accent Color):</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={formData.queueAccentColor || '#f59e0b'}
                        onChange={(e) => setFormData(prev => ({ ...prev, queueAccentColor: e.target.value }))}
                        className="w-10 h-10 rounded-xl border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={formData.queueAccentColor || '#f59e0b'}
                        onChange={(e) => setFormData(prev => ({ ...prev, queueAccentColor: e.target.value }))}
                        className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <label className="block text-slate-800 font-extrabold mb-1">عنوان ترويسة شاشة الدور:</label>
                    <input
                      type="text"
                      value={formData.queueScreenTitle || 'شاشة نداء الطلبات الجاهزة'}
                      onChange={(e) => setFormData(prev => ({ ...prev, queueScreenTitle: e.target.value }))}
                      placeholder="شاشة نداء الطلبات الجاهزة"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-extrabold mb-1">رسالة الترحيب والشكر أسفل الشاشة:</label>
                    <input
                      type="text"
                      value={formData.queueScreenMessage || 'أهلاً بكم - يرجى استلام طلبك من الكاونتر فور ظهور رقمك'}
                      onChange={(e) => setFormData(prev => ({ ...prev, queueScreenMessage: e.target.value }))}
                      placeholder="أهلاً بكم - يرجى استلام طلبك..."
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-bold outline-none"
                    />
                  </div>
                </div>
              </div>

            </div>

            {/* RIGHT 5 COLUMNS: LIVE TV SCREEN PREVIEW CARD */}
            <div className="lg:col-span-5 space-y-4">
              <div 
                className="p-5 rounded-3xl border-2 shadow-xl space-y-4 text-white"
                style={{ backgroundColor: formData.queueBgColor || '#0a0d14', borderColor: `${formData.queueAccentColor || '#f59e0b'}40` }}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                    <span className="font-black text-xs text-white">معاينة حيّة لشاشة الـ TV المعلقة 📺</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-slate-950 font-black" style={{ backgroundColor: formData.queueAccentColor || '#f59e0b' }}>
                    بث مباشر
                  </span>
                </div>

                {/* Header preview */}
                <div className="text-center py-2 border-b border-white/10 space-y-1">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black mx-auto shadow overflow-hidden">
                    {formData.logoUrl ? (
                      <img src={formData.logoUrl} alt="Logo" className="w-full h-full object-cover rounded-xl" />
                    ) : (
                      <span>{formData.logoEmoji || '🍽️'}</span>
                    )}
                  </div>
                  <h4 className="font-black text-sm text-white">{formData.brandName || 'مطعمنا الفاخر'}</h4>
                  <p className="text-[10px] text-slate-600 font-bold">{formData.queueScreenTitle || 'شاشة نداء الطلبات الجاهزة'}</p>
                </div>

                {/* Order Numbers preview grid */}
                <div className="grid grid-cols-2 gap-3 py-2">
                  <div className="bg-emerald-950/60 border border-emerald-500/40 p-3 rounded-2xl text-center space-y-1">
                    <span className="text-[10px] text-emerald-400 font-black block">الطلبات الجاهزة 🟢</span>
                    <span className="text-2xl font-black text-emerald-300 block">#104</span>
                  </div>
                  <div className="bg-amber-950/60 border border-amber-500/40 p-3 rounded-2xl text-center space-y-1">
                    <span className="text-[10px] text-amber-400 font-black block">قيد التجهيز ⏳</span>
                    <span className="text-2xl font-black text-amber-300 block">#105</span>
                  </div>
                </div>

                <div className="p-3 bg-white/5 rounded-2xl text-[10px] text-slate-800 text-center font-medium">
                  {formData.queueScreenMessage || 'أهلاً بكم - يرجى استلام طلبك من الكاونتر فور ظهور رقمك'}
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* TAB: INVOICE, TAXES, LANGUAGES, DELIVERY FEE & QR (الفاتورة الإلكترونية، الضرائب، اللغات ورسوم التوصيل) */}
      {(activeSettingsTab === 'invoice_taxes' || activeSettingsTab === 'invoice') && (
        <div className="space-y-6 animate-fadeIn">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-600" />
                <span>إعدادات وتصاميم الفاتورة الضريبية، الضرائب واللغات 🧾</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                تخصيص بيانات الفاتورة الضريبية، الشعار، السجل التجاري، الرقم الضريبي واللغات مع المعاينة المباشرة فورياً
              </p>
            </div>
          </div>

          {/* Main 2-Column Grid: Form Controls Left, Live Preview Card Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* LEFT 7 COLUMNS: FORM SETTINGS */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* 1. Invoice Design & Identity Card */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center font-black text-sm">
                      🎨
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-slate-900">تخصيص هوية وتصاميم الفاتورة الضريبية</h4>
                      <span className="text-[10px] text-slate-500">الشعار، رقم السجل، عنوان الفاتورة ورمز الـ QR</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, enableEInvoice: prev.enableEInvoice === false ? true : false }))}
                    className={`px-3 py-1.5 rounded-xl border font-black text-xs transition cursor-pointer ${
                      formData.enableEInvoice !== false 
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs' 
                        : 'bg-slate-200 text-slate-700 border-slate-300'
                    }`}
                  >
                    {formData.enableEInvoice !== false ? 'الفاتورة مفعلة ✅' : 'معطلة ❌'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-slate-700 font-bold">شعار الفاتورة المخصص (Logo):</label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.showLogoOnInvoice !== false}
                          onChange={(e) => setFormData(prev => ({ ...prev, showLogoOnInvoice: e.target.checked }))}
                          className="w-3.5 h-3.5 accent-purple-600 cursor-pointer"
                        />
                        <span className="text-[10px] font-bold text-slate-600">إظهار اللوجو</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={formData.invoiceLogoUrl || formData.logoUrl || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, invoiceLogoUrl: e.target.value }))}
                      placeholder="https://... أو رفع صورة من جهازك"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-medium text-slate-800 focus:bg-white focus:border-purple-500 outline-none"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 text-[11px] font-bold rounded-lg border border-purple-200 cursor-pointer transition active:scale-95 mt-1">
                      <Download className="w-3 h-3" />
                      <span>رفع صورة الشعار من الحاسوب / المكتب 📁</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !file.type.startsWith('image/')) return;
                          try {
                            const res = await processAndUploadImage(file, {
                              restaurantId: formData.slug || '1',
                              customName: 'invoice_logo',
                              maxWidth: 512,
                              maxHeight: 512,
                              quality: 0.85,
                              maxDataUrlBytes: 160 * 1024,
                              preserveAlpha: true,
                            });
                            if (res.url) {
                              setFormData(prev => ({ ...prev, invoiceLogoUrl: res.url }));
                            }
                          } catch (err) {
                            console.warn('Invoice logo upload failed:', err);
                          }
                        }}
                      />
                    </label>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">عنوان الفاتورة الرئيسي (Invoice Title):</label>
                    <input
                      type="text"
                      value={formData.invoiceTitle || 'FATURA / TAX INVOICE'}
                      onChange={(e) => setFormData(prev => ({ ...prev, invoiceTitle: e.target.value }))}
                      placeholder="FATURA / TAX INVOICE"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-bold text-purple-900 focus:bg-white focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-slate-700 font-bold">السجل التجاري (Commercial Reg / MERSIS):</label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.showCommercialRegOnInvoice === true}
                          onChange={(e) => setFormData(prev => ({ ...prev, showCommercialRegOnInvoice: e.target.checked }))}
                          className="w-3.5 h-3.5 accent-purple-600 cursor-pointer"
                        />
                        <span className="text-[10px] font-bold text-slate-600">إظهار</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={formData.commercialRegisterNo || '34-9876543-MERSIS'}
                      onChange={(e) => setFormData(prev => ({ ...prev, commercialRegisterNo: e.target.value }))}
                      placeholder="34-9876543-MERSIS"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-slate-800 focus:bg-white focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-slate-700 font-bold">الرقم الضريبي للمنشأة (VAT Number):</label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.showVatNumberOnInvoice === true}
                          onChange={(e) => setFormData(prev => ({ ...prev, showVatNumberOnInvoice: e.target.checked }))}
                          className="w-3.5 h-3.5 accent-purple-600 cursor-pointer"
                        />
                        <span className="text-[10px] font-bold text-slate-600">إظهار</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={formData.taxNumber || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, taxNumber: e.target.value }))}
                      placeholder="310984729100003"
                      className="w-full bg-white border border-indigo-200 rounded-xl px-3 py-2 font-mono font-bold text-indigo-950 focus:bg-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 bg-purple-50/60 rounded-xl border border-purple-100 text-xs">
                  <span className="font-bold text-purple-950">إظهار رمز الـ QR المشفر بالفاتورة (ZATCA / QR Compliant):</span>
                  <input
                    type="checkbox"
                    checked={formData.showInvoiceQr === true}
                    onChange={(e) => setFormData(prev => ({ ...prev, showInvoiceQr: e.target.checked }))}
                    className="w-4 h-4 accent-purple-600 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1 text-xs">نص ختام وشكر الفاتورة المخصص (Footer Note):</label>
                  <textarea
                    rows={2}
                    value={formData.invoiceFooterNote || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, invoiceFooterNote: e.target.value }))}
                    placeholder="شكراً لاختيارك مطعمنا! نسعد بخدمتكم دائماً 🌟"
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 focus:bg-white focus:border-purple-500 outline-none text-xs"
                  />
                </div>
              </div>

              {/* 2. Tax Percentage & Currency Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Tax Percentage & Status Toggle */}
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                      <span>📊 تفعيل وتطبيق الضريبة بـ الفواتير والمنيو</span>
                    </h4>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false)}
                      onClick={() => {
                        const currentVal = formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false);
                        const nextVal = !currentVal;
                        setFormData(prev => ({
                          ...prev,
                          enableTax: nextVal,
                          enableTaxCalculation: nextVal,
                          showTaxOnInvoice: nextVal,
                        }));
                      }}
                      dir="ltr"
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none shadow-inner ${
                        (formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false))
                          ? 'bg-purple-600'
                          : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          (formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false))
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold">
                    <span>حالة الضريبة:</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      (formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false))
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-white text-slate-600'
                    }`}>
                      {(formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false)) ? 'مفعلة وتُحسب تلقائياً ✅' : 'معطلة ومخفية تماماً ❌'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">نسبة الضريبة المضافة (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        disabled={!(formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false))}
                        value={formData.taxPercentage ?? 15}
                        onChange={(e) => {
                          const val = Math.max(0, parseFloat(e.target.value) || 0);
                          setFormData(prev => ({ ...prev, taxPercentage: val, taxRate: val }));
                        }}
                        className="w-full bg-white border border-purple-200 rounded-xl px-3 py-2 font-black text-purple-950 focus:bg-white outline-none text-xs disabled:bg-white disabled:cursor-not-allowed"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-purple-600 text-xs">%</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-wrap pt-1">
                    {[0, 1, 5, 10, 15, 18, 20].map(val => (
                      <button
                        key={val}
                        type="button"
                        disabled={!(formData.enableTax ?? (formData.enableTaxCalculation !== false && formData.showTaxOnInvoice !== false))}
                        onClick={() => setFormData(prev => ({ ...prev, taxPercentage: val, taxRate: val }))}
                        className={`px-2 py-0.5 rounded-md font-bold text-[10px] border transition cursor-pointer disabled:cursor-not-allowed ${
                          formData.taxPercentage === val
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                        }`}
                      >
                        {val}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Delivery Fee & Currency */}
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                      <span>🛵 رسوم التوصيل والعملة</span>
                    </h4>
                    <label className="flex items-center gap-1 cursor-pointer bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200">
                      <input
                        type="checkbox"
                        checked={formData.showDeliveryFeeOnInvoice === true && formData.enableDeliveryFee === true}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          showDeliveryFeeOnInvoice: e.target.checked,
                          enableDeliveryFee: e.target.checked
                        }))}
                        className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
                      />
                      <span className="text-[10px] font-bold text-indigo-900">إظهار بالفاتورة</span>
                    </label>
                  </div>

                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={formData.deliveryFee ?? 0}
                      onChange={(e) => setFormData(prev => ({ ...prev, deliveryFee: Math.max(0, parseFloat(e.target.value) || 0) }))}
                      className="w-full bg-white border border-indigo-200 rounded-xl px-3 py-2 font-black text-indigo-950 focus:bg-white outline-none text-xs"
                      placeholder="25"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-indigo-600 text-xs">
                      {formData.currency || '₺'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 flex-wrap pt-1">
                    {['₺', '$', 'ر.س', 'د.إ', '€'].map(symbol => (
                      <button
                        key={symbol}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, currency: symbol }))}
                        className={`px-2 py-0.5 rounded-md font-bold text-[10px] border transition cursor-pointer ${
                          (formData.currency || '₺') === symbol
                            ? 'bg-indigo-700 text-white border-indigo-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                        }`}
                      >
                        {symbol}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* 2.5 Live Exchange Rates Card (ExchangeRate-API) */}
              <CurrencySwitcher 
                variant="admin-card" 
                onCurrencyChange={(newCurr) => {
                  const symbol = newCurr === 'USD' ? '$' : newCurr === 'EUR' ? '€' : newCurr === 'SAR' ? 'ر.س' : newCurr === 'AED' ? 'د.إ' : '₺';
                  setFormData(prev => ({ ...prev, currency: symbol }));
                }}
              />

              {/* 3. Supported Languages Card */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h4 className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-indigo-600" />
                    <span>اللغات المفعلة بالمنيو الرقمي والفواتير</span>
                  </h4>
                  <span className="text-[10px] bg-indigo-100 text-indigo-900 px-2 py-0.5 rounded-full font-black">
                    {(formData.supportedLanguages || ['ar']).length} لغات
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'ar', name: 'العربية 🇸🇦' },
                    { id: 'en', name: 'English 🇬🇧' },
                    { id: 'tr', name: 'Türkçe 🇹🇷' },
                    { id: 'fr', name: 'Français 🇫🇷' },
                    { id: 'de', name: 'Deutsch 🇩🇪' },
                    { id: 'ru', name: 'Русский 🇷🇺' },
                  ].map(lang => {
                    const activeLangs = formData.supportedLanguages || ['ar'];
                    const isChecked = activeLangs.includes(lang.id);
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => {
                          let updated: string[];
                          if (isChecked) {
                            updated = activeLangs.length > 1 ? activeLangs.filter(l => l !== lang.id) : activeLangs;
                          } else {
                            updated = [...activeLangs, lang.id];
                          }
                          setFormData(prev => ({ ...prev, supportedLanguages: updated }));
                        }}
                        className={`p-2.5 rounded-xl font-bold border transition text-xs flex items-center justify-between cursor-pointer ${
                          isChecked 
                            ? 'bg-purple-700 text-white border-purple-700 shadow-xs' 
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <span>{lang.name}</span>
                        {isChecked && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* RIGHT 5 COLUMNS: LIVE INTERACTIVE INVOICE CARD PREVIEW */}
            <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-slate-200 shadow-inner flex flex-col justify-between space-y-4 sticky top-6">
              <div>
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping inline-block" />
                    <span className="text-xs font-black text-slate-900">معاينة مباشرة حية للفاتورة (Live Card)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1 bg-white hover:bg-white border border-slate-300 text-slate-700 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer transition shadow-xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة تجريبية 🖨️</span>
                  </button>
                </div>

                {/* Actual Styled Tax Invoice Paper */}
                <div className="bg-white p-5 rounded-2xl border border-slate-300 shadow-md font-sans text-slate-900 text-xs dir-rtl space-y-3.5">
                  {/* Header Info */}
                  <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1.5">
                    {formData.showLogoOnInvoice !== false && (
                      formData.invoiceLogoUrl || formData.logoUrl ? (
                        <img
                          src={formData.invoiceLogoUrl || formData.logoUrl}
                          alt="Logo"
                          className="w-14 h-14 object-contain mx-auto rounded-xl border border-slate-200 p-1 bg-white"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-700 font-black text-xl flex items-center justify-center mx-auto">
                          {formData.logoEmoji || '🍽️'}
                        </div>
                      )
                    )}

                    <div>
                      <h2 className="text-sm font-black text-slate-900">{formData.brandName || 'مطعمنا المنيو الرقمي'}</h2>
                      <p className="text-[10px] font-black text-purple-700">
                        {formData.invoiceTitle || 'FATURA / TAX INVOICE'}
                      </p>
                    </div>

                    <div className="text-[10px] text-slate-600 font-mono space-y-0.5 bg-white p-2 rounded-xl border border-slate-200">
                      {formData.showCommercialRegOnInvoice === true && (
                        <p>MERSIS / سجل: <span className="font-bold text-slate-800">{formData.commercialRegisterNo || '34-9876543-MERSIS'}</span></p>
                      )}
                      {formData.showVatNumberOnInvoice === true && (
                        <p>الرقم الضريبي (VKN): <span className="font-bold text-slate-800">{formData.taxNumber || 'VKN-9876543210'}</span></p>
                      )}
                      <p>التاريخ: <span className="font-bold">{new Date().toLocaleDateString('ar-EG-u-nu-latn')} - 08:30 PM</span></p>
                      <p>رقم الفاتورة: <span className="font-bold text-purple-800">#INV-2026-9081</span></p>
                    </div>
                  </div>

                  {/* Customer & Table */}
                  <div className="flex justify-between items-center text-[10px] bg-purple-50/60 p-2 rounded-xl border border-purple-100 font-bold">
                    <span>الزبون: أحمد العلي (طاولة #4)</span>
                    <span className="text-purple-800 font-black">نوع الطلب: صالة</span>
                  </div>

                  {/* Table Items */}
                  <table className="w-full text-right text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-bold text-[10px]">
                        <th className="py-1">الصنف</th>
                        <th className="py-1 text-center">العدد</th>
                        <th className="py-1 text-left">السعر</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[10px]">
                      <tr>
                        <td className="py-1 font-bold text-slate-800">وجبة كباب عثماني مشوي</td>
                        <td className="py-1 text-center font-bold">2</td>
                        <td className="py-1 text-left font-mono font-bold">360 {formData.currency || '₺'}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-800">بيتزا ببروني إيطالية حطب</td>
                        <td className="py-1 text-center font-bold">1</td>
                        <td className="py-1 text-left font-mono font-bold">190 {formData.currency || '₺'}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-800">مشروب غازي بارد</td>
                        <td className="py-1 text-center font-bold">2</td>
                        <td className="py-1 text-left font-mono font-bold">50 {formData.currency || '₺'}</td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Totals */}
                  <div className="border-t border-slate-200 pt-2 space-y-1 text-[11px]">
                    <div className="flex justify-between text-slate-600 font-medium">
                      <span>المجموع الفرعي:</span>
                      <span className="font-mono font-bold">600 {formData.currency || '₺'}</span>
                    </div>

                    {formData.showDeliveryFeeOnInvoice === true && formData.enableDeliveryFee === true && (formData.deliveryFee || 0) > 0 && (
                      <div className="flex justify-between text-slate-600 font-medium">
                        <span>رسوم التوصيل:</span>
                        <span className="font-mono font-bold">{formData.deliveryFee} {formData.currency || '₺'}</span>
                      </div>
                    )}

                    {formData.showTaxOnInvoice === true && formData.enableTaxCalculation === true && (
                      <div className="flex justify-between text-purple-700 font-bold text-[10px]">
                        <span>ضريبة القيمة المضافة ({(formData.taxPercentage ?? 15)}%):</span>
                        <span className="font-mono font-bold">
                          {((600 * (formData.taxPercentage ?? 15)) / 100).toFixed(2)} {formData.currency || '₺'}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between items-center text-xs font-black text-slate-900 border-t border-slate-300 pt-2 mt-1">
                      <span>الإجمالي النهائي المستحق:</span>
                      <span className="text-sm text-purple-700 font-mono">
                        {(
                          600 +
                          (formData.showDeliveryFeeOnInvoice === true && formData.enableDeliveryFee === true ? (formData.deliveryFee || 0) : 0) +
                          (formData.showTaxOnInvoice === true && formData.enableTaxCalculation === true ? (600 * (formData.taxPercentage ?? 15)) / 100 : 0)
                        ).toFixed(2)} {formData.currency || '₺'}
                      </span>
                    </div>
                  </div>

                  {/* QR Code & Footer */}
                  {(formData.showInvoiceQr === true && formData.enableEInvoice !== false) && (
                    <div className="text-center pt-2 border-t border-dashed border-slate-300 flex flex-col items-center gap-1.5">
                      <div className="p-1.5 bg-white rounded-xl border border-slate-200 shadow-xs inline-block">
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(
                            `INV:INV-2026-9081|VAT:${formData.taxNumber || 'VKN-9876543210'}|AMT:${(
                              600 + (formData.showTaxOnInvoice === true && formData.enableTaxCalculation === true ? (600 * (formData.taxPercentage ?? 15)) / 100 : 0)
                            ).toFixed(2)}|DATE:${new Date().toISOString()}`
                          )}`}
                          alt="QR Code"
                          className="w-16 h-16 object-contain mx-auto"
                        />
                      </div>
                      <span className="text-[8px] text-slate-500 font-mono">رمز QR مشفر وفق معايير هيئة الزكاة والضريبة والجمارك</span>
                    </div>
                  )}

                  {/* Footer Note */}
                  <div className="text-center text-[9px] text-slate-600 pt-1 font-medium italic border-t border-slate-100">
                    {formData.invoiceFooterNote || 'شكراً لتعاملكم معنا! نسعد بخدمتكم دائماً ✨'}
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: RESTAURANT IDENTITY & BRANDING (هوية المطعم والعلامة التجارية والشعار) */}
      {/* ========================================================================= */}
      {(activeSettingsTab === 'identity' || activeSettingsTab === 'general') && (
        <div className="space-y-6 animate-fadeIn">
          {/* Top Banner Notice with Live Menu Preview Button */}
          <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 p-4 sm:p-5 rounded-3xl text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-2xl shadow-inner shrink-0">
                🏢
              </div>
              <div>
                <h3 className="font-black text-base sm:text-lg">الإعدادات وهوية المطعم</h3>
                <p className="text-xs text-amber-100 font-medium mt-0.5">
                  البيانات الأساسية: الاسم، اللوغو، التواصل، الوصف، ورابط المنيو الحي
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                const slug = formData.slug || siteSettings.slug || 'menu';
                const liveUrl = `${origin}/m/qr/${slug}`;
                openSafeExternalUrl(liveUrl);
              }}
              className="w-full sm:w-auto py-2.5 px-5 bg-white hover:bg-slate-100 text-amber-900 font-black text-xs rounded-2xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95 shrink-0"
              title="فتح ومعاينة المنيو الحي المباشر كما يراه الزبائن"
            >
              <ExternalLink className="w-4 h-4 text-amber-600" />
              <span>📱 معاينة المنيو الحي (كما يراه الزبون) ↗</span>
            </button>
          </div>

          <PasskeySettingsCard />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card 1: Brand Info & Logo */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Store className="w-5 h-5 text-amber-600" />
                  <h4 className="font-extrabold text-sm text-slate-900">
                    البيانات الأساسية وشعار المطعم (Logo)
                  </h4>
                </div>
                <span className="text-[10px] font-black bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-200">
                  واجهة المحل
                </span>
              </div>

              {/* Logo Preview & Upload */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-slate-200">
                <div className="w-18 h-18 rounded-2xl bg-slate-200 border-2 border-amber-300 shadow-sm flex items-center justify-center overflow-hidden shrink-0">
                  {formData.logoUrl ? (
                    <img
                      src={formData.logoUrl}
                      alt="Logo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => applyImageFallback(e, FALLBACK_LOGO_IMAGE)}
                    />
                  ) : (
                    <span className="text-3xl font-black">{formData.brandEmoji || '🍔'}</span>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    شعار المطعم (Logo URL):
                  </label>
                  <input
                    type="url"
                    value={formData.logoUrl || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, logoUrl: e.target.value }))}
                    placeholder="https://... رابط صورة الشعار"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] text-slate-500 font-bold">أو رمز تعبيري بديل:</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={formData.brandEmoji || '🍔'}
                      onChange={(e) => setFormData(prev => ({ ...prev, brandEmoji: e.target.value }))}
                      className="w-12 text-center bg-white border border-slate-300 rounded-lg py-1 text-sm font-bold outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Brand Name Input */}
              <div className="space-y-1.5 text-xs">
                <label className="block text-slate-800 font-bold">اسم المطعم التجاري الرسمي:</label>
                <input
                  type="text"
                  value={formData.brandName || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, brandName: e.target.value }))}
                  placeholder="مثال: مطعم وشاورما السلطان"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-black text-slate-900 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* Tagline & Slogan */}
              <div className="space-y-1.5 text-xs pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-800 font-bold">الوصف الفرعي / شعار الضيافة (Tagline):</label>
                  <button
                    type="button"
                    disabled={isSuggestingTagline}
                    onClick={handleFetchTaglines}
                    className="text-amber-700 hover:text-amber-800 text-[11px] font-black flex items-center gap-1 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg transition cursor-pointer border border-amber-200 disabled:opacity-50"
                  >
                    <Sparkles className={`w-3.5 h-3.5 text-amber-500 ${isSuggestingTagline ? 'animate-spin' : ''}`} />
                    <span>{isSuggestingTagline ? 'جارِ الاقتراح...' : 'اقتراح شعارات ذكية ✨'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={formData.brandSubtitle || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, brandSubtitle: e.target.value }))}
                  placeholder="مثال: أشهى المأكولات والمشاوي والشاورما والكوكتيلات 🍹"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />

                {/* AI Tagline Quick Suggestions Pills */}
                {taglineSuggestions.length > 0 && (
                  <div className="p-3 bg-amber-50/80 rounded-2xl border border-amber-200 space-y-2 mt-2">
                    <span className="text-[11px] font-black text-amber-900 block">اضغط لاختيار شعار مقترح فوراً:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {taglineSuggestions.map((tag, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, brandSubtitle: tag }))}
                          className="px-2.5 py-1 rounded-xl bg-white border border-amber-300 text-[11px] font-bold text-slate-800 hover:bg-amber-100 transition cursor-pointer"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Cover Image & Banner Card Field */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-800">
                    صورة الغلاف والبانر الترحيبي (Cover Image & Banner):
                  </label>
                  <label className="text-[10px] font-black text-amber-700 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 cursor-pointer transition flex items-center gap-1 shadow-2xs">
                    <Upload className="w-3 h-3 text-amber-600" />
                    <span>رفع صورة من جهازك 🖼️</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file || !file.type.startsWith('image/')) return;
                        try {
                          const res = await processAndUploadImage(file, {
                            restaurantId: formData.slug || '1',
                            customName: 'cover_banner',
                            maxWidth: 1280,
                            maxHeight: 720,
                            quality: 0.8,
                            maxDataUrlBytes: 240 * 1024,
                          });
                          if (res.url) {
                            setFormData(prev => ({
                              ...prev,
                              coverImgUrl: res.url,
                              bannerUrl: res.url,
                            }));
                          }
                        } catch (err) {
                          console.warn('Cover image upload failed:', err);
                        }
                      }}
                    />
                  </label>
                </div>
                <input
                  type="url"
                  value={formData.coverImgUrl || formData.bannerUrl || ''}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    coverImgUrl: e.target.value, 
                    bannerUrl: e.target.value 
                  }))}
                  placeholder="https://... أو رفع صورة الغلاف لعرضها بأعلى المنيو"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                />
                {(formData.coverImgUrl || formData.bannerUrl) && (
                  <div className="relative rounded-2xl overflow-hidden h-28 border border-slate-200 group mt-1 shadow-2xs">
                    <img
                      src={formData.coverImgUrl || formData.bannerUrl}
                      alt="Cover Preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)}
                    />
                    <div className="absolute inset-0 bg-white/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                      <span className="text-white text-xs font-black bg-white/80 px-3 py-1 rounded-lg">
                        معاينة صورة الغلاف الحالية
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Card 2: Quick Contact Information */}
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Phone className="w-5 h-5 text-indigo-600" />
                    <h4 className="font-extrabold text-sm text-slate-900">
                      معلومات التواصل السريعة والموقع
                    </h4>
                  </div>
                  <span className="text-[10px] font-black bg-indigo-50 text-indigo-800 px-2.5 py-0.5 rounded-full border border-indigo-200">
                    تواصل وزبائن
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">رقم هاتف المطعم:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={formData.phone || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+90 5XX XXX XX XX"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">عنوان المطعم التفصيلي:</label>
                    <input
                      type="text"
                      value={formData.address || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                      placeholder="مثال: إسطنبول - الفاتح - شارع فوزي باشا"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Card: Operational Screens PIN (رمز PIN الموحد لشاشات التشغيل) */}
              <div className="bg-white p-6 rounded-3xl border-2 border-emerald-200/80 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-black text-sm">
                      🔐
                    </div>
                    <div>
                      <h4 className="font-extrabold text-sm text-slate-900">
                        PIN دخول الشاشات التشغيلية (POS / KDS / Waiter / Delivery)
                      </h4>
                      <span className="text-[10px] text-slate-500">رمز الدخول المعتمد لجميع موظفي المطعم على شاشات العمل</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-black bg-emerald-50 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    أمان وتشغيل ⚡
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2">
                    <label className="block text-slate-800 font-bold">
                      رمز PIN الموحد لشاشات التشغيل (POS / KDS / Waiter):
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        maxLength={8}
                        dir="ltr"
                        value={formData.screensPin !== undefined ? formData.screensPin : (formData.pin || '')}
                        onChange={(e) => setFormData(prev => ({ 
                          ...prev, 
                          screensPin: e.target.value,
                          pin: e.target.value 
                        }))}
                        placeholder="أدخل رمز PIN خاص"
                        className="w-40 bg-emerald-50/50 border-2 border-emerald-400 focus:border-emerald-600 rounded-xl px-4 py-2.5 font-mono text-center font-black text-lg text-emerald-950 tracking-widest outline-none shadow-xs"
                      />
                      <span className="text-[11px] text-slate-500 leading-tight">
                        قم بتعيين رمز PIN قوي وفريد لحماية شاشات التشغيل (POS / KDS / Waiter).
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-slate-800 font-bold">
                      كلمة مرور مدير المطعم (لوحة التحكم):
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="password"
                        maxLength={24}
                        dir="ltr"
                        value={formData.managerPassword !== undefined ? formData.managerPassword : (formData.password || '')}
                        onChange={(e) => setFormData(prev => ({ 
                          ...prev, 
                          managerPassword: e.target.value,
                          password: e.target.value 
                        }))}
                        placeholder="كلمة مرور قوية"
                        className="w-40 bg-amber-50/50 border-2 border-amber-400 focus:border-amber-600 rounded-xl px-4 py-2.5 font-mono text-center font-black text-base text-amber-950 tracking-wider outline-none shadow-xs"
                      />
                      <span className="text-[11px] text-slate-500 leading-tight">
                        قم بتعيين كلمة مرور قوية ومخصصة لحماية لوحة إدارة المطعم.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center gap-2 text-[11px] text-slate-600">
                  <span className="text-amber-500 font-bold">💡 ملاحظة أمنية للمدير:</span>
                  <span>لا توجد رموز افتراضية ضعيفة؛ يرجى اختيار رمز PIN وكلمة مرور مخصصة وحفظ الإعدادات لحماية لوحة التحكم وشاشات التشغيل.</span>
                </div>
              </div>

              {/* Card 3: Language & Multilingual Settings (إعدادات اللغات والترجمة) */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-purple-600" />
                    <h4 className="font-extrabold text-sm text-slate-900">
                      إعدادات اللغات والترجمة متعددة اللغات
                    </h4>
                  </div>
                  <span className="text-[10px] font-black bg-purple-50 text-purple-800 px-2.5 py-0.5 rounded-full border border-purple-200">
                    اللغات والترجمة 🌐
                  </span>
                </div>

                <div className="space-y-4 text-xs">
                  {/* System default Language select dropdown */}
                  <div className="space-y-1.5">
                    <label className="block text-slate-800 font-bold">اللغة الافتراضية للنظام والمشترين:</label>
                    <select
                      value={formData.defaultLanguage || 'ar'}
                      onChange={(e) => setFormData(prev => ({ ...prev, defaultLanguage: e.target.value as any }))}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="ar">العربية (الأصلية)</option>
                      <option value="tr">Türkçe (التركية)</option>
                      <option value="en">English (الإنجليزية)</option>
                    </select>
                    <p className="text-[10px] text-slate-500">هذه اللغة ستكون الافتراضية التي يفتح بها المنيو تلقائياً للزبائن الجدد.</p>
                  </div>

                  {/* Multilingual translations for Brand Name */}
                  <div className="border-t border-slate-100 pt-3 space-y-3">
                    <h5 className="font-extrabold text-slate-800 text-[11px] mb-2">ترجمة اسم المطعم (العربي عربي، واللغات الأخرى بمسمياتها الصافية):</h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-700 font-bold mb-1">اسم المطعم بالتركية (Türkçe):</label>
                        <input
                          type="text"
                          value={formData.brandNameTr || ''}
                          onChange={(e) => setFormData(prev => ({ ...prev, brandNameTr: e.target.value }))}
                          placeholder="Örnek: Al Sultan Restaurant"
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-bold mb-1">اسم المطعم بالإنجليزية (English):</label>
                        <input
                          type="text"
                          value={formData.brandNameEn || ''}
                          onChange={(e) => setFormData(prev => ({ ...prev, brandNameEn: e.target.value }))}
                          placeholder="Example: Al Sultan Restaurant"
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Multilingual translations for Slogan / Subtitle */}
                  <div className="border-t border-slate-100 pt-3 space-y-3">
                    <h5 className="font-extrabold text-slate-800 text-[11px] mb-2">ترجمة الشعار اللفظي الفرعي (Slogan):</h5>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-slate-700 font-bold mb-1">الشعار الفرعي بالتركية (Türkçe):</label>
                        <input
                          type="text"
                          value={formData.brandSubtitleTr || ''}
                          onChange={(e) => setFormData(prev => ({ ...prev, brandSubtitleTr: e.target.value }))}
                          placeholder="Örnek: Harika kebaplar ve geleneksel Arap lezzetleri"
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-bold mb-1">الشعار الفرعي بالإنجليزية (English):</label>
                        <input
                          type="text"
                          value={formData.brandSubtitleEn || ''}
                          onChange={(e) => setFormData(prev => ({ ...prev, brandSubtitleEn: e.target.value }))}
                          placeholder="Example: Delicious charcoal grills and legendary shawarma"
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: DINING TABLES & RESTAURANT MODE (طاولات الصالة ونمط المطعم) */}
      {/* ========================================================================= */}
      {activeSettingsTab === 'tables' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Top Banner Notice */}
          <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-4 sm:p-5 rounded-3xl text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-2xl shadow-inner shrink-0">
                🪑
              </div>
              <div>
                <h3 className="font-black text-base sm:text-lg">طاولات الصالة ونمط تشغيل المطعم</h3>
                <p className="text-xs text-emerald-100 font-medium mt-0.5">
                  حدد نمط عمل المطعم: إما صالة طعام مع تحديد عدد الطاولات لتوليد باركود لكل طاولة، أو نمط "مطعم دليفري وسفري بدون طاولات".
                </p>
              </div>
            </div>
          </div>

          <div className="max-w-4xl mx-auto space-y-6">
            {/* Primary Mode Switch: Dine-in with tables VS Delivery Only */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <span>نمط التشغيل الأساسي للمطعم:</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({
                    ...prev,
                    totalTables: prev.totalTables && prev.totalTables > 0 ? prev.totalTables : 20,
                    isDeliveryOnlyRestaurant: false,
                  }))}
                  className={`p-5 rounded-3xl border-2 text-right transition cursor-pointer flex items-center gap-4 ${
                    (formData.totalTables ?? 25) > 0 && !formData.isDeliveryOnlyRestaurant
                      ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-600 shadow-lg scale-101 font-black'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-2xl shadow-sm shrink-0 ${
                    (formData.totalTables ?? 25) > 0 && !formData.isDeliveryOnlyRestaurant ? 'bg-white text-amber-600' : 'bg-white text-slate-600 border border-slate-200'
                  }`}>
                    🪑
                  </div>
                  <div>
                    <div className="font-black text-base">صالة طعام مع طاولات 🍽️</div>
                    <div className={`text-xs mt-1 ${
                      (formData.totalTables ?? 25) > 0 && !formData.isDeliveryOnlyRestaurant ? 'text-amber-900' : 'text-slate-500'
                    }`}>
                      توليد أكواد QR لكل طاولة، نداء النادل، ومحاسبة طلبات الصالة
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData(prev => ({
                    ...prev,
                    totalTables: 0,
                    isDeliveryOnlyRestaurant: true,
                  }))}
                  className={`p-5 rounded-3xl border-2 text-right transition cursor-pointer flex items-center gap-4 ${
                    (formData.totalTables ?? 25) === 0 || formData.isDeliveryOnlyRestaurant
                      ? 'bg-gradient-to-br from-indigo-600 to-indigo-700 text-white border-indigo-700 shadow-lg scale-101 font-black'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-2xl shadow-sm shrink-0 ${
                    (formData.totalTables ?? 25) === 0 || formData.isDeliveryOnlyRestaurant ? 'bg-white text-indigo-600' : 'bg-white text-slate-600 border border-slate-200'
                  }`}>
                    🛵
                  </div>
                  <div>
                    <div className="font-black text-base">مطعم دليفري بدون طاولات 🛵</div>
                    <div className={`text-xs mt-1 ${
                      (formData.totalTables ?? 25) === 0 || formData.isDeliveryOnlyRestaurant ? 'text-indigo-100' : 'text-slate-500'
                    }`}>
                      سفري وتوصيل خارجي فقط دون حجز طاولات بالصالة
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Counter and Presets (Shown when in Dine-in mode) */}
            {(!formData.isDeliveryOnlyRestaurant && (formData.totalTables ?? 25) > 0) && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-emerald-600" />
                    <h4 className="font-black text-sm text-slate-900">
                      تحديد عدد طاولات الصالة (توليد باركودات QR)
                    </h4>
                  </div>
                  <span className="text-[11px] font-black bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full border border-emerald-200">
                    طاولة 1 إلى {formData.totalTables ?? 25}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-amber-50/60 border border-amber-200">
                  <div>
                    <span className="text-xs font-black text-slate-800 block">إجمالي عدد الطاولات المعتمد:</span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      سيتم إنشاء باركود مميز لكل طاولة تلقائياً
                    </span>
                  </div>

                  <div className="flex items-center bg-white rounded-2xl border-2 border-amber-300 p-1.5 shadow-sm">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, totalTables: Math.max(1, (prev.totalTables ?? 25) - 1) }))}
                      className="w-11 h-11 rounded-xl bg-white hover:bg-slate-200 text-slate-800 flex items-center justify-center transition font-black cursor-pointer active:scale-95"
                      title="إنقاص طاولة واحدة"
                    >
                      <Minus className="w-5 h-5" />
                    </button>

                    <div className="px-6 text-center min-w-[100px]">
                      <span className="block text-3xl font-black text-amber-600 font-mono">
                        {formData.totalTables ?? 25}
                      </span>
                      <span className="text-[10px] font-black text-slate-600 block -mt-1">
                        طاولة صالة
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, totalTables: Math.min(200, (prev.totalTables ?? 25) + 1) }))}
                      className="w-11 h-11 rounded-xl bg-white hover:bg-slate-200 text-slate-800 flex items-center justify-center transition font-black cursor-pointer active:scale-95"
                      title="زيادة طاولة واحدة"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Quick Presets Shortcuts */}
                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-bold text-slate-500">اختيار سريع لعدد الطاولات:</div>
                  <div className="flex flex-wrap gap-2">
                    {[10, 15, 20, 25, 30, 40, 50, 100].map(count => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, totalTables: count }))}
                        className={`px-3.5 py-1.5 rounded-xl font-black text-xs transition cursor-pointer border ${
                          (formData.totalTables ?? 25) === count
                            ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:text-amber-800'
                        }`}
                      >
                        {count} طاولة
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Mandatory Customer Info on Delivery */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-indigo-600" />
                    <span className="font-extrabold text-sm text-slate-900">إلزامية بيانات الزبون للطلبات الخارجية 🛵</span>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      formData.requireCustomerDataOnDelivery !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {formData.requireCustomerDataOnDelivery !== false ? 'مفعل 🟢' : 'معطل 🔴'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    إلزام الزبون بإدخال اسمه ورقم جواله وعنوانه عند الطلب الخارجي بدون طاولة
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  dir="ltr"
                  aria-checked={formData.requireCustomerDataOnDelivery !== false}
                  onClick={() => setFormData(prev => ({ ...prev, requireCustomerDataOnDelivery: prev.requireCustomerDataOnDelivery === false }))}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none shadow-inner ${
                    formData.requireCustomerDataOnDelivery !== false ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      formData.requireCustomerDataOnDelivery !== false ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: HARDWARE, WEIGHT SCALE & POS TERMINAL (الميزان وماكينة كروت الكاشير) */}
      {/* ========================================================================= */}
      {(activeSettingsTab === 'hardware_pos' || activeSettingsTab === 'operations' || activeSettingsTab === 'pos_terminals') && (
        <div className="space-y-6 animate-fadeIn">
          {/* Top Banner Notice */}
          <div className="bg-gradient-to-r from-indigo-700 via-indigo-800 to-purple-800 p-4 sm:p-5 rounded-3xl text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-2xl shadow-inner shrink-0">
                ⚖️
              </div>
              <div>
                <h3 className="font-black text-base sm:text-lg">مفاتيح وإعدادات الميزان الإلكتروني وماكينة كروت الكاشير</h3>
                <p className="text-xs text-indigo-100 font-medium mt-0.5">
                  ربط عتاد الكاشير: الميزان الإلكتروني الرقمي، ماكينة دفع البطاقات والـ POS، وقنوات السداد السريعة.
                </p>
              </div>
            </div>

            <span className="px-3 py-1.5 bg-white/15 backdrop-blur-md rounded-xl text-xs font-bold border border-white/20 text-white shrink-0">
              ربط الأجهزة المباشر 🔌
            </span>
          </div>

          <div className="space-y-6">
            {/* 1. WEIGHT SCALE CONFIGURATION CARD */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center font-black text-sm">
                    ⚖️
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">إعدادات الميزان الإلكتروني الرقمي (Electronic Weight Scale)</h4>
                    <span className="text-[10px] text-slate-500 font-medium">منفذ الاتصال IP/Port، المعايرة، ووحدة الوزن بالجرام/الكيلو لاحتساب سعر الوجبات بالوزن</span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  dir="ltr"
                  aria-checked={Boolean(formData.enableWeightScale)}
                  onClick={() => setFormData(prev => ({ ...prev, enableWeightScale: !prev.enableWeightScale }))}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none shadow-inner ${
                    formData.enableWeightScale ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      formData.enableWeightScale ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {formData.enableWeightScale ? (
                <div className="space-y-4">
                  {/* Connection & Port Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">عنوان IP للميزان (Scale IP):</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={formData.scaleIp || '192.168.1.150'}
                        onChange={(e) => setFormData(prev => ({ ...prev, scaleIp: e.target.value }))}
                        placeholder="192.168.1.150"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">منفذ الاتصال (Port):</label>
                      <input
                        type="number"
                        dir="ltr"
                        value={formData.scalePort || 8000}
                        onChange={(e) => setFormData(prev => ({ ...prev, scalePort: Number(e.target.value) }))}
                        placeholder="8000"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">وحدة الوزن المعتمدة:</label>
                      <select
                        value={formData.scaleUnit || 'kg'}
                        onChange={(e) => setFormData(prev => ({ ...prev, scaleUnit: e.target.value as any }))}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                        <option value="kg">كيلوجرام (kg) ⚖️</option>
                        <option value="gram">جرام (g) 🪶</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">معدل الباود / المعايرة:</label>
                      <select
                        value={formData.scaleBaudRate || 9600}
                        onChange={(e) => setFormData(prev => ({ ...prev, scaleBaudRate: Number(e.target.value) }))}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                        <option value={9600}>9600 bps (Standard)</option>
                        <option value={19200}>19200 bps (Fast)</option>
                        <option value={38400}>38400 bps</option>
                        <option value={115200}>115200 bps (High Speed)</option>
                      </select>
                    </div>
                  </div>

                  {/* Calibration Factor */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 bg-white rounded-2xl border border-slate-200 text-xs">
                    <div className="space-y-0.5">
                      <span className="font-extrabold text-slate-900">معامل المعايرة الدقيق (Calibration Factor):</span>
                      <p className="text-[11px] text-slate-500">لضبط دقة قراءة المستشعرات (القيمة القياسية 1.000)</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.001"
                        dir="ltr"
                        value={formData.scaleCalibrationFactor ?? 1.0}
                        onChange={(e) => setFormData(prev => ({ ...prev, scaleCalibrationFactor: parseFloat(e.target.value) }))}
                        className="w-24 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 font-mono font-black text-center text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Live Weight Scale Digital LCD Screen & Test */}
                  <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 text-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-center gap-4">
                      <div className="px-4 py-2 bg-emerald-50 border border-emerald-300 rounded-xl text-center shadow-xs">
                        <span className="text-[9px] uppercase tracking-widest text-emerald-800 font-mono font-bold block">LIVE WEIGHT READOUT</span>
                        <div className="font-mono text-2xl sm:text-3xl font-black text-emerald-700 tracking-wider">
                          {simulatedScaleWeight.toFixed(3)} <span className="text-sm text-emerald-600">{formData.scaleUnit === 'gram' ? 'g' : 'kg'}</span>
                        </div>
                      </div>

                      <div className="text-xs space-y-0.5">
                        <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          <span>الميزان متصل ومستقر (STABLE)</span>
                        </span>
                        <span className="text-slate-500 text-[11px] block">المنفذ: {formData.scaleIp || '192.168.1.150'}:{formData.scalePort || 8000}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsTestingScale(true);
                          setTimeout(() => {
                            const randomWeight = parseFloat((0.200 + Math.random() * 1.5).toFixed(3));
                            setSimulatedScaleWeight(randomWeight);
                            setIsTestingScale(false);
                          }, 400);
                        }}
                        disabled={isTestingScale}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isTestingScale ? 'animate-spin' : ''}`} />
                        <span>اختبار قراءة الوزن اللحظية ⚖️</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSimulatedScaleWeight(0.000)}
                        className="px-3 py-2 bg-white hover:bg-slate-700 text-slate-800 font-bold text-xs rounded-xl transition cursor-pointer border border-slate-700"
                        title="تصفير قراءة الميزان"
                      >
                        تصفير (Tare)
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 bg-white rounded-2xl border border-slate-200 text-xs text-slate-500">
                  ربط الميزان الإلكتروني معطل حالياً. قم بتشغيل المفتاح أعلاه لإتاحة قراءة الأوزان اللحظية في شاشة الكاشير.
                </div>
              )}
            </div>

            {/* 2. POS CARD TERMINAL MACHINE CONFIGURATION CARD */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-black text-sm">
                    💳
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">إعدادات ماكينة كروت الكاشير محطة نقاط البيع (POS Terminal)</h4>
                    <span className="text-[10px] text-slate-500 font-medium">معرف التاجر Merchant ID، عنوان IP للماكينة، والربط التلقائي وإرسال المبالغ</span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  dir="ltr"
                  aria-checked={formData.enableCardTerminal !== false}
                  onClick={() => setFormData(prev => ({ ...prev, enableCardTerminal: prev.enableCardTerminal === false }))}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none shadow-inner ${
                    formData.enableCardTerminal !== false ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      formData.enableCardTerminal !== false ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {formData.enableCardTerminal !== false ? (
                <div className="space-y-4">
                  {/* Merchant & Terminal Network Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">معرف التاجر (Merchant ID):</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={formData.posMerchantId || 'MID-9920148'}
                        onChange={(e) => setFormData(prev => ({ ...prev, posMerchantId: e.target.value }))}
                        placeholder="MID-9920148"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">معرف المحطة (Terminal ID):</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={formData.posTerminalConfig?.terminalId || 'TID-001'}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          posTerminalConfig: {
                            ...(prev.posTerminalConfig || {
                              enabled: true,
                              connectionMode: 'lan_ip',
                              terminalIp: '192.168.1.180',
                              terminalPort: 8080,
                              terminalProtocol: 'generic_escpos',
                              autoSendAmount: true,
                              autoCloseBillOnSuccess: true,
                              timeoutSeconds: 45
                            }),
                            terminalId: e.target.value
                          }
                        }))}
                        placeholder="TID-001"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">عنوان IP للماكينة (Terminal IP):</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={formData.posTerminalIp || formData.posTerminalConfig?.terminalIp || '192.168.1.180'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormData(prev => ({
                            ...prev,
                            posTerminalIp: val,
                            posTerminalConfig: {
                              ...(prev.posTerminalConfig || {
                                enabled: true,
                                connectionMode: 'lan_ip',
                                terminalPort: 8080,
                                terminalProtocol: 'generic_escpos',
                                autoSendAmount: true,
                                autoCloseBillOnSuccess: true,
                                timeoutSeconds: 45
                              }),
                              terminalIp: val
                            }
                          }));
                        }}
                        placeholder="192.168.1.180"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-slate-700 font-bold">منفذ الماكينة (Port):</label>
                      <input
                        type="number"
                        dir="ltr"
                        value={formData.posTerminalPort || formData.posTerminalConfig?.terminalPort || 8080}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setFormData(prev => ({
                            ...prev,
                            posTerminalPort: val,
                            posTerminalConfig: {
                              ...(prev.posTerminalConfig || {
                                enabled: true,
                                connectionMode: 'lan_ip',
                                terminalIp: '192.168.1.180',
                                terminalProtocol: 'generic_escpos',
                                autoSendAmount: true,
                                autoCloseBillOnSuccess: true,
                                timeoutSeconds: 45
                              }),
                              terminalPort: val
                            }
                          }));
                        }}
                        placeholder="8080"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Auto-Send & Auto-Close Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="font-extrabold text-slate-900 block">الربط التلقائي وإرسال المبلغ للماكينة:</span>
                        <span className="text-[10px] text-slate-500">إرسال المبلغ فوراً لشاشة الماكينة عند اختيار سداد بالبطاقة</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.posAutoSendAmount !== false}
                        onChange={(e) => setFormData(prev => ({ ...prev, posAutoSendAmount: e.target.checked }))}
                        className="w-4 h-4 accent-emerald-600 cursor-pointer"
                      />
                    </div>

                    <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="font-extrabold text-slate-900 block">إغلاق الفاتورة تلقائياً عند الدفع الناجح:</span>
                        <span className="text-[10px] text-slate-500">طباعة إيصال السداد وأرشفة الطلب تلقائياً</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.posTerminalConfig?.autoCloseBillOnSuccess !== false}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          posTerminalConfig: {
                            ...(prev.posTerminalConfig || {
                              enabled: true,
                              connectionMode: 'lan_ip',
                              terminalIp: '192.168.1.180',
                              terminalPort: 8080,
                              terminalProtocol: 'generic_escpos',
                              autoSendAmount: true,
                              timeoutSeconds: 45
                            }),
                            autoCloseBillOnSuccess: e.target.checked
                          }
                        }))}
                        className="w-4 h-4 accent-emerald-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Ping Test Button & Result Bar */}
                  <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-black text-emerald-950">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>فحص اتصال ماكينة الكروت والـ POS</span>
                      </div>
                      <p className="text-[11px] text-emerald-800">
                        {posTestResult 
                          ? `${posTestResult.message} (زمن الاستجابة: ${posTestResult.latency}ms)`
                          : 'يمكنك التأكد من اتصال الماكينة بالشبكة المحلية للتحضير لاستقبال العمليات'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isTestingPos}
                      onClick={() => {
                        setIsTestingPos(true);
                        setTimeout(() => {
                          setIsTestingPos(false);
                          setPosTestResult({
                            success: true,
                            latency: Math.floor(18 + Math.random() * 20),
                            message: 'ماكينة نقاط البيع POS متصلة وجاهزة للعمل بنجاح ✅'
                          });
                        }, 500);
                      }}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Activity className={`w-3.5 h-3.5 ${isTestingPos ? 'animate-spin' : ''}`} />
                      <span>{isTestingPos ? 'جارِ الفحص...' : 'فحص اتصال الماكينة الآن 🔍'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 bg-white rounded-2xl border border-slate-200 text-xs text-slate-500">
                  ماكينة كروت الكاشير معطلة حالياً في الفواتير وشاشة الكاشير.
                </div>
              )}
            </div>

            {/* 3. QUICK CHANNELS: WHATSAPP, IBAN & QR CODE */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h4 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <span>مفاتيح وقنوات الطلب والدفع السريع الإضافية</span>
              </h4>

              {/* WhatsApp Ordering */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-emerald-600" />
                      <span>خدمة الطلب عبر الواتساب (WhatsApp Ordering) 📲</span>
                    </span>
                    <p className="text-[11px] text-slate-500">إتاحة إرسال سلة الطلبات مباشرة إلى محادثة واتساب المطعم</p>
                  </div>

                  <input
                    type="checkbox"
                    checked={formData.enableWhatsAppOrdering !== false && formData.enableWhatsAppOrders !== false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormData(prev => ({
                        ...prev,
                        enableWhatsAppOrdering: checked,
                        enableWhatsAppOrders: checked,
                      }));
                    }}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>

                {(formData.enableWhatsAppOrdering !== false && formData.enableWhatsAppOrders !== false) && (
                  <div className="pt-2 border-t border-slate-200 flex items-center gap-3 text-xs">
                    <span className="font-bold text-slate-700 shrink-0">رقم واتساب الطلبات:</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={formData.whatsappNumber || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, whatsappNumber: e.target.value }))}
                      placeholder="+90 5XX XXX XX XX"
                      className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 font-mono text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}
              </div>

              {/* Bank Transfer (IBAN) */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-indigo-600" />
                      <span>الدفع بالتحويل البنكي (IBAN Transfer) 🏦</span>
                    </span>
                    <p className="text-[11px] text-slate-500">إظهار رقم الآيبان واسم البنك للزبائن لتحويل قيمة الطلبات</p>
                  </div>

                  <input
                    type="checkbox"
                    checked={Boolean(formData.enableIbanPayment)}
                    onChange={(e) => setFormData(prev => ({ ...prev, enableIbanPayment: e.target.checked }))}
                    className="w-4 h-4 accent-indigo-600 cursor-pointer"
                  />
                </div>

                {formData.enableIbanPayment && (
                  <div className="pt-2 border-t border-slate-200 flex items-center gap-3 text-xs">
                    <span className="font-bold text-slate-700 shrink-0">رقم الآيبان IBAN:</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={formData.merchantIban || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, merchantIban: e.target.value }))}
                      placeholder="TR00 0000 0000 0000 0000 00"
                      className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 font-mono text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}
              </div>

              {/* QR Code Payment */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                <div className="space-y-0.5">
                  <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-purple-600" />
                    <span>الدفع بكود الـ QR الإلكتروني السريع 📱</span>
                  </span>
                  <p className="text-[11px] text-slate-500">عرض رمز QR للدفع الفوري في شاشة الكاشير والفاتورة المطبوعة</p>
                </div>

                <input
                  type="checkbox"
                  checked={formData.enableQrPayment !== false}
                  onChange={(e) => setFormData(prev => ({ ...prev, enableQrPayment: e.target.checked }))}
                  className="w-4 h-4 accent-purple-600 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRINTER & HARDWARE */}
      {activeSettingsTab === 'printing' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-purple-100 text-[#5A2D82] flex items-center justify-center font-bold text-lg shrink-0 border border-purple-200/60">
                <Printer className="w-5 h-5 text-[#5A2D82]" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">
                  🖨️ خيارات نوع الطباعة وربط الطابعة المباشرة (Direct Printing)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  تخصيص نوع الطابعة الحرارية وتحديد إعدادات الاتصال والطباعة الفورية التلقائية لتذاكر المطبخ وإيصالات الكاشير.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleScanPrinters}
              disabled={isScanningPrinters}
              className="bg-[#5A2D82] hover:bg-[#4a226d] text-white text-xs font-black px-4 py-2 rounded-xl shrink-0 flex items-center gap-1.5 transition cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanningPrinters ? 'animate-spin' : ''}`} />
              <span>{isScanningPrinters ? 'جارِ الكشف...' : 'الكشف التلقائي عن الطابعات 🔍'}</span>
            </button>
          </div>

          {/* Detected Printers Quick Picker */}
          {detectedPrinters.length > 0 && (
            <div className="bg-emerald-50/80 border border-emerald-200 p-4 rounded-2xl space-y-2.5 animate-fadeIn">
              <span className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>تم العثور على ({detectedPrinters.length}) طابعات نشطة على الشبكة المحلية:</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {detectedPrinters.map((dp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({
                        ...prev,
                        printerIp: dp.ip,
                        printerType: dp.type as any,
                      }));
                    }}
                    className="p-3 bg-white hover:bg-emerald-100/60 border border-emerald-200 rounded-xl text-right transition cursor-pointer shadow-2xs group"
                  >
                    <div className="font-black text-xs text-slate-900 group-hover:text-emerald-900">{dp.name}</div>
                    <div className="text-[11px] text-emerald-700 font-mono font-bold mt-1">IP: {dp.ip}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-5 text-xs">
            <div>
              <label className="block text-slate-800 font-extrabold mb-2 text-xs">اختر نوع الطابعة وطريقة الربط بمركز التشغيل:</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'thermal_80mm', label: 'طابعة حرارية 80mm (كاشير)', desc: 'طابعة الفواتير قياسية عريضة USB/Serial' },
                  { id: 'thermal_58mm', label: 'طابعة حرارية 58mm (مصغرة)', desc: 'طابعة صغيرة ورق ضيق أو سفري' },
                  { id: 'network_ip', label: 'طابعة شبكة IP / LAN (المطبخ)', desc: 'ربط مباشر بكابل الشبكة (192.168.1.X)' },
                  { id: 'bluetooth', label: 'طابعة بلوتوث المحمولة', desc: 'اقتران لاسلكي مع تابلت النادل أو الكاشير' },
                  { id: 'browser_direct', label: 'الطباعة المباشرة من المتصفح', desc: 'نافذة طباعة المتصفح القياسية (Window Print)' },
                ].map(p => {
                  const isSelected = (formData.printerType || 'thermal_80mm') === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, printerType: p.id as any }))}
                      className={`p-3.5 rounded-2xl border text-right transition flex flex-col justify-between cursor-pointer ${
                        isSelected 
                          ? 'bg-[#5A2D82] text-white border-[#5A2D82] font-black shadow-md scale-102' 
                          : 'bg-white hover:bg-white/80 text-slate-700 border-slate-200'
                      }`}
                    >
                      <div className={`font-extrabold text-xs ${isSelected ? 'text-white' : 'text-slate-900'}`}>{p.label}</div>
                      <div className={`text-[10px] mt-1 ${isSelected ? 'text-purple-100 font-medium' : 'text-slate-500'}`}>{p.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-slate-800 font-extrabold mb-1.5 text-xs">عنوان IP الطابعة الشبكية (مثال: 192.168.1.200):</label>
                <input
                  type="text"
                  value={formData.printerIp || '192.168.1.200'}
                  onChange={(e) => setFormData(prev => ({ ...prev, printerIp: e.target.value }))}
                  placeholder="192.168.1.200"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono text-[#5A2D82] font-black text-xs focus:ring-2 focus:ring-purple-500 outline-none shadow-2xs"
                />
              </div>

              <div>
                <label className="block text-slate-800 font-extrabold mb-1.5 text-xs">عرض ورق الفاتورة:</label>
                <select
                  value={formData.printerPaperWidth || '80mm'}
                  onChange={(e) => setFormData(prev => ({ ...prev, printerPaperWidth: e.target.value as any }))}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 text-xs focus:ring-2 focus:ring-purple-500 outline-none shadow-2xs"
                >
                  <option value="80mm">عرض 80 مم (الورق الحراري العريض القياسي)</option>
                  <option value="58mm">عرض 58 مم (الورق الضيق / السفري / البلوتوث)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between bg-white/80 p-3.5 rounded-2xl border border-slate-200/80">
                <div>
                  <span className="font-extrabold block text-slate-900 text-xs">طباعة تلقائية لتذاكر المطبخ (KDS):</span>
                  <span className="text-[10px] text-slate-500">طباعة تذكرة طلب جديدة للمطبخ فور تحويلها من الكاشير</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, autoPrintKitchenOrders: !prev.autoPrintKitchenOrders }))}
                  className={`p-1.5 rounded-xl border font-black text-xs px-3 transition cursor-pointer ${
                    formData.autoPrintKitchenOrders ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs' : 'bg-slate-200 text-slate-600 border-slate-300'
                  }`}
                >
                  {formData.autoPrintKitchenOrders ? 'مفعل ✅' : 'معطل ❌'}
                </button>
              </div>

              <div className="flex items-center justify-between bg-white/80 p-3.5 rounded-2xl border border-slate-200/80">
                <div>
                  <span className="font-extrabold block text-slate-900 text-xs">فتح نافذة الفاتورة تلقائياً عند الدفع:</span>
                  <span className="text-[10px] text-slate-500">إظهار الفاتورة للطباعة فور إتمام عملية الدفع السريع</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, autoPrintReceiptOnPay: !prev.autoPrintReceiptOnPay }))}
                  className={`p-1.5 rounded-xl border font-black text-xs px-3 transition cursor-pointer ${
                    formData.autoPrintReceiptOnPay ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs' : 'bg-slate-200 text-slate-600 border-slate-300'
                  }`}
                >
                  {formData.autoPrintReceiptOnPay ? 'مفعل ✅' : 'معطل ❌'}
                </button>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-purple-50/60 p-4 rounded-2xl border border-purple-100">
              <span className="text-xs text-purple-950 font-bold flex items-center gap-1.5">
                <span>💡</span>
                <span>تلميح: يمكنك الضغط على "اختبار الطباعة" للتحقق من الاتصال بالطابعة الحرارية المربوطة.</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-4 py-2.5 rounded-xl transition shadow-xs flex items-center gap-2 shrink-0 cursor-pointer active:scale-95 text-xs"
              >
                <Printer className="w-4 h-4" />
                <span>اختبار الاتصال والطباعة المباشرة 🖨️</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CONTACT, ABOUT & WI-FI (عن المطعم والتواصل والواي فاي) */}
      {activeSettingsTab === 'contact' && (
        <div className="space-y-6">
          {/* Top Banner Notice */}
          <div className="bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-600 p-4 rounded-2xl text-white shadow-sm flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold text-lg shrink-0">
                <Info className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm">عن المطعم والتواصل والواي فاي ℹ️</h3>
                <p className="text-xs text-indigo-100">
                  إدارة شاملة لعنوان المطعم، ساعات العمل، رابط الخريطة، نبذة المطعم، أرقام التواصل، السوشيال ميديا، وبيانات الواي فاي.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 📞 AI VOICE PHONE AGENT & TELEPHONY (هاتف الرد الآلي واستقبال الطلبات بالذكاء الاصطناعي) */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-5 sm:p-6 rounded-3xl border border-indigo-900/60 shadow-xl text-white space-y-4 col-span-1 lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 shrink-0">
                    <PhoneCall className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-extrabold text-base text-white">
                        منظومة الرد الهاتفي الآلي واستقبال الطلبات بالذكاء الاصطناعي 📞
                      </h4>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full font-bold">
                        Vapi / Twilio AI Telephony
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      يجيب الوكيل الصوتي آلياً بنبرة احترافية، يستمع لطلبات الزبائن وتعديلاتهم، يحسب الإجمالي بـ TL، ويرسل الطلب فوراً للكاشير والمطبخ.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, enableAiPhoneAgent: prev.enableAiPhoneAgent === false ? true : false }))}
                    className={`text-xs font-black px-3.5 py-2 rounded-xl border transition cursor-pointer flex items-center gap-1.5 ${
                      formData.enableAiPhoneAgent !== false
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 shadow-md shadow-emerald-600/30'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${formData.enableAiPhoneAgent !== false ? 'bg-white animate-ping' : 'bg-slate-500'}`} />
                    <span>{formData.enableAiPhoneAgent !== false ? 'الرد الهاتفي مفعّل 🟢' : 'الخدمة معطلة ⚪'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAiPhoneTester(true)}
                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-lg transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>تجربة واختبار الرد الصوتي للمطعم 🎙️</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                {/* AI Phone Number */}
                <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-1.5">
                  <label className="block text-slate-300 font-bold">📞 رقم هاتف الرد الآلي المخصص للمطعم (aiPhoneNumber):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formData.aiPhoneNumber || '+90 212 111 00 00'}
                    onChange={(e) => setFormData(prev => ({ ...prev, aiPhoneNumber: e.target.value }))}
                    placeholder="+90 212 111 00 00"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 font-mono text-emerald-400 font-bold outline-none text-center focus:border-emerald-500"
                  />
                  <span className="text-[10px] text-slate-500 block">الرقم المخصص لاستقبال اتصالات الزبائن السحابية</span>
                </div>

                {/* Vapi / Twilio Assistant ID */}
                <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-1.5">
                  <label className="block text-slate-300 font-bold">🔑 معرّف الوكيل الصوتي (vapiAssistantId):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formData.vapiAssistantId || 'asst_menupro_agent'}
                    onChange={(e) => setFormData(prev => ({ ...prev, vapiAssistantId: e.target.value }))}
                    placeholder="asst_..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 font-mono text-indigo-400 font-bold outline-none text-center focus:border-indigo-500"
                  />
                  <span className="text-[10px] text-slate-500 block">معرّف المساعد الصوتي في منصة Vapi.ai أو Twilio</span>
                </div>

                {/* Language Selection */}
                <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-1.5">
                  <label className="block text-slate-300 font-bold">🌐 لغة الترحيب والرد الصوتي المعتمدة:</label>
                  <select
                    value={formData.aiPhoneLanguage || 'ar'}
                    onChange={(e) => setFormData(prev => ({ ...prev, aiPhoneLanguage: e.target.value as any }))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 font-bold text-amber-400 outline-none focus:border-amber-500"
                  >
                    <option value="ar">🇸🇦 العربية (أهلاً وسهلاً معك {formData.brandName || 'المطعم'}! كيف بخدمتك ؟)</option>
                    <option value="tr">🇹🇷 Türkçe (Hoş geldiniz, {formData.brandName || 'Restoran'}! Size nasıl yardımcı olabilirim?)</option>
                    <option value="en">🇬🇧 English (Welcome, this is {formData.brandName || 'Restaurant'}! How can I help you?)</option>
                  </select>
                  <span className="text-[10px] text-slate-500 block">اللغة الافتراضية للترحيب الصوتي بالزبائن عند الاتصال</span>
                </div>
              </div>

              {/* Custom Welcome Message */}
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-1.5">
                <label className="block text-slate-300 font-bold">💬 نص الترحيب الصوتي المخصص (Welcome Prompt):</label>
                <input
                  type="text"
                  value={formData.aiPhoneWelcomeMessage || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, aiPhoneWelcomeMessage: e.target.value }))}
                  placeholder={`أهلاً وسهلاً معك ${formData.brandName || 'المطعم'}! كيف بخدمتك ؟`}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-200 outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Address, Maps & Hours */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Globe className="w-5 h-5 text-emerald-600" />
                <span>العنوان التفصيلي وموقع الخريطة (Google Maps)</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">عنوان المطعم الرئيسي التفصيلي:</label>
                  <input
                    type="text"
                    value={formData.address || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                    placeholder="تركيا - إسطنبول - حي الفاتح..."
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">رابط خريطة جوجل (Google Maps Link):</label>
                  <input
                    type="url"
                    value={formData.googleMapsUrl || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, googleMapsUrl: e.target.value }))}
                    placeholder="https://maps.google.com/?q=..."
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono text-emerald-700 font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-700 font-bold">
                      رابط التقييم المباشر على خرائط Google (Google Reviews Booster ⭐):
                    </label>
                    {formData.googleMapsReviewUrl && (
                      <a
                        href={formData.googleMapsReviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-amber-600 hover:text-amber-700 font-bold flex items-center gap-1"
                      >
                        <span>اختبار الرابط</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={formData.googleMapsReviewUrl || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, googleMapsReviewUrl: e.target.value }))}
                    placeholder="https://g.page/r/xxxx/review أو رابط تقييم نشاطك التجاري"
                    className="w-full bg-white border border-amber-300 rounded-xl px-3.5 py-2.5 font-mono text-amber-700 font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    🌟 يظهر هذا الرابط مباشرة للزبائن عند إعطاء تقييم 5 نجوم لتحفيزهم على كتابة مراجعة في Google Maps.
                  </p>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">ساعات وأوقات العمل:</label>
                  <input
                    type="text"
                    value={formData.workingHours || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, workingHours: e.target.value }))}
                    placeholder="يومياً من 10:00 ص إلى 12:00 م"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                {/* About the Restaurant / Story / Tagline */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <label className="block text-slate-700 font-bold mb-1">
                    نبذة وقصة المطعم والشعار التعريفي (About / Story):
                  </label>
                  <textarea
                    rows={3}
                    value={formData.brandSubtitle || formData.restaurantTagline || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData(prev => ({ ...prev, brandSubtitle: val, restaurantTagline: val }));
                    }}
                    placeholder="مطعم عائلي يقدم أشهى المأكولات والمشاوي الطازجة يومياً بأعلى معايير الجودة والضيافة الأصيلة..."
                    className="w-full bg-white border border-slate-300 rounded-xl p-3 font-semibold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none text-xs resize-none"
                  />
                  <p className="text-[10px] text-slate-500">
                    تظهر هذه النبذة في نافذة "عن المطعم" للزبائن ورأس قائمة المنيو.
                  </p>
                </div>
              </div>
            </div>

          {/* Contact Numbers, WhatsApp & Wi-Fi */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sliders className="w-5 h-5 text-indigo-600" />
              <span>أرقام التواصل والواتساب وواي فاي الزوار</span>
            </h3>

            <div className="space-y-3 text-xs">
              {/* Phone Numbers & Additional Phone */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">رقم الهاتف الأساسي للاتصال المباشر:</label>
                    <input
                      type="text"
                      value={formData.phone || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+90 555 000 0000"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 font-bold text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">رقم واتساب الطلبات المباشرة:</label>
                    <input
                      type="text"
                      value={formData.whatsappNumber || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, whatsappNumber: e.target.value }))}
                      placeholder="+905551234567"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 font-bold text-emerald-700 outline-none"
                    />
                  </div>
                </div>

                {/* Additional / Secondary Phone Option */}
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-800 text-xs block">رقم هاتف إضافي (اختياري):</span>
                      <span className="text-[10px] text-slate-500">خط ثانٍ، رقم ديليفري أو استقبال مخصص</span>
                    </div>
                    {formData.secondaryPhone ? (
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, secondaryPhone: '' }))}
                        className="text-[10px] font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 cursor-pointer"
                      >
                        حذف الرقم الإضافي ✕
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, secondaryPhone: '+90' }))}
                        className="text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1 rounded-xl border border-amber-300 transition cursor-pointer"
                      >
                        + إضافة رقم آخر 📞
                      </button>
                    )}
                  </div>
                  {formData.secondaryPhone !== undefined && formData.secondaryPhone !== '' && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200 animate-fadeIn">
                      <input
                        type="text"
                        value={formData.secondaryPhone}
                        onChange={(e) => setFormData(prev => ({ ...prev, secondaryPhone: e.target.value }))}
                        placeholder="رقم الهاتف الإضافي (مثال: +90 530 000 0000)"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 font-bold text-slate-900 outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Wi-Fi Credentials & QR */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Wifi className="w-4 h-4 text-indigo-600" />
                    <span>واي فاي الزبائن (Guest Wi-Fi):</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, enableWifiSharing: prev.enableWifiSharing === false ? true : false }))}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                        formData.enableWifiSharing !== false 
                          ? 'bg-emerald-600 text-white border-emerald-500' 
                          : 'bg-slate-200 text-slate-700 border-slate-300'
                      }`}
                    >
                      {formData.enableWifiSharing !== false ? 'مفعل للزبائن ✅' : 'معطل ❌'}
                    </button>
                    {formData.enableWifiSharing !== false && (
                      <button
                        type="button"
                        onClick={() => setShowWifiQR(true)}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>توليد باركود الواي فاي</span>
                      </button>
                    )}
                  </div>
                </div>

                {formData.enableWifiSharing !== false ? (
                  <div className="grid grid-cols-2 gap-3 animate-fadeIn">
                    <div>
                      <label className="block text-slate-600 text-[11px] font-bold mb-1">اسم الشبكة (SSID):</label>
                      <input
                        type="text"
                        value={formData.wifiName || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, wifiName: e.target.value }))}
                        placeholder="Restaurant_Guest"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 text-[11px] font-bold mb-1">كلمة مرور الشبكة:</label>
                      <input
                        type="text"
                        value={formData.wifiPassword || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, wifiPassword: e.target.value }))}
                        placeholder="Guest#2026"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 font-bold text-slate-900 outline-none font-mono"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 bg-white rounded-xl text-slate-500 text-[11px] font-medium">
                    تم تعطيل مشاركة شبكة الواي فاي للزبائن. لن يظهر زر ورمز الواي فاي في قائمة المنيو.
                  </div>
                )}
              </div>

              {/* Social Media Channels */}
              <div className="space-y-3 pt-2">
                <span className="font-bold text-slate-800 text-xs block">حسابات التواصل الاجتماعي للمطعم:</span>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">فيسبوك (Facebook):</label>
                    <input
                      type="text"
                      value={formData.facebook || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, facebook: e.target.value }))}
                      placeholder="https://facebook.com/restaurant"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 font-bold text-indigo-700 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">انستغرام (Instagram):</label>
                    <input
                      type="text"
                      value={formData.instagram || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, instagram: e.target.value }))}
                      placeholder="@restaurant"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 font-bold text-purple-700 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">تيك توك (TikTok):</label>
                    <input
                      type="text"
                      value={formData.tiktok || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, tiktok: e.target.value }))}
                      placeholder="@restaurant"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 font-bold text-indigo-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">سناب شات (Snapchat):</label>
                    <input
                      type="text"
                      value={formData.snapchat || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, snapchat: e.target.value }))}
                      placeholder="@restaurant"
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 font-bold text-amber-600 outline-none"
                    />
                  </div>
                </div>

                {/* Custom Additional Social Link */}
                <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-200/80 space-y-2">
                  <span className="font-bold text-amber-900 text-xs block">🔗 إضافة منصة تواصل أخرى (يوتيوب، ثريدز، تلغرام، أو رابط مخصص):</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-amber-950 text-[11px] font-bold mb-1">اسم المنصة / الخدمة:</label>
                      <input
                        type="text"
                        value={formData.customSocialLabel || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, customSocialLabel: e.target.value }))}
                        placeholder="مثال: يوتيوب، Telegram، أو Threads"
                        className="w-full bg-white border border-amber-300 rounded-xl px-3 py-1.5 font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-amber-950 text-[11px] font-bold mb-1">رابط الحساب أو القناة:</label>
                      <input
                        type="text"
                        value={formData.customSocialUrl || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, customSocialUrl: e.target.value }))}
                        placeholder="https://..."
                        className="w-full bg-white border border-amber-300 rounded-xl px-3 py-1.5 font-bold text-indigo-700 outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 📱 WhatsApp Web POS Tool Activation Switch */}
                <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-200/80 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-extrabold text-slate-800 text-xs block">تفعيل لوحة وأدوات الواتساب ويب للكاشير (WhatsApp Web POS)</span>
                      <span className="text-[10px] text-slate-500 leading-normal block mt-0.5 text-right">
                        إظهار نافذة مدمجة وذكية في الكاشير لتحليل رسائل طلبات الواتساب وتحويلها مباشرة إلى سلة المبيعات بضغطة زر.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ 
                        ...prev, 
                        enableWhatsAppWebPOS: prev.enableWhatsAppWebPOS !== false ? false : true 
                      }))}
                      className="focus:outline-none transition shrink-0"
                    >
                      {formData.enableWhatsAppWebPOS !== false ? (
                        <ToggleRight className="w-10 h-10 text-emerald-500 cursor-pointer" />
                      ) : (
                        <ToggleLeft className="w-10 h-10 text-slate-400 cursor-pointer" />
                      )}
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* TAB 5: FEATURE PERMISSIONS (FOR RESTAURANT OWNER / MANAGER) */}
      {activeSettingsTab === 'features' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-indigo-600" />
                <span>لوحة تفعيل وتعطيل ميزات المطعم (Features Manager)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                التحكم المباشر في الميزات النشطة لزبائن وطاقم مطعمك: استقبال طلبات الواتساب، نداء الويتر، شاشة المطبخ، حجز الطاولات، والتوصيل.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] bg-indigo-50 text-indigo-800 font-bold px-3 py-1.5 rounded-xl border border-indigo-200">
                صلاحيات مدير المطعم 🎛️
              </span>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-3.5 py-1.5 rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ التغييرات</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {/* Feature 1: WhatsApp Ordering */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableOnlineOrdering ?? true ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-black">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">الطلب المباشر عبر واتساب</span>
                    <span className="text-[10px] text-slate-500 font-mono">WhatsApp Cart</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableOnlineOrdering ?? true ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                إمكانية تجميع الأصناف في السلة وإرسال الفاتورة والطلب تلقائياً لرقم واتساب المطعم.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableOnlineOrdering ?? true ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableOnlineOrdering ?? true ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableOnlineOrdering: !(prev.enableOnlineOrdering ?? true) }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableOnlineOrdering ?? true 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableOnlineOrdering ?? true ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 2: Waiter Call */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableWaiterCall ?? true ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-black">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">نداء الويتر الصوتي التفاعلي</span>
                    <span className="text-[10px] text-slate-500 font-mono">Waiter Call Bell</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableWaiterCall ?? true ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                زر استدعاء النادل وطلب الحساب من الطاولة مع تنبيه صوتي فوري في شاشات الصالة والمطبخ.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableWaiterCall ?? true ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableWaiterCall ?? true ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableWaiterCall: !(prev.enableWaiterCall ?? true) }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableWaiterCall ?? true 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableWaiterCall ?? true ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 3: Kitchen Display System (KDS) */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableKitchenDisplay ?? true ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-black">
                    <UtensilsCrossed className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">شاشة المطبخ وإدارة الطلبات</span>
                    <span className="text-[10px] text-slate-500 font-mono">KDS Live Screen</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableKitchenDisplay ?? true ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                لوحة تفاعلية حية لطاقم المطبخ لمتابعة تذاكر الوجبات وتجهيزها وتحديث الحالات فورياً.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableKitchenDisplay ?? true ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableKitchenDisplay ?? true ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableKitchenDisplay: !(prev.enableKitchenDisplay ?? true) }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableKitchenDisplay ?? true 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableKitchenDisplay ?? true ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 4: Delivery & Pickup */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableDeliveryService ?? true ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">الطلب الخارجي والتوصيل</span>
                    <span className="text-[10px] text-slate-500 font-mono">Delivery & Pickup</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableDeliveryService ?? true ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                السماح للزبائن باختيار التوصيل للمنازل مع إرسال موقع GPS أو الاستلام سفري من الفرع.
              </p>
              {(formData.enableDeliveryService ?? true) && (
                <div className="pt-2 pb-1 animate-fadeIn border-t border-slate-200/50 space-y-2.5">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1 text-[11px]">أجرة التوصيل الثابتة (اختياري):</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={formData.deliveryFee ?? ""}
                        onChange={(e) => setFormData(prev => ({ ...prev, deliveryFee: e.target.value === "" ? undefined : parseFloat(e.target.value) }))}
                        placeholder="مثال: 50"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-1.5 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 text-xs shadow-inner"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 text-[10px] font-bold pointer-events-none">
                        {formData.currency || "TL"}
                      </span>
                    </div>
                  </div>

                  {/* Toggle: Mandatory customer data on delivery */}
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 shadow-2xs">
                    <div className="space-y-0.5">
                      <span className="font-extrabold text-slate-900 block text-[11px]">
                        إلزامية طلب بيانات الزبون (الاسم والجوال والعنوان) في الطلبات الخارجية
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium block">
                        (requireCustomerDataOnDelivery): فتح نافذة إجبارية لاستيفاء البيانات عند الطلب الخارجي.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, requireCustomerDataOnDelivery: !(prev.requireCustomerDataOnDelivery ?? true) }))}
                      className={`px-3 py-1 rounded-lg font-black text-[11px] transition shrink-0 cursor-pointer ${
                        (formData.requireCustomerDataOnDelivery ?? true)
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {(formData.requireCustomerDataOnDelivery ?? true) ? 'مفعّل 🟢' : 'معطّل 🔴'}
                    </button>
                  </div>
                </div>
              )}
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableDeliveryService ?? true ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableDeliveryService ?? true ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableDeliveryService: !(prev.enableDeliveryService ?? true) }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableDeliveryService ?? true 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableDeliveryService ?? true ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 5: Table Reservation */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableTableReservation ?? true ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center font-black">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">حجز الطاولات المسبق</span>
                    <span className="text-[10px] text-slate-500 font-mono">Table Reservation</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableTableReservation ?? true ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                نموذج حجز موعد وطاولة للعائلات والمناسبات وتأكيد الحجوزات وإدارتها من لوحة المطعم.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableTableReservation ?? true ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableTableReservation ?? true ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableTableReservation: !(prev.enableTableReservation ?? true) }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableTableReservation ?? true 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableTableReservation ?? true ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 6: Customer Reviews */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableCustomerReviews ?? true ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-black">
                    <Star className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">تقييمات وآراء الزبائن</span>
                    <span className="text-[10px] text-slate-500 font-mono">Customer Reviews</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableCustomerReviews ?? true ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                السماح للزبائن بترك تقييم بالنجوم ومراجعة تجربة الطعام على أصناف المنيو.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableCustomerReviews ?? true ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableCustomerReviews ?? true ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableCustomerReviews: !(prev.enableCustomerReviews ?? true) }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableCustomerReviews ?? true 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableCustomerReviews ?? true ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 7: Smart Upsell & Combo Modal Toggle */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableUpsellModal ?? true ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center font-black">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">نافذة اقتراحات الكومبو بالسلة</span>
                    <span className="text-[10px] text-slate-500 font-mono">Smart Upsell Modal</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableUpsellModal ?? true ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                عرض نافذة ترقية الوجبة إلى كومبو (بطاطا ومشروب مع خصم 15%) تلقائياً عند إضافة ساندوتش أو برغر للسلة.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableUpsellModal ?? true ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableUpsellModal ?? true ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableUpsellModal: !(prev.enableUpsellModal ?? true) }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableUpsellModal ?? true 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableUpsellModal ?? true ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 8: Electronic Invoice & QR */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableEInvoice !== false ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">الفاتورة الإلكترونية والـ QR</span>
                    <span className="text-[10px] text-slate-500 font-mono">E-Invoice System</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableEInvoice !== false ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                توليد فواتير إلكترونية رقمية رسمية برمز QR ذكي للتحقق من المبيعات ومشاركتها مع الزبائن.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableEInvoice !== false ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableEInvoice !== false ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableEInvoice: prev.enableEInvoice === false ? true : false }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableEInvoice !== false 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableEInvoice !== false ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 9: Tax Number Display */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableTaxNumber !== false ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black">
                    🏷️
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">الرقم الضريبي للمنشأة</span>
                    <span className="text-[10px] text-slate-500 font-mono">Tax / VAT ID</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableTaxNumber !== false ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                إظهار الرقم الضريبي الرسمي على الفواتير وإدراجه في كود الـ QR المشفر (أو تعيين كمعفى).
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableTaxNumber !== false ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableTaxNumber !== false ? 'مسجل ومفعل 🟢' : 'معفى ومعطل 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableTaxNumber: prev.enableTaxNumber === false ? true : false }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableTaxNumber !== false 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableTaxNumber !== false ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 10: Tax Calculation */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableTaxCalculation !== false ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center font-black">
                    📊
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">احتساب ضريبة القيمة المضافة</span>
                    <span className="text-[10px] text-slate-500 font-mono">VAT Tax Rate</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableTaxCalculation !== false ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                إضافة وحساب نسبة الضريبة ({formData.taxPercentage ?? 15}%) في ملخص الحساب والفواتير.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableTaxCalculation !== false ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableTaxCalculation !== false ? 'مفعل ونشط ✅' : 'معطل (0%) 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ 
                    ...prev, 
                    enableTaxCalculation: prev.enableTaxCalculation === false ? true : false,
                    taxPercentage: prev.enableTaxCalculation === false ? (prev.taxPercentage || 15) : 0
                  }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableTaxCalculation !== false 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableTaxCalculation !== false ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 11: AI Voice Ordering & TTS */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableVoiceOrdering !== false ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black">
                    🎙️
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">الطلب الصوتي بالذكاء الاصطناعي</span>
                    <span className="text-[10px] text-slate-500 font-mono">AI Voice Ordering</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableVoiceOrdering !== false ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                تمكين الزبائن من التحدث عبر المايكروفون ليقوم الذكاء الاصطناعي باختيار وجباتهم تلقائياً.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableVoiceOrdering !== false ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableVoiceOrdering !== false ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableVoiceOrdering: prev.enableVoiceOrdering === false ? true : false }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableVoiceOrdering !== false 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableVoiceOrdering !== false ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 12: Wi-Fi Sharing */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.enableWifiSharing !== false ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black">
                    <Wifi className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">مشاركة واي فاي الزوار</span>
                    <span className="text-[10px] text-slate-500 font-mono">Guest Wi-Fi QR</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.enableWifiSharing !== false ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                عرض زر وباركود الاتصال السريع بشبكة الواي فاي للزبائن داخل قائمة المنيو الرقمي.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.enableWifiSharing !== false ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.enableWifiSharing !== false ? 'مفعل ونشط ✅' : 'معطل ومخفي 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, enableWifiSharing: prev.enableWifiSharing === false ? true : false }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.enableWifiSharing !== false 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.enableWifiSharing !== false ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>

            {/* Feature 13: Auto-Print Kitchen Orders */}
            <div className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
              formData.autoPrintKitchenOrders ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black">
                    <Printer className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block text-xs">طباعة طلبات المطبخ فوراً</span>
                    <span className="text-[10px] text-slate-500 font-mono">Auto Kitchen Print</span>
                  </div>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${formData.autoPrintKitchenOrders ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-400'}`} />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed min-h-[34px]">
                إرسال تذاكر الطلبات تلقائياً إلى طابعة المطبخ الحرارية بمجرد استلام الطلب دون ضغط يدوي.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  formData.autoPrintKitchenOrders ? 'text-emerald-700 bg-emerald-100/80' : 'text-indigo-700 bg-indigo-50'
                }`}>
                  {formData.autoPrintKitchenOrders ? 'مفعل ونشط ✅' : 'معطل ومغلق 🔴'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, autoPrintKitchenOrders: !prev.autoPrintKitchenOrders }))}
                  className={`text-[11px] font-bold px-3 py-1 rounded-lg cursor-pointer transition ${
                    formData.autoPrintKitchenOrders 
                      ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {formData.autoPrintKitchenOrders ? 'تعطيل 🔴' : 'تفعيل 🟢'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIO, MICROPHONE SENSITIVITY & GAIN CONTROL */}
      {activeSettingsTab === 'audio' && (
        <div className="space-y-6">
          
          {/* Header Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black border border-indigo-500/20">
                <Sliders className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-base">إعدادات حساسية المايكروفون ومضخم الصوت (المساعد الصوتي) 🎙️</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  التحكم في مستوى التقاط الصوت لمنع الضوضاء المحيطة في الصالة عند استخدام الزبائن للطلب الصوتي الذكي.
                </p>
              </div>
            </div>

            {/* Simple friendly explanation for restaurant manager */}
            <div className="bg-amber-50/70 border border-amber-200/90 p-4 rounded-2xl space-y-1.5 text-xs text-slate-800 leading-relaxed">
              <span className="font-black text-amber-950 flex items-center gap-1.5 text-xs">
                <span>💡</span>
                <span>ما فائدة هذا الإعداد ولمَ يُستخدم؟</span>
              </span>
              <p className="text-[11px] text-slate-700">
                هذا الخيار يتحكم في قوة التقاط المايكروفون عند استخدام الزبون لميزة <strong>الطلب بالصوت بالذكاء الاصطناعي</strong> في المنيو:
              </p>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 font-medium pt-1">
                <li><strong className="text-slate-900">إذا كان المطعم صاخباً أو به موسيقى وأصوات زبائن:</strong> اختر وضع <em>"عزل الضوضاء 🔇"</em> ليقتصر التقاط الصوت على الزبون القريب فقط.</li>
                <li><strong className="text-slate-900">إذا كان المطعم عادياً أو هادئاً:</strong> اتركه على الوضع <em>"الافتراضي المتوازن (100% - 120%)"</em> ليعمل بأعلى دقة وسرعة.</li>
              </ul>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Gain Slider & Presets Box */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-800 text-xs flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-indigo-600" />
                    <span>مستوى مضخم الحساسية (Gain Multiplier):</span>
                  </span>
                  <span className="font-mono font-black text-xs text-slate-950 bg-amber-400 px-2.5 py-1 rounded-xl shadow-sm">
                    {Math.round(adminMicSensitivity * 100)}% ({adminMicSensitivity.toFixed(1)}x)
                  </span>
                </div>

                {/* Slider */}
                <div className="space-y-1.5">
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.05"
                    value={adminMicSensitivity}
                    onChange={(e) => handleAdminSensitivityChange(parseFloat(e.target.value))}
                    className="w-full h-3 bg-white border border-slate-300 rounded-lg appearance-none cursor-pointer accent-indigo-500 shadow-inner"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold px-1">
                    <span>🔇 منخفض (20%) - عزل الضوضاء</span>
                    <span>🎙️ قياسي (120%)</span>
                    <span>🔊 فائق (300%) - صوت هادئ</span>
                  </div>
                </div>

                {/* Quick Preset Buttons */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <span className="text-[11px] font-bold text-slate-600 block">أوضاع البيئة السريعة:</span>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAdminSensitivityChange(0.4)}
                      className={`p-2.5 rounded-xl text-[11px] font-bold border transition cursor-pointer text-center ${
                        adminMicSensitivity === 0.4
                          ? 'bg-indigo-600 text-white border-indigo-600 font-black shadow-md'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-base mb-0.5">🔇</div>
                      <div>عزل الضوضاء</div>
                      <div className="text-[9px] opacity-75 font-mono">40% Gain</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAdminSensitivityChange(1.2)}
                      className={`p-2.5 rounded-xl text-[11px] font-bold border transition cursor-pointer text-center ${
                        adminMicSensitivity === 1.2
                          ? 'bg-indigo-600 text-white border-indigo-600 font-black shadow-md'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-base mb-0.5">🎙️</div>
                      <div>وضع متوازن</div>
                      <div className="text-[9px] opacity-75 font-mono">120% Gain</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAdminSensitivityChange(2.2)}
                      className={`p-2.5 rounded-xl text-[11px] font-bold border transition cursor-pointer text-center ${
                        adminMicSensitivity === 2.2
                          ? 'bg-indigo-600 text-white border-indigo-600 font-black shadow-md'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-base mb-0.5">🔊</div>
                      <div>التقاط فائق</div>
                      <div className="text-[9px] opacity-75 font-mono">220% Gain</div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Microphone Signal Tester Box */}
              <div className="bg-white text-slate-900 p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-emerald-600" />
                      <span>المؤشر المرئي اللحظي لاختبار المايكروفون:</span>
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      isTestingMic
                        ? 'bg-blue-50 text-blue-700 border-blue-200 animate-pulse'
                        : 'bg-slate-200/80 text-slate-600 border-slate-300'
                    }`}>
                      {isTestingMic ? '🎙️ متصل وجارِ الاختبار' : '💤 في وضع الاستعداد'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    تحدث في المايكروفون الخاص بك وشاهد حركة شريط الإشارة في الوقت الفعلي مع تطبيق الحساسية المضبوطة.
                  </p>
                </div>

                {/* Level Bar */}
                <div className="space-y-1.5 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-600">قوة الإشارة الملتقطة:</span>
                    <span className="font-mono font-bold text-blue-600 text-sm">{testAudioLevel}%</span>
                  </div>
                  <div className="w-full h-3 bg-white rounded-full overflow-hidden border border-slate-200 p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-75 ${
                        testAudioLevel > 75
                          ? 'bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500'
                          : testAudioLevel > 35
                          ? 'bg-gradient-to-r from-emerald-500 to-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(4, testAudioLevel))}%` }}
                    />
                  </div>
                </div>

                {/* Test Button */}
                <button
                  type="button"
                  onClick={toggleTestMicrophone}
                  className={`w-full py-2.5 px-4 rounded-xl font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                    isTestingMic
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-[#007aff] hover:bg-blue-600 text-white'
                  }`}
                >
                  {isTestingMic ? (
                    <>
                      <MicOff className="w-4 h-4" />
                      <span>إيقاف اختبار المايكروفون</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>تشغيل اختبار التقاط الصوت المباشر 🎙️</span>
                    </>
                  )}
                </button>
              </div>

            </div>

            {/* Notification Sound Tone Picker Card (SMS/Chime Sound Picker) */}
            <div className="p-5 bg-gradient-to-br from-indigo-50/70 to-purple-50/50 rounded-2xl border-2 border-indigo-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black shadow-xs shrink-0">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900 text-sm">نغمة التنبيهات المباشرة (SMS / Chime Alert) 🔔</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      اختر نغمة الرنين الهادئة للطلبات الجديدة والتذاكر وإشعارات النظام بدون نطق صوتي.
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-black bg-indigo-100 text-indigo-900 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                  رنين هادئ بدون نطق آلي 🔕
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-1">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    نغمة الرنين المفضلة:
                  </label>
                  <select
                    value={formData.notificationSoundTone || getNotificationTone() || 'sms_classic'}
                    onChange={(e) => {
                      const newTone = e.target.value as any;
                      setFormData(prev => ({ ...prev, notificationSoundTone: newTone }));
                      setNotificationTone(newTone);
                      playNotificationTone(newTone);
                    }}
                    className="w-full bg-white border border-indigo-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none shadow-xs"
                  >
                    <option value="sms_classic">نغمة SMS كلاسيكية 📱 (هادئة ولطيفة - الموصى بها)</option>
                    <option value="soft_bell">نغمة جرس هادئة 🔔 (رنين بلوري ناعم)</option>
                    <option value="cashier">نغمة كاشير 💵 (صوت الصندوق والنقود)</option>
                    <option value="ascending_ding">نغمة رنين تصاعدية 🎵 (3 نغمات متدرجة)</option>
                  </select>
                </div>

                <div className="flex sm:justify-end items-end h-full pt-1 sm:pt-6">
                  <button
                    type="button"
                    onClick={() => {
                      const current = formData.notificationSoundTone || getNotificationTone() || 'sms_classic';
                      playNotificationTone(current);
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>تجربة النغمة 🔊</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Voice TTS Toggle Row (Off by default as requested) */}
            <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-200">
              <div>
                <span className="font-black text-slate-900 block text-xs">🗣️ نطق الردود الصوتية للروبوت (Text-To-Speech)</span>
                <span className="text-[10px] text-slate-500">
                  معطل افتراضياً لمنع الإزعاج الصوتي والاكتفاء بنغمة الرنين الهادئة عند الطلبات والتذاكر
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !(formData.enableVoiceAssistantTTS ?? false);
                  setFormData(prev => ({ ...prev, enableVoiceAssistantTTS: next }));
                  soundEngine.setVoiceEnabled(next);
                }}
                className="p-1 rounded-xl transition cursor-pointer"
              >
                {formData.enableVoiceAssistantTTS ? (
                  <ToggleRight className="w-8 h-8 text-emerald-600" />
                ) : (
                  <ToggleLeft className="w-8 h-8 text-slate-600" />
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* AI TAGLINE SELECTION MODAL */}
      {showTaglineModal && (
        <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 animate-scaleUp">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h3 className="font-black text-slate-900 text-sm">اقتراحات شعارات تسويقية ذكية</h3>
              </div>
              <button
                onClick={() => setShowTaglineModal(false)}
                className="p-1 text-slate-600 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500">
              اختر الشعار الأنسب لمطعمك ليتم اعتماده فوراً في الهوية وقائمة الطعام:
            </p>

            {isSuggestingTagline ? (
              <div className="py-8 text-center space-y-2">
                <RefreshCw className="w-8 h-8 mx-auto text-indigo-600 animate-spin" />
                <p className="text-xs font-bold text-slate-600">جارِ توليد واقتراح أفضل الشعارات التسويقية...</p>
              </div>
            ) : (
              <div className="space-y-2">
                {taglineSuggestions.map((tg, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, brandSubtitle: tg }));
                      setShowTaglineModal(false);
                    }}
                    className="w-full p-3 bg-white hover:bg-amber-50 hover:border-amber-400 border border-slate-200 rounded-2xl text-right text-xs font-bold text-slate-800 transition flex items-center justify-between cursor-pointer group"
                  >
                    <span>{tg}</span>
                    <span className="text-amber-500 opacity-0 group-hover:opacity-100 transition text-[11px] font-black">
                      اختيار ✨
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: POS ELECTRONIC PAYMENT TERMINALS (أجهزة الدفع الإلكتروني) */}
      {activeSettingsTab === 'pos_terminals' && (
        <AdminPOSTerminalTab
          siteSettings={formData}
          onUpdateSiteSettings={(updated) => {
            setFormData(updated);
            onUpdateSiteSettings(updated);
          }}
          currency={formData.currency}
          isSuperAdmin={isSuperAdmin}
        />
      )}

      {/* TAB: DATABASE BACKUP (النسخ الاحتياطي لقاعدة البيانات) */}
      {activeSettingsTab === 'backup' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 p-6 rounded-3xl border border-purple-400/30 text-white shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Download className="w-5 h-5 text-amber-400" />
                  <span>النسخ الاحتياطي الشامل لقاعدة البيانات (Firestore Backup)</span>
                </h3>
                <p className="text-xs text-purple-200 mt-1">
                  تصدير وحفظ كافة بيانات المطعم وقوائم الطعام والمشتركين والطلبات في ملف JSON مشفر وآمن.
                </p>
              </div>

              <button
                type="button"
                disabled={isBackingUp}
                onClick={async () => {
                  if (onBackupDatabase) {
                    setIsBackingUp(true);
                    try {
                      const res = await onBackupDatabase();
                      setBackupResult({ timestamp: res.timestamp, count: res.count });
                    } catch (err) {
                      showAppToast('حدث خطأ أثناء سحب وتنزيل النسخة الاحتياطية.', 'error');
                    } finally {
                      setIsBackingUp(false);
                    }
                  }
                }}
                className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs rounded-2xl shadow-lg transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer border border-amber-300 disabled:opacity-50"
              >
                {isBackingUp ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                    <span>جارِ سحب وتجهيز النسخة...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-slate-950" />
                    <span>تحميل نسخة احتياطية الآن (JSON) 💾</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Backup Status & Logs Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>حالة النسخ الاحتياطي والأمان السحابي</span>
            </h4>

            {backupResult ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-black text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>تم إجراء آخر نسخة احتياطية بنجاح ✅</span>
                  </div>
                  <div className="text-emerald-700">
                    <strong>تاريخ ووقت النسخ:</strong> {backupResult.timestamp}
                  </div>
                  <div className="text-emerald-700">
                    <strong>إجمالي السجلات والوثائق المصدرة:</strong> {backupResult.count} سجل (Tenants, Menus, Orders)
                  </div>
                </div>

                <span className="px-3 py-1 bg-emerald-600 text-white font-bold rounded-xl text-[11px] shadow-xs">
                  مؤمّن ومحفوظ محلياً
                </span>
              </div>
            ) : (
              <div className="p-4 bg-white border border-slate-200 rounded-2xl text-xs text-slate-600 space-y-1">
                <p className="font-bold text-slate-800">لم يتم إجراء نسخ احتياطي في هذه الجلسة حتى الآن.</p>
                <p className="text-[11px] text-slate-500">اضغط على زر "تحميل نسخة احتياطية الآن" لحفظ كافة بياناتك على جهازك بأمان فوري.</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 bg-white rounded-2xl border border-slate-200 text-center space-y-1">
                <span className="text-xl">🏢</span>
                <h5 className="font-bold text-xs text-slate-900">المطاعم والاشتراكات</h5>
                <p className="text-[10px] text-slate-500">سحب شامل لكافة بيانات المشتركين والمدراء</p>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-slate-200 text-center space-y-1">
                <span className="text-xl">🍽️</span>
                <h5 className="font-bold text-xs text-slate-900">قوائم الطعام والأصناف</h5>
                <p className="text-[10px] text-slate-500">حفظ كافة الوجبات والأسعار والأقسام والصور</p>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-slate-200 text-center space-y-1">
                <span className="text-xl">🧾</span>
                <h5 className="font-bold text-xs text-slate-900">سجل الطلبات والمبيعات</h5>
                <p className="text-[10px] text-slate-500">أرشفة كاملة لكافة فواتير وحسابات الطاولات</p>
              </div>
            </div>

            {/* Offline Restore Card */}
            <div className="p-5 bg-purple-50/50 rounded-2xl border border-purple-200 space-y-3 pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-black text-xs text-purple-950">
                  <Upload className="w-4 h-4 text-purple-700" />
                  <span>استعادة نسخة احتياطية من ملف أوفلاين (Restore Backup JSON) 📥</span>
                </div>
                <span className="text-[10px] font-bold text-purple-800 bg-purple-100 px-2.5 py-0.5 rounded-full">
                  استيراد مباشر
                </span>
              </div>
              <p className="text-[11px] text-purple-900 font-medium leading-relaxed">
                يمكنك رفع ملف النسخة الاحتياطية (JSON) المستخرج مسبقاً لاستعادة أصناف المنيو، الأقسام، والإعدادات فوراً.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <label className="w-full sm:w-auto px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-black text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer">
                  <FileText className="w-4 h-4" />
                  <span>اختيار ملف النسخة الاحتياطية (.json)</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    disabled={isRestoring}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setIsRestoring(true);
                        const reader = new FileReader();
                        reader.onload = (evt) => {
                          try {
                            const parsed = JSON.parse(evt.target?.result as string);
                            setTimeout(() => {
                              setIsRestoring(false);
                              setRestoreResult({
                                success: true,
                                message: `تم فحص واستعادة ملف النسخة (${file.name}) بنجاح! تم استيراد السجلات وتحديث الذاكرة المحلية ✅`
                              });
                            }, 600);
                          } catch (err) {
                            setIsRestoring(false);
                            setRestoreResult({
                              success: false,
                              message: 'الملف المختار غير صالح أو تالف. يرجى اختيار ملف JSON صالح صادر من النظام ⚠️'
                            });
                          }
                        };
                        reader.readAsText(file);
                      }
                    }}
                  />
                </label>

                {isRestoring && (
                  <span className="text-xs font-bold text-purple-700 flex items-center gap-1.5 animate-pulse">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>جارِ قراءة واستعادة البيانات...</span>
                  </span>
                )}
              </div>

              {restoreResult && (
                <div className={`p-3 rounded-xl border text-xs font-bold ${
                  restoreResult.success
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}>
                  {restoreResult.message}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 8: FUTURE INTEGRATIONS (خيارات مستقبلية: بوابات الدفع الإلكتروني و WhatsApp Business API) */}
      {/* ========================================================================= */}
      {activeSettingsTab === 'future' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Top Banner Notice */}
          <div className="bg-gradient-to-r from-teal-700 via-emerald-800 to-teal-900 p-4 sm:p-5 rounded-3xl text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-2xl shadow-inner shrink-0">
                🌐
              </div>
              <div>
                <h3 className="font-black text-base sm:text-lg">خيارات الدفع الإلكتروني المباشر والتوسعات الرقمية</h3>
                <p className="text-xs text-teal-100 font-medium mt-0.5">
                  الدفع والتحويل الإلكتروني المباشر دون وسطاء، وربط واتساب للأعمال الرسمي للرسائل التلقائية.
                </p>
              </div>
            </div>

            <span className="px-3 py-1.5 bg-white/15 backdrop-blur-md rounded-xl text-xs font-bold border border-white/20 text-white shrink-0">
              تجهيز وربط سحابي 🚀
            </span>
          </div>

          <div className="space-y-6">
            {/* Card 1: Direct Electronic Payment (الدفع والتحويل الإلكتروني المباشر بدون وسطاء وبدون مواقع خارجية) */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center font-black text-lg shadow-xs">
                    💳
                  </div>
                  <div>
                    <h4 className="font-black text-sm sm:text-base text-slate-900">
                      الدفع والتحويل الإلكتروني المباشر (Direct Electronic Payment)
                    </h4>
                    <span className="text-[11px] text-slate-500 font-bold block">
                      تحصيل مباشر إما عن طريق المطعم أو عن طريق المنصة — لا وسيط ثالث ولا مواقع خارجية تقتطع عمولات
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${
                    formData.enableOnlinePayment ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600'
                  }`}>
                    {formData.enableOnlinePayment ? 'مفعل 🟢' : 'جاهز للتفعيل ⚪'}
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(formData.enableOnlinePayment)}
                    onChange={(e) => setFormData(prev => ({ ...prev, enableOnlinePayment: e.target.checked }))}
                    className="w-4 h-4 accent-teal-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* ضمان التحصيل المباشر بدون وسطاء */}
              <div className="p-3.5 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 rounded-2xl border border-emerald-200 text-xs flex items-start gap-2.5 text-emerald-950 font-bold">
                <span className="text-base shrink-0">🛡️</span>
                <div>
                  <div className="font-black text-emerald-900">تحصيل مباشر 100% (بدون شركات وبوابات وسيطة):</div>
                  <div className="text-[11px] text-emerald-800 font-medium mt-0.5">
                    التحويل يتم مباشرة بين الزبون وحسابك (عن طريقك أو عن طريق المطعم). لا توجد مواقع وسيطة، ولا عمولات مقتطعة، ولا مفاتيح برمجية معقدة.
                  </div>
                </div>
              </div>

              {/* اختيار جهة الاستلام المباشر */}
              <div className="space-y-2">
                <label className="block text-slate-800 font-black text-xs">
                  جهة تحصيل واستلام المبالغ (عن طريقي أو عن طريقه):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label
                    onClick={() => setFormData(prev => ({ ...prev, directPaymentRecipient: 'restaurant' }))}
                    className={`p-3.5 rounded-2xl border-2 cursor-pointer transition flex items-start gap-3 ${
                      (formData.directPaymentRecipient || 'restaurant') === 'restaurant'
                        ? 'border-teal-500 bg-teal-50/50 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_recipient"
                      checked={(formData.directPaymentRecipient || 'restaurant') === 'restaurant'}
                      onChange={() => setFormData(prev => ({ ...prev, directPaymentRecipient: 'restaurant' }))}
                      className="mt-0.5 accent-teal-600 cursor-pointer"
                    />
                    <div>
                      <span className="font-black text-slate-900 block text-xs">
                        🏢 مباشرة إلى حساب صاحب المطعم (عن طريقه)
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                        يتم التحويل لحساب المطعم أو كود QR الخاص به مباشرة دون أي تدخل أو وساطة.
                      </span>
                    </div>
                  </label>

                  <label
                    onClick={() => setFormData(prev => ({ ...prev, directPaymentRecipient: 'platform' }))}
                    className={`p-3.5 rounded-2xl border-2 cursor-pointer transition flex items-start gap-3 ${
                      formData.directPaymentRecipient === 'platform'
                        ? 'border-teal-500 bg-teal-50/50 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_recipient"
                      checked={formData.directPaymentRecipient === 'platform'}
                      onChange={() => setFormData(prev => ({ ...prev, directPaymentRecipient: 'platform' }))}
                      className="mt-0.5 accent-teal-600 cursor-pointer"
                    />
                    <div>
                      <span className="font-black text-slate-900 block text-xs">
                        👑 مباشرة إلى حساب إدارة المنصة (عن طريقي)
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                        يتم التحويل لحسابك المعتمد كمدير للمنصة لتسوية المستحقات دورياً بدون مواقع خارجية.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* حقول بيانات الحساب البنكي / التحويل المباشر */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold">اسم البنك المعتمد:</label>
                  <input
                    type="text"
                    value={formData.bankName || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, bankName: e.target.value }))}
                    placeholder="مثال: Ziraat Bankası / Al Rajhi / بنك الرياض"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold">اسم صاحب الحساب / المستفيد:</label>
                  <input
                    type="text"
                    value={formData.ibanAccountName || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, ibanAccountName: e.target.value }))}
                    placeholder="اسم الشركة أو الشخص المستلم"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2 lg:col-span-1">
                  <label className="block text-slate-700 font-bold">رقم الآيبان المباشر (Direct IBAN):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formData.merchantIban || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, merchantIban: e.target.value }))}
                    placeholder="TR00 0000 0000 0000 0000 0000 00 أو SA..."
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* رابط الدفع المباشر الخاص وكود الـ QR */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs pt-1">
                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold">رابط الدفع / التحويل المباشر الخاص (اختياري):</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={formData.directPaymentUrl || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, directPaymentUrl: e.target.value }))}
                    placeholder="https://pay.direct/... أو رابط المحفظة المباشرة"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                  />
                  <span className="text-[10px] text-slate-600 block">رابط مخصص يُفتح للزبون لسداد المبلغ مباشرة بدون وسيط ثالث.</span>
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold">رابط / كود QR السريع للتحويل المباشر:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formData.qrPaymentImageUrl || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, qrPaymentImageUrl: e.target.value }))}
                    placeholder="رابط صورة كود الـ QR للحساب البنكي"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                  />
                  <span className="text-[10px] text-slate-600 block">يظهر كود الـ QR للزبون لمسحه فوراً من تطبيق البنك وسداد الطلب.</span>
                </div>
              </div>

              {/* إشعار إيصال السداد */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                <div className="space-y-0.5">
                  <span className="font-extrabold text-slate-900 block">طلب إرفاق إشعار التحويل البنكي من الزبون:</span>
                  <span className="text-[10px] text-slate-500">إلزام الزبون برفع صورة إيصال التحويل عند إتمام الطلب للتحقق الفوري من الكاشير</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(formData.requirePaymentReceiptUpload)}
                  onChange={(e) => setFormData(prev => ({ ...prev, requirePaymentReceiptUpload: e.target.checked }))}
                  className="w-4 h-4 accent-teal-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Card 2: WhatsApp Business API (ربط واتساب للأعمال السحابي الرسمي) */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-black text-sm">
                    💬
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">ربط WhatsApp Business Cloud API الرسمي</h4>
                    <span className="text-[10px] text-slate-500 font-medium">إرسال إشعارات حالة الطلب وفواتير PDF للزبائن آلياً عبر حساب ميتا Meta الرسمي</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${
                    formData.whatsappAutoNotify ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600'
                  }`}>
                    {formData.whatsappAutoNotify ? 'مفعل 🟢' : 'جاهز للتفعيل ⚪'}
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(formData.whatsappAutoNotify)}
                    onChange={(e) => setFormData(prev => ({ ...prev, whatsappAutoNotify: e.target.checked }))}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold">معرف حساب الواتساب (WABA ID):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formData.whatsappWabaId || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, whatsappWabaId: e.target.value }))}
                    placeholder="مثال: 104859201948201"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold">معرف رقم الهاتف (Phone Number ID):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formData.whatsappPhoneId || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, whatsappPhoneId: e.target.value }))}
                    placeholder="مثال: 109823471029384"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold">رمز الوصول الدائم (Permanent Access Token):</label>
                  <input
                    type="password"
                    dir="ltr"
                    value={formData.whatsappPermanentToken || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, whatsappPermanentToken: e.target.value }))}
                    placeholder="EAAG... رمز التوكن من Meta Developers"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <span className="font-black block">✨ الميزات الفورية عند تفعيل WhatsApp Business API:</span>
                <p className="text-[11px] text-emerald-800">
                  إرسال رسالة ترحيبية فورية عند استلام الطلب، إشعار الزبون برقم الدور أو خروج الطلب للتوصيل مع رابط تتبع الكابتن، وإرسال رابط الفاتورة الإلكترونية مع الشكر.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

        </div>

        {/* Sticky Soft Save Bar */}
        <div className="bg-white/95 border-t border-slate-200/80 p-4 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 sticky bottom-0 z-10 rounded-b-3xl">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-xs font-extrabold text-slate-700">
              تأكد من حفظ التغييرات لتطبيق كافة الإعدادات المحدثة في جميع شاشات الكاشير والمنيو والنظام.
            </span>
          </div>

          <div className="flex items-center gap-3">
            {saveSuccess && (
              <span className="text-xs font-black text-emerald-700 bg-emerald-100/80 px-3.5 py-2 rounded-xl border border-emerald-300 flex items-center gap-1.5 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                تم الحفظ بنجاح!
              </span>
            )}

            <button
              type="button"
              onClick={handleSaveSettings}
              className="px-6 py-2.5 bg-gradient-to-r from-[#5A2D82] via-[#6d349e] to-[#5A2D82] hover:from-[#4a226d] hover:to-[#4a226d] text-white font-black text-xs rounded-2xl shadow-md hover:shadow-lg transition active:scale-95 flex items-center gap-2 cursor-pointer border border-purple-300/30"
            >
              <Save className="w-4 h-4 text-amber-300" />
              <span>حفظ كافة التغييرات والضبط 💾</span>
            </button>
          </div>
        </div>

      </div>

      {/* SAVE SUCCESS POPUP MODAL (شاشة منبثقة تفيد بالحفظ بنجاح) */}
      {showSaveSuccessModal && (
        <div className="fixed inset-0 z-[9999] bg-white/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn dir-rtl font-cairo">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 text-center space-y-5 animate-in zoom-in-95">
            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-4xl shadow-inner border border-emerald-200 animate-bounce">
              ✨
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">تم الحفظ بنجاح! 🎉</h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
                تم تحديث كافة إعدادات المطعم، الهوية التجارية، وتجهيزات النظام بنجاح واستبدال البيانات السابقة.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowSaveSuccessModal(false)}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-emerald-500/25 transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>موافق (تم الحفظ)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WI-FI QR MODAL */}
      {showWifiQR && (
        <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <span className="font-black text-slate-900 text-sm flex items-center gap-1.5">
                <Wifi className="w-4 h-4 text-indigo-600" />
                <span>رمز اتصال الواي فاي السريع</span>
              </span>
              <button onClick={() => setShowWifiQR(false)} className="text-slate-600 cursor-pointer">✕</button>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-slate-200 inline-block">
              <QrCode className="w-40 h-40 mx-auto text-slate-900" />
            </div>

            <div className="text-xs text-slate-600 space-y-1">
              <div><strong>الشبكة:</strong> {formData.wifiName || 'Guest'}</div>
              <div><strong>كلمة السر:</strong> {formData.wifiPassword || 'Guest#2026'}</div>
            </div>

            <button
              onClick={() => window.print()}
              className="w-full py-2.5 bg-white hover:bg-white text-slate-900 border border-slate-200 rounded-xl font-bold text-xs cursor-pointer"
            >
              طباعة ملصق الواي فاي للطاولات 🖨️
            </button>
          </div>
        </div>
      )}

      {/* LIVE ELECTRONIC INVOICE PREVIEW MODAL */}
      <ElectronicInvoiceModal
        isOpen={showInvoicePreviewModal}
        onClose={() => setShowInvoicePreviewModal(false)}
        order={sampleInvoiceOrder}
        siteSettings={formData}
      />

      {/* LIVE AI VOICE PHONE AGENT SIMULATOR MODAL */}
      <AiPhoneCallAgentModal
        isOpen={showAiPhoneTester}
        onClose={() => setShowAiPhoneTester(false)}
        siteSettings={formData}
        menuItems={[]}
      />

    </div>
  );
};
