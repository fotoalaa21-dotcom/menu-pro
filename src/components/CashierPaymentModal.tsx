import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Banknote, 
  Building2, 
  Wifi, 
  Settings, 
  CheckCircle2, 
  RefreshCw, 
  Copy, 
  Check, 
  X, 
  ShieldCheck, 
  AlertCircle,
  Cpu,
  Smartphone,
  ArrowRight
} from 'lucide-react';
import { SiteSettings } from '../types';
import { posTerminalSdk, getStoredTerminalConfig, saveStoredTerminalConfig } from '../lib/posTerminalSdk';

export interface PaymentCompletionDetails {
  paymentMethod: string;
  paymentCategory: 'cash' | 'pos_terminal' | 'iban_transfer' | 'online_qr';
  transactionReferenceId: string;
  cashReceived?: number;
  cashChange?: number;
  posTerminalDetails?: {
    terminalId: string;
    authCode: string;
    cardType: string;
    maskedPan: string;
    referenceNo: string;
    connectionType: 'lan_ip' | 'wifi' | 'manual';
    timestamp: string;
  };
  ibanTransferDetails?: {
    bankName: string;
    iban: string;
    transferRef: string;
    senderName?: string;
  };
}

interface CashierPaymentModalProps {
  isOpen: boolean;
  amount: number;
  tableName: string;
  orderId?: string;
  siteSettings: SiteSettings;
  onClose: () => void;
  onConfirmPayment: (details: PaymentCompletionDetails) => void;
}

export const CashierPaymentModal: React.FC<CashierPaymentModalProps> = ({
  isOpen,
  amount,
  tableName,
  orderId,
  siteSettings,
  onClose,
  onConfirmPayment,
}) => {
  // Main payment method tabs: 'cash' | 'pos_terminal' | 'iban_transfer'
  const [activeCategory, setActiveCategory] = useState<'cash' | 'pos_terminal' | 'iban_transfer'>('cash');
  
  // POS Terminal sub-mode: 'terminal_auto' (LAN/Wi-Fi SDK) vs 'manual_card' (دفع يدوي)
  const [terminalMode, setTerminalMode] = useState<'terminal_auto' | 'manual_card'>('terminal_auto');
  
  // POS Communication state
  const [posState, setPosState] = useState<'idle' | 'connecting' | 'awaiting_card' | 'processing' | 'approved' | 'failed'>('idle');
  const [posStatusMessage, setPosStatusMessage] = useState<string>('جارٍ التواصل مع مكينة الدفع...');
  const [posAuthCode, setPosAuthCode] = useState<string>('');
  const [posRefNo, setPosRefNo] = useState<string>('');
  const [posCardType, setPosCardType] = useState<string>('مدى / Visa');
  const [posMaskedPan, setPosMaskedPan] = useState<string>('**** **** **** 3918');

  // Cash calculation
  const [cashGiven, setCashGiven] = useState<string>('');
  
  // IBAN Transfer details
  const [ibanCopied, setIbanCopied] = useState<boolean>(false);
  const [ibanTransferRef, setIbanTransferRef] = useState<string>('TRX-' + Math.floor(100000 + Math.random() * 900000));
  const [ibanSenderName, setIbanSenderName] = useState<string>('');

  // Terminal Settings Drawer
  const [showSettingsDrawer, setShowSettingsDrawer] = useState<boolean>(false);
  const [sdkConfig, setSdkConfig] = useState(() => siteSettings?.posTerminalConfig || getStoredTerminalConfig());
  const [pingStatus, setPingStatus] = useState<{ testing: boolean; result?: string; success?: boolean }>({ testing: false });

  // Terminal IP Display
  const currentTerminalIp = `${sdkConfig.terminalIp}:${sdkConfig.terminalPort}`;

  useEffect(() => {
    if (!isOpen) return;

    if (siteSettings?.posTerminalConfig) {
      setSdkConfig(siteSettings.posTerminalConfig);
    }

    // Reset fields on open
    setCashGiven(amount.toString());
    setPosState('idle');
    setIbanTransferRef('TRX-' + Math.floor(100000 + Math.random() * 900000));
    setShowSettingsDrawer(false);
  }, [isOpen, amount, siteSettings?.posTerminalConfig]);

  if (!isOpen) return null;

  const cashGivenNum = parseFloat(cashGiven) || 0;
  const cashChange = Math.max(0, cashGivenNum - amount);

  // Trigger automated POS payment workflow via SDK
  const handleStartPOSTransaction = () => {
    setPosState('connecting');
    setPosStatusMessage('جارٍ التواصل مع مكينة الدفع...');

    // Simulate LAN/Wi-Fi handshake
    setTimeout(() => {
      setPosState('awaiting_card');
      setPosStatusMessage('بانتظار تمرير بطاقة العميل على الماكينة... (Contactless NFC / Chip)');
    }, 1200);
  };

  // Simulate card tap / customer payment completion
  const handleSimulateCardTap = (cardName: string = 'مدى / Visa NFC') => {
    setPosCardType(cardName);
    setPosState('processing');
    setPosStatusMessage('جارٍ معالجة العملية المصرفية والتحقق مع البنك...');

    setTimeout(() => {
      const generatedAuth = 'AUTH-' + Math.floor(100000 + Math.random() * 900000);
      const generatedRef = 'TXN-POS-' + Math.floor(10000000 + Math.random() * 90000000);
      const randomLast4 = Math.floor(1000 + Math.random() * 9000);

      setPosAuthCode(generatedAuth);
      setPosRefNo(generatedRef);
      setPosMaskedPan(`**** **** **** ${randomLast4}`);
      setPosState('approved');
      setPosStatusMessage('تمت العملية بنجاح واعتماد الدفع البنكي 🎉');
    }, 1500);
  };

  // Test Ping to Terminal
  const handleTestPing = async () => {
    setPingStatus({ testing: true });
    const res = await posTerminalSdk.pingTerminal(sdkConfig.terminalIp, sdkConfig.terminalPort);
    setPingStatus({ testing: false, result: res.message, success: res.success });
  };

  useEffect(() => {
    if (activeCategory === 'pos_terminal' && siteSettings?.enablePosMachine === false) {
      setActiveCategory('cash');
    } else if (activeCategory === 'iban_transfer' && siteSettings?.enableIbanPayment === false) {
      setActiveCategory('cash');
    }
  }, [activeCategory, siteSettings]);

  const handleSaveSdkConfig = () => {
    saveStoredTerminalConfig(sdkConfig);
    setShowSettingsDrawer(false);
  };

  // Copy IBAN
  const restaurantIban = siteSettings.merchantIban || 'SA4420000001234567890123';
  const restaurantBank = siteSettings.bankName || 'مصرف الراجحي / Al Rajhi Bank';
  const handleCopyIban = () => {
    navigator.clipboard.writeText(restaurantIban);
    setIbanCopied(true);
    setTimeout(() => setIbanCopied(false), 2500);
  };

  // Final Confirmation Dispatch
  const handleFinalSubmit = () => {
    if (activeCategory === 'cash') {
      const txnRef = 'TXN-CASH-' + Date.now().toString().slice(-6);
      onConfirmPayment({
        paymentMethod: 'نقداً (كاش)',
        paymentCategory: 'cash',
        transactionReferenceId: txnRef,
        cashReceived: cashGivenNum,
        cashChange: cashChange,
      });
    } else if (activeCategory === 'pos_terminal') {
      if (terminalMode === 'manual_card') {
        const manualRef = 'TXN-CARD-MANUAL-' + Date.now().toString().slice(-6);
        onConfirmPayment({
          paymentMethod: 'بطاقة بنكية (يدوي)',
          paymentCategory: 'pos_terminal',
          transactionReferenceId: manualRef,
          posTerminalDetails: {
            terminalId: 'MANUAL-POS',
            authCode: 'AUTH-MANUAL',
            cardType: 'بطاقة بنكية',
            maskedPan: '**** **** **** 0000',
            referenceNo: manualRef,
            connectionType: 'manual',
            timestamp: new Date().toISOString(),
          },
        });
      } else {
        // POS Terminal Auto
        const finalRef = posRefNo || ('TXN-POS-' + Date.now().toString().slice(-8));
        const finalAuth = posAuthCode || ('AUTH-' + Math.floor(100000 + Math.random() * 900000));
        onConfirmPayment({
          paymentMethod: `ماكينة دفع POS (${posCardType})`,
          paymentCategory: 'pos_terminal',
          transactionReferenceId: finalRef,
          posTerminalDetails: {
            terminalId: sdkConfig.terminalId || 'TID-882190',
            authCode: finalAuth,
            cardType: posCardType,
            maskedPan: posMaskedPan,
            referenceNo: finalRef,
            connectionType: sdkConfig.connectionMode === 'wifi' ? 'wifi' : 'lan_ip',
            timestamp: new Date().toISOString(),
          },
        });
      }
    } else if (activeCategory === 'iban_transfer') {
      const finalRef = ibanTransferRef.trim() || ('TXN-IBAN-' + Date.now().toString().slice(-6));
      onConfirmPayment({
        paymentMethod: `تحويل بنكي آيبان (${restaurantBank})`,
        paymentCategory: 'iban_transfer',
        transactionReferenceId: finalRef,
        ibanTransferDetails: {
          bankName: restaurantBank,
          iban: restaurantIban,
          transferRef: finalRef,
          senderName: ibanSenderName,
        },
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-cairo dir-rtl">
      <div className="bg-[#18181b] border border-zinc-700 rounded-3xl max-w-lg w-full max-h-[94vh] flex flex-col shadow-2xl overflow-hidden animate-scaleUp text-zinc-100">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800 flex items-center justify-between bg-white/95 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center text-xl font-black">
              💰
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-zinc-100">
                تسوية الفاتورة وطريقة التحصيل
              </h3>
              <p className="text-[11px] text-zinc-600">
                طاولة <strong className="text-zinc-200">{tableName}</strong> | الطلب <span className="text-amber-400 font-bold">#{orderId || 'كاشير'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowSettingsDrawer(!showSettingsDrawer)}
              className="p-2 rounded-xl bg-white hover:bg-zinc-700 text-zinc-800 border border-zinc-700 transition cursor-pointer flex items-center gap-1 text-[11px] font-bold"
              title="إعدادات واجهة ماكينة الدفع (SDK)"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">إعدادات الـ SDK</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white hover:bg-zinc-700 text-zinc-800 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Amount Hero Banner */}
        <div className="p-4 bg-gradient-to-b from-zinc-900 via-zinc-900/90 to-zinc-950 border-b border-zinc-800 text-center shrink-0">
          <span className="text-xs text-zinc-600 font-bold">إجمالي المبلغ المطلوب تحصيله:</span>
          <div className="text-3xl sm:text-4xl font-black text-amber-400 tracking-tight mt-0.5">
            {amount.toFixed(2)} <span className="text-base text-zinc-800 font-bold">{siteSettings.currency}</span>
          </div>
        </div>

        {/* Primary Method Tabs: Cash, POS Terminal, IBAN */}
        <div className="p-3 bg-white/60 border-b border-zinc-800 shrink-0">
          {(() => {
            const showPos = siteSettings?.enablePosMachine !== false;
            const showIban = siteSettings?.enableIbanPayment !== false;
            const activeTabsCount = 1 + (showPos ? 1 : 0) + (showIban ? 1 : 0);
            const gridClass = activeTabsCount === 1 ? 'grid-cols-1' : activeTabsCount === 2 ? 'grid-cols-2' : 'grid-cols-3';

            return (
              <div className={`grid ${gridClass} gap-2`}>
                {/* 1. Cash Option */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('cash');
                    setShowSettingsDrawer(false);
                  }}
                  className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex flex-col items-center gap-1 text-center ${
                    activeCategory === 'cash'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-950/40'
                      : 'bg-white border-zinc-800 text-zinc-600 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  <Banknote className={`w-5 h-5 ${activeCategory === 'cash' ? 'text-emerald-400' : 'text-zinc-600'}`} />
                  <span className="font-black text-xs">💵 نقداً (كاش)</span>
                  <span className="text-[10px] opacity-75">دفع يدوي بالصندوق</span>
                </button>

                {/* 2. POS Terminal Option */}
                {showPos && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('pos_terminal');
                      setShowSettingsDrawer(false);
                      if (posState === 'idle') {
                        handleStartPOSTransaction();
                      }
                    }}
                    className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex flex-col items-center gap-1 text-center ${
                      activeCategory === 'pos_terminal'
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300 shadow-md shadow-cyan-950/40'
                        : 'bg-white border-zinc-800 text-zinc-600 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <CreditCard className={`w-5 h-5 ${activeCategory === 'pos_terminal' ? 'text-cyan-400' : 'text-zinc-600'}`} />
                    <span className="font-black text-xs">💳 ماكينة POS</span>
                    <span className="text-[10px] opacity-75">ربط LAN / Wi-Fi</span>
                  </button>
                )}

                {/* 3. IBAN Transfer Option */}
                {showIban && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('iban_transfer');
                      setShowSettingsDrawer(false);
                    }}
                    className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex flex-col items-center gap-1 text-center ${
                      activeCategory === 'iban_transfer'
                        ? 'bg-purple-500/20 border-purple-500 text-purple-300 shadow-md shadow-purple-950/40'
                        : 'bg-white border-zinc-800 text-zinc-600 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <Building2 className={`w-5 h-5 ${activeCategory === 'iban_transfer' ? 'text-purple-400' : 'text-zinc-600'}`} />
                    <span className="font-black text-xs">🏦 تحويل آيبان</span>
                    <span className="text-[10px] opacity-75">تحويل بنكي مباشر</span>
                  </button>
                )}
              </div>
            );
          })()}
        </div>

        {/* Body Section */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          
          {/* Settings Drawer (When clicked) */}
          {showSettingsDrawer && (
            <div className="p-3.5 bg-white border border-zinc-700 rounded-2xl space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-400">
                  <Cpu className="w-4 h-4" />
                  <span>إعدادات واجهة برمجة مكائن الدفع (POS Terminal SDK)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettingsDrawer(false)}
                  className="text-zinc-600 hover:text-white text-xs"
                >
                  إغلاق ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[11px] font-bold text-zinc-600 block mb-1">عنوان IP للماكينة (LAN/Wi-Fi):</label>
                  <input
                    type="text"
                    value={sdkConfig.terminalIp}
                    onChange={(e) => setSdkConfig({ ...sdkConfig, terminalIp: e.target.value })}
                    className="w-full bg-white border border-zinc-700 rounded-xl p-2 text-zinc-100 font-mono text-xs outline-none focus:border-cyan-400"
                    placeholder="192.168.1.150"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-zinc-600 block mb-1">منفذ الاتصال (Port):</label>
                  <input
                    type="number"
                    value={sdkConfig.terminalPort}
                    onChange={(e) => setSdkConfig({ ...sdkConfig, terminalPort: parseInt(e.target.value) || 8080 })}
                    className="w-full bg-white border border-zinc-700 rounded-xl p-2 text-zinc-100 font-mono text-xs outline-none focus:border-cyan-400"
                    placeholder="8080"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="text-[11px] font-bold text-zinc-600 block mb-1">بروتوكول ونوع جهاز الدفع:</label>
                <select
                  value={sdkConfig.terminalProtocol}
                  onChange={(e) => setSdkConfig({ ...sdkConfig, terminalProtocol: e.target.value as any })}
                  className="w-full bg-white border border-zinc-700 rounded-xl p-2 text-zinc-200 text-xs font-bold outline-none focus:border-cyan-400"
                >
                  <option value="generic_escpos">أجهزة POS الذكية القياسية (LAN/Wi-Fi TCP Bridge)</option>
                  <option value="pax_pos">بروتوكول PAX POSLink (أجهزة PAX D210 / A920 / Q80)</option>
                  <option value="ingenico_telium">بروتوكول Ingenico Telium / Lane IP</option>
                  <option value="geidea_api">بوابة أجهزة جيديا (Geidea Terminal API)</option>
                  <option value="sunmi_pay">ماكينات صن مي (Sunmi Smart POS Wireless)</option>
                </select>
              </div>

              {/* Ping Test and Save */}
              <div className="pt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleTestPing}
                  disabled={pingStatus.testing}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-700 text-cyan-300 border border-cyan-500/40 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>{pingStatus.testing ? 'جارٍ الفحص...' : 'فحص الاتصال بالماكينة'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveSdkConfig}
                  className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-black transition cursor-pointer"
                >
                  حفظ الإعدادات
                </button>
              </div>

              {pingStatus.result && (
                <div className={`p-2 rounded-xl text-xs font-bold ${
                  pingStatus.success ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}>
                  {pingStatus.result}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: CASH PAYMENT */}
          {activeCategory === 'cash' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-800 block">
                  المبلغ المسلَّم نقداً من العميل:
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    value={cashGiven}
                    onChange={(e) => setCashGiven(e.target.value)}
                    className="w-full bg-white border-2 border-emerald-500/50 rounded-2xl p-3 text-xl font-black text-emerald-400 outline-none focus:border-emerald-400 text-center"
                    placeholder="0.00"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-600">
                    {siteSettings.currency}
                  </span>
                </div>

                {/* Quick denomination pills */}
                <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                  {[amount, Math.ceil(amount / 10) * 10, Math.ceil(amount / 50) * 50, 100, 200, 500].filter((v, i, a) => v >= amount && a.indexOf(v) === i).slice(0, 4).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCashGiven(val.toString())}
                      className="px-3 py-1 rounded-xl bg-white hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700 cursor-pointer"
                    >
                      {val} {siteSettings.currency}
                    </button>
                  ))}
                </div>
              </div>

              {/* Change Calculation Box */}
              <div className="p-3.5 bg-white/90 rounded-2xl border border-zinc-800 flex items-center justify-between">
                <div>
                  <span className="text-xs text-zinc-600 block font-bold">المتبقي إرجاعه للعميل (الباقي):</span>
                  <span className="text-[11px] text-zinc-500">من صندوق الكاشير</span>
                </div>
                <div className={`text-xl font-black ${cashChange > 0 ? 'text-amber-400' : 'text-zinc-600'}`}>
                  {cashChange.toFixed(2)} <span className="text-xs">{siteSettings.currency}</span>
                </div>
              </div>

              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3 flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>سيتم إدراج العملية كتحصيل نقدي بالكامل في تقرير اليومية وموازنة الصندوق.</span>
              </div>
            </div>
          )}

          {/* TAB 2: POS TERMINAL PAYMENT */}
          {activeCategory === 'pos_terminal' && (
            <div className="space-y-4">
              
              {/* Sub-selector: Auto via POS Terminal vs Manual Card */}
              <div className="p-1 bg-white rounded-2xl border border-zinc-800 grid grid-cols-2 gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTerminalMode('terminal_auto');
                    if (posState === 'idle') handleStartPOSTransaction();
                  }}
                  className={`py-2 rounded-xl font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    terminalMode === 'terminal_auto'
                      ? 'bg-cyan-600 text-white shadow'
                      : 'text-zinc-600 hover:text-white'
                  }`}
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>عبر مكينة الدفع آلياً (LAN/Wi-Fi)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTerminalMode('manual_card')}
                  className={`py-2 rounded-xl font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    terminalMode === 'manual_card'
                      ? 'bg-zinc-700 text-white shadow'
                      : 'text-zinc-600 hover:text-white'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>دفع يدوي بالبطاقة (Manual)</span>
                </button>
              </div>

              {terminalMode === 'manual_card' ? (
                <div className="p-4 bg-white/80 rounded-2xl border border-zinc-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs text-zinc-800">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>تم سحب المبلغ يدوياً من بطاقة العميل عبر ماكينة بنكية مستقلة.</span>
                  </div>
                  <p className="text-[11px] text-zinc-600 leading-relaxed">
                    استخدم هذا الخيار إذا تمت العملية على ماكينة يدوية خارج الشبكة وتريد فقط تثبيت الفاتورة وتوثيق دفعها كبطاقة بنكية.
                  </p>
                </div>
              ) : (
                /* Automated POS Terminal Bridge with State Handling */
                <div className="space-y-3">
                  
                  {/* Status Card */}
                  <div className="p-4 rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800 text-center space-y-3">
                    
                    {/* State: Connecting */}
                    {posState === 'connecting' && (
                      <div className="space-y-2.5 py-4">
                        <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mx-auto" />
                        <div className="space-y-0.5">
                          <h4 className="font-black text-sm text-cyan-300">
                            جارٍ التواصل مع مكينة الدفع...
                          </h4>
                          <p className="text-[11px] text-zinc-600 font-mono">
                            الاتصال بالماكينة: {currentTerminalIp}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* State: Awaiting Card */}
                    {posState === 'awaiting_card' && (
                      <div className="space-y-3">
                        <div className="w-16 h-20 mx-auto bg-gradient-to-b from-zinc-800 to-zinc-900 border-2 border-cyan-400/70 rounded-2xl p-1.5 flex flex-col justify-between shadow-xl relative animate-pulse">
                          <div className="w-full h-5 bg-cyan-950/80 rounded border border-cyan-500/40 text-[8px] font-mono text-cyan-300 flex items-center justify-center font-bold">
                            {amount} {siteSettings.currency}
                          </div>
                          <div className="w-full flex justify-center py-1">
                            <CreditCard className="w-5 h-5 text-amber-400 animate-bounce" />
                          </div>
                          <div className="w-full h-1 bg-zinc-700 rounded-full" />
                        </div>

                        <div className="space-y-0.5">
                          <h4 className="font-black text-sm text-zinc-100">
                            بانتظار تمرير بطاقة العميل على الماكينة 💳
                          </h4>
                          <p className="text-[11px] text-zinc-600">
                            المبلغ {amount} {siteSettings.currency} معروض حالياً على شاشة الماكينة
                          </p>
                        </div>

                        {/* Direct Simulation Buttons */}
                        <div className="pt-2 border-t border-zinc-800/80 space-y-1.5">
                          <span className="text-[10px] text-zinc-600 block font-bold">محاكاة استقبال استجابة الماكينة الفورية:</span>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleSimulateCardTap('بطاقة مدى / Visa')}
                              className="p-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 font-black text-xs transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                            >
                              <span>💳 تمرير كرت مدى / Visa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSimulateCardTap('Apple Pay / NFC')}
                              className="p-2 rounded-xl bg-white hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-black text-xs transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                            >
                              <span>📱 دفع Apple Pay</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* State: Processing */}
                    {posState === 'processing' && (
                      <div className="space-y-2.5 py-4">
                        <RefreshCw className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
                        <div className="space-y-0.5">
                          <h4 className="font-black text-sm text-zinc-200">
                            جارٍ معالجة العملية المصرفية...
                          </h4>
                          <p className="text-[11px] text-zinc-600">
                            الاتصال بشبكة المدفوعات والتحقق من الرصيد والرمز السري
                          </p>
                        </div>
                      </div>
                    )}

                    {/* State: Approved */}
                    {posState === 'approved' && (
                      <div className="space-y-3 py-1">
                        <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-2xl font-black mx-auto animate-scaleUp">
                          ✓
                        </div>
                        <div className="space-y-0.5">
                          <h4 className="font-black text-sm text-emerald-400">
                            تمت العملية بنجاح (APPROVED) 🎉
                          </h4>
                          <p className="text-[11px] text-zinc-800">
                            تم استلام الموافقة البنكية ومرجع العملية آلياً من الماكينة
                          </p>
                        </div>

                        {/* Transaction Reference & Auth Card */}
                        <div className="bg-white/80 p-2.5 rounded-xl border border-zinc-800 text-right font-mono text-[11px] space-y-1 text-zinc-800">
                          <div className="flex justify-between items-center">
                            <span className="text-zinc-600">مرجع عملية الدفع (Txn Ref):</span>
                            <strong className="text-amber-400">{posRefNo}</strong>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-zinc-600">رمز التفويض (Auth Code):</span>
                            <span>{posAuthCode}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-zinc-600">نوع البطاقة:</span>
                            <span>{posCardType}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-zinc-600">رقم البطاقة المقنع:</span>
                            <span>{posMaskedPan}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Idle state fallback button */}
                    {posState === 'idle' && (
                      <button
                        type="button"
                        onClick={handleStartPOSTransaction}
                        className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs rounded-xl shadow transition cursor-pointer"
                      >
                        بدء إرسال المبلغ لماكينة الدفع 💳
                      </button>
                    )}

                  </div>

                  {/* Terminal IP info */}
                  <div className="flex items-center justify-between text-[11px] text-zinc-600 px-1">
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Wifi className="w-3 h-3" />
                      <span>متصلة بالماكينة: {currentTerminalIp}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSettingsDrawer(true)}
                      className="text-amber-400 hover:underline cursor-pointer"
                    >
                      تغيير IP الماكينة ⚙️
                    </button>
                  </div>

                </div>
              )}

            </div>
          )}

          {/* TAB 3: IBAN TRANSFER */}
          {activeCategory === 'iban_transfer' && (
            <div className="space-y-3.5">
              <div className="p-3.5 bg-purple-950/20 border border-purple-500/30 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-purple-300">بيانات الحساب البنكي لتحويل العميل:</span>
                  <span className="text-[10px] bg-purple-500/20 text-purple-200 px-2 py-0.5 rounded-full font-bold">
                    {restaurantBank}
                  </span>
                </div>

                <div className="bg-white/90 p-2.5 rounded-xl border border-zinc-800 flex items-center justify-between">
                  <div className="min-w-0">
                    <span className="text-[10px] text-zinc-600 block font-bold">رقم الآيبان (IBAN):</span>
                    <span className="text-xs font-mono font-black text-zinc-100 tracking-wider block truncate">
                      {restaurantIban}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyIban}
                    className="p-1.5 rounded-lg bg-white hover:bg-zinc-700 text-purple-300 transition cursor-pointer flex items-center gap-1 text-xs shrink-0"
                  >
                    {ibanCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{ibanCopied ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                </div>
              </div>

              {/* Transaction Reference & Sender Name Input */}
              <div className="space-y-2">
                <div>
                  <label className="text-xs font-bold text-zinc-800 block mb-1">
                    مرجع عملية التحويل البنكي (Transaction Reference ID) *:
                  </label>
                  <input
                    type="text"
                    value={ibanTransferRef}
                    onChange={(e) => setIbanTransferRef(e.target.value)}
                    placeholder="مثال: TRX-849201 أو رقم إشعار التحويل"
                    className="w-full bg-white border border-zinc-700 rounded-xl p-2.5 text-xs text-zinc-100 font-mono outline-none focus:border-purple-400 font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-600 block mb-1">
                    اسم المحول / الملاحظات (اختياري):
                  </label>
                  <input
                    type="text"
                    value={ibanSenderName}
                    onChange={(e) => setIbanSenderName(e.target.value)}
                    placeholder="اسم صاحب الحساب المحول منه"
                    className="w-full bg-white border border-zinc-700 rounded-xl p-2.5 text-xs text-zinc-100 outline-none focus:border-purple-400"
                  />
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-700 text-zinc-800 text-xs font-bold transition cursor-pointer"
          >
            إلغاء
          </button>

          <button
            type="button"
            onClick={handleFinalSubmit}
            disabled={activeCategory === 'pos_terminal' && terminalMode === 'terminal_auto' && posState !== 'approved'}
            className="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-950 text-xs font-black transition shadow flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
          >
            <span>تأكيد الدفع وإصدار الفاتورة</span>
            <CheckCircle2 className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};
