import React, { useState, useEffect } from 'react';
import {
  Lock,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  User,
  Delete,
  ScanFace,
  Loader2,
  ArrowRight,
  KeyRound,
} from 'lucide-react';
import { StaffUser, SaaSTenant, SiteSettings } from '../types';
import { auth, isVerifiedSuperAdminUser, signInWithSsoCustomToken, SUPER_ADMIN_EMAIL } from '../lib/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import {
  detectPasskeySupport,
  getSavedPasskeyAccountHint,
  signInWithPasskey,
} from '../lib/webauthnClient';

const REMEMBER_STAFF_IDENTIFIER_KEY = 'menupro_staff_remember_identifier_v1';

interface QuickAccessLoginProps {
  siteSettings: SiteSettings;
  staffUsers?: StaffUser[];
  tenants?: SaaSTenant[];
  onLoginSuccess: (identifier: string, storeName: string) => void;
  onLoginAsStaffUser?: (staff: StaffUser) => void;
  onSwitchToEmailLogin?: () => void;
  onViewMenu?: () => void;
  onNavigateHome?: () => void;
  currentTenant?: SaaSTenant | null;
  targetRole?: string;
  targetScreenName?: string;
  targetScreenIcon?: string;
}

export const QuickAccessLogin: React.FC<QuickAccessLoginProps> = ({
  siteSettings,
  staffUsers = [],
  tenants = [],
  onLoginSuccess,
  onLoginAsStaffUser,
  onNavigateHome,
  currentTenant,
}) => {
  const [authMode, setAuthMode] = useState<'pin' | 'email'>('pin');
  const [pin, setPin] = useState<string>('');
  const [shakeDots, setShakeDots] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [logoFailed, setLogoFailed] = useState<boolean>(false);

  // WebAuthn / Passkey state
  const [isPasskeySupported, setIsPasskeySupported] = useState<boolean>(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState<boolean>(false);

  // Email / Username mode inputs with Remember Me (identifier only, never password)
  const [emailInput, setEmailInput] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(REMEMBER_STAFF_IDENTIFIER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_STAFF_IDENTIFIER_KEY));
    } catch {
      return true;
    }
  });
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const rawLogoUrl = (currentTenant?.logoUrl || siteSettings?.logoUrl || '').trim();
  const hasRealRestaurantLogo = Boolean(
    rawLogoUrl &&
      !logoFailed &&
      !rawLogoUrl.includes('/icon.svg')
  );

  // Keep restaurant brand name clean (avoid generic platform tagline)
  const rawBrandName = (currentTenant?.name || siteSettings?.brandName || '').trim();
  const displayRestaurantName = rawBrandName;

  useEffect(() => {
    setLogoFailed(false);
  }, [rawLogoUrl]);

  useEffect(() => {
    let active = true;
    detectPasskeySupport().then((ok) => {
      if (active) setIsPasskeySupported(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const triggerErrorShake = (msg: string) => {
    setErrorMsg(msg);
    setSuccessMsg('');
    setShakeDots(true);
    setPin('');
    window.setTimeout(() => setShakeDots(false), 450);
  };

  const handlePinChange = (newPin: string) => {
    const cleanPin = newPin.replace(/\D/g, '').slice(0, 4);
    setPin(cleanPin);
    setErrorMsg('');
    setSuccessMsg('');

    if (cleanPin.length === 4) {
      verifyPin(cleanPin);
    }
  };

  const handleKeypadPress = (digit: string) => {
    if (isLoading || isPasskeyLoading) return;
    if (pin.length < 4) {
      handlePinChange(pin + digit);
    }
  };

  const handleKeypadDelete = () => {
    if (isLoading || isPasskeyLoading) return;
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleKeypadClear = () => {
    if (isLoading || isPasskeyLoading) return;
    setPin('');
    setErrorMsg('');
    setSuccessMsg('');
  };

  const shouldPreserveCurrentFirebaseSession = (): boolean => {
    const activeUser = auth.currentUser;
    if (!activeUser) return false;
    if (isVerifiedSuperAdminUser(activeUser)) return true;
    if (activeUser.uid.startsWith('pin:')) return false;
    if (activeUser.emailVerified && currentTenant) {
      const activeEmail = (activeUser.email || '').toLowerCase().trim();
      const tenantEmail = (currentTenant.email || '').toLowerCase().trim();
      if (currentTenant.ownerUid && activeUser.uid === currentTenant.ownerUid) return true;
      if (tenantEmail && activeEmail && activeEmail === tenantEmail) return true;
    }
    return false;
  };

  const verifyPin = async (pinToTest: string) => {
    const cleanPin = pinToTest.trim();
    if (!cleanPin) {
      triggerErrorShake('يرجى إدخال رمز الدخول أولاً.');
      return;
    }

    const targetSlug = (currentTenant?.slug || siteSettings?.slug || '').toString().trim().toLowerCase();
    if (!targetSlug) {
      triggerErrorShake('تعذر تحديد معرّف المطعم للتحقق من رمز الدخول.');
      return;
    }

    setIsLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch('/api/auth/pin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: targetSlug, pin: cleanPin }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.success && typeof data?.customToken === 'string') {
        if (!shouldPreserveCurrentFirebaseSession()) {
          const signInRes = await signInWithSsoCustomToken(data.customToken);
          if (signInRes.error || !signInRes.user) {
            triggerErrorShake(signInRes.error || 'تعذر توثيق جلسة الدخول الآمنة. حاول مرة أخرى.');
            return;
          }
        }

        const matchedStaff =
          data.role === 'staff' || data.staffUsername
            ? (staffUsers || []).find(
                (s) =>
                  s.active &&
                  ((data.staffUsername && s.username === data.staffUsername) ||
                    (data.staffName && s.name === data.staffName))
              )
            : undefined;

        const activeBrandTitle = displayRestaurantName || rawBrandName || 'لوحة المطعم';
        if (matchedStaff) {
          setSuccessMsg(`مرحباً ${matchedStaff.name}`);
          window.setTimeout(() => {
            if (onLoginAsStaffUser) {
              onLoginAsStaffUser(matchedStaff);
            } else {
              onLoginSuccess(matchedStaff.username, activeBrandTitle);
            }
          }, 180);
          return;
        }

        setSuccessMsg('تم التحقق بنجاح، جاري الفتح...');
        window.setTimeout(() => {
          onLoginSuccess(
            data.staffUsername || currentTenant?.email || 'manager@restaurant.com',
            activeBrandTitle
          );
        }, 180);
        return;
      }

      if (res.status === 401 || res.status === 403 || res.status === 429) {
        triggerErrorShake(data?.error || 'رمز الدخول غير صحيح، حاول مرة أخرى');
        return;
      }

      triggerErrorShake(data?.error || 'خدمة التحقق من رمز الدخول غير متاحة حالياً. يرجى المحاولة بعد قليل.');
    } catch {
      triggerErrorShake('تعذر الاتصال بخادم التحقق من رمز الدخول. تحقق من الاتصال وحاول مجدداً.');
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  const handlePasskeyUnlock = async () => {
    if (isPasskeyLoading || isLoading) return;
    setErrorMsg('');
    setSuccessMsg('');
    setIsPasskeyLoading(true);

    try {
      const hint = getSavedPasskeyAccountHint();
      const targetEmail =
        hint?.email ||
        (emailInput.includes('@') ? emailInput.trim().toLowerCase() : undefined);

      const verified = await signInWithPasskey(targetEmail);
      const userEmail = (verified.email || targetEmail || '').toLowerCase().trim();
      const userName = verified.displayName || userEmail.split('@')[0] || 'مدير الحساب';

      // Match staff user if applicable
      const matchedStaff = (staffUsers || []).find(
        (s) =>
          s.active &&
          ((s.username && s.username.toLowerCase() === userEmail.split('@')[0]) ||
            (s.name && s.name.toLowerCase() === userName.toLowerCase()))
      );

      setSuccessMsg('تم التحقق بالبصمة بنجاح');
      window.setTimeout(() => {
        if (matchedStaff && onLoginAsStaffUser) {
          onLoginAsStaffUser(matchedStaff);
        } else {
          onLoginSuccess(userEmail || userName, displayRestaurantName || rawBrandName || userName);
        }
      }, 180);
    } catch (err: any) {
      const name = String(err?.name || '');
      const msg = String(err?.message || '');
      if (
        name === 'NotAllowedError' ||
        msg.toLowerCase().includes('cancel') ||
        msg.toLowerCase().includes('abort')
      ) {
        setErrorMsg('تم إلغاء التحقق بالبصمة على الجهاز.');
      } else {
        setErrorMsg(
          msg ||
            'لا يوجد مفتاح بصمة مفعّل على هذا الجهاز بعد. سجّل الدخول أولاً ثم فعّل البصمة من الإعدادات.'
        );
      }
    } finally {
      setIsPasskeyLoading(false);
    }
  };

  const persistRememberedIdentifier = (identifier: string, shouldRemember: boolean) => {
    if (typeof window === 'undefined') return;
    try {
      if (shouldRemember && identifier) {
        window.localStorage.setItem(REMEMBER_STAFF_IDENTIFIER_KEY, identifier);
      } else {
        window.localStorage.removeItem(REMEMBER_STAFF_IDENTIFIER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = emailInput.trim().toLowerCase();
    const cleanPass = passwordInput.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني أو اسم المستخدم وكلمة المرور');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');
    persistRememberedIdentifier(cleanUser, rememberMe);

    // 1. Verified Super Admin via Firebase Auth
    if (cleanUser === SUPER_ADMIN_EMAIL) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, cleanUser, cleanPass);
        if (isVerifiedSuperAdminUser(userCredential?.user)) {
          setSuccessMsg('تم التحقق بنجاح، جاري الفتح...');
          window.setTimeout(() => {
            onLoginSuccess(SUPER_ADMIN_EMAIL, displayRestaurantName || rawBrandName || '');
          }, 180);
          return;
        }
      } catch {
        // handled below
      }
      setIsLoading(false);
      setErrorMsg('بيانات الدخول غير صحيحة. يرجى التحقق والمحاولة مجدداً.');
      return;
    }

    // 2. Server-verified Staff / Manager Login via scrypt + Firebase Custom Token (/api/staff/login)
    const targetSlug = (currentTenant?.slug || siteSettings?.slug || '').toString().trim().toLowerCase();
    const targetRestaurantId = currentTenant?.id ? String(currentTenant.id) : undefined;
    if (!targetSlug && !targetRestaurantId) {
      setIsLoading(false);
      setErrorMsg('تعذر تحديد معرّف المطعم للتحقق من بيانات الموظف.');
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('/api/staff/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: targetSlug || undefined,
          restaurantId: targetRestaurantId,
          username: cleanUser,
          password: cleanPass,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.success && typeof data?.customToken === 'string') {
        if (!shouldPreserveCurrentFirebaseSession()) {
          const signInRes = await signInWithSsoCustomToken(data.customToken);
          if (signInRes.error || !signInRes.user) {
            setIsLoading(false);
            setErrorMsg(signInRes.error || 'تعذر توثيق جلسة الدخول الآمنة. حاول مرة أخرى.');
            return;
          }
        }

        const staffFromServer = data.staff || {
          id: `staff-${cleanUser}`,
          name: cleanUser,
          username: cleanUser,
          role: data.role || 'cashier',
          active: true,
          allowedViews: ['pos'],
        };

        setSuccessMsg(`مرحباً ${staffFromServer.name}`);
        window.setTimeout(() => {
          if (onLoginAsStaffUser && data.role !== 'admin') {
            onLoginAsStaffUser(staffFromServer);
          } else {
            onLoginSuccess(staffFromServer.username || cleanUser, displayRestaurantName || rawBrandName || '');
          }
        }, 180);
        return;
      }

      setIsLoading(false);
      setErrorMsg(data?.error || 'اسم المستخدم أو كلمة المرور غير صحيحة.');
    } catch {
      setIsLoading(false);
      setErrorMsg('تعذر الاتصال بخادم التحقق من بيانات الموظف. تحقق من الاتصال وحاول مجدداً.');
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  // Physical keyboard support for PIN entry
  useEffect(() => {
    if (authMode !== 'pin' || isLoading || isPasskeyLoading) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^[0-9]$/.test(e.key)) {
        handleKeypadPress(e.key);
      } else if (e.key === 'Backspace') {
        handleKeypadDelete();
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        handleKeypadClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, authMode, isLoading, isPasskeyLoading]);

  // Global Escape Hatch to return home
  useEffect(() => {
    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onNavigateHome) onNavigateHome();
        else window.location.href = '/';
      }
    };
    window.addEventListener('keydown', handleEscapeKey);
    return () => window.removeEventListener('keydown', handleEscapeKey);
  }, [onNavigateHome]);

  return (
    <div
      dir="rtl"
      className="w-full min-h-[100dvh] bg-gradient-to-b from-[#3a1858] via-[#5A2D82] to-[#312e81] text-white px-5 py-8 sm:py-10 flex flex-col items-center justify-center relative overflow-x-clip font-cairo antialiased selection:bg-[#f59e0b] selection:text-[#0f172a]"
    >
      {/* Escape Hatch Button */}
      <div className="absolute top-4 left-4 sm:left-6 z-30">
        <button
          type="button"
          onClick={() => {
            if (onNavigateHome) onNavigateHome();
            else window.location.href = '/';
          }}
          className="px-3.5 py-2 text-xs font-black text-white/90 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition flex items-center gap-1.5 cursor-pointer backdrop-blur-md shadow-sm"
        >
          <span>✕ العودة للموقع الرئيسي</span>
        </button>
      </div>
      {/* Subtle soft ambient glow behind keypad */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(245,158,11,0.12),transparent_48%)]"
      />

      <div className="relative z-10 w-full max-w-[330px] mx-auto flex flex-col items-center">
        {/* Restaurant Real Transparent Logo (PNG/image) OR Minimal Lock Icon */}
        <div className="mb-5 flex flex-col items-center text-center gap-3">
          {hasRealRestaurantLogo ? (
            <img
              src={rawLogoUrl}
              alt={displayRestaurantName || 'شعار المطعم'}
              onError={() => setLogoFailed(true)}
              className="max-h-16 sm:max-h-20 max-w-[200px] w-auto h-auto object-contain select-none drop-shadow-[0_6px_18px_rgba(0,0,0,0.28)]"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm flex items-center justify-center text-white shadow-lg">
              <Lock className="w-6 h-6" />
            </div>
          )}

          {displayRestaurantName && (
            <p className="font-display font-bold text-base text-white/95 leading-tight">
              {displayRestaurantName}
            </p>
          )}

          <div className="space-y-1">
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white tracking-normal">
              {authMode === 'pin' ? 'أدخل رمز الدخول' : 'تسجيل الدخول'}
            </h1>
            <p className="text-xs sm:text-[13px] text-white/80 leading-relaxed">
              {authMode === 'pin'
                ? 'مطلوب للوصول إلى شاشة الموظفين'
                : 'أدخل اسم المستخدم أو البريد وكلمة المرور'}
            </p>
          </div>
        </div>

        {/* Inline Error / Success Feedback */}
        {errorMsg && (
          <div className="w-full mb-4 px-3.5 py-2.5 bg-rose-950/75 border border-rose-400/40 text-rose-100 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 text-center">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="w-full mb-4 px-3.5 py-2.5 bg-emerald-950/75 border border-emerald-400/40 text-emerald-100 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 text-center">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
            <span>{successMsg}</span>
          </div>
        )}

        {authMode === 'pin' ? (
          <div className="w-full flex flex-col items-center gap-7">
            {/* Minimal iPhone-style PIN Dots */}
            <div
              dir="ltr"
              aria-label={`تم إدخال ${pin.length} من 4 أرقام`}
              className={`flex items-center justify-center gap-4 ${
                shakeDots ? 'animate-[shake_0.35s_ease-in-out]' : ''
              }`}
            >
              {[0, 1, 2, 3].map((index) => {
                const isFilled = pin.length > index;
                return (
                  <span
                    key={index}
                    className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                      isFilled
                        ? 'bg-[#f59e0b] scale-110 shadow-[0_0_12px_rgba(245,158,11,0.55)]'
                        : 'bg-transparent border-[1.75px] border-white/65'
                    }`}
                  />
                );
              })}
            </div>

            {/* Clean Circular Keypad (iPhone Passcode / Face ID style) */}
            <div
              dir="ltr"
              className="grid grid-cols-3 gap-x-6 gap-y-4 sm:gap-x-7 sm:gap-y-5 justify-items-center"
            >
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadPress(digit)}
                  disabled={isLoading || isPasskeyLoading}
                  className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-white/12 hover:bg-white/22 active:bg-white/30 disabled:opacity-50 backdrop-blur-sm text-white text-2xl sm:text-[26px] font-semibold font-mono flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer select-none"
                >
                  {digit}
                </button>
              ))}

              {/* Bottom Left: Face ID / Biometric Passkey Button */}
              {isPasskeySupported ? (
                <button
                  type="button"
                  onClick={handlePasskeyUnlock}
                  disabled={isLoading || isPasskeyLoading}
                  aria-label="الدخول بالبصمة أو الوجه"
                  title="الدخول بالبصمة أو الوجه"
                  className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-white hover:bg-white/90 active:scale-95 disabled:opacity-60 text-[#5A2D82] shadow-lg shadow-black/20 flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] focus-visible:ring-offset-2 focus-visible:ring-offset-[#5A2D82] cursor-pointer select-none"
                >
                  {isPasskeyLoading ? (
                    <Loader2 className="w-6 h-6 animate-spin text-[#5A2D82]" />
                  ) : (
                    <ScanFace className="w-7 h-7 stroke-[2]" />
                  )}
                </button>
              ) : (
                <span aria-hidden="true" className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px]" />
              )}

              {/* Bottom Center: 0 */}
              <button
                type="button"
                onClick={() => handleKeypadPress('0')}
                disabled={isLoading || isPasskeyLoading}
                className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-white/12 hover:bg-white/22 active:bg-white/30 disabled:opacity-50 backdrop-blur-sm text-white text-2xl sm:text-[26px] font-semibold font-mono flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer select-none"
              >
                0
              </button>

              {/* Bottom Right: Backspace / Delete */}
              <button
                type="button"
                onClick={handleKeypadDelete}
                onDoubleClick={handleKeypadClear}
                disabled={isLoading || isPasskeyLoading}
                aria-label="حذف رقم"
                title="حذف رقم"
                className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-white/12 hover:bg-white/22 active:bg-white/30 disabled:opacity-50 backdrop-blur-sm text-white flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer select-none"
              >
                <Delete className="w-6 h-6" />
              </button>
            </div>

            {/* Quiet Mode Switch Link (replaces bulky dual tab bar & customer menu button) */}
            <button
              type="button"
              onClick={() => {
                setAuthMode('email');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="mt-1 py-2 px-4 text-xs sm:text-[13px] font-bold text-white/90 hover:text-white underline-offset-4 hover:underline transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <User className="w-4 h-4 text-[#f59e0b]" />
              <span>الدخول باسم المستخدم وكلمة السر</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleEmailSubmit}
            autoComplete="on"
            className="w-full space-y-4 mt-1"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="staff-username"
                className="block text-xs font-bold text-white/90"
              >
                البريد الإلكتروني أو اسم المستخدم
              </label>
              <div className="relative">
                <input
                  id="staff-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@restaurant.com"
                  dir="ltr"
                  required
                  className="w-full min-h-[46px] bg-white/12 focus:bg-white/18 border border-white/25 focus:border-[#f59e0b] rounded-2xl pr-11 pl-4 text-sm text-white placeholder:text-white/55 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]/40 transition-colors duration-150"
                />
                <User className="w-4 h-4 text-[#f59e0b] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="staff-password"
                className="block text-xs font-bold text-white/90"
              >
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="staff-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  required
                  className="w-full min-h-[46px] bg-white/12 focus:bg-white/18 border border-white/25 focus:border-[#f59e0b] rounded-2xl pr-11 pl-11 text-sm text-white placeholder:text-white/55 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]/40 transition-colors duration-150"
                />
                <Lock className="w-4 h-4 text-[#f59e0b] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-white/80 hover:text-white p-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me Checkbox */}
            <label
              htmlFor="staff-remember-me"
              className="inline-flex items-center gap-2.5 text-xs font-semibold text-white/90 cursor-pointer select-none pt-0.5"
            >
              <input
                id="staff-remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRememberMe(checked);
                  if (!checked) {
                    persistRememberedIdentifier('', false);
                  }
                }}
                className="w-4 h-4 rounded accent-[#f59e0b] cursor-pointer"
              />
              <span>تذكرني (حفظ البريد أو اسم المستخدم)</span>
            </label>

            <button
              type="submit"
              disabled={isLoading || isPasskeyLoading}
              className="w-full min-h-[48px] bg-[#f59e0b] hover:bg-[#d97706] disabled:opacity-60 text-[#0f172a] font-extrabold text-sm rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#5A2D82] flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري التحقق...</span>
                </>
              ) : (
                <span>دخول</span>
              )}
            </button>

            {isPasskeySupported && (
              <button
                type="button"
                onClick={handlePasskeyUnlock}
                disabled={isLoading || isPasskeyLoading}
                className="w-full min-h-[46px] bg-white/12 hover:bg-white/20 border border-white/25 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-2xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] flex items-center justify-center gap-2 cursor-pointer"
              >
                {isPasskeyLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التحقق من البصمة...</span>
                  </>
                ) : (
                  <>
                    <ScanFace className="w-5 h-5 text-[#f59e0b]" />
                    <span>الدخول بالبصمة أو الوجه</span>
                  </>
                )}
              </button>
            )}

            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('pin');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="py-2 px-3 text-xs sm:text-[13px] font-bold text-white/90 hover:text-white underline-offset-4 hover:underline transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#f59e0b]" />
                <span>العودة لرمز الدخول (PIN)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Subtle keyframes for wrong-PIN feedback */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-8px); }
          40%, 80% { transform: translateX(8px); }
        }
      `}</style>
    </div>
  );
};
