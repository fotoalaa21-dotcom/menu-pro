import React from 'react';
import { MenuItem, Order, SiteSettings } from '../../types';
import { AnalyticsCard } from '../AnalyticsCard';
import { Last30DaysInsightsPanel } from './Last30DaysInsightsPanel';
import { 
  BarChart3, 
  TrendingUp, 
  MessageSquareText, 
  Monitor, 
  Receipt, 
  DollarSign, 
  FileText,
  Calendar
} from 'lucide-react';

interface AdminAnalyticsSectionProps {
  siteSettings: SiteSettings;
  orders: Order[];
  menuItems: MenuItem[];
}

export const AdminAnalyticsSection: React.FC<AdminAnalyticsSectionProps> = ({
  siteSettings,
  orders,
  menuItems,
}) => {
  const currency = siteSettings.currency || 'TL';
  const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const totalOrdersCount = orders.length;

  // WhatsApp vs POS Breakdown
  const whatsappOrders = orders.filter(o => 
    (o.notes && (o.notes.includes('واتساب') || o.notes.includes('WhatsApp'))) || 
    o.paymentMethod === 'whatsapp' || 
    (o as any).source === 'whatsapp'
  );
  const whatsappCount = whatsappOrders.length;
  const whatsappRevenue = whatsappOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  const posOrders = orders.filter(o => !whatsappOrders.includes(o));
  const posCount = posOrders.length;
  const posRevenue = posOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  const whatsappPct = totalOrdersCount > 0 ? Math.round((whatsappCount / totalOrdersCount) * 100) : 0;
  const posPct = totalOrdersCount > 0 ? (100 - whatsappPct) : 100;

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      
      {/* Header Banner */}
      <div className="bg-white text-slate-900 rounded-3xl p-6 border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center font-black shadow-xs text-2xl shrink-0">
              <BarChart3 className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                  التقارير والتحليلات البيانية والمبيعات (Analytics)
                </h1>
                <span className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full font-black">
                  تقارير تفاعلية Recharts
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                متابعة حركة المبيعات اليومية، الأسبوعية، والشهرية، مع مقارنة قنوات البيع (الواتساب مقابل الكاشير والصالون) وتصدير التقارير PDF و Excel.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-white px-4 py-2 rounded-2xl border border-slate-200 text-left dir-ltr shadow-xs">
              <span className="text-[10px] text-slate-500 block font-bold">إجمالي الدخل المحصل</span>
              <span className="text-base sm:text-lg font-black text-indigo-600">
                {totalRevenue.toLocaleString()} {currency}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 📊 Today's WhatsApp vs POS Orders Breakdown */}
      <div className="bg-white text-slate-800 rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-200">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <span>مقارنة قنوات الطلب: الواتساب 💬 مقابل الكاشير والصالون 💻</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                تحليل مباشر لحجم المبيعات ومصدر الطلبات المسجلة
              </p>
            </div>
          </div>
          <span className="text-xs font-black bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full">
            إجمالي الطلبات: {totalOrdersCount} طلب ({totalRevenue.toLocaleString()} {currency})
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* WhatsApp Stats Card */}
          <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-2xl space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black text-emerald-700 flex items-center gap-1.5">
                <MessageSquareText className="w-4 h-4" />
                <span>طلبات الواتساب المباشرة</span>
              </span>
              <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-lg border border-emerald-300">
                {whatsappPct}% من الإجمالي
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black text-slate-900">{whatsappCount} <span className="text-xs font-normal text-slate-500">طلب</span></span>
              <span className="text-sm font-black text-emerald-700">{whatsappRevenue.toLocaleString()} {currency}</span>
            </div>
          </div>

          {/* POS Cashier Stats Card */}
          <div className="bg-indigo-50/70 border border-indigo-200 p-4 rounded-2xl space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black text-indigo-700 flex items-center gap-1.5">
                <Monitor className="w-4 h-4" />
                <span>طلبات الكاشير والصالة المباشرة</span>
              </span>
              <span className="text-xs font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-lg border border-indigo-300">
                {posPct}% من الإجمالي
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black text-slate-900">{posCount} <span className="text-xs font-normal text-slate-500">طلب</span></span>
              <span className="text-sm font-black text-indigo-700">{posRevenue.toLocaleString()} {currency}</span>
            </div>
          </div>
        </div>

        {/* Visual Percentage Comparison Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-extrabold text-slate-600">
            <span>الواتساب: {whatsappPct}%</span>
            <span>الكاشير: {posPct}%</span>
          </div>
          <div className="h-3.5 w-full bg-white rounded-full overflow-hidden flex border border-slate-200">
            <div 
              style={{ width: `${whatsappPct}%` }} 
              className="bg-emerald-500 transition-all duration-500 h-full" 
              title={`طلبات الواتساب: ${whatsappPct}%`}
            />
            <div 
              style={{ width: `${posPct}%` }} 
              className="bg-indigo-500 transition-all duration-500 h-full" 
              title={`طلبات الكاشير: ${posPct}%`}
            />
          </div>
        </div>
      </div>

      {/* 📅 Last 30 Days Zero-Quota Insights */}
      <Last30DaysInsightsPanel
        orders={orders}
        menuItems={menuItems}
        currency={currency}
      />

      {/* 📈 Full Recharts Analytics Card */}
      <AnalyticsCard 
        currency={currency} 
        orders={orders} 
        menuItems={menuItems} 
      />

    </div>
  );
};
