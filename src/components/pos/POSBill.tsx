import React, { useEffect } from 'react';
import {
  Receipt,
  Printer,
  Scale,
  Bike,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  ChefHat,
  Zap,
} from 'lucide-react';
import { MenuItem, SiteSettings } from '../../types';

interface POSBillProps {
  posCart: { item: MenuItem; qty: number; notes?: string; modifiers?: string[] }[];
  selectedTable: string;
  orderType: 'dinein' | 'takeaway' | 'delivery';
  subtotal: number;
  discount: number;
  setDiscount: (d: number) => void;
  tax: number;
  grandTotal: number;
  enableTax?: boolean;
  taxPercentage?: number;
  paymentMethod: string;
  setPaymentMethod: (m: string) => void;
  handleClearCart: () => void;
  handleUpdateQty: (idx: number, delta: number) => void;
  handleRemoveFromCart: (idx: number) => void;
  setModifyingItem: (val: any) => void;
  setIsCheckoutPaymentModalOpen: (val: boolean) => void;
  handleSubmit: (action: 'direct' | 'kitchen' | 'direct_and_print') => void;
  setIsScaleModalOpen: (val: boolean) => void;
  setPrintReceiptData: (val: any) => void;
  setIsPrintModalOpen: (val: boolean) => void;
  custName: string;
  setCustName: (val: string) => void;
  custPhone: string;
  setCustPhone: (val: string) => void;
  custAddress: string;
  setCustAddress: (val: string) => void;
  currency: string;
  siteSettings?: SiteSettings;
  mobileActiveTab: 'catalog' | 'cart';
  setMobileActiveTab?: (tab: 'catalog' | 'cart') => void;
  isLoyalCustomer?: boolean;
}

export const POSBill: React.FC<POSBillProps> = ({
  posCart,
  selectedTable,
  orderType,
  subtotal,
  discount,
  setDiscount,
  tax,
  grandTotal,
  enableTax = true,
  taxPercentage = 15,
  paymentMethod,
  setPaymentMethod,
  handleClearCart,
  handleUpdateQty,
  handleRemoveFromCart,
  setModifyingItem,
  setIsCheckoutPaymentModalOpen,
  handleSubmit,
  setIsScaleModalOpen,
  setPrintReceiptData,
  setIsPrintModalOpen,
  custName,
  setCustName,
  custPhone,
  setCustPhone,
  custAddress,
  setCustAddress,
  currency,
  siteSettings,
  mobileActiveTab,
  setMobileActiveTab,
  isLoyalCustomer = false,
}) => {
  // Ensure selected payment method is active
  useEffect(() => {
    if (paymentMethod === 'شبكة' && siteSettings?.enablePosMachine === false) {
      setPaymentMethod('نقداً');
    } else if (paymentMethod === 'آيبان' && siteSettings?.enableIbanPayment === false) {
      setPaymentMethod('نقداً');
    } else if (paymentMethod === 'qr' && siteSettings?.enableQrPayment === false) {
      setPaymentMethod('نقداً');
    }
  }, [paymentMethod, siteSettings, setPaymentMethod]);
  const totalItemsCount = posCart.reduce((s, c) => s + c.qty, 0);

  return (
    <div
      id="pos-bill-column"
      className={`${
        mobileActiveTab === 'catalog' ? 'hidden md:flex' : 'flex'
      } w-full md:w-[350px] lg:w-[390px] xl:w-[430px] min-w-0 shrink-0 h-full min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden`}
    >
      {/* Header matching POS Terminal theme */}
      <div className="bg-[#0a0f1d] p-2.5 sm:p-3 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {setMobileActiveTab && (
            <button
              type="button"
              onClick={() => setMobileActiveTab('catalog')}
              className="md:hidden px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1 shadow-sm active:scale-95 transition cursor-pointer shrink-0"
              title="العودة لاختيار الأصناف"
            >
              <span>⬅️</span>
              <span>المنيو</span>
            </button>
          )}
          <div>
            <h3 className="font-black text-sm text-white flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-amber-400" />
              <span>الفاتورة ({totalItemsCount})</span>
            </h3>
            <span className="text-[11px] text-amber-400 font-bold block mt-0.5 truncate max-w-[150px] sm:max-w-[190px]">
              طلب كاشير - {selectedTable}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            id="btn-pos-clear-cart"
            type="button"
            onClick={handleClearCart}
            disabled={posCart.length === 0}
            className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer"
            title="مسح الفاتورة"
          >
            مسح
          </button>

          <button
            id="btn-pos-print-receipt-preview"
            type="button"
            onClick={() => {
              if (posCart.length === 0) return;
              setPrintReceiptData({
                cart: [...posCart],
                table: selectedTable,
                subtotal,
                discount,
                tax,
                grandTotal,
                paymentMethod,
                date: new Date().toLocaleTimeString('ar-EG-u-nu-latn'),
              });
              setIsPrintModalOpen(true);
            }}
            disabled={posCart.length === 0}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
            title="طباعة إيصال حراري"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>طباعة</span>
          </button>

          {siteSettings?.enableWeightScale !== false && (
            <button
              id="btn-pos-scale-modal"
              type="button"
              onClick={() => setIsScaleModalOpen(true)}
              className="bg-amber-500 hover:bg-amber-600 text-slate-950 px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition cursor-pointer"
              title="الميزان الإلكتروني"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>ميزان</span>
            </button>
          )}
        </div>
      </div>

      {/* Delivery Customer Fields (when delivery is selected) */}
      {orderType === 'delivery' && (
        <div id="pos-delivery-customer-inputs" className="p-2.5 bg-amber-50/80 border-b border-amber-200 text-xs space-y-1.5 shrink-0">
          <div className="font-extrabold text-amber-900 text-[11px] flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <Bike className="w-3.5 h-3.5" />
              <span>بيانات عميل التوصيل:</span>
            </div>
            {isLoyalCustomer && (
              <span className="text-[10px] font-black bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full shadow-2xs animate-pulse">
                🌟 زبون دائم
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              id="input-delivery-cust-name"
              type="text"
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder="اسم العميل..."
              className="p-1.5 bg-white border border-amber-200 rounded-lg text-xs font-bold outline-none focus:border-amber-500"
            />
            <input
              id="input-delivery-cust-phone"
              type="tel"
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              placeholder="رقم الهاتف..."
              className="p-1.5 bg-white border border-amber-200 rounded-lg text-xs font-bold outline-none focus:border-amber-500"
            />
          </div>
          <input
            id="input-delivery-cust-address"
            type="text"
            value={custAddress}
            onChange={(e) => setCustAddress(e.target.value)}
            placeholder="عنوان التوصيل بالتفصيل..."
            className="w-full p-1.5 bg-white border border-amber-200 rounded-lg text-xs font-bold outline-none focus:border-amber-500"
          />
        </div>
      )}

      {/* Cart Items Area - Independently Scrollable */}
      <div id="pos-cart-items-list" className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
        {posCart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-600 py-8 space-y-1.5">
            <Receipt className="w-9 h-9 text-slate-800 stroke-1" />
            <p className="font-bold text-xs text-slate-500">الفاتورة فارغة - اختر أطباق من القائمة</p>
          </div>
        ) : (
          posCart.map(({ item, qty, notes, modifiers }, idx) => (
            <div
              key={`${item.id}-${idx}`}
              id={`cart-item-row-${idx}`}
              className="flex flex-col p-2 bg-white hover:bg-white/80 rounded-xl border border-slate-200 text-xs transition"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-slate-900 text-xs truncate">{item.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setModifyingItem({
                          item,
                          cartIndex: idx,
                          modifiers: modifiers || [],
                          notes: notes || '',
                        })
                      }
                      className="text-[10px] text-amber-700 bg-amber-100 hover:bg-amber-200 px-1.5 py-0.2 rounded font-bold cursor-pointer shrink-0"
                      title="تعديل الملاحظات"
                    >
                      ملاحظات
                    </button>
                  </div>
                  <div className="text-[11px] text-orange-600 font-extrabold font-mono mt-0.5">
                    {(item.price * qty).toFixed(2)} {currency}
                  </div>
                </div>

                {/* Stepper */}
                <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-lg p-0.5 shadow-2xs">
                  <button
                    id={`btn-cart-minus-${idx}`}
                    type="button"
                    onClick={() => handleUpdateQty(idx, -1)}
                    className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-white active:scale-95 font-black text-sm cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center font-black font-mono text-xs text-slate-900">{qty}</span>
                  <button
                    id={`btn-cart-plus-${idx}`}
                    type="button"
                    onClick={() => handleUpdateQty(idx, 1)}
                    className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-white active:scale-95 font-black text-sm cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <button
                  id={`btn-cart-delete-${idx}`}
                  type="button"
                  onClick={() => handleRemoveFromCart(idx)}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                  title="حذف الصنف"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {(notes || (modifiers && modifiers.length > 0)) && (
                <div className="mt-1 text-[10px] text-slate-500 bg-white/80 p-1 rounded border border-slate-100">
                  {modifiers && modifiers.length > 0 && (
                    <div className="font-semibold text-amber-800">{modifiers.join(' • ')}</div>
                  )}
                  {notes && <div className="italic text-slate-600">"{notes}"</div>}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Bottom Financial Summary & Payment - Fixed at Bottom */}
      <div id="pos-bill-financial-summary" className="p-3 bg-white border-t border-slate-200 space-y-2 text-xs shrink-0 mt-auto">
        <div className="flex justify-between text-slate-600 font-bold">
          <span>المجموع الفرعي:</span>
          <span className="font-mono">{subtotal.toFixed(2)} {currency}</span>
        </div>
        <div className="flex items-center justify-between text-slate-600 font-bold">
          <span>الخصم:</span>
          <div className="flex items-center gap-1">
            <input
              id="input-pos-discount"
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-16 bg-white border border-slate-300 rounded px-2 py-0.5 text-center font-mono font-bold text-xs focus:outline-none focus:border-amber-500"
            />
            <span>{currency}</span>
          </div>
        </div>
        {enableTax !== false && (taxPercentage || 0) > 0 && tax > 0 && (
          <div className="flex justify-between text-slate-600 font-bold">
            <span>ضريبة ({taxPercentage}%):</span>
            <span className="font-mono">{tax.toFixed(2)} {currency}</span>
          </div>
        )}
        <div className="flex justify-between items-center pt-2 border-t border-slate-200">
          <span className="font-extrabold text-slate-900">الإجمالي النهائي:</span>
          <span className="text-lg font-black text-rose-600 font-mono">
            {grandTotal.toFixed(2)} {currency}
          </span>
        </div>

        {/* Payment Methods (Filtered by siteSettings Toggles) */}
        {(() => {
          const availableMethods = [
            { id: 'نقداً', label: 'كاش 💵', enabled: true },
            { id: 'شبكة', label: 'ماكينة 💳', enabled: siteSettings?.enablePosMachine !== false },
            { id: 'آيبان', label: 'آيبان 🏦', enabled: siteSettings?.enableIbanPayment !== false },
            { id: 'qr', label: 'QR 📱', enabled: siteSettings?.enableQrPayment !== false },
          ].filter(m => m.enabled);

          if (availableMethods.length === 0) return null;

          const gridColsClass = availableMethods.length === 1 
            ? 'grid-cols-1' 
            : availableMethods.length === 2 
            ? 'grid-cols-2' 
            : availableMethods.length === 3 
            ? 'grid-cols-3' 
            : 'grid-cols-4';

          return (
            <div className={`grid ${gridColsClass} gap-1 pt-1`}>
              {availableMethods.map((method) => {
                const isSelected = paymentMethod === method.id;
                return (
                  <button
                    key={method.id}
                    id={`btn-payment-method-${method.id}`}
                    type="button"
                    onClick={() => setPaymentMethod(method.id)}
                    className={`py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                      isSelected
                        ? 'border-2 border-emerald-500 text-emerald-700 bg-emerald-50 font-black shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-white'
                    }`}
                  >
                    {method.label}
                  </button>
                );
              })}
            </div>
          );
        })()}

        {/* Wide Settlement Button */}
        <button
          id="btn-pos-settle-and-pay"
          type="button"
          onClick={() => setIsCheckoutPaymentModalOpen(true)}
          disabled={posCart.length === 0}
          className="w-full py-2.5 bg-gradient-to-r from-amber-200 to-amber-300 hover:from-amber-300 hover:to-amber-400 disabled:opacity-40 text-amber-950 font-black text-xs sm:text-sm rounded-xl shadow-xs border border-amber-400/60 flex items-center justify-center gap-2 cursor-pointer transition active:scale-98"
        >
          <CreditCard className="w-4 h-4 text-amber-900" />
          <span>تسوية ودفع الفاتورة ⚡</span>
        </button>

        {/* Bottom 3 Action Buttons */}
        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
          <button
            id="btn-pos-action-kitchen"
            type="button"
            onClick={() => handleSubmit('kitchen')}
            disabled={posCart.length === 0}
            className="py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 shadow-xs"
          >
            <ChefHat className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>للمطبخ 🍳</span>
          </button>
          <button
            id="btn-pos-action-print"
            type="button"
            onClick={() => handleSubmit('direct_and_print')}
            disabled={posCart.length === 0}
            className="py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 shadow-xs"
          >
            <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>طباعة 🖨️</span>
          </button>
          <button
            id="btn-pos-action-pay"
            type="button"
            onClick={() => handleSubmit('direct')}
            disabled={posCart.length === 0}
            className="py-2.5 bg-slate-700 hover:bg-white disabled:opacity-40 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 shadow-xs"
          >
            <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current text-amber-300" />
            <span>دفع ⚡</span>
          </button>
        </div>
      </div>
    </div>
  );
};
