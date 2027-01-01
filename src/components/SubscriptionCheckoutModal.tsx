import React, { useState } from 'react';
import { 
  X, Check, Star, ShieldCheck, Zap, CreditCard, Lock, Building2,
  RefreshCw, CheckCircle2, Award, ArrowLeft, Mail, User, Phone, MapPin, Sparkles
} from 'lucide-react';
import { SaaSTenant, SiteSettings, SubscriptionPlan } from '../types';
import { initialSubscriptionPlans } from '../data/initialData';
import { soundEngine } from '../lib/soundEffects';
import { saveRestaurantToFirestore } from '../lib/firebase';
import { renewSubscriptionViaMainSiteAPI, verifyAndPreserveSessionTokens } from '../lib/subscriptionApi';
import { showAppToast } from '../utils/uiFeedback';

interface SubscriptionCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenant: SaaSTenant;
  siteSettings: SiteSettings;
  plans?: SubscriptionPlan[];
  initialPlanId?: string;
  initialBillingCycle?: 'monthly' | 'yearly';
  onSubscriptionCompleted?: (updatedTenant: SaaSTenant) => void;
  onTenantUpdated?: (updatedTenant: SaaSTenant) => void;
  showNotification?: (msg: string) => void;
}

export const SubscriptionCheckoutModal: React.FC<SubscriptionCheckoutModalProps> = ({
  isOpen,
  onClose,
  tenant,
  siteSettings,
  plans = initialSubscriptionPlans,
  initialPlanId = 'pro',
  initialBillingCycle = 'yearly',
  onSubscriptionCompleted,
  onTenantUpdated,
  showNotification
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => {
    if (tenant.plan?.toLowerCase().includes('enterprise') || tenant.plan?.includes('مؤسسات')) return 'enterprise';
    if (tenant.plan?.toLowerCase().includes('plus') || tenant.plan?.includes('بلس')) return 'plus';
    if (tenant.plan?.toLowerCase().includes('basic') || tenant.plan?.includes('أساسي')) return 'basic';
    return initialPlanId || 'pro';
  });
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(tenant.type === 'شهري' ? 'monthly' : initialBillingCycle);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'bank' | 'apple'>('card');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  // Form Fields
  const [fullName, setFullName] = useState(tenant.ownerName || 'مدير المطعم');
  const [email, setEmail] = useState(tenant.email || '');
  const [restaurantName, setRestaurantName] = useState(siteSettings.brandName || tenant.name || '');
  const [phone, setPhone] = useState(tenant.phone || siteSettings.phone || '+90 555 123 4567');
  
  // Card Details
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardHolder, setCardHolder] = useState((tenant.ownerName || '').toUpperCase());

  // Confirmed Receipt info
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    planName: string;
    cycle: string;
    total: number;
    invoiceNumber: string;
    date: string;
    newExpiry: string;
  } | null>(null);

  if (!isOpen) return null;

  const selectedPlan = plans.find(p => p.id === selectedPlanId) || plans[1] || initialSubscriptionPlans[1];
  const baseMonthlyPrice = selectedPlan.monthlyPrice;
  const baseYearlyMonthlyPrice = selectedPlan.yearlyPrice;
  const rawSubtotal = billingCycle === 'yearly' ? baseYearlyMonthlyPrice * 12 : baseMonthlyPrice;
  const finalTotal = rawSubtotal;

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '');
    const formatted = value.match(/.{1,4}/g)?.join(' ') || value;
    if (formatted.length <= 19) {
      setCardNumber(formatted);
    }
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 4) value = value.slice(0, 4);
    if (value.length >= 3) {
      value = `${value.slice(0, 2)}/${value.slice(2)}`;
    }
    setCardExpiry(value);
  };

  const handleConfirmAndPay = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim()) {
      if (showNotification) showNotification('يرجى إدخال اسم المشترك بالكامل');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      if (showNotification) showNotification('يرجى إدخال بريد إلكتروني صالح');
      return;
    }
    if (!restaurantName.trim()) {
      if (showNotification) showNotification('يرجى إدخال اسم المطعم / المنشأة');
      return;
    }

    if (paymentMethod === 'card') {
      if (!cardHolder.trim()) {
        if (showNotification) showNotification('يرجى إدخال الاسم المطبوع على البطاقة');
        return;
      }
      if (cardNumber.replace(/\s/g, '').length < 15) {
        if (showNotification) showNotification('يرجى إدخال رقم بطاقة صحيح مكون من 16 رقماً');
        return;
      }
      if (cardCvc.length < 3) {
        if (showNotification) showNotification('يرجى إدخال رمز CVC/CVV المكون من 3 أرقام');
        return;
      }
    }

    setIsProcessing(true);
    try { soundEngine.playRobotChirp(800, 0.1); } catch (err) { /* silent */ }

    // Calculate new expiration date
    const today = new Date();
    const durationDays = billingCycle === 'yearly' ? 365 : 30;
    const newExpDateObj = new Date(today.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const newExpiry = newExpDateObj.toISOString().split('T')[0];
    const invoiceNum = `INV-SAAS-${Math.floor(100000 + Math.random() * 900000)}`;

    const updatedTenant: SaaSTenant = {
      ...tenant,
      name: restaurantName,
      ownerName: fullName,
      email: email,
      phone: phone,
      plan: selectedPlan.name,
      subscriptionPlan: billingCycle === 'yearly' ? 'yearly' : 'monthly',
      type: billingCycle === 'yearly' ? 'سنوي' : 'شهري',
      price: finalTotal,
      expiry: newExpiry,
      subscriptionEndDate: newExpiry,
      status: 'نشط ومفعل',
      isSubscriptionActive: true,
      isAdminPanelEnabled: true,
      isApprovedByAdmin: true,
      lastPaymentId: invoiceNum,
      lastPaymentDate: new Date().toISOString()
    };

    // 🚀 Execute API Call to Main Site Subscription API via secure server proxy
    try {
      const apiResult = await renewSubscriptionViaMainSiteAPI({
        tenantId: String(tenant.id || '1'),
        amountTL: finalTotal,
        planType: selectedPlan.name,
        billingCycle: billingCycle,
        restaurantName,
        customerEmail: email,
        paymentReference: invoiceNum,
      }, updatedTenant);

      if (apiResult.status === 'pending' || !apiResult.success) {
        setIsProcessing(false);
        showAppToast(
          apiResult.message ||
            (apiResult.status === 'pending'
              ? 'تم استلام طلب تجديد الاشتراك وهو قيد المراجعة بانتظار موافقة الإدارة.'
              : 'تعذر تأكيد تجديد الاشتراك حالياً.'),
          apiResult.status === 'pending' ? 'info' : 'error'
        );
        return;
      }

      if (apiResult.newExpiryDate) {
        updatedTenant.expiry = apiResult.newExpiryDate;
        updatedTenant.subscriptionEndDate = apiResult.newExpiryDate;
      }
      if (apiResult.transactionId) {
        updatedTenant.lastPaymentId = apiResult.transactionId;
      }
    } catch (apiErr) {
      console.warn('Direct API renewal notice:', apiErr);
      setIsProcessing(false);
      showAppToast('تعذر الاتصال بخدمة تجديد الاشتراك حالياً.', 'error');
      return;
    }

    // Save to Firestore & local storage & preserve session
    try {
      verifyAndPreserveSessionTokens();
      const restaurantId = String(tenant.id || '1');
      await saveRestaurantToFirestore(restaurantId, {
        id: restaurantId,
        restaurantId: restaurantId,
        name: restaurantName,
        email: email,
        phone: phone,
        isSubscriptionActive: true,
        subscriptionStatus: 'active',
        subscriptionPlan: billingCycle === 'yearly' ? 'yearly' : 'monthly',
        subscriptionEndDate: updatedTenant.subscriptionEndDate || newExpiry,
        plan: selectedPlan.name,
        expiryDate: updatedTenant.expiry || newExpiry,
        lastPaymentId: updatedTenant.lastPaymentId || invoiceNum,
        lastPaymentDate: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      // Update tenant list in localStorage
      const stored = localStorage.getItem('saas_tenants_v1');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            const updatedList = parsed.map((t: SaaSTenant) => t.id === tenant.id ? updatedTenant : t);
            localStorage.setItem('saas_tenants_v1', JSON.stringify(updatedList));
          }
        } catch {}
      }
    } catch (err) {
      console.warn('Firestore update note on checkout:', err);
    }

    setTimeout(() => {
      setIsProcessing(false);
      setIsSuccess(true);
      setConfirmedReceipt({
        planName: selectedPlan.name,
        cycle: billingCycle === 'yearly' ? 'اشتراك سنوي (365 يوم)' : 'اشتراك شهري (30 يوم)',
        total: finalTotal,
        invoiceNumber: updatedTenant.lastPaymentId || invoiceNum,
        date: new Date().toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' }),
        newExpiry: updatedTenant.expiry || newExpiry
      });

      verifyAndPreserveSessionTokens();
      try { soundEngine.playCashRegisterSound(); } catch (err) { /* silent */ }
      if (onSubscriptionCompleted) {
        onSubscriptionCompleted(updatedTenant);
      }
      if (onTenantUpdated) {
        onTenantUpdated(updatedTenant);
      }
      if (showNotification) {
        showNotification(`🎉 مبروك! تم تجديد وتفعيل اشتراك ${selectedPlan.name} لمطعم ${restaurantName} بنجاح حتى ${updatedTenant.expiry || newExpiry}!`);
      }
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-5 bg-white/80 backdrop-blur-md overflow-y-auto animate-fadeIn dir-rtl font-cairo text-right">
      <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        
        {/* Modal Top Header */}
        <div className="bg-white p-5 sm:p-6 text-slate-900 border-b border-slate-200 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-black text-xl sm:text-2xl shadow-sm shrink-0">
                <Zap className="w-6 h-6 fill-slate-950 stroke-slate-950" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full font-black uppercase tracking-wider">
                    الدفع والتجديد المباشر في المنصة ⚡
                  </span>
                  <span className="text-[11px] text-slate-500 hidden sm:inline">
                    تفعيل فوري 100% بدون أي تحويل خارجي
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
                  تجديد وتفعيل اشتراك المنظومة الرقمية
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          
          {isSuccess && confirmedReceipt ? (
            /* 🎉 Success State Receipt */
            <div className="space-y-6 py-6 text-center animate-fadeIn">
              <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner ring-8 ring-emerald-50">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <span className="bg-emerald-50 text-emerald-700 font-black text-xs px-3.5 py-1 rounded-full border border-emerald-200 inline-block">
                  تم السداد والتفعيل بنجاح في السيرفر ⚡
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                  أهلاً بك في {confirmedReceipt.planName}!
                </h2>
                <p className="text-slate-600 text-xs sm:text-sm max-w-lg mx-auto">
                  تمت معالجة اشتراكك وتحديث حساب المطعم فورياً. حسابك الآن نشط وصالح حتى تاريخ: <strong className="text-emerald-700 font-mono font-black">{confirmedReceipt.newExpiry}</strong>
                </p>
              </div>

              {/* Receipt Details Box */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs text-right space-y-3 max-w-md mx-auto">
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <span className="text-slate-500 font-bold">رقم الفاتورة المرجعي:</span>
                  <span className="font-mono font-black text-slate-900">{confirmedReceipt.invoiceNumber}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <span className="text-slate-500 font-bold">اسم المنشأة:</span>
                  <span className="font-bold text-slate-900">{restaurantName}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <span className="text-slate-500 font-bold">نوع الباقة ودورة الفوترة:</span>
                  <span className="font-bold text-indigo-600">{confirmedReceipt.planName} ({confirmedReceipt.cycle})</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <span className="text-slate-500 font-bold">تاريخ السداد:</span>
                  <span className="font-bold text-slate-800">{confirmedReceipt.date}</span>
                </div>
                <div className="flex justify-between items-center pt-1 text-sm">
                  <span className="font-black text-slate-800">المبلغ المدفوع:</span>
                  <span className="font-black text-emerald-600 text-base">{confirmedReceipt.total} {siteSettings.currency}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-white text-slate-900 border border-slate-200 text-xs font-black transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>متابعة العمل في لوحة التحكم</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-slate-200 text-slate-800 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>طباعة إيصال الفاتورة 🧾</span>
                </button>
              </div>
            </div>
          ) : (
            /* 💳 In-App Checkout Form */
            <form onSubmit={handleConfirmAndPay} className="space-y-6">
              
              {/* STEP 1: Plan & Billing Toggle */}
              <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <h3 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>1. اختر الباقة ودورة الفوترة</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      وفر 20% عند اختيار الاشتراك السنوي الشامل.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 bg-slate-200/80 p-1 rounded-2xl">
                    <button
                      type="button"
                      onClick={() => setBillingCycle('monthly')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        billingCycle === 'monthly'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      شهري
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle('yearly')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                        billingCycle === 'yearly'
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>سنوي</span>
                      <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                        توفير 20%
                      </span>
                    </button>
                  </div>
                </div>

                {/* Plan Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {plans.map((plan) => {
                    const isSelected = selectedPlanId === plan.id;
                    const isPopular = plan.popular || plan.id === 'pro';
                    const planPrice = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;

                    return (
                      <div
                        key={plan.id}
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`relative rounded-2xl p-4 border-2 transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/50 shadow-md ring-2 ring-indigo-600/10'
                            : 'border-slate-200 hover:border-indigo-300 bg-white'
                        }`}
                      >
                        {isPopular && (
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1 uppercase">
                            <Star className="w-2.5 h-2.5 fill-slate-950" />
                            الأكثر طلباً
                          </span>
                        )}

                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h4 className="font-black text-slate-900 text-xs sm:text-sm">
                              {plan.name}
                            </h4>
                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              isSelected ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white'
                            }`}>
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </div>
                          </div>

                          <div>
                            <div className="flex items-baseline gap-1">
                              <span className="text-xl sm:text-2xl font-black text-slate-900">{planPrice}</span>
                              <span className="text-xs font-bold text-indigo-600">{siteSettings.currency}</span>
                              <span className="text-[10px] text-slate-500">/ شهرياً</span>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {billingCycle === 'yearly' 
                                ? `دفع سنوي (${(planPrice * 12).toLocaleString()} ${siteSettings.currency})`
                                : 'دفع شهري مرن'}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-slate-200/80 space-y-1 text-[10px] text-slate-600">
                            {plan.features.slice(0, 3).map((feat, idx) => (
                              <div key={idx} className="flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-600 shrink-0 stroke-[2.5]" />
                                <span className="truncate">{feat}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* STEP 2: Subscriber & Account Information */}
              <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3.5">
                <h3 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <User className="w-4 h-4 text-indigo-600" />
                  <span>2. بيانات المشترك والمنشأة</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">اسم المدير / صاحب الحساب:</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="أحمد محمد"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">البريد الإلكتروني للفوترة والتفعيل:</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@restaurant.com"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dir-ltr text-right"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">اسم المطعم / المنشأة:</label>
                    <input
                      type="text"
                      required
                      value={restaurantName}
                      onChange={(e) => setRestaurantName(e.target.value)}
                      placeholder="مطعم شاورما السلطان"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">رقم الهاتف / الواتساب للإشعارات:</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+90 555 000 0000"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dir-ltr text-right"
                    />
                  </div>
                </div>
              </div>

              {/* STEP 3: Payment Method & Details */}
              <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <h3 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-indigo-600" />
                    <span>3. طريقة الدفع الإلكتروني الآمن</span>
                  </h3>
                  <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-emerald-200 self-start sm:self-auto">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>تشفير 256-bit SSL آمن 100%</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-2.5 rounded-2xl border text-xs font-black flex flex-col items-center gap-1 transition cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950 shadow-xs'
                        : 'border-slate-200 text-slate-600 hover:bg-white'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-indigo-600" />
                    <span>بطاقة ائتمان / مدى</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('apple')}
                    className={`p-2.5 rounded-2xl border text-xs font-black flex flex-col items-center gap-1 transition cursor-pointer ${
                      paymentMethod === 'apple'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950 shadow-xs'
                        : 'border-slate-200 text-slate-600 hover:bg-white'
                    }`}
                  >
                    <Lock className="w-4 h-4 text-slate-900" />
                    <span>Apple / GPay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bank')}
                    className={`p-2.5 rounded-2xl border text-xs font-black flex flex-col items-center gap-1 transition cursor-pointer ${
                      paymentMethod === 'bank'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950 shadow-xs'
                        : 'border-slate-200 text-slate-600 hover:bg-white'
                    }`}
                  >
                    <Building2 className="w-4 h-4 text-blue-600" />
                    <span>تحويل بنكي رسمي</span>
                  </button>
                </div>

                {paymentMethod === 'card' && (
                  <div className="space-y-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 text-xs">
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">
                        الاسم المطبوع على البطاقة:
                      </label>
                      <input
                        type="text"
                        required
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                        placeholder="RESTAURANT OWNER"
                        className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-bold uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-bold mb-1">
                        رقم البطاقة:
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={19}
                        value={cardNumber}
                        onChange={handleCardNumberChange}
                        placeholder="4532 •••• •••• 8890"
                        className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-mono text-sm tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dir-ltr text-right"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-700 font-bold mb-1">تاريخ الانتهاء:</label>
                        <input
                          type="text"
                          required
                          maxLength={5}
                          value={cardExpiry}
                          onChange={handleExpiryChange}
                          placeholder="MM/YY"
                          className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-mono text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-bold mb-1">رمز الأمان (CVC):</label>
                        <input
                          type="password"
                          required
                          maxLength={4}
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                          placeholder="•••"
                          className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-mono text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === 'apple' && (
                  <div className="bg-white text-slate-900 border border-slate-200 shadow-xs p-4 rounded-2xl text-center space-y-2">
                    <p className="text-xs">سيتم استخدام بطاقتك الافتراضية المحفوظة في محفظة Apple Pay أو Google Wallet لإتمام العملية فورياً.</p>
                  </div>
                )}

                {paymentMethod === 'bank' && (
                  <div className="bg-blue-50/70 border border-blue-200 p-3.5 rounded-2xl text-xs text-blue-950 space-y-1.5">
                    <div className="flex justify-between font-mono">
                      <span>البنك:</span>
                      <span className="font-bold">Ziraat Bankası / Kuveyt Türk</span>
                    </div>
                    <div className="flex justify-between font-mono">
                      <span>الآيبان IBAN:</span>
                      <span className="font-bold font-mono">TR62 0001 0090 1234 5678 9001 01</span>
                    </div>
                    <div className="flex justify-between font-mono">
                      <span>اسم المستفيد:</span>
                      <span className="font-bold">MENU PRO DIGITAL SOLUTIONS</span>
                    </div>
                    <p className="text-[10px] text-blue-700 pt-1">يتم تأكيد التفعيل فور استلام الحوالة، أو يمكنك إرفاق الإشعار للتفعيل الآلي الفوري.</p>
                  </div>
                )}
              </div>

              {/* Price Calculation & Submit Button */}
              <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span>المبلغ الإجمالي المبدئي:</span>
                  <span className="font-mono font-bold">{rawSubtotal} {siteSettings.currency}</span>
                </div>

                <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                  <div>
                    <span className="font-black text-slate-900 text-sm sm:text-base block">المبلغ الإجمالي المستحق:</span>
                    <span className="text-[10px] text-slate-500">يشمل السيرفر السحابي والدعم الفني</span>
                  </div>
                  <div className="text-left dir-ltr">
                    <span className="text-2xl sm:text-3xl font-black text-indigo-700 font-mono">
                      {finalTotal}
                    </span>
                    <span className="text-xs font-bold text-slate-600 ml-1">{siteSettings.currency}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm sm:text-base shadow-xl shadow-amber-400/25 transition-all transform active:scale-98 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span>جارٍ معالجة الدفع وتفعيل المنظومة...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-5 h-5 fill-slate-950 stroke-slate-950" />
                      <span>تأكيد الاشتراك وتفعيل الباقة فوراً 🚀</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-4 text-slate-600 text-[10px] pt-1">
                  <span className="flex items-center gap-1 font-bold text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>PCI-DSS معتمد</span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-bold text-slate-500">
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                    <span>ضمان استرجاع 14 يوم</span>
                  </span>
                </div>
              </div>

            </form>
          )}

        </div>

      </div>
    </div>
  );
};
