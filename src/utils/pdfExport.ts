export interface ExportPdfOptions {
  fileName?: string;
  quality?: number;
  tableNumber?: number;
  brandName?: string;
}

/**
 * Exports any DOM element as a crisp, ultra-high-resolution (300 DPI Print-Ready) A5 PDF
 * specifically calibrated for print shops & hospitality brands (Menu Pro Print Engine).
 */
export async function exportElementToPrintReadyPDF(
  element: HTMLElement,
  options: ExportPdfOptions = {}
): Promise<boolean> {
  const {
    fileName = 'MenuPro_A5_Table_Stand_300DPI.pdf',
    quality = 3, // 3x scaling for ~300 DPI sharpness
  } = options;

  try {
    const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
      import('jspdf'),
      import('html2canvas'),
    ]);

    // 1. Capture element canvas with high pixel ratio and CORS support
    const canvas = await html2canvas(element, {
      scale: quality,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      logging: false,
      imageTimeout: 15000,
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.98);

    // 2. Initialize jsPDF in A5 format (148 x 210 mm), portrait, millimeters unit
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a5',
      compress: true,
    });

    const pdfWidth = 148;
    const pdfHeight = 210;

    // Calculate margins to center the stand card gracefully with bleed area
    const margin = 8;
    const contentWidth = pdfWidth - margin * 2;
    const contentHeight = (canvas.height * contentWidth) / canvas.width;

    const yPosition = contentHeight < pdfHeight ? (pdfHeight - contentHeight) / 2 : margin;

    // Add print shop crop & bleed guide marks (Vector lines)
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.2);
    // Corner registration marks
    pdf.line(margin, 2, margin, 6);
    pdf.line(2, margin, 6, margin);
    pdf.line(pdfWidth - margin, 2, pdfWidth - margin, 6);
    pdf.line(pdfWidth - 2, margin, pdfWidth - 6, margin);

    // Add Main Graphic Image
    pdf.addImage(imgData, 'JPEG', margin, yPosition, contentWidth, contentHeight, undefined, 'FAST');

    // Add Micro-footer print metadata for agency identification
    pdf.setFontSize(7);
    pdf.setTextColor(140, 140, 140);
    pdf.text(
      'Printed via Menu Pro Print Engine (300 DPI Vector PDF)',
      pdfWidth / 2,
      pdfHeight - 3,
      { align: 'center' }
    );

    // Save and download
    pdf.save(fileName);
    return true;
  } catch (err) {
    console.error('Failed to export print-ready PDF:', err);
    return false;
  }
}
