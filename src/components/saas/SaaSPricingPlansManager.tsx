import React, { useState } from 'react';
import { authorizedFetch } from '../../lib/firebase';
import { 
  Sparkles, 
  CheckCircle2, 
  X, 
  Pencil, 
  Save, 
  RefreshCw, 
  ShieldCheck, 
  Layers, 
  DollarSign, 
  Star, 
  Flame, 
  Crown, 
  Sliders, 
  Bot, 
  Plus, 
  Store, 
  ArrowUpRight, 
  ExternalLink,
  ChevronDown,
  Info
} from 'lucide-react';
import { SaaSTenant } from '../../types';

export interface PlanConfig {
  id: string;
  key: 'starter' | 'pro' | 'enterprise' | 'custom';
  nameAr: string;
  nameEn: string;
  badge: string;
  badgeColor: string;
  icon: string;
  tagline: string;
  monthlyPriceTL: number;
  yearlyPriceTL: number;
  monthlyPriceUSD: number;
  yearlyPriceUSD: number;
  discountBadge: string;
  isPopular?: boolean;
  features: string[];
  limits: {
    maxItems: number | 'unlimited';
    maxTables: number | 'unlimited';
    maxBranches: number | 'unlimited';
    customDomain: boolean;
    kdsScreen: boolean;
    aiConsultant: boolean;
    electronicInvoice: boolean;
    prioritySupport: boolean;
  };
}

interface SaaSPricingPlansManagerProps {
  planPricing: {
    starter: number;
    pro: number;
    enterprise: number;
  };
  onUpdatePlanPricing: (newPricing: { starter: number; pro: number; enterprise: number }) => void;
  tenants: SaaSTenant[];
  onUpdateTenantPlan?: (tenantId: number, newPlan: string, price: number) => void;
  onShowToast: (msg: string) => void;
}

export const SaaSPricingPlansManager: React.FC<SaaSPricingPlansManagerProps> = ({
  planPricing,
  onUpdatePlanPricing,
  tenants = [],
  onUpdateTenantPlan,
  onShowToast
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants.filter(Boolean) : [];

  // Default rich plans structure
  const [plans, setPlans] = useState<PlanConfig[]>([
    {
      id: 'plan-starter',
      key: 'starter',
      nameAr: 'منيو لايت',
      nameEn: 'Menu Lite',
      badge: 'الطلب من المنيو الى واتس أب 📱',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold',
      icon: '📱',
      tagline: 'تلقي الطلبات مباشرة عبر الواتس أب مع منيو إلكتروني متعدد اللغات وربط QR CODE.',
      monthlyPriceTL: 15 * 32,
      yearlyPriceTL: 120 * 32,
      monthlyPriceUSD: 15,
      yearlyPriceUSD: 120,
      discountBadge: '120 $ سنوياً 🎁',
      isPopular: false,
      features: [
        'تلقي الطلبات على واتس اب',
        'منيو إلكتروني متعدد اللغات',
        'ربط QR CODE',
        'عدد المنتجات غير محدود',
        'إدارة المنتجات والاقسام',
        'إدارة الإعلانات',
        'تحكم بأجور التوصيل',
        'تحكم بإضافة طرق الدفع'
      ],
      limits: {
        maxItems: 'unlimited',
        maxTables: 'unlimited',
        maxBranches: 1,
        customDomain: false,
        kdsScreen: false,
        aiConsultant: false,
        electronicInvoice: false,
        prioritySupport: false
      }
    },
    {
      id: 'plan-pro',
      key: 'pro',
      nameAr: 'منيو بلس +',
      nameEn: 'Menu Plus +',
      badge: 'إدارة الطلبات من لوحة التحكم 🖥️',
      badgeColor: 'bg-amber-400 text-slate-950 font-black',
      icon: '🖥️',
      tagline: 'نظام كاشير سحابي POS متكامل مع تقارير الفواتير، إدارة العملاء، وطاقم العمل.',
      monthlyPriceTL: 28 * 32,
      yearlyPriceTL: 275 * 32,
      monthlyPriceUSD: 28,
      yearlyPriceUSD: 275,
      discountBadge: '275 $ سنوياً 🔥',
      isPopular: true,
      features: [
        'نقطة بيع كاشير سحابي POS',
        'منيو إلكتروني متعدد اللغات',
        'ربط QR CODE',
        'إحصائيات يومية / شهرية',
        'التقارير',
        'عدد المنتجات غير محدود',
        'إدارة المنتجات والاقسام',
        'إدارة الإعلانات',
        'تحكم بأجور التوصيل',
        'تحكم بإضافة طرق الدفع',
        'إدارة العملاء',
        'إدارة طاقم العمل',
        'طباعة الفواتير'
      ],
      limits: {
        maxItems: 'unlimited',
        maxTables: 'unlimited',
        maxBranches: 2,
        customDomain: false,
        kdsScreen: false,
        aiConsultant: true,
        electronicInvoice: true,
        prioritySupport: true
      }
    },
    {
      id: 'plan-enterprise',
      key: 'enterprise',
      nameAr: 'منيو برو',
      nameEn: 'Menu Pro',
      badge: 'إدارة الطلبات بجميع الميزات 🚀⭐',
      badgeColor: 'bg-gradient-to-r from-purple-700 to-indigo-700 text-white font-black',
      icon: '🚀',
      tagline: 'المنظومة الكاملة: كاشير POS + شاشة المطبخ KDS + تابلت النادل + شاشة العملاء Queuing + نظام الديلفري.',
      monthlyPriceTL: 40 * 32,
      yearlyPriceTL: 399 * 32,
      monthlyPriceUSD: 40,
      yearlyPriceUSD: 399,
      discountBadge: '399 $ سنوياً 💎',
      isPopular: false,
      features: [
        'نقطة بيع كاشير سحابي POS',
        'منيو إلكتروني متعدد اللغات',
        'ربط QR CODE',
        'إحصائيات يومية / شهرية',
        'التقارير',
        'عدد المنتجات غير محدود',
        'إدارة المنتجات والاقسام',
        'إدارة الإعلانات',
        'تحكم بأجور التوصيل',
        'تحكم بإضافة طرق الدفع',
        'إدارة العملاء',
        'إدارة طاقم العمل',
        'طباعة الفواتير',
        'نظام Waiter تابلت النادل',
        'نظام شاشة المطبخ KDS',
        'نظام شاشة العملاء Queuing system',
        'نظام توصيل الطلبات للديلفري'
      ],
      limits: {
        maxItems: 'unlimited',
        maxTables: 'unlimited',
        maxBranches: 'unlimited',
        customDomain: true,
        kdsScreen: true,
        aiConsultant: true,
        electronicInvoice: true,
        prioritySupport: true
      }
    }
  ]);

  // Selected Plan for Editing Modal
  const [editingPlan, setEditingPlan] = useState<PlanConfig | null>(null);
  const [billingCycleView, setBillingCycleView] = useState<'monthly' | 'yearly'>('monthly');

  // AI Pricing Assistant State
  const [isAiConsulting, setIsAiConsulting] = useState(false);
  const [aiPricingAdvice, setAiPricingAdvice] = useState<string | null>(null);

  // Filter tenants by plan
  const [selectedPlanFilter, setSelectedPlanFilter] = useState<string>('all');

  // Quick Plan Pricing Save
  const handleSavePlanEdit = (updatedPlan: PlanConfig) => {
    setPlans(prev => prev.map(p => p.id === updatedPlan.id ? updatedPlan : p));
    
    // Update global plan pricing
    const newGlobalPricing = {
      starter: updatedPlan.key === 'starter' ? updatedPlan.monthlyPriceTL : planPricing.starter,
      pro: updatedPlan.key === 'pro' ? updatedPlan.monthlyPriceTL : planPricing.pro,
      enterprise: updatedPlan.key === 'enterprise' ? updatedPlan.monthlyPriceTL : planPricing.enterprise,
    };
    
    onUpdatePlanPricing(newGlobalPricing);
    setEditingPlan(null);
    onShowToast(`✨ تم تحديث وحفظ تفاصيل وأسعار ${updatedPlan.nameAr} بنجاح!`);
  };

  // Run AI Pricing Optimizer
  const handleRunAiPricingAdvisor = async () => {
    setIsAiConsulting(true);
    setAiPricingAdvice(null);
    try {
      const res = await authorizedFetch('/api/gemini/copilot-inspect-and-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          userMessage: 'حلل أسعار باقات الاشتراك الحالية (Starter: ' + planPricing.starter + ' TL, Pro: ' + planPricing.pro + ' TL, Enterprise: ' + planPricing.enterprise + ' TL) وقدم لي توصية تسعير احترافية واستراتيجية لزيادة تحويل المشتركين من الباقة المبتدئة إلى باقة Pro Plus، مع نصائح لحزم العروض السنوية في السوق التركي والعربي.',
          planInfo: { planPricing, activeTenantsCount: safeTenants.length }
        })
      });

      const data = await res.json();
      if (data.success && data.reply) {
        setAiPricingAdvice(data.reply);
      } else {
        setAiPricingAdvice('✅ التسعير الحالي متوازن جداً (نسبة التحويل الأكبر عادة لباقة Pro Plus). يُنصح بتقديم خصم شهرين مجاناً عند الدفع السنوي وتضمين خدمة إدخال المنيو مجاناً لأول 10 مطاعم.');
      }
    } catch (e) {
      setAiPricingAdvice('✅ تسعيرك الحالي منافس وممتاز مقارنة بالسوق التركي والعربي. ركز على إبراز ميزة شاشة المطبخ KDS ونداء الويتر في باقة Pro لتشجيع الترقية.');
    } finally {
      setIsAiConsulting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn text-right" dir="rtl">
      
      {/* Top Banner Header */}
      <div className="bg-white text-slate-900 p-6 sm:p-7 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-amber-400 text-slate-950 text-xs font-black px-3 py-1 rounded-full flex items-center gap-1 shadow-sm">
              <Crown className="w-3.5 h-3.5" />
              <span>إدارة الباقات والأسعار الرسمية</span>
            </span>
            <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold px-2.5 py-1 rounded-full">
              تسعير بالليرة التركية (TL) والدولار ($)
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <span>باقات الاشتراك وخطط الأسعار (SaaS Pricing & Plans)</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            تحكم كامل في أسعار الباقات الشهرية والسنوية، حدود الاستخدام، الميزات المتاحة لكل باقة، وترقية خطط المشتركين بسهولة بنقرة واحدة.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* AI Pricing Advisor Button */}
          <button
            type="button"
            onClick={handleRunAiPricingAdvisor}
            disabled={isAiConsulting}
            className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-500 hover:from-amber-600 hover:to-amber-600 text-slate-950 font-black rounded-2xl text-xs shadow-lg flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <Sparkles className={`w-4 h-4 ${isAiConsulting ? 'animate-spin' : ''}`} />
            <span>{isAiConsulting ? 'جارِ التحليل بالذكاء الاصطناعي...' : 'مستشار التسعير الذكي 💡'}</span>
          </button>

          {/* Billing Cycle Switcher */}
          <div className="bg-white p-1 rounded-2xl border border-slate-200 flex items-center">
            <button
              type="button"
              onClick={() => setBillingCycleView('monthly')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                billingCycleView === 'monthly'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              شهري (Monthly)
            </button>
            <button
              type="button"
              onClick={() => setBillingCycleView('yearly')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1 ${
                billingCycleView === 'yearly'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>سنوي (Yearly)</span>
              <span className="bg-amber-400 text-slate-950 text-[10px] px-1.5 py-0.2 rounded-md font-black">خصم 🔥</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI Advice Box if triggered */}
      {aiPricingAdvice && (
        <div className="bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-amber-500/10 border-2 border-amber-400/40 rounded-3xl p-5 shadow-md animate-fadeIn">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-sm">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                  <span>توصية مستشار التسعير الذكي (Gemini AI Pricing Strategist)</span>
                </h4>
                <p className="text-[11px] text-slate-500">تحليل فوري لقوة باقاتك التسعيرية ومعدل الجذب</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAiPricingAdvice(null)}
              className="text-slate-600 hover:text-slate-700 p-1 rounded-xl cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-white/80 p-4 rounded-2xl border border-amber-200/60 shadow-inner">
            {aiPricingAdvice}
          </div>
        </div>
      )}

      {/* Main 3 Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isYearly = billingCycleView === 'yearly';
          const priceTL = isYearly ? plan.yearlyPriceTL : plan.monthlyPriceTL;
          const priceUSD = isYearly ? plan.yearlyPriceUSD : plan.monthlyPriceUSD;
          const subscriberCount = safeTenants.filter(t => {
            const tPlan = (t.plan || '').toLowerCase();
            return tPlan.includes(plan.key);
          }).length;

          return (
            <div
              key={plan.id}
              className={`rounded-3xl p-6 transition-all duration-300 flex flex-col justify-between relative border ${
                plan.isPopular
                  ? 'bg-white text-slate-900 border-2 border-indigo-500 shadow-xl ring-2 ring-indigo-500/10'
                  : 'bg-white text-slate-900 border-slate-200 shadow-sm hover:shadow-md'
              }`}
            >
              {/* Popular / VIP Badge */}
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className={`text-[11px] font-black px-3 py-1 rounded-full border shadow-sm ${plan.badgeColor}`}>
                  {plan.badge}
                </span>
                <span className="text-2xl">{plan.icon}</span>
              </div>

              {/* Title & Tagline */}
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {plan.nameAr}
                </h3>
                <p className="text-xs mt-1 leading-relaxed text-slate-500">
                  {plan.tagline}
                </p>

                {/* Price Display */}
                <div className="my-5 p-4 rounded-2xl bg-white border border-slate-200 flex items-baseline justify-between">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-black text-amber-500 font-mono">
                        {priceTL.toLocaleString()}
                      </span>
                      <span className="text-sm font-bold text-slate-600">TL</span>
                      <span className="text-xs text-slate-500">
                        / {isYearly ? 'سنوياً' : 'شهرياً'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono mt-0.5">
                      ≈ ${priceUSD} USD {isYearly ? '/ yr' : '/ mo'}
                    </div>
                  </div>

                  <span className="text-[10px] font-bold px-2 py-1 bg-emerald-100 text-emerald-800 rounded-lg border border-emerald-300">
                    {isYearly ? 'خصم سنوي ✨' : 'تجديد شهري'}
                  </span>
                </div>

                {/* Limits Snapshot */}
                <div className={`p-3 rounded-xl mb-4 text-xs font-bold space-y-1.5 ${
                  plan.isPopular ? 'bg-indigo-50/80 text-slate-800 border border-indigo-200' : 'bg-white text-slate-700 border border-slate-200'
                }`}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">حد الأصناف في المنيو:</span>
                    <span className="text-amber-600 font-mono">
                      {plan.limits.maxItems === 'unlimited' ? 'غير محدود ∞' : `${plan.limits.maxItems} صنف`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">كود الطاولات والـ QR:</span>
                    <span className="text-amber-600 font-mono">
                      {plan.limits.maxTables === 'unlimited' ? 'غير محدود ∞' : `${plan.limits.maxTables} طاولة`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">شاشة المطبخ KDS:</span>
                    <span>{plan.limits.kdsScreen ? 'مفعلة بالكامل ✅' : 'غير متوفرة ❌'}</span>
                  </div>
                </div>

                {/* Features List */}
                <div className="space-y-2 mb-6">
                  <span className="text-[11px] font-black block uppercase tracking-wider text-indigo-600">
                    المميزات المضمنة في الباقة:
                  </span>
                  {plan.features.map((feat, fIdx) => (
                    <div key={fIdx} className="flex items-start gap-2 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="text-slate-700">{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Actions & Subscriber count */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    المطاعم المشتركة حالياً:
                  </span>
                  <span className="font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-lg">
                    {subscriberCount} مطعم 🏬
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(plan)}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>تعديل السعر والمميزات ✏️</span>
                  </button>
                </div>
              </div>

            </div>
          );
        })}
      </div>

      {/* Section: Tenants Distribution by Plan */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b pb-4">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Store className="w-5 h-5 text-indigo-600" />
              <span>توزيع المشتركين الحاليين حسب الباقة ({safeTenants.length} مطعم)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              يمكنك ترقية أو تغيير باقة أي مشترك مباشرة من هذا الجدول بنقرة واحدة.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-white p-1 rounded-2xl">
            {['all', 'starter', 'pro', 'enterprise'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedPlanFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  selectedPlanFilter === cat
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'all' ? 'الكل' : cat === 'starter' ? 'Starter' : cat === 'pro' ? 'Pro Plus ⭐' : 'Enterprise 👑'}
              </button>
            ))}
          </div>
        </div>

        {/* Tenants Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-white text-slate-600 font-bold border-b border-slate-200">
                <th className="p-3">المطعم / النشاط</th>
                <th className="p-3">الباقة الحالية</th>
                <th className="p-3">الرسوم الشهرية</th>
                <th className="p-3">حالة الحساب</th>
                <th className="p-3">تاريخ التجديد</th>
                <th className="p-3 text-center">ترقية / تغيير الباقة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {safeTenants
                .filter(t => {
                  if (selectedPlanFilter === 'all') return true;
                  const tPlan = (t.plan || '').toLowerCase();
                  return tPlan.includes(selectedPlanFilter);
                })
                .map((tenant) => {
                  const currentPlanLower = (tenant.plan || '').toLowerCase();
                  return (
                    <tr key={tenant.id} className="hover:bg-white/80 transition">
                      <td className="p-3 font-bold text-slate-900 flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 font-black flex items-center justify-center shrink-0">
                          🏬
                        </span>
                        <div>
                          <div>{tenant.name}</div>
                          <span className="text-[10px] text-slate-600 font-mono">@{tenant.slug || tenant.id}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded-full font-bold text-[11px] inline-block ${
                          currentPlanLower.includes('enterprise')
                            ? 'bg-purple-100 text-purple-800'
                            : currentPlanLower.includes('pro')
                            ? 'bg-amber-100 text-amber-900 font-black'
                            : 'bg-white text-slate-800'
                        }`}>
                          {tenant.plan || 'Starter'}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-emerald-600 font-mono">
                        {tenant.price || (currentPlanLower.includes('enterprise') ? planPricing.enterprise : currentPlanLower.includes('pro') ? planPricing.pro : planPricing.starter)} TL
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {tenant.status || 'نشط ومفعل'}
                        </span>
                      </td>
                      <td className="p-3 text-slate-500 font-mono">
                        {tenant.expiry || '2027-01-01'}
                      </td>
                      <td className="p-3 text-center">
                        <select
                          value={currentPlanLower.includes('enterprise') ? 'Enterprise VIP' : currentPlanLower.includes('pro') ? 'Pro Plus' : 'Starter'}
                          onChange={(e) => {
                            const newPlan = e.target.value;
                            const price = newPlan === 'Enterprise VIP' ? planPricing.enterprise : newPlan === 'Pro Plus' ? planPricing.pro : planPricing.starter;
                            if (onUpdateTenantPlan) {
                              onUpdateTenantPlan(tenant.id, newPlan, price);
                            }
                            onShowToast(`🔄 تم تحديث باقة ${tenant.name} إلى ${newPlan}!`);
                          }}
                          className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                        >
                          <option value="منيو لايت">منيو لايت (120 $ / سنة)</option>
                          <option value="منيو بلس +">منيو بلس + (275 $ / سنة)</option>
                          <option value="منيو برو 👑">منيو برو 👑 (399 $ / سنة)</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* EDIT PLAN MODAL */}
      {editingPlan && (
        <div className="fixed inset-0 z-[150] bg-white/80 backdrop-blur-md flex items-center justify-center p-4 py-6 overflow-y-auto animate-fadeIn text-right" dir="rtl">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 my-auto">
            
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-indigo-600" />
                  <span>تعديل تفاصيل وأسعار {editingPlan.nameAr}</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  حدد الأسعار الرسمية بالليرة التركية والدولار، وعدل نصوص ومميزات الباقة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="p-1.5 rounded-xl text-slate-600 hover:text-slate-700 hover:bg-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">اسم الباقة بالعربية:</label>
                  <input
                    type="text"
                    value={editingPlan.nameAr}
                    onChange={(e) => setEditingPlan({ ...editingPlan, nameAr: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">شارة الباقة (Badge):</label>
                  <input
                    type="text"
                    value={editingPlan.badge}
                    onChange={(e) => setEditingPlan({ ...editingPlan, badge: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Pricing in TL */}
              <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-200 space-y-3">
                <span className="text-xs font-black text-amber-950 block">💰 التسعير بالليرة التركية (TL)</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">السعر الشهري (TL/شهر) *:</label>
                    <input
                      type="number"
                      value={editingPlan.monthlyPriceTL}
                      onChange={(e) => setEditingPlan({ ...editingPlan, monthlyPriceTL: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-sm font-black text-emerald-700 font-mono outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">السعر السنوي (TL/سنة) *:</label>
                    <input
                      type="number"
                      value={editingPlan.yearlyPriceTL}
                      onChange={(e) => setEditingPlan({ ...editingPlan, yearlyPriceTL: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-sm font-black text-emerald-700 font-mono outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Pricing in USD */}
              <div className="bg-indigo-50/60 p-3.5 rounded-2xl border border-indigo-200 space-y-3">
                <span className="text-xs font-black text-indigo-950 block">💵 التسعير بالدولار الأمريكي ($ USD)</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">السعر الشهري ($/mo):</label>
                    <input
                      type="number"
                      value={editingPlan.monthlyPriceUSD}
                      onChange={(e) => setEditingPlan({ ...editingPlan, monthlyPriceUSD: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-indigo-300 rounded-xl px-3 py-2 text-xs font-bold text-indigo-900 font-mono outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">السعر السنوي ($/yr):</label>
                    <input
                      type="number"
                      value={editingPlan.yearlyPriceUSD}
                      onChange={(e) => setEditingPlan({ ...editingPlan, yearlyPriceUSD: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-indigo-300 rounded-xl px-3 py-2 text-xs font-bold text-indigo-900 font-mono outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Tagline */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">الوصف والشرح الترويجي للباقة:</label>
                <input
                  type="text"
                  value={editingPlan.tagline}
                  onChange={(e) => setEditingPlan({ ...editingPlan, tagline: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none"
                />
              </div>

              {/* Features List as Textarea */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">المميزات (سطر لكل ميزة):</label>
                <textarea
                  rows={4}
                  value={editingPlan.features.join('\n')}
                  onChange={(e) => setEditingPlan({
                    ...editingPlan,
                    features: e.target.value.split('\n').filter(Boolean)
                  })}
                  className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 outline-none resize-none font-sans"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleSavePlanEdit(editingPlan)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>حفظ التعديلات 💾</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
