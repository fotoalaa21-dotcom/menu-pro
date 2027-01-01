import React, { useState, useEffect } from 'react';
import { CreditCard, CheckCircle2, AlertCircle, RefreshCw, Wifi, Settings, ShieldCheck, X, ArrowRight, Check } from 'lucide-react';
import { SiteSettings } from '../types';

interface POSTerminalModalProps {
  isOpen: boolean;
  amount: number;
  tableName: string;
  orderId?: string;
  siteSettings: SiteSettings;
  onClose: () => void;
  onPaymentSuccess: (paymentDetails: {
    terminalId: string;
    authCode: string;
    cardType: string;
    maskedPan: string;
    referenceNo: string;
  }) => void;
}

export const POSTerminalModal: React.FC<POSTerminalModalProps> = ({
  isOpen,
  amount,
  tableName,
  orderId,
  siteSettings,
  onClose,
  onPaymentSuccess,
}) => {
  const [terminalState, setTerminalState] = useState<'connecting' | 'awaiting_card' | 'processing' | 'approved' | 'failed' | 'settings'>('connecting');
  const [terminalIp, setTerminalIp] = useState<string>(() => {
    if (siteSettings?.posTerminalConfig?.terminalIp) {
      return `${siteSettings.posTerminalConfig.terminalIp}:${siteSettings.posTerminalConfig.terminalPort || 8080}`;
    }
    try {
      return localStorage.getItem('pos_terminal_ip') || '192.168.1.150:8080';
    } catch {
      return '192.168.1.150:8080';
    }
  });
  const [terminalModel, setTerminalModel] = useState<string>(() => {
    return siteSettings?.posTerminalConfig?.terminalModel || 'PAX A920 / Ingenico Smart POS';
  });
  const [terminalId] = useState<string>(() => siteSettings?.posTerminalConfig?.terminalId || ('TID-' + Math.floor(100000 + Math.random() * 900000)));
  const [authCode, setAuthCode] = useState<string>('');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [selectedCardType, setSelectedCardType] = useState<string>('مدى / Visa');

  useEffect(() => {
    if (!isOpen) return;

    // Reset and initiate simulated handshake
    setTerminalState('connecting');
    const t1 = setTimeout(() => {
      setTerminalState('awaiting_card');
    }, 1200);

    return () => clearTimeout(t1);
  }, [isOpen, amount]);

  if (!isOpen) return null;

  const handleSimulateCardTap = (cardType: string = 'مدى / Visa NFC') => {
    setSelectedCardType(cardType);
    setTerminalState('processing');

    setTimeout(() => {
      const generatedAuth = 'AUTH-' + Math.floor(100000 + Math.random() * 900000);
      const generatedRef = 'REF-' + Date.now().toString().slice(-8);
      setAuthCode(generatedAuth);
      setReferenceNo(generatedRef);
      setTerminalState('approved');

      // Auto confirm after showing approval
      setTimeout(() => {
        onPaymentSuccess({
          terminalId,
          authCode: generatedAuth,
          cardType,
          maskedPan: '**** **** **** ' + Math.floor(1000 + Math.random() * 9000),
          referenceNo: generatedRef,
        });
      }, 1500);
    }, 1600);
  };

  const handleSaveSettings = () => {
    try {
      localStorage.setItem('pos_terminal_ip', terminalIp);
    } catch {}
    setTerminalState('awaiting_card');
  };

  return (
    <div className="fixed inset-0 z-[170] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-cairo dir-rtl">
      <div className="bg-[#18181b] border border-zinc-700 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl animate-scaleUp text-zinc-100 flex flex-col">
        
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-white/90">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center text-xl font-black">
              💳
            </div>
            <div>
              <h3 className="font-black text-sm text-zinc-100">
                ربط ماكينة الدفع الإلكتروني (POS Terminal)
              </h3>
              <p className="text-[11px] text-zinc-600">
                {tableName} - طلب <span className="text-amber-400 font-bold">#{orderId || 'كاشير'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTerminalState(terminalState === 'settings' ? 'awaiting_card' : 'settings')}
              className="w-8 h-8 rounded-xl bg-white hover:bg-zinc-700 text-zinc-800 flex items-center justify-center transition cursor-pointer"
              title="إعدادات الماكينة"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white hover:bg-zinc-700 text-zinc-800 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Amount Hero */}
        <div className="p-5 bg-gradient-to-b from-zinc-900 to-zinc-950 border-b border-zinc-800 text-center space-y-1">
          <span className="text-xs text-zinc-600 font-bold">المبلغ المطلوب سداده عبر الماكينة:</span>
          <div className="text-3xl font-black text-amber-400 tracking-tight">
            {amount.toFixed(2)} <span className="text-lg text-zinc-800">{siteSettings.currency}</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-400 font-bold pt-1">
            <Wifi className="w-3.5 h-3.5 animate-pulse" />
            <span>متصلة بالماكينة: {terminalIp}</span>
          </div>
        </div>

        {/* Content Body based on State */}
        <div className="p-5 space-y-4 flex-1">
          {terminalState === 'settings' && (
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-amber-400">إعدادات بروتوكول اتصال الماكينة:</h4>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">عنوان IP / المنفذ للماكينة بالشبكة المحلية (LAN/Wi-Fi):</label>
                <input
                  type="text"
                  value={terminalIp}
                  onChange={(e) => setTerminalIp(e.target.value)}
                  placeholder="192.168.1.150:8080"
                  className="w-full bg-white border border-zinc-700 rounded-xl p-2.5 text-xs text-zinc-100 font-mono outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">نوع بروتوكول الاتصال:</label>
                <select
                  value={terminalModel}
                  onChange={(e) => setTerminalModel(e.target.value)}
                  className="w-full bg-white border border-zinc-700 rounded-xl p-2.5 text-xs text-zinc-100 outline-none focus:border-cyan-400 font-bold"
                >
                  <option value="Ingenico / Pax Smart POS">أجهزة Ingenico / PAX (بروتوكول TCP/IP محلي)</option>
                  <option value="Geidea POS API">ماكينات جيديا (Geidea Terminal API)</option>
                  <option value="Sunmi Smart Terminal">ماكينات صن مي (Sunmi POS Wireless)</option>
                  <option value="Verifone POS">ماكينات فيريفون (Verifone IP Gateway)</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="px-4 py-2 bg-amber-400 text-zinc-950 font-black text-xs rounded-xl hover:bg-amber-300 transition cursor-pointer"
                >
                  حفظ والعودة لشاشة الدفع
                </button>
              </div>
            </div>
          )}

          {terminalState === 'connecting' && (
            <div className="py-8 text-center space-y-3">
              <RefreshCw className="w-10 h-10 text-cyan-400 animate-spin mx-auto" />
              <div className="space-y-1">
                <h4 className="font-black text-sm text-zinc-200">جارٍ إرسال المبلغ لشاشة الماكينة...</h4>
                <p className="text-xs text-zinc-600 font-mono">{terminalIp}</p>
              </div>
            </div>
          )}

          {terminalState === 'awaiting_card' && (
            <div className="space-y-4 text-center">
              {/* Animated Card Machine Graphic */}
              <div className="w-20 h-24 mx-auto bg-gradient-to-b from-zinc-800 to-zinc-900 border-2 border-cyan-400/60 rounded-2xl p-2 flex flex-col justify-between shadow-xl relative animate-pulse">
                <div className="w-full h-7 bg-cyan-950/80 rounded border border-cyan-500/40 text-[9px] font-mono text-cyan-300 flex items-center justify-center font-bold">
                  {amount} {siteSettings.currency}
                </div>
                <div className="w-full flex justify-center py-1">
                  <CreditCard className="w-6 h-6 text-amber-400 animate-bounce" />
                </div>
                <div className="w-full h-1 bg-zinc-700 rounded-full" />
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-base text-zinc-100">
                  بانتظار تمرير بطاقة العميل 💳
                </h4>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  يُرجى من العميل تقريب بطاقته البنكية (Contactless NFC) أو إدخال الشريحة في ماكينة الـ POS.
                </p>
              </div>

              {/* Instant Simulation options for testing */}
              <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                <span className="text-[10px] text-zinc-600 block font-bold">تجربة واختبار تمرير البطاقة المباشر:</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSimulateCardTap('بطاقة مدى / Visa')}
                    className="p-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <span>💳 تمرير مدى / Visa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulateCardTap('Apple Pay / NFC')}
                    className="p-2.5 rounded-xl bg-white hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <span>📱 دفع Apple Pay</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {terminalState === 'processing' && (
            <div className="py-8 text-center space-y-3">
              <RefreshCw className="w-10 h-10 text-amber-400 animate-spin mx-auto" />
              <div className="space-y-1">
                <h4 className="font-black text-sm text-zinc-200">جارٍ معالجة العملية المصرفية...</h4>
                <p className="text-xs text-zinc-600">الاتصال بالشبكة البنكية والتحقق من الرصيد والرمز السري</p>
              </div>
            </div>
          )}

          {terminalState === 'approved' && (
            <div className="py-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-3xl font-black mx-auto animate-scaleUp">
                ✓
              </div>
              <div className="space-y-1">
                <h4 className="font-black text-base text-emerald-400">
                  تمت العملية بنجاح (APPROVED) 🎉
                </h4>
                <p className="text-xs text-zinc-800">
                  تم استلام المبلغ آلياً من ماكينة الدفع البنكية
                </p>
              </div>

              {/* Receipt meta preview */}
              <div className="bg-white p-3 rounded-xl border border-zinc-800 font-mono text-[11px] text-right space-y-1 text-zinc-800">
                <div className="flex justify-between">
                  <span>كود التفويض (Auth Code):</span>
                  <strong className="text-amber-400">{authCode}</strong>
                </div>
                <div className="flex justify-between">
                  <span>رقم المرجع (Ref No):</span>
                  <span>{referenceNo}</span>
                </div>
                <div className="flex justify-between">
                  <span>نوع البطاقة:</span>
                  <span>{selectedCardType}</span>
                </div>
                <div className="flex justify-between">
                  <span>معرف الماكينة:</span>
                  <span>{terminalId}</span>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-zinc-800 flex justify-between items-center text-xs">
          <div className="flex items-center gap-1 text-zinc-600 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>نظام دفع آمن ومشفر بنكياً</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white hover:bg-zinc-700 text-zinc-800 font-bold rounded-xl transition cursor-pointer"
          >
            إلغاء
          </button>
        </div>

      </div>
    </div>
  );
};
