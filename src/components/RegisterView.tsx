import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, AlertCircle, Sparkles, QrCode, TrendingUp, 
  Eye, EyeOff, Utensils, Globe, ShieldCheck, ArrowRight, Zap, Check,
  CreditCard, MapPin, Building2, Phone, Mail, Lock
} from 'lucide-react';
import { User, createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { SaaSTenant, SiteSettings } from '../types';
import {
  auth,
  logOutFirebase,
  signInWithGoogle,
  consumeGoogleRedirectResult,
  clearGoogleRedirectResult,
} from '../lib/firebase';
import { MenuProLogo } from './common/MenuProLogo';

interface RegisterViewProps {
  onRegisterSuccess: (newTenant: {
    name: string;
    email: string;
    phone: string;
    password?: string;
    ownerUid?: string;
    plan: string;
    price: number;
    type: 'شهري' | 'سنوي';
    slug: string;
    country?: string;
    city?: string;
    businessType?: string;
    languages?: string[];
    isDirectPurchase?: boolean;
  }) => void;
  onNavigateToLogin: () => void;
  siteSettings?: SiteSettings;
  tenants?: SaaSTenant[];
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  onRegisterSuccess,
  onNavigateToLogin,
  siteSettings,
  tenants = [],
}) => {
  // 1. Basic Information
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // 2. Activity, Country & City
  const [businessType, setBusinessType] = useState('مطعم وكافيه');
  const [country, setCountry] = useState('تركيا'); // التلقائي تركيا
  const [city, setCity] = useState('إسطنبول');
  const [customSlug, setCustomSlug] = useState('');

  // 3. Supported Languages for Menu & Support
  const [supportedLanguages, setSupportedLanguages] = useState<string[]>(['العربية']);

  // 4. Plan Selection: Trial (7 Days Free) or Direct Purchase (Lite 350 TL, Plus 680 TL, Pro VIP 1050 TL)
  const [subscriptionChoice, setSubscriptionChoice] = useState<'trial' | 'lite' | 'plus' | 'pro'>('trial');

  // Feedback & Loading
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Auto-generate clean slug from restaurant name
  const effectiveSlug = (customSlug || businessName)
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^\w\u0621-\u064A-]/g, '')
    .slice(0, 24) || 'my-store';

  // Toggle Language
  const toggleLanguage = (lang: string) => {
    if (supportedLanguages.includes(lang)) {
      if (supportedLanguages.length > 1) {
        setSupportedLanguages(supportedLanguages.filter(l => l !== lang));
      }
    } else {
      setSupportedLanguages([...supportedLanguages, lang]);
    }
  };

  // Google 1-Click Fast Register (Popup + Auto Redirect Fallback)
  const completeGoogleRegister = (user: User) => {
    clearGoogleRedirectResult();
    const userEmail = (user.email || '').toLowerCase().trim();
    const rawName = (user.displayName || '').trim();
    const gStoreName = businessName.trim() || (rawName ? `مطعم ${rawName}` : 'مطعمي الجديد');
    const gSlug = gStoreName
      .toLowerCase()
      .replace(/[\s_]+/g, '-')
      .replace(/[^a-z0-9-]/g, '') || `store-${Date.now().toString().slice(-4)}`;

    setEmail(userEmail);
    if (!businessName) setBusinessName(gStoreName);
    if (user.phoneNumber && !phone) setPhone(user.phoneNumber);

    const isDirect = subscriptionChoice !== 'trial';
    const planTitle = subscriptionChoice === 'pro' 
      ? 'باقة منيو برو VIP (399 $)' 
      : subscriptionChoice === 'plus' 
        ? 'باقة منيو بلس + (275 $)' 
        : subscriptionChoice === 'lite'
          ? 'باقة منيو لايت (120 $)'
          : 'باقة تجريبية مجانية (Trial 7 Days)';
    const planPrice = subscriptionChoice === 'pro' ? 399 : subscriptionChoice === 'plus' ? 275 : subscriptionChoice === 'lite' ? 120 : 0;
    const planType = subscriptionChoice === 'trial' ? 'شهري' : 'سنوي';

    setSuccessMsg(`🎉 تم الربط بحساب Google (${userEmail}) بنجاح! جاري إكمال التجهيز...`);

    setTimeout(() => {
      onRegisterSuccess({
        name: gStoreName,
        email: userEmail,
        phone: phone.trim() || user.phoneNumber || '+90 555 000 0000',
        ownerUid: user.uid,
        plan: planTitle,
        price: planPrice,
        type: planType,
        slug: gSlug,
        country,
        city,
        businessType,
        languages: supportedLanguages,
        isDirectPurchase: isDirect
      });
    }, 700);
  };

  useEffect(() => {
    let active = true;
    consumeGoogleRedirectResult().then((result) => {
      if (!active || !result || result.flow !== 'register') return;
      if (result.error) {
        clearGoogleRedirectResult();
        if (!result.error.includes('إغلاق نافذة')) {
          setErrorMsg(result.error);
        }
        return;
      }
      if (result.user) {
        completeGoogleRegister(result.user);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleRegister = () => {
    // Launch signInWithGoogle() immediately inside the click gesture so popups aren't delayed/blocked.
    const googleAuthPromise = signInWithGoogle({ flow: 'register' });

    setErrorMsg('');
    setSuccessMsg('');
    setIsGoogleLoading(true);

    googleAuthPromise
      .then(({ user, error, redirected }) => {
        if (redirected) {
          return;
        }
        setIsGoogleLoading(false);

        if (error || !user) {
          if (error && !error.includes('إغلاق نافذة')) {
            setErrorMsg(error || 'تعذر إتمام التسجيل السريع باستخدام Google');
          }
          return;
        }

        completeGoogleRegister(user);
      })
      .catch((err: any) => {
        setIsGoogleLoading(false);
        console.error('Google register error:', err);
        setErrorMsg('حدث خطأ أثناء الاتصال بحساب Google.');
      });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanName = businessName.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg('يرجى إدخال اسم المطعم أو الكافيه');
      return;
    }
    if (!cleanPhone) {
      setErrorMsg('يرجى إدخال رقم الجوال / الواتساب للتواصل وتفعيل الحساب');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMsg('يرجى إدخال كلمة مرور مكونة من 6 أحرف أو أرقام على الأقل');
      return;
    }
    if (confirmPassword && password !== confirmPassword) {
      setErrorMsg('كلمة المرور وتأكيد كلمة المرور غير متطابقين');
      return;
    }

    setIsLoading(true);
    let createdUid = '';
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password.trim());
      createdUid = cred.user.uid;
      await sendEmailVerification(cred.user).catch(() => {});
      await logOutFirebase();
    } catch (authErr: any) {
      setIsLoading(false);
      const code = String(authErr?.code || '');
      if (code === 'auth/email-already-in-use') {
        setErrorMsg('هذا البريد الإلكتروني مسجل مسبقاً. يمكنك تسجيل الدخول مباشرة.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('كلمة المرور ضعيفة جداً؛ يرجى اختيار 6 أحرف على الأقل.');
      } else {
        setErrorMsg('تعذر إنشاء الحساب في خدمة التوثيق حالياً. حاول مرة أخرى.');
      }
      return;
    }

    const cleanSlug = effectiveSlug || `store-${Date.now().toString().slice(-4)}`;
    const isDirect = subscriptionChoice !== 'trial';

    const planTitle = subscriptionChoice === 'pro' 
      ? 'باقة منيو برو VIP (399 $)' 
      : subscriptionChoice === 'plus' 
        ? 'باقة منيو بلس + (275 $)' 
        : subscriptionChoice === 'lite'
          ? 'باقة منيو لايت (120 $)'
          : 'باقة تجريبية مجانية (Trial 7 Days)';
    const planPrice = subscriptionChoice === 'pro' ? 399 : subscriptionChoice === 'plus' ? 275 : subscriptionChoice === 'lite' ? 120 : 0;
    const planType = subscriptionChoice === 'trial' ? 'شهري' : 'سنوي';

    setIsLoading(false);
    setSuccessMsg(
      isDirect
        ? `🎉 تم تسجيل مطعم "${cleanName}" وإرسال رابط تأكيد البريد الإلكتروني! يرجى تأكيد بريدك ثم تسجيل الدخول.`
        : `🎉 تم إنشاء حساب مطعم "${cleanName}" وإرسال رابط تأكيد البريد الإلكتروني إلى (${cleanEmail}).`
    );

    setTimeout(() => {
      onRegisterSuccess({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        ownerUid: createdUid,
        plan: planTitle,
        price: planPrice,
        type: planType,
        slug: cleanSlug,
        country,
        city,
        businessType,
        languages: supportedLanguages,
        isDirectPurchase: isDirect
      });
    }, 600);
  };

  return (
    <div className="w-full min-h-screen bg-[#f2f2f7] text-slate-900 flex items-center justify-center dir-rtl p-3 sm:p-5 md:p-8 select-none">
      <div className="w-full max-w-6xl mx-auto my-auto">
        <div className="bg-white border border-slate-200 rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT SIDE: BRAND SHOWCASE */}
          <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-indigo-950 via-[#5A2D82] to-slate-900 p-8 flex-col justify-between relative overflow-hidden text-white border-l border-indigo-900">
            {/* Top Branding */}
            <div className="relative z-10 space-y-6">
              <MenuProLogo
                variant="dark"
                size="lg"
                subtitle="منصة المنيو الرقمي وإدارة المطاعم"
              />

              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-2 backdrop-blur-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-amber-300 text-xs font-bold">
                    تجربة 7 أيام أو اشتراك مباشر
                  </span>
                  <span className="text-[11px] font-mono text-emerald-300">
                    تفعيل فوري
                  </span>
                </div>
                <p className="text-xs text-indigo-100 leading-relaxed">
                  يمكنك البدء فوراً بـ <strong className="text-white">فترة تجريبية مجانية 7 أيام</strong> دون دفع مسبق، أو <strong className="text-white">الاشتراك المباشر</strong> في باقتك وتفعيل كافة الصلاحيات مباشرة.
                </p>
              </div>
            </div>

            {/* Feature Cards */}
            <div className="relative z-10 my-6 space-y-3">
              <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-950/70 border border-white/15 text-amber-300 flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">منيو رقمي فوري بالباركود QR</div>
                  <div className="text-[11px] text-slate-200">مسح سريع من الطاولات وتصفح متعدد اللغات</div>
                </div>
              </div>

              <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-950/70 border border-white/15 text-emerald-300 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">نظام كاشير POS وشاشة مطبخ KDS</div>
                  <div className="text-[11px] text-slate-200">إدارة الصالة والطلبات المباشرة ونداء النادل</div>
                </div>
              </div>

              <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-950/70 border border-white/15 text-amber-300 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">دعم فني وتقارير مبيعات دقيقة</div>
                  <div className="text-[11px] text-slate-200">خدمة عملاء بالعربية والتركية والإنجليزية</div>
                </div>
              </div>
            </div>

            {/* Bottom Security Note */}
            <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-[11px] text-indigo-100">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>حماية سحابية وبيانات مشفرة</span>
              </span>
              <span className="text-amber-300 font-mono font-bold">Menu Pro SaaS</span>
            </div>
          </div>

          {/* RIGHT SIDE: REGISTRATION FORM */}
          <div className="lg:col-span-7 bg-white p-5 sm:p-7 md:p-8 flex flex-col justify-between text-right overflow-y-auto text-slate-900">
            <div>
              {/* Header */}
              <div className="mb-4 text-center sm:text-right">
                <div className="flex sm:hidden items-center justify-center mb-3">
                  <MenuProLogo variant="light" size="sm" />
                </div>

                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  تسجيل حساب مطعم جديد
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  أدخل بيانات مطعمك لبدء التجربة المجانية 7 أيام أو الاشتراك الفوري
                </p>
              </div>

              {errorMsg && (
                <div className="mb-3.5 bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleRegister}
                disabled={isLoading || isGoogleLoading}
                className="w-full py-2.5 px-4 mb-3.5 bg-slate-50 hover:bg-white text-slate-900 font-bold text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-2.5 cursor-pointer border border-slate-200 hover:border-[#5A2D82]"
              >
                {isGoogleLoading ? (
                  <div className="flex items-center gap-2 text-slate-900">
                    <span className="w-4 h-4 border-2 border-[#5A2D82] border-t-transparent rounded-full animate-spin" />
                    <span>جاري الربط السريع مع Google...</span>
                  </div>
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>التسجيل السريع بضغطة واحدة عبر Google</span>
                  </>
                )}
              </button>

              <div className="relative flex items-center justify-center my-3">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[11px] font-semibold text-slate-500 shrink-0">
                  أو إدخال البيانات يدوياً
                </span>
                <div className="border-t border-slate-200 w-full" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-900 mb-1">
                      اسم المطعم أو الكافيه <span className="text-amber-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="مثال: شاورما السلطان"
                      className="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-semibold text-slate-900 placeholder:text-slate-400 outline-none transition text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-900 mb-1">
                      رقم الجوال / الواتساب <span className="text-amber-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+90 555 123 4567"
                      className="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-mono text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-900 mb-1">
                      نوع النشاط <span className="text-amber-600">*</span>
                    </label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full px-2.5 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-semibold text-slate-900 outline-none cursor-pointer text-xs"
                    >
                      <option value="مطعم وكافيه">مطعم وكافيه</option>
                      <option value="شاورما وبرجر">شاورما وبرجر</option>
                      <option value="مشويات ومأكولات شرقية">مشويات شرقية</option>
                      <option value="حلويات ومخبوزات">حلويات ومخبوزات</option>
                      <option value="عصائر ومشروبات">عصائر ومشروبات</option>
                      <option value="بيتزا ومعجنات">بيتزا ومعجنات</option>
                      <option value="فود تراك">فود تراك</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-900 mb-1">
                      الدولة <span className="text-amber-600">*</span>
                    </label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-2.5 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-semibold text-slate-900 outline-none cursor-pointer text-xs"
                    >
                      <option value="تركيا">تركيا</option>
                      <option value="السعودية">السعودية</option>
                      <option value="الإمارات">الإمارات</option>
                      <option value="قطر">قطر</option>
                      <option value="الكويت">الكويت</option>
                      <option value="الأردن">الأردن</option>
                      <option value="أخرى">دولة أخرى</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-900 mb-1">
                      المدينة <span className="text-amber-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="إسطنبول"
                      className="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-semibold text-slate-900 placeholder:text-slate-400 outline-none transition text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-bold text-slate-900 text-xs">
                      خطة الاشتراك المطلوبة <span className="text-amber-600">*</span>
                    </label>
                    <span className="text-[11px] text-[#5A2D82] font-bold">
                      {subscriptionChoice === 'trial' ? 'فترة مجانية 7 أيام' : 'اشتراك مباشر'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'trial' as const, name: 'تجربة مجانية', price: '$0', note: '7 أيام مجاناً' },
                      { id: 'lite' as const, name: 'منيو لايت', price: '120 $ / سنة', note: 'منيو رقمي أساسي' },
                      { id: 'plus' as const, name: 'منيو بلس +', price: '275 $ / سنة', note: 'كاشير ومطبخ' },
                      { id: 'pro' as const, name: 'منيو برو', price: '399 $ / سنة', note: 'كامل الشاشات' },
                    ].map((planItem) => {
                      const active = subscriptionChoice === planItem.id;
                      return (
                        <button
                          key={planItem.id}
                          type="button"
                          onClick={() => setSubscriptionChoice(planItem.id)}
                          className={`p-2.5 rounded-xl border text-right cursor-pointer transition-colors flex flex-col justify-between ${
                            active
                              ? 'bg-[#5A2D82] border-[#5A2D82] text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-[#5A2D82]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-[11px] font-bold">{planItem.name}</span>
                            {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                          </div>
                          <div className="mt-1.5">
                            <span className={`text-xs font-bold font-mono ${active ? 'text-amber-300' : 'text-slate-900'}`}>
                              {planItem.price}
                            </span>
                            <span className={`text-[10px] block mt-0.5 ${active ? 'text-indigo-100' : 'text-slate-500'}`}>
                              {planItem.note}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-[11px] font-bold text-slate-900 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-[#5A2D82]" />
                      <span>اللغات المطلوبة للمنيو:</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: 'العربية', label: 'العربية' },
                        { id: 'Türkçe', label: 'Türkçe' },
                        { id: 'English', label: 'English' },
                      ].map((lang) => {
                        const isSelected = supportedLanguages.includes(lang.id);
                        return (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => toggleLanguage(lang.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                              isSelected
                                ? 'bg-[#5A2D82] text-amber-300'
                                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <span>{lang.label}</span>
                            {isSelected && <Check className="w-3 h-3" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-900 text-xs">
                      رابط المنيو المقترح <span className="text-amber-600">*</span>
                    </label>
                    <a
                      href={`/m/qr/${effectiveSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#5A2D82] hover:underline font-bold"
                    >
                      معاينة الرابط
                    </a>
                  </div>
                  <div className="flex items-center rounded-xl bg-slate-50 border border-slate-200 overflow-hidden text-xs dir-ltr">
                    <span className="px-3 py-2 bg-[#5A2D82] text-amber-300 font-mono font-bold text-[11px] shrink-0">
                      menupro.app/m/qr/
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      value={customSlug || effectiveSlug}
                      onChange={(e) => setCustomSlug(e.target.value)}
                      placeholder="my-store"
                      className="w-full px-3 py-2 bg-transparent text-slate-900 font-mono text-xs outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-900 mb-1">
                    البريد الإلكتروني للوحة التحكم <span className="text-amber-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="manager@example.com"
                    className="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-medium text-slate-900 placeholder:text-slate-400 outline-none transition text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-900 mb-1">
                      كلمة المرور (الافتراضية: 1234) <span className="text-amber-600">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="1234"
                        className="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-mono text-xs text-slate-900 placeholder:text-slate-400 outline-none transition pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-900 transition cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-900 mb-1">
                      تأكيد كلمة المرور <span className="text-amber-600">*</span>
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      dir="ltr"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="1234"
                      className="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl font-mono text-xs text-slate-900 placeholder:text-slate-400 outline-none transition"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 px-4 font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-2 mt-3 bg-gradient-to-r from-[#5A2D82] to-indigo-600 hover:from-[#4a226d] hover:to-indigo-700 text-white"
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>جاري معالجة الطلب وتجهيز الحساب...</span>
                    </span>
                  ) : subscriptionChoice === 'trial' ? (
                    <span>ابدأ التجربة المجانية الآن (7 أيام مجاناً)</span>
                  ) : subscriptionChoice === 'lite' ? (
                    <span className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-amber-300" />
                      <span>اشتراك مباشر — منيو لايت (120 $ / سنة)</span>
                    </span>
                  ) : subscriptionChoice === 'plus' ? (
                    <span className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-amber-300" />
                      <span>اشتراك مباشر — منيو بلس + (275 $ / سنة)</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-amber-300" />
                      <span>اشتراك مباشر — منيو برو (399 $ / سنة)</span>
                    </span>
                  )}
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={onNavigateToLogin}
                    className="text-xs text-slate-600 hover:text-slate-900 transition cursor-pointer font-semibold inline-flex items-center gap-1"
                  >
                    <span>هل لديك حساب مطعم بالفعل؟</span>
                    <span className="text-[#5A2D82] underline font-bold">تسجيل الدخول</span>
                  </button>
                </div>
              </form>
            </div>

            <div className="pt-4 text-center text-[10px] text-slate-500 font-medium">
              بالتسجيل في منصة Menu Pro أنت توافق على شروط الخدمة وسياسة الخصوصية.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

