import React from 'react';
import { Armchair, ShoppingBag, Bike } from 'lucide-react';
import { Order } from '../../types';
import { soundEngine } from '../../lib/soundEffects';

interface POSTablesGridProps {
  orderType: 'dinein' | 'takeaway' | 'delivery';
  selectedTable: string;
  setSelectedTable: (table: string) => void;
  setOrderType: (type: 'dinein' | 'takeaway' | 'delivery') => void;
  allTables: string[];
  activeTableOrders: Order[];
  handleSelectOrderType: (type: 'dinein' | 'takeaway' | 'delivery') => void;
  handleLoadTable: (order: Order) => void;
  currency: string;
}

export const POSTablesGrid: React.FC<POSTablesGridProps> = ({
  orderType,
  selectedTable,
  setSelectedTable,
  setOrderType,
  allTables,
  activeTableOrders,
  handleSelectOrderType,
  handleLoadTable,
  currency,
}) => {
  const totalCount = allTables.length;

  return (
    <div
      id="pos-bottom-operational-section"
      className="w-full bg-[#0a0f1d] border border-slate-800 rounded-2xl p-3 sm:p-4 text-white space-y-3.5 shadow-xl mt-3 select-none"
    >
      {/* 3 Main Order Type Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Dine-In Card */}
        <button
          id="btn-pos-dinein-type"
          type="button"
          onClick={() => handleSelectOrderType('dinein')}
          className={`p-3 rounded-2xl border text-right transition cursor-pointer flex items-center justify-between ${
            orderType === 'dinein'
              ? 'bg-amber-500 text-slate-950 font-black shadow-md border-amber-400 ring-2 ring-amber-400'
              : 'bg-white border-slate-800 hover:border-slate-700 text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${orderType === 'dinein' ? 'bg-white text-amber-400' : 'bg-white text-amber-400'}`}>
              <Armchair className="w-5 h-5" />
            </div>
            <div>
              <div className="font-black text-sm">طاولات الصالة (Dine-in)</div>
              <div className={`text-[11px] ${orderType === 'dinein' ? 'text-slate-900 font-bold' : 'text-slate-600'}`}>
                اختيار طاولة معينة في الصالة
              </div>
            </div>
          </div>
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold font-mono ${
            orderType === 'dinein' ? 'bg-white text-amber-400' : 'bg-white text-slate-700'
          }`}>
            {totalCount} طاولات
          </span>
        </button>

        {/* Takeaway Card */}
        <button
          id="btn-pos-takeaway-type"
          type="button"
          onClick={() => handleSelectOrderType('takeaway')}
          className={`p-3 rounded-2xl border text-right transition cursor-pointer flex items-center justify-between ${
            orderType === 'takeaway'
              ? 'bg-amber-500 text-slate-950 font-black shadow-md border-amber-400 ring-2 ring-amber-400'
              : 'bg-white border-slate-800 hover:border-slate-700 text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${orderType === 'takeaway' ? 'bg-white text-amber-400' : 'bg-white text-amber-400'}`}>
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <div className="font-black text-sm">طلب سفري (Takeaway)</div>
              <div className={`text-[11px] ${orderType === 'takeaway' ? 'text-slate-900 font-bold' : 'text-slate-600'}`}>
                استلام مباشر من الكاونتر
              </div>
            </div>
          </div>
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
            orderType === 'takeaway' ? 'bg-white text-amber-400' : 'bg-amber-500/20 text-amber-400'
          }`}>
            سريع ⚡
          </span>
        </button>

        {/* Delivery Card */}
        <button
          id="btn-pos-delivery-type"
          type="button"
          onClick={() => handleSelectOrderType('delivery')}
          className={`p-3 rounded-2xl border text-right transition cursor-pointer flex items-center justify-between ${
            orderType === 'delivery'
              ? 'bg-amber-500 text-slate-950 font-black shadow-md border-amber-400 ring-2 ring-amber-400'
              : 'bg-white border-slate-800 hover:border-slate-700 text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${orderType === 'delivery' ? 'bg-white text-amber-400' : 'bg-white text-amber-400'}`}>
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <div className="font-black text-sm">توصيل خارجي (Delivery)</div>
              <div className={`text-[11px] ${orderType === 'delivery' ? 'text-slate-900 font-bold' : 'text-slate-600'}`}>
                توصيل للمنازل مع سائق
              </div>
            </div>
          </div>
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
            orderType === 'delivery' ? 'bg-white text-amber-400' : 'bg-white text-slate-700'
          }`}>
            عنوان العميل
          </span>
        </button>
      </div>

      {/* Subheader */}
      <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
        <div className="flex items-center gap-2 text-xs font-black text-amber-400">
          <Armchair className="w-4 h-4 text-amber-400" />
          <span>خريطة وطاولات المطعم التشغيلية ({totalCount} طاولة):</span>
        </div>
        <div className="text-[11px] text-slate-600 font-bold">
          [الأخضر = فارغة | الأحمر = مشغولة بها طلب معلق]
        </div>
      </div>

      {/* 25 Tables Grid (NATURALLY EXPANDED DOWNWARD WITH NO INNER SCROLLBAR) */}
      <div
        id="pos-tables-grid-container"
        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 pt-1"
      >
        {allTables.map((tableName) => {
          const activeOrder = activeTableOrders.find((o) => o.table === tableName);
          const isOccupied = Boolean(activeOrder);
          const isSelected = selectedTable === tableName && orderType === 'dinein';

          if (isOccupied && activeOrder) {
            return (
              <div
                key={tableName}
                id={`table-card-occupied-${tableName}`}
                onClick={() => handleLoadTable(activeOrder)}
                className="bg-[#2a0914] border-2 border-rose-500 hover:border-rose-400 rounded-xl p-2.5 transition cursor-pointer flex flex-col justify-between min-h-[82px] shadow-sm text-right group"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="bg-rose-600 text-white px-1.5 py-0.2 rounded font-black text-[9px]">
                    مشغولة 🔴
                  </span>
                  <div className="text-xs font-black text-white flex items-center gap-1">
                    <Armchair className="w-3.5 h-3.5 text-rose-400" />
                    <span>{tableName}</span>
                  </div>
                </div>

                <div className="text-center font-black text-xs text-amber-400 font-mono my-1">
                  {currency} {activeOrder.total?.toFixed(2) || '0.00'}
                </div>

                <div className="flex items-center justify-between text-[10px] text-rose-300">
                  <span className="font-mono">{activeOrder.items?.length || 0} أصناف</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLoadTable(activeOrder);
                    }}
                    className="bg-rose-900 hover:bg-rose-800 text-white px-2 py-0.5 rounded text-[10px] font-black cursor-pointer"
                  >
                    عرض
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={tableName}
              id={`table-card-empty-${tableName}`}
              onClick={() => {
                setSelectedTable(tableName);
                setOrderType('dinein');
                soundEngine.playSuccessSound();
              }}
              className={`rounded-xl p-2.5 transition cursor-pointer flex flex-col justify-between min-h-[82px] text-right ${
                isSelected
                  ? 'bg-amber-500 text-slate-950 font-black ring-2 ring-amber-300 shadow-md border border-amber-400'
                  : 'bg-white/90 border border-slate-800 hover:border-amber-400/80 text-white'
              }`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className={`flex items-center gap-1 font-bold ${isSelected ? 'text-slate-950' : 'text-emerald-400'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-emerald-400'}`} />
                  <span>فارغة</span>
                </span>
                <Armchair className={`w-3.5 h-3.5 ${isSelected ? 'text-slate-950' : 'text-slate-500'}`} />
              </div>

              <div className={`text-xs font-black text-center my-1 ${isSelected ? 'text-slate-950' : 'text-white'}`}>
                {tableName}
              </div>

              <div className={`text-[10px] text-center ${isSelected ? 'text-slate-900 font-bold' : 'text-slate-600'}`}>
                حجز وتحديد
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
