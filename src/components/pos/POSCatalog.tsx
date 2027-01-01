import React, { useState, useRef } from 'react';
import {
  LayoutGrid,
  Search,
  Zap,
  ChefHat,
  Receipt,
  Volume2,
  VolumeX,
  Sliders,
  UtensilsCrossed,
  Armchair,
  ShoppingBag,
  Bike,
  Plus,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { MenuItem, Category, Order } from '../../types';
import { POSTablesGrid } from './POSTablesGrid';

interface POSCatalogProps {
  categories: Category[];
  menuItems: MenuItem[];
  filteredItems: MenuItem[];
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedTable: string;
  setSelectedTable?: (table: string) => void;
  posCart: { item: MenuItem; qty: number; notes?: string; modifiers?: string[] }[];
  handleAddToCart: (item: MenuItem) => void;
  setModifyingItem: (val: any) => void;
  isCategoriesDrawerOpen: boolean;
  setIsCategoriesDrawerOpen: (val: boolean) => void;
  activeKitchenOrders: Order[];
  setIsKitchenOrdersModalOpen: (val: boolean) => void;
  setShowPaymentArchiveModal: (val: boolean) => void;
  toggleSoundMute: () => void;
  isSoundMuted: boolean;
  currency: string;
  mobileActiveTab: 'catalog' | 'cart';
  handleSelectOrderType?: (type: 'takeaway' | 'dinein' | 'delivery') => void;
  setIsFloorMapModalOpen?: (val: boolean) => void;
  allTables?: string[];
  activeTableOrders?: Order[];
  handleLoadTable?: (order: Order) => void;
  orderType?: 'dinein' | 'takeaway' | 'delivery';
  setOrderType?: (type: 'dinein' | 'takeaway' | 'delivery') => void;
}

export const POSCatalog: React.FC<POSCatalogProps> = ({
  categories,
  menuItems,
  filteredItems,
  selectedCategory,
  setSelectedCategory,
  searchQuery,
  setSearchQuery,
  selectedTable,
  setSelectedTable,
  posCart,
  handleAddToCart,
  setModifyingItem,
  isCategoriesDrawerOpen,
  setIsCategoriesDrawerOpen,
  activeKitchenOrders,
  setIsKitchenOrdersModalOpen,
  setShowPaymentArchiveModal,
  toggleSoundMute,
  isSoundMuted,
  currency,
  mobileActiveTab,
  handleSelectOrderType,
  setIsFloorMapModalOpen,
  allTables = [],
  activeTableOrders = [],
  handleLoadTable,
  orderType = 'takeaway',
  setOrderType,
}) => {
  const [isLocationDropdownOpen, setIsLocationDropdownOpen] = useState(false);
  const [activeCatalogTab, setActiveCatalogTab] = useState<'catalog' | 'tables'>('catalog');
  const categoryScrollRef = useRef<HTMLDivElement>(null);

  const scrollCategories = (direction: 'left' | 'right') => {
    if (categoryScrollRef.current) {
      const el = categoryScrollRef.current;
      // In RTL, moving left means revealing categories further to the left
      const delta = direction === 'left' ? -220 : 220;
      el.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  return (
    <div
      id="pos-catalog-column"
      className={`${
        mobileActiveTab === 'cart' ? 'hidden md:flex' : 'flex'
      } flex-1 min-w-0 min-h-0 h-full flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm p-2 sm:p-3 overflow-hidden`}
    >
      {/* Top Search, Mode & View Switch Bar */}
      <div className="flex flex-wrap items-center gap-2 mb-2 shrink-0">
        {/* View Switcher: Items vs Tables */}
        <div className="flex bg-white p-1 rounded-xl border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setActiveCatalogTab('catalog')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
              activeCatalogTab === 'catalog'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>🍽️ الأصناف</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/10 font-mono">
              {menuItems.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveCatalogTab('tables')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
              activeCatalogTab === 'tables'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Armchair className="w-3.5 h-3.5" />
            <span>الصالة والطاولات</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/10 font-mono">
              {allTables.length}
            </span>
          </button>
        </div>

        {/* Location / Order Type Interactive Dropdown */}
        <div className="relative shrink-0">
          <button
            id="btn-pos-location-selector"
            type="button"
            onClick={() => setIsLocationDropdownOpen(!isLocationDropdownOpen)}
            className="bg-amber-50 hover:bg-amber-100 border border-amber-400 text-amber-950 px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition cursor-pointer active:scale-95"
          >
            <span className="text-amber-800 font-bold">الخدمة:</span>
            <span className="font-extrabold">{selectedTable}</span>
            <span className="text-[10px] text-amber-700">▼</span>
          </button>

          {isLocationDropdownOpen && (
            <div className="absolute top-full right-0 mt-1.5 w-52 bg-white border border-slate-700 rounded-xl shadow-2xl p-1.5 z-50 text-white animate-in fade-in slide-in-from-top-2">
              <div className="text-[10px] font-bold text-slate-600 px-2 py-1 border-b border-slate-800">
                اختر نوع الخدمة / الصالة:
              </div>
              <button
                type="button"
                onClick={() => {
                  if (handleSelectOrderType) handleSelectOrderType('takeaway');
                  setIsLocationDropdownOpen(false);
                }}
                className={`w-full text-right px-2.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer my-0.5 ${
                  selectedTable.includes('سفري') ? 'bg-amber-500 text-slate-950 font-black' : 'hover:bg-white text-slate-800'
                }`}
              >
                <span>🛍️ طلب سفري (Takeaway)</span>
                <span className="text-[9px] opacity-75">سريع</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (handleSelectOrderType) handleSelectOrderType('dinein');
                  setActiveCatalogTab('tables');
                  setIsLocationDropdownOpen(false);
                }}
                className={`w-full text-right px-2.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer my-0.5 ${
                  selectedTable.includes('طاولة') ? 'bg-amber-500 text-slate-950 font-black' : 'hover:bg-white text-slate-800'
                }`}
              >
                <span>🪑 طاولات الصالة (25 طاولة)</span>
                <span className="text-[9px] opacity-75">خريطة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (handleSelectOrderType) handleSelectOrderType('delivery');
                  setIsLocationDropdownOpen(false);
                }}
                className={`w-full text-right px-2.5 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer my-0.5 ${
                  selectedTable.includes('توصيل') ? 'bg-amber-500 text-slate-950 font-black' : 'hover:bg-white text-slate-800'
                }`}
              >
                <span>🚚 توصيل خارجي (Delivery)</span>
                <span className="text-[9px] opacity-75">عميل</span>
              </button>
            </div>
          )}
        </div>

        {/* Search Input Field */}
        <div className="flex-1 min-w-[180px] relative">
          <input
            id="input-pos-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSearchQuery('');
            }}
            placeholder="ابحث عن وجبة، صنف، مكونات..."
            className="w-full bg-white text-slate-800 placeholder-slate-400 text-xs rounded-xl pr-3 pl-8 py-2 border border-slate-200 focus:outline-none focus:bg-white focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition font-bold"
          />
          <Search className="w-4 h-4 text-slate-600 absolute left-2.5 top-2.5 pointer-events-none" />
          {searchQuery && (
            <button
              id="btn-pos-clear-search"
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-7 top-2 text-slate-600 hover:text-slate-700 text-xs cursor-pointer font-bold"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* When in Tables Mode: Show POSTablesGrid inside scrollable container */}
      {activeCatalogTab === 'tables' ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-1">
          <POSTablesGrid
            orderType={orderType}
            selectedTable={selectedTable}
            setSelectedTable={(tbl) => {
              if (setSelectedTable) setSelectedTable(tbl);
              setActiveCatalogTab('catalog');
            }}
            setOrderType={(t) => {
              if (setOrderType) setOrderType(t);
            }}
            allTables={allTables}
            activeTableOrders={activeTableOrders}
            handleSelectOrderType={(type) => {
              if (handleSelectOrderType) handleSelectOrderType(type);
              if (type !== 'dinein') setActiveCatalogTab('catalog');
            }}
            handleLoadTable={(ord) => {
              if (handleLoadTable) handleLoadTable(ord);
              setActiveCatalogTab('catalog');
            }}
            currency={currency}
          />
        </div>
      ) : (
        <>
          {/* Always Visible Category Horizontal Scroll Ribbon with Navigation Arrows */}
          <div className="flex items-center gap-1 mb-1.5 shrink-0 w-full">
            {/* Right Scroll Arrow (الرجوع لبداية الأصناف يميناً) */}
            <button
              id="btn-category-scroll-right"
              type="button"
              onClick={() => scrollCategories('right')}
              className="p-1 sm:p-1.5 rounded-xl bg-white hover:bg-amber-500 text-slate-700 hover:text-slate-950 border border-slate-200 transition cursor-pointer shadow-2xs active:scale-90 shrink-0 flex items-center justify-center"
              title="تمرير الأصناف لليمين"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
            </button>

            {/* Scrollable Category Ribbon */}
            <div
              ref={categoryScrollRef}
              id="pos-category-pills-bar"
              className="flex-1 min-w-0 bg-white border border-slate-200 rounded-xl p-1 flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar shadow-2xs scroll-smooth"
            >
              <button
                id="category-pill-all"
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-black shrink-0 transition flex items-center gap-1 cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-white text-slate-900 border border-slate-200 shadow-xs shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-white border border-slate-200'
                }`}
              >
                <span>🍽️</span>
                <span>جميع الأصناف</span>
                <span
                  className={`text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full font-mono font-black ${
                    selectedCategory === 'all' ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-600'
                  }`}
                >
                  {menuItems.length}
                </span>
              </button>
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat.name;
                const count = menuItems.filter((i) => i.category === cat.name).length;
                return (
                  <button
                    key={cat.id || cat.name}
                    id={`category-pill-${cat.id || cat.name}`}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-black shrink-0 transition flex items-center gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-500'
                        : 'bg-white text-slate-700 hover:bg-white border border-slate-200'
                    }`}
                  >
                    <span>{cat.icon || '🍴'}</span>
                    <span>{cat.name}</span>
                    <span
                      className={`text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                        isSelected ? 'bg-white text-slate-900 border border-slate-200' : 'bg-white text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Left Scroll Arrow (متابعة الأصناف يساراً) */}
            <button
              id="btn-category-scroll-left"
              type="button"
              onClick={() => scrollCategories('left')}
              className="p-1 sm:p-1.5 rounded-xl bg-white hover:bg-amber-500 text-slate-700 hover:text-slate-950 border border-slate-200 transition cursor-pointer shadow-2xs active:scale-90 shrink-0 flex items-center justify-center"
              title="تمرير الأصناف لليسار"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Products Grid - Scrollable In Place with Fixed Boundaries */}
          <div id="pos-products-scroll-area" className="flex-1 min-h-0 overflow-y-auto p-1">
            {filteredItems.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-slate-600 space-y-2 py-12">
                <UtensilsCrossed className="w-12 h-12 text-slate-800 stroke-1" />
                <p className="font-bold text-sm text-slate-500">لا توجد أطباق تطابق البحث أو التصنيف المحدد</p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-amber-600 hover:underline font-bold cursor-pointer"
                  >
                    مسح كلمات البحث
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-1.5 sm:gap-2 pb-2">
                {filteredItems.map((item) => {
                  const isOut = item.status === 'out_of_stock';
                  const inCartCount = posCart.filter((c) => c.item.id === item.id).reduce((s, c) => s + c.qty, 0);

                  return (
                    <div
                      key={item.id}
                      id={`product-card-${item.id}`}
                      onClick={() => !isOut && handleAddToCart(item)}
                      className={`group relative flex flex-col justify-between p-1.5 sm:p-2 rounded-xl border transition-all duration-150 cursor-pointer text-right select-none ${
                        isOut
                          ? 'bg-white/80 border-slate-200 opacity-60 cursor-not-allowed'
                          : inCartCount > 0
                          ? 'bg-amber-50/80 border-amber-400 shadow-xs hover:border-amber-500 hover:shadow-md'
                          : 'bg-white border-slate-200/90 hover:border-amber-400 hover:shadow-md'
                      }`}
                    >
                      {/* Top Sliders Button for customization */}
                      <div className="flex items-center justify-between gap-1 mb-1">
                        {!isOut ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setModifyingItem({
                                item,
                                modifiers: [],
                                notes: '',
                              });
                            }}
                            className="p-1 rounded-md bg-amber-50 hover:bg-amber-500 text-amber-600 hover:text-slate-950 border border-amber-300 transition cursor-pointer shadow-2xs active:scale-90"
                            title="تخصيص الخيارات وملاحظات الشيف"
                          >
                            <Sliders className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[2.5]" />
                          </button>
                        ) : (
                          <span className="text-[9px] font-black bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded-md">
                            غير متوفر
                          </span>
                        )}

                        {inCartCount > 0 && (
                          <span className="text-[10px] font-black bg-amber-500 text-slate-950 px-1.5 sm:px-2 py-0.5 rounded-full shadow-2xs font-mono">
                            {inCartCount}
                          </span>
                        )}
                      </div>

                      {/* Image / Icon with fixed controlled height for widescreen display */}
                      <div className="w-full h-16 sm:h-20 md:h-20 lg:h-24 rounded-lg bg-white flex items-center justify-center overflow-hidden mb-1 sm:mb-1.5 relative">
                        {item.imgUrl ? (
                          <img
                            src={item.imgUrl}
                            alt={item.name}
                            className={`w-full h-full object-cover group-hover:scale-105 transition duration-200 ${
                              isOut ? 'grayscale' : ''
                            }`}
                          />
                        ) : (
                          <span className="text-2xl sm:text-3xl group-hover:scale-110 transition duration-150">
                            {item.icon || '🍽️'}
                          </span>
                        )}
                      </div>

                      {/* Title & Price */}
                      <div className="text-center mt-auto">
                        <h4 className="font-extrabold text-[11px] sm:text-xs text-slate-900 line-clamp-1 leading-tight">{item.name}</h4>
                        <div className="mt-0.5 flex items-center justify-center gap-1">
                          <span className="font-black text-xs text-rose-600 font-mono">
                            {item.price.toFixed(0)} {currency}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
