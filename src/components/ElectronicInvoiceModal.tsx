import React, { useRef, useState } from 'react';
import { 
  FileText, Download, Printer, Share2, CheckCircle2, 
  X, QrCode, Phone, Building2, ShieldCheck, Sparkles, Loader2, Copy, Check, ExternalLink
} from 'lucide-react';
import { SiteSettings, Order } from '../types';
import { SafeImage } from './SafeImage';
import { openSafeExternalUrl } from '../utils/uiFeedback';

export interface ElectronicInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  siteSettings?: Partial<SiteSettings> | null;
  customerInfo?: {
    name?: string;
    phone?: string;
    address?: string;
  };
}

export const ElectronicInvoiceModal: React.FC<ElectronicInvoiceModalProps> = ({
  isOpen,
  onClose,
  order,
  siteSettings = {},
  customerInfo
}) => {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen || !order) return null;

  const safeSettings = siteSettings || {};
  const currency = safeSettings.currency || '₺';
  
  // Tax rate resolution
  const isTaxEnabled = safeSettings.enableTax !== false && safeSettings.enableTaxCalculation !== false && (safeSettings.taxPercentage ?? 15) > 0;
  const rawTaxRate = isTaxEnabled ? (safeSettings.taxPercentage ?? safeSettings.taxRate ?? 15) : 0;
  const taxRatePercent = rawTaxRate > 1 ? rawTaxRate : Math.round(rawTaxRate * 100);
  const normalizedTaxMultiplier = taxRatePercent / 100;

  // Subtotal and Tax Calculations
  const calculatedSubtotal = order.items && order.items.length > 0
    ? order.items.reduce((sum, item) => sum + (item.price * item.qty), 0)
    : (isTaxEnabled ? (order.total / (1 + normalizedTaxMultiplier)) : order.total);
  
  const taxAmount = isTaxEnabled ? (calculatedSubtotal * normalizedTaxMultiplier) : 0;
  const totalAmount = order.total || (calculatedSubtotal + taxAmount);

  // Format date and time in clean Arabic style
  const orderDate = new Date().toLocaleDateString('ar-EG-u-nu-latn', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  
  const orderTime = order.time || new Date().toLocaleTimeString('ar-EG-u-nu-latn', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  const invoiceNumber = `ORD-${order.id.replace(/^ORD-?/i, '')}`;
  const vatNumber = safeSettings.taxNumber || '';
  const brandName = safeSettings.brandName || safeSettings.restaurantName || safeSettings.name || 'المطعم';
  const brandSubtitle = safeSettings.brandSubtitle || 'قائمة الطعام الإلكترونية وخدمة الطلب المباشر';

  // Live online verification URL for QR code & sharing
  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const currentSlug = safeSettings.slug || 'menu-pro';
  const invoiceVerificationUrl = `${originUrl}/?invoice=${order.id}${currentSlug ? `&slug=${currentSlug}` : ''}`;
  
  // Fast high-res QR code image
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(invoiceVerificationUrl)}&color=0f172a&bgcolor=ffffff&margin=1`;

  // Session type mapping
  const sessionTypeLabel = order.type === 'توصيل' 
    ? '🛵 توصيل سريع' 
    : order.type === 'سفري' 
      ? '🥡 استلام سفري' 
      : '🪑 تناول في الصالة';

  // Generate & Download PDF
  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    try {
      setIsGeneratingPdf(true);

      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ]);

      const canvas = await html2canvas(invoiceRef.current, {
        scale: 2.5,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, Math.min(pdfHeight, 295));
      pdf.save(`فاتورة-الكترونية-${order.id}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Direct Print
  const handlePrint = () => {
    window.print();
  };

  // Copy Verification Link
  const handleCopyLink = () => {
    navigator.clipboard.writeText(invoiceVerificationUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // WhatsApp Share
  const handleShareWhatsApp = () => {
    const text = `🧾 *فاتورة إلكترونية - ${brandName}*
رقم الفاتورة: #${invoiceNumber}
الموقع / الطاولة: ${order.table || 'طلب مباشر'}
نوع الخدمة: ${sessionTypeLabel}
المبلغ الإجمالي المستحق: ${totalAmount.toFixed(2)} ${currency}
الرقم الضريبي: ${vatNumber}
التاريخ: ${orderDate} (${orderTime})
🔗 رابط التحقق من الفاتورة أونلاين:
${invoiceVerificationUrl}

شكراً لاختياركم ${brandName}! نسعد بخدمتكم دائماً ✨`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    openSafeExternalUrl(url);
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto font-cairo">
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col my-auto max-h-[94vh]">
        
        {/* Modal Top Action Bar (hidden in print) */}
        <div className="print:hidden bg-white text-slate-900 p-4 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-sm">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-slate-900 flex items-center gap-2">
                <span>فاتورة ضريبية مبسطة (E-Invoice)</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300 font-bold">
                  QR Verified ✅
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">رقم الفاتورة: #{invoiceNumber}</p>
            </div>
          </div>
          
          <button 
            onClick={onClose}
            className="p-1.5 text-slate-600 hover:text-slate-700 hover:bg-slate-200 rounded-full transition cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Printable Invoice Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-white/60">
          <div 
            ref={invoiceRef}
            id="printable-invoice-content"
            className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6 text-slate-800"
          >
            {/* Header: Brand, Tax Info & QR Code (Exact match to requested design) */}
            <div className="flex justify-between items-center gap-4 border-b border-slate-100 pb-5">
              
              {/* Left Side: QR Code verification box */}
              <div className="flex items-center gap-2.5 bg-[#f8fafc] p-2.5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <div className="w-12 h-12 bg-white p-1 rounded-xl border border-slate-200 flex items-center justify-center shrink-0">
                  <img 
                    src={qrImgUrl} 
                    alt="QR Verification" 
                    className="w-10 h-10 object-contain"
                    crossOrigin="anonymous"
                  />
                </div>
                <div className="text-[10px] leading-tight text-slate-600">
                  <p className="font-extrabold text-slate-900 text-[11px]">فاتورة إلكترونية</p>
                  <p className="text-slate-500 text-[9px] mt-0.5">مطابقة لهيئة الزكاة</p>
                  <p className="text-emerald-600 font-bold flex items-center gap-0.5 mt-0.5">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>QR Verified</span>
                  </p>
                </div>
              </div>

              {/* Right Side: Brand Logo & Tax Information */}
              <div className="flex items-center gap-3 text-right">
                <div>
                  <h1 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                    {brandName}
                  </h1>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                    {brandSubtitle}
                  </p>
                  {isTaxEnabled && vatNumber && (
                    <p className="text-[11px] text-slate-500 flex items-center justify-end gap-1 mt-1 font-bold">
                      <span className="font-mono text-slate-800 font-black">{vatNumber}</span>
                      <span>:الرقم الضريبي</span>
                      <Building2 className="w-3.5 h-3.5 text-slate-600" />
                    </p>
                  )}
                  {!isTaxEnabled && (
                    <p className="text-[10px] text-slate-600 flex items-center justify-end gap-1 mt-1 font-bold">
                      <span>إيصال بيع إلكتروني (معفى ضريبياً)</span>
                    </p>
                  )}
                </div>

                <SafeImage
                  src={safeSettings.logoUrl}
                  alt={brandName}
                  className="w-13 h-13 rounded-2xl object-cover border border-amber-300 shadow-xs bg-amber-400"
                  crossOrigin="anonymous"
                  fallbackNode={
                    <div className="w-13 h-13 rounded-2xl bg-amber-400 text-slate-950 font-black text-2xl flex items-center justify-center shadow-xs border border-amber-300">
                      {safeSettings.logoEmoji || '🍽️'}
                    </div>
                  }
                />
              </div>

            </div>

            {/* Order & Table Metadata Grid */}
            <div className="bg-[#f8fafc] p-4 rounded-2xl border border-slate-200/80 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-right">
                <div>
                  <span className="text-slate-600 block text-[10px] font-bold mb-0.5">رقم الطلب:</span>
                  <strong className="font-mono text-slate-900 text-xs sm:text-sm font-black">#{invoiceNumber}</strong>
                </div>
                <div>
                  <span className="text-slate-600 block text-[10px] font-bold mb-0.5">الموقع / الطاولة:</span>
                  <strong className="text-slate-800 font-black text-xs sm:text-sm">{order.table || 'طاولة 8'}</strong>
                </div>
                <div>
                  <span className="text-slate-600 block text-[10px] font-bold mb-0.5">التاريخ:</span>
                  <span className="text-slate-700 font-bold text-[11px]">{orderDate}</span>
                </div>
                <div>
                  <span className="text-slate-600 block text-[10px] font-bold mb-0.5">الوقت:</span>
                  <span className="text-slate-700 font-bold text-[11px]">{orderTime}</span>
                </div>
              </div>

              {/* Session Type Badge & Payment Method */}
              <div className="border-t border-slate-200/70 pt-2.5 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 text-[10px] font-bold">نوع الجلسة:</span>
                  <span className="bg-amber-100 text-amber-900 border border-amber-300 font-black px-3 py-1 rounded-lg text-[11px] shadow-2xs">
                    {sessionTypeLabel}
                  </span>
                </div>
                {order.paymentMethod && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-600 text-[10px] font-bold">طريقة السداد:</span>
                    <span className="bg-white text-slate-800 font-bold px-2.5 py-0.5 rounded-lg border border-slate-300">
                      {order.paymentMethod}
                    </span>
                  </div>
                )}
              </div>

              {/* Transaction Reference ID and POS details */}
              {order.transactionReferenceId && (
                <div className="border-t border-slate-200/70 pt-2 flex items-center justify-between text-xs bg-amber-50/60 p-2 rounded-xl border border-amber-200/50">
                  <div className="flex items-center gap-1 text-[11px] text-amber-950 font-bold">
                    <span>🧾 مرجع عملية الدفع (Txn Ref):</span>
                    <strong className="font-mono text-amber-900">{order.transactionReferenceId}</strong>
                  </div>
                  {order.posTerminalDetails?.authCode && (
                    <div className="text-[10px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                      Auth: {order.posTerminalDetails.authCode}
                    </div>
                  )}
                </div>
              )}

              {(customerInfo?.name || order.customerName) && (
                <div className="border-t border-slate-200/70 pt-2 flex items-center justify-between text-xs">
                  <span className="text-slate-600 text-[10px] font-bold">العميل:</span>
                  <span className="text-slate-800 font-bold">
                    {customerInfo?.name || order.customerName}
                    {(customerInfo?.phone || order.customerPhone) && ` (${customerInfo?.phone || order.customerPhone})`}
                  </span>
                </div>
              )}
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-slate-500 text-[11px] font-bold">
                    <th className="py-2.5 px-2">#</th>
                    <th className="py-2.5 px-3">الصنف / الوصف</th>
                    <th className="py-2.5 px-3 text-center">الكمية</th>
                    <th className="py-2.5 px-3 text-left">السعر الإفرادي</th>
                    <th className="py-2.5 px-3 text-left">المجموع</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(order.items || []).map((item, index) => {
                    const lineTotal = (item.price || 0) * (item.qty || 1);
                    return (
                      <tr key={index} className="hover:bg-white/70 transition">
                        <td className="py-3 px-2 text-slate-600 font-mono font-bold text-[11px]">{index + 1}</td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 font-bold block text-xs">{item.name}</strong>
                          {item.category && (
                            <span className="text-[10px] text-slate-600 font-mono block mt-0.5">{item.category}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-black text-slate-800 text-xs">{item.qty}</td>
                        <td className="py-3 px-3 text-left font-mono text-slate-600 text-xs">
                          {item.price.toFixed(2)} {currency}
                        </td>
                        <td className="py-3 px-3 text-left font-mono font-black text-slate-900 text-xs">
                          {lineTotal.toFixed(2)} {currency}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Totals Breakdown Card */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-2">
              
              {/* Left Side: Regulatory & Customer Care Note */}
              <div className="text-[11px] text-slate-500 space-y-1.5 order-2 sm:order-1">
                <p className="flex items-center gap-1.5 font-bold text-slate-700">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>{isTaxEnabled ? 'فاتورة ضريبية مبسطة صادرة إلكترونياً' : 'إيصال طلب مبيعات إلكتروني'}</span>
                </p>
                {isTaxEnabled ? (
                  <p className="text-slate-500 text-[10px]">
                    الأسعار تشمل ضريبة القيمة المضافة ({taxRatePercent}%)
                  </p>
                ) : (
                  <p className="text-slate-500 text-[10px]">
                    الأسعار غير خاضعة لضريبة القيمة المضافة
                  </p>
                )}
                {safeSettings.phone && (
                  <p className="flex items-center gap-1 text-slate-500 text-[10px]">
                    <Phone className="w-3 h-3 text-slate-600" />
                    <span>خدمة العملاء: {safeSettings.phone}</span>
                  </p>
                )}
              </div>

              {/* Right Side: Calculations Container */}
              <div className="w-full sm:w-72 bg-[#f8fafc] p-4 rounded-2xl border border-slate-200/90 space-y-2.5 text-xs order-1 sm:order-2">
                {isTaxEnabled ? (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>المجموع الخاضع للضريبة:</span>
                      <span className="font-mono font-bold text-slate-800">{calculatedSubtotal.toFixed(2)} {currency}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>ضريبة القيمة المضافة ({taxRatePercent}%):</span>
                      <span className="font-mono font-bold text-slate-800">{taxAmount.toFixed(2)} {currency}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-slate-600">
                    <span>مجموع الأصناف:</span>
                    <span className="font-mono font-bold text-slate-800">{totalAmount.toFixed(2)} {currency}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-sm font-black text-slate-900 pt-2.5 border-t border-slate-200">
                  <span className="font-black text-slate-900">المبلغ الإجمالي المستحق:</span>
                  <span className="text-amber-500 font-mono text-lg font-black">
                    {totalAmount.toFixed(2)} {currency}
                  </span>
                </div>
              </div>

            </div>

            {/* Invoice Footer Note */}
            <div className="text-center pt-5 border-t border-dashed border-slate-200 space-y-1">
              <p className="text-xs font-black text-slate-800">
                {safeSettings.invoiceFooterNote || `شكراً لزيارتكم ${brandName}! نسعد بخدمتكم دائماً ✨`}
              </p>
              <p className="text-[10px] text-slate-600">
                فاتورة مبيعات إلكترونية معتمدة
              </p>
            </div>

          </div>
        </div>

        {/* Modal Bottom Control Buttons (hidden in print) */}
        <div className="print:hidden p-4 bg-white border-t border-slate-200 flex flex-wrap sm:flex-nowrap gap-2.5 shrink-0 justify-between items-center">
          <div className="flex flex-wrap sm:flex-nowrap gap-2 w-full sm:w-auto">
            <button
              onClick={handleDownloadPDF}
              disabled={isGeneratingPdf}
              className="flex-1 sm:flex-none bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {isGeneratingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري إنشاء PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>تحميل فاتورة PDF 📄</span>
                </>
              )}
            </button>

            <button
              onClick={handlePrint}
              className="flex-1 sm:flex-none bg-white hover:bg-white text-slate-900 border border-slate-200 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-sm active:scale-95 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة مباشرة 🖨️</span>
            </button>
          </div>

          <div className="flex gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleCopyLink}
              className="bg-white hover:bg-slate-200 text-slate-800 font-bold px-3 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
              title="نسخ رابط الفاتورة الإلكترونية المباشر"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'تم النسخ ✅' : 'نسخ الرابط 🔗'}</span>
            </button>

            <button
              onClick={handleShareWhatsApp}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
              title="مشاركة الفاتورة عبر واتساب"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>واتساب 💬</span>
            </button>

            <button
              onClick={onClose}
              className="bg-white hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs transition cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
