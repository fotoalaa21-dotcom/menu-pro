import React, { useState, useEffect } from 'react';
import { SubscriptionPlan, Invoice, SiteSettings } from '../types';
import {
  CreditCard, Check, ShieldCheck, Zap, Download, Clock, Star,
  Sparkles, Layers, CheckCircle2, Lock
} from 'lucide-react';
import { SubscriptionCheckoutPage } from './SubscriptionCheckoutPage';
import { getLiveExchangeRates, convertCurrency, ExchangeRatesData } from '../lib/currencyService';

interface SubscriptionsViewProps {
  plans: SubscriptionPlan[];
  invoices: Invoice[];
  siteSettings: SiteSettings;
  onUpgradePlan: (planId: string, billingCycle: 'monthly' | 'yearly') => void;
  showNotification: (msg: string) => void;
}

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  plans,
  invoices,
  siteSettings,
  onUpgradePlan,
  showNotification
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'checkout'>('checkout');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [selectedPlanModal, setSelectedPlanModal] = useState<SubscriptionPlan | null>(null);
  const [checkoutPlanId, setCheckoutPlanId] = useState<string>('pro');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'card' | 'bank' | 'apple'>('card');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [currentPlanId, setCurrentPlanId] = useState('pro');
  const [autoRenew, setAutoRenew] = useState(true);
  const [selectedSubLangs, setSelectedSubLangs] = useState<string[]>(['العربية', 'English', 'Türkçe']);
  const [ratesData, setRatesData] = useState<ExchangeRatesData | null>(null);

  useEffect(() => {
    getLiveExchangeRates().then(setRatesData);
  }, []);

  const currentPlan = (plans || []).find(p => p.id === currentPlanId) || plans[1];
  const currentPlanBasePrice = billingCycle === 'yearly' ? (currentPlan?.yearlyPrice || 0) : (currentPlan?.monthlyPrice || 0);
  const totalMonthlyCost = currentPlanBasePrice;

  const handleConfirmSubscription = () => {
    if (!selectedPlanModal) return;
    setCurrentPlanId(selectedPlanModal.id);
    onUpgradePlan(selectedPlanModal.id, billingCycle);
    setSelectedPlanModal(null);
    showNotification(`تم تفعيل ${selectedPlanModal.name} بنجاح وترقية حزمة المطعم`);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Dual-Tab Navigation Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('checkout')}
            className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'checkout'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-[#475569] hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <CreditCard className={`w-4 h-4 ${activeTab === 'checkout' ? 'text-amber-500' : 'text-[#64748B]'}`} />
            <span>الاشتراك والدفع المباشر</span>
            <span className="bg-[#F59E0B] text-slate-900 text-[10px] font-black px-2 py-0.5 rounded-md">
              فوري
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-[#475569] hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Layers className={`w-4 h-4 ${activeTab === 'overview' ? 'text-amber-500' : 'text-[#64748B]'}`} />
            <span>سجل الاشتراكات والفواتير</span>
          </button>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-[#475569] font-bold px-3">
          <ShieldCheck className="w-4 h-4 text-[#059669]" />
          <span>بوابة اشتراكات سحابية موثوقة ومشفرة</span>
        </div>
      </div>

      {activeTab === 'checkout' ? (
        <SubscriptionCheckoutPage
          plans={plans}
          siteSettings={siteSettings}
          defaultPlanId={checkoutPlanId}
          defaultBillingCycle={billingCycle}
          onCancel={() => setActiveTab('overview')}
          onCompleteSubscription={(planId, cycle, subscriberInfo) => {
            setCurrentPlanId(planId);
            onUpgradePlan(planId, cycle);
            showNotification(`تم تفعيل اشتراك ${plans.find(p => p.id === planId)?.name || planId} لمطعم ${subscriberInfo.restaurantName} بنجاح`);
          }}
          showNotification={showNotification}
        />
      ) : (
        <>
          {/* Hero Header & Active Subscription Status */}
          <div className="bg-gradient-to-br from-[#5A2D82] via-indigo-900 to-indigo-950 text-white rounded-2xl p-6 sm:p-7 shadow-lg border border-indigo-800/60 relative overflow-hidden">
            <div className="relative z-10 space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/15 pb-5">
                <div>
                  <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider block mb-1">
                    إدارة الترخيص والباقة السحابية
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-black text-white">
                    حالة اشتراك المطعم والخطط
                  </h1>
                  <p className="text-indigo-100 text-xs sm:text-sm mt-1">
                    تصفح الباقات المتوفرة، تابع تجديد الترخيص، وعزز قدرات مطعمك بالإضافات المخصصة.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCheckoutPlanId(currentPlan.id);
                    setActiveTab('checkout');
                  }}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-5 py-3 rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-4 h-4" />
                  <span>ترقية أو تغيير الباقة</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl border border-white/15 space-y-1.5">
                  <span className="text-indigo-200 text-xs font-bold block">الباقة الحالية النشطة:</span>
                  <div className="text-lg font-black text-white flex items-center gap-2">
                    <span>{currentPlan.name}</span>
                    <span className="bg-emerald-500/20 text-emerald-200 text-[10px] px-2 py-0.5 rounded-md border border-emerald-400/40 font-bold">
                      نشط ومفعل
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-100">تشمل حتى {currentPlan.maxTables} طاولة وطلبات غير محدودة</p>
                </div>

                <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl border border-white/15 space-y-1.5">
                  <span className="text-indigo-200 text-xs font-bold block">تاريخ التجديد القادم:</span>
                  <div className="text-base font-black text-white flex items-center gap-2 tabular-nums">
                    <Clock className="w-4 h-4 text-amber-300" />
                    <span>12 مايو 2027</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[10px] text-indigo-200">التجديد التلقائي:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoRenew(!autoRenew);
                        showNotification(autoRenew ? 'تم إيقاف التجديد التلقائي' : 'تم تفعيل التجديد التلقائي');
                      }}
                      className={`text-[10px] px-2.5 py-0.5 rounded-md font-bold transition cursor-pointer ${
                        autoRenew
                          ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                          : 'bg-slate-900/60 text-slate-200 border border-white/20'
                      }`}
                    >
                      {autoRenew ? 'مفعل' : 'معطل'}
                    </button>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl border border-white/15 space-y-1.5">
                  <span className="text-indigo-200 text-xs font-bold block">إجمالي القيمة الشهرية:</span>
                  <div className="text-xl font-black text-amber-300 tabular-nums">
                    {totalMonthlyCost} {siteSettings.currency} <span className="text-xs text-indigo-100 font-normal">/ شهرياً</span>
                  </div>
                  <p className="text-[10px] text-indigo-100">تُخصم الفاتورة القادمة تلقائياً حسب دورة الفوترة</p>
                </div>
              </div>
            </div>
          </div>

          {/* Billing Cycle Toggle Switch */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="font-black text-slate-900 text-base sm:text-lg flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#D97706]" />
                <span>اختر خطة الاشتراك المناسبة لمطعمك</span>
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                وفر حتى 20% عند اختيار الاشتراك السنوي بدفع سنوي موحد.
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[#475569] hover:text-slate-900'
                }`}
              >
                اشتراك شهري
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  billingCycle === 'yearly'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-[#475569] hover:text-slate-900'
                }`}
              >
                <span>اشتراك سنوي</span>
                <span className="bg-[#F59E0B] text-slate-900 text-[10px] font-black px-1.5 py-0.5 rounded-md">
                  توفير 20%
                </span>
              </button>
            </div>
          </div>

          {/* Subscription Plans Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            {plans.map((plan) => {
              const isCurrent = plan.id === currentPlanId;
              const isPopular = plan.popular;
              const displayPrice = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;

              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between relative transition-all duration-300 ${
                    isPopular
                      ? 'bg-gradient-to-br from-[#5A2D82] via-indigo-900 to-indigo-950 text-white border-2 border-amber-400 shadow-xl'
                      : 'bg-white text-slate-900 border border-slate-200 shadow-xs hover:border-slate-300'
                  }`}
                >
                  {isPopular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-950 font-black text-[10px] px-3.5 py-1 rounded-md uppercase tracking-wider shadow-md flex items-center gap-1 whitespace-nowrap">
                      <Star className="w-3.5 h-3.5 fill-slate-950" />
                      <span>{plan.badge || 'الأكثر اختياراً'}</span>
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="flex justify-between items-start pt-1">
                      <div>
                        <h3 className={`font-black text-xl ${isPopular ? 'text-white' : 'text-slate-900'}`}>{plan.name}</h3>
                        <p className={`text-xs mt-1 ${isPopular ? 'text-indigo-100' : 'text-slate-500'}`}>{plan.description}</p>
                      </div>
                      {isCurrent && (
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-md border shrink-0 ${
                          isPopular ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}>
                          باقتك الحالية
                        </span>
                      )}
                    </div>

                    <div className={`p-4 rounded-xl border ${isPopular ? 'bg-white/10 border-white/15' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className={`text-4xl font-black font-mono tabular-nums ${isPopular ? 'text-white' : 'text-slate-900'}`} dir="ltr">
                          ${convertCurrency(displayPrice, 'TRY', 'USD', ratesData || undefined)}
                        </span>
                        <span className={`text-sm font-bold ${isPopular ? 'text-amber-300' : 'text-amber-600'}`}>USD</span>
                        <span className={`text-xs font-bold ${isPopular ? 'text-indigo-100' : 'text-slate-500'}`}>/ شهرياً</span>
                        <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md ms-auto border tabular-nums ${
                          isPopular ? 'text-emerald-200 bg-emerald-500/20 border-emerald-400/40' : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          <bdi dir="ltr">{displayPrice.toLocaleString('en-US')} ₺</bdi>
                        </span>
                      </div>
                      <p className={`text-[10px] mt-1.5 flex items-center justify-between gap-2 ${isPopular ? 'text-indigo-200' : 'text-slate-500'}`}>
                        <span className="tabular-nums">
                          {billingCycle === 'yearly'
                            ? `يتم الدفع سنوياً بقيمة $${convertCurrency(displayPrice * 12, 'TRY', 'USD', ratesData || undefined)} (${(displayPrice * 12).toLocaleString('en-US')} ₺)`
                            : 'فوترة شهرية مرنة بدون التزام طويل الأجل'}
                        </span>
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-2">
                      <span className={`text-xs font-extrabold block ${isPopular ? 'text-indigo-100' : 'text-slate-900'}`}>
                        المزايا المشمولة بالباقة:
                      </span>
                      <ul className={`space-y-2 text-xs ${isPopular ? 'text-white/90' : 'text-slate-600'}`}>
                        {plan.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check className={`w-4 h-4 shrink-0 mt-0.5 ${isPopular ? 'text-amber-300' : 'text-emerald-600'}`} />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className={`pt-6 border-t mt-6 ${isPopular ? 'border-white/15' : 'border-slate-200'}`}>
                    {isCurrent ? (
                      <div className={`w-full py-3 rounded-xl text-xs sm:text-sm font-bold border flex items-center justify-center gap-2 ${
                        isPopular
                          ? 'bg-white/10 text-white border-white/20'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}>
                        <Check className={`w-4 h-4 ${isPopular ? 'text-emerald-300' : 'text-emerald-600'}`} />
                        <span>الباقة المفعلة حالياً</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutPlanId(plan.id);
                          setActiveTab('checkout');
                        }}
                        className={`w-full py-3 rounded-xl text-xs sm:text-sm font-black transition flex items-center justify-center gap-2 cursor-pointer ${
                          isPopular
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md'
                            : 'bg-gradient-to-r from-[#5A2D82] to-indigo-600 hover:opacity-95 text-white'
                        }`}
                      >
                        <Zap className="w-4 h-4" />
                        <span>الانتقال لصفحة الاشتراك والدفع</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Multi-Language & Design Setup Calculator Box */}
          <div className="bg-white text-slate-900 p-6 rounded-2xl shadow-xs border border-slate-200 space-y-5">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[#D97706] text-[11px] font-black mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>خدمة تجهيز القوالب واللغات المتعددة</span>
                </div>
                <h3 className="text-xl font-black text-slate-900">
                  حاسبة أسعار تصميم المنيو وتجهيز اللغات المخصصة
                </h3>
                <p className="text-xs text-[#475569] mt-1 max-w-2xl leading-relaxed">
                  تختلف تكلفة خدمة تصميم وتجهيز المنيو الرقمي بحسب عدد اللغات المطلوبة. حدد اللغات لمعرفة التسعيرة المناسبة لمطعمك:
                </p>
              </div>

              <div className="bg-gradient-to-br from-[#5A2D82] to-indigo-700 text-white border border-indigo-600 px-5 py-3 rounded-xl shrink-0 text-center">
                <span className="text-[10px] text-indigo-100 font-bold block">رسوم التصميم والترجمة المقدرة:</span>
                <div className="text-2xl font-black text-amber-300 tabular-nums mt-0.5">
                  {selectedSubLangs.length === 1 ? '0 TL (مجاناً)' : selectedSubLangs.length === 2 ? '+150 TL' : '+300 TL'}
                </div>
                <span className="text-[10px] text-indigo-200 block mt-0.5">
                  {selectedSubLangs.length === 1 ? 'لغة واحدة مشمولة مجاناً' : selectedSubLangs.length === 2 ? 'تجهيز وتصميم ثنائي اللغة' : 'باقة التصميم واللغات المتقدمة'}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-slate-900">
                اختر اللغات المطلوبة للعمل وتصميم المنيو ({selectedSubLangs.length} لغات محددة):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {[
                  { id: 'العربية', name: 'العربية' },
                  { id: 'English', name: 'English' },
                  { id: 'Türkçe', name: 'Türkçe' },
                  { id: 'Français', name: 'Français' },
                  { id: 'Deutsch', name: 'Deutsch' },
                  { id: 'Русский', name: 'Русский' },
                ].map(lang => {
                  const isSelected = selectedSubLangs.includes(lang.id);
                  return (
                    <button
                      type="button"
                      key={lang.id}
                      onClick={() => {
                        if (isSelected) {
                          if (selectedSubLangs.length > 1) {
                            setSelectedSubLangs(selectedSubLangs.filter(l => l !== lang.id));
                          } else {
                            showNotification('يجب اختيار لغة واحدة على الأقل');
                          }
                        } else {
                          setSelectedSubLangs([...selectedSubLangs, lang.id]);
                        }
                      }}
                      className={`p-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs font-black'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      <span>{lang.name}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-amber-300 stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
              <div className={`p-3.5 rounded-xl border transition ${selectedSubLangs.length === 1 ? 'bg-[#FFFBEB] border-[#F59E0B] text-slate-900' : 'bg-slate-50 border-slate-200 text-[#475569]'}`}>
                <span className="font-extrabold block text-slate-900">1. لغة واحدة (أساسية)</span>
                <p className="text-[11px] mt-1">تجهيز المنيو بلغة واحدة فقط. متضمنة مجاناً في باقة الاشتراك.</p>
                <span className="font-black text-[#059669] mt-1.5 block tabular-nums">0 TL / مجاناً</span>
              </div>

              <div className={`p-3.5 rounded-xl border transition ${selectedSubLangs.length === 2 ? 'bg-[#FFFBEB] border-[#F59E0B] text-slate-900' : 'bg-slate-50 border-slate-200 text-[#475569]'}`}>
                <span className="font-extrabold block text-slate-900">2. لغتان (ثنائية)</span>
                <p className="text-[11px] mt-1">تجهيز وتصميم المنيو بلغتين (عربي + إنجليزي أو تركي) مع مراجعة النصوص.</p>
                <span className="font-black text-[#059669] mt-1.5 block tabular-nums">+150 TL رسوم تصميم</span>
              </div>

              <div className={`p-3.5 rounded-xl border transition ${selectedSubLangs.length >= 3 ? 'bg-[#FFFBEB] border-[#F59E0B] text-slate-900' : 'bg-slate-50 border-slate-200 text-[#475569]'}`}>
                <span className="font-extrabold block text-slate-900">3. 3 لغات فأكثر (شاملة)</span>
                <p className="text-[11px] mt-1">باقة التصميم والترجمة الاحترافية لجميع اللغات مع خيارات تخصيص متكاملة.</p>
                <span className="font-black text-[#059669] mt-1.5 block tabular-nums">+300 TL رسوم تصميم</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const tierPrice = selectedSubLangs.length === 1 ? '0 TL' : selectedSubLangs.length === 2 ? '150 TL' : '300 TL';
                  showNotification(`تم اعتماد خدمة تصميم وتجهيز المنيو بـ ${selectedSubLangs.length} لغات (${selectedSubLangs.join(', ')}) بتكلفة ${tierPrice}`);
                }}
                className="bg-[#F59E0B] hover:bg-[#D97706] text-slate-900 font-black text-xs px-6 py-3 rounded-xl transition shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>اعتماد طلب خدمة التصميم بـ ({selectedSubLangs.length}) لغات</span>
              </button>
            </div>
          </div>

          {/* Feature Matrix Comparison Box */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#D97706]" />
              <span>جدول المقارنة الشامل بين الباقات</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-900 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">الميزة / الوظيفة</th>
                    <th className="p-3 text-center">الباقة الأساسية</th>
                    <th className="p-3 text-center bg-[#5A2D82] text-amber-300">الباقة الاحترافية Pro</th>
                    <th className="p-3 text-center">الباقة الذهبية Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-600">
                  <tr>
                    <td className="p-3 font-bold text-slate-900">عدد الطاولات المتاحة بالمنيو</td>
                    <td className="p-3 text-center font-bold">حتى 10 طاولات</td>
                    <td className="p-3 text-center font-black text-[#D97706] bg-[#FFFBEB]">غير محدود</td>
                    <td className="p-3 text-center font-bold text-slate-900">غير محدود</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-900">نظام الكاشير POS وطباعة الفواتير</td>
                    <td className="p-3 text-center"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                    <td className="p-3 text-center bg-[#FFFBEB]"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                    <td className="p-3 text-center"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-900">شاشة المطبخ KDS وتابلت النادل</td>
                    <td className="p-3 text-center text-[#94A3B8]">—</td>
                    <td className="p-3 text-center bg-[#FFFBEB]"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                    <td className="p-3 text-center"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-900">تطبيق التوصيل وسائقي COD</td>
                    <td className="p-3 text-center text-[#94A3B8]">—</td>
                    <td className="p-3 text-center bg-[#FFFBEB]"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                    <td className="p-3 text-center"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-900">إدارة الفروع المتعددة (Multi-Branch)</td>
                    <td className="p-3 text-center text-[#94A3B8]">—</td>
                    <td className="p-3 text-center text-[#94A3B8] bg-[#FFFBEB]">—</td>
                    <td className="p-3 text-center"><Check className="w-4 h-4 text-[#059669] mx-auto" /></td>
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-900">إضافات وتصاميم المتجر المتاحة</td>
                    <td className="p-3 text-center">إضافة واحدة</td>
                    <td className="p-3 text-center bg-[#FFFBEB] font-bold text-slate-900">3 إضافات مجانية</td>
                    <td className="p-3 text-center font-bold text-[#059669]">جميع الإضافات مجانية</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Billing History & Invoice Downloads */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#D97706]" />
                  <span>سجل الفواتير والدفعات السابقة</span>
                </h3>
                <p className="text-xs text-[#64748B]">تحميل إيصالات وسجلات مدفوعات الاشتراك</p>
              </div>
              <span className="text-xs bg-slate-50 border border-slate-200 font-bold px-3 py-1 rounded-lg text-[#475569] tabular-nums">
                {invoices.length} فواتير سابقة
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-[#475569] font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">رقم الفاتورة</th>
                    <th className="p-3">تاريخ الإصدار</th>
                    <th className="p-3">تفاصيل البيان</th>
                    <th className="p-3">المبلغ</th>
                    <th className="p-3">الحالة</th>
                    <th className="p-3 text-center">الإيصال</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-600">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 transition">
                      <td className="p-3 font-mono font-bold text-slate-900 tabular-nums">{inv.id}</td>
                      <td className="p-3 text-slate-500 tabular-nums">{inv.date}</td>
                      <td className="p-3 font-medium text-slate-900">{inv.description}</td>
                      <td className="p-3 font-black text-slate-900 tabular-nums">{inv.amount} {siteSettings.currency}</td>
                      <td className="p-3">
                        <span className="bg-[#ECFDF5] text-[#059669] font-bold text-[10px] px-2.5 py-0.5 rounded-md border border-[#A7F3D0]">
                          مدفوع
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => showNotification(`تم تحميل الفاتورة ${inv.id} بصيغة PDF`)}
                          className="inline-flex items-center gap-1 bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200 font-bold px-2.5 py-1 rounded-lg text-[11px] transition cursor-pointer"
                        >
                          <Download className="w-3 h-3 text-[#D97706]" />
                          <span>تحميل PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* PLAN CHECKOUT & UPGRADE MODAL */}
          {selectedPlanModal && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
              <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto border border-slate-200">
                <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="font-black text-lg text-slate-900 flex items-center gap-2">
                      <Zap className="w-5 h-5 text-[#D97706]" />
                      <span>تأكيد الاشتراك في {selectedPlanModal.name}</span>
                    </h3>
                    <p className="text-xs text-[#64748B]">الدفع الآمن وتفعيل خطة الترخيص فورياً</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPlanModal(null)}
                    className="text-[#475569] hover:text-slate-900 p-1 text-lg font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="bg-slate-50 text-slate-900 p-4 rounded-xl space-y-2 border border-slate-200">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-[#64748B] font-bold">الخطة المختارة:</span>
                    <span className="font-black text-slate-900 text-sm">{selectedPlanModal.name}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-[#64748B] font-bold">دورة الفوترة:</span>
                    <span className="font-bold text-xs text-slate-900">
                      {billingCycle === 'yearly' ? 'اشتراك سنوي (خصم 20%)' : 'اشتراك شهري'}
                    </span>
                  </div>
                  <hr className="border-slate-200 my-1" />
                  <div className="flex justify-between items-center text-sm font-black">
                    <span>المبلغ المستحق:</span>
                    <span className="text-[#059669] text-lg tabular-nums">
                      {(billingCycle === 'yearly' ? selectedPlanModal.yearlyPrice : selectedPlanModal.monthlyPrice)} {siteSettings.currency}{' '}
                      <span className="text-xs text-[#64748B] font-normal">/ {billingCycle === 'yearly' ? 'سنوياً' : 'شهرياً'}</span>
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-900">اختر طريقة الدفع الآمنة:</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPaymentMethod('card')}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                        selectedPaymentMethod === 'card'
                          ? 'border-indigo-700 bg-indigo-600 text-white font-black'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <CreditCard className={`w-4 h-4 ${selectedPaymentMethod === 'card' ? 'text-amber-300' : 'text-slate-500'}`} />
                      <span>بطاقة بنكية</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPaymentMethod('bank')}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                        selectedPaymentMethod === 'bank'
                          ? 'border-indigo-700 bg-indigo-600 text-white font-black'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <ShieldCheck className={`w-4 h-4 ${selectedPaymentMethod === 'bank' ? 'text-amber-300' : 'text-slate-500'}`} />
                      <span>تحويل بنكي IBAN</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPaymentMethod('apple')}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                        selectedPaymentMethod === 'apple'
                          ? 'border-indigo-700 bg-indigo-600 text-white font-black'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Lock className={`w-4 h-4 ${selectedPaymentMethod === 'apple' ? 'text-amber-300' : 'text-slate-500'}`} />
                      <span>Apple Pay</span>
                    </button>
                  </div>
                </div>

                {selectedPaymentMethod === 'card' && (
                  <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <label className="block text-[#475569] font-bold mb-1">اسم صاحب البطاقة:</label>
                      <input
                        type="text"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value)}
                        placeholder="AHMAD AL-ALI"
                        className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-lg font-bold uppercase focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#475569] font-bold mb-1">رقم البطاقة (16 رقم):</label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4532 •••• •••• 8892"
                        className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-lg font-mono focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[#475569] font-bold mb-1">انتهاء الصلاحية:</label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/YY"
                          className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-lg font-mono text-center focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[#475569] font-bold mb-1">رمز CVC:</label>
                        <input
                          type="password"
                          maxLength={3}
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          placeholder="•••"
                          className="w-full p-2.5 bg-white border border-slate-200 focus:border-[#D97706] rounded-lg font-mono text-center focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setSelectedPlanModal(null)}
                    className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSubscription}
                    className="flex-1 bg-[#F59E0B] hover:bg-[#D97706] text-slate-900 font-black py-2.5 px-4 rounded-xl text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>إتمام الدفع وتفعيل الباقة فوراً</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
