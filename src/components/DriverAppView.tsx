import React, { useState, useEffect, useRef } from 'react';
import { Order, Driver, SiteSettings } from '../types';
import { 
  Bike, Phone, MapPin, CheckCircle2, Clock, 
  Navigation, Banknote, Check, Sparkles, ExternalLink,
  Map, ListFilter, Compass, ArrowUpRight, Volume2, VolumeX, User, LogOut,
  Smartphone, ShieldCheck, ChevronRight
} from 'lucide-react';
import { soundEngine } from '../lib/soundEffects';
import {
  db,
  auth,
  isVerifiedSuperAdminUser,
  safeUpdateDoc,
  handleFirestoreError,
  isQuotaExceeded,
  signInWithSsoCustomToken,
  logOutFirebase,
} from '../lib/firebase';
import { clearAllTenantClientStorage } from '../lib/sessionCleanup';
import { updateOrderStatusWithTransaction } from '../lib/firestoreTransactions';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, doc, query, where, limit } from 'firebase/firestore';
import { SafeImage } from './SafeImage';

interface DriverAppViewProps {
  orders: Order[];
  drivers: Driver[];
  siteSettings: SiteSettings;
  slug?: string;
  onUpdateOrderStatus?: (orderId: string, status: 'preparing' | 'ready' | 'delivered') => void;
  onConfirmPaymentAndHandover?: (orderId: string, driverMeta?: { deliveredByDriverName?: string; paymentCollectedByDriver?: boolean; deliveredAt?: string; assignedDriver?: string; alreadyCommitted?: boolean }) => void;
  onAssignDriverToOrder?: (orderId: string, driverName: string) => void;
  initialDriverId?: number;
  onBackToMain?: () => void;
}

export const DriverAppView: React.FC<DriverAppViewProps> = ({
  orders: propOrders = [],
  drivers = [],
  siteSettings,
  slug,
  onUpdateOrderStatus,
  onConfirmPaymentAndHandover,
  onAssignDriverToOrder,
  initialDriverId,
  onBackToMain,
}) => {
  // Restore driverId from URL, prop, or authenticated driver storage — never blindly hijack drivers[0]
  const [selectedDriverId, setSelectedDriverId] = useState<number>(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const urlDriverId = params.get('driverId');
        if (urlDriverId) {
          const parsed = Number(urlDriverId);
          if (!isNaN(parsed) && parsed > 0) return parsed;
        }
        const savedRaw = localStorage.getItem('menupro_driver_auth');
        if (savedRaw) {
          const saved = JSON.parse(savedRaw);
          if (saved?.driverId && Number(saved.driverId) > 0) {
            return Number(saved.driverId);
          }
        }
      }
    } catch {}
    if (initialDriverId) return initialDriverId;
    return 0;
  });
  const [authenticatedDriverMeta, setAuthenticatedDriverMeta] = useState<{
    id: number;
    name: string;
    username?: string;
  } | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const savedRaw = localStorage.getItem('menupro_driver_auth');
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          if (parsed?.driverId && parsed?.username) {
            return {
              id: Number(parsed.driverId),
              name: String(parsed.username),
              username: String(parsed.staffUsername || parsed.username),
            };
          }
        }
      }
    } catch {}
    return null;
  });

  // Keep live orders synced via Firestore listener
  const [liveOrders, setLiveOrders] = useState<Order[]>(propOrders);
  const isMountedRef = useRef<boolean>(false);

  // Sound mute state
  const [isMuted, setIsMuted] = useState(false);

  // Active view mode: 'orders' or 'map'
  const [viewMode, setViewMode] = useState<'orders' | 'map'>('orders');

  // Selected order for active navigation / full map inspection
  const [activeMapOrder, setActiveMapOrder] = useState<Order | null>(null);

  // Tab filter: 'ready' (جاهز للتسليم), 'assigned' (جاري توصيلها), 'completed' (تم التسليم)
  const [activeFilter, setActiveFilter] = useState<'ready' | 'assigned' | 'completed'>('ready');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  useEffect(() => {
    if (!db || isQuotaExceeded()) return;

    let unsubOrders = () => {};
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubOrders();
      unsubOrders = () => {};
      if (!user || isQuotaExceeded()) return;
      const isAdmin = isVerifiedSuperAdminUser(user);

      try {
        const driverOrdersQuery = isAdmin
          ? query(collection(db, 'orders'), limit(150))
          : user.emailVerified
            ? query(collection(db, 'orders'), where('ownerUid', '==', user.uid), limit(150))
            : query(collection(db, 'orders'), where('userId', '==', user.uid), limit(150));
        unsubOrders = onSnapshot(
          driverOrdersQuery,
          (snapshot) => {
            if (!snapshot.empty) {
              const list: Order[] = [];
              snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                list.push({ ...data, id: data.id ?? docSnap.id } as Order);
              });

              isMountedRef.current = true;
              setLiveOrders(list);
            }
          },
          (err) => {
            handleFirestoreError(err, 'DriverAppView orders', 'orders');
            if (isQuotaExceeded()) unsubOrders();
          }
        );
      } catch (e) {
        handleFirestoreError(e, 'DriverAppView orders init', 'orders');
      }
    });

    return () => {
      unsubAuth();
      unsubOrders();
    };
  }, [isMuted]);

  // Sync prop changes into state if Firestore is idle
  useEffect(() => {
    if (propOrders.length > 0 && liveOrders.length === 0) {
      setLiveOrders(propOrders);
    }
  }, [propOrders]);

  const activeDriver =
    drivers.find((d) => d.id === selectedDriverId) ||
    (authenticatedDriverMeta
      ? drivers.find(
          (d) =>
            (authenticatedDriverMeta.id && d.id === authenticatedDriverMeta.id) ||
            (authenticatedDriverMeta.username &&
              (d.username?.toLowerCase() === authenticatedDriverMeta.username.toLowerCase() ||
                d.name.toLowerCase() === authenticatedDriverMeta.name.toLowerCase()))
        )
      : undefined) || {
      id: selectedDriverId || authenticatedDriverMeta?.id || 0,
      name: authenticatedDriverMeta?.name || 'سائق التوصيل',
      username: authenticatedDriverMeta?.username,
      phone: '',
      vehicle: 'دراجة نارية',
      status: 'نشط ومتاح' as const,
      deliveredOrdersCount: 0,
    };

  // Keep URL param synchronized when changing driver
  const handleSelectDriver = (id: number) => {
    setSelectedDriverId(id);
    try {
      if (typeof window !== 'undefined' && window.history) {
        const url = new URL(window.location.href);
        url.searchParams.set('driverId', String(id));
        window.history.replaceState({}, '', url.toString());
      }
    } catch {}
  };

  // Delivery orders pool
  const currentOrders = liveOrders.length > 0 ? liveOrders : propOrders;
  const deliveryOrders = currentOrders.filter(o => o.type === 'توصيل');

  const activeDriverNameNorm = (activeDriver?.name || '').toLowerCase().trim();
  const activeDriverUserNorm = (activeDriver?.username || '').toLowerCase().trim();

  // Helper to check if order is assigned to another driver
  const isAssignedToOtherDriver = (o: Order) => {
    if (!o.assignedDriver || !o.assignedDriver.trim()) return false;
    const assignedNorm = o.assignedDriver.toLowerCase().trim();
    return assignedNorm !== activeDriverNameNorm && assignedNorm !== activeDriverUserNorm;
  };

  // Orders assigned to this driver
  const assignedToMe = deliveryOrders.filter(o => {
    if (!o.assignedDriver) return false;
    const assignedNorm = o.assignedDriver.toLowerCase().trim();
    return assignedNorm === activeDriverNameNorm || assignedNorm === activeDriverUserNorm;
  });

  // Ready orders available for pick-up (assigned to THIS driver)
  const readyOrders = deliveryOrders.filter(o => {
    const assignedNorm = (o.assignedDriver || '').toLowerCase().trim();
    const isMine = assignedNorm === activeDriverNameNorm || assignedNorm === activeDriverUserNorm;
    return isMine && (o.status === 'ready' || o.status === 'preparing');
  });

  // Active in-transit orders for this driver
  const inTransitOrders = assignedToMe.filter(o => o.status !== 'delivered');

  // Delivered completed orders for this driver
  const completedOrders = deliveryOrders.filter(o => {
    if (isAssignedToOtherDriver(o)) return false;
    const assignedNorm = (o.assignedDriver || o.deliveredByDriverName || '').toLowerCase().trim();
    const isMine = assignedNorm === activeDriverNameNorm || assignedNorm === activeDriverUserNorm;
    return isMine && o.status === 'delivered';
  });

  // Displayed orders based on selected tab
  const displayedOrders = activeFilter === 'ready'
    ? readyOrders
    : activeFilter === 'assigned' 
    ? inTransitOrders 
    : completedOrders;

  const pendingHandoverOrders = completedOrders.filter(o => !o.cashierHandoverConfirmed);
  const pendingHandoverCash = pendingHandoverOrders.reduce((sum, o) => sum + (o.total || 0), 0);
  const totalCollectedToday = completedOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  // Driver picks up order from restaurant
  const handlePickOrder = async (orderId: string) => {
    const targetOrder = currentOrders.find(o => o.id === orderId);
    if (onAssignDriverToOrder) {
      onAssignDriverToOrder(orderId, activeDriver.name);
    }
    if (onUpdateOrderStatus) {
      onUpdateOrderStatus(orderId, 'ready');
    } else if (db) {
      await updateOrderStatusWithTransaction({
        orderId,
        nextStatus: 'ready',
        expectedVersion: targetOrder?.statusVersion,
        extraFields: {
          assignedDriver: activeDriver.name,
          driverAssignedAt: new Date().toISOString(),
        },
      });
    }

    if (!isMuted) {
      soundEngine.playSuccessSound();
      soundEngine.speakArabic(`تم استلام الطلب والانطلاق للعميل`);
    }
    setStatusToast(`🛵 تم استلام طلب #${orderId}، انطلق بأمان!`);
    setTimeout(() => setStatusToast(null), 3000);
  };

  // Driver confirms delivery and cash collection (single transactional write — zero duplicate writes)
  const handleDeliverOrder = async (orderId: string) => {
    const targetOrder = currentOrders.find(o => o.id === orderId);
    const amount = targetOrder?.total || 0;
    const driverName = activeDriver.name;
    const deliveredAt = new Date().toISOString();

    if (onConfirmPaymentAndHandover) {
      onConfirmPaymentAndHandover(orderId, {
        deliveredByDriverName: driverName,
        assignedDriver: driverName,
        paymentCollectedByDriver: true,
        deliveredAt,
      });
    } else if (db) {
      const txRes = await updateOrderStatusWithTransaction({
        orderId,
        nextStatus: 'delivered',
        expectedVersion: targetOrder?.statusVersion,
        extraFields: {
          paymentMethod: 'نقداً (عند الباب COD)',
          cashierHandoverConfirmed: false,
          paymentCollectedByDriver: true,
          deliveredByDriverName: driverName,
          assignedDriver: driverName,
          deliveredAt,
        },
      });
      if (txRes.conflict) {
        setStatusToast(`⚠️ تم تحديث الطلب #${orderId} من شاشة أخرى بالتزامن.`);
        setTimeout(() => setStatusToast(null), 3500);
        return;
      }
    } else if (onUpdateOrderStatus) {
      onUpdateOrderStatus(orderId, 'delivered');
    }

    if (db) {
      const newCount = (activeDriver.deliveredOrdersCount || 0) + 1;
      await safeUpdateDoc(doc(db, 'drivers', String(activeDriver.id)), {
        deliveredOrdersCount: newCount
      });
    }

    if (!isMuted) {
      soundEngine.playCashRegisterSound();
      soundEngine.speakArabic(`تم تسليم الطلب رقم ${orderId} بنجاح وتحصيل المبلغ`);
    }
    setStatusToast(`✅ تم تسليم الطلب #${orderId} بنجاح وتحصيل ${amount} ${currency}`);
    setTimeout(() => setStatusToast(null), 3500);

    if (activeMapOrder?.id === orderId) {
      setActiveMapOrder(null);
    }
  };

  // Driver Login & PIN authentication states - verified against Firebase Auth + server endpoints
  const [isDriverLoggedIn, setIsDriverLoggedIn] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('menupro_driver_auth');
        if (saved && auth.currentUser) return true;
      }
    } catch {}
    return false;
  });
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [loginUsernameInput, setLoginUsernameInput] = useState<string>('');
  const [loginPinInput, setLoginPinInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Restore exact authenticated driver session on mount / Firebase Auth reload without falling back to drivers[0]
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setIsDriverLoggedIn(false);
        return;
      }
      try {
        const savedRaw = localStorage.getItem('menupro_driver_auth');
        if (!savedRaw) return;
        const saved = JSON.parse(savedRaw);
        const savedId = Number(saved?.driverId || 0);
        const savedName = String(saved?.username || '').trim().toLowerCase();
        const savedStaffUser = String(saved?.staffUsername || '').trim().toLowerCase();

        const matched =
          (savedId > 0 ? drivers.find((d) => d.id === savedId) : undefined) ||
          (savedStaffUser
            ? drivers.find(
                (d) =>
                  d.username?.toLowerCase().trim() === savedStaffUser ||
                  d.name.toLowerCase().trim() === savedStaffUser
              )
            : undefined) ||
          (savedName ? drivers.find((d) => d.name.toLowerCase().trim() === savedName) : undefined);

        if (matched) {
          setSelectedDriverId(matched.id);
          setAuthenticatedDriverMeta({ id: matched.id, name: matched.name, username: matched.username });
          setIsDriverLoggedIn(true);
        } else if (savedId > 0 || savedName) {
          if (savedId > 0) setSelectedDriverId(savedId);
          setAuthenticatedDriverMeta({
            id: savedId,
            name: String(saved?.username || 'سائق التوصيل'),
            username: savedStaffUser || undefined,
          });
          setIsDriverLoggedIn(true);
        }
      } catch {}
    });
    return () => unsub();
  }, [drivers]);

  const handleDriverLogin = async (bypassUsername?: string) => {
    setLoginError(null);

    const cleanUser = (bypassUsername || loginUsernameInput).trim().toLowerCase();
    const cleanPin = loginPinInput.trim();
    const targetSlug = (slug || siteSettings?.slug || '').toString().trim().toLowerCase();

    if (!cleanPin) {
      setLoginError('يرجى إدخال رمز الدخول (PIN) الخاص بالكابتن.');
      return;
    }

    if (!targetSlug) {
      setLoginError('تعذر تحديد معرّف المطعم للتحقق من جلسة السائق.');
      return;
    }

    setIsLoggingIn(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      let authData: any = null;
      let authOk = false;

      if (cleanUser) {
        const res = await fetch('/api/staff/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slug: targetSlug,
            username: cleanUser,
            password: cleanPin,
          }),
          signal: controller.signal,
        });
        authData = await res.json().catch(() => null);
        authOk = Boolean(res.ok && authData?.success && typeof authData?.customToken === 'string');
      }

      if (!authOk && !cleanUser) {
        const res = await fetch('/api/auth/pin-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: targetSlug, pin: cleanPin }),
          signal: controller.signal,
        });
        authData = await res.json().catch(() => null);
        authOk = Boolean(res.ok && authData?.success && typeof authData?.customToken === 'string');
      }

      if (!authOk || !authData?.customToken) {
        setLoginError(authData?.error || 'بيانات الدخول غير صحيحة أو لم يتم تعيين رمز دخول لهذا السائق.');
        return;
      }

      const signInRes = await signInWithSsoCustomToken(authData.customToken);
      if (signInRes.error || !signInRes.user) {
        setLoginError(signInRes.error || 'تعذر توثيق جلسة السائق الآمنة.');
        return;
      }

      const serverStaffId = String(authData?.staff?.id || '').replace(/^driver-/, '');
      const serverStaffName = String(authData?.staff?.name || authData?.staffName || '').trim();
      const serverStaffUsername = String(authData?.staff?.username || authData?.staffUsername || cleanUser).trim().toLowerCase();

      const matchedDriver = drivers.find((d) => {
        if (serverStaffId && String(d.id) === serverStaffId) return true;
        if (serverStaffUsername && d.username?.toLowerCase().trim() === serverStaffUsername) return true;
        if (serverStaffUsername && d.phone?.trim().toLowerCase() === serverStaffUsername) return true;
        if (serverStaffName && d.name.toLowerCase().trim() === serverStaffName.toLowerCase()) return true;
        return false;
      });

      const resolvedDriverId = matchedDriver?.id || (Number(serverStaffId) > 0 ? Number(serverStaffId) : 0);
      const resolvedDriverName = matchedDriver?.name || serverStaffName || cleanUser || 'سائق التوصيل';

      setSelectedDriverId(resolvedDriverId);
      setAuthenticatedDriverMeta({
        id: resolvedDriverId,
        name: resolvedDriverName,
        username: matchedDriver?.username || serverStaffUsername || undefined,
      });
      setIsDriverLoggedIn(true);
      try {
        localStorage.setItem(
          'menupro_driver_auth',
          JSON.stringify({
            driverId: resolvedDriverId,
            username: resolvedDriverName,
            staffUsername: matchedDriver?.username || serverStaffUsername || undefined,
            slug: targetSlug,
          })
        );
      } catch {}
    } catch {
      setLoginError('تعذر الاتصال بخادم التوثيق. يرجى التحقق من الاتصال والمحاولة مجدداً.');
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoggingIn(false);
    }
  };

  const handleDriverLogout = async () => {
    setIsDriverLoggedIn(false);
    setAuthenticatedDriverMeta(null);
    setSelectedDriverId(0);
    setLiveOrders([]);
    setLoginPinInput('');
    await logOutFirebase();
    clearAllTenantClientStorage();
  };

  const brandName = siteSettings.restaurantName || siteSettings.brandName || 'المطعم';
  const currency = siteSettings.currency || '₺';

  // Helper to extract customer details
  const getCustomerDetails = (order: Order) => {
    const custPhone = order.customerPhone || (order.notes?.match(/هاتف:\s*([^\s|]+)/)?.[1]) || '';
    const custAddress = order.customerAddress || order.deliveryAddress || (order.notes?.match(/العنوان:\s*([^|]+)/)?.[1]) || 'العنوان غير محدد بدقة';
    const custName = order.customerName || (order.notes?.match(/الاسم:\s*([^|]+)/)?.[1]) || 'زبون خارجي';
    const cleanAddressQuery = custAddress.trim();
    
    // Direct Google Maps Search, Embed, and GPS Driving Directions Navigation URLs
    const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanAddressQuery)}`;
    const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddressQuery)}&travelmode=driving`;
    const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(cleanAddressQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

    return { custName, custPhone, custAddress, googleMapsUrl, googleMapsDirectionsUrl, googleMapsEmbedUrl };
  };

  /* ========================================================================= */
  /* 🛵 100% FULL-SCREEN NATIVE MOBILE LOGIN (FULL-BLEED SCREEN) */
  /* ========================================================================= */
  if (!isDriverLoggedIn) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 flex flex-col justify-between font-cairo dir-rtl relative overflow-x-hidden selection:bg-amber-400 selection:text-slate-950">
        
        {/* Subtle Ambient Decorative Glows */}
        <div className="absolute -top-32 -left-32 w-80 h-80 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Top End Exit button for Login screen if opened from admin */}
        {onBackToMain && (
          <div className="absolute top-4 end-4 z-20">
            <button
              id="btn-driver-login-exit"
              type="button"
              onClick={onBackToMain}
              className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold p-2 sm:p-2.5 rounded-xl shadow-md flex items-center justify-center transition active:scale-95 cursor-pointer border border-rose-400/40 shrink-0"
              title="الخروج والرجوع إلى لوحة التحكم الرئيسية"
              aria-label="الخروج والرجوع إلى لوحة التحكم الرئيسية"
            >
              <LogOut className="w-4 h-4 stroke-[2.5] shrink-0" />
            </button>
          </div>
        )}

        {/* 🌟 1. TOP HEADER & BRAND LOGO */}
        <div className="w-full max-w-lg mx-auto text-center space-y-3 pt-4 sm:pt-6 relative z-10">
          <div className="relative inline-block mx-auto">
            <SafeImage
              src={siteSettings.logoUrl}
              alt={brandName}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden ring-4 ring-amber-400/30 shadow-2xl shadow-amber-500/20 mx-auto bg-white object-cover"
              fallbackNode={
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-tr from-amber-500 via-purple-600 to-indigo-600 text-white flex items-center justify-center font-black text-5xl shadow-2xl ring-4 ring-white/10 mx-auto">
                  🛵
                </div>
              }
            />
            <span className="absolute -bottom-2.5 right-1/2 translate-x-1/2 bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 text-[11px] px-3 py-0.5 rounded-full font-black shadow-md shrink-0 border border-amber-300">
              Live Captain ⚡
            </span>
          </div>

          <div className="pt-2">
            <h1 className="font-black text-xl sm:text-2xl text-white tracking-tight">
              تطبيق كابتن التوصيل • <span className="text-amber-400">{brandName}</span>
            </h1>
            <p className="text-xs text-slate-800 font-medium mt-1">
              استلام الطلبيات الخارجية، خرائط الملاحة الذكية، ومتابعة تحصيل مبالغ الـ COD
            </p>
          </div>
        </div>

        {/* 🌟 2. FULL-WIDTH FORM & CREDENTIALS */}
        <div className="w-full max-w-lg mx-auto my-auto py-6 relative z-10">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDriverLogin();
            }}
            className="space-y-4"
          >
            {loginError && (
              <div className="p-3.5 bg-rose-500/20 border border-rose-500/40 text-rose-200 rounded-2xl text-xs font-bold text-center backdrop-blur-md animate-shake shadow-md">
                ⚠️ {loginError}
              </div>
            )}

            {/* Credentials Inputs */}

            {/* Username / Phone */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block mr-1">اسم مستخدم السائق أو رقم الجوال:</label>
              <div className="relative">
                <User className="w-5 h-5 text-amber-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={loginUsernameInput}
                  onChange={(e) => setLoginUsernameInput(e.target.value)}
                  placeholder="مثال: أبو فهد أو 0555..."
                  className="w-full py-3.5 px-4 pr-12 rounded-2xl bg-white/10 border border-white/20 text-white placeholder:text-slate-600 font-bold text-sm outline-none focus:bg-white/15 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition"
                />
              </div>
            </div>

            {/* PIN Code */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center mr-1">
                <label className="text-xs font-bold text-slate-800 block">رمز الدخول السريع (PIN):</label>
                <span className="text-[10px] text-amber-300 font-mono font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  الافتراضي: 1234
                </span>
              </div>
              <div className="relative">
                <ShieldCheck className="w-5 h-5 text-amber-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={loginPinInput}
                  onChange={(e) => setLoginPinInput(e.target.value)}
                  placeholder="••••"
                  maxLength={8}
                  className="w-full py-3.5 px-4 pr-12 rounded-2xl bg-white/10 border border-white/20 text-white placeholder:text-slate-600 font-bold text-sm outline-none text-center tracking-[0.4em] focus:bg-white/15 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition"
                />
              </div>
            </div>

            {/* Glowing Action Button */}
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-4 px-6 bg-gradient-to-r from-purple-600 via-indigo-600 to-amber-500 hover:from-purple-500 hover:to-amber-400 active:scale-98 disabled:opacity-60 text-white font-black text-base rounded-2xl shadow-2xl shadow-purple-600/40 border border-white/20 transition cursor-pointer flex items-center justify-center gap-2 mt-3"
            >
              <Sparkles className="w-5 h-5 text-amber-300" />
              <span>{isLoggingIn ? 'جاري التحقق الآمن...' : 'دخول تطبيق السائق 🔑'}</span>
            </button>

          </form>
        </div>

        {/* 🌟 3. BOTTOM FOOTER & SECURITY BADGE */}
        <div className="w-full max-w-lg mx-auto pt-4 pb-2 text-center space-y-2 relative z-10 border-t border-white/10">
          <div className="flex items-center justify-center gap-2 text-xs text-slate-600 font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>بوابة مشفرة ومخصصة لكباتن التوصيل المعتمدين لدى {brandName}</span>
          </div>
          {onBackToMain && (
            <button
              type="button"
              onClick={onBackToMain}
              className="text-xs text-amber-400 hover:text-amber-300 underline font-bold cursor-pointer transition block mx-auto pt-1"
            >
              العودة للشاشات الرئيسية للمطعم ←
            </button>
          )}
        </div>
      </div>
    );
  }

  /* ========================================================================= */
  /* iOS MAIN DRIVER APPLICATION SCREEN (WHITE & BLACK AESTHETIC) */
  /* ========================================================================= */
  return (
    <div className="min-h-screen w-full bg-[#F2F2F7] text-slate-900 font-cairo dir-rtl flex flex-col justify-between selection:bg-[#007AFF] selection:text-white m-0 p-0 overflow-x-hidden">
      {/* Full-Screen Native App Container */}
      <div className="w-full max-w-full flex-1 flex flex-col bg-[#F2F2F7] min-h-screen border-0 shadow-none relative">
        
        {/* ========================================================================= */}
        {/* 1. TOP MOBILE APP iOS HEADER */}
        {/* ========================================================================= */}
        <header className="bg-white/90 backdrop-blur-xl border-b border-slate-200/80 px-4 py-3 sticky top-0 z-30 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-400 text-white flex items-center justify-center font-black text-lg sm:text-xl shadow-sm shrink-0">
                🛵
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-black text-xs sm:text-sm text-slate-900 truncate">
                    تطبيق السائق | {brandName}
                  </h1>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-slate-500 font-bold">
                  <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse"></span>
                  <span className="text-[#34C759] font-bold">مباشر متصل</span>
                  <span>•</span>
                  <span className="text-slate-800 font-bold">{activeDriver.name}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Audio mute toggle */}
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className={`p-2 rounded-full border text-xs font-bold transition cursor-pointer shrink-0 ${
                  isMuted 
                    ? 'bg-rose-50 text-rose-600 border-rose-200' 
                    : 'bg-[#F2F2F7] hover:bg-slate-200 text-slate-700 border-slate-200'
                }`}
                title={isMuted ? 'تفعيل الصوت' : 'كتم التنبيهات'}
                aria-label={isMuted ? 'تفعيل الصوت' : 'كتم التنبيهات'}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {onBackToMain && (
                <button
                  id="btn-driver-exit"
                  type="button"
                  onClick={onBackToMain}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-full text-[11px] font-black transition cursor-pointer shrink-0"
                  title="الرجوع إلى لوحة التحكم الرئيسية"
                  aria-label="الرجوع إلى لوحة التحكم الرئيسية"
                >
                  لوحة التحكم
                </button>
              )}

              {/* Logout Driver Button (Always Last Element at End Edge) */}
              <button
                type="button"
                onClick={handleDriverLogout}
                className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-full text-xs font-bold transition cursor-pointer shrink-0"
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج من تطبيق السائق"
              >
                <LogOut className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Locked Driver Profile Badge */}
          <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 flex-1 min-w-0 bg-[#F2F2F7] px-2.5 py-1 rounded-xl border border-slate-200/80">
              <User className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
              <span className="font-bold text-slate-900 text-xs truncate">
                {activeDriver.name} ({activeDriver.vehicle || 'دراجة نارية'})
              </span>
            </div>

            <div className="text-[11px] font-mono font-bold text-slate-600 shrink-0 bg-[#F2F2F7] px-2.5 py-1 rounded-xl border border-slate-200/80">
              📞 {activeDriver.phone}
            </div>
          </div>
        </header>

        {/* ========================================================================= */}
        {/* 2. iOS SEGMENTED CONTROL: LIST VIEW vs LIVE MAP VIEW */}
        {/* ========================================================================= */}
        <div className="p-3 bg-white/60 border-b border-slate-200/80">
          <div className="bg-[#E5E5EA] p-1 rounded-2xl flex items-center gap-1 shadow-inner">
            <button
              type="button"
              onClick={() => setViewMode('orders')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'orders'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>قائمة الطلبات ({displayedOrders.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('map');
                if (!activeMapOrder && (inTransitOrders[0] || readyOrders[0])) {
                  setActiveMapOrder(inTransitOrders[0] || readyOrders[0]);
                }
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-[#007AFF] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Map className="w-3.5 h-3.5" />
              <span>خريطة التوصيل 🗺️</span>
            </button>
          </div>
        </div>

        {/* Status Toast Alert */}
        {statusToast && (
          <div className="mx-3 mt-3 p-3.5 bg-[#007AFF] text-white rounded-2xl text-xs font-black shadow-lg animate-fadeIn flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="flex-1">{statusToast}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 3. MAIN CONTENT: ORDERS LIST OR MAP VIEW */}
        {/* ========================================================================= */}
        <main className="p-3.5 space-y-3 flex-1 pb-24">
          {viewMode === 'orders' ? (
            <>
              {/* Daily Stats Grid */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs">
                  <span className="text-[10px] text-slate-600 block font-bold mb-0.5">جاهز للتسليم</span>
                  <span className="text-lg font-black text-[#FF9500] font-mono">{readyOrders.length}</span>
                </div>
                <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs">
                  <span className="text-[10px] text-slate-600 block font-bold mb-0.5">مسلّمة اليوم</span>
                  <span className="text-lg font-black text-[#34C759] font-mono">{completedOrders.length}</span>
                </div>
                <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-xs">
                  <span className="text-[10px] text-slate-600 block font-bold mb-0.5">إجمالي التحصيل</span>
                  <span className="text-xs font-black text-slate-900 font-mono block truncate">
                    {totalCollectedToday.toLocaleString('en-US')} {currency}
                  </span>
                </div>
              </div>

              {/* Driver COD Cash Calculator Banner */}
              <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl p-3.5 shadow-md border border-slate-700/60 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <div className="flex items-center gap-1.5">
                    <Banknote className="w-4 h-4 text-emerald-400" />
                    <span>حاسبة المبالغ النقدية المحصلة (Cash-on-Hand 💵)</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white text-cyan-300 border border-slate-700">
                    {completedOrders.length} طلبات مسلمة
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-700/60 text-xs">
                  <div className="bg-white/80 p-2 rounded-xl border border-slate-700">
                    <span className="text-[10px] text-slate-600 block font-bold">إجمالي المحصل اليوم:</span>
                    <span className="font-mono font-black text-amber-300 text-sm">{totalCollectedToday.toLocaleString('en-US')} {currency}</span>
                  </div>

                  <div className="bg-white/80 p-2 rounded-xl border border-slate-700">
                    <span className="text-[10px] text-slate-600 block font-bold">المبلغ بيد السائق حالياً:</span>
                    <span className={`font-mono font-black text-sm ${pendingHandoverCash > 0 ? 'text-amber-400 animate-pulse' : 'text-emerald-400'}`}>
                      {pendingHandoverCash.toLocaleString('en-US')} {currency}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 pt-1">
                  {pendingHandoverCash > 0 ? (
                    <span className="text-amber-300 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>جاهزة للتسليم للكاشير عند العودة للمطعم</span>
                    </span>
                  ) : (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>تم تسليم المبالغ وتصفية الحساب بالكامل مع الكاشير ✅</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Status Filter Pills */}
              <div className="flex items-center gap-1.5 p-1 bg-[#E5E5EA] rounded-2xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveFilter('ready')}
                  className={`flex-1 py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 ${
                    activeFilter === 'ready' 
                      ? 'bg-[#FF9500] text-white font-black shadow-xs' 
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>جاهز</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    activeFilter === 'ready' ? 'bg-white/30 text-white' : 'bg-slate-300 text-slate-700'
                  }`}>
                    {readyOrders.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveFilter('assigned')}
                  className={`flex-1 py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 ${
                    activeFilter === 'assigned' 
                      ? 'bg-[#007AFF] text-white font-black shadow-xs' 
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>جاري توصيلها</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    activeFilter === 'assigned' ? 'bg-white/30 text-white' : 'bg-slate-300 text-slate-700'
                  }`}>
                    {inTransitOrders.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveFilter('completed')}
                  className={`flex-1 py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 ${
                    activeFilter === 'completed' 
                      ? 'bg-[#34C759] text-white font-black shadow-xs' 
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>تم التسليم</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    activeFilter === 'completed' ? 'bg-white/30 text-white' : 'bg-slate-300 text-slate-700'
                  }`}>
                    {completedOrders.length}
                  </span>
                </button>
              </div>

              {/* Orders List Content */}
              {displayedOrders.length === 0 ? (
                <div className="bg-white border border-slate-200/80 rounded-3xl p-7 text-center space-y-3 my-4 shadow-xs">
                  <div className="w-14 h-14 bg-amber-50 text-amber-500 border border-amber-200 rounded-2xl flex items-center justify-center mx-auto text-2xl shadow-xs">
                    📦
                  </div>
                  <h3 className="font-black text-slate-900 text-sm">
                    {activeFilter === 'ready' 
                      ? 'لا توجد طلبات توصيل جاهزة للتسليم حالياً' 
                      : activeFilter === 'assigned'
                      ? 'ليس لديك طلبات جارية قيد التوصيل'
                      : 'لم يتم تسليم أي طلبات اليوم بعد'}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    عندما ينتهي المطبخ من تجهيز أي طلب توصيل، سيظهر هنا فوراً مع تنبيه صوتي وتوجيه الخريطة بلمسة واحدة.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {displayedOrders.map((order) => {
                    const isDelivered = order.status === 'delivered';
                    const isReady = order.status === 'ready';
                    const isAssignedToMe = order.assignedDriver && order.assignedDriver.toLowerCase().trim() === activeDriver.name.toLowerCase().trim();
                    const { custName, custPhone, custAddress, googleMapsUrl, googleMapsDirectionsUrl, googleMapsEmbedUrl } = getCustomerDetails(order);

                    return (
                      <div 
                        key={order.id}
                        className={`bg-white rounded-[24px] border transition-all overflow-hidden shadow-xs hover:shadow-md ${
                          isDelivered 
                            ? 'border-slate-200/80 opacity-80' 
                            : isReady 
                            ? 'border-amber-400 ring-2 ring-amber-400/20' 
                            : 'border-blue-400 ring-2 ring-blue-400/20'
                        }`}
                      >
                        {/* Order Card Header */}
                        <div className="bg-[#F2F2F7] p-3.5 border-b border-slate-200/80 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-slate-900 font-mono">#{order.id}</span>
                            <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                              isDelivered 
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                : isReady
                                ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                            }`}>
                              {isDelivered 
                                ? 'تم التسليم ✅' 
                                : isReady 
                                ? 'جاهز للتسليم 🛵' 
                                : 'جاري التوصيل ⏳'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 text-[11px] text-slate-500 font-mono font-bold">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{order.time || 'الآن'}</span>
                          </div>
                        </div>

                        {/* Customer & Address Details */}
                        <div className="p-4 space-y-3">
                          {/* Customer Box */}
                          <div className="p-3 bg-[#F2F2F7] rounded-2xl border border-slate-200/80 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-black text-xs text-slate-900">
                                👤 {custName}
                              </span>
                              {custPhone ? (
                                <a 
                                  href={`tel:${custPhone}`}
                                  className="px-3 py-1 bg-[#34C759] hover:bg-emerald-600 text-white rounded-xl text-xs font-black flex items-center gap-1 transition shadow-xs"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>اتصال</span>
                                </a>
                              ) : (
                                <span className="text-[10px] text-slate-600">لا يوجد هاتف</span>
                              )}
                            </div>

                            {/* Location line */}
                            <div className="pt-2 border-t border-slate-200/60 flex items-start justify-between gap-2 text-xs">
                              <div className="flex items-start gap-1.5 text-slate-700 min-w-0">
                                <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                                <span className="text-xs leading-snug line-clamp-2 font-bold">{custAddress}</span>
                              </div>
                            </div>

                            {/* Map Action Buttons */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMapOrder(order);
                                  setViewMode('map');
                                }}
                                className="w-full py-2.5 bg-white hover:bg-white text-slate-900 border border-slate-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs active:scale-95"
                              >
                                <Compass className="w-4 h-4 text-[#007AFF]" />
                                <span>معاينة بالخريطة الحية</span>
                              </button>

                              <a 
                                href={googleMapsDirectionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition text-center shadow-md shadow-blue-500/20 active:scale-95"
                              >
                                <Navigation className="w-4 h-4 text-cyan-200 animate-pulse" />
                                <span>🗺️ فتح التوجيه بـ خرائط Google</span>
                              </a>
                            </div>
                          </div>

                          {/* Items summary */}
                          <div className="text-xs bg-[#F2F2F7] p-2.5 rounded-2xl border border-slate-200/60 space-y-1">
                            <span className="text-[10px] text-slate-600 font-bold block">محتويات الطلب:</span>
                            {order.items.map((it, idx) => (
                              <div key={idx} className="flex justify-between items-center text-slate-800 text-[11px] font-bold">
                                <span>{it.name} <strong className="text-amber-600 font-mono">x{it.qty}</strong></span>
                                <span className="font-mono text-slate-500">
                                  {(it.price * it.qty).toLocaleString('en-US')} {currency}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* COD Amount Box */}
                          <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-amber-900 font-black text-xs">
                              <Banknote className="w-4 h-4 text-amber-600" />
                              <span>المطلوب نقداً (COD):</span>
                            </div>
                            <div className="text-base font-black text-amber-700 font-mono">
                              {(order.total || 0).toLocaleString('en-US')} {currency}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          {!isDelivered ? (
                            <div className="pt-1 flex flex-col gap-2">
                              {!isAssignedToMe && (
                                <button
                                  type="button"
                                  onClick={() => handlePickOrder(order.id)}
                                  className="w-full py-3 bg-[#FF9500] hover:bg-amber-600 active:scale-98 text-white font-black text-xs rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                                >
                                  <Bike className="w-4 h-4" />
                                  <span>استلام الطلب وتعيينه لي 🛵</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDeliverOrder(order.id)}
                                className="w-full py-3 bg-[#34C759] hover:bg-emerald-600 active:scale-98 text-white font-black text-xs rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                                <span>تم التسليم وتحصيل المبلغ ({order.total} {currency}) 💵</span>
                              </button>
                            </div>
                          ) : (
                            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-center text-xs font-black text-emerald-800 flex items-center justify-center gap-1.5">
                              <Check className="w-4 h-4 text-emerald-600" />
                              <span>تم التسليم وتحصيل المبلغ بنجاح</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* ========================================================================= */
            /* LIVE INTERACTIVE DELIVERY MAP VIEW */
            /* ========================================================================= */
            <div className="space-y-3.5">
              {/* Order selector strip for map */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-500 font-bold block mr-1">
                  اختر الطلب للتوجه إليه بالخريطة:
                </span>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {[...inTransitOrders, ...readyOrders].map((ord) => {
                    const isSelected = (activeMapOrder?.id === ord.id);
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setActiveMapOrder(ord)}
                        className={`px-3 py-2 rounded-xl text-xs font-black shrink-0 transition flex items-center gap-1.5 cursor-pointer border ${
                          isSelected
                            ? 'bg-[#007AFF] text-white border-blue-500 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:text-slate-900'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>#{ord.id}</span>
                        <span className="text-[10px] font-mono opacity-80">({ord.total} {currency})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeMapOrder ? (
                (() => {
                  const details = getCustomerDetails(activeMapOrder);
                  const isAssignedToMe = activeMapOrder.assignedDriver && activeMapOrder.assignedDriver.toLowerCase().trim() === activeDriver.name.toLowerCase().trim();

                  return (
                    <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-md space-y-3">
                      {/* Active Order Summary Header */}
                      <div className="p-3.5 bg-[#F2F2F7] border-b border-slate-200/80 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-slate-900 font-mono">#{activeMapOrder.id}</span>
                            <span className="text-[10px] bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full font-bold border border-amber-200">
                              {activeMapOrder.status === 'ready' ? 'جاهز للتسليم 🛵' : 'جاري التوصيل ⏳'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-900 font-bold mt-0.5">{details.custName}</p>
                        </div>

                        <a
                          href={details.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 bg-[#007AFF] hover:bg-blue-600 text-white rounded-xl text-xs font-black flex items-center gap-1 shadow-xs transition"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>خرائط Google</span>
                        </a>
                      </div>

                      {/* Map View Frame */}
                      <div className="relative w-full h-72 bg-white rounded-2xl overflow-hidden border border-slate-200 mx-auto">
                        <iframe
                          title={`خريطة موقع العميل #${activeMapOrder.id}`}
                          width="100%"
                          height="100%"
                          style={{ border: 0 }}
                          loading="lazy"
                          allowFullScreen
                          referrerPolicy="no-referrer-when-downgrade"
                          src={details.googleMapsEmbedUrl}
                        />
                        
                        {/* Direct GPS Navigation Overlay Badge */}
                        <div className="absolute bottom-2.5 right-2.5 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200/80 text-[11px] font-bold text-slate-800 flex items-center gap-1.5 shadow-md">
                          <Compass className="w-3.5 h-3.5 text-[#007AFF] animate-spin" />
                          <span>توجيه الموقع مباشر</span>
                        </div>
                      </div>

                      {/* Address and phone strip */}
                      <div className="p-3.5 space-y-3">
                        <div className="p-3 bg-[#F2F2F7] rounded-2xl border border-slate-200/80 text-xs text-slate-800 flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-slate-900 block">عنوان التوصيل:</span>
                            <span className="font-bold">{details.custAddress}</span>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          {details.custPhone && (
                            <a
                              href={`tel:${details.custPhone}`}
                              className="flex-1 py-3 bg-[#34C759] hover:bg-emerald-600 text-white font-black text-xs rounded-2xl flex items-center justify-center gap-1.5 transition shadow-xs"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>اتصال بالعميل</span>
                            </a>
                          )}

                          <a
                            href={details.googleMapsDirectionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs rounded-2xl flex items-center justify-center gap-1.5 transition text-center shadow-md shadow-blue-500/20 active:scale-95"
                          >
                            <Navigation className="w-4 h-4 text-cyan-200 animate-pulse" />
                            <span>🗺️ فتح التوجيه بـ خرائط Google</span>
                          </a>
                        </div>

                        {/* Handover & Delivery Action */}
                        <div className="pt-1">
                          {!isAssignedToMe && (
                            <button
                              type="button"
                              onClick={() => handlePickOrder(activeMapOrder.id)}
                              className="w-full mb-2 py-3 bg-[#FF9500] hover:bg-amber-600 text-white font-black text-xs rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Bike className="w-4 h-4" />
                              <span>استلام هذا الطلب وتعيينه لي 🛵</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeliverOrder(activeMapOrder.id)}
                            className="w-full py-3.5 bg-[#34C759] hover:bg-emerald-600 text-white font-black text-xs rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                            <span>تم التسليم وتحصيل ({activeMapOrder.total} {currency}) 💵</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="bg-white border border-slate-200/80 rounded-3xl p-8 text-center space-y-3 shadow-xs">
                  <div className="w-14 h-14 bg-blue-50 text-[#007AFF] border border-blue-200 rounded-2xl flex items-center justify-center mx-auto text-2xl shadow-xs">
                    🗺️
                  </div>
                  <h3 className="font-black text-slate-900 text-sm">
                    اختر طلباً لعرض خريطة التوجيه والملاحة
                  </h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    حدد أي طلب من القائمة أعلاه ليتم تحميل مسار القيادة الفوري للوصول لبيت الزبون عبر GPS دون الحاجة لإدخال العنوان يدوياً.
                  </p>
                </div>
              )}
            </div>
          )}
        </main>

        {/* ========================================================================= */}
        {/* 4. FIXED BOTTOM NAVIGATION DOCK (STICKY DOCK) */}
        {/* ========================================================================= */}
        <nav className="sticky bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 p-2.5 sm:p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] flex items-center justify-around">
          {/* Tab 1: Orders (الطلبات 📋) */}
          <button
            type="button"
            onClick={() => {
              setViewMode('orders');
              if (activeFilter === 'completed') setActiveFilter('ready');
            }}
            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition cursor-pointer ${
              viewMode === 'orders' && activeFilter !== 'completed'
                ? 'text-[#007AFF] font-black'
                : 'text-slate-600 hover:text-slate-600'
            }`}
          >
            <div className="relative">
              <ListFilter className="w-5 h-5" />
              {(readyOrders.length + inTransitOrders.length) > 0 && (
                <span className="absolute -top-1 -right-2 bg-[#007AFF] text-white rounded-full w-4 h-4 text-[9px] font-black flex items-center justify-center font-mono">
                  {readyOrders.length + inTransitOrders.length}
                </span>
              )}
            </div>
            <span className="text-[11px] font-black">الطلبات 📋</span>
          </button>

          {/* Tab 2: Map (الخريطة 🗺️) */}
          <button
            type="button"
            onClick={() => {
              setViewMode('map');
              if (!activeMapOrder && (inTransitOrders[0] || readyOrders[0])) {
                setActiveMapOrder(inTransitOrders[0] || readyOrders[0]);
              }
            }}
            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition cursor-pointer ${
              viewMode === 'map'
                ? 'text-[#007AFF] font-black'
                : 'text-slate-600 hover:text-slate-600'
            }`}
          >
            <Map className="w-5 h-5" />
            <span className="text-[11px] font-black">الخريطة 🗺️</span>
          </button>

          {/* Tab 3: Completed (المسلّمة 🛵) */}
          <button
            type="button"
            onClick={() => {
              setActiveFilter('completed');
              setViewMode('orders');
            }}
            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition cursor-pointer ${
              viewMode === 'orders' && activeFilter === 'completed'
                ? 'text-[#34C759] font-black'
                : 'text-slate-600 hover:text-slate-600'
            }`}
          >
            <div className="relative">
              <Bike className="w-5 h-5" />
              {completedOrders.length > 0 && (
                <span className="absolute -top-1 -right-2 bg-[#34C759] text-white rounded-full w-4 h-4 text-[9px] font-black flex items-center justify-center font-mono">
                  {completedOrders.length}
                </span>
              )}
            </div>
            <span className="text-[11px] font-black">المسلّمة 🛵</span>
          </button>
        </nav>

      </div>
    </div>
  );
};
