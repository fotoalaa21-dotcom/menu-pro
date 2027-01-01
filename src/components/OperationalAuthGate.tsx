import React, { useState, useEffect } from 'react';
import { StaffUser } from '../types';
import { OperationalThemeProvider } from '../context/OperationalThemeContext';
import { auth, isVerifiedSuperAdminUser } from '../lib/firebase';
import { QuickAccessLogin } from './QuickAccessLogin';
import { isFeatureEnabled } from '../utils/featureAccess';

export type OperationalRole = 'pos' | 'kds' | 'waiter' | 'delivery' | 'queue' | 'admin';

export const DisabledScreenNotice: React.FC<{
  screenName: string;
  restaurantName?: string;
  onNavigateView?: (view: string) => void;
}> = ({ screenName, restaurantName, onNavigateView }) => (
  <div className="min-h-screen w-full flex items-center justify-center p-6 bg-[#F2F2F7] font-cairo" dir="rtl">
    <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-5 shadow-lg">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto text-3xl">
        🔒
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-black text-slate-900">هذه الشاشة غير مفعّلة حالياً</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          تم إيقاف <span className="font-bold text-slate-900">{screenName}</span>
          {restaurantName ? <> لمطعم <span className="font-bold text-slate-900">{restaurantName}</span></> : null} من قِبل إدارة المنصة حسب الباقة الحالية.
          يرجى التواصل مع الإدارة لتفعيلها.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => {
            if (onNavigateView) onNavigateView('admin');
            else window.location.href = '/admin';
          }}
          className="flex-1 py-3 px-4 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold transition cursor-pointer"
        >
          لوحة تحكم المطعم
        </button>
        <button
          type="button"
          onClick={() => {
            if (onNavigateView) onNavigateView('qr-menu');
            else window.location.href = '/';
          }}
          className="flex-1 py-3 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer"
        >
          العودة للمنيو
        </button>
      </div>
    </div>
  </div>
);

interface OperationalAuthGateProps {
  role: OperationalRole;
  restaurantName: string;
  slug: string;
  planName?: string;
  logoUrl?: string;
  logoEmoji?: string;
  staffUsers?: StaffUser[];
  tenantPin?: string;
  screensPin?: string;
  siteSettings?: any;
  isSuperAdmin?: boolean;
  isOwnerLoggedIn?: boolean;
  enabledFeatures?: string[];
  onNavigateHome?: () => void;
  onNavigateView?: (view: string) => void;
  children: React.ReactNode;
}

const roleConfigs: Record<OperationalRole, {
  title: string;
  subtitle: string;
  badge: string;
  icon: string;
}> = {
  pos: {
    title: 'شاشة الكاشير ونقاط البيع (POS)',
    subtitle: 'إدخال ومحاسبة طلبات الصالة والسفري والدليفري',
    badge: 'POS Terminal 💻',
    icon: '💻',
  },
  kds: {
    title: 'شاشة المطبخ وإعداد الطلبات (KDS)',
    subtitle: 'تذاكر الطهي الحية للشيف وفرق التحضير',
    badge: 'Kitchen KDS 🍳',
    icon: '🍳',
  },
  waiter: {
    title: 'تابلت النادل وخدمة الطاولات (الويتر)',
    subtitle: 'استقبال طلبات الزبائن ونداءات الصالة فورياً',
    badge: 'Waiter Tablet 📱',
    icon: '📱',
  },
  delivery: {
    title: 'إدارة الدلفري',
    subtitle: 'إدارة ومتابعة طلبات التوصيل وسائقي الدلفري',
    badge: 'إدارة الدلفري 🛵',
    icon: '🛵',
  },
  queue: {
    title: 'شاشة عرض الدور والانتظار TV',
    subtitle: 'نداء الزبائن على شاشات الصالة بأرقام الطلبات',
    badge: 'Queue TV 📊',
    icon: '📊',
  },
  admin: {
    title: 'لوحة تحكم وإدارة المطعم (المدير)',
    subtitle: 'الوصول لكافة إعدادات القائمة، الأسعار، والمبيعات',
    badge: 'Manager Admin 👑',
    icon: '👑',
  },
};

const recordLoginAudit = (
  roleName: string,
  userName: string,
  status: 'success' | 'warning',
  details: string
) => {
  try {
    const existing = JSON.parse(localStorage.getItem('saas_audit_logs_v1') || '[]');
    const newLog = {
      id: `LOG-${Date.now()}`,
      action: `تسجيل دخول تشغيلي (${roleName})`,
      category: 'auth',
      performedBy: userName,
      details,
      ipAddress: 'جهاز محلي معتمد (Terminal App)',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      status,
    };
    localStorage.setItem('saas_audit_logs_v1', JSON.stringify([newLog, ...existing].slice(0, 100)));
  } catch {
    // ignore
  }
};

const OperationalAuthGateInner: React.FC<OperationalAuthGateProps> = ({
  role,
  restaurantName,
  slug,
  logoUrl,
  logoEmoji = '🍽️',
  staffUsers = [],
  tenantPin,
  screensPin,
  siteSettings,
  isSuperAdmin = false,
  enabledFeatures,
  onNavigateView,
  children,
}) => {
  const config = roleConfigs[role] || roleConfigs.pos;
  const storageKey = `auth_gate_${role}_${slug || 'default'}`;

  // Check for Master Super Admin status strictly via verified Firebase Auth
  const isMasterUser = Boolean(isSuperAdmin && isVerifiedSuperAdminUser(auth.currentUser));
  const isScreenDisabledForTenant = role !== 'admin' && !isMasterUser && !isFeatureEnabled(enabledFeatures, role);

  // Screen authentication state - strictly scoped to THIS role & restaurant slug
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && slug) {
      return sessionStorage.getItem(storageKey) === 'true';
    }
    return false;
  });

  useEffect(() => {
    const handleForceLock = () => {
      setIsAuthenticated(false);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem(storageKey);
      }
    };
    window.addEventListener('operational-auth-lock', handleForceLock);
    return () => window.removeEventListener('operational-auth-lock', handleForceLock);
  }, [storageKey]);

  useEffect(() => {
    if (typeof window !== 'undefined' && slug) {
      setIsAuthenticated(sessionStorage.getItem(storageKey) === 'true');
    } else {
      setIsAuthenticated(false);
    }
  }, [storageKey, slug]);

  const unlockSession = () => {
    setIsAuthenticated(true);
    if (typeof window !== 'undefined' && slug) {
      sessionStorage.setItem(storageKey, 'true');
      localStorage.setItem('owner_logged_in', 'true');
    }
  };

  if (isScreenDisabledForTenant) {
    return (
      <DisabledScreenNotice
        screenName={config.title}
        restaurantName={restaurantName}
        onNavigateView={onNavigateView}
      />
    );
  }

  if (isAuthenticated || isMasterUser) {
    return (
      <div className="min-h-screen flex flex-col font-cairo dir-rtl transition-colors duration-200 selection:bg-amber-400 selection:text-slate-950 bg-white text-slate-900">
        {isMasterUser && (
          <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 text-slate-950 px-4 py-1.5 text-xs font-black flex items-center justify-between shadow-md relative z-50">
            <div className="flex items-center gap-2">
              <span className="text-base">👑</span>
              <span>وضع الماستر الفائق (Master Super Admin Active) — تم التعرف عليك كمدير المنصة العام ولديك وصول فوري ومباشر لجميع الشاشات دون طلب أي رمز PIN.</span>
            </div>
            <span className="text-[10px] bg-white text-amber-600 px-2.5 py-0.5 rounded-full font-mono font-bold tracking-wider">
              MASTER SUPER ADMIN
            </span>
          </div>
        )}

        <main className={`flex-1 w-full transition-all ${role === 'pos' ? 'p-0 overflow-hidden h-screen' : 'p-2 sm:p-3.5 lg:p-4'}`}>
          {children}
        </main>

        {isMasterUser && (
          <div className="fixed bottom-4 left-4 z-[200] bg-slate-950/90 backdrop-blur-md text-amber-400 border border-amber-500/50 px-3 py-2 rounded-2xl text-[11px] font-black shadow-2xl flex items-center gap-2 animate-bounce pointer-events-none select-none">
            <span className="text-sm">👑</span>
            <span>Ghost Master</span>
          </div>
        )}
      </div>
    );
  }

  const effectivePin = (screensPin || siteSettings?.screensPin || tenantPin || '').toString().trim();

  return (
    <QuickAccessLogin
      siteSettings={{
        brandName: restaurantName,
        logoUrl,
        logoEmoji,
        pin: effectivePin,
        screensPin: effectivePin,
        slug,
        currency: 'USD',
        deliveryCost: 0,
        taxPercent: 0,
        themeColor: '#f59e0b',
        language: 'ar',
      } as any}
      staffUsers={staffUsers}
      currentTenant={{
        name: restaurantName,
        slug,
        logoUrl,
        pin: effectivePin,
      } as any}
      targetRole={role}
      targetScreenName={config.title}
      targetScreenIcon={config.icon}
      onLoginSuccess={(identifier) => {
        recordLoginAudit(config.badge, identifier || 'مدير المطعم', 'success', 'دخول ناجح للوحة/الشاشة');
        unlockSession();
      }}
      onLoginAsStaffUser={(staff) => {
        recordLoginAudit(config.badge, staff.name, 'success', `دخول ناجح للموظف ${staff.name}`);
        unlockSession();
      }}
      onViewMenu={() => onNavigateView && onNavigateView('qr-menu')}
    />
  );
};

export const OperationalAuthGate: React.FC<OperationalAuthGateProps> = (props) => {
  return (
    <OperationalThemeProvider>
      <OperationalAuthGateInner {...props} />
    </OperationalThemeProvider>
  );
};
