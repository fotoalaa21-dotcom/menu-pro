import React, { useState } from 'react';
import { Order, Driver } from '../../types';
import { 
  Bike, X, Check, Phone, MapPin, MessageSquare, 
  Printer, Clock, Sparkles, AlertCircle, ArrowLeft,
  Navigation, UserCheck, Flame, CheckCircle2, ChevronDown
} from 'lucide-react';
import { soundEngine } from '../../lib/soundEffects';

interface CashierDeliveryDriverAssignModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  drivers: Driver[];
  currency?: string;
  onAssignDriver: (orderId: string, driverName: string) => void;
  onPrintDeliverySlip?: (order: Order) => void;
  onOpenFullDeliveryDrawer?: () => void;
}

export const CashierDeliveryDriverAssignModal: React.FC<CashierDeliveryDriverAssignModalProps> = ({
  isOpen,
  onClose,
  order,
  drivers = [],
  currency = '₺',
  onAssignDriver,
  onPrintDeliverySlip,
  onOpenFullDeliveryDrawer,
}) => {
  const [selectedDriverName, setSelectedDriverName] = useState<string>('');
  const [showAllDrivers, setShowAllDrivers] = useState<boolean>(true);

  if (!isOpen || !order) return null;

  // The first available driver (or first in list)
  const availableDrivers = drivers.filter(d => d.status !== 'غير متاح');
  const firstAvailableDriver = availableDrivers.find(d => d.status === 'نشط ومتاح') || availableDrivers[0] || drivers[0];

  const handleSelectAndAssign = (driverName: string) => {
    if (!driverName) return;
    soundEngine.playSuccessSound();
    onAssignDriver(order.id, driverName);
    onClose();
  };

  const getCleanPhone = (phone?: string) => {
    if (!phone) return '';
    let clean = phone.replace(/[^\d+]/g, '');
    if (clean.startsWith('0')) clean = '90' + clean.slice(1);
    if (!clean.startsWith('+') && !clean.startsWith('90')) clean = '90' + clean;
    return clean.replace('+', '');
  };

  const customerName = order.customer?.name || order.customerName || 'عميل تليفوني / توصيل';
  const customerPhone = order.customer?.phone || order.customerPhone || '';
  const customerAddress = order.customer?.address || order.customerAddress || order.deliveryAddress || 'عنوان العميل غير مسجل';

  const orderNum = order.id ? String(order.id).slice(-4) : '---';

  const generateDriverWhatsAppText = (driver: Driver) => {
    const text = `🛵 *مهمة توصيل جديدة - طلب #${orderNum}*
المطعم: جاهز للاستلام من الكاشير
العميل: ${customerName}
الهاتف: ${customerPhone}
العنوان: ${customerAddress}
المبلغ المطلوب تحصيله (COD): ${order.total?.toFixed(2)} ${currency}
الأصناف:
${(order.items || []).map(i => `• ${i.name} × ${i.qty}`).join('\n')}
${order.notes ? `ملاحظات: ${order.notes}` : ''}`;
    return encodeURIComponent(text);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 font-cairo dir-rtl animate-in fade-in duration-200">
      
      {/* Modal Container */}
      <div 
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-cyan-200 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Urgent Header Banner */}
        <div className="relative bg-gradient-to-r from-cyan-600 via-sky-600 to-blue-700 text-white p-5 sm:p-6 overflow-hidden">
          <div className="absolute -top-12 -left-12 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-cyan-400/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-13 h-13 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 shadow-inner">
                  <Bike className="w-7 h-7 text-amber-300 animate-pulse" />
                </div>
                <span className="absolute -top-1 -right-1 flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-400 border-2 border-cyan-700"></span>
                </span>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="bg-amber-400/90 text-slate-950 text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                    <Flame className="w-3 h-3 text-red-600" />
                    <span>إشعار فوري من المطبخ 🍳</span>
                  </span>
                  <span className="bg-white/20 text-white text-[11px] font-bold px-2 py-0.5 rounded-full">
                    جاهز للتسليم الآن
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  طلب التوصيل #{orderNum} جاهز في المطبخ!
                </h2>
                <p className="text-xs sm:text-sm text-cyan-100 font-medium mt-0.5">
                  انتهى الطهاة من تجهيز الوجبة. يرجى تحديد السائق لنقل الطلب مباشرة.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
              title="إغلاق التنبيه وتحديد السائق لاحقاً"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          
          {/* Order Brief Summary Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">رقم الفاتورة:</span>
                <span className="font-mono font-black text-sm text-slate-900 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                  #{order.id}
                </span>
                <span className="text-xs text-slate-600 font-mono flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {order.time || 'منذ لحظات'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">المبلغ المطلوب:</span>
                <span className="font-mono font-black text-base text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-xl border border-emerald-200">
                  {order.total?.toFixed(2)} {currency}
                </span>
                <span className="text-[11px] font-bold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-lg">
                  {order.paymentMethod || 'عند الاستلام COD'}
                </span>
              </div>
            </div>

            {/* Customer Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-white p-3 rounded-xl border border-slate-200/60 space-y-1">
                <div className="text-slate-600 font-bold text-[10px]">بيانات العميل</div>
                <div className="font-black text-slate-900 text-sm flex items-center justify-between">
                  <span>{customerName}</span>
                </div>
                {customerPhone && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-slate-600 dir-ltr text-xs">{customerPhone}</span>
                    <div className="flex items-center gap-1">
                      <a
                        href={`https://wa.me/${getCleanPhone(customerPhone)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 font-bold text-[10px] flex items-center gap-1 transition"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>واتساب</span>
                      </a>
                      <a
                        href={`tel:${customerPhone}`}
                        className="px-2 py-1 rounded-lg bg-white text-slate-700 hover:bg-slate-200 font-bold text-[10px] flex items-center gap-1 transition"
                      >
                        <Phone className="w-3 h-3" />
                        <span>اتصال</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white p-3 rounded-xl border border-slate-200/60 space-y-1">
                <div className="text-slate-600 font-bold text-[10px] flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-rose-500" />
                  <span>عنوان التوصيل</span>
                </div>
                <div className="font-bold text-slate-800 text-xs line-clamp-3 leading-relaxed">
                  {customerAddress}
                </div>
              </div>
            </div>

            {/* Order Items Preview */}
            <div className="bg-white p-3 rounded-xl border border-slate-200/60 space-y-1.5">
              <div className="text-slate-600 font-bold text-[10px]">الأصناف المطلوبة ({(order.items || []).length}):</div>
              <div className="flex flex-wrap gap-1.5">
                {(order.items || []).map((item, idx) => (
                  <span 
                    key={idx} 
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-800 text-xs font-bold border border-slate-200"
                  >
                    <span>{item.name}</span>
                    <span className="font-black text-cyan-700 bg-white px-1.5 py-0.2 rounded text-[11px]">×{item.qty}</span>
                  </span>
                ))}
              </div>
              {order.notes && (
                <div className="text-[11px] text-amber-800 bg-amber-50 p-1.5 rounded-lg border border-amber-200/60 font-bold">
                  📝 ملاحظة: {order.notes}
                </div>
              )}
            </div>
          </div>

          {/* DRIVER ASSIGNMENT SECTION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center font-black">
                  <Bike className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900">
                    تحديد كابتن التوصيل 🛵
                  </h3>
                  <p className="text-xs text-slate-500">
                    اختر السائق الأول لتكليفه بالطلب مباشرة، أو اختر أي سائق من القائمة
                  </p>
                </div>
              </div>

              <span className="text-xs font-bold text-cyan-800 bg-cyan-50 px-2.5 py-1 rounded-xl border border-cyan-200">
                {drivers.length} سائقين مسجلين
              </span>
            </div>

            {/* 🚀 PRIMARY ACTION: QUICK 1-CLICK ASSIGN FIRST AVAILABLE DRIVER */}
            {firstAvailableDriver ? (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-600 text-white shadow-lg space-y-2 border-2 border-emerald-400">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-black uppercase tracking-wider">
                      الخيار الأسرع والأنسب ⚡
                    </span>
                    <span className="text-xs text-emerald-100 font-bold">
                      السائق الأول في الطابور المتاح
                    </span>
                  </div>
                  <span className="text-xs font-bold bg-white/20 px-2 py-0.5 rounded-lg">
                    {firstAvailableDriver.vehicle || 'دراجة نارية'} 🛵
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div>
                    <div className="text-lg font-black text-white flex items-center gap-2">
                      <span>{firstAvailableDriver.name}</span>
                      <span className="text-xs font-bold text-emerald-200 bg-emerald-950/30 px-2 py-0.5 rounded-md">
                        {firstAvailableDriver.status || 'نشط ومتاح'} ✓
                      </span>
                    </div>
                    <div className="text-xs text-emerald-100 flex items-center gap-2 mt-0.5">
                      <span>الهاتف: {firstAvailableDriver.phone || 'غير مسجل'}</span>
                      {firstAvailableDriver.deliveredOrdersCount !== undefined && (
                        <span>• أنجز {firstAvailableDriver.deliveredOrdersCount} طلباً</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectAndAssign(firstAvailableDriver.name)}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 font-black text-sm shadow-md hover:shadow-lg transition transform active:scale-95 flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>تعيين {firstAvailableDriver.name} فوراً 🚀</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>لا يوجد سائقين مسجلين حالياً. يمكنك إضافة سائقين من لوحة تحكم الإدارة أو إسناد الطلب لاحقاً.</span>
              </div>
            )}

            {/* FULL DRIVER FLEET SELECTION LIST */}
            {drivers.length > 1 && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>أو اختر سائقاً آخر من كادر التوصيل:</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {drivers.map((driver) => {
                    const isSelected = selectedDriverName === driver.name || (!selectedDriverName && firstAvailableDriver?.id === driver.id);
                    const isFirst = firstAvailableDriver?.id === driver.id;

                    return (
                      <div
                        key={driver.id}
                        className={`p-3 rounded-2xl border transition flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-cyan-50/80 border-cyan-400 ring-2 ring-cyan-200'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
                            driver.status === 'نشط ومتاح'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            <Bike className="w-4 h-4" />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-black text-xs text-slate-900 truncate">{driver.name}</span>
                              {isFirst && (
                                <span className="text-[9px] font-black bg-cyan-100 text-cyan-800 px-1.5 py-0.2 rounded">
                                  الأول
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                              <span>{driver.vehicle || 'دراجة'}</span>
                              <span>•</span>
                              <span className={driver.status === 'نشط ومتاح' ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                                {driver.status || 'نشط'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {driver.phone && (
                            <a
                              href={`https://wa.me/${getCleanPhone(driver.phone)}?text=${generateDriverWhatsAppText(driver)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition"
                              title="إرسال تفاصيل الطلب بالواتساب"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSelectAndAssign(driver.name)}
                            className="px-3 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white font-black text-xs transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>تكليف</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 sm:p-5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {onPrintDeliverySlip && (
              <button
                type="button"
                onClick={() => onPrintDeliverySlip(order)}
                className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                title="طباعة بون التوصيل للحقيبة"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>طباعة بون التوصيل 🖨️</span>
              </button>
            )}

            {onOpenFullDeliveryDrawer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullDeliveryDrawer();
                }}
                className="px-3.5 py-2 rounded-xl bg-cyan-100 hover:bg-cyan-200 text-cyan-900 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Bike className="w-4 h-4 text-cyan-700" />
                <span>فتح درج التوصيل الكامل 🛵</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-white text-slate-700 font-bold text-xs border border-slate-200 transition cursor-pointer"
            >
              تأجيل التحديد (لاحقاً)
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
