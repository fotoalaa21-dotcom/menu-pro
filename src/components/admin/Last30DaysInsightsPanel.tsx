import React, { useMemo, useState } from 'react';
import { MenuItem, Order } from '../../types';
import { Calendar, TrendingUp, AlertCircle, Download, Clock, Utensils, ShoppingBag } from 'lucide-react';

interface Last30DaysInsightsPanelProps {
  orders: Order[];
  menuItems: MenuItem[];
  currency: string;
}

interface DishPerformance {
  name: string;
  category: string;
  qty: number;
  revenue: number;
  sharePct: number;
}

export const Last30DaysInsightsPanel: React.FC<Last30DaysInsightsPanelProps> = ({
  orders = [],
  menuItems = [],
  currency = 'TL',
}) => {
  const [activeTab, setActiveTab] = useState<'top' | 'dormant' | 'channels'>('top');

  const insights = useMemo(() => {
    const validOrders = (orders || []).filter((o) => o && o.status !== 'cancelled');
    const totalOrders = validOrders.length;
    const totalRevenue = validOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
    const avgTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Aggregate dish performance
    const dishMap = new Map<string, { qty: number; revenue: number; category: string }>();
    const hourCounts = new Map<string, number>();

    let dineInCount = 0;
    let takeawayCount = 0;
    let deliveryCount = 0;

    validOrders.forEach((order) => {
      const oType = String(order.type || order.orderType || '').trim();
      if (oType.includes('توصيل') || oType === 'delivery') deliveryCount += 1;
      else if (oType.includes('سفري') || oType === 'takeaway') takeawayCount += 1;
      else dineInCount += 1;

      if (order.time) {
        const hourMatch = String(order.time).match(/(\d{1,2}):\d{2}\s*(AM|PM|ص|م)?/i);
        if (hourMatch) {
          const hourLabel = `${hourMatch[1]} ${hourMatch[2] || ''}`.trim();
          hourCounts.set(hourLabel, (hourCounts.get(hourLabel) || 0) + 1);
        }
      }

      (order.items || []).forEach((item) => {
        if (!item?.name) return;
        const key = item.name.trim();
        const qty = Number(item.qty || 1);
        const rev = qty * (Number(item.price) || 0);
        const prev = dishMap.get(key) || {
          qty: 0,
          revenue: 0,
          category: item.category || 'عام',
        };
        dishMap.set(key, {
          qty: prev.qty + qty,
          revenue: prev.revenue + rev,
          category: prev.category || item.category || 'عام',
        });
      });
    });

    const allDishes: DishPerformance[] = Array.from(dishMap.entries())
      .map(([name, stats]) => ({
        name,
        category: stats.category,
        qty: stats.qty,
        revenue: stats.revenue,
        sharePct: totalRevenue > 0 ? Math.round((stats.revenue / totalRevenue) * 100) : 0,
      }))
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);

    const topDishes = allDishes.slice(0, 6);

    const orderedNamesLower = new Set(Array.from(dishMap.keys()).map((n) => n.toLowerCase()));
    const dormantDishes = (menuItems || []).filter(
      (item) => item.status !== 'out_of_stock' && !orderedNamesLower.has((item.name || '').trim().toLowerCase())
    );

    let peakHourLabel = '—';
    let peakHourOrders = 0;
    hourCounts.forEach((cnt, label) => {
      if (cnt > peakHourOrders) {
        peakHourOrders = cnt;
        peakHourLabel = label;
      }
    });

    return {
      totalOrders,
      totalRevenue,
      avgTicket,
      topDishes,
      dormantDishes,
      dineInCount,
      takeawayCount,
      deliveryCount,
      peakHourLabel,
      peakHourOrders,
    };
  }, [orders, menuItems]);

  const handleExportSummaryCsv = () => {
    const headers = ['اسم الصنف', 'القسم', 'الكمية المباعة', `الإيراد (${currency})`, 'نسبة المساهمة %'];
    const rows = insights.topDishes.map((d) =>
      [`"${d.name}"`, `"${d.category}"`, d.qty, d.revenue.toFixed(2), `${d.sharePct}%`].join(',')
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Last_30_Days_Summary_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 space-y-5 font-cairo" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              ملخص أداء آخر 30 يوم
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تحليل فوري مباشر من سجل طلبات المطعم بدون أي استهلاك لحصة الذكاء الاصطناعي
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('top')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
                activeTab === 'top' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الأكثر مبيعاً ({insights.topDishes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dormant')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
                activeTab === 'dormant' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              أصناف راكدة ({insights.dormantDishes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('channels')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
                activeTab === 'channels' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              توزيع القنوات
            </button>
          </div>

          {insights.topDishes.length > 0 && (
            <button
              type="button"
              onClick={handleExportSummaryCsv}
              className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">متوسط قيمة الطلب</span>
          <span className="text-lg font-black text-slate-900 tabular-nums mt-1 block">
            {insights.avgTicket.toFixed(1)} {currency}
          </span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">الطلبات المكتملة/الفعالة</span>
          <span className="text-lg font-black text-slate-900 tabular-nums mt-1 block">
            {insights.totalOrders} طلب
          </span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">ساعة الذروة</span>
          <span className="text-lg font-black text-slate-900 tabular-nums mt-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-500 shrink-0" />
            <span>{insights.peakHourLabel}</span>
          </span>
        </div>
        <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold text-slate-500 block">أصناف لم تُطلب مؤخراً</span>
          <span className="text-lg font-black text-amber-700 tabular-nums mt-1 block">
            {insights.dormantDishes.length} صنف
          </span>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'top' && (
        <div>
          {insights.topDishes.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-2xl text-xs text-slate-500">
              لا توجد طلبات مسجلة بعد لعرض ترتيب الأطباق الأكثر مبيعاً.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">الصنف</th>
                    <th className="py-2.5 px-3">القسم</th>
                    <th className="py-2.5 px-3 text-left">الكمية المباعة</th>
                    <th className="py-2.5 px-3 text-left">الإيراد</th>
                    <th className="py-2.5 px-3 text-left">المساهمة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {insights.topDishes.map((dish, idx) => (
                    <tr key={dish.name} className="hover:bg-slate-50/70 transition">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-black text-slate-900">{dish.name}</td>
                      <td className="py-2.5 px-3 text-slate-500">{dish.category}</td>
                      <td className="py-2.5 px-3 text-left font-bold tabular-nums text-slate-800">{dish.qty}</td>
                      <td className="py-2.5 px-3 text-left font-black tabular-nums text-emerald-700">
                        {dish.revenue.toFixed(2)} {currency}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums text-slate-600">{dish.sharePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'dormant' && (
        <div>
          {insights.dormantDishes.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-emerald-200 bg-emerald-50/40 rounded-2xl text-xs font-bold text-emerald-800">
              ممتاز — جميع الأصناف المتوفرة في المنيو حققت مبيعات في السجل الحالي.
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-600 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>هذه الأصناف لم تسجّل أي طلبات في البيانات الحالية — يُنصح بإضافتها للعروض أو مراجعة أسعارها وصورها:</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {insights.dormantDishes.slice(0, 12).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2 bg-slate-50/50"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-900 truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.price.toFixed(2)} {currency}</span>
                      </div>
                    </div>
                    <Utensils className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'channels' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'طلبات الصالة', count: insights.dineInCount, color: 'bg-indigo-600' },
            { label: 'طلبات السفري (استلام)', count: insights.takeawayCount, color: 'bg-amber-600' },
            { label: 'طلبات التوصيل', count: insights.deliveryCount, color: 'bg-emerald-600' },
          ].map((ch) => {
            const pct = insights.totalOrders > 0 ? Math.round((ch.count / insights.totalOrders) * 100) : 0;
            return (
              <div key={ch.label} className="p-4 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5 text-slate-500" />
                    <span>{ch.label}</span>
                  </span>
                  <span className="font-black tabular-nums text-slate-900">{pct}%</span>
                </div>
                <div className="text-xl font-black tabular-nums text-slate-900">{ch.count} طلب</div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full ${ch.color} transition-all duration-300`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
