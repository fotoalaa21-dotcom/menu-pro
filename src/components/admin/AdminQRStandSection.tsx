import React, { useState, useRef } from 'react';
import { SiteSettings, SaaSTenant } from '../../types';
import { 
  Printer, Sparkles, Download, Layers, QrCode, Wifi, 
  Check, Eye, Palette, Utensils, FileText, Loader2, Send,
  ShieldCheck, CheckCircle2, Box, Truck
} from 'lucide-react';
import { exportElementToPrintReadyPDF } from '../../utils/pdfExport';

interface AdminQRStandSectionProps {
  siteSettings: SiteSettings;
  tenant?: SaaSTenant | null;
  showNotification?: (msg: string) => void;
}

type StandTheme = 'gold-luxury' | 'modern-charcoal' | 'clean-white' | 'wooden-craft';

export const AdminQRStandSection: React.FC<AdminQRStandSectionProps> = ({
  siteSettings,
  tenant,
  showNotification,
}) => {
  const [selectedTable, setSelectedTable] = useState<number>(1);
  const [totalTables, setTotalTables] = useState<number>(siteSettings.totalTables || 15);
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [currentTheme, setCurrentTheme] = useState<StandTheme>('gold-luxury');
  const [showWifiBadge, setShowWifiBadge] = useState<boolean>(true);
  const [customSubtitle, setCustomSubtitle] = useState<string>(
    siteSettings.brandSubtitle || 'امسح الباركود لتصفح المنيو والطلب مباشرة من طاولتك'
  );
  const [wifiNetwork, setWifiNetwork] = useState<string>(siteSettings.brandName ? `${siteSettings.brandName}_Guest` : 'Restaurant_Guest');
  const [wifiPassword, setWifiPassword] = useState<string>('Welcome2026');
  
  const [isExportingPDF, setIsExportingPDF] = useState<boolean>(false);
  const [pdfSuccessToast, setPdfSuccessToast] = useState<boolean>(false);

  // Acrylic Stands Order Form State (Embedded In-Page)
  const [orderQuantity, setOrderQuantity] = useState<number>(15);
  const [standMaterial, setStandMaterial] = useState<'acrylic-t' | 'acrylic-l' | 'wooden-base' | 'stickers'>('acrylic-t');
  const [shippingCity, setShippingCity] = useState<string>('إسطنبول (Istanbul)');
  const [shippingAddress, setShippingAddress] = useState<string>('');
  const [isOrderSubmitting, setIsOrderSubmitting] = useState<boolean>(false);
  const [isOrderSent, setIsOrderSent] = useState<boolean>(false);

  const previewCardRef = useRef<HTMLDivElement>(null);

  // Base URL calculation for QR Code
  const getTableUrl = (tableNum: number) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://garson.app';
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    return `${origin}${path}?table=طاولة+${tableNum}`;
  };

  // Generate QR Code URL from quickchart API for high-res crisp printing
  const getQrImgUrl = (tableNum: number, darkColor: string = '000000', lightColor: string = 'ffffff') => {
    const targetUrl = encodeURIComponent(getTableUrl(tableNum));
    return `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${targetUrl}&color=${darkColor}&bgcolor=${lightColor}&margin=1`;
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = async () => {
    if (!previewCardRef.current || isExportingPDF) return;
    setIsExportingPDF(true);
    try {
      const cleanBrand = (siteSettings.brandName || 'Restaurant').replace(/\s+/g, '_');
      const filename = `Stand_A5_Table_${selectedTable}_${cleanBrand}_300DPI.pdf`;
      const success = await exportElementToPrintReadyPDF(previewCardRef.current, {
        fileName: filename,
        quality: 3,
        tableNumber: selectedTable,
        brandName: siteSettings.brandName,
      });
      if (success) {
        setPdfSuccessToast(true);
        setTimeout(() => setPdfSuccessToast(false), 4000);
        showNotification?.('تم تصدير ملف PDF للطباعة بجودة 300 DPI بنجاح! 🖨️');
      }
    } finally {
      setIsExportingPDF(false);
    }
  };

  const handleSendAcrylicOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setIsOrderSubmitting(true);
    setTimeout(() => {
      setIsOrderSubmitting(false);
      setIsOrderSent(true);
      showNotification?.('تم إرسال طلب طباعة ستاندات الأكرليك بنجاح! سيتواصل معك فريق المطبعة لتأكيد الشحن ✅');
    }, 1000);
  };

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      
      {/* Print Stylesheet Overrides */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-qr-stand-area, #printable-qr-stand-area * {
            visibility: visible;
          }
          #printable-qr-stand-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 0;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          .page-break {
            page-break-after: always;
            break-after: page;
          }
        }
      `}</style>

      {/* 🌟 Unified Container: Header Banner Merged Seamlessly with Information & Workspace */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        
        {/* 1. Header Banner (الترويسة الجديدة مع الكتابة والتنسيق والألوان الفاخرة) */}
        <div className="bg-white text-slate-900 p-6 sm:p-7 border-b border-slate-200 relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-black shadow-xs text-2xl shrink-0">
                <Printer className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                    صانع ستاندات وكروت الطاولة A5 الجاهزة للطباعة 🖨️
                  </h1>
                  <span className="text-xs bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full font-black shadow-xs">
                    دقة 300 DPI للطباعة
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed font-medium">
                  توليد باركودات QR فريدة لكل طاولة مع شعار مطعمك، تصدير ملفات PDF جاهزة للمطبعة بنقرة واحدة، أو طلب طباعة ستاندات الأكرليك الفاخرة مباشرة.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-black text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة فورية</span>
              </button>
              <button
                type="button"
                onClick={handleExportPDF}
                disabled={isExportingPDF}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-black text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 active:scale-95"
              >
                {isExportingPDF ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>تنزيل PDF عالي الجودة</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Stand Workspace (Controls + Live A5 Preview) Merged directly inside */}
        <div className="p-5 sm:p-7 bg-white/50">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Controls Column (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <Palette className="w-4 h-4 text-purple-600" />
              <span>تخصيص تصميم الستاند والباركود</span>
            </h3>

            {/* Print Mode Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">نظام الطباعة:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsBatchMode(false)}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    !isBatchMode
                      ? 'bg-purple-50 border-purple-500 text-purple-900 font-black'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  <span>طاولة واحدة محددة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsBatchMode(true)}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    isBatchMode
                      ? 'bg-purple-50 border-purple-500 text-purple-900 font-black'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>دفعة لجميع الطاولات (1 إلى {totalTables})</span>
                </button>
              </div>
            </div>

            {/* Table Selector */}
            {!isBatchMode ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">اختر رقم الطاولة للمعاينة:</label>
                <select
                  value={selectedTable}
                  onChange={(e) => setSelectedTable(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-purple-400 outline-none"
                >
                  {Array.from({ length: totalTables }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num}>
                      طاولة رقم {num} (Table #{num})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">إجمالي عدد الطاولات في الصالة:</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={totalTables}
                  onChange={(e) => setTotalTables(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 font-bold outline-none"
                />
              </div>
            )}

            {/* Themes Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">ثيم ونمط الستاند:</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'gold-luxury', name: '👑 الملكي الفاخر (Gold)', bg: 'bg-white text-amber-300' },
                  { id: 'modern-charcoal', name: '🖤 مودرن فاحم (Dark)', bg: 'bg-white text-slate-900 border border-slate-200 shadow-xs' },
                  { id: 'clean-white', name: '🤍 الأبيض النقي (Clean)', bg: 'bg-white text-slate-900 border-slate-300' },
                  { id: 'wooden-craft', name: '🪵 كرافت خشبي (Rustic)', bg: 'bg-amber-950 text-amber-900' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCurrentTheme(t.id as StandTheme)}
                    className={`p-2.5 rounded-xl border text-[11px] font-black transition text-right cursor-pointer ${
                      currentTheme === t.id
                        ? 'border-purple-600 ring-2 ring-purple-400/50 shadow-sm'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    } ${t.bg}`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Subtitle */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">النص التوضيحي للزبون:</label>
              <input
                type="text"
                value={customSubtitle}
                onChange={(e) => setCustomSubtitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 font-bold outline-none"
              />
            </div>

            {/* Wi-Fi Badge Toggle & Inputs */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-indigo-600" />
                  <span>إظهار بيانات شبكة الـ Wi-Fi على الستاند:</span>
                </label>
                <input
                  type="checkbox"
                  checked={showWifiBadge}
                  onChange={(e) => setShowWifiBadge(e.target.checked)}
                  className="w-4 h-4 text-purple-600 rounded"
                />
              </div>

              {showWifiBadge && (
                <div className="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-1">اسم الشبكة (SSID)</span>
                    <input
                      type="text"
                      value={wifiNetwork}
                      onChange={(e) => setWifiNetwork(e.target.value)}
                      className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg outline-none font-bold"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-1">كلمة المرور</span>
                    <input
                      type="text"
                      value={wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg outline-none font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Direct Print Actions Card */}
          <div className="bg-purple-900/90 text-white rounded-3xl p-5 border border-purple-700 shadow-md space-y-3">
            <h4 className="font-black text-xs text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>إجراءات الطباعة والتصدير المباشر:</span>
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة الطابعة 🖨️</span>
              </button>
              <button
                type="button"
                onClick={handleExportPDF}
                disabled={isExportingPDF}
                className="w-full py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isExportingPDF ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>حفظ PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live A5 Preview Column (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden min-h-[500px]">
          <span className="text-xs text-slate-500 mb-3 font-bold">معاينة حية بالحجم الطبيعي A5 (Stand / Table Tent):</span>

          {/* 📄 A5 Stand Printable Card Component */}
          <div
            id="printable-qr-stand-area"
            ref={previewCardRef}
            className={`w-[320px] sm:w-[360px] aspect-[1/1.414] rounded-3xl p-6 shadow-2xl flex flex-col justify-between items-center text-center relative border-4 transition-all duration-300 ${
              currentTheme === 'gold-luxury'
                ? 'bg-gradient-to-b from-slate-950 via-slate-900 to-black text-white border-amber-500/60'
                : currentTheme === 'modern-charcoal'
                ? 'bg-white text-slate-900 border border-slate-200 shadow-xs border-slate-700'
                : currentTheme === 'clean-white'
                ? 'bg-white text-slate-950 border-slate-200'
                : 'bg-gradient-to-b from-[#2a1708] to-[#160c04] text-amber-900 border-amber-700/60'
            }`}
          >
            {/* Top Brand Header */}
            <div className="space-y-1.5 pt-2">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 mx-auto flex items-center justify-center text-2xl font-black shadow-inner">
                {siteSettings.logoUrl ? (
                  <img src={siteSettings.logoUrl} alt={siteSettings.brandName} className="w-full h-full object-cover rounded-2xl" />
                ) : (
                  <span>{siteSettings.logoEmoji || '🍽️'}</span>
                )}
              </div>
              <h3 className="text-lg font-black tracking-tight">{siteSettings.brandName || 'Menu Pro Restaurant'}</h3>
              <p className="text-[10px] opacity-80 max-w-[240px] mx-auto leading-relaxed">{customSubtitle}</p>
            </div>

            {/* QR Code Center Box */}
            <div className="bg-white p-3.5 rounded-2xl shadow-xl border border-slate-200/50 my-auto">
              <img
                src={getQrImgUrl(selectedTable)}
                alt={`Table ${selectedTable} QR`}
                className="w-36 h-36 sm:w-40 sm:h-40 object-contain mx-auto"
              />
              <div className="mt-1.5 bg-white text-slate-900 border border-slate-200 shadow-xs text-[10px] font-black py-1 px-3 rounded-lg flex items-center justify-center gap-1.5">
                <Utensils className="w-3 h-3 text-amber-400" />
                <span>طاولة رقم ( Table {selectedTable} )</span>
              </div>
            </div>

            {/* Bottom Wi-Fi & Branding */}
            <div className="space-y-2 pb-2 w-full">
              {showWifiBadge && (
                <div className={`p-2 rounded-xl text-[10px] font-mono border flex items-center justify-center gap-2 ${
                  currentTheme === 'clean-white'
                    ? 'bg-white border-slate-200 text-slate-800'
                    : 'bg-white/10 border-white/15 text-slate-800'
                }`}>
                  <Wifi className="w-3.5 h-3.5 text-amber-400" />
                  <span>Wi-Fi: <strong>{wifiNetwork}</strong> • Pass: <strong>{wifiPassword}</strong></span>
                </div>
              )}
              <span className="text-[9px] opacity-60 block font-bold">
                Powered by Menu Pro SaaS Platform ⚡
              </span>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>

      {/* 🌟 3. In-Page Order Form for Official Acrylic QR Stands (طلب طباعة ستاندات الأكرليك والملصقات) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-2xl font-black shrink-0">
              <Box className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900">
                طلب طباعة وتجهيز ستاندات الأكرليك والملصقات الرسمية 📦
              </h3>
              <p className="text-xs text-slate-500">
                نقوم بطباعة ستاندات أكرليك فاخرة مقاومة للماء والخدش وشحنها مباشرة إلى عنوان مطعمك.
              </p>
            </div>
          </div>
          <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full font-black flex items-center gap-1">
            <Truck className="w-3.5 h-3.5" />
            <span>شحن سريع لجميع المحافظات والدول</span>
          </span>
        </div>

        {isOrderSent ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-2xl font-black">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="font-black text-base text-emerald-950">تم إرسال طلب الطباعة بنجاح! 🎉</h4>
            <p className="text-xs text-emerald-800 max-w-md mx-auto">
              شكراً لك. تم استلام تفاصيل الطلب ({orderQuantity} ستاند أكرليك لمطعم {siteSettings.brandName}) وسيتواصل معك مسؤول التجهيز خلال دقائق عبر واتساب.
            </p>
            <button
              type="button"
              onClick={() => setIsOrderSent(false)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
            >
              طلب إضافي جديد
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendAcrylicOrder} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">نوع وجودة الستاند المطلوب:</label>
              <select
                value={standMaterial}
                onChange={(e) => setStandMaterial(e.target.value as any)}
                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-purple-400 outline-none"
              >
                <option value="acrylic-t">ستاند أكرليك عمودي شفاف على الوجهين (T-Shape)</option>
                <option value="acrylic-l">ستاند أكرليك مائل زاوية مكتبية (L-Shape)</option>
                <option value="wooden-base">ستاند بقاعدة خشبية فاخرة طبيعية (Wooden Base)</option>
                <option value="stickers">ملصقات فينيل ألمانية مقاومة للماء والزيوت (Stickers)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">الكمية المطلوبة (عدد الطاولات):</label>
              <input
                type="number"
                min={5}
                max={500}
                value={orderQuantity}
                onChange={(e) => setOrderQuantity(Number(e.target.value))}
                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-purple-400 outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">المدينة وعنوان الشحن:</label>
              <input
                type="text"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="المدينة، الحي، اسم الشارع والمطعم"
                required
                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-purple-400 outline-none"
              />
            </div>

            <div className="md:col-span-3 flex justify-end pt-2">
              <button
                type="submit"
                disabled={isOrderSubmitting}
                className="px-6 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-2xl font-black text-xs shadow transition cursor-pointer flex items-center gap-2"
              >
                {isOrderSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>إرسال طلب تجهيز الستاندات للمطبعة فوراً 🚀</span>
              </button>
            </div>

          </form>
        )}
      </div>

    </div>
  );
};
