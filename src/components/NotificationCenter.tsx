import React, { useState, useRef, useEffect } from 'react';
import { 
  Bell, Check, CheckCheck, MessageSquare, ShieldCheck, ExternalLink, 
  Clock, X, Sparkles, Store, CheckCircle2, Trash2, Filter, Globe,
  CreditCard, Package, ArrowUpRight, Zap, RefreshCw, Send, AlertCircle
} from 'lucide-react';
import { SystemNotification, SaaSTenant, SiteSettings } from '../types';
import { soundEngine } from '../lib/soundEffects';
import { sendNotificationToOwner } from '../lib/notificationService';

interface NotificationCenterProps {
  notifications: SystemNotification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onClearNotification: (id: string) => void;
  onApproveTenant?: (tenantId: number) => void;
  onActivateDomain?: (tenantId: number, domain: string) => void;
  onUpgradeTenantPlan?: (tenantId: number, plan: 'basic' | 'plus' | 'pro' | 'enterprise') => void;
  onQuickAction?: (actionType: string, payload: any) => void;
  tenants?: SaaSTenant[];
  currentTenantId?: number;
  currentTenantSlug?: string;
  isSuperAdmin?: boolean;
  isDark?: boolean;
  triggerClassName?: string;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  notifications = [],
  onMarkAsRead,
  onMarkAllAsRead,
  onClearNotification,
  onApproveTenant,
  onActivateDomain,
  onUpgradeTenantPlan,
  onQuickAction,
  tenants = [],
  currentTenantId,
  currentTenantSlug,
  isSuperAdmin = false,
  isDark = false,
  triggerClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'requests' | 'activations' | 'system'>('all');
  const [actionProcessingId, setActionProcessingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 🔍 Two-Way Notification Filter:
  // - Super Admin sees all restaurant requests, activations, upgrades, domain requests
  // - Restaurant Owner sees only notifications targeted to their tenant, or general broadcasts
  const roleFilteredNotifications = notifications.filter((notif) => {
    if (isSuperAdmin) {
      // Super Admin receives all owner requests, broadcasts, or notifications for super_admin
      return notif.targetRole === 'super_admin' || !notif.targetRole || notif.targetRole === 'all' || notif.type === 'upgrade_request' || notif.type === 'domain_activation' || notif.type === 'activation_request' || notif.type === 'service_request' || notif.type === 'addon_order';
    } else {
      // Restaurant Owner receives notifications matching their tenant ID, tenant slug, owner role, or broadcast
      if (notif.targetRole === 'super_admin' && notif.type !== 'system') return false;
      if (notif.targetRole === 'all' || notif.type === 'broadcast') return true;
      if (currentTenantId && notif.targetTenantId === currentTenantId) return true;
      if (currentTenantId && notif.tenantId === currentTenantId && (notif.type === 'domain_approved' || notif.type === 'plan_renewed' || notif.type === 'system')) return true;
      if (currentTenantSlug && notif.targetTenantSlug === currentTenantSlug) return true;
      return notif.targetRole === 'owner';
    }
  });

  const unreadCount = roleFilteredNotifications.filter(n => !n.read).length;

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredNotifications = roleFilteredNotifications.filter(n => {
    if (activeFilter === 'requests') {
      return n.type === 'upgrade_request' || n.type === 'domain_activation' || n.type === 'addon_order' || n.type === 'service_request';
    }
    if (activeFilter === 'activations') {
      return n.type === 'activation_request' || n.type === 'registration' || n.type === 'domain_approved' || n.type === 'plan_renewed';
    }
    if (activeFilter === 'system') {
      return n.type === 'broadcast' || n.type === 'system' || n.type === 'whatsapp_message';
    }
    return true;
  });

  const getWhatsAppLink = (phone?: string, text?: string) => {
    const cleanPhone = (phone || '905551234567').replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(text || 'مرحباً، تم استلام طلبكم في منظومة Menu Pro وجاري المتابعة والتجهيز معكم.');
    return `https://wa.me/${cleanPhone}?text=${msg}`;
  };

  const getCategoryMeta = (type: SystemNotification['type']) => {
    switch (type) {
      case 'upgrade_request':
        return {
          icon: CreditCard,
          label: 'طلب ترقية باقة',
          bg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
        };
      case 'domain_activation':
        return {
          icon: Globe,
          label: 'تفعيل دومين',
          bg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
        };
      case 'domain_approved':
        return {
          icon: CheckCircle2,
          label: 'تم تفعيل الدومين',
          bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
        };
      case 'plan_renewed':
        return {
          icon: Zap,
          label: 'تمديد الاشتراك',
          bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
        };
      case 'activation_request':
      case 'registration':
        return {
          icon: ShieldCheck,
          label: 'طلب تفعيل صلاحية',
          bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
        };
      case 'addon_order':
      case 'service_request':
        return {
          icon: Package,
          label: 'طلب مواد طباعة / خدمة',
          bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
        };
      case 'broadcast':
        return {
          icon: Sparkles,
          label: 'تنبيه من المشرف العام 👑',
          bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
        };
      case 'whatsapp_message':
        return {
          icon: MessageSquare,
          label: 'رسالة واتساب',
          bg: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
        };
      default:
        return {
          icon: Bell,
          label: 'إشعار النظام',
          bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
        };
    }
  };

  // Quick Action Handler for Master (1-click Activate)
  const handleQuickMasterAction = async (notif: SystemNotification) => {
    setActionProcessingId(notif.id);
    try {
      if (notif.type === 'domain_activation' && notif.tenantId && notif.requestedDomain) {
        if (onActivateDomain) {
          await onActivateDomain(notif.tenantId, notif.requestedDomain);
        }
        await sendNotificationToOwner(notif.tenantId, {
          title: 'تم تفعيل دومينك المخصص بنجاح 🟢',
          message: `أهلاً بك! تم ربط وتفعيل الدومين المخصص (${notif.requestedDomain}) لـ متجركم بنجاح وجاهز للعمل.`,
          type: 'domain_approved',
          tenantName: notif.tenantName,
          tenantSlug: notif.tenantSlug,
        });
        soundEngine.playSuccessSound();
      } else if (notif.type === 'upgrade_request' && notif.tenantId && notif.requestedPlan) {
        if (onUpgradeTenantPlan) {
          await onUpgradeTenantPlan(notif.tenantId, notif.requestedPlan);
        }
        await sendNotificationToOwner(notif.tenantId, {
          title: 'تم ترقية باقة اشتراكك بنجاح ⚡',
          message: `تهانينا! تمت ترقية باقتك إلى (${notif.requestedPlan.toUpperCase()}) مع تفعيل كافة الميزات والصلاحيات فوراً.`,
          type: 'plan_renewed',
          tenantName: notif.tenantName,
          tenantSlug: notif.tenantSlug,
        });
        soundEngine.playSuccessSound();
      } else if ((notif.type === 'activation_request' || notif.type === 'registration') && notif.tenantId) {
        if (onApproveTenant) {
          await onApproveTenant(notif.tenantId);
        }
        await sendNotificationToOwner(notif.tenantId, {
          title: 'تم تفعيل حسابك ومنح الصلاحية الكاملة 🟢',
          message: `مرحباً بك في منصة Menu Pro! تمت الموافقة على حسابك وتفعيل لوحة التحكم بنجاح.`,
          type: 'system',
          tenantName: notif.tenantName,
          tenantSlug: notif.tenantSlug,
        });
        soundEngine.playSuccessSound();
      } else if (onQuickAction && notif.actionType) {
        await onQuickAction(notif.actionType, notif.actionPayload || notif);
        soundEngine.playSuccessSound();
      }
      onMarkAsRead(notif.id);
    } catch (err) {
      console.error('Action execution error:', err);
    } finally {
      setActionProcessingId(null);
    }
  };

  return (
    <div className={`relative inline-block ${isOpen ? 'z-[100]' : 'z-20'}`} ref={dropdownRef}>
      {/* 🔔 Bell Trigger Button with Live Apple-Style Badge */}
      <button
        type="button"
        id="notification-bell-btn"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen && unreadCount > 0) {
            soundEngine.playNotificationChime();
          }
        }}
        className={triggerClassName ? `${triggerClassName} relative ${isOpen ? 'ring-2 ring-amber-400/50 bg-amber-50 text-amber-800' : ''}` : `relative p-2.5 rounded-2xl transition cursor-pointer flex items-center justify-center ${
          isOpen
            ? 'bg-amber-400 text-slate-900 shadow-md shadow-amber-400/30 ring-2 ring-amber-400/50'
            : 'bg-white hover:bg-white text-slate-700 border border-slate-200 shadow-xs'
        }`}
        title="مركز الإشعارات والتنبيهات المباشرة"
      >
        <Bell className={`w-4 h-4 transition-transform ${unreadCount > 0 && !isOpen ? 'text-amber-500 animate-wiggle' : ''}`} />
        
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 min-w-[18px] h-4.5 px-1 bg-rose-600 text-white font-black text-[9px] rounded-full flex items-center justify-center shadow-lg border-2 border-white animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* 📱 Floating Notification Drawer / Popover (Apple iOS White Style) */}
      {isOpen && (
        <div 
          id="notification-dropdown-panel"
          className="absolute end-0 mt-3 w-[370px] sm:w-[450px] max-w-[calc(100vw-20px)] bg-white text-slate-900 border border-slate-200 shadow-2xl rounded-2xl p-4 z-[100] overflow-hidden text-start font-cairo animate-fadeIn"
        >
          {/* Header */}
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center font-bold shrink-0 shadow-inner bg-amber-100 text-amber-700 border border-amber-300">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    مركز الإشعارات والتنبيهات
                  </h3>
                  {unreadCount > 0 && (
                    <span className="text-[11px] bg-rose-50 text-rose-600 border border-rose-200 px-2 py-0.5 rounded-full font-black">
                      {unreadCount} جديد
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isSuperAdmin 
                    ? 'متابعة فورية لطلبات الترقية، الدومينات، والتفعيل من المطاعم' 
                    : 'إشعارات لحظية لـ ترقيات الباقة، الدومين، ورسائل الإدارة'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onMarkAllAsRead();
                    soundEngine.playSuccessSound();
                  }}
                  className="text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer bg-white hover:bg-slate-200 text-slate-700 border border-slate-200"
                  title="تحديد الكل كمقروء"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">قراءة الكل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl transition cursor-pointer text-slate-600 hover:text-slate-700 hover:bg-white"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 py-2.5 border-b border-slate-100 text-[11px] font-bold overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeFilter === 'all' 
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs font-black shadow-xs' 
                  : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-200'
              }`}
            >
              <span>الكل</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-black/10 dark:bg-white/10 font-bold">
                {roleFilteredNotifications.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('requests')}
              className={`px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeFilter === 'requests' 
                  ? 'bg-purple-600 text-white font-black shadow-xs' 
                  : 'bg-white text-slate-600 hover:text-purple-700 hover:bg-slate-200'
              }`}
            >
              <span>الطلبات والترقيات</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-black/10 dark:bg-white/10 font-bold">
                {roleFilteredNotifications.filter(n => n.type === 'upgrade_request' || n.type === 'domain_activation' || n.type === 'addon_order' || n.type === 'service_request').length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('activations')}
              className={`px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeFilter === 'activations' 
                  ? 'bg-emerald-600 text-white font-black shadow-xs' 
                  : 'bg-white text-slate-600 hover:text-emerald-700 hover:bg-slate-200'
              }`}
            >
              <span>التفعيلات والتراخيص</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-black/10 dark:bg-white/10 font-bold">
                {roleFilteredNotifications.filter(n => n.type === 'activation_request' || n.type === 'registration' || n.type === 'domain_approved' || n.type === 'plan_renewed').length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('system')}
              className={`px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeFilter === 'system' 
                  ? 'bg-indigo-600 text-white font-black shadow-xs' 
                  : 'bg-white text-slate-600 hover:text-indigo-700 hover:bg-slate-200'
              }`}
            >
              <span>البث والرسائل</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-black/10 dark:bg-white/10 font-bold">
                {roleFilteredNotifications.filter(n => n.type === 'broadcast' || n.type === 'system' || n.type === 'whatsapp_message').length}
              </span>
            </button>
          </div>

          {/* List of Notifications */}
          <div className="max-h-[380px] overflow-y-auto py-3 space-y-2.5">
            {filteredNotifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-600 space-y-3">
                <div className="w-14 h-14 rounded-3xl bg-white border border-slate-200 text-amber-500 flex items-center justify-center mx-auto text-2xl shadow-inner">
                  🔔
                </div>
                <div>
                  <p className="text-xs font-black text-slate-700">لا توجد إشعارات حالياً</p>
                  <p className="text-[11px] text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                    ستصل جميع تنبيهات التفعيل وطلبات الترقية أونلاين وبنفس اللحظة مع نغمة التنبيه
                  </p>
                </div>
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const matchedTenant = notif.tenantId 
                  ? tenants.find(t => t.id === notif.tenantId) 
                  : notif.tenantName 
                  ? tenants.find(t => t.name.toLowerCase() === notif.tenantName?.toLowerCase())
                  : null;

                const isAlreadyApproved = matchedTenant?.isApprovedByAdmin === true && matchedTenant?.isAdminPanelEnabled !== false;
                const isDomainAlreadyActive = matchedTenant?.customDomain && matchedTenant?.customDomainApproved;
                const meta = getCategoryMeta(notif.type);
                const IconComponent = meta.icon;
                const isProcessing = actionProcessingId === notif.id;

                return (
                  <div
                    key={notif.id}
                    className={`rounded-2xl transition group p-3 ${
                      !notif.read 
                        ? 'bg-white border border-amber-300 ring-1 ring-amber-300/40 shadow-xs' 
                        : 'bg-white border border-slate-200'
                    }`}
                  >
                    {/* Header: Icon + Category Badge + Title + Actions */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${meta.bg}`}>
                          <IconComponent className="w-4 h-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className={`text-xs font-black truncate ${!notif.read ? 'text-amber-700 font-extrabold' : 'text-slate-900'}`}>
                              {notif.title}
                            </h4>
                            {!notif.read && (
                              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
                            )}
                          </div>
                          
                          <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-600" />
                              {notif.timestamp}
                            </span>
                            {notif.tenantName && (
                              <>
                                <span>•</span>
                                <span className="text-slate-700 font-bold truncate">
                                  {notif.tenantName}
                                </span>
                              </>
                            )}
                            <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-slate-200 text-slate-700 font-bold">
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right Controls */}
                      <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition">
                        {!notif.read && (
                          <button
                            type="button"
                            onClick={() => {
                              onMarkAsRead(notif.id);
                              soundEngine.playSuccessSound();
                            }}
                            className="p-1.5 rounded-lg transition cursor-pointer text-slate-600 hover:text-amber-600 hover:bg-slate-200"
                            title="تحديد كمقروء"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onClearNotification(notif.id)}
                          className="p-1.5 rounded-lg transition cursor-pointer text-slate-600 hover:text-rose-500 hover:bg-rose-50"
                          title="حذف الإشعار"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Message Text */}
                    <div className="mt-2 text-[11px] leading-relaxed p-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium shadow-2xs">
                      {notif.message}
                    </div>

                    {/* ⚡ Action Buttons Row (Contextual to Notification Type & User Role) */}
                    <div className="flex items-center gap-2 pt-2.5 flex-wrap">
                      
                      {/* 1. Super Admin Action: 1-Click Activate Domain */}
                      {isSuperAdmin && notif.type === 'domain_activation' && (
                        isDomainAlreadyActive ? (
                          <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-300 px-3 py-1 rounded-xl flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            تم تفعيل الدومين مسبقاً ✅
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => handleQuickMasterAction(notif)}
                            className="px-3.5 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-50"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>{isProcessing ? 'جاري الربط والتفعيل...' : 'تفعيل الدومين فوراً 🟢'}</span>
                          </button>
                        )
                      )}

                      {/* 2. Super Admin Action: 1-Click Upgrade Plan */}
                      {isSuperAdmin && notif.type === 'upgrade_request' && (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleQuickMasterAction(notif)}
                          className="px-3.5 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-50"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{isProcessing ? 'جاري الترقية...' : `ترقية الباقة إلى ${notif.requestedPlan || 'Pro'} فوراً 🟢`}</span>
                        </button>
                      )}

                      {/* 3. Super Admin Action: 1-Click Account/Tenant Activation */}
                      {isSuperAdmin && (notif.type === 'activation_request' || notif.type === 'registration') && (
                        isAlreadyApproved ? (
                          <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-300 px-3 py-1 rounded-xl flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            تم منح الصلاحية مسبقاً ✅
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => handleQuickMasterAction(notif)}
                            className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{isProcessing ? 'جاري التفعيل...' : 'تفعيل الخدمة والصلاحية فوراً 🟢'}</span>
                          </button>
                        )
                      )}

                      {/* 4. WhatsApp Quick Reply */}
                      {(notif.tenantPhone || notif.type === 'whatsapp_message' || notif.type === 'activation_request' || notif.type === 'upgrade_request' || notif.type === 'domain_activation' || notif.type === 'addon_order') && (
                        <a
                          href={getWhatsAppLink(notif.tenantPhone, `مرحباً ${notif.tenantName || 'عميلنا العزيز'}، بخصوص طلبكم: ${notif.title} في منظومة Menu Pro`)}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 font-bold text-[11px] rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                          <span>رد عبر واتساب</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      )}

                      {/* 5. Restaurant Owner: Confirmation Badge for Approved Actions */}
                      {!isSuperAdmin && (notif.type === 'domain_approved' || notif.type === 'plan_renewed') && (
                        <span className="text-[10px] font-black bg-emerald-50 text-emerald-800 border border-emerald-300 px-3 py-1 rounded-xl flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          تم تطبيق التحديث على حسابك بنجاح ⚡
                        </span>
                      )}

                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-100 text-center flex items-center justify-between text-[10px] bg-white text-slate-500">
            <span className="flex items-center gap-1.5">
              <span>🔔</span>
              <span>تنبيه لحظي أونلاين عبر الفايربيس</span>
            </span>
            <span className="font-bold text-amber-600">
              منظومة Menu Pro 👑
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
