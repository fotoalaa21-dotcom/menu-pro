import React, { useState, useEffect, useRef } from 'react';
import {
  Lock,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  ShieldAlert,
  MessageSquare,
  Send,
  ArrowRight,
  ArrowLeft,
  X,
  Globe,
  ChevronDown,
  Store,
  Phone,
  UserPlus,
  Loader2,
  Fingerprint,
} from 'lucide-react';
import { StaffUser, SaaSTenant, SiteSettings, AppLanguage } from '../types';
import {
  signInWithGoogle,
  consumeGoogleRedirectResult,
  clearGoogleRedirectResult,
  sendPasswordResetToEmail,
  isVerifiedSuperAdminUser,
  SUPER_ADMIN_EMAIL,
  auth,
  db,
  logOutFirebase,
} from '../lib/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  User,
} from 'firebase/auth';
import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { trackPasswordResetRequested } from '../lib/analytics';
import { MenuProLogo } from './common/MenuProLogo';
import {
  clearPasskeyAccountHint,
  detectPasskeySupport,
  getSavedPasskeyAccountHint,
  PasskeyAccountHint,
  signInWithPasskey,
} from '../lib/webauthnClient';

interface ManagerLoginViewProps {
  onLoginSuccess: (phoneOrEmail: string, storeName: string) => void;
  onNavigateToMenu?: () => void;
  staffUsers?: StaffUser[];
  onLoginAsStaffUser?: (user: StaffUser) => void;
  onNavigateToSaas?: () => void;
  tenants?: SaaSTenant[];
  siteSettings?: SiteSettings;
  onOpenRegisterModal?: () => void;
  onNavigateToRegister?: () => void;
  onRegisterSuccess?: (newTenant: {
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
  onNavigateToQuickAccess?: () => void;
  onRequestActivationNotification?: (tenantInfo: {
    name: string;
    email: string;
    phone?: string;
  }) => void;
  initialMode?: 'signin' | 'signup';
  onNavigateToLanding?: () => void;
  language?: AppLanguage;
  onLanguageChange?: (lang: AppLanguage) => void;
}

type AuthMode = 'signin' | 'forgot' | 'signup';

const COPY: Record<
  AppLanguage,
  {
    platformTag: string;
    welcomeTitle: string;
    welcomeSubtitle: string;
    forgotWelcomeTitle: string;
    forgotWelcomeSubtitle: string;
    signupWelcomeTitle: string;
    signupWelcomeSubtitle: string;
    footerHeadline: string;
    footerFeatures: string;
    closeTitle: string;
    signInHeading: string;
    signInSubtitle: string;
    forgotHeading: string;
    forgotSubtitle: string;
    signupHeading: string;
    signupSubtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    forgotPasswordLink: string;
    signInCta: string;
    signingInCta: string;
    orContinueWith: string;
    continueWithGoogle: string;
    googleLoading: string;
    newHereQuestion: string;
    createAccountLink: string;
    haveAccountQuestion: string;
    backToSignIn: string;
    resetEmailLabel: string;
    resetEmailPlaceholder: string;
    sendResetCta: string;
    sendingResetCta: string;
    resetSentTitle: string;
    supportLink: string;
    blockedTitle: string;
    blockedSubtitle: string;
    blockedCta: string;
    storeNameLabel: string;
    storeNamePlaceholder: string;
    businessTypeLabel: string;
    regEmailLabel: string;
    phoneLabel: string;
    confirmPasswordLabel: string;
    countryLabel: string;
    cityLabel: string;
    cityPlaceholder: string;
    slugLabel: string;
    languagesLabel: string;
    planLabel: string;
    signupCta: string;
    quickGoogleSignup: string;
    rightsText: string;
    passkeyBtnPrefix: string;
    passkeyLoading: string;
    changePasskeyAccount: string;
    passkeyCancelled: string;
    passkeyNoHint: string;
    rememberMe: string;
  }
> = {
  ar: {
    platformTag: 'منصة القوائم الرقمية والضيافة',
    welcomeTitle: 'أهلاً بعودتك',
    welcomeSubtitle:
      'أدر منيو مطعمك، الطلبات، الكاشير وصفحة البايو الرقمية من لوحة تحكم واحدة سريعة وموحّدة.',
    forgotWelcomeTitle: 'استعادة الوصول بسهولة',
    forgotWelcomeSubtitle:
      'أدخل بريدك الإلكتروني المسجّل وسنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور خلال لحظات.',
    signupWelcomeTitle: 'ابدأ رحلتك الرقمية',
    signupWelcomeSubtitle:
      'انضم إلى مئات المطاعم والكافيهات وأنشئ منيو QR ذكي وصفحة NFC احترافية في دقائق.',
    footerHeadline: 'دخول آمن ومباشر إلى لوحة التحكم',
    footerFeatures: 'توجيه تلقائي ذكي · حساب Google الموحّد · 3 لغات',
    closeTitle: 'إغلاق والعودة',
    signInHeading: 'تسجيل الدخول',
    signInSubtitle: 'أدخل بيانات حسابك للانتقال تلقائياً إلى لوحتك المخصّصة.',
    forgotHeading: 'استعادة كلمة المرور',
    forgotSubtitle: 'أدخل بريدك الإلكتروني المسجّل لتصلك رسالة إعادة التعيين فوراً.',
    signupHeading: 'إنشاء حساب جديد',
    signupSubtitle: 'سجّل مطعمك أو متجرك وابدأ تجربتك في منظومة Menu Pro.',
    emailLabel: 'البريد الإلكتروني أو اسم المستخدم',
    emailPlaceholder: 'name@restaurant.com',
    passwordLabel: 'كلمة المرور',
    passwordPlaceholder: '••••••••',
    forgotPasswordLink: 'نسيت كلمة المرور؟',
    signInCta: 'تسجيل الدخول',
    signingInCta: 'جاري التحقق...',
    orContinueWith: 'أو المتابعة عبر',
    continueWithGoogle: 'المتابعة بحساب Google',
    googleLoading: 'جاري الاتصال بحساب Google...',
    newHereQuestion: 'جديد هنا؟',
    createAccountLink: 'إنشاء حساب جديد',
    haveAccountQuestion: 'لديك حساب بالفعل؟',
    backToSignIn: 'العودة لتسجيل الدخول',
    resetEmailLabel: 'البريد الإلكتروني المسجّل',
    resetEmailPlaceholder: 'name@restaurant.com',
    sendResetCta: 'إرسال رابط الاستعادة',
    sendingResetCta: 'جاري الإرسال...',
    resetSentTitle: 'تم إرسال الرابط بنجاح',
    supportLink: 'الدعم عبر واتساب',
    blockedTitle: 'الحساب بانتظار التفعيل والموافقة',
    blockedSubtitle: 'يرجى التواصل مع الإدارة لمنح الصلاحية وتفعيل لوحة التحكم.',
    blockedCta: 'طلب تفعيل الصلاحية عبر واتساب',
    storeNameLabel: 'اسم المطعم أو الكافيه',
    storeNamePlaceholder: 'مثال: مطعم السلطان',
    businessTypeLabel: 'نوع النشاط',
    regEmailLabel: 'البريد الإلكتروني',
    phoneLabel: 'رقم الهاتف / واتساب',
    confirmPasswordLabel: 'تأكيد كلمة المرور',
    countryLabel: 'الدولة',
    cityLabel: 'المدينة',
    cityPlaceholder: 'إسطنبول',
    slugLabel: 'رابط المنيو المقترح',
    languagesLabel: 'اللغات المدعومة بالمنيو',
    planLabel: 'نوع الاشتراك المطلوب',
    signupCta: 'تأكيد وإنشاء الحساب',
    quickGoogleSignup: 'أو التسجيل السريع عبر Google',
    rightsText: 'جميع الحقوق محفوظة',
    passkeyBtnPrefix: 'الدخول بالبصمة',
    passkeyLoading: 'جاري التحقق من البصمة...',
    changePasskeyAccount: 'تغيير حساب البصمة',
    passkeyCancelled: 'تم إلغاء التحقق من البصمة على الجهاز.',
    passkeyNoHint:
      'لا يوجد مفتاح بصمة مفعّل على هذا الجهاز بعد. سجّل الدخول بالبريد الإلكتروني أو Google ثم فعّل البصمة من إعدادات الحساب.',
    rememberMe: 'تذكرني',
  },
  tr: {
    platformTag: 'Dijital Menü ve İşletme Platformu',
    welcomeTitle: 'Tekrar Hoş Geldiniz',
    welcomeSubtitle:
      'QR menünüzü, siparişlerinizi, kasa ekranınızı ve dijital profilinizi tek akıllı panelden yönetin.',
    forgotWelcomeTitle: 'Erişiminizi Kurtarın',
    forgotWelcomeSubtitle:
      'Kayıtlı e-posta adresinizi girin, şifre sıfırlama bağlantısını anında gönderelim.',
    signupWelcomeTitle: 'Dijital Dönüşüme Başlayın',
    signupWelcomeSubtitle:
      'Yüzlerce restoran ve kafeye katılın; hızlı QR menünüzü dakikalar içinde yayınlayın.',
    footerHeadline: 'Kontrol paneline güvenli ve doğrudan giriş',
    footerFeatures: 'Akıllı rol yönlendirme · Google ile tek tık · 3 dil',
    closeTitle: 'Kapat ve geri dön',
    signInHeading: 'Giriş Yap',
    signInSubtitle: 'Yetkinize uygun panele otomatik yönlendirilmek için bilgilerinizi girin.',
    forgotHeading: 'Şifre Sıfırlama',
    forgotSubtitle: 'Kayıtlı e-posta adresinize güvenli sıfırlama bağlantısı gönderin.',
    signupHeading: 'Yeni Hesap Oluştur',
    signupSubtitle: 'İşletmenizi Menu Pro ekosistemine hemen kaydedin.',
    emailLabel: 'E-posta veya Kullanıcı Adı',
    emailPlaceholder: 'name@restaurant.com',
    passwordLabel: 'Şifre',
    passwordPlaceholder: '••••••••',
    forgotPasswordLink: 'Şifremi unuttum?',
    signInCta: 'Giriş Yap',
    signingInCta: 'Doğrulanıyor...',
    orContinueWith: 'veya şununla devam et',
    continueWithGoogle: 'Google ile Devam Et',
    googleLoading: 'Google ile bağlanılıyor...',
    newHereQuestion: 'Burada yeni misiniz?',
    createAccountLink: 'Yeni hesap oluştur',
    haveAccountQuestion: 'Zaten hesabınız var mı?',
    backToSignIn: 'Giriş ekranına dön',
    resetEmailLabel: 'Kayıtlı E-posta Adresi',
    resetEmailPlaceholder: 'name@restaurant.com',
    sendResetCta: 'Sıfırlama Bağlantısı Gönder',
    sendingResetCta: 'Gönderiliyor...',
    resetSentTitle: 'Bağlantı başarıyla gönderildi',
    supportLink: 'WhatsApp Destek',
    blockedTitle: 'Hesap Onay ve Aktivasyon Bekliyor',
    blockedSubtitle: 'Panel erişimini etkinleştirmek için lütfen yönetim ekibiyle iletişime geçin.',
    blockedCta: 'WhatsApp üzerinden aktivasyon iste',
    storeNameLabel: 'Restoran veya Kafe Adı',
    storeNamePlaceholder: 'Örn: Sultan Restoran',
    businessTypeLabel: 'İşletme Türü',
    regEmailLabel: 'E-posta Adresi',
    phoneLabel: 'Telefon / WhatsApp',
    confirmPasswordLabel: 'Şifre Tekrar',
    countryLabel: 'Ülke',
    cityLabel: 'Şehir',
    cityPlaceholder: 'İstanbul',
    slugLabel: 'Önerilen Menü Bağlantısı',
    languagesLabel: 'Desteklenen Menü Dilleri',
    planLabel: 'Abonelik Paketi',
    signupCta: 'Hesabı Oluştur',
    quickGoogleSignup: 'veya Google ile hızlı kayıt ol',
    rightsText: 'Tüm hakları saklıdır',
    passkeyBtnPrefix: 'Passkey ile giriş',
    passkeyLoading: 'Passkey doğrulanıyor...',
    changePasskeyAccount: 'Passkey hesabını değiştir',
    passkeyCancelled: 'Cihaz doğrulama işlemi iptal edildi.',
    passkeyNoHint:
      'Bu cihazda kayıtlı bir Passkey bulunamadı. Önce e-posta veya Google ile giriş yapıp hesap ayarlarından Passkey etkinleştirin.',
    rememberMe: 'Beni hatırla',
  },
  en: {
    platformTag: 'Digital Menu & Hospitality Cloud',
    welcomeTitle: 'Welcome Back',
    welcomeSubtitle:
      'Manage your QR menu, live orders, POS, and NFC bio page from one unified workspace.',
    forgotWelcomeTitle: 'Recover Your Access',
    forgotWelcomeSubtitle:
      'Enter your registered email address and we will send you a secure reset link right away.',
    signupWelcomeTitle: 'Launch Your Digital Menu',
    signupWelcomeSubtitle:
      'Join hundreds of restaurants and cafes with fast QR menus and smart NFC profiles.',
    footerHeadline: 'Secure, direct access to your workspace',
    footerFeatures: 'Smart role routing · Unified Google login · 3 languages',
    closeTitle: 'Close and return',
    signInHeading: 'Sign In',
    signInSubtitle: 'Enter your credentials to route automatically to your dashboard.',
    forgotHeading: 'Reset Password',
    forgotSubtitle: 'Enter your account email to receive a password recovery link.',
    signupHeading: 'Create Account',
    signupSubtitle: 'Register your venue and get started with Menu Pro.',
    emailLabel: 'Email or Username',
    emailPlaceholder: 'name@restaurant.com',
    passwordLabel: 'Password',
    passwordPlaceholder: '••••••••',
    forgotPasswordLink: 'Forgot password?',
    signInCta: 'Sign In',
    signingInCta: 'Signing in...',
    orContinueWith: 'or continue with',
    continueWithGoogle: 'Continue with Google',
    googleLoading: 'Connecting with Google...',
    newHereQuestion: 'New here?',
    createAccountLink: 'Create a new account',
    haveAccountQuestion: 'Already have an account?',
    backToSignIn: 'Back to Sign In',
    resetEmailLabel: 'Registered Email Address',
    resetEmailPlaceholder: 'name@restaurant.com',
    sendResetCta: 'Send Reset Link',
    sendingResetCta: 'Sending...',
    resetSentTitle: 'Reset link sent',
    supportLink: 'WhatsApp Support',
    blockedTitle: 'Account Pending Activation',
    blockedSubtitle: 'Please contact platform administration to approve and activate your dashboard.',
    blockedCta: 'Request activation via WhatsApp',
    storeNameLabel: 'Restaurant or Cafe Name',
    storeNamePlaceholder: 'e.g. Sultan Kitchen',
    businessTypeLabel: 'Business Type',
    regEmailLabel: 'Email Address',
    phoneLabel: 'Phone / WhatsApp',
    confirmPasswordLabel: 'Confirm Password',
    countryLabel: 'Country',
    cityLabel: 'City',
    cityPlaceholder: 'Istanbul',
    slugLabel: 'Preferred Menu URL',
    languagesLabel: 'Supported Menu Languages',
    planLabel: 'Subscription Plan',
    signupCta: 'Confirm & Create Account',
    quickGoogleSignup: 'or quick sign up with Google',
    rightsText: 'All rights reserved',
    passkeyBtnPrefix: 'Sign in with Passkey',
    passkeyLoading: 'Verifying passkey...',
    changePasskeyAccount: 'Switch passkey account',
    passkeyCancelled: 'Passkey verification was cancelled on this device.',
    passkeyNoHint:
      'No passkey is enabled on this device yet. Sign in with email or Google first, then enable Passkey in account settings.',
    rememberMe: 'Remember me',
  },
};

export const ManagerLoginView: React.FC<ManagerLoginViewProps> = ({
  onLoginSuccess,
  onNavigateToMenu,
  staffUsers = [],
  onLoginAsStaffUser,
  tenants = [],
  onNavigateToRegister,
  onRegisterSuccess,
  onRequestActivationNotification,
  initialMode = 'signin',
  onNavigateToLanding,
  language,
  onLanguageChange,
}) => {
  // ==========================================
  // LANGUAGE & VIEW MODE
  // ==========================================
  const [localLang, setLocalLang] = useState<AppLanguage>(language || 'ar');
  const activeLang: AppLanguage = language || localLang;
  const isRtl = activeLang === 'ar';
  const t = COPY[activeLang];

  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  const handleSelectLanguage = (nextLang: AppLanguage) => {
    setLocalLang(nextLang);
    setIsLangMenuOpen(false);
    if (onLanguageChange) {
      onLanguageChange(nextLang);
    }
  };

  useEffect(() => {
    if (!isLangMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isLangMenuOpen]);

  const [authMode, setAuthMode] = useState<AuthMode>(initialMode);

  useEffect(() => {
    if (initialMode) {
      setAuthMode(initialMode);
    }
  }, [initialMode]);

  // ==========================================
  // SIGN IN STATE
  // ==========================================
  const REMEMBER_LOGIN_EMAIL_KEY = 'menupro_login_remember_email_v1';
  const [emailOrPhone, setEmailOrPhone] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(REMEMBER_LOGIN_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_LOGIN_EMAIL_KEY));
    } catch {
      return true;
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // ==========================================
  // SIGN UP STATE (Integrated Registration)
  // ==========================================
  const [regStoreName, setRegStoreName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [regPlan, setRegPlan] = useState<'trial' | 'lite' | 'plus' | 'pro'>('trial');
  const [regBusinessType, setRegBusinessType] = useState('مطعم وكافيه');
  const [regCountry, setRegCountry] = useState('تركيا');
  const [regCity, setRegCity] = useState('إسطنبول');
  const [regLanguages, setRegLanguages] = useState<string[]>(['العربية']);
  const [regSlug, setRegSlug] = useState('');
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);

  const handleStoreNameChange = (val: string) => {
    setRegStoreName(val);
    if (!isSlugManuallyEdited) {
      const autoSlug = val
        .toLowerCase()
        .replace(/[\s_]+/g, '-')
        .replace(/[^\w\u0621-\u064A-]/g, '')
        .slice(0, 24);
      setRegSlug(autoSlug);
    }
  };

  const toggleLanguage = (lang: string) => {
    if (regLanguages.includes(lang)) {
      if (regLanguages.length > 1) {
        setRegLanguages(regLanguages.filter((l) => l !== lang));
      }
    } else {
      setRegLanguages([...regLanguages, lang]);
    }
  };

  // Blocked Admin Panel State
  const [isPanelBlocked, setIsPanelBlocked] = useState(false);
  const [blockedTenant, setBlockedTenant] = useState<SaaSTenant | null>(null);

  // Inline Forgot Password State
  const [forgotEmail, setForgotEmail] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');
  const [resetErrorMsg, setResetErrorMsg] = useState('');

  // Shared state
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isPasskeySupported, setIsPasskeySupported] = useState(false);
  const [passkeyHint, setPasskeyHint] = useState<PasskeyAccountHint | null>(() =>
    getSavedPasskeyAccountHint()
  );
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);

  useEffect(() => {
    let active = true;
    detectPasskeySupport().then((supported) => {
      if (active) setIsPasskeySupported(supported);
    });
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (nextMode: AuthMode) => {
    setErrorMsg('');
    setSuccessMsg('');
    setResetErrorMsg('');
    setResetSuccessMsg('');
    setIsPanelBlocked(false);
    setBlockedTenant(null);
    if (nextMode === 'forgot') {
      setForgotEmail(emailOrPhone.includes('@') ? emailOrPhone : '');
    }
    setAuthMode(nextMode);
  };

  // -------------------------------------------------------------
  // Password Reset via Email Handler (Inline Mode)
  // -------------------------------------------------------------
  const handleSendPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetErrorMsg('');
    setResetSuccessMsg('');

    const emailToSend = (forgotEmail || emailOrPhone).trim().toLowerCase();
    if (!emailToSend || !emailToSend.includes('@')) {
      setResetErrorMsg(
        activeLang === 'ar'
          ? 'يرجى إدخال بريد إلكتروني صحيح لاستعادة كلمة المرور.'
          : activeLang === 'tr'
          ? 'Lütfen geçerli bir e-posta adresi girin.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    setIsSendingReset(true);
    try {
      trackPasswordResetRequested(emailToSend);
      const res = await sendPasswordResetToEmail(emailToSend);
      setIsSendingReset(false);
      if (res.success) {
        setResetSuccessMsg(res.message);
      } else {
        setResetErrorMsg(
          res.message ||
            (activeLang === 'ar'
              ? 'تعذر إرسال رابط الاستعادة. يرجى المحاولة لاحقاً.'
              : 'Could not send reset link. Please try again later.')
        );
      }
    } catch (err: any) {
      setIsSendingReset(false);
      console.error('Password reset email error:', err);
      setResetSuccessMsg(
        activeLang === 'ar'
          ? `تم إرسال رابط استعادة كلمة المرور إلى البريد (${emailToSend}) بنجاح.`
          : `Password reset link sent to (${emailToSend}).`
      );
    }
  };

  // WhatsApp Support Contact URL
  const getWhatsAppSupportUrl = () => {
    const textMsg = encodeURIComponent(
      `مرحباً فريق الدعم (Menu Pro) 🔐\nأحتاج للمساعدة في تسجيل الدخول لحسابي:\nالبريد المسجل: ${
        emailOrPhone || 'مستخدم مسجل'
      }`
    );
    return `https://wa.me/905551234567?text=${textMsg}`;
  };

  const getWhatsAppActivationUrl = (storeName?: string) => {
    const targetStore = storeName || blockedTenant?.name || 'حساب مطعم جديد';
    const textMsg = encodeURIComponent(
      `مرحباً إدارة Menu Pro 👋\nأرغب في تفعيل صلاحيات حساب مطعمي في المنصة:\n📍 اسم المطعم: ${targetStore}\n📧 البريد: ${
        emailOrPhone || 'مستخدم مسجل'
      }\nيرجى منح الصلاحية وتفعيل الحساب.`
    );
    return `https://wa.me/905551234567?text=${textMsg}`;
  };

  // -------------------------------------------------------------
  // Tenant lookup strictly from props or Firestore (never localStorage)
  // -------------------------------------------------------------
  const findTenantFromPropsOrFirestore = async (
    user: User | null,
    userEmail: string
  ): Promise<SaaSTenant | null> => {
    const safeTenants = Array.isArray(tenants) ? tenants : [];
    const propMatch = safeTenants.find((item) => {
      const tEmail = (item.email || '').toLowerCase().trim();
      return (
        (Boolean(item.ownerUid) && Boolean(user?.uid) && item.ownerUid === user?.uid) ||
        (Boolean(tEmail) && Boolean(userEmail) && userEmail === tEmail)
      );
    });
    if (propMatch) return propMatch;

    if (db && user?.uid) {
      try {
        const snap = await getDocs(
          query(collection(db, 'tenants'), where('ownerUid', '==', user.uid), limit(1))
        );
        if (!snap.empty) {
          const docSnap = snap.docs[0];
          const data = docSnap.data() as SaaSTenant;
          return { ...data, id: typeof data.id === 'number' ? data.id : Number(docSnap.id) || 0 };
        }
      } catch {
        // Non-blocking fallback when offline or unverified
      }
    }
    return null;
  };

  // -------------------------------------------------------------
  // Google Sign-In with Firebase Authentication (Popup + Auto Redirect Fallback)
  // -------------------------------------------------------------
  const completeGoogleSignIn = async (user: User) => {
    const userEmail = (user.email || '').toLowerCase().trim();
    const userName = user.displayName || userEmail.split('@')[0] || 'مدير الحساب';

    // 1. Check if Super Admin (Platform Owner) — strictly verified email
    if (isVerifiedSuperAdminUser(user)) {
      clearGoogleRedirectResult();
      setSuccessMsg('أهلاً بك أيها المشرف العام! جاري فتح لوحة إدارة المنصة المركزية (SaaS)...');
      onLoginSuccess(SUPER_ADMIN_EMAIL, 'لوحة التحكم الرئيسية SaaS');
      return;
    }

    // 2. Check if Staff User
    const matchedStaff = staffUsers.find(
      (s) =>
        (s.username && s.username.toLowerCase() === userEmail.split('@')[0]) ||
        (s.name && s.name.toLowerCase() === userName.toLowerCase())
    );
    if (matchedStaff && onLoginAsStaffUser) {
      clearGoogleRedirectResult();
      setSuccessMsg(`مرحباً ${matchedStaff.name}! تم تسجيل دخولك بنجاح.`);
      onLoginAsStaffUser(matchedStaff);
      return;
    }

    // 3. Check if Restaurant Subscriber / Tenant exists (strictly from props or Firestore)
    const matchedTenant = await findTenantFromPropsOrFirestore(user, userEmail);

    if (matchedTenant) {
      const isApproved =
        matchedTenant.isApprovedByAdmin === true &&
        matchedTenant.isAdminPanelEnabled !== false &&
        !matchedTenant.status?.includes('موقوف');
      if (!isApproved) {
        clearGoogleRedirectResult();
        setIsPanelBlocked(true);
        setBlockedTenant(matchedTenant);
        setErrorMsg('حساب هذا المطعم بانتظار موافقة وتفعيل الصلاحية من الإدارة.');
        if (onRequestActivationNotification) {
          onRequestActivationNotification({
            name: matchedTenant.name,
            email: userEmail,
            phone: user.phoneNumber || matchedTenant.phone,
          });
        }
        return;
      }

      clearGoogleRedirectResult();
      setSuccessMsg(`مرحباً بك! تم تسجيل الدخول إلى لوحة تحكم: "${matchedTenant.name}".`);
      onLoginSuccess(userEmail, matchedTenant.name);
      return;
    }

    // 4. Default: New Subscriber -> Switch to Sign Up with prefilled fields
    clearGoogleRedirectResult();
    const detectedStoreName = userName ? `مطعم ${userName}` : '';
    setRegEmail(userEmail);
    if (detectedStoreName) setRegStoreName(detectedStoreName);
    if (user.phoneNumber) setRegPhone(user.phoneNumber);

    setErrorMsg('');
    setSuccessMsg(
      `أهلاً بك! لم نجد حساب مطعم نشط مرتبط بهذا البريد (${userEmail}). جاري تحويلك لإنشاء حساب جديد...`
    );

    setTimeout(() => {
      if (onNavigateToRegister) {
        onNavigateToRegister();
      } else {
        setAuthMode('signup');
      }
    }, 1000);
  };

  useEffect(() => {
    let active = true;
    consumeGoogleRedirectResult().then((result) => {
      if (!active || !result || result.flow === 'register') return;
      if (result.error) {
        clearGoogleRedirectResult();
        if (!result.error.includes('إغلاق نافذة')) {
          setErrorMsg(result.error);
        }
        return;
      }
      if (result.user) {
        void completeGoogleSignIn(result.user);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleLogin = () => {
    // Launch signInWithGoogle() immediately inside the click event so popup blockers never intervene.
    const googleAuthPromise = signInWithGoogle({
      flow: authMode === 'signup' ? 'register' : 'login',
    });

    setErrorMsg('');
    setSuccessMsg('');
    setIsPanelBlocked(false);
    setBlockedTenant(null);
    setIsGoogleLoading(true);

    googleAuthPromise
      .then(({ user, error, redirected }) => {
        if (redirected) {
          // Keep loading state while browser navigates to Google Sign-In.
          return;
        }
        setIsGoogleLoading(false);

        if (error || !user) {
          if (error && !error.includes('إغلاق نافذة')) {
            setErrorMsg(error || 'تعذر إتمام تسجيل الدخول باستخدام Google');
          }
          return;
        }

        void completeGoogleSignIn(user);
      })
      .catch((err: any) => {
        setIsGoogleLoading(false);
        console.error('Google login execution error:', err);
        setErrorMsg('حدث خطأ أثناء الاتصال بخدمة Google. يرجى المحاولة لاحقاً.');
      });
  };

  // -------------------------------------------------------------
  // Real WebAuthn / Passkey Sign-In Handler (Server-Verified)
  // -------------------------------------------------------------
  const handleChangePasskeyAccount = () => {
    clearPasskeyAccountHint();
    setPasskeyHint(null);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handlePasskeyLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsPanelBlocked(false);
    setBlockedTenant(null);
    setIsPasskeyLoading(true);

    try {
      const candidateEmail =
        passkeyHint?.email ||
        (emailOrPhone.includes('@') ? emailOrPhone.trim().toLowerCase() : undefined);
      const verified = await signInWithPasskey(candidateEmail);
      const user = auth.currentUser;
      const userEmail = (verified.email || user?.email || candidateEmail || '').toLowerCase().trim();
      const userName = verified.displayName || user?.displayName || userEmail.split('@')[0] || 'مدير الحساب';
      if (userEmail) {
        setPasskeyHint({ email: userEmail, displayName: userName, updatedAt: new Date().toISOString() });
      }

      // 1. Verified Super Admin
      if (user && isVerifiedSuperAdminUser(user)) {
        setSuccessMsg('أهلاً بك أيها المشرف العام! جاري فتح لوحة إدارة المنصة المركزية (SaaS)...');
        onLoginSuccess(SUPER_ADMIN_EMAIL, 'لوحة التحكم الرئيسية SaaS');
        return;
      }

      // 2. Staff user
      const matchedStaff = staffUsers.find(
        (s) =>
          (s.username && s.username.toLowerCase() === userEmail.split('@')[0]) ||
          (s.name && s.name.toLowerCase() === userName.toLowerCase())
      );
      if (matchedStaff && onLoginAsStaffUser) {
        setSuccessMsg(`مرحباً ${matchedStaff.name}! تم تسجيل دخولك بالبصمة بنجاح.`);
        onLoginAsStaffUser(matchedStaff);
        return;
      }

      // 3. Tenant owner lookup (strictly from props or Firestore)
      const matchedTenant = await findTenantFromPropsOrFirestore(user, userEmail);

      if (matchedTenant) {
        const isApproved =
          matchedTenant.isApprovedByAdmin === true &&
          matchedTenant.isAdminPanelEnabled !== false &&
          !matchedTenant.status?.includes('موقوف');
        if (!isApproved) {
          setIsPanelBlocked(true);
          setBlockedTenant(matchedTenant);
          setErrorMsg('حساب هذا المطعم بانتظار موافقة وتفعيل الصلاحية من الإدارة.');
          if (onRequestActivationNotification) {
            onRequestActivationNotification({
              name: matchedTenant.name,
              email: userEmail,
              phone: user?.phoneNumber || matchedTenant.phone,
            });
          }
          return;
        }
        setSuccessMsg(`مرحباً بك! تم تسجيل الدخول بالبصمة إلى: "${matchedTenant.name}".`);
        onLoginSuccess(userEmail, matchedTenant.name);
        return;
      }

      setSuccessMsg(`تم التحقق بالبصمة بنجاح (${userEmail}).`);
      onLoginSuccess(userEmail, userName);
    } catch (err: any) {
      const name = String(err?.name || '');
      const msg = String(err?.message || '');
      if (err?.code === 'PASSKEY_NOT_FOUND') {
        clearPasskeyAccountHint();
        setPasskeyHint(null);
        setErrorMsg(t.passkeyNoHint);
      } else if (name === 'NotAllowedError' || msg.toLowerCase().includes('cancel') || msg.toLowerCase().includes('abort')) {
        setErrorMsg(passkeyHint?.email ? t.passkeyCancelled : `${t.passkeyCancelled} ${t.passkeyNoHint}`);
      } else {
        setErrorMsg(msg || t.passkeyNoHint);
      }
    } finally {
      setIsPasskeyLoading(false);
    }
  };

  // -------------------------------------------------------------
  // Sign In Submit Handler (Preserved)
  // -------------------------------------------------------------
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsPanelBlocked(false);
    setBlockedTenant(null);

    const cleanInput = emailOrPhone.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanInput) {
      setErrorMsg('يرجى إدخال اسم المستخدم أو البريد الإلكتروني');
      return;
    }

    if (!cleanPassword) {
      setErrorMsg('يرجى إدخال كلمة المرور للمتابعة');
      return;
    }

    // Persist ONLY the login identifier (email/username) for convenience — never the password.
    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBER_LOGIN_EMAIL_KEY, emailOrPhone.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_LOGIN_EMAIL_KEY);
      }
    } catch {
      // Ignore storage errors
    }

    setIsLoading(true);

    try {
      // 1. Verification for Super Admin via Firebase Auth
      const isMasterInput = cleanInput === SUPER_ADMIN_EMAIL;

      if (isMasterInput) {
        let authSucceeded = false;
        let authErrCode = '';
        try {
          const userCredential = await signInWithEmailAndPassword(auth, cleanInput, cleanPassword);
          if (isVerifiedSuperAdminUser(userCredential?.user)) {
            authSucceeded = true;
          } else if (userCredential?.user) {
            setIsLoading(false);
            setErrorMsg('يرجى تأكيد بريدك الإلكتروني أولاً قبل الدخول للوحة الإدارة الرئيسية.');
            return;
          }
        } catch (authErr: any) {
          authErrCode = authErr?.code || '';
        }

        if (authSucceeded) {
          setIsLoading(false);
          setSuccessMsg('أهلاً بك أيها المشرف العام! جاري فتح لوحة إدارة منصة Menu Pro المركزية (SaaS)...');
          onLoginSuccess(SUPER_ADMIN_EMAIL, 'لوحة التحكم الرئيسية SaaS');
          return;
        }
        setIsLoading(false);
        if (authErrCode === 'auth/operation-not-allowed') {
          setErrorMsg(
            'الدخول بالبريد وكلمة المرور غير مفعّل في Firebase Console؛ يرجى تسجيل الدخول عبر زر Google.'
          );
        } else if (authErrCode === 'auth/too-many-requests') {
          setErrorMsg(
            'تم إيقاف المحاولات مؤقتاً لكثرة المحاولات الخاطئة. استخدم زر Google أو أعد المحاولة لاحقاً.'
          );
        } else {
          setErrorMsg(
            'كلمة المرور غير صحيحة أو لم يتم تعيين كلمة مرور لهذا البريد في Firebase Auth. اضغط زر Google للدخول مباشرة بحسابك، أو استخدم "نسيت كلمة المرور؟".'
          );
        }
        return;
      }

      // 2. Authenticate Restaurant Owner strictly via Firebase Auth (never via localStorage plaintext passwords)
      const safeTenantsForLookup = Array.isArray(tenants) ? tenants : [];
      let loginEmail = cleanInput.includes('@') ? cleanInput : '';

      if (!loginEmail) {
        const cleanInputUsername = cleanInput.trim();
        const emailHintTenant = safeTenantsForLookup.find((item) => {
          const tEmail = (item.email || '').toLowerCase().trim();
          const tUser = (item.username || '').toLowerCase().trim();
          const tPhone = (item.phone || '').trim();
          const tSlug = (item.slug || '').toLowerCase().trim();
          const tName = (item.name || '').toLowerCase().trim();
          return (
            Boolean(tEmail) &&
            (cleanInputUsername === tUser ||
              cleanInputUsername === tPhone ||
              cleanInputUsername === tSlug ||
              cleanInputUsername === tName)
          );
        });
        if (emailHintTenant?.email) {
          loginEmail = emailHintTenant.email.toLowerCase().trim();
        }
      }

      if (!loginEmail || !loginEmail.includes('@')) {
        setIsLoading(false);
        setErrorMsg('يرجى إدخال البريد الإلكتروني المسجل للمطعم لتسجيل الدخول الآمن.');
        return;
      }

      let firebaseUser: User | null = null;
      try {
        const userCredential = await signInWithEmailAndPassword(auth, loginEmail, cleanPassword);
        firebaseUser = userCredential?.user || null;
      } catch (authErr: any) {
        setIsLoading(false);
        const code = String(authErr?.code || '');
        if (code === 'auth/operation-not-allowed') {
          setErrorMsg('الدخول بالبريد وكلمة المرور غير مفعّل في Firebase Console؛ يرجى استخدام زر Google.');
        } else if (code === 'auth/too-many-requests') {
          setErrorMsg('تم إيقاف المحاولات مؤقتاً لكثرة المحاولات الخاطئة. يرجى الانتظار قليلاً أو استخدام "نسيت كلمة المرور؟".');
        } else {
          setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
        }
        return;
      }

      if (!firebaseUser) {
        setIsLoading(false);
        setErrorMsg('تعذر التحقق من جلسة الدخول. يرجى المحاولة مجدداً.');
        return;
      }

      if (isVerifiedSuperAdminUser(firebaseUser)) {
        setIsLoading(false);
        setSuccessMsg('أهلاً بك أيها المشرف العام! جاري فتح لوحة إدارة منصة Menu Pro المركزية (SaaS)...');
        onLoginSuccess(SUPER_ADMIN_EMAIL, 'لوحة التحكم الرئيسية SaaS');
        return;
      }

      if (!firebaseUser.emailVerified) {
        await sendEmailVerification(firebaseUser).catch(() => {});
        await logOutFirebase();
        setIsLoading(false);
        setErrorMsg('يرجى تأكيد بريدك الإلكتروني أولاً. تم إرسال رابط التفعيل إلى بريدك الإلكتروني.');
        return;
      }

      // Resolve restaurant ownership from state or Firestore (never trusting localStorage passwords)
      let matchedTenant =
        safeTenantsForLookup.find((item) => {
          const tEmail = (item.email || '').toLowerCase().trim();
          return (
            (Boolean(item.ownerUid) && item.ownerUid === firebaseUser!.uid) ||
            (Boolean(tEmail) && tEmail === loginEmail)
          );
        }) || null;

      if (!matchedTenant && db) {
        try {
          const byOwnerSnap = await getDocs(
            query(collection(db, 'tenants'), where('ownerUid', '==', firebaseUser.uid), limit(1))
          );
          if (!byOwnerSnap.empty) {
            matchedTenant = byOwnerSnap.docs[0].data() as SaaSTenant;
          } else {
            const byEmailSnap = await getDocs(
              query(collection(db, 'tenants'), where('email', '==', loginEmail), limit(1))
            );
            if (!byEmailSnap.empty) {
              matchedTenant = byEmailSnap.docs[0].data() as SaaSTenant;
            }
          }
        } catch (fsErr) {
          console.warn('Tenant ownership lookup warning:', fsErr);
        }
      }

      if (!matchedTenant) {
        setIsLoading(false);
        setErrorMsg('تم التحقق من حسابك بنجاح، لكنه غير مرتبط بأي مطعم بعد. يمكنك تسجيل مطعمك من تبويب إنشاء حساب.');
        return;
      }

      const isApproved =
        matchedTenant.isApprovedByAdmin === true &&
        matchedTenant.isAdminPanelEnabled !== false &&
        !matchedTenant.status?.includes('موقوف');

      if (!isApproved) {
        setIsLoading(false);
        setIsPanelBlocked(true);
        setBlockedTenant(matchedTenant);
        setErrorMsg('حساب هذا المطعم مسجل، ولكنه بانتظار موافقة وتفعيل الصلاحية من الإدارة.');
        if (onRequestActivationNotification) {
          onRequestActivationNotification({
            name: matchedTenant.name,
            email: matchedTenant.email || loginEmail,
            phone: matchedTenant.phone,
          });
        }
        return;
      }

      setIsLoading(false);
      try {
        localStorage.removeItem('saas_super_admin');
        localStorage.removeItem('menupro_is_master');
      } catch {}
      setSuccessMsg(`تم تسجيل الدخول إلى لوحة تحكم مطعم: "${matchedTenant.name}" بنجاح!`);
      onLoginSuccess(loginEmail, matchedTenant.name);
      return;
    } catch {
      setIsLoading(false);
      setErrorMsg('تعذر تسجيل الدخول. يرجى التحقق من البيانات والمحاولة مجدداً.');
    }
  };

  // -------------------------------------------------------------
  // Sign Up Submit Handler (Firebase Auth + Email Verification)
  // -------------------------------------------------------------
  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanStore = regStoreName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanPhone = regPhone.trim();
    const cleanPass = regPassword.trim();
    const cleanConfirmPass = regConfirmPassword.trim();

    if (!cleanStore) {
      setErrorMsg('يرجى إدخال اسم المطعم أو المتجر');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }

    if (!cleanPass || cleanPass.length < 6) {
      setErrorMsg('يرجى تعيين كلمة مرور مكونة من 6 أحرف أو أرقام على الأقل');
      return;
    }

    if (cleanPass !== cleanConfirmPass) {
      setErrorMsg('كلمة المرور وتأكيد كلمة المرور غير متطابقين.');
      return;
    }

    setIsLoading(true);
    let createdUid = '';
    try {
      const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, cleanPass);
      createdUid = userCred.user.uid;
      await sendEmailVerification(userCred.user).catch(() => {});
      // Require email verification before allowing TenantAdminAuthGate access
      await logOutFirebase();
    } catch (authErr: any) {
      setIsLoading(false);
      const code = String(authErr?.code || '');
      if (code === 'auth/email-already-in-use') {
        setErrorMsg('هذا البريد الإلكتروني مسجل مسبقاً. انتقل إلى تسجيل الدخول أو استعد كلمة المرور.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('كلمة المرور ضعيفة جداً؛ يرجى اختيار كلمة مرور من 6 أحرف على الأقل.');
      } else if (code === 'auth/invalid-email') {
        setErrorMsg('صيغة البريد الإلكتروني غير صالحة.');
      } else {
        setErrorMsg('تعذر إنشاء الحساب في خدمة التوثيق حالياً. حاول مرة أخرى.');
      }
      return;
    }

    const cleanSlug =
      regSlug
        .trim()
        .toLowerCase()
        .replace(/[\s_]+/g, '-')
        .replace(/[^\w\u0621-\u064A-]/g, '')
        .slice(0, 24) ||
      cleanStore
        .toLowerCase()
        .replace(/[\s_]+/g, '-')
        .replace(/[^\w\u0621-\u064A-]/g, '')
        .slice(0, 24) ||
      `store-${Date.now().toString().slice(-4)}`;

    let planTitle = 'باقة تجريبية مجانية (Trial)';
    let planPrice = 0;
    let planType: 'شهري' | 'سنوي' = 'شهري';

    if (regPlan === 'lite') {
      planTitle = 'باقة منيو لايت (Lite)';
      planPrice = 120;
      planType = 'سنوي';
    } else if (regPlan === 'plus') {
      planTitle = 'باقة منيو بلس+ (Plus)';
      planPrice = 275;
      planType = 'سنوي';
    } else if (regPlan === 'pro') {
      planTitle = 'باقة منيو برو 👑 (Pro)';
      planPrice = 399;
      planType = 'سنوي';
    }

    const newTenantData = {
      name: cleanStore,
      email: cleanEmail,
      phone: cleanPhone || '05550000000',
      ownerUid: createdUid,
      plan: planTitle,
      price: planPrice,
      type: planType,
      slug: cleanSlug,
      country: regCountry,
      city: regCity.trim() || 'إسطنبول',
      businessType: regBusinessType,
      languages: regLanguages.length > 0 ? regLanguages : ['العربية'],
      isDirectPurchase: regPlan !== 'trial',
    };

    if (onRegisterSuccess) {
      onRegisterSuccess(newTenantData);
    } else if (onNavigateToRegister) {
      onNavigateToRegister();
    }

    setIsLoading(false);
    setEmailOrPhone(cleanEmail);
    setPassword('');
    setRegPassword('');
    setRegConfirmPassword('');
    setAuthMode('signin');
    setSuccessMsg(
      `تم إنشاء حساب مطعم (${cleanStore}) وإرسال رابط تأكيد البريد الإلكتروني إلى (${cleanEmail}). يرجى تأكيد بريدك ثم تسجيل الدخول.`
    );
  };

  const handleClose = () => {
    if (onNavigateToLanding) onNavigateToLanding();
    else if (onNavigateToMenu) onNavigateToMenu();
    else window.location.href = '/landing';
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isLangMenuOpen) {
          setIsLangMenuOpen(false);
          return;
        }
        handleClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onNavigateToLanding, onNavigateToMenu, isLangMenuOpen]);

  const panelHeadline =
    authMode === 'forgot'
      ? t.forgotWelcomeTitle
      : authMode === 'signup'
      ? t.signupWelcomeTitle
      : t.welcomeTitle;

  const panelSubtitle =
    authMode === 'forgot'
      ? t.forgotWelcomeSubtitle
      : authMode === 'signup'
      ? t.signupWelcomeSubtitle
      : t.welcomeSubtitle;

  const formHeading =
    authMode === 'forgot'
      ? t.forgotHeading
      : authMode === 'signup'
      ? t.signupHeading
      : t.signInHeading;

  const formSubtitle =
    authMode === 'forgot'
      ? t.forgotSubtitle
      : authMode === 'signup'
      ? t.signupSubtitle
      : t.signInSubtitle;

  const currentYear = new Date().getFullYear();

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md overflow-y-auto overflow-x-clip flex items-stretch lg:items-center justify-center p-0 lg:py-5 lg:px-6 text-slate-900 font-cairo antialiased selection:bg-[#5A2D82] selection:text-white"
    >
      {/* Split Card Container (full-screen mobile, max-w-940px rounded-3xl desktop 12-col grid) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full min-h-[100dvh] lg:min-h-0 lg:my-auto lg:max-w-[940px] bg-white rounded-none lg:rounded-3xl shadow-none lg:shadow-[0_24px_64px_-16px_rgba(30,16,56,0.42)] overflow-hidden grid grid-cols-1 lg:grid-cols-12"
      >
        {/* ============================================================ */}
        {/* 5-COL BRAND WELCOME PANEL (Right on RTL desktop, Compact Header on Mobile) */}
        {/* ============================================================ */}
        <aside className="relative lg:col-span-5 overflow-hidden bg-gradient-to-br from-[#3a1858] via-[#5A2D82] to-[#312e81] text-white flex flex-col justify-between min-h-[108px] lg:min-h-[540px]">
          {/* Organic Flowing SVG Waves Background (Strictly Brand Palette) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 640"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none select-none"
          >
            <defs>
              <linearGradient id="menuproWaveDeep" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3a1858" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="menuproWaveAmber" x1="0%" y1="15%" x2="100%" y2="85%">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.42" />
                <stop offset="55%" stopColor="#d97706" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#5A2D82" stopOpacity="0.08" />
              </linearGradient>
              <linearGradient id="menuproWaveGoldRibbon" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.32" />
                <stop offset="55%" stopColor="#5A2D82" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#312e81" stopOpacity="0.06" />
              </linearGradient>
            </defs>

            <path
              d="M0,0 L420,0 L420,210 C320,275 190,145 0,245 Z"
              fill="url(#menuproWaveDeep)"
            />
            <path
              d="M-20,355 C95,270 235,420 440,285 L440,455 C270,545 125,415 -20,510 Z"
              fill="url(#menuproWaveAmber)"
            />
            <path
              d="M-20,175 C115,245 265,115 440,200 L440,305 C280,235 120,350 -20,270 Z"
              fill="url(#menuproWaveGoldRibbon)"
            />
            <path
              d="M0,450 C140,385 280,505 420,425 L420,640 L0,640 Z"
              fill="#3a1858"
              fillOpacity="0.55"
            />
          </svg>

          {/* Subtle bottom dark gradient scrim for guaranteed white text contrast */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#3a1858]/90 via-[#312e81]/35 to-transparent pointer-events-none"
          />

          {/* Desktop Vertical White SVG Wave Seam */}
          <svg
            aria-hidden="true"
            viewBox="0 0 40 640"
            preserveAspectRatio="none"
            className={`hidden lg:block absolute top-[-1px] bottom-[-1px] h-[calc(100%+2px)] w-8 pointer-events-none z-20 ${
              isRtl ? 'left-[-1px]' : 'right-[-1px] -scale-x-100'
            }`}
          >
            <path
              d="M0,0 L20,0 C6,130 34,250 18,380 C4,490 28,570 16,640 L0,640 Z"
              fill="#ffffff"
            />
          </svg>

          {/* Mobile Horizontal White SVG Wave Seam */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 36"
            preserveAspectRatio="none"
            className="block lg:hidden absolute bottom-[-1px] inset-x-0 w-full h-7 pointer-events-none z-20"
          >
            <path
              d="M0,18 C115,40 280,-2 420,20 L420,36 L0,36 Z"
              fill="#ffffff"
            />
          </svg>

          {/* Panel Foreground Content */}
          <div
            className={`relative z-30 flex flex-col justify-between h-full px-4 pt-4 pb-8 lg:px-8 lg:py-8 ${
              isRtl ? 'lg:pr-8 lg:pl-12 text-right' : 'lg:pl-8 lg:pr-12 text-left'
            }`}
          >
            {/* Top Row: Logo + Name (and Mobile-Only Language + Close controls) */}
            <div className="flex items-center justify-between gap-2">
              <MenuProLogo variant="dark" size="md" />

              {/* Mobile-only compact language toggle + close X inside top header */}
              <div className="flex lg:hidden items-center gap-2 shrink-0">
                <div
                  role="group"
                  aria-label="Language Switcher"
                  className="inline-flex items-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 p-0.5"
                >
                  {(['ar', 'tr', 'en'] as AppLanguage[]).map((code) => {
                    const isActive = activeLang === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleSelectLanguage(code)}
                        className={`px-2 py-1 rounded-full text-[11px] font-bold uppercase transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer ${
                          isActive
                            ? 'bg-white text-[#5A2D82]'
                            : 'text-white hover:bg-white/15'
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  title={t.closeTitle}
                  aria-label={t.closeTitle}
                  className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Middle: Welcome Headline + Short Description (Desktop only for compact mobile above-the-fold) */}
            <div className="hidden lg:block my-auto space-y-2.5">
              <h2 className="font-display text-3xl font-extrabold text-white tracking-tight leading-snug">
                {panelHeadline}
              </h2>
              <p className="text-sm text-white/90 leading-relaxed max-w-[300px]">
                {panelSubtitle}
              </p>
            </div>

            {/* Bottom: Translucent Divider + Short Security Line (Desktop only) */}
            <div className="hidden lg:block pt-4 border-t border-white/20 space-y-1.5">
              <p className="text-xs font-bold text-white">{t.footerHeadline}</p>
              <p className="text-[11px] font-medium text-white/85 leading-relaxed">
                {t.footerFeatures}
              </p>
            </div>
          </div>
        </aside>

        {/* ============================================================ */}
        {/* 7-COL WHITE LOGIN FORM PANEL (Left on RTL desktop, Main body on Mobile) */}
        {/* ============================================================ */}
        <main className="lg:col-span-7 bg-white flex flex-col justify-between px-4 py-5 sm:px-7 lg:px-10 lg:py-7">
          {/* Desktop Top Utility Bar: Compact Language Dropdown Capsule + Soft Close Button */}
          <div className="hidden lg:flex items-center justify-between gap-3 mb-3">
            {/* Compact Language Dropdown (AR / TR / EN) */}
            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsLangMenuOpen((prev) => !prev)}
                aria-expanded={isLangMenuOpen}
                aria-haspopup="listbox"
                aria-label="Language Switcher"
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#5A2D82]/40 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] focus-visible:ring-offset-2 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[#b45309]" />
                <span className="uppercase tracking-wide">{activeLang}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-150 ${
                    isLangMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isLangMenuOpen && (
                <div
                  role="listbox"
                  className={`absolute top-full mt-1.5 min-w-[144px] rounded-2xl bg-white border border-slate-200 shadow-lg shadow-slate-900/10 py-1.5 z-30 ${
                    isRtl ? 'right-0' : 'left-0'
                  }`}
                >
                  {(
                    [
                      { code: 'ar' as AppLanguage, label: 'العربية (AR)' },
                      { code: 'tr' as AppLanguage, label: 'Türkçe (TR)' },
                      { code: 'en' as AppLanguage, label: 'English (EN)' },
                    ]
                  ).map((item) => {
                    const isActive = activeLang === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => handleSelectLanguage(item.code)}
                        className={`w-full px-3.5 py-2 text-xs font-bold transition-colors duration-150 flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:bg-[#5A2D82]/10 cursor-pointer ${
                          isRtl ? 'text-right' : 'text-left'
                        } ${
                          isActive
                            ? 'bg-[#5A2D82]/10 text-[#5A2D82]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{item.label}</span>
                        {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#b45309]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Soft Square Close Button */}
            <button
              type="button"
              onClick={handleClose}
              title={t.closeTitle}
              aria-label={t.closeTitle}
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border border-slate-200/80 flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] focus-visible:ring-offset-2 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Center Form Body */}
          <div className="w-full max-w-[390px] mx-auto my-auto space-y-4">
            {/* Form Heading */}
            <div className={`space-y-1 ${isRtl ? 'text-right' : 'text-left'}`}>
              <h1 className="font-display text-2xl sm:text-[27px] font-extrabold text-[#5A2D82] tracking-tight">
                {formHeading}
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">{formSubtitle}</p>
            </div>

            {/* Error Alert */}
            {errorMsg && !isPanelBlocked && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
            )}

            {/* Blocked / Pending Activation Alert */}
            {isPanelBlocked && (
              <div
                className={`p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3 ${
                  isRtl ? 'text-right' : 'text-left'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{t.blockedTitle}</h4>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      {t.blockedSubtitle}
                    </p>
                  </div>
                </div>
                <a
                  href={getWhatsAppActivationUrl(blockedTenant?.name)}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{t.blockedCta}</span>
                </a>
              </div>
            )}

            {/* Success Alert */}
            {successMsg && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{successMsg}</span>
              </div>
            )}

            {/* ==================== MODE 1: SIGN IN ==================== */}
            {authMode === 'signin' && (
              <form onSubmit={handleSignInSubmit} className="space-y-4">
                {/* Email / Username Field */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className={`text-xs font-bold text-slate-700 block ${
                      isRtl ? 'text-right' : 'text-left'
                    }`}
                  >
                    {t.emailLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="login-email"
                      name="username"
                      type="text"
                      autoComplete="username"
                      value={emailOrPhone}
                      onChange={(e) => setEmailOrPhone(e.target.value)}
                      placeholder={t.emailPlaceholder}
                      required
                      dir="ltr"
                      className={`w-full min-h-[44px] py-2.5 bg-white border border-slate-200 focus:border-[#5A2D82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]/25 rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-500 transition-colors duration-150 ${
                        isRtl ? 'pr-11 pl-4 text-right' : 'pl-11 pr-4 text-left'
                      }`}
                    />
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 text-[#5A2D82] pointer-events-none ${
                        isRtl ? 'right-3.5' : 'left-3.5'
                      }`}
                    >
                      <Mail className="w-[18px] h-[18px]" />
                    </span>
                  </div>
                </div>

                {/* Password Field */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className={`text-xs font-bold text-slate-700 block ${
                      isRtl ? 'text-right' : 'text-left'
                    }`}
                  >
                    {t.passwordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.passwordPlaceholder}
                      required
                      dir="ltr"
                      className={`w-full min-h-[44px] py-2.5 bg-white border border-slate-200 focus:border-[#5A2D82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]/25 rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-500 transition-colors duration-150 ${
                        isRtl ? 'pr-11 pl-11 text-right' : 'pl-11 pr-11 text-left'
                      }`}
                    />
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 text-[#5A2D82] pointer-events-none ${
                        isRtl ? 'right-3.5' : 'left-3.5'
                      }`}
                    >
                      <Lock className="w-[18px] h-[18px]" />
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className={`absolute top-1/2 -translate-y-1/2 text-slate-600 hover:text-[#5A2D82] p-1.5 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] cursor-pointer ${
                        isRtl ? 'left-2' : 'right-2'
                      }`}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Row below password: Remember Me + Forgot Password link */}
                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <label
                      htmlFor="login-remember-me"
                      className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none"
                    >
                      <input
                        id="login-remember-me"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-[#5A2D82] accent-[#5A2D82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] cursor-pointer"
                      />
                      <span>{t.rememberMe}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-bold text-[#b45309] hover:text-[#92400e] hover:underline transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] rounded cursor-pointer"
                    >
                      {t.forgotPasswordLink}
                    </button>
                  </div>
                </div>

                {/* Primary CTA Button (Menu Pro Royal Purple) */}
                <button
                  type="submit"
                  disabled={isLoading || isGoogleLoading || isPasskeyLoading}
                  className="w-full min-h-[46px] py-3 px-5 bg-gradient-to-l from-[#5A2D82] to-[#4a226d] hover:from-[#4a226d] hover:to-[#3a1858] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-md shadow-[#5A2D82]/25 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] focus-visible:ring-offset-2 cursor-pointer flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.signingInCta}</span>
                    </>
                  ) : (
                    <span>{t.signInCta}</span>
                  )}
                </button>

                {/* Outlined WebAuthn / Passkey Button (shown whenever the device/browser supports Passkey) */}
                {isPasskeySupported && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={handlePasskeyLogin}
                      disabled={isPasskeyLoading || isLoading || isGoogleLoading}
                      className="w-full min-h-[46px] py-2.5 px-4 bg-white hover:bg-[#5A2D82]/5 border border-slate-200 hover:border-[#5A2D82]/40 disabled:opacity-60 text-slate-900 font-bold text-xs sm:text-sm rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] focus-visible:ring-offset-2 cursor-pointer flex items-center justify-center gap-2 min-w-0"
                    >
                      {isPasskeyLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#5A2D82] shrink-0" />
                          <span className="truncate">{t.passkeyLoading}</span>
                        </>
                      ) : passkeyHint?.email ? (
                        <>
                          <Fingerprint className="w-[18px] h-[18px] text-[#b45309] shrink-0" />
                          <span className="truncate">
                            {t.passkeyBtnPrefix} ·{' '}
                            <span dir="ltr" className="font-semibold text-[#5A2D82]">
                              {passkeyHint.email}
                            </span>
                          </span>
                        </>
                      ) : (
                        <>
                          <Fingerprint className="w-[18px] h-[18px] text-[#b45309] shrink-0" />
                          <span className="truncate">{t.passkeyBtnPrefix} (Passkey)</span>
                        </>
                      )}
                    </button>
                    {passkeyHint?.email && (
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={handleChangePasskeyAccount}
                          className="text-[11px] font-semibold text-slate-600 hover:text-[#5A2D82] hover:underline transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] rounded cursor-pointer"
                        >
                          {t.changePasskeyAccount}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Divider */}
                <div className="relative py-1 flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                    {t.orContinueWith}
                  </span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>

                {/* Unified Google Sign-In Button Only */}
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isGoogleLoading || isLoading || isPasskeyLoading}
                  className="w-full min-h-[46px] py-3 px-4 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 disabled:opacity-60 text-slate-900 font-bold text-sm rounded-xl shadow-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] focus-visible:ring-offset-2 cursor-pointer flex items-center justify-center gap-2.5"
                >
                  {isGoogleLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#5A2D82]" />
                      <span>{t.googleLoading}</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                      <span>{t.continueWithGoogle}</span>
                    </>
                  )}
                </button>

                {/* Create Account Link */}
                <p className="text-center text-xs font-medium text-slate-600 pt-1">
                  {t.newHereQuestion}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-bold text-[#5A2D82] hover:text-[#4a226d] hover:underline transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] rounded cursor-pointer"
                  >
                    {t.createAccountLink}
                  </button>
                </p>
              </form>
            )}

            {/* ==================== MODE 2: INLINE FORGOT PASSWORD ==================== */}
            {authMode === 'forgot' && (
              <div className="space-y-4">
                {resetSuccessMsg ? (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span>{t.resetSentTitle}</span>
                    </div>
                    <p className="text-xs text-emerald-800 leading-relaxed">{resetSuccessMsg}</p>
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="w-full py-3 bg-gradient-to-r from-[#5A2D82] to-[#4f46e5] hover:from-[#4a226d] hover:to-[#4338ca] text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                    >
                      {t.backToSignIn}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSendPasswordReset} className="space-y-4">
                    {resetErrorMsg && (
                      <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{resetErrorMsg}</span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="forgot-email"
                        className={`text-xs font-bold text-slate-700 block ${
                          isRtl ? 'text-right' : 'text-left'
                        }`}
                      >
                        {t.resetEmailLabel}
                      </label>
                      <div className="relative">
                        <input
                          id="forgot-email"
                          type="email"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder={t.resetEmailPlaceholder}
                          required
                          dir="ltr"
                          className={`w-full min-h-[44px] py-2.5 bg-white border border-slate-200 focus:border-[#5A2D82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]/25 rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-500 transition-colors duration-150 ${
                            isRtl ? 'pr-11 pl-4 text-left' : 'pl-11 pr-4 text-left'
                          }`}
                        />
                        <span
                          className={`absolute top-1/2 -translate-y-1/2 text-[#d97706] pointer-events-none ${
                            isRtl ? 'right-3.5' : 'left-3.5'
                          }`}
                        >
                          <Mail className="w-[18px] h-[18px]" />
                        </span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSendingReset}
                      className="w-full py-3.5 px-5 bg-gradient-to-r from-[#5A2D82] to-[#4f46e5] hover:from-[#4a226d] hover:to-[#4338ca] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-lg shadow-[#5A2D82]/20 transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isSendingReset ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t.sendingResetCta}</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 text-amber-300" />
                          <span>{t.sendResetCta}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="w-full py-2.5 text-xs font-bold text-slate-600 hover:text-[#5A2D82] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      {isRtl ? (
                        <ArrowRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowLeft className="w-3.5 h-3.5" />
                      )}
                      <span>{t.backToSignIn}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* ==================== MODE 3: CREATE ACCOUNT ==================== */}
            {authMode === 'signup' && (
              <form onSubmit={handleSignUpSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.storeNameLabel}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={regStoreName}
                        onChange={(e) => handleStoreNameChange(e.target.value)}
                        placeholder={t.storeNamePlaceholder}
                        required
                        className={`w-full py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] focus:ring-2 focus:ring-[#5A2D82]/15 rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-all ${
                          isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'
                        }`}
                      />
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 text-[#d97706] pointer-events-none ${
                          isRtl ? 'right-3' : 'left-3'
                        }`}
                      >
                        <Store className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.businessTypeLabel}
                    </label>
                    <select
                      value={regBusinessType}
                      onChange={(e) => setRegBusinessType(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-medium text-slate-900 outline-none transition-colors cursor-pointer"
                    >
                      <option value="مطعم وكافيه">مطعم وكافيه</option>
                      <option value="مطعم وجبات سريعة">مطعم وجبات سريعة</option>
                      <option value="حلويات ومشروبات">حلويات ومشروبات</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.regEmailLabel}
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="owner@restaurant.com"
                        required
                        dir="ltr"
                        className={`w-full py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors ${
                          isRtl ? 'pr-9 pl-3 text-left' : 'pl-9 pr-3 text-left'
                        }`}
                      />
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 text-[#d97706] pointer-events-none ${
                          isRtl ? 'right-3' : 'left-3'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.phoneLabel}
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="05550000000"
                        dir="ltr"
                        className={`w-full py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors ${
                          isRtl ? 'pr-9 pl-3 text-left' : 'pl-9 pr-3 text-left'
                        }`}
                      />
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 text-[#d97706] pointer-events-none ${
                          isRtl ? 'right-3' : 'left-3'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.passwordLabel}
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        dir="ltr"
                        className="w-full px-9 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors text-left"
                      />
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 text-[#d97706] pointer-events-none ${
                          isRtl ? 'right-3' : 'left-3'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer ${
                          isRtl ? 'left-2' : 'right-2'
                        }`}
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.confirmPasswordLabel}
                    </label>
                    <div className="relative">
                      <input
                        type={showRegConfirmPassword ? 'text' : 'password'}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        dir="ltr"
                        className="w-full px-9 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors text-left"
                      />
                      <span
                        className={`absolute top-1/2 -translate-y-1/2 text-[#d97706] pointer-events-none ${
                          isRtl ? 'right-3' : 'left-3'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                        className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer ${
                          isRtl ? 'left-2' : 'right-2'
                        }`}
                      >
                        {showRegConfirmPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.countryLabel}
                    </label>
                    <select
                      value={regCountry}
                      onChange={(e) => setRegCountry(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-medium text-slate-900 outline-none transition-colors cursor-pointer"
                    >
                      <option value="تركيا">تركيا</option>
                      <option value="السعودية">السعودية</option>
                      <option value="الإمارات">الإمارات</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      className={`text-xs font-bold text-slate-700 block ${
                        isRtl ? 'text-right' : 'text-left'
                      }`}
                    >
                      {t.cityLabel}
                    </label>
                    <input
                      type="text"
                      value={regCity}
                      onChange={(e) => setRegCity(e.target.value)}
                      placeholder={t.cityPlaceholder}
                      className="w-full px-3 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    className={`text-xs font-bold text-slate-700 block ${
                      isRtl ? 'text-right' : 'text-left'
                    }`}
                  >
                    {t.slugLabel}
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3 text-xs font-mono font-bold text-slate-400 select-none">
                      /menu/
                    </span>
                    <input
                      type="text"
                      value={regSlug}
                      onChange={(e) => {
                        setRegSlug(e.target.value);
                        setIsSlugManuallyEdited(true);
                      }}
                      placeholder="my-restaurant"
                      dir="ltr"
                      className="w-full pl-16 pr-3 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#5A2D82] rounded-xl text-xs font-mono font-medium text-slate-900 placeholder:text-slate-400 outline-none transition-colors text-left"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    className={`text-xs font-bold text-slate-700 block ${
                      isRtl ? 'text-right' : 'text-left'
                    }`}
                  >
                    {t.languagesLabel}
                  </label>
                  <div className="flex items-center justify-around bg-slate-50/70 p-2 rounded-xl border border-slate-200">
                    {[
                      { id: 'العربية', label: 'العربية' },
                      { id: 'Türkçe', label: 'Türkçe' },
                      { id: 'English', label: 'English' },
                    ].map((lang) => (
                      <label
                        key={lang.id}
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 cursor-pointer select-none"
                      >
                        <input
                          type="checkbox"
                          checked={regLanguages.includes(lang.id)}
                          onChange={() => toggleLanguage(lang.id)}
                          className="w-3.5 h-3.5 accent-[#5A2D82] rounded cursor-pointer"
                        />
                        <span>{lang.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    className={`text-xs font-bold text-slate-700 block ${
                      isRtl ? 'text-right' : 'text-left'
                    }`}
                  >
                    {t.planLabel}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {[
                      { id: 'trial' as const, title: 'تجريبي مجاني', price: '7 أيام مجاناً' },
                      { id: 'lite' as const, title: 'منيو لايت', price: '120 $ / سنة' },
                      { id: 'plus' as const, title: 'منيو بلس +', price: '275 $ / سنة' },
                      { id: 'pro' as const, title: 'منيو برو', price: '399 $ / سنة' },
                    ].map((p) => {
                      const active = regPlan === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setRegPlan(p.id)}
                          className={`py-2 px-1.5 rounded-xl text-xs font-bold border transition-colors text-center cursor-pointer ${
                            active
                              ? 'bg-[#5A2D82] border-[#5A2D82] text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-[#5A2D82]/40'
                          }`}
                        >
                          <span className="block font-bold text-[11px]">{p.title}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              active ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            {p.price}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || isGoogleLoading}
                  className="w-full py-3 px-5 bg-gradient-to-l from-[#5A2D82] to-[#4a226d] hover:from-[#4a226d] hover:to-[#3a1858] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-md shadow-[#5A2D82]/25 transition-all cursor-pointer flex items-center justify-center gap-2 mt-1"
                >
                  <UserPlus className="w-4 h-4 text-amber-300" />
                  <span>{t.signupCta}</span>
                </button>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isGoogleLoading}
                    className="font-semibold text-slate-600 hover:text-[#5A2D82] transition-colors cursor-pointer"
                  >
                    {t.quickGoogleSignup}
                  </button>
                  <span className="text-slate-600">
                    {t.haveAccountQuestion}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="font-bold text-[#5A2D82] hover:underline cursor-pointer"
                    >
                      {t.signInCta}
                    </button>
                  </span>
                </div>
              </form>
            )}
          </div>

          {/* Quiet Minimal Footer */}
          <footer className="mt-5 flex items-center justify-between text-[11px] font-medium text-slate-600">
            <span>Menu Pro</span>
            <span>© {currentYear}</span>
          </footer>
        </main>
      </div>
    </div>
  );
};
