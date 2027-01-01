import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { SaaSTenant, SiteSettings } from '../types';
import { auth, isVerifiedSuperAdminUser, signInWithSsoCustomToken } from '../lib/firebase';
import { QuickAccessLogin } from './QuickAccessLogin';

interface TenantAdminAuthGateProps {
  slug: string;
  restaurantName: string;
  siteSettings: SiteSettings;
  tenants: SaaSTenant[];
  isSuperAdmin?: boolean;
  isOwnerLoggedIn?: boolean;
  onLoginSuccess: (emailOrUser: string, storeName: string) => void;
  onNavigateHome?: () => void;
  onRequestActivationNotification?: (tenantInfo: { name: string; email: string; phone?: string }) => void;
  children: React.ReactNode;
}

export const TenantAdminAuthGate: React.FC<TenantAdminAuthGateProps> = ({
  slug,
  restaurantName,
  siteSettings,
  tenants = [],
  isSuperAdmin = false,
  isOwnerLoggedIn = false,
  onLoginSuccess,
  onNavigateHome,
  children,
}) => {
  const sessionKey = `tenant_admin_auth_${slug || 'default'}`;

  // Find tenant data for this specific slug
  const matchedTenant = (() => {
    const safeTenants = Array.isArray(tenants) ? tenants : [];
    let list = [...safeTenants];
    try {
      const stored = localStorage.getItem('saas_tenants_v1');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          list = parsed;
        }
      }
    } catch {}

    const cleanSlug = (slug || '').toLowerCase().trim();
    return list.find(t => {
      const tSlug = (t.slug || '').toLowerCase().trim();
      const tName = (t.name || '').toLowerCase().trim();
      return tSlug === cleanSlug || (cleanSlug && tSlug.includes(cleanSlug)) || (cleanSlug && tName.includes(cleanSlug));
    }) || null;
  })();

  const cleanSlug = (slug || '').toLowerCase().trim();

  // Check for Master Super Admin status (strictly verified Firebase Auth)
  const isMasterUser = Boolean(isSuperAdmin && isVerifiedSuperAdminUser(auth.currentUser));

  // Never trust sessionStorage alone — always start locked until Firebase Auth verifies the active user
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => isMasterUser);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(() => !isMasterUser);

  const clearGateSession = useCallback(() => {
    setIsAuthenticated(false);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(sessionKey);
      } catch {}
    }
  }, [sessionKey]);

  const verifyFirebaseUserAccess = useCallback(async (user: User | null): Promise<boolean> => {
    if (!user) return false;
    if (isVerifiedSuperAdminUser(user)) return true;

    // Server-issued scoped manager/admin custom token for this exact restaurant
    if ((user.uid.startsWith('pin:') || user.uid.startsWith('staff:')) && (cleanSlug || matchedTenant?.id)) {
      try {
        const tokenRes = await user.getIdTokenResult();
        const claims = tokenRes?.claims || {};
        const claimRole = String(claims.role || '').toLowerCase();
        const isAdminRole = claimRole === 'manager' || claimRole === 'admin';
        const slugMatch = Boolean(cleanSlug && String(claims.tenantSlug || '').toLowerCase().trim() === cleanSlug);
        const restIdMatch = Boolean(matchedTenant?.id && String(claims.restaurantId || '') === String(matchedTenant.id));
        return (
          (claims.pinAuth === true || claims.staffAuth === true) &&
          isAdminRole &&
          (slugMatch || restIdMatch)
        );
      } catch {
        return false;
      }
    }

    if (!user.emailVerified || !matchedTenant) return false;
    const authedEmail = (user.email || '').toLowerCase().trim();
    const tenantEmail = (matchedTenant.email || '').toLowerCase().trim();
    const matchesOwner =
      (Boolean(matchedTenant.ownerUid) && matchedTenant.ownerUid === user.uid) ||
      (Boolean(tenantEmail) && authedEmail === tenantEmail);
    return matchesOwner && matchedTenant.isApprovedByAdmin === true && matchedTenant.isAdminPanelEnabled !== false;
  }, [cleanSlug, matchedTenant]);

  // SSO Status & Messaging (now visibly rendered during SSO handshake)
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Listen to forced lock events (on logout)
  useEffect(() => {
    const handleForceLock = () => {
      clearGateSession();
    };
    window.addEventListener('operational-auth-lock', handleForceLock);
    return () => window.removeEventListener('operational-auth-lock', handleForceLock);
  }, [clearGateSession]);

  const attemptedSsoCodesRef = useRef<Set<string>>(new Set());

  // Server-verified SSO Exchange Handler (never accepts unsigned client tokens)
  const handleSsoCodeExchange = useCallback(async (code: string) => {
    setIsLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const targetOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      const response = await fetch('/api/auth/sso-exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          slug,
          ...(targetOrigin ? { targetOrigin } : {}),
        }),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !data?.customToken) {
        setErrorMsg(data?.error || '🔒 تعذر التحقق من رمز الدخول الموحّد عبر الخادم. يرجى تسجيل الدخول مجدداً.');
        return;
      }

      const { user, error } = await signInWithSsoCustomToken(data.customToken);
      if (error || !user) {
        setErrorMsg(error || 'تعذر إتمام تسجيل الدخول الموحّد.');
        return;
      }

      const authedEmail = (user.email || data?.user?.email || '').toLowerCase();
      const verifiedMaster = isVerifiedSuperAdminUser(user);
      const isMatchingOwner = matchedTenant
        ? (
            (Boolean(matchedTenant.ownerUid) && matchedTenant.ownerUid === user.uid) ||
            (Boolean(matchedTenant.email) && matchedTenant.email.toLowerCase() === authedEmail)
          ) && matchedTenant.isApprovedByAdmin === true && matchedTenant.isAdminPanelEnabled !== false
        : false;

      if (!verifiedMaster && !isMatchingOwner) {
        setErrorMsg('⛔ هذا الحساب لا يملك صلاحية الوصول إلى لوحة تحكم هذا المطعم.');
        return;
      }

      sessionStorage.setItem(sessionKey, 'true');
      localStorage.setItem('owner_logged_in', 'true');
      const finalStoreName = matchedTenant?.name || restaurantName || 'المطعم';
      setSuccessMsg(`✅ تم التحقق الموحّد بنجاح لمطعم "${finalStoreName}"!`);
      setIsAuthenticated(true);
      onLoginSuccess(authedEmail || user.uid, finalStoreName);

      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('sso_code');
        cleanUrl.searchParams.delete('sso_token');
        cleanUrl.searchParams.delete('token');
        window.history.replaceState({}, document.title, cleanUrl.toString());
      } catch {}
    } catch (err) {
      console.error('Error exchanging SSO code:', err);
      setErrorMsg('تعذر الاتصال بخدمة الدخول الموحّد.');
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
    }
  }, [matchedTenant, onLoginSuccess, restaurantName, sessionKey, slug]);

  // Strictly bind gate access to live Firebase Auth state via onAuthStateChanged
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      if (isMasterUser && isVerifiedSuperAdminUser(firebaseUser)) {
        setIsAuthenticated(true);
        setIsCheckingAuth(false);
        return;
      }

      const allowed = await verifyFirebaseUserAccess(firebaseUser);
      if (!active) return;
      if (allowed) {
        try {
          sessionStorage.setItem(sessionKey, 'true');
        } catch {}
        setIsAuthenticated(true);
      } else {
        clearGateSession();
      }
      setIsCheckingAuth(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isMasterUser, verifyFirebaseUserAccess, sessionKey, clearGateSession]);

  // Exchange one-time SSO code via backend (/api/auth/sso-exchange)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      let rawCode = '';
      try {
        const params = new URLSearchParams(window.location.search);
        rawCode = params.get('sso_code') || '';
        if (!rawCode && window.location.hash.includes('sso_code=')) {
          const parts = window.location.hash.split('sso_code=');
          rawCode = parts[1]?.split('&')[0] || '';
        }
      } catch {}

      const trimmedCode = rawCode.trim();
      if (trimmedCode.length > 0 && !attemptedSsoCodesRef.current.has(trimmedCode)) {
        attemptedSsoCodesRef.current.add(trimmedCode);
        void handleSsoCodeExchange(trimmedCode);
      }
    }
  }, [handleSsoCodeExchange]);

  // Wait briefly for initial Firebase Auth check so we never flash login on a valid session
  if (isCheckingAuth && !isMasterUser && !isLoading) {
    return (
      <div dir="rtl" className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold text-slate-700 shadow-sm">
          <RefreshCw className="w-4 h-4 text-[#5A2D82] animate-spin shrink-0" />
          <span>جاري التحقق من جلسة الدخول...</span>
        </div>
      </div>
    );
  }

  // Render Admin Content only when verified by live Firebase Auth
  if (isAuthenticated || (isMasterUser && isVerifiedSuperAdminUser(auth.currentUser))) {
    return (
      <>
        {children}
        {isMasterUser && (
          <div className="fixed bottom-4 left-4 z-[200] bg-slate-950/90 backdrop-blur-md text-amber-400 border border-amber-500/50 px-3 py-2 rounded-2xl text-[11px] font-black shadow-2xl flex items-center gap-2 animate-bounce pointer-events-none select-none">
            <span className="text-sm">👑</span>
            <span>Ghost Master</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="relative">
      {(isLoading || errorMsg || successMsg) && (
        <div dir="rtl" className="fixed top-4 inset-x-4 z-[300] max-w-lg mx-auto">
          {isLoading && (
            <div className="flex items-center gap-2.5 bg-slate-900 text-white border border-amber-400/50 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl">
              <RefreshCw className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
              <span>جاري التحقق من رابط الدخول الموحّد (SSO)...</span>
            </div>
          )}
          {!isLoading && errorMsg && (
            <div className="flex items-center gap-2.5 bg-rose-50 text-rose-800 border border-rose-300 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {!isLoading && successMsg && (
            <div className="flex items-center gap-2.5 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      <QuickAccessLogin
        siteSettings={siteSettings}
        currentTenant={matchedTenant}
        tenants={tenants}
        targetRole="admin"
        targetScreenName="لوحة تحكم وإدارة المطعم (المدير)"
        targetScreenIcon="👑"
        onLoginSuccess={(emailOrUser, storeName) => {
          void verifyFirebaseUserAccess(auth.currentUser).then((allowed) => {
            if (!allowed) {
              clearGateSession();
              setErrorMsg('⛔ هذا الحساب لا يملك صلاحية الوصول إلى لوحة تحكم هذا المطعم.');
              return;
            }
            try {
              sessionStorage.setItem(sessionKey, 'true');
              localStorage.setItem('owner_logged_in', 'true');
              localStorage.setItem('owner_store', storeName);
            } catch {}
            setIsAuthenticated(true);
            onLoginSuccess(emailOrUser, storeName);
          });
        }}
        onLoginAsStaffUser={(staff) => {
          void verifyFirebaseUserAccess(auth.currentUser).then((allowed) => {
            if (!allowed) {
              clearGateSession();
              setErrorMsg('⛔ حساب الموظف لا يملك صلاحية الدخول إلى لوحة الإدارة.');
              return;
            }
            try {
              sessionStorage.setItem(sessionKey, 'true');
              localStorage.setItem('owner_logged_in', 'true');
            } catch {}
            setIsAuthenticated(true);
            onLoginSuccess(staff.name, restaurantName);
          });
        }}
        onViewMenu={onNavigateHome}
      />
    </div>
  );
};
