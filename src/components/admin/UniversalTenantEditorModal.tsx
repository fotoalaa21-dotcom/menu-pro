import React, { useState, useEffect } from 'react';
import { SaaSTenant } from '../../types';
import { 
  X, Save, Eye, EyeOff, Link2, Globe, Package, Sparkles, 
  Utensils, Trash2, Info, Image as ImageIcon, Copy, ExternalLink,
  ShieldCheck, Crown, CheckCircle2, AlertTriangle, Smartphone, Store,
  PhoneCall, Coins, Receipt, Printer, Sliders, Settings, Bike, Bell, UtensilsCrossed
} from 'lucide-react';
import { slugifyRestaurantName } from '../../utils/operationalLinks';
import { openSafeExternalUrl } from '../../utils/uiFeedback';

export interface UniversalTenantEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenant: SaaSTenant | { id: number; name: string; [key: string]: any } | null;
  isMasterUser?: boolean;
  allTenants?: SaaSTenant[];
  onSave: (updatedData: {
    name: string;
    ownerName: string;
    username: string;
    password?: string;
    phone: string;
    email: string;
    slug: string;
    customDomain: string;
    subscriptionPlan: string;
    expiryDate: string;
    status: 'active' | 'suspended';
    logoUrl: string;
    headerCoverUrl: string;
    about: string;
    address: string;
    workingHours: string;
    customerWifi: string;
    menuDishes: any[];
    aiPhoneNumber?: string;
    vapiAssistantId?: string;
    enableAiPhoneAgent?: boolean;
    aiPhoneLanguage?: 'ar' | 'tr' | 'en';
    currency?: string;
    taxPercentage?: number;
    enableTaxCalculation?: boolean;
    deliveryFee?: number;
    minOrderAmount?: number;
    enableDineIn?: boolean;
    enableTakeaway?: boolean;
    enableDelivery?: boolean;
    enableWaiterCall?: boolean;
    enableOnlineOrdering?: boolean;
    thermalPrinterIp?: string;
    printerPaperWidth?: '80mm' | '58mm';
  }) => Promise<void> | void;
  onExportTenantPackage?: (tenant: any) => void;
  showNotification?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onRenewSubscription?: () => void;
}

export const UniversalTenantEditorModal: React.FC<UniversalTenantEditorModalProps> = ({
  isOpen,
  onClose,
  tenant,
  isMasterUser = false,
  allTenants = [],
  onSave,
  onExportTenantPackage,
  showNotification,
  onRenewSubscription,
}) => {
  const [activeTab, setActiveTab] = useState<'account' | 'operations' | 'media' | 'menu' | 'about'>('account');
  const [isSaving, setIsSaving] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [slug, setSlug] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [subscriptionPlan, setSubscriptionPlan] = useState('الباقة الاحترافية Pro');
  const [expiryDate, setExpiryDate] = useState('');
  const [status, setStatus] = useState<'active' | 'suspended'>('active');
  const [logoUrl, setLogoUrl] = useState('');
  const [headerCoverUrl, setHeaderCoverUrl] = useState('');
  const [about, setAbout] = useState('');
  const [address, setAddress] = useState('');
  const [workingHours, setWorkingHours] = useState('');
  const [customerWifi, setCustomerWifi] = useState('');
  const [menuDishes, setMenuDishes] = useState<any[]>([]);

  // AI Voice Phone Agent States
  const [aiPhoneNumber, setAiPhoneNumber] = useState('+90 212 111 00 00');
  const [vapiAssistantId, setVapiAssistantId] = useState('asst_menupro_agent');
  const [enableAiPhoneAgent, setEnableAiPhoneAgent] = useState(true);
  const [aiPhoneLanguage, setAiPhoneLanguage] = useState<'ar' | 'tr' | 'en'>('ar');

  // Operations, Currency, Taxes & Hardware States
  const [currency, setCurrency] = useState('₺');
  const [taxPercentage, setTaxPercentage] = useState<number>(10);
  const [enableTaxCalculation, setEnableTaxCalculation] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState<number>(20);
  const [minOrderAmount, setMinOrderAmount] = useState<number>(0);
  const [enableDineIn, setEnableDineIn] = useState(true);
  const [enableTakeaway, setEnableTakeaway] = useState(true);
  const [enableDelivery, setEnableDelivery] = useState(true);
  const [enableWaiterCall, setEnableWaiterCall] = useState(true);
  const [enableOnlineOrdering, setEnableOnlineOrdering] = useState(true);
  const [thermalPrinterIp, setThermalPrinterIp] = useState('');
  const [printerPaperWidth, setPrinterPaperWidth] = useState<'80mm' | '58mm'>('80mm');

  // AI Dish Creator fields
  const [aiDishName, setAiDishName] = useState('');
  const [aiDishPrice, setAiDishPrice] = useState('');
  const [aiDishCategory, setAiDishCategory] = useState('وجبات رئيسية');
  const [aiDishDesc, setAiDishDesc] = useState('');
  const [aiDishImage, setAiDishImage] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);

  useEffect(() => {
    if (tenant) {
      const t = tenant as any;
      setName(t.name || t.restaurantName || '');
      setOwnerName(
        t.ownerName ||
          (typeof t.subtitle === 'string' && t.subtitle.startsWith('إدارة:')
            ? t.subtitle.replace(/^إدارة:\s*/, '').trim()
            : '') ||
          ''
      );
      setUsername(t.username || t.slug || '');
      setPassword(t.password || t.pin || '');
      setPhone(t.phone || t.whatsapp || '');
      setEmail(t.email || '');
      
      const initialSlug = t.slug || slugifyRestaurantName(t.name || '', `store-${t.id}`);
      setSlug(initialSlug);
      setCustomDomain(t.customDomain || '');
      setSubscriptionPlan(t.plan || t.subscriptionPlan || 'الباقة الاحترافية Pro');
      setExpiryDate(t.expiry || t.subscriptionEndDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
      setStatus(t.status === 'suspended' ? 'suspended' : 'active');
      setLogoUrl(t.logoUrl || t.logo || '');
      setHeaderCoverUrl(t.headerCoverUrl || t.banner || t.bannerUrl || '');
      setAbout(t.about || t.aboutText || '');
      setAddress(t.address || '');
      setWorkingHours(t.workingHours || t.hours || 'يومياً من 11:00 صباحاً حتى 01:00 ليلاً');
      setCustomerWifi(t.customerWifi || t.wifiPassword || '');
      setAiPhoneNumber(t.aiPhoneNumber || '+90 212 111 00 00');
      setVapiAssistantId(t.vapiAssistantId || 'asst_menupro_agent');
      setEnableAiPhoneAgent(t.enableAiPhoneAgent !== false);
      setAiPhoneLanguage(t.aiPhoneLanguage || 'ar');

      // Operations, Currency, Taxes & Hardware
      setCurrency(t.currency || '₺');
      setTaxPercentage(t.taxPercentage !== undefined ? t.taxPercentage : 10);
      setEnableTaxCalculation(t.enableTaxCalculation === true);
      setDeliveryFee(t.deliveryFee !== undefined ? t.deliveryFee : 20);
      setMinOrderAmount(t.minOrderAmount !== undefined ? t.minOrderAmount : 0);
      setEnableDineIn(t.enableDineIn !== false);
      setEnableTakeaway(t.enableTakeaway !== false);
      setEnableDelivery(t.enableDelivery !== false);
      setEnableWaiterCall(t.enableWaiterCall !== false);
      setEnableOnlineOrdering(t.enableOnlineOrdering !== false);
      setThermalPrinterIp(t.thermalPrinterIp || '');
      setPrinterPaperWidth(t.printerPaperWidth || '80mm');
      
      const dishes = t.menuDishes || t.customDishes || [
        { id: 'dish-1', name: 'شاورما لحم عربي دبل', price: '280 TL', category: 'وجبات رئيسية', desc: 'شاورما لحم بلدي طازج مع صوص الطحينة والثوم والبطاطس', image: 'https://images.unsplash.com/photo-1561651823-34feb02250e4?auto=format&fit=crop&w=400&q=80' },
        { id: 'dish-2', name: 'برغر كلاسيك مشوي', price: '320 TL', category: 'وجبات رئيسية', desc: 'برغر لحم أنجوس مشوي على اللهب مع جبن الشيدر وصوص خاص', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=400&q=80' },
        { id: 'dish-3', name: 'بطاطس مقرمشة بالجبن', price: '120 TL', category: 'مقبلات وسلطات', desc: 'أصابع بطاطس مقلية ذهبية مع صوص الجبن الذائب', image: 'https://images.unsplash.com/photo-1576107232684-1279f3908594?auto=format&fit=crop&w=400&q=80' },
        { id: 'dish-4', name: 'عصير برتقال طبيعي', price: '90 TL', category: 'مشروبات وعصائر', desc: 'عصير برتقال فريش معصور طازج بدون سكر مضاف', image: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=400&q=80' }
      ];
      setMenuDishes(dishes);
    }
  }, [tenant]);

  if (!isOpen || !tenant) return null;

  const handleNotify = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (showNotification) {
      showNotification(msg, type);
    }
  };

  const handleGenerateSlugFromName = () => {
    const cleaned = (name || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setSlug(cleaned || slugifyRestaurantName(name || tenant.name, `store-${tenant.id}`));
  };

  const handleAiGenerateDish = async () => {
    if (!aiDishName.trim()) {
      handleNotify('⚠️ يرجى كتابة اسم الطبق أولاً ليقوم الذكاء الاصطناعي بصياغته!', 'error');
      return;
    }
    setIsAiGenerating(true);
    try {
      await new Promise(r => setTimeout(r, 600));
      setAiDishDesc(`طبق ${aiDishName} المحضر طازجاً يومياً بأجود المكونات والبهارات الخاصة، يقدم مع البطاطس المقرمشة والصوص المميز.`);
      setAiDishImage('https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80');
      handleNotify('✨ تم توليد الوصف والصورة المقترحة بالذكاء الاصطناعي!', 'success');
    } catch {
      handleNotify('❌ حدث خطأ أثناء التوليد', 'error');
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleAddDish = () => {
    if (!aiDishName.trim() || !aiDishPrice.trim()) {
      handleNotify('⚠️ يرجى إدخال اسم الطبق والسعر بالليرة!', 'error');
      return;
    }
    const formattedPrice = aiDishPrice.trim().includes('₺') || aiDishPrice.trim().includes('TL') 
      ? aiDishPrice.trim() 
      : `${aiDishPrice.trim()} TL`;
      
    const newDish = {
      id: `dish-${Date.now()}`,
      name: aiDishName.trim(),
      price: formattedPrice,
      category: aiDishCategory,
      desc: aiDishDesc.trim() || 'طبق مميز ولذيذ محضر طازجاً',
      image: aiDishImage || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
    };
    
    setMenuDishes([newDish, ...menuDishes]);
    setAiDishName('');
    setAiDishPrice('');
    setAiDishDesc('');
    setAiDishImage('');
    handleNotify('✅ تم إضافة الطبق الجديد للقائمة بالليرة التركية!', 'success');
  };

  const handleDeleteDish = (index: number) => {
    setMenuDishes(prev => prev.filter((_, i) => i !== index));
    handleNotify('🗑️ تم حذف الطبق من القائمة', 'info');
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      await onSave({
        name,
        ownerName,
        username,
        password,
        phone,
        email,
        slug,
        customDomain,
        subscriptionPlan,
        expiryDate,
        status,
        logoUrl,
        headerCoverUrl,
        about,
        address,
        workingHours,
        customerWifi,
        menuDishes,
        aiPhoneNumber,
        vapiAssistantId,
        enableAiPhoneAgent,
        aiPhoneLanguage,
        currency,
        taxPercentage,
        enableTaxCalculation,
        deliveryFee,
        minOrderAmount,
        enableDineIn,
        enableTakeaway,
        enableDelivery,
        enableWaiterCall,
        enableOnlineOrdering,
        thermalPrinterIp,
        printerPaperWidth,
      });
      handleNotify('💾 تم حفظ وتحديث بيانات المطعم بنجاح!', 'success');
      onClose();
    } catch (err: any) {
      handleNotify('❌ تعذر الحفظ: ' + (err.message || 'حدث خطأ'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Subscription calculation
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = expiryDate ? new Date(expiryDate) : null;
  const daysRemaining = exp && !isNaN(exp.getTime()) ? Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : 0;
  const isExpired = daysRemaining < 0;

  return (
    <div className="fixed inset-0 z-[9999] bg-white/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn text-right dir-rtl">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl text-slate-800 space-y-5 my-auto animate-in zoom-in-95">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl font-black shadow-xs ${
              isMasterUser ? 'bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950' : 'bg-indigo-50 text-indigo-600 border border-indigo-200'
            }`}>
              {isMasterUser ? '👑' : '🏪'}
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2 flex-wrap">
                <span>{isMasterUser ? 'لوحة التعديل والتحكم الكاملة كـ Master' : 'تعديل بيانات وإعدادات المطعم'}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-mono font-bold">
                  #{tenant.id}
                </span>
                {isMasterUser && (
                  <span className="text-[10px] bg-purple-100 text-purple-800 font-black px-2 py-0.5 rounded-full border border-purple-200">
                    صلاحية الماستر Super Admin
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 font-bold mt-0.5">
                المطعم المحدد: <span className="text-amber-800 font-extrabold">{name || tenant.name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : 'https://menupro.app';
                const slugForUrl = slug || slugifyRestaurantName(name || tenant.name, `store-${tenant.id}`);
                openSafeExternalUrl(`${origin}/admin?master_tenant=${encodeURIComponent(slugForUrl)}`);
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-xs transition active:scale-95 cursor-pointer shrink-0"
              title="فتح لوحة تحكم المطعم الداخلية الكاملة في تبويب جديد (الكاشير، المطبخ، والتقارير الحية)"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>دخول لوحة تحكم المطعم الداخلية 🔑</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-600 hover:text-slate-700 hover:bg-white rounded-xl transition cursor-pointer"
              title="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Master / Admin Tab Navigation */}
        <div className="flex items-center gap-1.5 p-1.5 bg-white rounded-2xl border border-slate-200 text-xs font-bold overflow-x-auto dir-rtl">
          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'account'
                ? 'bg-white text-slate-900 font-black shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <span>👤 الحساب والاشتراك</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('operations')}
            className={`flex-1 min-w-[150px] py-2 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'operations'
                ? 'bg-white text-slate-900 font-black shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <span>⚙️ التشغيل، الضرائب والعملة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'media'
                ? 'bg-white text-slate-900 font-black shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <span>🖼️ اللوجو والغلاف</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'menu'
                ? 'bg-white text-slate-900 font-black shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <span>🍽️ الأطباق والأسعار TL</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'about'
                ? 'bg-white text-slate-900 font-black shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <span>ℹ️ معلومات وساعات العمل</span>
          </button>
        </div>

        {/* Modal Body Container */}
        <div className="space-y-4 max-h-[64vh] overflow-y-auto pr-1 text-right dir-rtl">
          
          {/* TAB 1: Account, Domain, Credentials, & Subscriptions */}
          {activeTab === 'account' && (
            <div className="space-y-4">
              
              {/* Section 1: Basic Account Info */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <Store className="w-4 h-4 text-amber-600" />
                  <span>👤 بيانات حساب المطعم والمسؤول</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">اسم المطعم / العلامة التجارية:</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold focus:border-amber-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">اسم صاحب المطعم / المسؤول:</label>
                    <input
                      type="text"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold focus:border-amber-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">رقم الهاتف والواتساب:</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold font-mono focus:border-amber-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">البريد الإلكتروني:</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold font-mono focus:border-amber-500 outline-none"
                    />
                  </div>

                  {/* Master-only credentials controls */}
                  {isMasterUser ? (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">اسم المستخدم للدخول (Username):</label>
                        <input
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold font-mono focus:border-amber-500 outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <label className="text-xs font-bold text-slate-700">كلمة السر / رمز PIN:</label>
                          <button
                            type="button"
                            onClick={() => setPassword(Math.floor(100000 + Math.random() * 900000).toString())}
                            className="text-[10px] text-amber-700 hover:text-amber-800 underline font-bold whitespace-nowrap cursor-pointer"
                          >
                            توليد عشوائي 🎲
                          </button>
                        </div>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 font-bold font-mono focus:border-amber-500 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute left-2.5 top-2.5 text-slate-600 hover:text-slate-700 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="md:col-span-2 p-2.5 bg-amber-50/60 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-amber-700" />
                        <span>اسم المستخدم والـ PIN مؤمنان عبر السيرفر المركزي</span>
                      </div>
                      <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-amber-200">
                        {username}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 2: Slug and Custom Domain */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <Link2 className="w-4 h-4 text-amber-600" />
                  <span>🔗 رابط المنيو والدومين المخصص</span>
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="space-y-2 md:col-span-2 bg-white p-3.5 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-amber-600" />
                        <span>رمز المعرف بالرابط (Slug):</span>
                      </label>
                      {isMasterUser && (
                        <button
                          type="button"
                          onClick={handleGenerateSlugFromName}
                          className="text-[11px] text-amber-700 hover:text-amber-800 font-bold underline cursor-pointer"
                        >
                          توليد من اسم المطعم 🪄
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      disabled={!isMasterUser}
                      value={slug}
                      onChange={(e) => {
                        const val = e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                        setSlug(val);
                      }}
                      placeholder="e.g. sultan-burger"
                      className={`w-full border rounded-xl px-3 py-2 text-xs font-bold font-mono outline-none dir-ltr text-left ${
                        isMasterUser ? 'bg-white border-slate-200 text-slate-900 focus:border-amber-500' : 'bg-white border-slate-200 text-slate-600 cursor-not-allowed'
                      }`}
                    />

                    {/* Slug Availability Feedback */}
                    {(() => {
                      const trimmed = slug.trim().toLowerCase();
                      if (!trimmed) {
                        return <p className="text-[11px] text-amber-700">⚠️ يرجى كتابة رمز معرف فريد بالإنجليزية.</p>;
                      }
                      const isTaken = allTenants.some(
                        t => t.id !== tenant.id && (t.slug || '').trim().toLowerCase() === trimmed
                      );
                      if (isTaken) {
                        return (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600">
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                            <span>❌ هذا المعرف محجوز لمطعم آخر</span>
                          </div>
                        );
                      }
                      return (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          <span>✅ المعرف متاح وممتاز للمطعم!</span>
                        </div>
                      );
                    })()}

                    {/* Full URL Display */}
                    {slug.trim() && (
                      <div className="mt-2 p-2 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                        <div className="truncate text-left dir-ltr flex-1">
                          <span className="text-[10px] text-slate-500 block font-sans">الرابط المباشر للمنيو:</span>
                          <span className="block text-xs font-mono text-amber-800 font-bold truncate select-all">
                            {typeof window !== 'undefined' ? window.location.origin : ''}/m/{slug.trim()}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const fullUrl = `${window.location.origin}/m/${slug.trim()}`;
                              navigator.clipboard.writeText(fullUrl);
                              handleNotify('📋 تم نسخ الرابط المباشر للمنيو!', 'success');
                            }}
                            className="p-1.5 bg-white hover:bg-white text-slate-700 rounded-lg text-xs font-bold transition border border-slate-200 cursor-pointer"
                            title="نسخ الرابط"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={`${typeof window !== 'undefined' ? window.location.origin : ''}/m/${slug.trim()}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition cursor-pointer"
                            title="فتح الرابط ↗️"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Custom Domain Section */}
                  <div className="space-y-2 md:col-span-2 p-3.5 bg-white rounded-2xl border border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-amber-600" />
                        <span>الدومين الخاص المستقل (Custom Domain):</span>
                      </label>
                      <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                        {isMasterUser ? 'تحكم الماستر 🔒' : 'ميزة VIP'}
                      </span>
                    </div>

                    <input
                      type="text"
                      disabled={!isMasterUser}
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                      placeholder="e.g. menu.myrestaurant.com"
                      className={`w-full border rounded-xl px-3 py-2 text-xs font-bold font-mono outline-none dir-ltr text-left ${
                        isMasterUser ? 'bg-white border-slate-200 text-slate-900 focus:border-amber-500' : 'bg-white border-slate-200 text-slate-600 cursor-not-allowed'
                      }`}
                    />

                    {isMasterUser && onExportTenantPackage && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <span className="text-slate-500">تصدير حزمة كود الاستضافة المستقلة:</span>
                        <button
                          type="button"
                          onClick={() => onExportTenantPackage(tenant)}
                          className="px-3 py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer text-xs"
                        >
                          <Package className="w-3.5 h-3.5" />
                          <span>تصدير حزمة الاستضافة المستقلة لهذا العميل 📦</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 3: Subscription Management */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1 flex-wrap gap-2">
                  <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-600" />
                    <span>💎 حالة وباقة الاشتراك السحابي</span>
                  </h4>

                  <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold border ${
                    isExpired ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {isExpired ? `منتهي الصلاحية 🔴 (${Math.abs(daysRemaining)} يوم)` : `نشط وساري 🟢 (متبقي ${daysRemaining} يوم)`}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {isMasterUser ? (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">الباقة المفعّلة للمطعم:</label>
                        <select
                          value={subscriptionPlan}
                          onChange={(e) => setSubscriptionPlan(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold focus:border-amber-500 outline-none"
                        >
                          <option value="الباقة الأساسية Starter">الباقة الأساسية Starter</option>
                          <option value="الباقة الاحترافية Pro">الباقة الاحترافية Pro</option>
                          <option value="باقة VIP المتكاملة Enterprise">باقة VIP المتكاملة Enterprise</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">تاريخ انتهاء الاشتراك:</label>
                        <input
                          type="date"
                          value={expiryDate}
                          onChange={(e) => setExpiryDate(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-bold font-mono focus:border-amber-500 outline-none dir-ltr"
                        />

                        {/* Quick Presets for Master */}
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          <span className="text-[10px] text-slate-500 font-bold">تجديد سريع:</span>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date();
                              d.setDate(d.getDate() + 30);
                              setExpiryDate(d.toISOString().split('T')[0]);
                            }}
                            className="px-2 py-0.5 bg-white hover:bg-white text-amber-800 text-[10px] font-bold rounded-lg border border-slate-200 cursor-pointer"
                          >
                            +30 يوم
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date();
                              d.setDate(d.getDate() + 90);
                              setExpiryDate(d.toISOString().split('T')[0]);
                            }}
                            className="px-2 py-0.5 bg-white hover:bg-white text-amber-800 text-[10px] font-bold rounded-lg border border-slate-200 cursor-pointer"
                          >
                            +90 يوم
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date();
                              d.setDate(d.getDate() + 365);
                              setExpiryDate(d.toISOString().split('T')[0]);
                            }}
                            className="px-2 py-0.5 bg-white hover:bg-white text-amber-800 text-[10px] font-bold rounded-lg border border-slate-200 cursor-pointer"
                          >
                            +1 سنة
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpiryDate('2099-12-31')}
                            className="px-2 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-black rounded-lg border border-amber-200 cursor-pointer"
                          >
                            دائم ♾️
                          </button>
                        </div>
                      </div>

                      {/* Status Toggle */}
                      <div className="md:col-span-2 bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <span className="block text-xs font-black text-slate-900">حالة تشغيل الحساب:</span>
                          <span className="block text-[11px] text-slate-500">إتاحة أو حظر الدخول للنظام</span>
                        </div>
                        <div className="flex bg-white p-1 rounded-xl border border-slate-200 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() => setStatus('active')}
                            className={`px-3 py-1 rounded-lg transition cursor-pointer ${status === 'active' ? 'bg-emerald-500 text-white font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                          >
                            نشط ومفعّل 🟢
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatus('suspended')}
                            className={`px-3 py-1 rounded-lg transition cursor-pointer ${status === 'suspended' ? 'bg-rose-500 text-white font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                          >
                            موقوف 🔴
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="md:col-span-2 flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                      <div>
                        <div className="font-bold text-xs text-slate-900">الباقة: {subscriptionPlan}</div>
                        <div className="text-[11px] text-slate-500">تاريخ الانتهاء: {expiryDate}</div>
                      </div>
                      {onRenewSubscription && (
                        <button
                          type="button"
                          onClick={onRenewSubscription}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl text-xs transition cursor-pointer"
                        >
                          تجديد الاشتراك الآن 💳
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Section 4: AI Voice Phone Agent & Telephony (منظومة الرد الهاتفي الآلي واستقبال الطلبات) */}
              <div className="p-3.5 bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl border border-indigo-900/60 space-y-3 shadow-md">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 flex-wrap gap-2">
                  <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                    <PhoneCall className="w-4 h-4 text-emerald-400 animate-pulse" />
                    <span>📞 إعدادات هاتف الرد الصوتي الآلي الذكي (AI Telephony)</span>
                  </h4>

                  <button
                    type="button"
                    onClick={() => setEnableAiPhoneAgent(!enableAiPhoneAgent)}
                    className={`text-[10px] font-black px-2.5 py-1 rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                      enableAiPhoneAgent 
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs' 
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    <span>{enableAiPhoneAgent ? 'الخدمة الهاتفية مفعّلة 🟢' : 'معطلة ⚪'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {/* aiPhoneNumber */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">📞 رقم هاتف الرد الآلي (aiPhoneNumber):</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={aiPhoneNumber}
                      onChange={(e) => setAiPhoneNumber(e.target.value)}
                      placeholder="+90 212 111 00 00"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 font-mono text-emerald-400 font-bold text-center outline-none focus:border-emerald-500 text-xs"
                    />
                    <span className="text-[9px] text-slate-400 block">مثال: +90 212 111 00 00</span>
                  </div>

                  {/* vapiAssistantId */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">🔑 معرف الوكيل الصوتي (vapiAssistantId):</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={vapiAssistantId}
                      onChange={(e) => setVapiAssistantId(e.target.value)}
                      placeholder="asst_..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 font-mono text-indigo-400 font-bold text-center outline-none focus:border-indigo-500 text-xs"
                    />
                    <span className="text-[9px] text-slate-400 block">معرف Vapi / Twilio</span>
                  </div>

                  {/* aiPhoneLanguage */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">🌐 لغة الرد الصوتي:</label>
                    <select
                      value={aiPhoneLanguage}
                      onChange={(e) => setAiPhoneLanguage(e.target.value as any)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 font-bold text-amber-400 outline-none focus:border-amber-500 text-xs"
                    >
                      <option value="ar">العربية 🇸🇦</option>
                      <option value="tr">Türkçe 🇹🇷</option>
                      <option value="en">English 🇬🇧</option>
                    </select>
                    <span className="text-[9px] text-slate-400 block">لغة الترحيب والطلبات</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB: Operations, Currency, Taxes & Hardware (إعدادات التشغيل، الضرائب والعملة) */}
          {activeTab === 'operations' && (
            <div className="space-y-4">
              {/* 1. Currency & Taxes */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <Coins className="w-4 h-4 text-amber-600" />
                  <span>💵 إعدادات العملة والضرائب والرسوم</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {/* Currency */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">العملة المعتمدة:</label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:border-amber-500 outline-none"
                    >
                      <option value="₺">₺ ليرة تركية (TL)</option>
                      <option value="$">$ دولار أمريكي (USD)</option>
                      <option value="€">€ يورو (EUR)</option>
                      <option value="SAR">SAR ريال سعودي</option>
                      <option value="AED">AED درهم إماراتي</option>
                    </select>
                  </div>

                  {/* Tax Percentage */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">نسبة الضريبة (VAT %):</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={taxPercentage}
                        onChange={(e) => setTaxPercentage(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-amber-500 outline-none"
                      />
                      <span className="text-xs font-bold text-slate-500">%</span>
                    </div>
                  </div>

                  {/* Delivery Fee */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">رسوم التوصيل الافتراضية:</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        value={deliveryFee}
                        onChange={(e) => setDeliveryFee(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-amber-500 outline-none"
                      />
                      <span className="text-xs font-bold text-slate-500">{currency}</span>
                    </div>
                  </div>

                  {/* Min Order */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">الحد الأدنى للطلب:</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        value={minOrderAmount}
                        onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-amber-500 outline-none"
                      />
                      <span className="text-xs font-bold text-slate-500">{currency}</span>
                    </div>
                  </div>
                </div>

                {/* Tax toggle */}
                <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-800 block">احتساب وتضمين الضريبة في الفواتير والطلبات</span>
                    <span className="text-[10px] text-slate-500 block">إضافة الضريبة تلقائياً كبند منفصل في فواتير الكاشير والمنيو</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEnableTaxCalculation(!enableTaxCalculation)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                      enableTaxCalculation
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{enableTaxCalculation ? '🟢 مفعلة' : '⚪ معطلة'}</span>
                  </button>
                </div>
              </div>

              {/* 2. Ordering Channels & Operational Features */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <Sliders className="w-4 h-4 text-amber-600" />
                  <span>🛎️ قنوات استلام الطلبات ونمط التشغيل</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {/* Dine In */}
                  <div 
                    onClick={() => setEnableDineIn(!enableDineIn)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      enableDineIn ? 'bg-amber-50/60 border-amber-300' : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">🍽️</span>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">طلبات الصالة (طاولات)</span>
                        <span className="text-[9px] text-slate-500">مسح الباركود والطلب الداخلي</span>
                      </div>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${enableDineIn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {enableDineIn ? 'نشط' : 'معطل'}
                    </span>
                  </div>

                  {/* Takeaway */}
                  <div 
                    onClick={() => setEnableTakeaway(!enableTakeaway)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      enableTakeaway ? 'bg-amber-50/60 border-amber-300' : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">🛍️</span>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">طلبات السفري (استلام)</span>
                        <span className="text-[9px] text-slate-500">الاستلام المباشر من الكاونتر</span>
                      </div>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${enableTakeaway ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {enableTakeaway ? 'نشط' : 'معطل'}
                    </span>
                  </div>

                  {/* Delivery */}
                  <div 
                    onClick={() => setEnableDelivery(!enableDelivery)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      enableDelivery ? 'bg-amber-50/60 border-amber-300' : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">🛵</span>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">طلبات الدليفري (توصيل)</span>
                        <span className="text-[9px] text-slate-500">إدخال العنوان وبيانات السائق</span>
                      </div>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${enableDelivery ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {enableDelivery ? 'نشط' : 'معطل'}
                    </span>
                  </div>

                  {/* Waiter Call */}
                  <div 
                    onClick={() => setEnableWaiterCall(!enableWaiterCall)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      enableWaiterCall ? 'bg-amber-50/60 border-amber-300' : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">🔔</span>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">زر نداء الويتر</span>
                        <span className="text-[9px] text-slate-500">نداء مباشر لخدمة الطاولة</span>
                      </div>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${enableWaiterCall ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {enableWaiterCall ? 'نشط' : 'معطل'}
                    </span>
                  </div>

                  {/* Online Ordering */}
                  <div 
                    onClick={() => setEnableOnlineOrdering(!enableOnlineOrdering)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      enableOnlineOrdering ? 'bg-amber-50/60 border-amber-300' : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">🌐</span>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">استقبال الطلبات أونلاين</span>
                        <span className="text-[9px] text-slate-500">سلة التسوق وإرسال الطلب</span>
                      </div>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${enableOnlineOrdering ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {enableOnlineOrdering ? 'نشط' : 'معطل'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Hardware & Thermal Printers */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <Printer className="w-4 h-4 text-amber-600" />
                  <span>🖨️ إعدادات طابعة الكاشير والعتاد</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">عنوان IP طابعة الكاشير الحرارية:</label>
                    <input
                      type="text"
                      placeholder="192.168.1.200"
                      value={thermalPrinterIp}
                      onChange={(e) => setThermalPrinterIp(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-amber-500 outline-none"
                    />
                    <span className="text-[9px] text-slate-500 block">للطباعة الشبكية المباشرة عبر الشبكة المحلية (LAN)</span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">عرض ورق الفاتورة الحرارية:</label>
                    <select
                      value={printerPaperWidth}
                      onChange={(e) => setPrinterPaperWidth(e.target.value as any)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:border-amber-500 outline-none"
                    >
                      <option value="80mm">80mm (المقاس القياسي لطابعات الكاشير والمطاعم)</option>
                      <option value="58mm">58mm (المقاس الصغير لطابعات البلوتوث المحمولة)</option>
                    </select>
                    <span className="text-[9px] text-slate-500 block">تحديد عرض الفاتورة لطباعة متناسقة</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Logo and Header Cover Banner */}
          {activeTab === 'media' && (
            <div className="space-y-4">
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <ImageIcon className="w-4 h-4 text-amber-600" />
                  <span>🖼️ شعار المطعم / اللوجو (Logo)</span>
                </h4>

                <div className="flex flex-col sm:flex-row gap-4 items-center">
                  <div className="w-24 h-24 rounded-2xl bg-white border-2 border-amber-300 overflow-hidden shrink-0 flex items-center justify-center p-1 shadow-xs">
                    {logoUrl ? (
                      <img src={logoUrl} alt="Logo Preview" loading="lazy" decoding="async" className="w-full h-full object-contain rounded-xl" />
                    ) : (
                      <span className="text-3xl">🍽️</span>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 w-full">
                    <label className="text-xs font-bold text-slate-700">رابط صورة اللوجو (Image URL):</label>
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono focus:border-amber-500 outline-none text-left dir-ltr"
                    />

                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      <span className="text-[10px] text-slate-500 font-bold">نماذج جاهزة:</span>
                      {[
                        { name: 'برجر 🍔', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=200&q=80' },
                        { name: 'بيتزا 🍕', url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=200&q=80' },
                        { name: 'مشاوي 🥩', url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=200&q=80' },
                        { name: 'قهوة ☕', url: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=200&q=80' },
                      ].map((p, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setLogoUrl(p.url)}
                          className="px-2.5 py-1 bg-white hover:bg-white text-amber-800 rounded-lg text-[10px] font-bold border border-slate-200 transition cursor-pointer"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Cover Banner Section */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <span>🎨 صورة الغلاف العلوية (Header Cover Banner)</span>
                </h4>

                <div className="space-y-3">
                  <div className="w-full h-28 rounded-2xl bg-white border-2 border-slate-200 overflow-hidden relative shadow-inner">
                    {headerCoverUrl ? (
                      <img src={headerCoverUrl} alt="Cover Preview" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600 text-xs font-bold">
                        لا توجد صورة غلاف
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent flex items-end p-2.5">
                      <span className="text-[10px] font-bold text-white">معاينة الغلاف العلوي للمنيو 📱</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">رابط صورة الغلاف (Banner URL):</label>
                    <input
                      type="text"
                      value={headerCoverUrl}
                      onChange={(e) => setHeaderCoverUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono focus:border-amber-500 outline-none text-left dir-ltr"
                    />

                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      <span className="text-[10px] text-slate-500 font-bold">أغلفة مميزة:</span>
                      {[
                        { name: 'مطعم فاخر 🌙', url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80' },
                        { name: 'وجبات سريعة 🍔', url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80' },
                        { name: 'كافيه هادئ ☕', url: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=800&q=80' },
                      ].map((b, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setHeaderCoverUrl(b.url)}
                          className="px-2.5 py-1 bg-white hover:bg-white text-amber-800 rounded-lg text-[10px] font-bold border border-slate-200 transition cursor-pointer"
                        >
                          {b.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Dishes & Pricing in TL */}
          {activeTab === 'menu' && (
            <div className="space-y-4">
              
              {/* AI Dish Generator Assistant */}
              <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 space-y-3 shadow-xs">
                <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600 animate-pulse" />
                    <h4 className="text-xs font-black text-amber-900">
                      إضافة طبق جديد وسعر بالليرة التركية (TL) + مساعد الذكاء الاصطناعي 🤖
                    </h4>
                  </div>
                  <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-300 font-black px-2 py-0.5 rounded-full">
                    تسعير بالـ ₺
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">اسم الطبق:</label>
                    <input
                      type="text"
                      value={aiDishName}
                      onChange={(e) => setAiDishName(e.target.value)}
                      placeholder="مثال: برجر دبل تشيز فاخر"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-bold focus:border-amber-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">السعر بالليرة (TL ₺):</label>
                    <input
                      type="text"
                      value={aiDishPrice}
                      onChange={(e) => setAiDishPrice(e.target.value)}
                      placeholder="مثال: 350 TL"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-amber-800 font-bold focus:border-amber-500 outline-none dir-ltr"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">القسم / الفئة:</label>
                    <select
                      value={aiDishCategory}
                      onChange={(e) => setAiDishCategory(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-bold focus:border-amber-500 outline-none"
                    >
                      <option value="وجبات رئيسية">🍔 وجبات رئيسية</option>
                      <option value="مقبلات وسلطات">🥗 مقبلات وسلطات</option>
                      <option value="مشروبات وعصائر">🥤 مشروبات وعصائر</option>
                      <option value="حلويات">🍰 حلويات</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">وصف الطبق (تلقائي بالـ AI):</label>
                  <textarea
                    rows={2}
                    value={aiDishDesc}
                    onChange={(e) => setAiDishDesc(e.target.value)}
                    placeholder="وصف مشهي للطبق يجذب الزبائن..."
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 outline-none resize-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  <button
                    type="button"
                    onClick={handleAiGenerateDish}
                    disabled={isAiGenerating}
                    className="px-3 py-1.5 bg-white hover:bg-white text-amber-800 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border border-amber-300"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>{isAiGenerating ? 'جاري الصياغة...' : 'توليد وصف وصورة بالـ AI 🪄'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddDish}
                    className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white font-black rounded-xl text-xs transition cursor-pointer flex items-center gap-1 shadow-xs"
                  >
                    <span>إضافة للقائمة ➕</span>
                  </button>
                </div>
              </div>

              {/* Current Dishes List */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                    <Utensils className="w-4 h-4 text-amber-600" />
                    <span>قائمة الأطباق المسجلة حالياً ({menuDishes.length} أطباق)</span>
                  </h4>
                  <span className="text-[10px] text-slate-500">أسعار واضحة بالليرة TL</span>
                </div>

                {menuDishes.length === 0 ? (
                  <div className="text-center py-6 text-slate-600 text-xs font-bold">
                    لا توجد أطباق مسجلة. أضف طبقاً جديداً من الخانة أعلاه!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
                    {menuDishes.map((dish, idx) => (
                      <div
                        key={dish.id || idx}
                        className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-3 shadow-xs hover:border-slate-300 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={dish.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=200&q=80'}
                            alt={dish.name}
                            loading="lazy"
                            decoding="async"
                            className="w-11 h-11 rounded-lg object-cover bg-white shrink-0 border border-slate-200"
                          />
                          <div className="min-w-0">
                            <h5 className="font-bold text-xs text-slate-900 truncate">{dish.name}</h5>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] text-amber-800 font-black">{dish.price}</span>
                              <span className="text-[9px] text-slate-600 bg-white px-1.5 py-0.5 rounded border border-slate-200">{dish.category}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteDish(idx)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer shrink-0"
                          title="حذف الطبق"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 4: About, Address, Hours & Customer WiFi */}
          {activeTab === 'about' && (
            <div className="space-y-4">
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                  <Info className="w-4 h-4 text-amber-600" />
                  <span>ℹ️ نبذة عن المطعم والمعلومات التعريفية</span>
                </h4>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">قصة ونبذة عن المطعم (About):</label>
                    <textarea
                      rows={3}
                      value={about}
                      onChange={(e) => setAbout(e.target.value)}
                      placeholder="أفضل المأكولات والمشويات مع أشهى الأطباق المحضرة طازجاً..."
                      className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:border-amber-500 outline-none resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">العنوان الجغرافي بالتفصيل:</label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="إسطنبول - الفاتح - شارع أكسراي"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold focus:border-amber-500 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">ساعات العمل والدوام اليومي:</label>
                      <input
                        type="text"
                        value={workingHours}
                        onChange={(e) => setWorkingHours(e.target.value)}
                        placeholder="يومياً من 11:00 صباحاً حتى 01:00 ليلاً"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold focus:border-amber-500 outline-none"
                      />
                    </div>

                    <div className="space-y-1 md:col-span-2">
                      <label className="text-xs font-bold text-slate-700">كلمة سر الواي فاي للزبائن (Customer WiFi):</label>
                      <input
                        type="text"
                        value={customerWifi}
                        onChange={(e) => setCustomerWifi(e.target.value)}
                        placeholder="e.g. Sultan2026Wifi"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-amber-800 font-bold font-mono focus:border-amber-500 outline-none dir-ltr"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            إلغاء ✕
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveAll}
            className="px-6 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 text-xs font-black rounded-xl shadow-xs transition active:scale-95 cursor-pointer flex items-center gap-2"
          >
            <Save className="w-4 h-4 text-slate-950" />
            <span>{isSaving ? 'جاري الحفظ...' : 'حفظ وتحديث بيانات المطعم 💾'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
