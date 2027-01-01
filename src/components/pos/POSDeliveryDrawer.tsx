import React, { useState } from 'react';
import { Order, Driver, SiteSettings } from '../../types';
import { 
  Bike, X, Check, Phone, MapPin, MessageSquare, 
  Banknote, UserCheck, ShieldCheck, ChevronRight, 
  Clock, AlertCircle, ShoppingBag, Plus, Sparkles, RefreshCw, ExternalLink, UserPlus
} from 'lucide-react';
import { openSafeExternalUrl } from '../../utils/uiFeedback';

interface POSDeliveryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  drivers: Driver[];
  currency: string;
  slug?: string;
  onAssignDriverToOrder?: (orderId: string, driverName: string) => void;
  onConfirmPaymentAndHandover?: (orderId: string) => void;
  onSettleDriverCash?: (driverName: string) => void;
  onStartNewDeliveryOrder?: () => void;
  onOpenDeliveryHub?: () => void;
}

export const POSDeliveryDrawer: React.FC<POSDeliveryDrawerProps> = ({
  isOpen,
  onClose,
  orders = [],
  drivers = [],
  currency = '₺',
  slug,
  onAssignDriverToOrder,
  onConfirmPaymentAndHandover,
  onSettleDriverCash,
  onStartNewDeliveryOrder,
  onOpenDeliveryHub,
}) => {
  const [activeTab, setActiveTab] = useState<'active_orders' | 'drivers_cod'>('active_orders');
  const [searchQuery, setSearchQuery] = useState('');

  const targetSlug = slug || (() => {
    try {
      const match = window.location.pathname.match(/\/m\/qr\/([^/]+)/);
      if (match) return match[1];
      const params = new URLSearchParams(window.location.search);
      return params.get('slug') || params.get('store') || 'demo-master';
    } catch {
      return 'demo-master';
    }
  })();

  if (!isOpen) return null;

  // Active delivery orders
  const deliveryOrders = orders.filter(o => o.type === 'توصيل' || (o.type as string) === 'delivery');
  const activeDeliveryOrders = deliveryOrders.filter(o => o.status !== 'delivered');
  const completedTodayDeliveries = deliveryOrders.filter(o => o.status === 'delivered');

  // The first available driver (or first in fleet)
  const availableDrivers = drivers.filter(d => d.status !== 'غير متاح');
  const firstAvailableDriver = availableDrivers.find(d => d.status === 'نشط ومتاح') || availableDrivers[0] || drivers[0];

  // Orders completed in the kitchen awaiting driver assignment
  const unassignedReadyOrders = activeDeliveryOrders.filter(o => o.status === 'ready' && !o.assignedDriver);

  // Filter active delivery orders by query
  const filteredActiveOrders = activeDeliveryOrders.filter(o => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const idMatch = o.id.toLowerCase().includes(q);
    const custNameMatch = o.customer?.name ? o.customer.name.toLowerCase().includes(q) : false;
    const phoneMatch = o.customer?.phone ? o.customer.phone.includes(q) : false;
    const driverMatch = o.assignedDriver ? o.assignedDriver.toLowerCase().includes(q) : false;
    return idMatch || custNameMatch || phoneMatch || driverMatch;
  });

  // Calculate pending COD amount
  const pendingCodTotal = activeDeliveryOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  // Group deliveries by driver for COD settlement
  const driverCodMap = drivers.map(d => {
    const driverOrders = deliveryOrders.filter(o => o.assignedDriver === d.name);
    const activeCount = driverOrders.filter(o => o.status !== 'delivered').length;
    const deliveredCount = driverOrders.filter(o => o.status === 'delivered').length;
    const pendingCash = driverOrders
      .filter(o => o.status !== 'delivered' || (o.paymentCollectedByDriver && !o.cashierHandoverConfirmed))
      .reduce((sum, o) => sum + (o.total || 0), 0);

    return {
      driver: d,
      activeCount,
      deliveredCount,
      pendingCash,
    };
  });

  const getCleanPhone = (phone?: string) => {
    if (!phone) return '';
    let clean = phone.replace(/[^\d+]/g, '');
    if (clean.startsWith('0')) clean = '90' + clean.slice(1);
    if (!clean.startsWith('+') && !clean.startsWith('90')) clean = '90' + clean;
    return clean.replace('+', '');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-cairo dir-rtl">
      {/* Backdrop */}
      <div 
        onClick={onClose} 
        className="absolute inset-0 bg-white/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-xl bg-white text-slate-900 shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
          
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-600 text-white flex items-center justify-center font-black shadow-sm">
                <Bike className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-slate-900">
                  إدارة الدلفري
                </h3>
                <p className="text-xs text-slate-500">
                  تعيين الكباتن للطلبات، متابعة الحالات، واستلام مبالغ الـ COD
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  openSafeExternalUrl('/delivery');
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                title="فتح شاشة إدارة الدلفري الكاملة والخريطة في تبويب مستقل"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح في تبويب جديد</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Metrics & Tab Switcher */}
          <div className="p-3 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
            {/* KPI Badges */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-center">
                <div className="text-[10px] text-cyan-800 font-bold">طلبات جارية</div>
                <div className="text-base font-black text-cyan-900">{activeDeliveryOrders.length}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                <div className="text-[10px] text-emerald-800 font-bold">مسلمة اليوم</div>
                <div className="text-base font-black text-emerald-900">{completedTodayDeliveries.length}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-center">
                <div className="text-[10px] text-amber-800 font-bold">مبالغ COD قيد التحصيل</div>
                <div className="text-base font-black text-amber-900">{pendingCodTotal.toFixed(2)} {currency}</div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex bg-white p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab('active_orders')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'active_orders'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Bike className="w-3.5 h-3.5 text-cyan-600" />
                <span>طلبات التوصيل الحية ({activeDeliveryOrders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('drivers_cod')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'drivers_cod'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                <span>كباتن التوصيل والـ COD ({drivers.length})</span>
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            
            {activeTab === 'active_orders' && (
              <>
                {/* Search / Filter */}
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث برقم الطلب، اسم العميل، الهاتف، أو السائق..."
                    className="flex-1 bg-white text-slate-900 text-xs rounded-xl px-3 py-2 border border-slate-200 focus:outline-none focus:border-cyan-500 font-bold"
                  />
                  {onStartNewDeliveryOrder && (
                    <button
                      type="button"
                      onClick={() => {
                        onStartNewDeliveryOrder();
                        onClose();
                      }}
                      className="px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1 shrink-0 cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>طلب توصيل جديد</span>
                    </button>
                  )}
                </div>

                {/* 🔔 URGENT BANNER: UNASSIGNED READY DELIVERY ORDERS */}
                {unassignedReadyOrders.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-cyan-600 text-slate-950 font-black text-xs shadow-md border-2 border-amber-300 space-y-2 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
                        </span>
                        <span>🔔 تنبيه المطبخ: ({unassignedReadyOrders.length}) طلب توصيل جاهز بانتظار تعيين السائق!</span>
                      </div>
                    </div>

                    {firstAvailableDriver && onAssignDriverToOrder && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/10">
                        <span className="text-[11px] text-slate-900 font-bold">
                          السائق الأول المتاح: <strong>{firstAvailableDriver.name}</strong> ({firstAvailableDriver.vehicle || 'دراجة'})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onAssignDriverToOrder(unassignedReadyOrders[0].id, firstAvailableDriver.name);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-white text-amber-300 text-xs font-black transition cursor-pointer active:scale-95 shadow-sm flex items-center gap-1 shrink-0"
                        >
                          <span>⚡ تكليف {firstAvailableDriver.name} للطلب #{unassignedReadyOrders[0].id.slice(-4)}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {filteredActiveOrders.length === 0 ? (
                  <div className="text-center py-16 space-y-2 text-slate-600">
                    <Bike className="w-12 h-12 stroke-1 text-slate-800 mx-auto" />
                    <p className="font-bold text-sm text-slate-600">لا توجد طلبات توصيل جارية حالياً</p>
                    <p className="text-xs text-slate-600">ستظهر هنا أي طلبات توصيل جديدة فور إرسالها من الكاشير أو الواتساب</p>
                  </div>
                ) : (
                  filteredActiveOrders.map((order) => {
                    const cust = order.customer;
                    const isAssigned = Boolean(order.assignedDriver);

                    return (
                      <div 
                        key={order.id} 
                        className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-cyan-300 transition space-y-3"
                      >
                        {/* Order Header */}
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-slate-900 font-mono">#{order.id}</span>
                            <span className="text-[10px] text-slate-600 flex items-center gap-0.5">
                              <Clock className="w-3 h-3" />
                              {order.time || 'الآن'}
                            </span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              order.status === 'ready'
                                ? 'bg-emerald-100 text-emerald-800'
                                : order.status === 'preparing'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-white text-slate-700'
                            }`}>
                              {order.status === 'ready' ? 'جاهز للتسليم 🟢' : 'قيد التحضير 🍳'}
                            </span>
                          </div>

                          <span className="font-mono font-black text-sm text-cyan-700">
                            {order.total?.toFixed(2)} {currency}
                          </span>
                        </div>

                        {/* Customer Info */}
                        <div className="bg-white p-2.5 rounded-xl space-y-1 text-xs">
                          <div className="flex items-center justify-between font-bold">
                            <span className="text-slate-900">{cust?.name || 'عميل تليفوني / توصيل'}</span>
                            {cust?.phone && (
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-slate-600 dir-ltr text-[11px]">{cust.phone}</span>
                                <a
                                  href={`https://wa.me/${getCleanPhone(cust.phone)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1 rounded bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition"
                                  title="واتساب"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                </a>
                                <a
                                  href={`tel:${cust.phone}`}
                                  className="p-1 rounded bg-slate-200 text-slate-700 hover:bg-slate-300 transition"
                                  title="اتصال"
                                >
                                  <Phone className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </div>

                          {cust?.address && (
                            <div className="flex items-start gap-1 text-[11px] text-slate-600 font-normal">
                              <MapPin className="w-3 h-3 text-rose-500 shrink-0 mt-0.5" />
                              <span className="line-clamp-2">{cust.address}</span>
                            </div>
                          )}
                        </div>

                        {/* Order Items */}
                        <div className="text-xs text-slate-600">
                          <span className="font-bold text-slate-700">الأصناف: </span>
                          <span>{(order.items || []).map(i => `${i.name} (×${i.qty})`).join(' ، ')}</span>
                        </div>

                        {/* Driver Assignment & COD Action Footer */}
                        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                          
                          {/* Driver Selector */}
                          <div className="flex items-center gap-1.5 flex-1">
                            <span className="text-xs font-bold text-slate-500 shrink-0">السائق:</span>
                            <select
                              value={order.assignedDriver || ''}
                              onChange={(e) => {
                                if (onAssignDriverToOrder && e.target.value) {
                                  onAssignDriverToOrder(order.id, e.target.value);
                                }
                              }}
                              className={`flex-1 text-xs font-bold p-1.5 rounded-xl border focus:outline-none transition cursor-pointer ${
                                isAssigned 
                                  ? 'bg-cyan-50 border-cyan-300 text-cyan-900' 
                                  : 'bg-amber-50 border-amber-300 text-amber-900'
                              }`}
                            >
                              <option value="">-- اختر كابتن التوصيل --</option>
                              {drivers.map(d => (
                                <option key={d.id} value={d.name}>
                                  🛵 {d.name} ({d.vehicle || 'دراجة'})
                                </option>
                              ))}
                            </select>

                            {!isAssigned && firstAvailableDriver && onAssignDriverToOrder && (
                              <button
                                type="button"
                                onClick={() => onAssignDriverToOrder(order.id, firstAvailableDriver.name)}
                                className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-[11px] transition flex items-center gap-1 cursor-pointer shrink-0 shadow-xs active:scale-95"
                                title={`تعيين السائق الأول مباشرة: ${firstAvailableDriver.name}`}
                              >
                                <span>⚡ الأول: {firstAvailableDriver.name}</span>
                              </button>
                            )}
                          </div>

                          {/* Payment Handover Button */}
                          {onConfirmPaymentAndHandover && (
                            <button
                              type="button"
                              onClick={() => onConfirmPaymentAndHandover(order.id)}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition flex items-center justify-center gap-1 cursor-pointer shadow-xs active:scale-95"
                              title="تأكيد تسليم الطلب واستلام المبلغ من السائق"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>استلام الـ COD ✓</span>
                            </button>
                          )}
                        </div>

                      </div>
                    );
                  })
                )}
              </>
            )}

            {activeTab === 'drivers_cod' && (
              <div className="space-y-3">
                <div className="text-xs text-slate-500 font-bold bg-white p-2.5 rounded-xl border border-slate-200">
                  متابعة العهد النقدية ومبالغ التوصيل المحصلة لكل كابتن مع إمكانية التصفية بلمسة واحدة:
                </div>

                {driverCodMap.length === 0 ? (
                  <div className="text-center py-10 text-slate-600 font-bold text-xs">
                    لم يتم تسجيل سائقين بعد في لوحة الإدارة
                  </div>
                ) : (
                  driverCodMap.map(({ driver, activeCount, deliveredCount, pendingCash }) => (
                    <div 
                      key={driver.id} 
                      className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-white text-slate-800 flex items-center justify-center font-black">
                          🛵
                        </div>
                        <div>
                          <div className="font-black text-sm text-slate-900">{driver.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2">
                            <span>{driver.phone}</span>
                            <span>•</span>
                            <span className="text-cyan-700 font-bold">{driver.vehicle || 'دراجة نارية'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0">
                        <div className="text-right">
                          <div className="text-[10px] text-slate-600 font-bold">بعهدته نقدياً:</div>
                          <div className={`text-sm font-mono font-black ${pendingCash > 0 ? 'text-amber-600' : 'text-slate-700'}`}>
                            {pendingCash.toFixed(2)} {currency}
                          </div>
                        </div>

                        {onSettleDriverCash && (
                          <button
                            type="button"
                            onClick={() => onSettleDriverCash(driver.name)}
                            disabled={pendingCash === 0}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                              pendingCash > 0
                                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-black'
                                : 'bg-white text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            <span>تصفية العهدة 💵</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

          </div>

          {/* Footer */}
          <div className="p-3 bg-white border-t border-slate-200 flex justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl cursor-pointer"
            >
              إغلاق
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
