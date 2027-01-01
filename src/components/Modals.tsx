import React, { useState } from 'react';
import { MenuItem, Category, Order, SaaSTenant, SiteSettings } from '../types';
import { 
  Printer, X, Pencil, Sparkles, Loader2, Bot, Store, Check, Crown, 
  Link as LinkIcon, Image as ImageIcon, Trash2, Upload, Globe, MapPin, 
  CreditCard, Building2, Eye, EyeOff, ShieldCheck 
} from 'lucide-react';
import { ImageUploader } from './ImageUploader';
import { ElectronicInvoiceModal } from './ElectronicInvoiceModal';

interface ModalsProps {
  // Receipt Modal
  receiptOrder: Order | null;
  onCloseReceipt: () => void;

  // QR Stand Generator Modal
  isQRModalOpen: boolean;
  onCloseQRModal: () => void;

  // MenuItem Modal
  isItemModalOpen: boolean;
  editingItem: MenuItem | null;
  categories: Category[];
  onCloseItemModal: () => void;
  onSaveItem: (itemData: Partial<MenuItem>) => void;

  // Category Modal
  isCategoryModalOpen: boolean;
  onCloseCategoryModal: () => void;
  onSaveCategory: (categoryName: string) => void;

  // SaaS Tenant Modal
  editingTenant: SaaSTenant | null;
  onCloseTenantModal: () => void;
  onSaveTenant: (updatedTenant: Partial<SaaSTenant>) => void;

  // SaaS Register Modal for new clients
  isRegisterModalOpen?: boolean;
  onCloseRegisterModal?: () => void;
  onRegisterTenant?: (newTenant: { 
    name: string; 
    email?: string;
    phone?: string;
    password?: string;
    plan: string; 
    price: number; 
    type: 'شهري' | 'سنوي';
    slug?: string;
    country?: string;
    city?: string;
    businessType?: string;
    languages?: string[];
    isDirectPurchase?: boolean;
  }) => void;

  // Manager/Owner Login Modal
  isOwnerLoginModalOpen?: boolean;
  onCloseOwnerLoginModal?: () => void;
  onOwnerLoginSuccess?: (phone: string, storeName: string) => void;
  siteSettings?: SiteSettings;
  tenants?: SaaSTenant[];
  restaurantId?: string | number;
}

export const Modals: React.FC<ModalsProps> = ({
  receiptOrder,
  onCloseReceipt,
  isQRModalOpen,
  onCloseQRModal,
  isItemModalOpen,
  editingItem,
  categories,
  onCloseItemModal,
  onSaveItem,
  isCategoryModalOpen,
  onCloseCategoryModal,
  onSaveCategory,
  editingTenant,
  onCloseTenantModal,
  onSaveTenant,
  isRegisterModalOpen,
  onCloseRegisterModal,
  onRegisterTenant,
  isOwnerLoginModalOpen,
  onCloseOwnerLoginModal,
  onOwnerLoginSuccess,
  siteSettings,
  tenants = [],
  restaurantId = '1',
}) => {
  // QR Stand generator state
  const [qrTable, setQrTable] = useState<string>('طاولة 4');

  // Item form state
  const [itemName, setItemName] = useState('');
  const [itemNameTr, setItemNameTr] = useState('');
  const [itemNameEn, setItemNameEn] = useState('');
  const [itemCategory, setItemCategory] = useState('burgers');
  const [itemPrice, setItemPrice] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemDescTr, setItemDescTr] = useState('');
  const [itemDescEn, setItemDescEn] = useState('');
  const [itemImgUrl, setItemImgUrl] = useState('');
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);

  // Category form state
  const [catName, setCatName] = useState('');

  // Tenant form state
  const [tenantName, setTenantName] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [tenantCustomDomain, setTenantCustomDomain] = useState('');
  const [tenantUsername, setTenantUsername] = useState('');
  const [tenantPassword, setTenantPassword] = useState('');
  const [tenantEmail, setTenantEmail] = useState('');
  const [tenantPlan, setTenantPlan] = useState('الباقة الاحترافية Pro');
  const [tenantPrice, setTenantPrice] = useState('');
  const [tenantStatus, setTenantStatus] = useState('نشط ومفعل');
  const [tenantAdminPanelEnabled, setTenantAdminPanelEnabled] = useState(true);
  const [tenantExpiry, setTenantExpiry] = useState('');
  const [tenantCustomCss, setTenantCustomCss] = useState('');

  // SaaS Register state for new clients
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regShowPassword, setRegShowPassword] = useState(false);
  const [regBusinessType, setRegBusinessType] = useState('مطعم وكافيه');
  const [regCountry, setRegCountry] = useState('تركيا');
  const [regCity, setRegCity] = useState('إسطنبول');
  const [regSubscriptionChoice, setRegSubscriptionChoice] = useState<'trial' | 'monthly' | 'yearly'>('trial');
  const [regLanguages, setRegLanguages] = useState<string[]>(['العربية']);
  const [regError, setRegError] = useState('');

  // Manager/Owner Login state
  const defaultStoreName = siteSettings?.brandName || (tenants.length > 0 ? tenants[0].name : 'مطعم النخبة');
  const [ownerPhone, setOwnerPhone] = useState('05551234567');
  const [ownerPasscode, setOwnerPasscode] = useState('1234');
  const [ownerStore, setOwnerStore] = useState(defaultStoreName);

  const handleGenerateAIImage = () => {
    if (!itemName) return;
    setIsGeneratingAI(true);
    setTimeout(() => {
      const lower = itemName.toLowerCase();
      let photoUrl = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600';

      if (lower.includes('برجر') || lower.includes('burger')) {
        photoUrl = 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600';
      } else if (lower.includes('بيتزا') || lower.includes('pizza')) {
        photoUrl = 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600';
      } else if (lower.includes('شاورما') || lower.includes('دجاج') || lower.includes('لحم') || lower.includes('مشاوي') || lower.includes('كباب')) {
        photoUrl = 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600';
      } else if (lower.includes('حلى') || lower.includes('كيك') || lower.includes('وافل') || lower.includes('كريب') || lower.includes('بقلاوة')) {
        photoUrl = 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600';
      } else if (lower.includes('عصير') || lower.includes('مشروب') || lower.includes('قهوة') || lower.includes('موهيتو')) {
        photoUrl = 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600';
      } else if (lower.includes('بطاطس') || lower.includes('مقبلات') || lower.includes('سلطة')) {
        photoUrl = 'https://images.unsplash.com/photo-1576107232684-1279f390859f?w=600';
      }

      setItemImgUrl(photoUrl);
      setIsGeneratingAI(false);
    }, 1000);
  };

  React.useEffect(() => {
    if (editingItem) {
      setItemName(editingItem.name || '');
      setItemNameTr(editingItem.nameTr || '');
      setItemNameEn(editingItem.nameEn || '');
      setItemCategory(editingItem.category || 'burgers');
      setItemPrice(editingItem.price ? editingItem.price.toString() : '');
      setItemDesc(editingItem.desc || '');
      setItemDescTr(editingItem.descTr || '');
      setItemDescEn(editingItem.descEn || '');
      setItemImgUrl(editingItem.imgUrl || '');
    } else {
      setItemName('');
      setItemNameTr('');
      setItemNameEn('');
      setItemCategory('burgers');
      setItemPrice('');
      setItemDesc('');
      setItemDescTr('');
      setItemDescEn('');
      setItemImgUrl('');
    }
  }, [editingItem, isItemModalOpen]);

  React.useEffect(() => {
    if (editingTenant) {
      setTenantName(editingTenant.name);
      setTenantSlug(editingTenant.slug || editingTenant.name.toLowerCase().trim().replace(/\s+/g, '-'));
      setTenantCustomDomain(editingTenant.customDomain || '');
      setTenantUsername(editingTenant.username || `client_${editingTenant.id}`);
      setTenantPassword(editingTenant.password || '123456');
      setTenantEmail(editingTenant.email || '');
      setTenantPlan(editingTenant.plan);
      setTenantPrice(editingTenant.price.toString());
      setTenantStatus(editingTenant.status);
      setTenantAdminPanelEnabled(editingTenant.isAdminPanelEnabled !== false);
      setTenantExpiry(editingTenant.expiry);
      setTenantCustomCss(editingTenant.customCss || '');
    }
  }, [editingTenant]);

  const handleSaveItemSubmit = () => {
    if (!itemName || !itemPrice) return;
    onSaveItem({
      id: editingItem ? editingItem.id : undefined,
      name: itemName,
      nameTr: itemNameTr || undefined,
      nameEn: itemNameEn || undefined,
      category: itemCategory,
      price: parseFloat(itemPrice) || 0,
      desc: itemDesc,
      descTr: itemDescTr || undefined,
      descEn: itemDescEn || undefined,
      imgUrl: itemImgUrl,
      icon: '🍽️',
      status: 'available'
    });
  };

  const handleSaveTenantSubmit = () => {
    if (!tenantName) return;
    onSaveTenant({
      name: tenantName,
      slug: tenantSlug,
      customDomain: tenantCustomDomain,
      username: tenantUsername,
      password: tenantPassword,
      email: tenantEmail,
      plan: tenantPlan,
      price: parseFloat(tenantPrice) || 0,
      status: tenantStatus as any,
      isAdminPanelEnabled: tenantAdminPanelEnabled,
      isApprovedByAdmin: tenantAdminPanelEnabled,
      expiry: tenantExpiry,
      customCss: tenantCustomCss.trim() || undefined
    });
  };

  return (
    <>
      {/* 1. DIGITAL TAX & ELECTRONIC PDF INVOICE MODAL */}
      {receiptOrder && (
        <ElectronicInvoiceModal
          isOpen={!!receiptOrder}
          onClose={onCloseReceipt}
          order={receiptOrder}
          siteSettings={siteSettings || {
            brandName: 'مطعم السعادة',
            brandSubtitle: 'أشهى المأكولات والمشروبات',
            currency: 'SAR',
            logoEmoji: '🍽️',
            address: 'شارع الملك فهد، الرياض',
            googleMapsUrl: '',
            phone: '+966500000000',
            deliveryPhone: '+966500000000',
            whatsappNumber: '+966500000000',
            workingHours: '12:00 م - 12:00 ص',
            wifiName: '',
            wifiPassword: '',
            instagram: '',
            facebook: '',
            tiktok: '',
          }}
          customerInfo={{
            name: receiptOrder.customerName || receiptOrder.customer?.name,
            phone: receiptOrder.customerPhone || receiptOrder.customer?.phone,
            address: receiptOrder.customer?.address,
          }}
        />
      )}

      {/* 2. PRINTABLE QR STAND A5 TEMPLATE MODAL */}
      {isQRModalOpen && (
        <div className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 py-6 pb-36 sm:pb-8 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-4 text-center border border-slate-200 max-h-[88vh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-xs sm:text-sm">ستاند باركود الطاولة (Table QR Stand)</h3>
              <button onClick={onCloseQRModal} className="text-slate-600 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 text-right">اختر الطاولة لتوليد الستاند:</label>
              <select 
                value={qrTable}
                onChange={(e) => setQrTable(e.target.value)}
                className="w-full text-xs font-bold p-2.5 border rounded-xl bg-white"
              >
                {Array.from({ length: siteSettings?.totalTables || 25 }, (_, i) => `طاولة ${i + 1}`).map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {/* Printable Box */}
            <div className="p-5 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl border-2 border-amber-500/40 shadow-2xl flex flex-col items-center justify-center space-y-3">
              <div className="w-12 h-12 bg-gradient-to-br from-orange-600 to-amber-500 text-white rounded-2xl flex items-center justify-center text-2xl font-black shadow-md">
                <span>{siteSettings?.logoEmoji || '🍽️'}</span>
              </div>
              <div className="font-black text-base text-amber-400">{siteSettings?.brandName}</div>
              <p className="text-[10px] text-slate-800">{siteSettings?.brandSubtitle}</p>

              {/* Simulated QR Box */}
              <div className="bg-white p-3 rounded-2xl shadow-xl border-4 border-amber-500 min-h-[140px] min-w-[140px] flex flex-col items-center justify-center text-slate-900 font-bold">
                <div className="w-28 h-28 bg-white rounded-lg flex items-center justify-center text-white text-[10px] text-center p-2">
                  [ QR Code Scan URL: garson.app/table ]
                </div>
              </div>

              <div className="font-black text-xs text-white bg-white px-3 py-1 rounded-xl border border-slate-700">
                {qrTable} - {siteSettings?.brandName}
              </div>
              <p className="text-[10px] text-amber-200/90 font-bold">امسح الكود لتصفح المنيو وتأكيد طلبك بلمسة واحدة</p>
              
              {/* Branding Imprint */}
              <div className="pt-2 border-t border-slate-700/60 w-full text-center">
                <span className="text-[9px] text-slate-600 font-bold tracking-wider">
                  تطوير وطباعة Menu Pro
                </span>
              </div>
            </div>

            <div className="flex gap-2 pt-1 pb-1">
              <button 
                onClick={() => window.print()} 
                className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" /> طباعة ستاند A5
              </button>
              <button onClick={onCloseQRModal} className="bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs">
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. ADD / EDIT MENU ITEM MODAL (Moved Inline into AdminMenuSection) */}

      {/* 4. ADD NEW CATEGORY MODAL */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-sm flex items-center justify-center p-4 py-6 pb-36 sm:pb-8 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto my-auto">
            <h3 className="font-bold text-slate-800 text-base border-b pb-2">إضافة قسم جديد للمنيو</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">اسم القسم (مع الإيموجي):</label>
                <input 
                  type="text" 
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="مثال: المشاوي والحلويات 🍢" 
                  className="w-full p-2.5 border rounded-xl font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t pt-3 pb-1">
              <button onClick={onCloseCategoryModal} className="px-4 py-2 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
                إلغاء
              </button>
              <button 
                onClick={() => {
                  if (catName) {
                    onSaveCategory(catName);
                    setCatName('');
                  }
                }} 
                className="px-4 py-2 bg-white text-amber-300 font-bold rounded-xl text-xs"
              >
                حفظ القسم
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. EDIT SAAS TENANT MODAL */}
      {editingTenant && (
        <div className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-sm flex items-center justify-center p-4 py-6 pb-36 sm:pb-8 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4 text-right max-h-[88vh] overflow-y-auto my-auto">
            <h3 className="font-bold text-slate-800 text-base border-b pb-2 flex items-center gap-2">
              <Pencil className="w-4 h-4 text-orange-600" /> تعديل بيانات العميل وكلمة المرور (SaaS Master)
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700">اسم المطعم / المشترك:</label>
                <input 
                  type="text" 
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  className="w-full p-2.5 border rounded-xl font-bold bg-white"
                />
              </div>

              {/* Client Username & Password inputs */}
              <div className="grid grid-cols-2 gap-2 bg-indigo-50/70 p-3 rounded-2xl border border-indigo-100">
                <div>
                  <label className="block font-bold mb-1 text-indigo-900">اسم المستخدم (Login):</label>
                  <input 
                    type="text" 
                    value={tenantUsername}
                    onChange={(e) => setTenantUsername(e.target.value)}
                    placeholder="مثال: restaurant_1"
                    className="w-full p-2 border border-indigo-200 rounded-xl font-mono font-bold bg-white text-indigo-950"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-indigo-900">كلمة المرور (Password):</label>
                  <input 
                    type="text" 
                    value={tenantPassword}
                    onChange={(e) => setTenantPassword(e.target.value)}
                    placeholder="123456"
                    className="w-full p-2 border border-indigo-200 rounded-xl font-mono font-bold bg-white text-indigo-950"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold mb-1 text-indigo-900">البريد الإلكتروني (Email):</label>
                  <input 
                    type="email" 
                    value={tenantEmail}
                    onChange={(e) => setTenantEmail(e.target.value)}
                    placeholder="example@restaurant.com"
                    className="w-full p-2 border border-indigo-200 rounded-xl font-mono font-bold bg-white text-indigo-950"
                  />
                </div>
              </div>

              {/* Store Slug & Custom Domain */}
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
                <div className="bg-indigo-50/70 p-2.5 rounded-xl border border-indigo-200">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-black text-indigo-950 text-xs">🔗 اسم رابط المنيو (Store Slug) *: </label>
                    <span className="text-[10px] bg-indigo-200 text-indigo-900 font-bold px-2 py-0.5 rounded-full font-mono">/m/:slug</span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-white border border-indigo-300 rounded-xl px-2.5 py-1.5 font-mono text-slate-800">
                    <span className="text-[11px] text-slate-600 shrink-0 font-medium">/m/</span>
                    <input 
                      type="text" 
                      value={tenantSlug}
                      onChange={(e) => setTenantSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      placeholder="alsham-burger"
                      className="w-full outline-none text-xs font-bold text-indigo-900"
                    />
                  </div>
                  <span className="text-[10px] text-indigo-800 font-mono block mt-1">
                    رابط المنيو المباشر: <strong>/m/{tenantSlug || 'slug'}</strong>
                  </span>
                </div>

                <div className="bg-amber-50/70 p-2.5 rounded-xl border border-amber-200">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-black text-amber-950 text-xs">🌐 الرابط المخصص للعميل (Custom Domain):</label>
                    <span className="text-[10px] bg-amber-200 text-amber-900 font-bold px-2 py-0.5 rounded-full">VIP 👑</span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-white border border-amber-300 rounded-xl px-2.5 py-1.5 font-mono text-slate-800">
                    <span className="text-[11px] text-slate-600 shrink-0 font-medium">https://</span>
                    <input 
                      type="text" 
                      value={tenantCustomDomain}
                      onChange={(e) => setTenantCustomDomain(e.target.value.toLowerCase().trim())}
                      placeholder="www.alsham-restaurant.com أو menu.alsham.com"
                      className="w-full outline-none text-xs font-bold text-slate-800"
                    />
                  </div>
                  <span className="text-[10px] text-amber-900 block mt-1">
                    عند كتابة هذا الدومين وحفظه، يتم ربطه بحساب هذا المطعم في الفايربيس وتفعيله فوراً.
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700">نوع الباقة:</label>
                <select 
                  value={tenantPlan}
                  onChange={(e) => setTenantPlan(e.target.value)}
                  className="w-full p-2.5 border rounded-xl font-bold bg-white"
                >
                  <option value="الباقة الأساسية">الباقة الأساسية</option>
                  <option value="الباقة الاحترافية Pro">الباقة الاحترافية Pro</option>
                  <option value="الباقة الذهبية Enterprise">الباقة الذهبية Enterprise</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1 text-slate-700">قيمة الاشتراك ({siteSettings?.currency}):</label>
                  <input 
                    type="number" 
                    value={tenantPrice}
                    onChange={(e) => setTenantPrice(e.target.value)}
                    className="w-full p-2.5 border rounded-xl font-bold bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700">حالة الخدمة:</label>
                  <select 
                    value={tenantStatus}
                    onChange={(e) => setTenantStatus(e.target.value)}
                    className="w-full p-2.5 border rounded-xl font-bold bg-white"
                  >
                    <option value="نشط ومفعل">نشط ومفعل</option>
                    <option value="بانتظار التجديد">بانتظار التجديد</option>
                    <option value="موقوف / تجميد">موقوف / تجميد</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700">تاريخ انتهاء الاشتراك:</label>
                <input 
                  type="date" 
                  value={tenantExpiry}
                  onChange={(e) => setTenantExpiry(e.target.value)}
                  className="w-full p-2.5 border rounded-xl font-bold bg-white"
                />
              </div>

              {/* VIP Custom CSS & Code Injection */}
              <div className="bg-white text-amber-300 p-3.5 rounded-2xl border border-amber-500/40 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block font-black text-amber-400 text-xs flex items-center gap-1.5">
                    <span>👑 حقن كود وتصميم مخصص (VIP Custom Code & CSS):</span>
                  </label>
                  <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded-full">
                    مخصص للماستر 💻
                  </span>
                </div>
                <p className="text-[10px] text-slate-800 leading-relaxed">
                  الصق أي أكواد CSS أو استايلات مخصصة تم إعدادها لهذا المطعم. سيتم تطبيقها أوتوماتيكياً على المنيو الرقمي (QR Menu) فور فتح الرابط.
                </p>
                <textarea
                  rows={4}
                  value={tenantCustomCss}
                  onChange={(e) => setTenantCustomCss(e.target.value)}
                  placeholder={`/* مثال على استايل مخصص لمطعم VIP */\n.luxury-header { background: linear-gradient(135deg, #1e1b4b, #312e81); }\n.dish-card { border: 2px solid gold !important; }`}
                  className="w-full bg-white border border-slate-700 rounded-xl p-2.5 font-mono text-[11px] text-emerald-400 outline-none focus:border-amber-400 leading-normal"
                  dir="ltr"
                  spellCheck={false}
                />
              </div>

              {/* Admin Panel Access Toggle Switch */}
              <div className="bg-white p-3 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-black text-slate-900 text-xs block">مفتاح تفعيل لوحة التحكم للعميل:</span>
                  <span className="text-[10px] text-slate-500 font-bold block mt-0.5">
                    {tenantAdminPanelEnabled ? '🟢 مسموح للعميل بتسجيل الدخول وإدارة المنيو' : '🔴 محظور ومجمد (تظهر رسالة التفعيل والتواصل)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTenantAdminPanelEnabled(!tenantAdminPanelEnabled)}
                  className={`relative inline-flex h-7 w-13 items-center rounded-full p-1 transition-colors cursor-pointer shadow-inner ${
                    tenantAdminPanelEnabled ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                      tenantAdminPanelEnabled ? '-translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3 pb-1">
              <button onClick={onCloseTenantModal} className="px-4 py-2 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
                إلغاء
              </button>
              <button onClick={handleSaveTenantSubmit} className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl text-xs shadow-md">
                حفظ بيانات العميل 💾
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. NEW RESTAURANT REGISTRATION MODAL (تسجيل مطعم جديد للمشتري) */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fadeIn">
          <div className="bg-[#160e29] border border-white/15 text-white rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl space-y-4 text-right max-h-[92vh] overflow-y-auto my-auto relative">
            
            {/* Top decorative gradient line */}
            <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-amber-400 via-purple-500 to-indigo-500 rounded-t-3xl" />

            {/* Modal Header */}
            <div className="flex justify-between items-start border-b border-white/10 pb-3 pt-1">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xl shadow-lg shadow-amber-400/25 shrink-0">
                  🍽️
                </div>
                <div>
                  <h3 className="font-black text-white text-base sm:text-lg">تسجيل مطعم جديد في Menu Pro</h3>
                  <p className="text-[11px] text-slate-800">امتلك نظامك الخاص بلمسة واحدة: اختر تجربة مجانية أو اشتراك مباشر</p>
                </div>
              </div>
              <button 
                onClick={onCloseRegisterModal} 
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-800 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Error Message */}
            {regError && (
              <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 p-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                <span>⚠️</span>
                <span>{regError}</span>
              </div>
            )}

            {/* Form Fields */}
            <div className="space-y-3.5 text-xs">
              
              {/* Row 1: Restaurant Name & Phone Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    اسم المطعم أو الكافيه <span className="text-amber-400">*</span>
                  </label>
                  <input 
                    type="text" 
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      if (regError) setRegError('');
                    }}
                    placeholder="مثال: مطعم الياسمين الشامي" 
                    className="w-full px-3 py-2 bg-white/5 border border-white/15 rounded-xl font-bold text-white placeholder:text-slate-500 focus:bg-white/10 focus:border-amber-400 outline-none transition text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    رقم الجوال / الواتساب <span className="text-amber-400">*</span>
                  </label>
                  <input 
                    type="tel" 
                    dir="ltr"
                    value={regPhone}
                    onChange={(e) => {
                      setRegPhone(e.target.value);
                      if (regError) setRegError('');
                    }}
                    placeholder="+90 555 123 4567" 
                    className="w-full px-3 py-2 bg-white/5 border border-white/15 rounded-xl font-mono text-xs font-bold text-white placeholder:text-slate-500 focus:bg-white/10 focus:border-amber-400 outline-none transition"
                  />
                </div>
              </div>

              {/* Row 2: Business Type & Country (Default Turkey) & City */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    نوع النشاط <span className="text-amber-400">*</span>
                  </label>
                  <select
                    value={regBusinessType}
                    onChange={(e) => setRegBusinessType(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-white/15 rounded-xl font-bold text-white outline-none cursor-pointer text-xs"
                  >
                    <option value="مطعم وكافيه">مطعم وكافيه 🍽️</option>
                    <option value="شاورما وبرجر">شاورما وبرجر 🍔</option>
                    <option value="مشويات ومأكولات شرقية">مشويات شرقية 🥩</option>
                    <option value="حلويات ومخبوزات">حلويات ومخبوزات 🍰</option>
                    <option value="عصائر ومشروبات">عصائر ومشروبات 🥤</option>
                    <option value="بيتزا ومعجنات">بيتزا ومعجنات 🍕</option>
                    <option value="فود تراك">فود تراك / عربة 🚚</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    الدولة <span className="text-amber-400">*</span>
                  </label>
                  <select
                    value={regCountry}
                    onChange={(e) => setRegCountry(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-white/15 rounded-xl font-bold text-white outline-none cursor-pointer text-xs"
                  >
                    <option value="تركيا">تركيا 🇹🇷 (افتراضي)</option>
                    <option value="السعودية">السعودية 🇸🇦</option>
                    <option value="الإمارات">الإمارات 🇦🇪</option>
                    <option value="قطر">قطر 🇶🇦</option>
                    <option value="الكويت">الكويت 🇰🇼</option>
                    <option value="الأردن">الأردن 🇯🇴</option>
                    <option value="أخرى">دولة أخرى 🌍</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    المدينة <span className="text-amber-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    placeholder="إسطنبول"
                    className="w-full px-3 py-2 bg-white/5 border border-white/15 rounded-xl font-bold text-white placeholder:text-slate-500 focus:bg-white/10 focus:border-amber-400 outline-none transition text-xs"
                  />
                </div>
              </div>

              {/* Row 3: Plan Choice (Trial 7 Days / Direct Monthly / Direct Yearly) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-800 text-xs">
                    خطة الاشتراك المطلوبة <span className="text-amber-400">*</span>
                  </label>
                  <span className="text-[11px] text-amber-300 font-bold">
                    {regSubscriptionChoice === 'trial' ? '🎁 فترة مجانية 7 أيام' : '💳 اشتراك ودفع فوري'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {/* Trial Option */}
                  <div 
                    onClick={() => setRegSubscriptionChoice('trial')}
                    className={`p-2.5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                      regSubscriptionChoice === 'trial' 
                        ? 'bg-amber-400/20 border-amber-400 shadow-md ring-1 ring-amber-400/40' 
                        : 'bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-amber-300">🎁 تجربة مجانية</span>
                      {regSubscriptionChoice === 'trial' && <Check className="w-3.5 h-3.5 text-amber-400" />}
                    </div>
                    <div className="mt-1">
                      <span className="text-xs font-black text-white font-mono">0 TL</span>
                      <span className="text-[10px] text-slate-800 block">7 أيام مجاناً بالكامل</span>
                      <span className="text-[9px] text-amber-300/80 block">بدون دفع مسبق</span>
                    </div>
                  </div>

                  {/* Monthly Option */}
                  <div 
                    onClick={() => setRegSubscriptionChoice('monthly')}
                    className={`p-2.5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                      regSubscriptionChoice === 'monthly' 
                        ? 'bg-emerald-500/20 border-emerald-400 shadow-md ring-1 ring-emerald-400/40' 
                        : 'bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-300">⚡ منيو بلس +</span>
                      {regSubscriptionChoice === 'monthly' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <div className="mt-1">
                      <span className="text-xs font-black text-white font-mono">275 $ / سنة</span>
                      <span className="text-[10px] text-slate-800 block">شراء واشتراك مباشر</span>
                      <span className="text-[9px] text-emerald-300/80 block">شامل الكاشير والمطبخ</span>
                    </div>
                  </div>

                  {/* Yearly Option */}
                  <div 
                    onClick={() => setRegSubscriptionChoice('yearly')}
                    className={`p-2.5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                      regSubscriptionChoice === 'yearly' 
                        ? 'bg-purple-500/25 border-purple-400 shadow-md ring-1 ring-purple-400/50' 
                        : 'bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-purple-300">👑 منيو برو PRO</span>
                      <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.2 rounded">VIP</span>
                    </div>
                    <div className="mt-1">
                      <span className="text-xs font-black text-white font-mono">399 $ / سنة</span>
                      <span className="text-[10px] text-slate-800 block">شراء سنوي كامل</span>
                      <span className="text-[9px] text-purple-300/80 block">شامل الدومين المخصص</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 4: Languages for Menu & Support */}
              <div className="p-3 bg-white/5 border border-white/10 rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-400" />
                    <span>اللغات المطلوبة للمنيو والدعم الفني:</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[
                      { id: 'العربية', label: 'العربية 🇸🇦' },
                      { id: 'Türkçe', label: 'Türkçe 🇹🇷' },
                      { id: 'English', label: 'English 🇬🇧' }
                    ].map((lang) => {
                      const isSelected = regLanguages.includes(lang.id);
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              if (regLanguages.length > 1) {
                                setRegLanguages(regLanguages.filter(l => l !== lang.id));
                              }
                            } else {
                              setRegLanguages([...regLanguages, lang.id]);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                            isSelected
                              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-xs'
                              : 'bg-white/5 text-slate-600 hover:text-white'
                          }`}
                        >
                          <span>{lang.label}</span>
                          {isSelected && <Check className="w-3 h-3" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <span className="text-[10px] text-slate-600 block">
                  يمكنك اختيار أكثر من لغة ليتم تفعيل الدعم والترجمة التلقائية لقائمة طعامك.
                </span>
              </div>

              {/* Row 5: Email & Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    البريد الإلكتروني للوحة التحكم <span className="text-amber-400">*</span>
                  </label>
                  <input 
                    type="email" 
                    dir="ltr"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      if (regError) setRegError('');
                    }}
                    placeholder="manager@restaurant.com" 
                    className="w-full px-3 py-2 bg-white/5 border border-white/15 rounded-xl font-medium text-white placeholder:text-slate-500 focus:bg-white/10 focus:border-amber-400 outline-none transition text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    كلمة المرور <span className="text-amber-400">*</span>
                  </label>
                  <div className="relative">
                    <input 
                      type={regShowPassword ? 'text' : 'password'} 
                      dir="ltr"
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        if (regError) setRegError('');
                      }}
                      placeholder="••••••••" 
                      className="w-full px-3 py-2 bg-white/5 border border-white/15 rounded-xl font-mono text-xs text-white placeholder:text-slate-500 focus:bg-white/10 focus:border-amber-400 outline-none transition pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setRegShowPassword(!regShowPassword)}
                      className="absolute right-2.5 top-2.5 text-slate-600 hover:text-white transition cursor-pointer"
                    >
                      {regShowPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Security & Verification Notice */}
              <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
                <span className="text-sm">📧</span>
                <p className="text-[10px] text-slate-800 leading-relaxed">
                  تأكيد وتفعيل فوري (Firebase Email Verification): يتم إرسال بيانات الدخول وتفعيل لوحة تحكم مطعمك فور التأكيد.
                </p>
              </div>

            </div>

            {/* Modal Actions */}
            <div className="flex gap-2.5 border-t border-white/10 pt-3 mt-4">
              <button 
                type="button"
                onClick={onCloseRegisterModal} 
                className="flex-1 bg-white/10 hover:bg-white/15 text-slate-800 hover:text-white text-xs font-bold py-3 rounded-xl transition cursor-pointer"
              >
                إلغاء
              </button>
              
              <button 
                type="button"
                onClick={() => {
                  if (!regName.trim()) {
                    setRegError('يرجى إدخال اسم المطعم أو الكافيه');
                    return;
                  }
                  if (!regPhone.trim()) {
                    setRegError('يرجى إدخال رقم الجوال أو الواتساب');
                    return;
                  }
                  if (!regEmail.trim()) {
                    setRegError('يرجى إدخال البريد الإلكتروني للمدير');
                    return;
                  }

                  const isDirect = regSubscriptionChoice !== 'trial';
                  const chosenPrice = regSubscriptionChoice === 'yearly' ? 399 : regSubscriptionChoice === 'monthly' ? 275 : 0;
                  const chosenPlan = regSubscriptionChoice === 'yearly' ? 'باقة منيو برو PRO (399 $ / سنة)' : regSubscriptionChoice === 'monthly' ? 'باقة منيو بلس + (275 $ / سنة)' : 'باقة تجريبية مجانية (Trial 7 Days)';
                  const chosenType = regSubscriptionChoice === 'trial' ? 'شهري' : 'سنوي';

                  if (onRegisterTenant) {
                    onRegisterTenant({
                      name: regName.trim(),
                      email: regEmail.trim(),
                      phone: regPhone.trim(),
                      password: regPassword.trim() || '123456',
                      plan: chosenPlan,
                      price: chosenPrice,
                      type: chosenType,
                      country: regCountry,
                      city: regCity,
                      businessType: regBusinessType,
                      languages: regLanguages,
                      isDirectPurchase: isDirect
                    });
                  }

                  // Reset form
                  setRegName('');
                  setRegEmail('');
                  setRegPhone('');
                  setRegPassword('');
                  setRegError('');
                  if (onCloseRegisterModal) onCloseRegisterModal();
                }} 
                className={`flex-2 py-3 px-4 rounded-xl text-xs font-black shadow-lg transition cursor-pointer flex items-center justify-center gap-2 active:scale-95 ${
                  regSubscriptionChoice === 'trial'
                    ? 'bg-gradient-to-r from-amber-400 to-amber-300 text-slate-950 shadow-amber-400/25 hover:from-amber-300 hover:to-amber-200'
                    : regSubscriptionChoice === 'monthly'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/25 hover:from-emerald-400 hover:to-teal-400'
                    : 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-purple-600/25 hover:from-purple-500 hover:to-fuchsia-500'
                }`}
              >
                {regSubscriptionChoice === 'trial' ? (
                  <span>🚀 ابدأ التجربة المجانية (7 أيام مجاناً)</span>
                ) : regSubscriptionChoice === 'monthly' ? (
                  <span className="flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>شراء واشتراك منيو بلس + (275 $)</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>شراء واشتراك منيو برو (399 $)</span>
                  </span>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Owner / Manager Dedicated Login Modal */}
      {isOwnerLoginModalOpen && (
        <div className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-sm flex items-center justify-center p-4 py-6 pb-36 sm:pb-8 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-right border border-slate-100 relative overflow-hidden max-h-[88vh] overflow-y-auto my-auto">
            {/* Top decorative gradient bar */}
            <div className="absolute top-0 right-0 left-0 h-2 bg-gradient-to-r from-indigo-600 via-amber-500 to-emerald-500" />

            <div className="flex justify-between items-center border-b pb-3 pt-1">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-amber-300 flex items-center justify-center font-black shadow-md shadow-indigo-200">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-1.5">
                    <span>تسجيل دخول صاحب المطعم / المدير</span>
                    <span className="text-[10px] bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full font-bold">خاص بالتجار</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">ادخل لرقم هاتفك أو رمز الأمان للوصول لإدارة منيوك ومبيعاتك</p>
                </div>
              </div>
              <button 
                onClick={onCloseOwnerLoginModal} 
                className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700">اختيار المتجر / المنيو الخاص بك:</label>
                <select
                  value={ownerStore}
                  onChange={(e) => setOwnerStore(e.target.value)}
                  className="w-full p-3 border border-slate-200 rounded-xl font-bold bg-white focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                >
                  {tenants.length > 0 ? (
                    tenants.map(t => (
                      <option key={t.id} value={t.name}>{t.name} ({t.businessType === 'retail_store' ? 'متجر مصغر' : 'مطعم وكافيه'})</option>
                    ))
                  ) : (
                    <>
                      <option value={siteSettings?.brandName || 'مطعم النخبة'}>{siteSettings?.brandName || 'مطعم النخبة'}</option>
                      <option value="كافيه ومحمصة الأصيل">كافيه ومحمصة الأصيل</option>
                      <option value="شاورما وبرجر الشام">شاورما وبرجر الشام</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700">رقم الهاتف المسجل للعميل:</label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="مثال: 05551234567" 
                    className="w-full p-3 border border-slate-200 rounded-xl font-bold bg-white focus:bg-white focus:border-indigo-500 outline-none text-left dir-ltr pl-3"
                  />
                  <span className="absolute left-3 top-3 text-slate-600 font-mono text-xs">📞</span>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700">كلمة المرور / رمز PIN الخاص باللوحة:</label>
                <input 
                  type="password" 
                  value={ownerPasscode}
                  onChange={(e) => setOwnerPasscode(e.target.value)}
                  placeholder="••••••••" 
                  className="w-full p-3 border border-slate-200 rounded-xl font-bold bg-white focus:bg-white focus:border-indigo-500 outline-none text-left dir-ltr"
                />
              </div>

              <div className="bg-amber-50 p-3 rounded-2xl border border-amber-200/80 text-[11px] text-amber-900 space-y-1">
                <span className="font-bold block flex items-center gap-1 text-amber-950">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" /> الدخول المباشر السريع:
                </span>
                <p className="text-amber-800">
                  إذا كنت ترغب بالدخول فوراً للوحة التحكم للبدء بتعديل الأصناف والأسعار، اضغط على زر "دخول مباشر كصاحب مطعم".
                </p>
              </div>
            </div>

            <div className="space-y-2 border-t pt-3 pb-1">
              <button 
                onClick={() => {
                  if (onOwnerLoginSuccess) {
                    onOwnerLoginSuccess(ownerPhone, ownerStore);
                  }
                  if (onCloseOwnerLoginModal) onCloseOwnerLoginModal();
                }} 
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs py-3.5 rounded-xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition"
              >
                <span>تسجيل الدخول وإدارة المتجر 🔑</span>
              </button>

              <button 
                onClick={() => {
                  if (onOwnerLoginSuccess) {
                    onOwnerLoginSuccess('05551234567', ownerStore);
                  }
                  if (onCloseOwnerLoginModal) onCloseOwnerLoginModal();
                }} 
                className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4 text-emerald-600" />
                <span>دخول مباشر كصاحب مطعم (بنقرة واحدة)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
