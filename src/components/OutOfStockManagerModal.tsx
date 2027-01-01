import React, { useState } from 'react';
import { MenuItem, Category, SiteSettings } from '../types';
import { X, Search, AlertOctagon, CheckCircle2, ShieldAlert, Sparkles, RefreshCw } from 'lucide-react';
import { SafeImage } from './SafeImage';

interface OutOfStockManagerModalProps {
  isOpen: boolean;
  menuItems: MenuItem[];
  categories?: Category[];
  siteSettings: SiteSettings;
  onClose: () => void;
  onToggleItemAvailability: (itemId: number) => void;
}

export const OutOfStockManagerModal: React.FC<OutOfStockManagerModalProps> = ({
  isOpen,
  menuItems,
  categories = [],
  siteSettings,
  onClose,
  onToggleItemAvailability,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterMode, setFilterMode] = useState<'all' | 'out_only' | 'available_only'>('all');

  if (!isOpen) return null;

  const outOfStockItems = menuItems.filter(i => i.status === 'out_of_stock');
  const availableItems = menuItems.filter(i => i.status !== 'out_of_stock');

  const filteredItems = menuItems.filter(item => {
    // Search query filter
    const matchesSearch = !searchQuery.trim() || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.desc && item.desc.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()));

    // Category filter
    const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;

    // Mode filter
    const matchesMode = 
      filterMode === 'all' ? true :
      filterMode === 'out_only' ? item.status === 'out_of_stock' :
      item.status !== 'out_of_stock';

    return matchesSearch && matchesCat && matchesMode;
  });

  return (
    <div className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-cairo dir-rtl">
      <div className="bg-[#18181b] border border-zinc-700 rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-scaleUp text-zinc-100">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800 flex items-center justify-between bg-white/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center text-2xl font-black shadow">
              🚫
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base text-zinc-100">
                  إدارة نفاد الأطباق الفوري (86'd Management)
                </h3>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  outOfStockItems.length > 0 
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}>
                  {outOfStockItems.length} أطباق غير متوفرة
                </span>
              </div>
              <p className="text-xs text-zinc-600 mt-0.5">
                تحديث لحظي يُعطل الصنف فوراً في منيو الـ QR وكاشير الـ POS وتابلت النادل لمنع إحراج الصالة.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white hover:bg-zinc-700 text-zinc-800 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Notice Banner */}
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2.5 flex items-center gap-2 text-xs text-amber-300">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            عند الضغط على أي طبق، سيتم تحويل حالته فوراً بين (متوفر 🟢) و (نفد من المطبخ 🔴) دون الحاجة لإعادة تشغيل النظام.
          </span>
        </div>

        {/* Filter and Search Bar */}
        <div className="p-3 bg-white/60 border-b border-zinc-800 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-zinc-600 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن طبق أو مشروب للتحكم بتوفره في المطبخ..."
                className="w-full bg-white border border-zinc-700 rounded-xl pr-9 pl-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-400 font-bold transition"
              />
            </div>

            {/* Quick status filter pills */}
            <div className="flex items-center bg-white p-1 rounded-xl border border-zinc-800 shrink-0 text-xs">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                  filterMode === 'all' ? 'bg-white text-amber-300' : 'text-zinc-600 hover:text-white'
                }`}
              >
                الكل ({menuItems.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('out_only')}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                  filterMode === 'out_only' ? 'bg-rose-500 text-white font-black' : 'text-rose-400 hover:text-white'
                }`}
              >
                النافذة 🚫 ({outOfStockItems.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('available_only')}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                  filterMode === 'available_only' ? 'bg-emerald-500 text-white font-black' : 'text-emerald-400 hover:text-white'
                }`}
              >
                المتوفرة ✅ ({availableItems.length})
              </button>
            </div>
          </div>
        </div>

        {/* Dishes List */}
        <div className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-2">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-zinc-600 space-y-2">
              <div className="text-3xl">🔍</div>
              <p className="text-xs font-bold">لا توجد أصناف مطابقة للبحث أو الفلتر المحدد.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredItems.map(item => {
                const isOut = item.status === 'out_of_stock';
                return (
                  <div
                    key={item.id}
                    onClick={() => onToggleItemAvailability(item.id)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isOut
                        ? 'bg-rose-950/30 border-rose-600/50 hover:border-rose-500 shadow-md shadow-rose-950/30'
                        : 'bg-white/80 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center text-xl shrink-0 border ${
                        isOut ? 'bg-rose-950/60 border-rose-600/40 grayscale' : 'bg-white border-zinc-700'
                      }`}>
                        <SafeImage
                          src={item.imgUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          fallbackNode={<span>{item.icon || '🍽️'}</span>}
                        />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <h4 className={`text-xs font-black truncate ${isOut ? 'text-rose-200 line-through' : 'text-zinc-100'}`}>
                          {item.name}
                        </h4>
                        <div className="flex items-center gap-2 text-[10px]">
                          <span className="text-amber-400 font-bold">
                            {item.price} {siteSettings.currency}
                          </span>
                          {item.category && (
                            <span className="text-zinc-600 bg-white px-1.5 py-0.5 rounded">
                              {item.category}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Toggle Button Badge */}
                    <div className="shrink-0 flex items-center gap-1.5">
                      {isOut ? (
                        <span className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-[11px] shadow flex items-center gap-1">
                          <AlertOctagon className="w-3.5 h-3.5" />
                          <span>نفد 86'd</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-black text-[11px] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>متوفر</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-zinc-800 flex justify-between items-center shrink-0">
          <div className="text-[11px] text-zinc-600">
            إجمالي قائمة الأطباق: <strong className="text-zinc-200">{menuItems.length}</strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black rounded-xl text-xs transition shadow cursor-pointer active:scale-95"
          >
            إغلاق وحفظ
          </button>
        </div>

      </div>
    </div>
  );
};
