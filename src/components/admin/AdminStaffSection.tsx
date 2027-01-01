import React, { useState, useEffect } from 'react';
import { StaffUser, Driver, SiteSettings, Order, SaaSTenant } from '../../types';
import { 
  Users, Bike, Plus, Pencil, Trash2, ShieldCheck, Key, Phone, 
  X, CheckCircle2, UserCheck, Lock, AlertCircle, Banknote, Check, Eye, EyeOff, Power,
  Copy, ExternalLink, Tv, QrCode
} from 'lucide-react';
import { createDefaultOperationalDriver, createDefaultOperationalStaff } from '../../utils/defaultStaff';
import { getOperationalLinks, slugifyRestaurantName } from '../../utils/operationalLinks';
import { isFeatureEnabled, isStaffRoleEnabledByMaster } from '../../utils/featureAccess';
import { openSafeExternalUrl } from '../../utils/uiFeedback';

interface AdminStaffSectionProps {
  staffUsers: StaffUser[];
  drivers: Driver[];
  orders?: Order[];
  siteSettings: SiteSettings;
  tenant?: SaaSTenant | null;
  slug?: string;
  enabledFeatures?: string[];
  isSuperAdmin?: boolean;
  onShowToast?: (message: string) => void;
  onAddStaffUser?: (user: Omit<StaffUser, 'id'>) => void;
  onUpdateStaffUser?: (user: StaffUser) => void;
  onDeleteStaffUser?: (userId: string) => void;
  onToggleStaffUserStatus?: (userId: string) => void;
  onAddDriver?: (driver: Omit<Driver, 'id'>) => void;
  onUpdateDriver?: (driver: Driver) => void;
  onDeleteDriver?: (driverId: string) => void;
  onSettleDriverCash?: (driverName: string) => void;
}

export const AdminStaffSection: React.FC<AdminStaffSectionProps> = ({
  staffUsers = [],
  drivers = [],
  orders = [],
  siteSettings,
  tenant,
  slug,
  enabledFeatures,
  onShowToast,
  onAddStaffUser,
  onUpdateStaffUser,
  onDeleteStaffUser,
  onToggleStaffUserStatus,
  onAddDriver,
  onUpdateDriver,
  onDeleteDriver,
  onSettleDriverCash,
}) => {
  const effectiveFeatures = enabledFeatures ?? tenant?.enabledFeatures ?? siteSettings.enabledFeatures;
  const canonicalSlug = slug || tenant?.slug || siteSettings.slug || slugifyRestaurantName(siteSettings.brandName);
  const customDomain = tenant?.customDomain || siteSettings.customDomain;
  const screenLinks = getOperationalLinks(canonicalSlug, customDomain);
  const isDriverEnabled = isFeatureEnabled(effectiveFeatures, 'driver');
  const isDeliveryEnabled = isFeatureEnabled(effectiveFeatures, 'delivery');
  const isQueueEnabled = isFeatureEnabled(effectiveFeatures, 'queue');
  const isQrMenuEnabled = isFeatureEnabled(effectiveFeatures, 'qr-menu');

  const visibleStaffUsers = staffUsers.filter((u) => isStaffRoleEnabledByMaster(effectiveFeatures, u.role));
  const enabledRoleOptions = (
    [
      { value: 'cashier', label: 'كاشير ومحاسب (شاشة نقطة البيع)' },
      { value: 'waiter', label: 'نادل صالة (شاشة الويتر والطلبات)' },
      { value: 'kitchen', label: 'شيف مطبخ (شاشة تحضير الطلبات)' },
      { value: 'delivery', label: 'مسؤول توصيل (شاشة الدليفري)' },
      { value: 'admin', label: 'مدير فرع (لوحة التحكم)' },
    ] as const
  ).filter((opt) => isStaffRoleEnabledByMaster(effectiveFeatures, opt.value));

  const getRoleScreenInfo = (role: string): { label: string; shortRole: string; url: string } => {
    switch (role) {
      case 'cashier':
        return { label: 'شاشة الكاشير', shortRole: 'كاشير ومحاسب', url: screenLinks.pos };
      case 'waiter':
        return { label: 'تابلت النادل', shortRole: 'نادل صالة', url: screenLinks.waiter };
      case 'kitchen':
        return { label: 'شاشة المطبخ', shortRole: 'شيف مطبخ', url: screenLinks.kds };
      case 'delivery':
        return { label: 'شاشة التوصيل والمتابعة', shortRole: 'مسؤول توصيل', url: screenLinks.delivery };
      case 'admin':
      default:
        return { label: 'لوحة المدير', shortRole: 'مدير النظام', url: screenLinks.admin };
    }
  };

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyText = (text: string, id: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    if (onShowToast) {
      onShowToast(`تم نسخ ${label}`);
    }
  };

  const [activeTab, setActiveTab] = useState<'staff' | 'drivers' | 'audit'>('staff');
  useEffect(() => {
    if (activeTab === 'drivers' && !isDriverEnabled) {
      setActiveTab('staff');
    }
  }, [activeTab, isDriverEnabled]);
  const [auditLogs, setAuditLogs] = useState<any[]>(() => {
    try {
      const raw = localStorage.getItem('saas_audit_logs_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleRefreshAuditLogs = () => {
    try {
      const raw = localStorage.getItem('saas_audit_logs_v1');
      setAuditLogs(raw ? JSON.parse(raw) : []);
    } catch {
      setAuditLogs([]);
    }
  };

  const handleClearAuditLogs = () => {
    localStorage.removeItem('saas_audit_logs_v1');
    setAuditLogs([]);
  };

  // Staff Modal State
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffActive, setStaffActive] = useState(true);
  const [staffRole, setStaffRole] = useState<'admin' | 'cashier' | 'waiter' | 'kitchen' | 'delivery'>('cashier');
  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>({});

  const toggleRevealPin = (id: string) => {
    setRevealedPinIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleActive = (user: StaffUser) => {
    if (onToggleStaffUserStatus) {
      onToggleStaffUserStatus(user.id);
    } else if (onUpdateStaffUser) {
      onUpdateStaffUser({ ...user, active: !user.active });
    }
  };

  const getExistingPins = (): string[] => [
    ...staffUsers.map((u) => u.pin || u.password || ''),
    ...drivers.map((d) => d.pin || d.password || ''),
  ].filter(Boolean);

  const handleSeedDefaultDriver = () => {
    if (!onAddDriver || !isDriverEnabled) return;
    onAddDriver(createDefaultOperationalDriver(getExistingPins()));
  };

  const handleSeedDefaultStaff = () => {
    if (!onAddStaffUser) return;
    const defaults = createDefaultOperationalStaff().filter((member) =>
      isStaffRoleEnabledByMaster(effectiveFeatures, member.role)
    );
    defaults.forEach(({ id: _id, ...rest }) => {
      onAddStaffUser(rest);
    });
    if (isDriverEnabled && drivers.length === 0 && onAddDriver) {
      const usedPins = [...getExistingPins(), ...defaults.map((d) => d.pin || '')].filter(Boolean);
      onAddDriver(createDefaultOperationalDriver(usedPins));
    }
  };

  // Driver Modal State
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
  const [editingDriverId, setEditingDriverId] = useState<number | null>(null);
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverVehicle, setDriverVehicle] = useState('دباب / دراجة نارية 🏍️');
  const [driverStatus, setDriverStatus] = useState<'نشط ومتاح' | 'مشغول بالتوصيل' | 'غير متاح'>('نشط ومتاح');
  const [driverUsername, setDriverUsername] = useState('');
  const [driverPin, setDriverPin] = useState('');

  const getDriverCodStats = (driverName: string) => {
    if (!orders || orders.length === 0) return { deliveredCount: 0, cashOnHand: 0, pendingOrdersCount: 0 };
    const dNorm = driverName.toLowerCase().trim();
    const driverDeliveredOrders = orders.filter(o => {
      if (o.type !== 'توصيل' || o.status !== 'delivered') return false;
      const assignedNorm = (o.assignedDriver || o.deliveredByDriverName || '').toLowerCase().trim();
      return assignedNorm === dNorm;
    });

    const deliveredCount = driverDeliveredOrders.length;
    const pendingCashOrders = driverDeliveredOrders.filter(o => !o.cashierHandoverConfirmed);
    const cashOnHand = pendingCashOrders.reduce((sum, o) => sum + (o.total || 0), 0);

    return { deliveredCount, cashOnHand, pendingOrdersCount: pendingCashOrders.length };
  };

  const handleOpenStaffModal = (user?: StaffUser) => {
    if (user) {
      setEditingStaffId(user.id);
      setStaffName(user.name);
      setStaffUsername(user.username);
      setStaffPassword('');
      setStaffActive(user.active !== false);
      setStaffRole(user.role);
    } else {
      setEditingStaffId(null);
      setStaffName('');
      setStaffUsername('');
      setStaffPassword('');
      setStaffActive(true);
      const firstAllowed = enabledRoleOptions[0]?.value || 'admin';
      setStaffRole(firstAllowed);
    }
    setIsStaffModalOpen(true);
  };

  const handleSaveStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffUsername.trim()) return;

    const allowedViewsMap: Record<string, string[]> = {
      admin: ['admin', 'pos', 'kds', 'waiter', 'delivery'],
      cashier: ['pos'],
      waiter: ['waiter'],
      kitchen: ['kds'],
      delivery: ['delivery'],
    };

    const cleanSecret = staffPassword.trim();
    if (!editingStaffId && !cleanSecret) {
      onShowToast?.('لا يسمح بإنشاء موظف بكلمة مرور فارغة.');
      return;
    }

    const data: Omit<StaffUser, 'id'> = {
      name: staffName.trim(),
      username: staffUsername.trim().toLowerCase(),
      ...(cleanSecret ? { pin: /^\d{4,6}$/.test(cleanSecret) ? cleanSecret : undefined, password: cleanSecret } : {}),
      role: staffRole,
      active: editingStaffId ? staffActive : true,
      allowedViews: allowedViewsMap[staffRole] || ['pos'],
    };

    if (editingStaffId && onUpdateStaffUser) {
      onUpdateStaffUser({
        ...data,
        id: editingStaffId,
      });
    } else if (onAddStaffUser) {
      onAddStaffUser(data);
    }

    setIsStaffModalOpen(false);
  };

  const handleOpenDriverModal = (driver?: Driver) => {
    if (driver) {
      setEditingDriverId(driver.id);
      setDriverName(driver.name);
      setDriverPhone(driver.phone);
      setDriverVehicle(driver.vehicle || 'دباب / دراجة نارية 🏍️');
      setDriverStatus(driver.status || 'نشط ومتاح');
      setDriverUsername(driver.username || `driver${driver.id}`);
      setDriverPin(driver.pin || driver.password || '');
    } else {
      setEditingDriverId(null);
      setDriverName('');
      setDriverPhone('');
      setDriverVehicle('دباب / دراجة نارية 🏍️');
      setDriverStatus('نشط ومتاح');
      setDriverUsername(`driver${drivers.length + 1}`);
      setDriverPin('');
    }
    setIsDriverModalOpen(true);
  };

  const handleSaveDriverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverName.trim()) return;

    const cleanPin = driverPin.trim();
    if (!cleanPin) {
      onShowToast?.('لا يسمح بحفظ سائق بدون رمز دخول أو كلمة مرور.');
      return;
    }
    const data: Omit<Driver, 'id'> = {
      name: driverName.trim(),
      phone: driverPhone.trim(),
      vehicle: driverVehicle,
      status: driverStatus,
      username: driverUsername.trim() || `driver${Date.now()}`,
      pin: cleanPin,
      password: cleanPin,
    };

    if (editingDriverId !== null && onUpdateDriver) {
      const existing = drivers.find(d => d.id === editingDriverId);
      onUpdateDriver({
        ...data,
        id: editingDriverId,
        deliveredOrdersCount: existing?.deliveredOrdersCount || 0,
      });
    } else if (onAddDriver) {
      onAddDriver(data);
    }

    setIsDriverModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      
      {/* Sub-Tab Navigation Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Users className="w-6 h-6 text-indigo-600" />
              <span>إدارة الفريق، الموظفين، وسائقي التوصيل ({visibleStaffUsers.length + (isDriverEnabled ? drivers.length : 0)} أعضاء)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              إدارة الموظفين ورموز الدخول وروابط الشاشات التشغيلية المباشرة المفعّلة لمطعمك.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'staff' ? (
              <button
                onClick={() => handleOpenStaffModal()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-4 py-2.5 rounded-2xl transition shadow-md shadow-indigo-200 flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة موظف جديد 👤</span>
              </button>
            ) : activeTab === 'drivers' && isDriverEnabled ? (
              <button
                onClick={() => handleOpenDriverModal()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-4 py-2.5 rounded-2xl transition shadow-md shadow-indigo-200 flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة سائق جديد</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Compact Public Display Screens Card (Queue TV & QR Menu — only when enabled by Master) */}
        {(isQueueEnabled || isQrMenuEnabled) && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tv className="w-4 h-4 text-[#5A2D82]" />
                <h3 className="text-xs font-black text-slate-900">الشاشات العامة الجاهزة</h3>
              </div>
              <span className="text-[11px] font-bold text-slate-500">
                روابط مباشرة جاهزة للفتح والمشاركة بدون حساب موظف
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {isQrMenuEnabled && (
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">منيو الزبائن المباشر</div>
                      <div className="text-[10px] text-slate-500 font-mono truncate">
                        <bdi dir="ltr">{screenLinks.qrMenu}</bdi>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyText(screenLinks.qrMenu, 'shared_qr', 'رابط منيو الزبائن')}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      {copiedId === 'shared_qr' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === 'shared_qr' ? 'نُسخ' : 'نسخ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSafeExternalUrl(screenLinks.qrMenu)}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح</span>
                    </button>
                  </div>
                </div>
              )}
              {isQueueEnabled && (
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#5A2D82] text-amber-300 flex items-center justify-center shrink-0">
                      <Tv className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900">شاشة عرض الدور والانتظار</div>
                      <div className="text-[10px] text-slate-500 font-mono truncate">
                        <bdi dir="ltr">{screenLinks.queue}</bdi>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyText(screenLinks.queue, 'shared_queue', 'رابط شاشة الانتظار')}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      {copiedId === 'shared_queue' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === 'shared_queue' ? 'نُسخ' : 'نسخ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSafeExternalUrl(screenLinks.queue)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab Toggle Buttons */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100/80 rounded-2xl w-fit">
          <button
            onClick={() => setActiveTab('staff')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'staff'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>طاقم العمل والشاشات ({visibleStaffUsers.length})</span>
          </button>

          {isDriverEnabled && (
            <button
              onClick={() => setActiveTab('drivers')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer ${
                activeTab === 'drivers'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bike className="w-4 h-4" />
              <span>كباتن التوصيل والدليفري ({drivers.length})</span>
            </button>
          )}

          <button
            onClick={() => {
              setActiveTab('audit');
              handleRefreshAuditLogs();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-white text-amber-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Key className="w-4 h-4" />
            <span>سجل الدخول والأمان 🛡️ ({auditLogs.length})</span>
          </button>
        </div>

        {/* TAB 3: LOGIN & SECURITY AUDIT TRAIL */}
        {activeTab === 'audit' && (
          <div className="space-y-3">
            <div className="flex justify-between items-center bg-white p-3 rounded-2xl border border-slate-200">
              <div className="text-xs text-slate-600 font-bold">
                سجل محاولات الدخول عبر الروابط المباشرة وبوابة الحماية للموظفين (Audit Log)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshAuditLogs}
                  className="bg-white hover:bg-white text-slate-700 font-bold px-3 py-1.5 rounded-xl text-xs border transition cursor-pointer"
                >
                  🔄 تحديث السجل
                </button>
                {auditLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAuditLogs}
                    className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold px-3 py-1.5 rounded-xl text-xs border border-indigo-200 transition cursor-pointer"
                  >
                    🗑️ مسح السجل
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-white text-slate-700 font-black border-b border-slate-200">
                  <tr>
                    <th className="p-3">الحالة</th>
                    <th className="p-3">المستخدم / الهوية</th>
                    <th className="p-3">الشاشة المستهدفة</th>
                    <th className="p-3">طريقة الدخول</th>
                    <th className="p-3">وقت المحاولة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-600">
                        لا توجد سجلات دخول مسجلة حالياً.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log: any, idx: number) => {
                      const isSuccess = log.success === true;
                      return (
                        <tr key={log.id || idx} className="hover:bg-white/80 transition">
                          <td className="p-3">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                              isSuccess ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'
                            }`}>
                              {isSuccess ? 'دخول ناجح ✅' : 'محاولة مرفوضة ❌'}
                            </span>
                          </td>
                          <td className="p-3 font-extrabold text-slate-900">
                            {log.username || 'محاولة بالرمز السري PIN'}
                          </td>
                          <td className="p-3">
                            <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md font-mono text-[11px]">
                              {log.targetRole || 'غير محدد'}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600">
                            {log.mode === 'pin' ? 'رمز PIN السريع' : 'اسم مستخدم وكلمة مرور'}
                          </td>
                          <td className="p-3 font-mono text-slate-500 text-[11px]">
                            {log.timestamp ? new Date(log.timestamp).toLocaleString('en-US') : '-'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {activeTab === 'staff' && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50/90 text-slate-600 font-black border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">الموظف</th>
                  <th className="py-3 px-3 whitespace-nowrap">الدور</th>
                  <th className="py-3 px-3 whitespace-nowrap text-center">الحالة</th>
                  <th className="py-3 px-3 whitespace-nowrap text-center">الرمز</th>
                  <th className="py-3 px-3 whitespace-nowrap text-center">الشاشة</th>
                  <th className="py-3 px-4 whitespace-nowrap text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white font-bold">
                {visibleStaffUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-600">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <span>لا يوجد موظفون مفعّلون مسجلون حالياً.</span>
                        {onAddStaffUser && enabledRoleOptions.length > 0 && (
                          <button
                            type="button"
                            onClick={handleSeedDefaultStaff}
                            className="bg-[#5A2D82] hover:bg-[#4A226D] text-white font-black text-xs px-4 py-2.5 rounded-2xl transition shadow-sm flex items-center gap-2 cursor-pointer"
                          >
                            <Users className="w-4 h-4" />
                            <span>تفعيل موظفي الشاشات المتاحة ({enabledRoleOptions.length})</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  visibleStaffUsers.map((user) => {
                    const roleLabels: Record<string, { label: string; bg: string; text: string }> = {
                      admin: { label: 'مدير النظام', bg: 'bg-purple-50 border border-purple-200', text: 'text-purple-800' },
                      cashier: { label: 'كاشير', bg: 'bg-indigo-50 border border-indigo-200', text: 'text-indigo-700' },
                      waiter: { label: 'نادل صالة', bg: 'bg-emerald-50 border border-emerald-200', text: 'text-emerald-700' },
                      kitchen: { label: 'شيف مطبخ', bg: 'bg-amber-50 border border-amber-200', text: 'text-amber-800' },
                      delivery: { label: 'مسؤول توصيل', bg: 'bg-sky-50 border border-sky-200', text: 'text-sky-700' },
                    };
                    const screenInfo = getRoleScreenInfo(user.role);
                    const roleInfo = roleLabels[user.role] || { label: screenInfo.shortRole, bg: 'bg-slate-50 border border-slate-200', text: 'text-slate-700' };
                    const isActive = user.active !== false;
                    const secretVal = user.pin || user.password || '';
                    const isRevealed = Boolean(revealedPinIds[user.id]);
                    const credentialsBundle = `${screenInfo.label} - ${user.name}\nالرابط: ${screenInfo.url}\nالمستخدم: ${user.username}${secretVal ? `\nرمز الدخول (PIN): ${secretVal}` : ''}`;

                    return (
                      <tr key={user.id} className={`transition ${isActive ? 'hover:bg-slate-50/70' : 'bg-slate-50/50 opacity-75'}`}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#5A2D82] border border-indigo-100 flex items-center justify-center font-black shrink-0">
                              {user.name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-extrabold text-slate-900 whitespace-nowrap">{user.name}</div>
                              <div className="text-[11px] text-slate-400 font-mono font-normal">
                                <bdi dir="ltr">@{user.username}</bdi>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${roleInfo.bg} ${roleInfo.text}`}>
                            {roleInfo.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                            {isActive ? 'نشط' : 'موقوف'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-black text-[#5A2D82] whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            <bdi dir="ltr" className="tracking-widest text-[11px]">
                              {isRevealed && secretVal ? secretVal : '••••'}
                            </bdi>
                            {secretVal && (
                              <button
                                type="button"
                                onClick={() => toggleRevealPin(user.id)}
                                aria-label={isRevealed ? 'إخفاء رمز الدخول' : 'إظهار رمز الدخول'}
                                title={isRevealed ? 'إخفاء الرمز' : 'إظهار الرمز'}
                                className="p-0.5 text-slate-400 hover:text-[#5A2D82] rounded transition cursor-pointer"
                              >
                                {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openSafeExternalUrl(screenInfo.url)}
                              title={`فتح ${screenInfo.label}`}
                              aria-label={`فتح ${screenInfo.label}`}
                              className="w-8 h-8 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white inline-flex items-center justify-center cursor-pointer transition shadow-xs"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(screenInfo.url, `url_${user.id}`, `رابط ${screenInfo.label}`)}
                              title={`نسخ رابط ${screenInfo.label}`}
                              aria-label={`نسخ رابط ${screenInfo.label}`}
                              className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 inline-flex items-center justify-center cursor-pointer transition"
                            >
                              {copiedId === `url_${user.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(credentialsBundle, `cred_${user.id}`, `بيانات دخول ${user.name}`)}
                              title="نسخ الرابط + المستخدم + رمز PIN"
                              aria-label="نسخ الرابط مع رمز الدخول"
                              className="w-8 h-8 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 inline-flex items-center justify-center cursor-pointer transition"
                            >
                              {copiedId === `cred_${user.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Key className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(user)}
                              title={isActive ? 'إيقاف الحساب مؤقتاً' : 'إعادة تفعيل الحساب'}
                              aria-label={isActive ? 'إيقاف الحساب مؤقتاً' : 'إعادة تفعيل الحساب'}
                              className={`w-8 h-8 rounded-xl inline-flex items-center justify-center transition cursor-pointer border ${
                                isActive
                                  ? 'bg-amber-50 text-amber-700 hover:bg-amber-100 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenStaffModal(user)}
                              title="تعديل بيانات الموظف"
                              aria-label="تعديل بيانات الموظف"
                              className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 inline-flex items-center justify-center transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteStaffUser && onDeleteStaffUser(user.id)}
                              title="حذف الموظف"
                              aria-label="حذف الموظف"
                              className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-100 inline-flex items-center justify-center transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: DRIVERS */}
        {activeTab === 'drivers' && isDriverEnabled && (
          <div className="space-y-3">
            {isDeliveryEnabled && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border border-[#5A2D82]/20 bg-[#5A2D82]/[0.04]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#5A2D82] text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900">لوحة متابعة السائقين والخريطة الحية (للمدير)</div>
                    <div className="text-[11px] text-slate-500">
                      لمشاهدة مواقع السائقين وتوزيع الطلبات وتصفية التحصيل. أما أيقونة «تطبيق السائق» بالجدول فهي لهاتف السائق.
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText(screenLinks.delivery, 'mgr_delivery_link', 'رابط لوحة متابعة السائقين')}
                    title="نسخ رابط لوحة متابعة السائقين"
                    aria-label="نسخ رابط لوحة متابعة السائقين"
                    className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 inline-flex items-center justify-center cursor-pointer transition"
                  >
                    {copiedId === 'mgr_delivery_link' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openSafeExternalUrl(screenLinks.delivery)}
                    className="px-3.5 h-8 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>فتح لوحة المتابعة</span>
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50/90 text-slate-600 font-black border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 whitespace-nowrap">السائق</th>
                    <th className="py-3 px-3 whitespace-nowrap text-center">الحالة</th>
                    <th className="py-3 px-3 whitespace-nowrap text-center">الطلبات / التحصيل</th>
                    <th className="py-3 px-3 whitespace-nowrap text-center">الرمز</th>
                    <th className="py-3 px-3 whitespace-nowrap text-center">تطبيق السائق</th>
                    <th className="py-3 px-4 whitespace-nowrap text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white font-bold">
                {drivers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-600">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <span>لا يوجد كباتن توصيل مسجلون حتى الآن.</span>
                        {onAddDriver && (
                          <button
                            type="button"
                            onClick={handleSeedDefaultDriver}
                            className="bg-[#5A2D82] hover:bg-[#4A226D] text-white font-black text-xs px-4 py-2.5 rounded-2xl transition shadow-sm flex items-center gap-2 cursor-pointer"
                          >
                            <Bike className="w-4 h-4" />
                            <span>تفعيل سائق افتراضي جاهز</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  drivers.map((driver) => {
                    const statusBadges: Record<string, { label: string; bg: string; text: string }> = {
                      'نشط ومتاح': { label: 'متاح', bg: 'bg-emerald-50 border border-emerald-200', text: 'text-emerald-700' },
                      'مشغول بالتوصيل': { label: 'مشغول', bg: 'bg-amber-50 border border-amber-200', text: 'text-amber-800' },
                      'غير متاح': { label: 'خارج الخدمة', bg: 'bg-slate-100 border border-slate-200', text: 'text-slate-600' },
                    };
                    const statusInfo = statusBadges[driver.status || 'نشط ومتاح'] || { label: driver.status || 'متاح', bg: 'bg-slate-50 border border-slate-200', text: 'text-slate-700' };
                    const { deliveredCount, cashOnHand } = getDriverCodStats(driver.name);
                    const driverPinCode = driver.pin || driver.password || '';
                    const driverRevealKey = `driver_${driver.id}`;
                    const isDriverPinRevealed = Boolean(revealedPinIds[driverRevealKey]);
                    const driverAppUrl = `${screenLinks.driver}${screenLinks.driver.includes('?') ? '&' : '?'}driverId=${driver.id}`;
                    const driverBundle = `تطبيق السائق المتنقل - ${driver.name}\nالرابط: ${driverAppUrl}${driver.username ? `\nالمستخدم: ${driver.username}` : ''}${driverPinCode ? `\nرمز الدخول (PIN): ${driverPinCode}` : ''}`;

                    return (
                      <tr key={driver.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#5A2D82] border border-indigo-100 flex items-center justify-center shrink-0">
                              <Bike className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-extrabold text-slate-900 whitespace-nowrap">{driver.name}</div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 font-normal mt-0.5">
                                {driver.username && (
                                  <span className="font-mono"><bdi dir="ltr">@{driver.username}</bdi></span>
                                )}
                                {driver.phone && (
                                  <>
                                    <span>•</span>
                                    <span className="font-mono"><bdi dir="ltr">{driver.phone}</bdi></span>
                                  </>
                                )}
                                {driver.vehicle && (
                                  <>
                                    <span>•</span>
                                    <span className="whitespace-nowrap">{driver.vehicle.replace(/\s*[🏍️🚗🚲]/g, '').trim()}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${statusInfo.bg} ${statusInfo.text}`}>
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span className="text-[11px] font-black text-slate-700">
                              <bdi dir="ltr">{deliveredCount || driver.deliveredOrdersCount || 0}</bdi> طلب
                            </span>
                            <span className={`px-2 py-0.5 rounded-lg border font-mono text-[10px] font-black ${
                              cashOnHand > 0
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}>
                              <bdi dir="ltr">{cashOnHand.toLocaleString('en-US')} {siteSettings.currency || '₺'}</bdi>
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-black text-[#5A2D82] whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                            <bdi dir="ltr" className="tracking-widest text-[11px]">
                              {isDriverPinRevealed && driverPinCode ? driverPinCode : '••••'}
                            </bdi>
                            {driverPinCode && (
                              <button
                                type="button"
                                onClick={() => toggleRevealPin(driverRevealKey)}
                                aria-label={isDriverPinRevealed ? 'إخفاء رمز السائق' : 'إظهار رمز السائق'}
                                title={isDriverPinRevealed ? 'إخفاء الرمز' : 'إظهار الرمز'}
                                className="p-0.5 text-slate-400 hover:text-[#5A2D82] rounded transition cursor-pointer"
                              >
                                {isDriverPinRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openSafeExternalUrl(driverAppUrl)}
                              title="فتح تطبيق السائق المتنقل"
                              aria-label="فتح تطبيق السائق المتنقل"
                              className="w-8 h-8 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white inline-flex items-center justify-center cursor-pointer transition shadow-xs"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(driverAppUrl, `drv_${driver.id}`, `رابط تطبيق السائق ${driver.name}`)}
                              title="نسخ رابط تطبيق السائق"
                              aria-label="نسخ رابط تطبيق السائق"
                              className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 inline-flex items-center justify-center cursor-pointer transition"
                            >
                              {copiedId === `drv_${driver.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(driverBundle, `drv_cred_${driver.id}`, `بيانات دخول ${driver.name}`)}
                              title="نسخ الرابط + المستخدم + رمز PIN"
                              aria-label="نسخ الرابط مع رمز الدخول"
                              className="w-8 h-8 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 inline-flex items-center justify-center cursor-pointer transition"
                            >
                              {copiedId === `drv_cred_${driver.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Key className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            {cashOnHand > 0 ? (
                              <button
                                type="button"
                                onClick={() => onSettleDriverCash && onSettleDriverCash(driver.name)}
                                className="w-8 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center transition cursor-pointer shadow-xs"
                                title="تصفية وتسلّم المبالغ النقدية من السائق"
                                aria-label="تصفية المبالغ النقدية"
                              >
                                <Banknote className="w-4 h-4" />
                              </button>
                            ) : (
                              <span
                                className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 inline-flex items-center justify-center"
                                title="الحساب مصفّى"
                                aria-label="الحساب مصفّى"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenDriverModal(driver)}
                              className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 inline-flex items-center justify-center transition cursor-pointer"
                              title="تعديل بيانات السائق"
                              aria-label="تعديل بيانات السائق"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDriver && onDeleteDriver(String(driver.id))}
                              className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-100 inline-flex items-center justify-center transition cursor-pointer"
                              title="حذف السائق"
                              aria-label="حذف السائق"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* 🛡️ Staff Member Modal */}
      {isStaffModalOpen && (
        <div className="fixed inset-0 z-50 bg-white/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4 animate-scaleUp dir-rtl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                <span>{editingStaffId ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد للطاقم'}</span>
              </h3>
              <button 
                onClick={() => setIsStaffModalOpen(false)}
                className="text-slate-600 hover:text-slate-600 p-1.5 rounded-xl hover:bg-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStaffSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">اسم الموظف الكامل *</label>
                <input 
                  type="text"
                  required
                  placeholder="مثال: أحمد مصطفى"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسم الدخول (Username) *</label>
                  <input 
                    type="text"
                    required
                    placeholder="ahmed_pos"
                    value={staffUsername}
                    onChange={(e) => setStaffUsername(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono text-[11px] focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {editingStaffId ? 'كلمة المرور الجديدة (اتركها فارغة للإبقاء على الحالية)' : 'رمز PIN / كلمة المرور *'}
                  </label>
                  <input 
                    type="password"
                    required={!editingStaffId}
                    dir="ltr"
                    placeholder={editingStaffId ? '••••••••' : 'أدخل كلمة مرور قوية'}
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono font-black text-base sm:text-xs text-indigo-600 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">الدور والصلاحية *</label>
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as any)}
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-800 outline-none"
                >
                  {enabledRoleOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsStaffModalOpen(false)}
                  className="w-1/3 bg-white hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="w-2/3 bg-indigo-600 hover:bg-indigo-700 text-white font-black py-2.5 rounded-xl transition shadow-md cursor-pointer"
                >
                  حفظ بيانات الموظف 💾
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 🛵 Driver Modal */}
      {isDriverModalOpen && (
        <div className="fixed inset-0 z-50 bg-white/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4 animate-scaleUp dir-rtl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                <Bike className="w-5 h-5 text-indigo-600" />
                <span>{editingDriverId !== null ? 'تعديل بيانات كابتن التوصيل' : 'إضافة كابتن توصيل جديد'}</span>
              </h3>
              <button 
                onClick={() => setIsDriverModalOpen(false)}
                className="text-slate-600 hover:text-slate-600 p-1.5 rounded-xl hover:bg-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDriverSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">اسم السائق الكامل *</label>
                <input 
                  type="text"
                  required
                  placeholder="مثال: يوسف الكابتن"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسم الدخول (Username)</label>
                  <input 
                    type="text"
                    placeholder="مثال: driver1"
                    value={driverUsername}
                    onChange={(e) => setDriverUsername(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-indigo-800 mb-1">رمز الـ PIN / كلمة السر 🔑</label>
                  <input 
                    type="password"
                    required
                    dir="ltr"
                    placeholder="أدخل رمز دخول خاصاً"
                    value={driverPin}
                    onChange={(e) => setDriverPin(e.target.value)}
                    className="w-full bg-indigo-50/70 border border-indigo-300 text-indigo-900 font-mono font-black text-sm rounded-xl px-3.5 py-2 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">رقم الهاتف للتواصل وتتبع الطلبات (اختياري)</label>
                <input 
                  type="tel"
                  dir="ltr"
                  placeholder="+90 555 123 4567"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 font-mono text-[11px] focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">وسيلة النقل</label>
                  <select
                    value={driverVehicle}
                    onChange={(e) => setDriverVehicle(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-800 outline-none"
                  >
                    <option value="دباب / دراجة نارية 🏍️">دباب / دراجة نارية 🏍️</option>
                    <option value="سيارة توصيل 🚗">سيارة توصيل 🚗</option>
                    <option value="دراجة هوائية 🚲">دراجة هوائية 🚲</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">حالة التوفر</label>
                  <select
                    value={driverStatus}
                    onChange={(e) => setDriverStatus(e.target.value as any)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-800 outline-none"
                  >
                    <option value="نشط ومتاح">متاح للطلبات ✅</option>
                    <option value="مشغول بالتوصيل">مشغول بتوصيل 🛵</option>
                    <option value="غير متاح">خارج الخدمة ❌</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsDriverModalOpen(false)}
                  className="w-1/3 bg-white hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="w-2/3 bg-indigo-600 hover:bg-indigo-700 text-white font-black py-2.5 rounded-xl transition shadow-md cursor-pointer"
                >
                  حفظ بيانات السائق 🛵
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
