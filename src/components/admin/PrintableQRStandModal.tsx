import React, { useState, useRef, useEffect } from 'react';
import { SiteSettings } from '../../types';
import { 
  Printer, X, Sparkles, Download, Layers, QrCode, Wifi, 
  Check, ChevronRight, Eye, RefreshCw, Palette, HelpCircle, Utensils, FileText, Loader2
} from 'lucide-react';
import { exportElementToPrintReadyPDF } from '../../utils/pdfExport';
import { SafeImage } from '../SafeImage';
import { applyImageFallback, FALLBACK_RESTAURANT_COVER } from '../../utils/imageUpload';

interface PrintableQRStandModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
}

type StandTheme = 'gold-luxury' | 'modern-charcoal' | 'clean-white' | 'wooden-craft';

export const PrintableQRStandModal: React.FC<PrintableQRStandModalProps> = ({
  isOpen,
  onClose,
  siteSettings,
}) => {
  const [selectedTable, setSelectedTable] = useState<number>(1);
  const [totalTables, setTotalTables] = useState<number>(siteSettings.totalTables || 15);
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [currentTheme, setCurrentTheme] = useState<StandTheme>('gold-luxury');
  const [showWifiBadge, setShowWifiBadge] = useState<boolean>(true);
  const [customSubtitle, setCustomSubtitle] = useState<string>(
    siteSettings.brandSubtitle || 'امسح الباركود لتصفح المنيو والطلب مباشرة من طاولتك'
  );
  const [isExportingPDF, setIsExportingPDF] = useState<boolean>(false);
  const [pdfSuccessToast, setPdfSuccessToast] = useState<boolean>(false);

  // Stand Dimensions & Custom Artwork State
  const [standSizePreset, setStandSizePreset] = useState<'A5' | 'A6' | 'A4' | 'custom'>('A5');
  const [standWidthMm, setStandWidthMm] = useState<number>(148);
  const [standHeightMm, setStandHeightMm] = useState<number>(210);
  const [customDesignUrl, setCustomDesignUrl] = useState<string>('');

  const handleSelectPresetSize = (preset: 'A5' | 'A6' | 'A4' | 'custom') => {
    setStandSizePreset(preset);
    if (preset === 'A5') {
      setStandWidthMm(148);
      setStandHeightMm(210);
    } else if (preset === 'A6') {
      setStandWidthMm(105);
      setStandHeightMm(148);
    } else if (preset === 'A4') {
      setStandWidthMm(210);
      setStandHeightMm(297);
    }
  };

  const previewCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
      }
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fadeIn font-cairo dir-rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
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

      <div className="bg-white border border-slate-200 text-slate-900 rounded-3xl w-full max-w-4xl shadow-xl flex flex-col max-h-[92vh] overflow-hidden my-auto">
        {/* Header Bar */}
        <div className="p-4 sm:p-5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#5A2D82]/10 text-[#5A2D82] flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2 flex-wrap">
                <span>صانع ستاندات وكروت الطاولة A5 الجاهزة للطباعة</span>
                <span className="text-[11px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                  Menu Pro Print
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                صمم واطبع ستاندات طاولات فاخرة لمطعم {siteSettings.brandName} بحجم قياسي.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة طباعة الستاند"
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Main Body (Controls & Live Preview) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto no-print">
          {/* Controls Sidebar */}
          <div className="lg:col-span-5 p-5 bg-slate-50 border-e border-slate-200 space-y-4 text-xs font-bold text-slate-800">
            {/* Print Mode Selector */}
            <div className="space-y-1.5">
              <label className="block text-[#5A2D82] font-extrabold">نظام الطباعة:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsBatchMode(false)}
                  className={`p-2.5 rounded-xl border font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    !isBatchMode
                      ? 'bg-[#5A2D82] text-white border-[#5A2D82]'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>طاولة واحدة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsBatchMode(true)}
                  className={`p-2.5 rounded-xl border font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    isBatchMode
                      ? 'bg-[#5A2D82] text-white border-[#5A2D82]'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>كل الطاولات ({totalTables})</span>
                </button>
              </div>
            </div>

            {/* Table Selector (if single mode) */}
            {!isBatchMode ? (
              <div className="space-y-1.5">
                <label className="block text-slate-700">اختر رقم الطاولة للمعاينة والطباعة:</label>
                <select
                  value={selectedTable}
                  onChange={(e) => setSelectedTable(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs text-slate-900 font-bold focus:ring-2 focus:ring-[#5A2D82] outline-none"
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
                <label className="block text-slate-700">إجمالي عدد الطاولات في الصالة:</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={totalTables}
                  dir="ltr"
                  onChange={(e) => setTotalTables(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-base sm:text-xs text-slate-900 font-mono font-bold outline-none focus:ring-2 focus:ring-[#5A2D82]"
                />
              </div>
            )}

            {/* Stand Dimensions Selector (mm) */}
            <div className="space-y-2 p-3 bg-white rounded-2xl border border-slate-200">
              <label className="block text-[#5A2D82] font-extrabold flex items-center gap-1.5 text-xs">
                <FileText className="w-3.5 h-3.5" />
                <span>مقاس أبعاد الستاند (<bdi dir="ltr">mm</bdi>):</span>
              </label>

              <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                {[
                  { id: 'A5', label: 'A5 (148×210)' },
                  { id: 'A6', label: 'A6 (105×148)' },
                  { id: 'A4', label: 'A4 (210×297)' },
                  { id: 'custom', label: 'مخصص' },
                ].map((size) => (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => handleSelectPresetSize(size.id as any)}
                    className={`p-1.5 rounded-lg border text-center font-bold transition cursor-pointer ${
                      standSizePreset === size.id
                        ? 'bg-[#5A2D82] text-white border-[#5A2D82]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <bdi dir="ltr">{size.label}</bdi>
                  </button>
                ))}
              </div>

              {standSizePreset === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] text-slate-600 mb-0.5">العرض (<bdi dir="ltr">mm</bdi>):</label>
                    <input
                      type="number"
                      min={50}
                      max={500}
                      value={standWidthMm}
                      dir="ltr"
                      onChange={(e) => setStandWidthMm(parseInt(e.target.value) || 148)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-base sm:text-xs text-slate-900 font-mono font-bold outline-none focus:ring-2 focus:ring-[#5A2D82]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600 mb-0.5">الطول (<bdi dir="ltr">mm</bdi>):</label>
                    <input
                      type="number"
                      min={50}
                      max={500}
                      value={standHeightMm}
                      dir="ltr"
                      onChange={(e) => setStandHeightMm(parseInt(e.target.value) || 210)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-1.5 text-base sm:text-xs text-slate-900 font-mono font-bold outline-none focus:ring-2 focus:ring-[#5A2D82]"
                    />
                  </div>
                </div>
              )}
              <div className="text-[11px] text-slate-600 font-semibold">
                أبعاد التجهيز للمطبعة:{' '}
                <bdi dir="ltr" className="text-[#5A2D82] font-mono font-bold">
                  {standWidthMm}×{standHeightMm} mm
                </bdi>
              </div>
            </div>

            {/* Custom Design / High-Res Logo Upload Option */}
            <div className="space-y-1.5 p-3 bg-white rounded-2xl border border-slate-200">
              <label className="block text-slate-800 font-bold flex items-center justify-between gap-2">
                <span>رابط تصميم جاهز أو شعار:</span>
                {customDesignUrl && (
                  <button
                    type="button"
                    onClick={() => setCustomDesignUrl('')}
                    className="text-[11px] text-rose-700 hover:underline cursor-pointer"
                  >
                    حذف التصميم
                  </button>
                )}
              </label>
              <input
                type="url"
                value={customDesignUrl}
                dir="ltr"
                onChange={(e) => setCustomDesignUrl(e.target.value)}
                placeholder="https://..."
                className="w-full bg-white border border-slate-200 rounded-xl p-2 text-base sm:text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#5A2D82]"
              />
              <p className="text-[11px] text-slate-500 font-normal">
                يمكنك وضع رابط صورة عالية الدقة أو تركه فارغاً لاستخدام شعار المطعم.
              </p>
            </div>

            {/* Themes Selector */}
            <div className="space-y-1.5">
              <label className="block text-[#5A2D82] font-extrabold flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                <span>ثيم ونمط الستاند:</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'gold-luxury', name: 'الملكي الفاخر (Gold)', bg: 'bg-gradient-to-r from-[#2b1f0e] to-[#111111] text-amber-300' },
                  { id: 'modern-charcoal', name: 'مودرن فاحم (Dark)', bg: 'bg-slate-900 text-white' },
                  { id: 'clean-white', name: 'الأبيض النقي (Clean)', bg: 'bg-white text-slate-900 border-slate-300' },
                  { id: 'wooden-craft', name: 'كرافت خشبي (Rustic)', bg: 'bg-[#2b1810] text-[#f5ebd7]' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCurrentTheme(t.id as StandTheme)}
                    className={`p-2.5 rounded-xl border text-[11px] font-bold transition text-start cursor-pointer ${
                      currentTheme === t.id
                        ? 'border-[#5A2D82] ring-2 ring-[#5A2D82]/40'
                        : 'border-slate-200 opacity-85 hover:opacity-100'
                    } ${t.bg}`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Subtitle */}
            <div className="space-y-1.5">
              <label className="block text-slate-700">العبارة الترحيبية والتعليمات:</label>
              <textarea
                rows={2}
                value={customSubtitle}
                onChange={(e) => setCustomSubtitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl p-2 text-base sm:text-xs text-slate-900 focus:ring-2 focus:ring-[#5A2D82] outline-none resize-none"
              />
            </div>

            {/* Wi-Fi Toggle */}
            <div className="flex items-center justify-between p-3 bg-white rounded-2xl border border-slate-200">
              <div className="flex items-center gap-2">
                <Wifi className="w-4 h-4 text-[#5A2D82]" />
                <span className="text-slate-800 font-bold">إظهار معلومات الواي فاي:</span>
              </div>
              <button
                type="button"
                onClick={() => setShowWifiBadge(!showWifiBadge)}
                className={`px-3 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer border ${
                  showWifiBadge
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {showWifiBadge ? 'مفعّل' : 'مخفي'}
              </button>
            </div>

            {/* Print Help Notice */}
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-[11px] text-amber-900 font-medium leading-relaxed">
              <strong>تلميح الطباعة:</strong> يُفضل اختيار مقاس ورق <strong>A5</strong> أو <strong>A6</strong> وتفعيل خيار <em>«طباعة الخلفيات (Background graphics)»</em> لظهور الألوان بدقة.
            </div>
          </div>

          {/* Stand Live Preview Canvas */}
          <div className="lg:col-span-7 p-6 bg-slate-100/70 flex flex-col items-center justify-center overflow-y-auto">
            <span className="text-xs text-slate-700 mb-3 font-bold flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-[#5A2D82]" />
              <span>معاينة حية ({standSizePreset === 'custom' ? `${standWidthMm}×${standHeightMm} mm` : standSizePreset} — طاولة {selectedTable})</span>
            </span>

            {/* Stand Card Container */}
            <div ref={previewCardRef} className="w-full max-w-sm rounded-3xl p-1 transition-all duration-300">
              <StandCard
                theme={currentTheme}
                tableNum={selectedTable}
                siteSettings={siteSettings}
                subtitle={customSubtitle}
                showWifi={showWifiBadge}
                qrImgUrl={getQrImgUrl(selectedTable)}
                customDesignUrl={customDesignUrl}
                widthMm={standWidthMm}
                heightMm={standHeightMm}
              />
            </div>

            {pdfSuccessToast && (
              <div className="mt-3 bg-emerald-600 text-white px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-sm">
                <Check className="w-4 h-4" />
                <span>تم تصدير ملف PDF بدقة 300DPI بنجاح</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3 no-print">
          <span className="text-xs text-slate-600 hidden sm:inline">
            جاهز للطباعة أو الإرسال للمطبعة
          </span>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold px-3.5 py-2.5 rounded-xl text-xs transition cursor-pointer"
            >
              إلغاء
            </button>

            {/* 300 DPI Vector PDF Download Button */}
            <button
              type="button"
              onClick={handleExportPDF}
              disabled={isExportingPDF}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              {isExportingPDF ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ التصدير...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>تصدير PDF (300DPI)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 sm:flex-none bg-[#5A2D82] hover:bg-[#4A226D] text-white font-bold px-5 py-2.5 rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>
                {isBatchMode
                  ? `طباعة ${totalTables} طاولة`
                  : `طباعة طاولة ${selectedTable}`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          PRINTABLE DEDICATED HIDDEN CONTAINER (Used during window.print())
          ======================================================== */}
      <div id="printable-qr-stand-area" className="hidden">
        {isBatchMode ? (
          Array.from({ length: totalTables }, (_, i) => i + 1).map((tblNum) => (
            <div key={tblNum} className="page-break p-8 flex items-center justify-center min-h-screen bg-white">
              <div className="w-[420px] max-w-full">
                <StandCard
                  theme={currentTheme}
                  tableNum={tblNum}
                  siteSettings={siteSettings}
                  subtitle={customSubtitle}
                  showWifi={showWifiBadge}
                  qrImgUrl={getQrImgUrl(tblNum)}
                  customDesignUrl={customDesignUrl}
                  widthMm={standWidthMm}
                  heightMm={standHeightMm}
                  isPrintMode={true}
                />
              </div>
            </div>
          ))
        ) : (
          <div className="p-8 flex items-center justify-center min-h-screen bg-white">
            <div className="w-[420px] max-w-full">
              <StandCard
                theme={currentTheme}
                tableNum={selectedTable}
                siteSettings={siteSettings}
                subtitle={customSubtitle}
                showWifi={showWifiBadge}
                qrImgUrl={getQrImgUrl(selectedTable)}
                customDesignUrl={customDesignUrl}
                widthMm={standWidthMm}
                heightMm={standHeightMm}
                isPrintMode={true}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// SUBCOMPONENT: STAND CARD (Renders the actual visual template)
// =========================================================================
interface StandCardProps {
  theme: StandTheme;
  tableNum: number;
  siteSettings: SiteSettings;
  subtitle: string;
  showWifi: boolean;
  qrImgUrl: string;
  customDesignUrl?: string;
  widthMm?: number;
  heightMm?: number;
  isPrintMode?: boolean;
}

const StandCard: React.FC<StandCardProps> = ({
  theme,
  tableNum,
  siteSettings,
  subtitle,
  showWifi,
  qrImgUrl,
  customDesignUrl,
  widthMm = 148,
  heightMm = 210,
  isPrintMode = false,
}) => {
  // Theme Visual Configuration
  let containerBg = 'bg-gradient-to-b from-[#161412] via-[#221e1a] to-[#12100e] text-white border-2 border-[#d4af37]/60';
  let accentColor = 'text-[#d4af37]';
  let badgeBg = 'bg-[#d4af37] text-slate-950';
  let qrBorder = 'border-4 border-[#d4af37]';

  if (theme === 'modern-charcoal') {
    containerBg = 'bg-slate-900 text-white border-2 border-slate-700';
    accentColor = 'text-amber-400';
    badgeBg = 'bg-amber-400 text-slate-950';
    qrBorder = 'border-4 border-amber-400';
  } else if (theme === 'clean-white') {
    containerBg = 'bg-white text-slate-900 border-2 border-slate-300 shadow-xl';
    accentColor = 'text-amber-600';
    badgeBg = 'bg-white text-slate-900 border border-slate-200 shadow-xs';
    qrBorder = 'border-4 border-slate-900';
  } else if (theme === 'wooden-craft') {
    containerBg = 'bg-gradient-to-b from-[#2b1810] to-[#1a0f0a] text-[#f5ebd7] border-2 border-[#c28e5c]';
    accentColor = 'text-[#e8b98a]';
    badgeBg = 'bg-[#c28e5c] text-white';
    qrBorder = 'border-4 border-[#c28e5c]';
  }

  return (
    <div
      className={`rounded-3xl p-6 sm:p-7 flex flex-col items-center justify-between text-center space-y-4 shadow-2xl relative overflow-hidden ${containerBg}`}
    >
      {/* Dimension Badge Label for Print Shop */}
      <div className="absolute top-2 left-3 text-[9px] font-mono opacity-60 bg-black/40 px-2 py-0.5 rounded-full border border-white/10">
        {widthMm}mm × {heightMm}mm
      </div>

      {/* Decorative Gold Header Bar */}
      <div className="w-16 h-1 rounded-full bg-gradient-to-r from-transparent via-current to-transparent opacity-50 mb-1" />

      {/* Custom Ready Artwork / Logo or Default Logo */}
      <div className="space-y-1.5 flex flex-col items-center w-full">
        {customDesignUrl ? (
          <div className="w-full max-h-28 overflow-hidden rounded-2xl border border-white/20 mb-1 shadow-md">
            <img src={customDesignUrl} alt="Custom Stand Design" className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={(e) => applyImageFallback(e, FALLBACK_RESTAURANT_COVER)} />
          </div>
        ) : (
          <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-3xl shadow-inner mb-1 overflow-hidden">
            <SafeImage
              src={siteSettings.logoUrl}
              alt={siteSettings.brandName}
              className="w-full h-full object-cover rounded-2xl"
              fallbackNode={<span>{siteSettings.logoEmoji || '🍽️'}</span>}
            />
          </div>
        )}

        <h1 className="text-xl sm:text-2xl font-black tracking-wide leading-tight">
          {siteSettings.brandName}
        </h1>

        <p className="text-[11px] opacity-80 max-w-[260px] font-medium leading-relaxed">
          {subtitle}
        </p>
      </div>

      {/* Table Number Pill */}
      <div className={`px-5 py-1.5 rounded-full font-black text-xs sm:text-sm tracking-wider shadow-md ${badgeBg}`}>
        🌟 طاولة رقم {tableNum} • TABLE #{tableNum}
      </div>

      {/* High-Resolution QR Code */}
      <div className={`bg-white p-3 rounded-2xl shadow-2xl ${qrBorder} flex flex-col items-center justify-center`}>
        <img
          src={qrImgUrl}
          alt={`QR Table ${tableNum}`}
          className="w-40 h-40 object-contain rounded-xl"
          loading="eager"
        />
        <span className="text-[9px] text-slate-800 font-bold mt-1.5 tracking-wider">
          SCAN TO VIEW MENU & ORDER
        </span>
      </div>

      {/* Ordering Instructions & WiFi */}
      <div className="space-y-2 w-full pt-1 border-t border-white/10">
        <p className={`text-xs font-black ${accentColor}`}>
          📲 امسح الكاميرا للطلب المباشر ونداء الجرسون
        </p>

        {showWifi && (
          <div className="inline-flex items-center gap-2 bg-black/40 border border-white/10 px-3 py-1 rounded-xl text-[10px] font-bold">
            <Wifi className="w-3 h-3 text-amber-400" />
            <span>واي فاي الزوار: <strong>{siteSettings.wifiName || siteSettings.brandName}</strong></span>
            {siteSettings.wifiPassword && (
              <span className="opacity-80 font-mono">({siteSettings.wifiPassword})</span>
            )}
          </div>
        )}
      </div>

      {/* Footer Powered By imprint */}
      <div className="pt-2 border-t border-white/5 w-full flex items-center justify-between text-[8px] opacity-60 font-bold px-2">
        <span>{siteSettings.phone || ''}</span>
        <span>منصة Menu Pro الرقمية</span>
      </div>
    </div>
  );
};
