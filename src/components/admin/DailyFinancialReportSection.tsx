import React, { useState, useMemo } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  ShoppingBag, 
  Truck, 
  CreditCard, 
  Printer, 
  Calendar, 
  PieChart, 
  ArrowUpRight, 
  FileSpreadsheet, 
  CheckCircle2, 
  Clock, 
  Calculator,
  UtensilsCrossed,
  Coins
} from 'lucide-react';
import { Order, MenuItem, SiteSettings } from '../../types';

interface DailyFinancialReportSectionProps {
  orders: Order[];
  menuItems: MenuItem[];
  siteSettings: SiteSettings;
}

export const DailyFinancialReportSection: React.FC<DailyFinancialReportSectionProps> = ({
  orders,
  menuItems,
  siteSettings,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  const currency = siteSettings.currency || '₺';

  // Filter orders by selected date
  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      const dateStr = (order as any).createdAt || order.time;
      if (!dateStr) return true;
      try {
        const orderDate = new Date(dateStr).toISOString().split('T')[0];
        return orderDate === selectedDate;
      } catch {
        return true;
      }
    });
  }, [orders, selectedDate]);

  // Financial calculations
  const stats = useMemo(() => {
    let cashierTotal = 0; // مبيعات الكاشير والصالة
    let deliveryTotal = 0; // مبيعات التوصيل للدليفري
    let totalDeliveryFees = 0; // إجمالي أجور التوصيل المحصلة
    let totalTaxCollected = 0; // إجمالي قيمة الضريبة
    let totalGrossSales = 0; // إجمالي المبيعات قبل الخصومات والرسوم

    let cashAmount = 0;
    let cardAmount = 0;
    let onlineAmount = 0;

    let totalItemsCount = 0;
    const itemSalesCount: Record<string, { name: string; count: number; total: number }> = {};

    filteredOrders.forEach(order => {
      const oAny = order as any;
      const isDelivery = order.type === 'توصيل' || oAny.orderType === 'delivery' || order.table?.includes('توصيل');
      const orderTotal = Number(oAny.totalAmount || order.total || 0);
      const deliveryFee = Number(oAny.deliveryFee || 0);
      const taxFee = Number(oAny.taxAmount || oAny.tax || 0);

      totalGrossSales += orderTotal;
      totalDeliveryFees += deliveryFee;
      totalTaxCollected += taxFee;

      if (isDelivery) {
        deliveryTotal += orderTotal;
      } else {
        cashierTotal += orderTotal;
      }

      // Payment method breakdown
      const pMethod = (order.paymentMethod || 'cash').toLowerCase();
      if (pMethod.includes('card') || pMethod.includes('pos') || pMethod.includes('شبكة') || pMethod.includes('بطاقة')) {
        cardAmount += orderTotal;
      } else if (pMethod.includes('online') || pMethod.includes('دفع إلكتروني') || pMethod.includes('stripe')) {
        onlineAmount += orderTotal;
      } else {
        cashAmount += orderTotal;
      }

      // Item sales tally
      if (order.items && Array.isArray(order.items)) {
        order.items.forEach(item => {
          const iAny = item as any;
          const qty = Number(item.qty || iAny.quantity || 1);
          const price = Number(item.price || 0);
          totalItemsCount += qty;

          const key = String(iAny.id || item.name || 'item');
          if (!itemSalesCount[key]) {
            itemSalesCount[key] = { name: item.name || 'وجبة', count: 0, total: 0 };
          }
          itemSalesCount[key].count += qty;
          itemSalesCount[key].total += price * qty;
        });
      }
    });

    const netIncome = totalGrossSales; // صافي الصندوق

    // Sort top selling items today
    const topItems = Object.values(itemSalesCount)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      cashierTotal,
      deliveryTotal,
      totalDeliveryFees,
      totalTaxCollected,
      totalGrossSales,
      netIncome,
      cashAmount,
      cardAmount,
      onlineAmount,
      totalItemsCount,
      topItems,
      totalOrdersCount: filteredOrders.length,
    };
  }, [filteredOrders]);

  const handlePrintDailyReport = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* SECTION HEADER - CLEAN & INTEGRATED */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-slate-500 text-xs font-bold mb-1">
            <Calculator className="w-4 h-4 text-emerald-600" />
            <span>الحسابات والتقارير المالية 📊</span>
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>الكشف المالي اليومي وتقارير الصندوق (Daily Sales & Cashier Report)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            تتبع دقيق ومفصل لمبيعات الكاشير، طلبات التوصيل، أجور الدليفري، والضريبة لليوم الحالي.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start md:self-center">
          {/* Date Picker */}
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3.5 py-2">
            <Calendar className="w-4 h-4 text-emerald-600" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent font-bold text-xs text-slate-800 outline-none cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={handlePrintDailyReport}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-2xl transition shadow-md shadow-emerald-600/20 flex items-center gap-2 cursor-pointer active:scale-95 shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة تقرير الصندوق Z-Report 🖨️</span>
          </button>
        </div>
      </div>

      {/* TOP SUMMARY CARDS (CASHIER VS DELIVERY VS NET INCOME) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* 1. Cashier & Dining-in Sales */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">مبيعات الكاشير والصالة 🏢</span>
            <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center font-black">
              <ShoppingBag className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {stats.cashierTotal.toFixed(2)} <span className="text-sm font-sans font-bold text-amber-600">{currency}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium">
            طلبات الصالة والمسفري الكاشير المباشرة
          </div>
        </div>

        {/* 2. Delivery Orders Sales */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">مبيعات طلبات التوصيل 🛵</span>
            <div className="w-9 h-9 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center font-black">
              <Truck className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {stats.deliveryTotal.toFixed(2)} <span className="text-sm font-sans font-bold text-indigo-600">{currency}</span>
          </div>
          <div className="text-[11px] text-indigo-700 font-bold flex items-center gap-1">
            <span>يتضمن أجور توصيل:</span>
            <span className="font-mono">{stats.totalDeliveryFees.toFixed(2)} {currency}</span>
          </div>
        </div>

        {/* 3. Total Delivery Fees Collected */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">إجمالي أجور التوصيل المحصلة 🛵</span>
            <div className="w-9 h-9 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center font-black">
              <Coins className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-indigo-950 font-mono">
            {stats.totalDeliveryFees.toFixed(2)} <span className="text-sm font-sans font-bold text-indigo-600">{currency}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium">
            رسوم التوصيل المحسوبة للسائقين
          </div>
        </div>

        {/* 4. Total Net Revenue Today */}
        <div className="bg-white p-5 rounded-3xl border border-emerald-300 shadow-xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-bold text-slate-800">صافي دخل الصندوق اليومي 💰</span>
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center font-black">
              <DollarSign className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {stats.netIncome.toFixed(2)} <span className="text-sm font-sans font-bold text-emerald-600">{currency}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>عدد الطلبات: {stats.totalOrdersCount} طلب</span>
            <span>الضريبة: {stats.totalTaxCollected.toFixed(2)} {currency}</span>
          </div>
        </div>

      </div>

      {/* 2-COLUMN DETAILED BREAKDOWN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT 7 COLUMNS: PAYMENT METHOD BREAKDOWN & TAX SUMMARY */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Payment Methods Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center font-black">
                  <CreditCard className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900">تفصيل طرق الدفع اليومية (Payment Methods)</h3>
                  <span className="text-[10px] text-slate-500">توزيع المبيعات بين الكاش والشبكة والدفع الإلكتروني</span>
                </div>
              </div>
              <span className="text-xs bg-purple-100 text-purple-900 font-black px-2.5 py-1 rounded-full">
                {stats.totalOrdersCount} عملية
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              
              {/* Cash */}
              <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200/80 space-y-1">
                <span className="text-amber-800 font-bold block text-[11px]">💵 نقدية كاش (Cash)</span>
                <div className="text-lg font-black text-amber-950 font-mono">
                  {stats.cashAmount.toFixed(2)} {currency}
                </div>
                <span className="text-[10px] text-amber-700 font-medium">تم تحصيلها بالصندوق</span>
              </div>

              {/* Card / POS Terminal */}
              <div className="p-4 bg-purple-50/60 rounded-2xl border border-purple-200/80 space-y-1">
                <span className="text-purple-800 font-bold block text-[11px]">💳 بطاقة بنكية / جهاز الدفع الإلكتروني</span>
                <div className="text-lg font-black text-purple-950 font-mono">
                  {stats.cardAmount.toFixed(2)} {currency}
                </div>
                <span className="text-[10px] text-purple-700 font-medium">المعاملات عبر أجهزة دفع البطاقات</span>
              </div>

              {/* Online / Stripe */}
              <div className="p-4 bg-indigo-50/60 rounded-2xl border border-indigo-200/80 space-y-1">
                <span className="text-emerald-800 font-bold block text-[11px]">🌐 أونلاين / وِيب</span>
                <div className="text-lg font-black text-indigo-950 font-mono">
                  {stats.onlineAmount.toFixed(2)} {currency}
                </div>
                <span className="text-[10px] text-indigo-700 font-medium">الدفع المباشر بالمنيو الرقمي</span>
              </div>

            </div>

            {/* Financial Notes */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>مطابقة الصندوق والترحيل اليومي:</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                يتم احتساب إجمالي مبيعات الدليفري متضمنة أجور التوصيل المحددة في الإعدادات ({siteSettings.deliveryFee || 25} {currency}). عند إغلاق الورديّة، يطابق الكاشير المبلغ النقدي المجمع بالصندوق مع خانة الكاش.
              </p>
            </div>
          </div>

          {/* Top Selling Items Today */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-black">
                  <UtensilsCrossed className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900">أكثر الوجبات والأصناف مبيعاً اليوم</h3>
                  <span className="text-[10px] text-slate-500">إجمالي القطع المباعة: {stats.totalItemsCount} وجبة</span>
                </div>
              </div>
            </div>

            {stats.topItems.length > 0 ? (
              <div className="space-y-2">
                {stats.topItems.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-white rounded-2xl border border-slate-200 text-xs font-bold">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-xl bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <span className="text-slate-800">{item.name}</span>
                    </div>

                    <div className="flex items-center gap-4 font-mono">
                      <span className="bg-slate-200 text-slate-800 px-2.5 py-0.5 rounded-lg text-[11px]">
                        {item.count} قطعة
                      </span>
                      <span className="text-emerald-700 font-black">
                        {item.total.toFixed(2)} {currency}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-slate-600 text-xs font-bold bg-white rounded-2xl border border-dashed border-slate-200">
                لا توجد مبيعات مسجلة لهذا اليوم حتى الآن.
              </div>
            )}
          </div>

        </div>

        {/* RIGHT 5 COLUMNS: RECENT DAILY ORDERS LOG & Z-REPORT PREVIEW */}
        <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
              <Clock className="w-4.5 h-4.5 text-indigo-600" />
              <span>سجل طلبات اليوم ({filteredOrders.length})</span>
            </h3>
            <span className="text-[10px] bg-white text-slate-700 font-mono font-bold px-2.5 py-1 rounded-full">
              {selectedDate}
            </span>
          </div>

          <div className="space-y-2.5 max-h-[480px] overflow-y-auto no-scrollbar">
            {filteredOrders.length > 0 ? (
              filteredOrders.map((order, idx) => {
                const oAny = order as any;
                const isDelivery = order.type === 'توصيل' || oAny.orderType === 'delivery' || order.table?.includes('توصيل');
                return (
                  <div key={order.id || idx} className="p-3.5 bg-white rounded-2xl border border-slate-200 text-xs space-y-1.5 hover:border-slate-300 transition">
                    <div className="flex items-center justify-between font-bold">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-purple-900 font-black">#{order.id}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                          isDelivery ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-900'
                        }`}>
                          {isDelivery ? '🛵 دليفري' : '🏢 كاشير/صالة'}
                        </span>
                      </div>
                      <span className="font-mono font-black text-slate-900 text-sm">
                        {Number(oAny.totalAmount || order.total || 0).toFixed(2)} {currency}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
                      <span>{order.customerName || order.customer?.name || 'زبون الكاشير'}</span>
                      <span className="font-mono">{order.time || (oAny.createdAt ? new Date(oAny.createdAt).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) : 'الآن')}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-slate-600 text-xs font-bold bg-white rounded-2xl border border-dashed border-slate-200 space-y-2">
                <FileSpreadsheet className="w-8 h-8 text-slate-800 mx-auto" />
                <p>لا توجد طلبات منفذة في تاريخ {selectedDate}.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
