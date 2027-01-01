import React, { useState } from 'react';
import { 
  CreditCard, Check, Star, ShieldCheck, Zap, Lock, Building2,
  RefreshCw, CheckCircle2, Award, ArrowLeft, Mail, User, Phone, MapPin, 
  Sparkles, Calendar, Clock, DollarSign, Download, ArrowUpRight, HelpCircle
} from 'lucide-react';
import { SaaSTenant, SiteSettings, SubscriptionPlan } from '../../types';
import { initialSubscriptionPlans } from '../../data/initialData';
import { soundEngine } from '../../lib/soundEffects';
import { saveRestaurantToFirestore } from '../../lib/firebase';
import { renewSubscriptionViaMainSiteAPI, fetchSubscriptionStatusFromServer } from '../../lib/subscriptionApi';
import { calculateSubscriptionDaysRemaining, isSubscriptionExpired } from '../../lib/firebase';

interface AdminSubscriptionSectionProps {
  tenant: SaaSTenant;
  siteSettings: SiteSettings;
  plans?: SubscriptionPlan[];
  onTenantUpdated?: (updatedTenant: SaaSTenant) => void;
  showNotification?: (msg: string) => void;
}

export const AdminSubscriptionSection: React.FC<AdminSubscriptionSectionProps> = ({
  tenant,
  siteSettings,
  plans = initialSubscriptionPlans,
  onTenantUpdated,
  showNotification
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => {
    if (tenant.plan?.toLowerCase().includes('enterprise') || tenant.plan?.includes('مؤسسات') || tenant.plan?.includes('ملكية')) return 'enterprise';
    if (tenant.plan?.toLowerCase().includes('plus') || tenant.plan?.includes('بلس')) return 'plus';
    if (tenant.plan?.toLowerCase().includes('basic') || tenant.plan?.includes('أساسي')) return 'basic';
    return 'pro';
  });
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(tenant.type === 'شهري' ? 'monthly' : 'yearly');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'bank' | 'apple'>('card');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState<boolean>(false);
  const [pendingNotice, setPendingNotice] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  // Form Fields
  const [fullName, setFullName] = useState(tenant.ownerName || 'مدير المطعم');
  const [email, setEmail] = useState(tenant.email || 'admin@menupro.app');
  const [restaurantName, setRestaurantName] = useState(siteSettings.brandName || tenant.name || 'مطعمي');
  const [phone, setPhone] = useState(tenant.phone || siteSettings.phone || '+90 555 123 4567');
  
  // Card Details
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardHolder, setCardHolder] = useState((tenant.ownerName || 'RESTAURANT OWNER').toUpperCase());

  // Confirmed Receipt info
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    planName: string;
    cycle: string;
    total: number;
    invoiceNumber: string;
    date: string;
    newExpiry: string;
  } | null>(null);

  const daysRemaining = calculateSubscriptionDaysRemaining(tenant.expiry);
  const isExpired = isSubscriptionExpired(tenant.expiry);

  const selectedPlan = plans.find(p => p.id === selectedPlanId) || plans[1] || initialSubscriptionPlans[1];
  const baseMonthlyPrice = selectedPlan.monthlyPrice;
  const baseYearlyMonthlyPrice = selectedPlan.yearlyPrice;
  const rawSubtotal = billingCycle === 'yearly' ? baseYearlyMonthlyPrice * 12 : baseMonthlyPrice;
  const finalTotal = rawSubtotal;

  const handleCompleteSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

    try {
      soundEngine?.playClick?.();

      const durationDays = billingCycle === 'yearly' ? 365 : 30;
      const calculatedExpiryDate = new Date();
      calculatedExpiryDate.setDate(calculatedExpiryDate.getDate() + durationDays);
      const newExpiryStr = calculatedExpiryDate.toISOString().split('T')[0];

      // 1. Call real Main Site SaaS Renewal API
      setPendingNotice('');
      const invRef = `INV-MP-${Date.now().toString().slice(-6)}`;
      const apiResult = await renewSubscriptionViaMainSiteAPI(
        {
          tenantId: String(tenant.id),
          amountTL: finalTotal,
          planType: selectedPlan.name,
          billingCycle: billingCycle,
          restaurantName: restaurantName,
          customerEmail: email,
          paymentReference: invRef,
        },
        tenant
      );

      // Respect HTTP 202 pending approval or failed response — NEVER auto-activate locally
      if (apiResult.status === 'pending') {
        setPendingNotice(
          apiResult.message ||
            'تم استلام طلب تجديد الاشتراك وهو الآن قيد المراجعة بانتظار موافقة الإدارة.'
        );
        showNotification?.(
          apiResult.message ||
            'تم إرسال طلب التجديد وهو قيد المراجعة بانتظار موافقة الإدارة.'
        );
        return;
      }

      if (!apiResult.success) {
        showNotification?.(
          apiResult.message || 'تعذر تأكيد تجديد الاشتراك من الموقع الرئيسي. يرجى المحاولة لاحقاً.'
        );
        return;
      }

      // 2. Prepare updated tenant (only after main site confirmed active/paid/approved)
      const effectiveExpiry = apiResult.newExpiryDate || newExpiryStr;
      const updatedTenant: SaaSTenant = {
        ...tenant,
        name: restaurantName,
        ownerName: fullName,
        email: email,
        phone: phone,
        plan: selectedPlan.name,
        price: finalTotal,
        type: billingCycle === 'yearly' ? 'سنوي' : 'شهري',
        status: 'نشط ومفعل',
        expiry: effectiveExpiry,
        isApprovedByAdmin: true,
        isAdminPanelEnabled: true,
      };

      // 3. Save to Firestore
      try {
        await saveRestaurantToFirestore(String(tenant.id), {
          name: restaurantName,
          brandName: restaurantName,
          slug: tenant.slug || siteSettings.slug || 'restaurant',
          plan: selectedPlan.name,
          isSubscriptionActive: true,
          expiryDate: effectiveExpiry,
          subscriptionEndDate: effectiveExpiry,
          subscriptionStatus: 'active',
          subscriptionPlan: billingCycle === 'yearly' ? 'yearly' : 'monthly',
          updatedAt: new Date().toISOString(),
        });
      } catch (fErr) {
        console.warn('Firestore sync note in in-page checkout:', fErr);
      }

      // 4. Update local storage
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem('saas_tenants_v1');
          if (stored) {
            const list: SaaSTenant[] = JSON.parse(stored);
            const idx = list.findIndex(t => t.id === tenant.id);
            if (idx >= 0) {
              list[idx] = updatedTenant;
              localStorage.setItem('saas_tenants_v1', JSON.stringify(list));
            }
          }
        } catch {}
      }

      // 5. Build confirmation receipt
      setConfirmedReceipt({
        planName: selectedPlan.name,
        cycle: billingCycle === 'yearly' ? 'اشتراك سنوي (12 شهر)' : 'اشتراك شهري',
        total: finalTotal,
        invoiceNumber: apiResult.transactionId || invRef,
        date: new Date().toLocaleDateString('ar-EG-u-nu-latn'),
        newExpiry: effectiveExpiry,
      });

      onTenantUpdated?.(updatedTenant);
      setIsSuccess(true);
      soundEngine?.playSuccess?.();
      showNotification?.('تم تجديد وتفعيل الاشتراك بنجاح! تم حفظ التغييرات سحابياً ✅');
    } catch (err: any) {
      console.error('Subscription renewal failed:', err);
      soundEngine?.playClick?.();
      showNotification?.(`حدث خطأ أثناء التجديد: ${err.message || 'فشل الاتصال'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      
      {/* 🌟 1. Header Banner */}
      <div className="bg-white text-slate-900 rounded-3xl p-6 border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-black shadow-xs text-2xl shrink-0">
              <CreditCard className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                  إدارة وتجديد اشتراك المنظومة الرقمية (Subscription Plans)
                </h1>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-black ${
                  isExpired ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}>
                  {isExpired ? 'منتهي الصلاحية' : `نشط ومتبقي ${daysRemaining} يوم`}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                تجديد مباشر داخلياً بدون وسطاء، ترقية الباقات، فتح ميزات الذكاء الاصطناعي وربط الدومينات الخاصة، مع إصدار فوري للفواتير الرقمية الرسمية.
              </p>
            </div>
          </div>

          <div className="bg-white px-4 py-2.5 rounded-2xl border border-slate-200 text-start shadow-xs space-y-2">
            <div>
              <span className="text-[10px] text-slate-500 block font-bold">الباقة الحالية</span>
              <span className="text-sm font-black text-slate-900 block">{tenant.plan || 'الباقة المتوسطة Pro'}</span>
              <span className="text-[10px] text-slate-500 font-mono block">تاريخ الانتهاء: {tenant.expiry || '—'}</span>
            </div>
            <button
              type="button"
              disabled={isRefreshingStatus}
              onClick={async () => {
                setIsRefreshingStatus(true);
                try {
                  const res = await fetchSubscriptionStatusFromServer(String(tenant.id), true);
                  if (res.approved && res.tenantUpdate) {
                    const updated: SaaSTenant = { ...tenant, ...(res.tenantUpdate as Partial<SaaSTenant>) };
                    setPendingNotice('');
                    onTenantUpdated?.(updated);
                    showNotification?.('تم تأكيد تفعيل الاشتراك من الموقع الرئيسي ✅');
                  } else if (res.success) {
                    showNotification?.(
                      res.status === 'pending'
                        ? 'الطلب لا يزال قيد المراجعة لدى الإدارة.'
                        : `حالة الاشتراك الحالية: ${res.status || 'غير مفعّل'}`
                    );
                  } else {
                    showNotification?.(res.error || 'تعذر تحديث حالة الاشتراك حالياً.');
                  }
                } finally {
                  setIsRefreshingStatus(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStatus ? 'animate-spin' : ''}`} />
              <span>تحديث الحالة</span>
            </button>
          </div>
        </div>
      </div>

      {pendingNotice && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl p-4 text-xs font-bold flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{pendingNotice}</span>
        </div>
      )}

      {/* 🌟 2. Success Invoice View (if just renewed) */}
      {isSuccess && confirmedReceipt ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-emerald-500 shadow-xl space-y-6 text-center animate-fadeIn">
          <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-3xl font-black shadow-inner">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-900">تم تجديد وتفعيل الاشتراك بنجاح! 🎉</h2>
            <p className="text-sm text-slate-500 mt-1">
              تم تحديث حالة المطعم في قاعدة البيانات السحابية وتم تمديد الصلاحية حتى <strong className="text-emerald-700 font-mono">{confirmedReceipt.newExpiry}</strong>
            </p>
          </div>

          {/* Receipt Details Box */}
          <div className="max-w-md mx-auto bg-white rounded-2xl p-5 border border-slate-200 text-right space-y-2.5 text-xs text-slate-700">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="font-bold text-slate-500">رقم الفاتورة:</span>
              <span className="font-mono font-black text-slate-900">{confirmedReceipt.invoiceNumber}</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="font-bold text-slate-500">الباقة المفعلة:</span>
              <span className="font-black text-purple-900">{confirmedReceipt.planName}</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="font-bold text-slate-500">دورة الفوترة:</span>
              <span className="font-bold text-slate-800">{confirmedReceipt.cycle}</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="font-bold text-slate-500">المبلغ المدفوع:</span>
              <span className="font-black text-emerald-700 text-base">{confirmedReceipt.total} {siteSettings.currency || '$'}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-500">تاريخ التجديد الجديد:</span>
              <span className="font-mono font-black text-emerald-700">{confirmedReceipt.newExpiry}</span>
            </div>
          </div>

          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsSuccess(false)}
              className="px-6 py-2.5 bg-white hover:bg-white text-slate-900 border border-slate-200 rounded-2xl font-black text-xs transition shadow-sm cursor-pointer"
            >
              العودة للوحة الباقات
            </button>
          </div>
        </div>
      ) : (
        /* 🌟 3. Plans Grid & Renewal Form */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Plan Selector & Features (7 Cols) */}
          <div className="lg:col-span-7 space-y-5">
            
            {/* Billing Cycle Switcher (شهري / سنوي) */}
            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-800 pr-2">اختر دورة الفوترة:</span>
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                    billingCycle === 'monthly'
                      ? 'bg-white text-purple-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  اشتراك شهري
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                    billingCycle === 'yearly'
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>اشتراك سنوي</span>
                  <span className="text-[10px] bg-emerald-700 text-white px-1.5 py-0.2 rounded-full font-bold">
                    وفر شهرين 🎁
                  </span>
                </button>
              </div>
            </div>

            {/* Plans Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {plans.map((p) => {
                const isSelected = selectedPlanId === p.id;
                const price = billingCycle === 'yearly' ? p.yearlyPrice * 12 : p.monthlyPrice;
                const monthlyEquiv = billingCycle === 'yearly' ? p.yearlyPrice : p.monthlyPrice;

                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPlanId(p.id)}
                    className={`rounded-3xl p-5 border-2 transition-all cursor-pointer flex flex-col justify-between space-y-4 relative ${
                      isSelected
                        ? 'border-purple-600 bg-purple-50/40 shadow-lg scale-[1.02]'
                        : 'border-slate-200 bg-white hover:border-purple-300 shadow-2xs'
                    }`}
                  >
                    {p.badge && (
                      <div className="absolute -top-3 right-4 bg-gradient-to-r from-amber-500 to-amber-500 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-xs">
                        {p.badge}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-black text-sm text-slate-900">{p.name}</span>
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                          isSelected ? 'bg-purple-600 border-purple-600 text-white' : 'border-slate-300 bg-white'
                        }`}>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 min-h-[32px]">{p.description}</p>
                      
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black text-slate-900">{monthlyEquiv}</span>
                          <span className="text-xs font-bold text-slate-500">{siteSettings.currency || '$'} / شهر</span>
                        </div>
                        {billingCycle === 'yearly' && (
                          <span className="text-[10px] text-emerald-700 font-bold block mt-0.5">
                            {price} {siteSettings.currency || '$'} تدفع سنوياً
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                      {p.features?.slice(0, 4).map((feat, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Plan Guarantee Banner */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-950">
              <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
              <div className="text-xs">
                <span className="font-black block">ضمان استقرار الخدمة 99.9% والنسخ الاحتياطي السحابي</span>
                <span className="text-emerald-700 text-[11px]">يتم حفظ بيانات منيو مطعمك وطلباتك بصورة مشفرة وآمنة على مدار الساعة.</span>
              </div>
            </div>

          </div>

          {/* Right Column: Checkout Form (5 Cols) */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md space-y-5">
              
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-purple-600" />
                  <h3 className="font-black text-sm text-slate-900">بيانات التجديد والدفع المباشر</h3>
                </div>
                <span className="text-[11px] font-mono bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md font-bold">
                  دفع آمن 256-bit
                </span>
              </div>

              <form onSubmit={handleCompleteSubscription} className="space-y-4">
                
                {/* Restaurant Info */}
                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">اسم المطعم</label>
                    <input
                      type="text"
                      value={restaurantName}
                      onChange={(e) => setRestaurantName(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">اسم المسؤول</label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">رقم الهاتف / واتساب</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 dir-ltr text-right"
                      />
                    </div>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="pt-2 border-t border-slate-100">
                  <label className="text-[11px] font-bold text-slate-600 block mb-2">طريقة الدفع:</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`p-2 rounded-xl border text-center text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                        paymentMethod === 'card'
                          ? 'bg-purple-50 border-purple-500 text-purple-900 font-black'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span className="text-[10px]">بطاقة بنكية</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bank')}
                      className={`p-2 rounded-xl border text-center text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                        paymentMethod === 'bank'
                          ? 'bg-purple-50 border-purple-500 text-purple-900 font-black'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                      <span className="text-[10px]">تحويل بنكي IBAN</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('apple')}
                      className={`p-2 rounded-xl border text-center text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                        paymentMethod === 'apple'
                          ? 'bg-purple-50 border-purple-500 text-purple-900 font-black'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <Zap className="w-4 h-4" />
                      <span className="text-[10px]">دفع سريع</span>
                    </button>
                  </div>
                </div>

                {/* Card Fields (Mock card simulation) */}
                {paymentMethod === 'card' && (
                  <div className="space-y-2 bg-white p-3 rounded-2xl border border-slate-200">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">اسم حامل البطاقة</label>
                      <input
                        type="text"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                        placeholder="NAME ON CARD"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-purple-500 font-mono uppercase"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">رقم البطاقة (16 رقم)</label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4532 •••• •••• 8892"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-purple-500 font-mono dir-ltr text-right"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-600 block mb-1">الصلاحية (MM/YY)</label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="12/28"
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-purple-500 font-mono text-center"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-600 block mb-1">رمز الأمان (CVC)</label>
                        <input
                          type="password"
                          maxLength={4}
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          placeholder="•••"
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-purple-500 font-mono text-center"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Bank IBAN Details */}
                {paymentMethod === 'bank' && (
                  <div className="bg-amber-50/80 border border-amber-200 p-3.5 rounded-2xl space-y-1.5 text-xs text-amber-950">
                    <span className="font-black block">حساب التحويل البنكي الرسمي:</span>
                    <p className="font-mono text-[11px] font-bold text-slate-900 bg-white p-2 rounded-lg border border-amber-200 dir-ltr text-center">
                      TR94 0001 0090 1234 5678 5001 01
                    </p>
                    <p className="text-[10px] text-amber-800">
                      اسم المستفيد: حساب المنظومة السحابية المعتمد • Ziraat Bankası
                    </p>
                  </div>
                )}

                {/* Summary Box */}
                <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>الباقة:</span>
                    <span className="font-bold text-slate-900">{selectedPlan.name} ({billingCycle === 'yearly' ? 'سنوي' : 'شهري'})</span>
                  </div>
                  <div className="flex justify-between items-baseline border-t border-slate-200 pt-2">
                    <span className="font-black text-slate-900">الإجمالي النهائي:</span>
                    <span className="text-xl font-black text-purple-900">
                      {finalTotal} <span className="text-xs text-slate-500">{siteSettings.currency || '$'}</span>
                    </span>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-3 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-2xl font-black text-sm shadow-md transition transform active:scale-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                      <span>جاري المعالجة والربط السحابي...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-slate-950" />
                      <span>تأكيد وتجديد الاشتراك فورياً ⚡</span>
                    </>
                  )}
                </button>

              </form>

            </div>
          </div>

        </div>
      )}

    </div>
  );
};
