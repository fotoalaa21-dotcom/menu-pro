import React, { useEffect, useState } from 'react';
import {
  Fingerprint,
  ShieldCheck,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Laptop,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import {
  clearPasskeyAccountHint,
  detectPasskeySupport,
  listMyPasskeys,
  PasskeyCredentialSummary,
  registerNewPasskey,
  removeMyPasskey,
  savePasskeyAccountHint,
} from '../../lib/webauthnClient';
import { AppLanguage } from '../../types';

interface PasskeySettingsCardProps {
  language?: AppLanguage;
}

const LABELS: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    unsupportedTitle: string;
    unsupportedDesc: string;
    notSignedIn: string;
    enableCta: string;
    enablingCta: string;
    deviceLabel: string;
    devicePlaceholder: string;
    registeredTitle: string;
    noPasskeys: string;
    removeCta: string;
    addedOn: string;
    lastUsed: string;
    enabledSuccess: string;
    removedSuccess: string;
    cancelledMsg: string;
  }
> = {
  ar: {
    title: 'الدخول بالبصمة (Passkey / WebAuthn)',
    subtitle: 'اربط بصمة الإصبع أو الوجه على جهازك لتسجيل الدخول السريع والآمن بدون كتابة كلمة المرور.',
    unsupportedTitle: 'جهازك أو المتصفح الحالي لا يدعم البصمة',
    unsupportedDesc: 'يتطلب الدخول بالبصمة جهازاً يدعم Touch ID / Face ID / Windows Hello ومتصفحاً حديثاً عبر HTTPS.',
    notSignedIn: 'يرجى تسجيل الدخول بحساب Firebase أولاً لتفعيل أو إدارة مفاتيح البصمة.',
    enableCta: 'تفعيل الدخول بالبصمة',
    enablingCta: 'جاري ربط البصمة...',
    deviceLabel: 'اسم الجهاز (اختياري)',
    devicePlaceholder: 'مثال: iPhone المدير أو كمبيوتر المكتب',
    registeredTitle: 'الأجهزة المرتبطة بهذا الحساب',
    noPasskeys: 'لم يتم ربط أي جهاز بالبصمة حتى الآن.',
    removeCta: 'إلغاء البصمة',
    addedOn: 'أُضيف في',
    lastUsed: 'آخر استخدام',
    enabledSuccess: 'تم تفعيل الدخول بالبصمة لهذا الحساب بنجاح.',
    removedSuccess: 'تم إلغاء مفتاح البصمة وإزالته من الخادم.',
    cancelledMsg: 'تم إلغاء عملية التحقق من البصمة على الجهاز.',
  },
  tr: {
    title: 'Biyometrik Giriş (Passkey / WebAuthn)',
    subtitle: 'Şifre yazmadan hızlı ve güvenli giriş yapmak için cihazınızın parmak izi veya yüz tanımasını bağlayın.',
    unsupportedTitle: 'Bu cihaz veya tarayıcı Passkey desteklemiyor',
    unsupportedDesc: 'Biyometrik giriş için HTTPS üzerinden çalışan modern bir tarayıcı ve Touch ID / Face ID / Windows Hello gerekir.',
    notSignedIn: 'Passkey anahtarlarını yönetmek için lütfen önce oturum açın.',
    enableCta: 'Biyometrik Girişi Etkinleştir',
    enablingCta: 'Bağlanıyor...',
    deviceLabel: 'Cihaz Adı (İsteğe bağlı)',
    devicePlaceholder: 'Örn: Restoran Tableti veya MacBook',
    registeredTitle: 'Bağlı Cihazlar',
    noPasskeys: 'Bu hesaba henüz bağlı bir Passkey yok.',
    removeCta: 'Kaldır',
    addedOn: 'Eklendi',
    lastUsed: 'Son kullanım',
    enabledSuccess: 'Biyometrik giriş bu hesap için etkinleştirildi.',
    removedSuccess: 'Passkey anahtarı sunucudan kaldırıldı.',
    cancelledMsg: 'Cihaz doğrulama işlemi iptal edildi.',
  },
  en: {
    title: 'Passkey / Biometric Sign-In (WebAuthn)',
    subtitle: 'Link Touch ID, Face ID, or Windows Hello for fast, phishing-resistant sign-in without typing your password.',
    unsupportedTitle: 'Passkey is not available on this device/browser',
    unsupportedDesc: 'Biometric sign-in requires HTTPS and a device with a platform authenticator.',
    notSignedIn: 'Please sign in with your Firebase account first to manage passkeys.',
    enableCta: 'Enable Passkey Sign-In',
    enablingCta: 'Registering...',
    deviceLabel: 'Device label (optional)',
    devicePlaceholder: 'e.g. Office MacBook or iPhone',
    registeredTitle: 'Linked devices',
    noPasskeys: 'No passkeys are linked to this account yet.',
    removeCta: 'Remove',
    addedOn: 'Added',
    lastUsed: 'Last used',
    enabledSuccess: 'Passkey sign-in has been enabled for this account.',
    removedSuccess: 'Passkey removed from the server.',
    cancelledMsg: 'Biometric verification was cancelled on this device.',
  },
};

function formatShortDate(iso?: string | null, lang: AppLanguage = 'ar'): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const locale = lang === 'tr' ? 'tr-TR' : lang === 'en' ? 'en-US' : 'ar-EG-u-nu-latn';
    return d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return '—';
  }
}

export const PasskeySettingsCard: React.FC<PasskeySettingsCardProps> = ({ language = 'ar' }) => {
  const isRtl = language === 'ar';
  const t = LABELS[language];

  const [fbUser, setFbUser] = useState<User | null>(() => auth.currentUser);
  const [isSupported, setIsSupported] = useState<boolean | null>(null);
  const [credentials, setCredentials] = useState<PasskeyCredentialSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let active = true;
    detectPasskeySupport().then((ok) => {
      if (active) setIsSupported(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshCredentials = async () => {
    if (!auth.currentUser) {
      setCredentials([]);
      return;
    }
    setIsLoadingList(true);
    setErrorMsg('');
    try {
      const list = await listMyPasskeys();
      setCredentials(list);
      if (list.length > 0 && auth.currentUser.email) {
        savePasskeyAccountHint(auth.currentUser.email, auth.currentUser.displayName || undefined);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر جلب قائمة مفاتيح البصمة.');
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    if (fbUser) {
      refreshCredentials();
    } else {
      setCredentials([]);
    }
  }, [fbUser?.uid]);

  const handleEnablePasskey = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsRegistering(true);
    try {
      const created = await registerNewPasskey(deviceName);
      setCredentials((prev) => [created, ...prev.filter((c) => c.credentialId !== created.credentialId)]);
      setDeviceName('');
      setSuccessMsg(t.enabledSuccess);
    } catch (err: any) {
      const name = String(err?.name || '');
      const msg = String(err?.message || '');
      if (name === 'NotAllowedError' || msg.toLowerCase().includes('cancel') || msg.toLowerCase().includes('abort')) {
        setErrorMsg(t.cancelledMsg);
      } else {
        setErrorMsg(msg || 'تعذر تفعيل البصمة حالياً.');
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const handleRemovePasskey = async (credentialId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    setRemovingId(credentialId);
    try {
      await removeMyPasskey(credentialId);
      setCredentials((prev) => {
        const next = prev.filter((c) => c.credentialId !== credentialId);
        if (next.length === 0) {
          clearPasskeyAccountHint();
        }
        return next;
      });
      setSuccessMsg(t.removedSuccess);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إلغاء مفتاح البصمة.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section
      dir={isRtl ? 'rtl' : 'ltr'}
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4 font-cairo"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#5A2D82]/10 border border-[#5A2D82]/20 text-[#5A2D82] flex items-center justify-center shrink-0">
            <Fingerprint className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display font-extrabold text-sm sm:text-base text-slate-900">
              {t.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              {t.subtitle}
            </p>
          </div>
        </div>

        {fbUser?.email && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shrink-0 self-start sm:self-center">
            <ShieldCheck className="w-4 h-4 text-[#5A2D82] shrink-0" />
            <span dir="ltr" className="truncate max-w-[200px]">{fbUser.email}</span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{successMsg}</span>
        </div>
      )}

      {isSupported === false ? (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
          <p className="font-bold text-slate-800">{t.unsupportedTitle}</p>
          <p className="text-slate-600 leading-relaxed">{t.unsupportedDesc}</p>
        </div>
      ) : !fbUser ? (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700">
          {t.notSignedIn}
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="passkey-device-name"
                className="text-xs font-bold text-slate-700 block"
              >
                {t.deviceLabel}
              </label>
              <input
                id="passkey-device-name"
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder={t.devicePlaceholder}
                maxLength={80}
                className="w-full min-h-[44px] px-3.5 bg-white border border-slate-200 focus:border-[#5A2D82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]/25 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150"
              />
            </div>

            <button
              type="button"
              onClick={handleEnablePasskey}
              disabled={isRegistering || isSupported === null}
              className="min-h-[44px] px-5 rounded-xl bg-[#5A2D82] hover:bg-[#4a226d] disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82] focus-visible:ring-offset-2 inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              {isRegistering ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.enablingCta}</span>
                </>
              ) : (
                <>
                  <Fingerprint className="w-4 h-4 text-[#f59e0b]" />
                  <span>{t.enableCta}</span>
                </>
              )}
            </button>
          </div>

          <div className="pt-2 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-700">{t.registeredTitle}</h4>
              {isLoadingList && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5A2D82]" />}
            </div>

            {credentials.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                {t.noPasskeys}
              </div>
            ) : (
              <div className="space-y-2">
                {credentials.map((cred) => (
                  <div
                    key={cred.credentialId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Laptop className="w-4 h-4 text-[#5A2D82] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {cred.deviceName}
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {t.addedOn}: {formatShortDate(cred.createdAt, language)}
                          {cred.lastUsedAt
                            ? ` · ${t.lastUsed}: ${formatShortDate(cred.lastUsedAt, language)}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemovePasskey(cred.credentialId)}
                      disabled={removingId === cred.credentialId}
                      className="min-h-[36px] px-3 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-700 text-xs font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {removingId === cred.credentialId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>{t.removeCta}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};
