export interface ThermalReceiptData {
  orderId?: string;
  table: string;
  cart: { item: { name: string; price: number; icon?: string }; qty: number; notes?: string; modifiers?: string[] }[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  paymentMethod: string;
  date: string;
  brandName?: string;
  brandAddress?: string;
  brandPhone?: string;
  taxNumber?: string;
  customer?: { name?: string; phone?: string; address?: string };
}

/**
 * Triggers clean receipt printing by injecting an isolated printable iframe
 * or delegating to window.print() if iframe creation is restricted.
 */
export function triggerThermalPrint(elementId: string = 'thermal-receipt-printable'): boolean {
  try {
    const receiptElement = document.getElementById(elementId);
    if (!receiptElement) {
      window.print();
      return true;
    }

    // Fast isolated hidden iframe for 80mm thermal receipt printing
    const existingIframe = document.getElementById('thermal-print-frame') as HTMLIFrameElement;
    if (existingIframe) {
      existingIframe.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'thermal-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    iframe.style.border = 'none';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return true;
    }

    // Build safe document structure without raw doc.write HTML injection
    const safeClone = receiptElement.cloneNode(true) as HTMLElement;
    safeClone.querySelectorAll('script, iframe, object, embed, link, meta').forEach((el) => el.remove());
    safeClone.querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (name.startsWith('on') || ((name === 'href' || name === 'src') && val.startsWith('javascript:'))) {
          el.removeAttribute(attr.name);
        }
      });
    });

    doc.documentElement.setAttribute('dir', 'rtl');
    doc.documentElement.setAttribute('lang', 'ar');
    doc.head.innerHTML = '';
    const meta = doc.createElement('meta');
    meta.setAttribute('charset', 'utf-8');
    const title = doc.createElement('title');
    title.textContent = 'فاتورة حرارية';
    const style = doc.createElement('style');
    style.textContent = `
      @page { size: 80mm auto; margin: 1mm; }
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Courier New', monospace; }
      body { margin: 0; padding: 2mm 3mm; width: 74mm; font-size: 11px; color: #000; background: #fff; line-height: 1.3; direction: rtl; text-align: right; }
      .center { text-align: center; }
      .dashed { border-top: 1px dashed #000; margin: 4px 0; }
      .row { display: flex; justify-content: space-between; margin: 2px 0; font-size: 11px; }
      .bold { font-weight: bold; }
      .large { font-size: 13px; }
    `;
    doc.head.appendChild(meta);
    doc.head.appendChild(title);
    doc.head.appendChild(style);
    doc.body.innerHTML = '';
    doc.body.appendChild(doc.importNode(safeClone, true));

    // Instant trigger
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      }
      setTimeout(() => {
        iframe.remove();
      }, 3000);
    }, 50);

    return true;
  } catch (err) {
    console.warn('Iframe print fallback to window.print():', err);
    try {
      window.print();
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Exports receipt as an 80mm thermal PDF file for direct sharing or offline archiving.
 */
export async function exportReceiptToPDF(
  elementId: string = 'thermal-receipt-printable',
  fileName: string = 'Receipt.pdf'
): Promise<boolean> {
  try {
    const el = document.getElementById(elementId);
    if (!el) return false;

    const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
      import('jspdf'),
      import('html2canvas'),
    ]);

    const canvas = await html2canvas(el, {
      scale: 2.5,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdfWidth = 80; // 80mm width
    const pdfHeight = Math.max(100, (canvas.height * pdfWidth) / canvas.width);

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [pdfWidth, pdfHeight],
    });

    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(fileName);
    return true;
  } catch (err) {
    console.error('Failed to export thermal receipt to PDF:', err);
    return false;
  }
}

/**
 * Formats receipt details into clean text for WhatsApp sharing or clipboard copy.
 */
export function formatReceiptText(data: ThermalReceiptData, currency: string = '₺'): string {
  const lines: string[] = [];
  lines.push(`🧾 *فاتورة مبيعات - ${data.brandName || 'المطعم'}*`);
  if (data.orderId) lines.push(`رقم الطلب: #${data.orderId}`);
  lines.push(`المكان: ${data.table}`);
  lines.push(`التاريخ: ${data.date}`);
  lines.push('--------------------------------');
  data.cart.forEach((c) => {
    lines.push(`• ${c.item.name} × ${c.qty} = ${(c.item.price * c.qty).toFixed(0)} ${currency}`);
    if (c.notes) lines.push(`  ملاحظة: ${c.notes}`);
  });
  lines.push('--------------------------------');
  lines.push(`المجموع الفرعي: ${data.subtotal.toFixed(0)} ${currency}`);
  if (data.discount > 0) lines.push(`الخصم: -${data.discount.toFixed(0)} ${currency}`);
  if (data.tax > 0) lines.push(`الضريبة: ${data.tax.toFixed(0)} ${currency}`);
  lines.push(`*الإجمالي النهائي: ${data.grandTotal.toFixed(0)} ${currency}*`);
  lines.push(`طريقة الدفع: ${data.paymentMethod}`);
  if (data.customer?.phone) lines.push(`العميل: ${data.customer.name || ''} (${data.customer.phone})`);
  lines.push('✨ شكراً لتعاملكم معنا!');
  return lines.join('\n');
}
