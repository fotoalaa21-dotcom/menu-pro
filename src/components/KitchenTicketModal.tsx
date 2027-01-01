import React, { useState } from 'react';
import { Order, SiteSettings } from '../types';
import { Printer, X, Copy, Check, SlidersHorizontal, Flame, Coffee, Utensils, Cake, ShieldCheck } from 'lucide-react';

interface KitchenTicketModalProps {
  order: Order | null;
  siteSettings: SiteSettings;
  initialStation?: 'all' | 'grill' | 'beverage' | 'dessert' | 'kitchen';
  onClose: () => void;
}

export const KitchenTicketModal: React.FC<KitchenTicketModalProps> = ({
  order,
  siteSettings,
  initialStation = 'all',
  onClose,
}) => {
  const [targetStation, setTargetStation] = useState<'all' | 'grill' | 'beverage' | 'dessert' | 'kitchen'>(initialStation);
  const [copied, setCopied] = useState<boolean>(false);
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');

  if (!order) return null;

  // Filter items based on selected station
  const stationItems = order.items.filter(item => {
    if (targetStation === 'all') return true;
    const itemSt = item.station || 'kitchen';
    return itemSt === targetStation;
  });

  const getStationTitle = (st: string) => {
    switch (st) {
      case 'grill':
        return 'قسم المشاوي والشواء 🔥 (GRILL STATION)';
      case 'beverage':
        return 'قسم المشروبات والبار 🥤 (BAR & BEVERAGES)';
      case 'dessert':
        return 'قسم الحلويات والمخبوزات 🍰 (PASTRY & DESSERTS)';
      case 'kitchen':
        return 'المطبخ الرئيسي والساخن 🍳 (MAIN KITCHEN)';
      default:
        return 'تذكرة المطبخ الشاملة 👨‍🍳 (ALL STATIONS)';
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const generateRawESCPOS = () => {
    const divider = '------------------------------------------\n';
    let text = `*** ${siteSettings.brandName || 'RESTAURANT'} ***\n`;
    text += `   ${getStationTitle(targetStation)}\n`;
    text += divider;
    text += `طلب رقم: #${order.id}\n`;
    text += `المكان: ${order.table}  |  النوع: ${order.type || 'صالة'}\n`;
    text += `الوقت: ${order.time || new Date().toLocaleTimeString('ar-EG-u-nu-latn')}\n`;
    text += divider;
    stationItems.forEach((item, idx) => {
      text += `[${idx + 1}] (${item.qty}x) ${item.name}\n`;
      if (item.modifiers && item.modifiers.length > 0) {
        text += `    * ${item.modifiers.join(' , ')}\n`;
      }
      if (item.notes) {
        text += `    * ملاحظة: ${item.notes}\n`;
      }
    });
    text += divider;
    text += `إجمالي الأصناف: ${stationItems.reduce((sum, i) => sum + i.qty, 0)} قطع\n`;
    text += `*** نهاية بون المطبخ ***\n`;
    return text;
  };

  const handleCopyRaw = () => {
    const text = generateRawESCPOS();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-cairo dir-rtl">
      {/* Container */}
      <div className="bg-[#18181b] border border-zinc-700 rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-scaleUp text-zinc-100">
        
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-white/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center text-xl font-black">
              🖨️
            </div>
            <div>
              <h3 className="font-black text-sm text-zinc-100 flex items-center gap-2">
                طباعة بون المطبخ الحراري (ESC/POS)
              </h3>
              <p className="text-[11px] text-zinc-600">
                طلب <span className="text-amber-400 font-bold">#{order.id}</span> - {order.table}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white hover:bg-zinc-700 text-zinc-800 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Station Filter Pills */}
        <div className="p-3 bg-white/50 border-b border-zinc-800 flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-none">
          <span className="text-[11px] font-bold text-zinc-600 shrink-0 ml-1">توجيه الطابعة:</span>
          <button
            type="button"
            onClick={() => setTargetStation('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
              targetStation === 'all'
                ? 'bg-amber-400 text-zinc-950 font-black shadow'
                : 'bg-white text-zinc-800 hover:bg-zinc-700'
            }`}
          >
            كامل الطلب
          </button>
          <button
            type="button"
            onClick={() => setTargetStation('grill')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer ${
              targetStation === 'grill'
                ? 'bg-rose-500 text-white font-black shadow'
                : 'bg-white text-zinc-800 hover:bg-zinc-700'
            }`}
          >
            <Flame className="w-3 h-3 text-orange-400" /> طابعة المشاوي
          </button>
          <button
            type="button"
            onClick={() => setTargetStation('beverage')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer ${
              targetStation === 'beverage'
                ? 'bg-cyan-500 text-white font-black shadow'
                : 'bg-white text-zinc-800 hover:bg-zinc-700'
            }`}
          >
            <Coffee className="w-3 h-3 text-cyan-400" /> طابعة البار
          </button>
          <button
            type="button"
            onClick={() => setTargetStation('kitchen')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer ${
              targetStation === 'kitchen'
                ? 'bg-amber-500 text-zinc-950 font-black shadow'
                : 'bg-white text-zinc-800 hover:bg-zinc-700'
            }`}
          >
            <Utensils className="w-3 h-3" /> طابعة المطبخ
          </button>
          <button
            type="button"
            onClick={() => setTargetStation('dessert')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer ${
              targetStation === 'dessert'
                ? 'bg-pink-500 text-white font-black shadow'
                : 'bg-white text-zinc-800 hover:bg-zinc-700'
            }`}
          >
            <Cake className="w-3 h-3 text-pink-300" /> طابعة الحلويات
          </button>
        </div>

        {/* Paper format selector */}
        <div className="px-4 py-2 bg-white/40 flex justify-between items-center text-xs text-zinc-600 border-b border-zinc-800/80">
          <span className="flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3" /> مقاس رول الورق الحراري:
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPaperWidth('80mm')}
              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                paperWidth === '80mm' ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40' : 'bg-white text-zinc-600'
              }`}
            >
              80 مم (قياسي)
            </button>
            <button
              type="button"
              onClick={() => setPaperWidth('58mm')}
              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                paperWidth === '58mm' ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40' : 'bg-white text-zinc-600'
              }`}
            >
              58 مم (صغير)
            </button>
          </div>
        </div>

        {/* Slip Preview Area */}
        <div className="p-4 overflow-y-auto flex-1 flex justify-center bg-white/70">
          <div 
            id="thermal-kitchen-slip"
            className={`bg-[#fbfbf9] text-zinc-950 p-5 rounded-xl shadow-inner font-mono text-xs border border-zinc-300 transition-all ${
              paperWidth === '80mm' ? 'w-[300px]' : 'w-[230px]'
            }`}
            style={{ fontFamily: 'Courier New, monospace, Cairo' }}
          >
            {/* Top Zig-Zag or Line */}
            <div className="text-center font-bold text-[11px] tracking-wider pb-1 border-b border-dashed border-zinc-400">
              *** {siteSettings.brandName || 'المطعم'} ***
            </div>

            {/* Station Header */}
            <div className="py-2 text-center border-b border-zinc-950">
              <div className="font-extrabold text-xs uppercase tracking-wide">
                {getStationTitle(targetStation)}
              </div>
              <div className="text-[10px] text-zinc-600 font-sans mt-0.5">
                تذكرة إعداد فورية للشيف
              </div>
            </div>

            {/* Order Meta */}
            <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-1 text-[11px]">
              <div className="flex justify-between font-black">
                <span>طلب: #{order.id}</span>
                <span className="bg-white text-slate-900 border border-slate-200 px-1.5 py-0.5 rounded text-[10px]">
                  {order.type || 'صالة'}
                </span>
              </div>
              <div className="flex justify-between font-black text-sm text-zinc-900">
                <span>المكان:</span>
                <span className="underline decoration-2">{order.table}</span>
              </div>
              <div className="flex justify-between text-[10px] text-zinc-600">
                <span>الوقت والتاريخ:</span>
                <span>{order.time || new Date().toLocaleTimeString('ar-EG-u-nu-latn')}</span>
              </div>
            </div>

            {/* Items List */}
            <div className="py-2.5 space-y-3">
              {stationItems.length === 0 ? (
                <div className="text-center py-4 text-zinc-500 font-sans text-xs">
                  لا توجد أصناف تابعة لمحطة ({getStationTitle(targetStation)}) في هذا الطلب.
                </div>
              ) : (
                stationItems.map((item, idx) => (
                  <div key={idx} className="border-b border-zinc-200 pb-2 last:border-b-0">
                    <div className="flex items-start justify-between gap-1 text-xs">
                      <span className="font-black text-sm shrink-0 bg-zinc-200 px-1.5 py-0.5 rounded">
                        {item.qty}x
                      </span>
                      <span className="font-extrabold text-sm flex-1 text-right mr-1.5 leading-snug">
                        {item.name}
                      </span>
                    </div>

                    {/* Modifiers */}
                    {item.modifiers && item.modifiers.length > 0 && (
                      <div className="mt-1 mr-6 text-[10px] font-bold text-rose-800 bg-rose-50 p-1 rounded border border-rose-200">
                        {item.modifiers.map((m, mIdx) => (
                          <div key={mIdx}>* {m}</div>
                        ))}
                      </div>
                    )}

                    {/* Kitchen Notes */}
                    {item.notes && (
                      <div className="mt-1 mr-6 text-[10px] font-black text-amber-900 bg-amber-100/70 p-1 rounded border border-amber-300">
                        ملاحظة: {item.notes}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Order Total Items */}
            {stationItems.length > 0 && (
              <div className="pt-2 border-t-2 border-zinc-950 flex justify-between font-black text-xs">
                <span>إجمالي عناصر المحطة:</span>
                <span>{stationItems.reduce((sum, i) => sum + i.qty, 0)} قطعة</span>
              </div>
            )}

            {/* Cut line */}
            <div className="mt-4 pt-2 border-t border-dashed border-zinc-400 text-center text-[9px] text-zinc-500">
              - - - - - - - - [ قاطع الورق الحراري ] - - - - - - - -
            </div>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="p-4 bg-white border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyRaw}
            className="px-3 py-2 bg-white hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
            title="نسخ النص للتطبيقات الخارجية"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'تم النسخ!' : 'نسخ كود ESC/POS'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-zinc-700 text-zinc-800 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-zinc-950 font-black rounded-xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4 text-zinc-950" />
              <span>طباعة البون الآن 🖨️</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
