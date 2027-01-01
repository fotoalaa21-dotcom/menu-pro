import React, { useState } from 'react';
import { SubscriptionPlan, SiteSettings } from '../types';
import {
  CreditCard, Check, ShieldCheck, Zap, ArrowRight, Lock,
  CheckCircle2, User, Mail, Phone, Building2,
  MapPin, HelpCircle, Star, Crown, ArrowLeft, RefreshCw,
  Clock, Award, Upload, Image as ImageIcon, X, FileCheck
} from 'lucide-react';
import { soundEngine } from '../lib/soundEffects';
import { processAndUploadImage } from '../utils/imageUpload';
import { authorizedFetch } from '../lib/firebase';

interface SubscriptionCheckoutPageProps {
  plans: SubscriptionPlan[];
  siteSettings: SiteSettings;
  defaultPlanId?: string;
  defaultBillingCycle?: 'monthly' | 'yearly';
  onCompleteSubscription: (planId: string, billingCycle: 'monthly' | 'yearly', subscriberInfo: SubscriberInfo) => void;
  onCancel?: () => void;
  showNotification: (msg: string) => void;
}

export interface SubscriberInfo {
  fullName: string;
  email: string;
  phone: string;
  restaurantName: string;
  country: string;
  city: string;
}

export const SubscriptionCheckoutPage: React.FC<SubscriptionCheckoutPageProps> = ({
  plans,
  siteSettings,
  defaultPlanId = 'pro',
  defaultBillingCycle = 'yearly',
  onCompleteSubscription,
  onCancel,
  showNotification
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(defaultBillingCycle);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(defaultPlanId);

  const [subscriberInfo, setSubscriberInfo] = useState<SubscriberInfo>({
    fullName: '',
    email: '',
    phone: '',
    restaurantName: siteSettings.brandName || '',
    country: 'تركيا',
    city: 'إسطنبول'
  });

  const [paymentMethod, setPaymentMethod] = useState<'card' | 'apple' | 'bank'>('card');
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [saveCardForFuture, setSaveCardForFuture] = useState(true);

  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string>('');

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [confirmedDetails, setConfirmedDetails] = useState<any>(null);

  const selectedPlan = plans.find(p => p.id === selectedPlanId) || plans[0] || {
    id: 'pro',
    name: 'الباقة الاحترافية Pro',
    monthlyPrice: 89,
    yearlyPrice: 69,
    features: ['طاولات غير محدودة', 'نظام كاشير POS وطباعة', 'شاشة مطبخ KDS', 'دعم فني 24/7']
  };

  const basePricePerMonth = billingCycle === 'yearly'
    ? (selectedPlan.yearlyPrice || selectedPlan.monthlyPrice * 0.8)
    : selectedPlan.monthlyPrice;

  const totalMonths = billingCycle === 'yearly' ? 12 : 1;
  const rawSubtotal = basePricePerMonth * totalMonths;
  const finalTotal = rawSubtotal;

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 16) value = value.slice(0, 16);
    const formatted = value.match(/.{1,4}/g)?.join(' ') || value;
    setCardNumber(formatted);
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 4) value = value.slice(0, 4);
    if (value.length >= 3) {
      value = `${value.slice(0, 2)}/${value.slice(2)}`;
    }
    setCardExpiry(value);
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showNotification('يرجى اختيار ملف صورة صالح لإيصال التحويل');
      return;
    }
    setReceiptFileName(file.name);
    try {
      const res = await processAndUploadImage(file, {
        restaurantId: 'billing_receipts',
        customName: 'dekont',
        maxWidth: 1000,
        maxHeight: 1200,
        quality: 0.8,
        maxDataUrlBytes: 220 * 1024,
      });
      if (res.url) {
        setReceiptImage(res.url);
        showNotification('تم ضغط ورفع صورة إيصال التحويل بنجاح');
      }
    } catch {
      showNotification('تعذر معالجة الصورة، يرجى المحاولة بصورة أخرى');
    }
  };

  const handleSubmitSubscription = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!subscriberInfo.fullName.trim()) {
      showNotification('يرجى إدخال اسم المشترك بالكامل');
      return;
    }
    if (!subscriberInfo.email.trim() || !subscriberInfo.email.includes('@')) {
      showNotification('يرجى إدخال بريد إلكتروني صالح');
      return;
    }
    if (paymentMethod === 'bank' && !receiptImage) {
      showNotification('يرجى رفع صورة إيصال التحويل البنكي قبل تأكيد الطلب');
      return;
    }

    setIsProcessing(true);
    try { soundEngine.playRobotChirp(800, 0.1); } catch { /* silent */ }

    try {
      const res = await authorizedFetch('/api/v1/saas/renew-subscription-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: selectedPlan.name,
          planType: selectedPlan.id,
          billingCycle,
          amount: finalTotal,
          amountTL: finalTotal,
          restaurantName: subscriberInfo.restaurantName,
          customerEmail: subscriberInfo.email,
          paymentReference: receiptImage || 'online_checkout',
          paymentConfirmed: false,
        }),
      });

      const data = await res.json().catch(() => ({}));
      setIsProcessing(false);
      setIsSuccess(true);
      const invNumber = `INV-${Math.floor(100000 + Math.random() * 900000)}`;
      setConfirmedDetails({
        planName: selectedPlan.name,
        cycle: billingCycle === 'yearly' ? 'اشتراك سنوي' : 'اشتراك شهري',
        total: finalTotal,
        invoiceNumber: invNumber,
        paymentMethod,
        isPendingBank: true,
        receiptImage,
        date: new Date().toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' })
      });

      try { soundEngine.playCashRegisterSound(); } catch { /* silent */ }
      onCompleteSubscription(selectedPlan.id, billingCycle, subscriberInfo);
      showNotification('تم إرسال طلب الاشتراك بنجاح وهو بانتظار موافقة الإدارة (Pending).');
    } catch (err: any) {
      setIsProcessing(false);
      showNotification(err?.message || 'تعذر إرسال طلب الاشتراك للسيرفر.');
    }
  };

  if (isSuccess && confirmedDetails) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4 animate-fadeIn dir-rtl font-cairo text-right">
        <div className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-200 shadow-xl space-y-6 text-center">
          <div className={`w-20 h-20 rounded-2xl flex items-center justify-center mx-auto border ${
            confirmedDetails.isPendingBank
              ? 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]'
              : 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
          }`}>
            {confirmedDetails.isPendingBank ? (
              <Clock className="w-10 h-10" />
            ) : (
              <CheckCircle2 className="w-10 h-10" />
            )}
          </div>

          <div className="space-y-2">
            <span className={`font-black text-xs px-3.5 py-1 rounded-md border inline-block ${
              confirmedDetails.isPendingBank
                ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                : 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
            }`}>
              {confirmedDetails.isPendingBank
                ? 'بانتظار تأكيد وتفعيل الإدارة'
                : 'تم الدفع وتفعيل المنظومة السحابية بنجاح'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              {confirmedDetails.isPendingBank
                ? 'تم استلام طلب التجديد وإيصال التحويل بنجاح!'
                : `أهلاً بك في باقة ${confirmedDetails.planName}!`}
            </h2>
            <p className="text-[#475569] text-sm max-w-lg mx-auto">
              {confirmedDetails.isPendingBank
                ? 'تم رفع إيصال الدفع البنكي وسيردك إشعار فور مراجعة وتأكيد التحويل من الإدارة.'
                : `تمت معالجة اشتراكك بنجاح. تم إرسال نسخة الفاتورة الإلكترونية إلى بريدك الإلكتروني: ${subscriberInfo.email}`}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-xs text-right space-y-3 max-w-md mx-auto">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="text-[#64748B] font-bold">رقم الفاتورة المرجعي:</span>
              <span className="font-mono font-black text-slate-900 tabular-nums">{confirmedDetails.invoiceNumber}</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="text-[#64748B] font-bold">اسم المطعم / المنشأة:</span>
              <span className="font-bold text-slate-900">{subscriberInfo.restaurantName}</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="text-[#64748B] font-bold">نوع الخطة والفوترة:</span>
              <span className="font-black text-[#D97706]">{confirmedDetails.planName} ({confirmedDetails.cycle})</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="text-[#64748B] font-bold">طريقة الدفع:</span>
              <span className="font-bold text-slate-900">
                {confirmedDetails.paymentMethod === 'bank' ? 'تحويل بنكي (Dekont)' : 'بطاقة ائتمان أونلاين'}
              </span>
            </div>
            <div className="flex justify-between items-center pt-1 text-sm">
              <span className="font-black text-slate-900">المبلغ الإجمالي:</span>
              <span className="font-black text-[#059669] text-base tabular-nums">{confirmedDetails.total} {siteSettings.currency}</span>
            </div>

            {confirmedDetails.receiptImage && (
              <div className="pt-2 border-t border-slate-200">
                <span className="text-[#64748B] font-bold block mb-1.5">صورة إيصال التحويل المرفقة:</span>
                <img
                  src={confirmedDetails.receiptImage}
                  alt="Dekont Receipt"
                  className="w-full max-h-48 object-cover rounded-xl border border-[#CBD5E1]"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#5A2D82] to-indigo-600 hover:opacity-95 text-white text-xs font-black transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>العودة إلى لوحة تحكم المطعم</span>
                <ArrowLeft className="w-4 h-4 text-amber-300" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-4 sm:py-6 px-2 sm:px-4 dir-rtl font-cairo text-right animate-fadeIn">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[#D97706] text-[11px] font-black mb-1.5">
            <Crown className="w-3.5 h-3.5" />
            <span>بوابة الاشتراكات والدفع السحابية المعتمدة</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            صفحة الاشتراك وترقية الباقة السحابية
          </h1>
          <p className="text-[#475569] text-xs sm:text-sm mt-1">
            اختر خطة العمل المناسبة لمطعمك، أدخل بيانات منشأتك، وأكد الدفع أو رفع إيصال التحويل البنكي بضغطة زر.
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="self-start sm:self-center px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-xs font-bold transition flex items-center gap-2 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>الرجوع إلى السجل</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmitSubscription} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Plan Selector, User Info, Payment Details */}
        <div className="lg:col-span-8 space-y-6">
          {/* STEP 1 */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#5A2D82] text-amber-300 font-black text-xs flex items-center justify-center tabular-nums">
                  1
                </span>
                <h2 className="font-extrabold text-base sm:text-lg text-slate-900">
                  اختر خطة الاشتراك ودورة الفوترة
                </h2>
              </div>

              <div className="flex items-center p-1 bg-slate-50 rounded-xl border border-slate-200 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    billingCycle === 'monthly'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-[#475569] hover:text-slate-900'
                  }`}
                >
                  شهري
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    billingCycle === 'yearly'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-[#475569] hover:text-slate-900'
                  }`}
                >
                  <span>سنوي</span>
                  <span className="bg-[#F59E0B] text-slate-900 text-[10px] font-black px-1.5 py-0.5 rounded-md">
                    توفير 20%
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {plans.map((plan) => {
                const isSelected = selectedPlanId === plan.id;
                const isPopular = plan.popular || plan.id === 'pro';
                const planPrice = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;

                return (
                  <div
                    key={plan.id}
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`relative rounded-xl p-4 sm:p-5 border-2 transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#F59E0B] bg-indigo-600 text-white shadow-lg'
                        : 'border-slate-200 hover:border-[#CBD5E1] bg-white text-slate-900'
                    }`}
                  >
                    {isPopular && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-950 font-black text-[10px] px-2.5 py-0.5 rounded-md shadow-sm flex items-center gap-1 uppercase whitespace-nowrap">
                        <Star className="w-3 h-3 fill-slate-950" />
                        الأكثر طلباً
                      </span>
                    )}

                    <div className="space-y-3">
                      <div className="flex items-center justify-between pt-1">
                        <h3 className={`font-black text-sm sm:text-base ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                          {plan.name}
                        </h3>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                          isSelected ? 'border-[#F59E0B] bg-[#F59E0B] text-slate-900' : 'border-[#CBD5E1] bg-white'
                        }`}>
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-baseline gap-1">
                          <span className={`text-2xl sm:text-3xl font-black tabular-nums ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                            {planPrice}
                          </span>
                          <span className={`text-xs font-bold ${isSelected ? 'text-[#F59E0B]' : 'text-[#D97706]'}`}>
                            {siteSettings.currency}
                          </span>
                          <span className={`text-[11px] font-bold ${isSelected ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                            / شهرياً
                          </span>
                        </div>
                        <p className={`text-[10px] mt-0.5 tabular-nums ${isSelected ? 'text-[#94A3B8]' : 'text-[#64748B]'}`}>
                          {billingCycle === 'yearly'
                            ? `يتم الدفع سنوياً (${(planPrice * 12).toLocaleString()} ${siteSettings.currency})`
                            : 'دفع شهري مرن مع إمكانية الترقية'}
                        </p>
                      </div>

                      <div className={`pt-2 border-t space-y-1.5 text-[11px] ${isSelected ? 'border-indigo-800 text-indigo-100' : 'border-slate-200 text-[#475569]'}`}>
                        {plan.features.slice(0, 4).map((feat, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <Check className={`w-3 h-3 shrink-0 stroke-[2.5] ${isSelected ? 'text-[#F59E0B]' : 'text-[#059669]'}`} />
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

          {/* STEP 2: Subscriber Info */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
              <span className="w-7 h-7 rounded-lg bg-[#5A2D82] text-amber-300 font-black text-xs flex items-center justify-center tabular-nums">
                2
              </span>
              <div>
                <h2 className="font-extrabold text-base sm:text-lg text-slate-900">
                  معلومات المشترك والمطعم
                </h2>
                <p className="text-[#64748B] text-xs mt-0.5">
                  تُستخدم هذه البيانات لإصدار ترخيص المنظومة وتفعيل حساب إدارة المطعم.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-900 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>اسم المشترك / المدير المسؤول:</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={subscriberInfo.fullName}
                  onChange={(e) => setSubscriberInfo({ ...subscriberInfo, fullName: e.target.value })}
                  placeholder="أدخل الاسم الكامل..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 focus:border-[#D97706] focus:bg-white rounded-xl font-bold text-slate-900 focus:outline-none transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>البريد الإلكتروني المهني:</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={subscriberInfo.email}
                  onChange={(e) => setSubscriberInfo({ ...subscriberInfo, email: e.target.value })}
                  placeholder="name@restaurant.com"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 focus:border-[#D97706] focus:bg-white rounded-xl font-bold text-slate-900 focus:outline-none transition dir-ltr text-right"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>اسم المطعم أو المنشأة:</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={subscriberInfo.restaurantName}
                  onChange={(e) => setSubscriberInfo({ ...subscriberInfo, restaurantName: e.target.value })}
                  placeholder="مثال: مطعم السلطان"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 focus:border-[#D97706] focus:bg-white rounded-xl font-bold text-slate-900 focus:outline-none transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>رقم الهاتف / الواتساب:</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={subscriberInfo.phone}
                  onChange={(e) => setSubscriberInfo({ ...subscriberInfo, phone: e.target.value })}
                  placeholder="+90 555 000 0000"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 focus:border-[#D97706] focus:bg-white rounded-xl font-bold text-slate-900 focus:outline-none transition dir-ltr text-right"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-900 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>الدولة:</span>
                </label>
                <select
                  value={subscriberInfo.country}
                  onChange={(e) => setSubscriberInfo({ ...subscriberInfo, country: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 focus:border-[#D97706] focus:bg-white rounded-xl font-bold text-slate-900 focus:outline-none transition cursor-pointer"
                >
                  <option value="تركيا">تركيا</option>
                  <option value="السعودية">المملكة العربية السعودية</option>
                  <option value="الإمارات">الإمارات العربية المتحدة</option>
                  <option value="قطر">قطر</option>
                  <option value="الكويت">الكويت</option>
                  <option value="مصر">مصر</option>
                  <option value="الأردن">الأردن</option>
                  <option value="أخرى">دولة أخرى</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-900 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>المدينة / المنطقة:</span>
                </label>
                <input
                  type="text"
                  value={subscriberInfo.city}
                  onChange={(e) => setSubscriberInfo({ ...subscriberInfo, city: e.target.value })}
                  placeholder="مثال: إسطنبول الفاتح"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 focus:border-[#D97706] focus:bg-white rounded-xl font-bold text-slate-900 focus:outline-none transition"
                />
              </div>
            </div>
          </div>

          {/* STEP 3: Payment Details */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#5A2D82] text-amber-300 font-black text-xs flex items-center justify-center tabular-nums">
                  3
                </span>
                <h2 className="font-extrabold text-base sm:text-lg text-slate-900">
                  طريقة الدفع أو التحويل البنكي
                </h2>
              </div>

              <div className="flex items-center gap-1.5 text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-md text-[11px] font-bold border border-[#A7F3D0] self-start sm:self-auto">
                <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                <span>دفع آمن ومشفر 100%</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-3 rounded-xl border text-xs font-black flex flex-col items-center gap-1.5 transition cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'border-indigo-700 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CreditCard className={`w-5 h-5 ${paymentMethod === 'card' ? 'text-amber-300' : 'text-slate-500'}`} />
                <span>بطاقة ائتمان أونلاين</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('apple')}
                className={`p-3 rounded-xl border text-xs font-black flex flex-col items-center gap-1.5 transition cursor-pointer ${
                  paymentMethod === 'apple'
                    ? 'border-indigo-700 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Lock className={`w-5 h-5 ${paymentMethod === 'apple' ? 'text-amber-300' : 'text-slate-500'}`} />
                <span>Apple Pay / GPay</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('bank')}
                className={`p-3 rounded-xl border text-xs font-black flex flex-col items-center gap-1.5 transition cursor-pointer ${
                  paymentMethod === 'bank'
                    ? 'border-indigo-700 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Building2 className={`w-5 h-5 ${paymentMethod === 'bank' ? 'text-amber-300' : 'text-slate-500'}`} />
                <span>تحويل بنكي (Dekont)</span>
              </button>
            </div>

            {paymentMethod === 'card' && (
              <div className="space-y-3.5 bg-slate-50 p-4 sm:p-5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <label className="block text-slate-900 font-bold mb-1.5">
                    الاسم المطبوع على البطاقة:
                  </label>
                  <input
                    type="text"
                    required
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                    placeholder="NAME ON CARD"
                    className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-xl font-bold uppercase text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-slate-900 font-bold">
                      رقم البطاقة (16 رقم):
                    </label>
                    <span className="text-[10px] text-[#64748B] font-bold flex items-center gap-1">
                      <span>Visa</span> • <span>Mastercard</span> • <span>Mada</span>
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={cardNumber}
                      onChange={handleCardNumberChange}
                      placeholder="4532 •••• •••• 8892"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-xl font-mono text-slate-900 font-black tracking-widest pl-10 focus:outline-none dir-ltr text-left"
                    />
                    <CreditCard className="w-4 h-4 text-[#64748B] absolute left-3 top-3 pointer-events-none" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-900 font-bold mb-1.5">
                      تاريخ الانتهاء:
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={5}
                      value={cardExpiry}
                      onChange={handleExpiryChange}
                      placeholder="MM/YY"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-xl font-mono text-center font-bold text-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-slate-900 font-bold">
                        رمز الأمان (CVC):
                      </label>
                      <span className="text-[10px] text-[#64748B]">3 أرقام</span>
                    </div>
                    <div className="relative">
                      <input
                        type="password"
                        required
                        maxLength={4}
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                        placeholder="•••"
                        className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-xl font-mono text-center font-bold text-slate-900 focus:outline-none"
                      />
                      <Lock className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-3 pointer-events-none" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="save-card-cb"
                    checked={saveCardForFuture}
                    onChange={(e) => setSaveCardForFuture(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#D97706] cursor-pointer"
                  />
                  <label htmlFor="save-card-cb" className="text-[#475569] text-[11px] font-medium cursor-pointer">
                    حفظ البطاقة لتجديد الاشتراك تلقائياً دون انقطاع الخدمة (يمكنك الإلغاء في أي وقت).
                  </label>
                </div>
              </div>
            )}

            {paymentMethod === 'apple' && (
              <div className="bg-slate-50 text-slate-900 border border-slate-200 p-5 rounded-xl text-center space-y-2.5">
                <div className="w-11 h-11 bg-[#5A2D82] text-amber-300 rounded-xl flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <h4 className="font-black text-sm text-slate-900">الدفع السريع عبر Apple Pay / Google Wallet</h4>
                <p className="text-xs text-[#475569] max-w-sm mx-auto">
                  عند النقر على زر التأكيد أدناه، سيتم فتح نافذة المصادقة البيومترية الآمنة مباشرة عبر هاتفك أو متصفحك.
                </p>
              </div>
            )}

            {paymentMethod === 'bank' && (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 p-4 sm:p-5 rounded-xl space-y-2.5 text-xs text-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="font-bold text-[#64748B]">بنك الحساب المعتمد:</span>
                    <span className="font-black text-slate-900">Ziraat Bankası / Kuveyt Türk</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="font-bold text-[#64748B]">اسم المستفيد:</span>
                    <span className="font-black text-slate-900">حساب المنظومة السحابية المعتمد</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-[#64748B]">رقم الآيبان (IBAN):</span>
                    <span className="font-mono font-black text-xs dir-ltr select-all text-[#D97706]">TR94 0001 0090 1234 5678 5001</span>
                  </div>
                  <p className="text-[11px] text-[#475569] pt-1">
                    * يرجى تحويل مبلغ الاشتراك للآيبان أعلاه ثم رفع صورة الإيصال (Dekont) ليتم تأكيد حسابك من الإدارة.
                  </p>
                </div>

                <div className="bg-slate-50 border-2 border-dashed border-[#CBD5E1] hover:border-[#F59E0B] rounded-xl p-4 sm:p-5 text-center transition space-y-3">
                  <div className="w-12 h-12 bg-[#5A2D82] text-amber-300 rounded-xl flex items-center justify-center mx-auto shadow-xs">
                    {receiptImage ? <FileCheck className="w-6 h-6 text-[#34D399]" /> : <Upload className="w-6 h-6" />}
                  </div>

                  <div>
                    <h4 className="font-black text-slate-900 text-sm">
                      {receiptImage ? 'تم إرفاق إيصال التحويل بنجاح' : 'رفع إيصال التحويل البنكي (Dekont Upload)'}
                    </h4>
                    <p className="text-xs text-[#64748B] mt-1">
                      اختر صورة الإيصال أو اسحبها هنا (صيغ JPG, PNG حتى 5MB)
                    </p>
                  </div>

                  {receiptImage ? (
                    <div className="space-y-2 max-w-sm mx-auto pt-1">
                      <div className="relative rounded-xl overflow-hidden border border-[#A7F3D0] bg-[#ECFDF5] p-2 flex items-center justify-between">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <ImageIcon className="w-5 h-5 text-[#059669] shrink-0" />
                          <span className="text-xs font-bold text-slate-900 truncate">{receiptFileName || 'Dekont_Receipt.jpg'}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptImage(null);
                            setReceiptFileName('');
                          }}
                          className="p-1 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg transition text-xs font-bold shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <img
                        src={receiptImage}
                        alt="Dekont Preview"
                        className="w-full max-h-40 object-cover rounded-xl border border-slate-200"
                      />
                    </div>
                  ) : (
                    <label className="inline-flex items-center gap-2 bg-gradient-to-r from-[#5A2D82] to-indigo-600 hover:opacity-95 text-white font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer transition">
                      <Upload className="w-4 h-4 text-amber-300" />
                      <span>اختيار صورة الإيصال من الجهاز</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Order Summary & CTA */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-5">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="font-black text-base sm:text-lg text-slate-900 flex items-center justify-between">
                <span>ملخص الطلب والفاتورة</span>
                <span className="text-[10px] bg-[#FFFBEB] text-[#B45309] font-black px-2 py-0.5 rounded-md border border-[#FDE68A]">
                  {billingCycle === 'yearly' ? 'اشتراك سنوي' : 'اشتراك شهري'}
                </span>
              </h3>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B] font-bold">الخطة المختارة:</span>
                <span className="font-black text-slate-900 text-sm">{selectedPlan.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B] font-bold">المدة المشمولة:</span>
                <span className="font-bold text-slate-900">
                  {billingCycle === 'yearly' ? '12 شهراً (كامل السنة)' : 'شهر واحد قابل للتجديد'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B] font-bold">السعر الشهري:</span>
                <span className="font-mono font-black text-slate-900 tabular-nums">
                  {basePricePerMonth} {siteSettings.currency} / شهر
                </span>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
              <div className="flex justify-between items-center text-[#475569]">
                <span>المبلغ الإجمالي المبدئي:</span>
                <span className="font-mono font-bold tabular-nums">{rawSubtotal} {siteSettings.currency}</span>
              </div>

              <div className="flex justify-between items-center text-[#475569]">
                <span>الضرائب ورسوم الإعداد:</span>
                <span className="text-[#059669] font-bold tabular-nums">0 {siteSettings.currency} (مجاناً)</span>
              </div>

              <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                <div>
                  <span className="font-black text-slate-900 text-sm block">الإجمالي المستحق:</span>
                  <span className="text-[10px] text-[#64748B]">يشمل جميع المزايا والدعم الفني</span>
                </div>
                <div className="text-left dir-ltr">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono tabular-nums">
                    {finalTotal}
                  </span>
                  <span className="text-xs font-bold text-[#D97706] ml-1">{siteSettings.currency}</span>
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-4 px-5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-slate-900 font-black text-sm sm:text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>جارٍ معالجة وتأكيد الاشتراك...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    <span>
                      {paymentMethod === 'bank' ? 'رفع الإيصال وتأكيد الاشتراك' : 'تأكيد الاشتراك والدفع فوراً'}
                    </span>
                  </>
                )}
              </button>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center space-y-1">
                <span className="text-[11px] font-bold text-slate-900 flex items-center justify-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>ضمان استرجاع الأموال لمدة 14 يوماً</span>
                </span>
                <p className="text-[10px] text-[#64748B]">
                  يمكنك تعديل الباقة أو الإلغاء في أي وقت من لوحة التحكم.
                </p>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 flex items-center justify-around text-[#64748B] text-[10px]">
              <span className="flex items-center gap-1 font-bold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                <span>PCI-DSS معتمد</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 font-bold">
                <Lock className="w-3.5 h-3.5 text-[#D97706]" />
                <span>حماية مشفرة</span>
              </span>
              <span>•</span>
              <span className="font-bold">24/7 Support</span>
            </div>
          </div>

          {/* Quick Help Card */}
          <div className="bg-gradient-to-br from-indigo-950 to-slate-900 text-white p-5 rounded-2xl border border-indigo-800 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-[#F59E0B] font-bold">
              <HelpCircle className="w-4 h-4" />
              <span>هل تحتاج إلى مساعدة أو استفسار؟</span>
            </div>
            <p className="text-[#CBD5E1] text-[11px] leading-relaxed">
              فريق الدعم الفني جاهز لمساعدتك في ربط الحسابات وتفعيل المنظومة واستيراد قوائم الطعام فوراً.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};
