import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Upload,
  Sparkles,
  Copy,
  Check,
  X,
  Loader2,
  Table2,
  AlertCircle,
  Download,
  Trash2,
} from 'lucide-react';
import type { Category, MenuItem } from '../../types';
import { authorizedFetch } from '../../lib/firebase';
import { formatNumber, stripBidiChars, toLatinDigits } from '../../utils/formatters';
import { showAppToast } from '../../utils/uiFeedback';

interface DocumentMenuImportPanelProps {
  categories: Category[];
  currency: string;
  tenantSlug?: string;
  onImportMenuItems: (newItems: Omit<MenuItem, 'id'>[]) => void;
  onClose: () => void;
}

interface ParsedDraftItem {
  id: string;
  selected: boolean;
  name: string;
  nameTr: string;
  desc: string;
  descTr: string;
  category: string;
  price: number;
  icon: string;
}

const ACCEPTED_EXTENSIONS =
  '.pdf,.doc,.docx,.docm,.xls,.xlsx,.xlsm,.xlsb,.ppt,.pptx,.pptm,.pps,.ppsx,.odt,.ods,.odp,.rtf,.epub,.csv';
const MAX_CLIENT_BYTES = 6 * 1024 * 1024;
const MAX_AI_PARSE_CHARS = 24000;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف من جهازك.'));
    reader.readAsDataURL(file);
  });
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${formatNumber(bytes)} B`;
  if (bytes < 1024 * 1024) return `${formatNumber(Math.round(bytes / 1024))} KB`;
  return `${formatNumber(Number((bytes / (1024 * 1024)).toFixed(2)))} MB`;
}

function parseNumericPrice(raw: string): number | null {
  const normalized = toLatinDigits(raw || '')
    .replace(/[^\d.,]/g, '')
    .trim();
  if (!normalized) return null;

  // Handle European/Turkish decimals (e.g., 1.250,50 or 180,50) vs standard (1,250.50)
  let clean = normalized;
  if (clean.includes(',') && clean.includes('.')) {
    if (clean.lastIndexOf(',') > clean.lastIndexOf('.')) {
      clean = clean.replace(/\./g, '').replace(',', '.');
    } else {
      clean = clean.replace(/,/g, '');
    }
  } else if (clean.includes(',')) {
    const parts = clean.split(',');
    clean = parts[parts.length - 1].length === 2 ? clean.replace(',', '.') : clean.replace(/,/g, '');
  }

  const num = Number(clean);
  if (!Number.isFinite(num) || num < 0 || num > 1_000_000) return null;
  return Number(num.toFixed(2));
}

function isSeparatorRow(line: string): boolean {
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim());
}

/**
 * Zero-AI local extractor for structured Markdown tables produced by @firecrawl/anydoc
 * (e.g., Excel/CSV/Word menu tables with name, price, category, description columns).
 */
function extractItemsFromMarkdownTables(
  markdown: string,
  defaultCategory: string
): ParsedDraftItem[] {
  const lines = markdown.split(/\r?\n/);
  const extracted: ParsedDraftItem[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line.startsWith('|') || i + 1 >= lines.length || !isSeparatorRow(lines[i + 1])) {
      i += 1;
      continue;
    }

    const parseCells = (row: string) =>
      row
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => stripBidiChars(c.trim()));

    const headers = parseCells(line).map((h) => h.toLowerCase());
    const nameIdx = headers.findIndex((h) =>
      /(اسم|الاسم|الصنف|الطبق|name|item|dish|product|ürün|ad)/i.test(h)
    );
    const priceIdx = headers.findIndex((h) =>
      /(سعر|السعر|ثمن|price|cost|fiyat|tutar)/i.test(h)
    );
    const descIdx = headers.findIndex((h) =>
      /(وصف|الوصف|مكونات|desc|description|açıklama|detay)/i.test(h)
    );
    const catIdx = headers.findIndex((h) =>
      /(قسم|القسم|فئة|الفئة|تصنيف|category|section|kategori)/i.test(h)
    );

    const resolvedNameIdx = nameIdx >= 0 ? nameIdx : 0;
    const resolvedPriceIdx = priceIdx >= 0 ? priceIdx : headers.length > 1 ? 1 : -1;

    i += 2;
    while (i < lines.length && lines[i].trim().startsWith('|')) {
      const cells = parseCells(lines[i]);
      const rawName = (cells[resolvedNameIdx] || '').trim();
      const rawPrice = resolvedPriceIdx >= 0 ? cells[resolvedPriceIdx] || '' : '';
      const parsedPrice = parseNumericPrice(rawPrice);

      if (rawName && parsedPrice !== null && rawName.length <= 140) {
        extracted.push({
          id: `tbl_${extracted.length}_${Date.now()}`,
          selected: true,
          name: rawName,
          nameTr: '',
          desc: descIdx >= 0 ? (cells[descIdx] || '').trim() : '',
          descTr: '',
          category: (catIdx >= 0 && cells[catIdx]?.trim()) || defaultCategory,
          price: parsedPrice,
          icon: '🍽️',
        });
      }
      i += 1;
    }
  }

  return extracted;
}

export const DocumentMenuImportPanel: React.FC<DocumentMenuImportPanelProps> = ({
  categories,
  currency,
  tenantSlug,
  onImportMenuItems,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const defaultCategory = categories[0]?.name || 'أطباق رئيسية';

  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [isParsingAi, setIsParsingAi] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [docMeta, setDocMeta] = useState<{
    fileName: string;
    format: string;
    byteSize: number;
    charCount: number;
    truncated: boolean;
  } | null>(null);
  const [markdown, setMarkdown] = useState('');
  const [draftItems, setDraftItems] = useState<ParsedDraftItem[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setDraftItems([]);

    if (file.size === 0) {
      setErrorMsg('الملف المحدد فارغ.');
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setErrorMsg('حجم الملف يتجاوز الحد الأقصى المسموح به (6 MB).');
      return;
    }

    setIsConverting(true);
    try {
      const fileBase64 = await readFileAsBase64(file);
      const response = await authorizedFetch('/api/documents/to-markdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          fileBase64,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || 'تعذر تحويل الملف. يرجى التحقق من صيغته والمحاولة مجدداً.');
      }

      const md = typeof data.markdown === 'string' ? data.markdown : '';
      setMarkdown(md);
      setDocMeta({
        fileName: data.fileName || file.name,
        format: String(data.format || '').toUpperCase(),
        byteSize: Number(data.byteSize) || file.size,
        charCount: Number(data.charCount) || md.length,
        truncated: Boolean(data.truncated),
      });

      const autoTableItems = extractItemsFromMarkdownTables(md, defaultCategory);
      if (autoTableItems.length > 0) {
        setDraftItems(autoTableItems);
        showAppToast(
          `تم تحويل الملف واستخراج ${formatNumber(autoTableItems.length)} صنف من الجدول مباشرة (بدون استهلاك حصة ذكاء اصطناعي).`,
          'success'
        );
      } else {
        showAppToast('تم تحويل المستند إلى نص Markdown بنجاح.', 'success');
      }
    } catch (err: any) {
      const message = err?.message || 'حدث خطأ أثناء تحويل الملف.';
      setErrorMsg(message);
      showAppToast(message, 'error');
    } finally {
      setIsConverting(false);
    }
  };

  const handleParseTablesLocally = () => {
    const items = extractItemsFromMarkdownTables(markdown, defaultCategory);
    if (items.length === 0) {
      showAppToast(
        'لم يتم العثور على جدول بأسماء وأسعار واضحة. جرّب زر الاستخراج بالذكاء الاصطناعي.',
        'info'
      );
      return;
    }
    setDraftItems(items);
    showAppToast(`تم استخراج ${formatNumber(items.length)} صنف من الجدول مباشرة.`, 'success');
  };

  const handleParseWithAi = async () => {
    const trimmed = markdown.trim();
    if (!trimmed) {
      showAppToast('حوّل ملفاً أولاً أو الصق نص المنيو قبل الاستخراج.', 'warning');
      return;
    }
    const textForAi = trimmed.slice(0, MAX_AI_PARSE_CHARS);
    setIsParsingAi(true);
    setErrorMsg(null);
    try {
      const response = await authorizedFetch('/api/gemini/parse-menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(tenantSlug ? { tenantSlug } : {}),
          text: textForAi,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success || !Array.isArray(data.items)) {
        throw new Error(data?.error || 'تعذر تحليل النص بالذكاء الاصطناعي.');
      }

      const mapped: ParsedDraftItem[] = data.items
        .filter((it: any) => it && typeof it.nameAr === 'string' && it.nameAr.trim())
        .map((it: any, idx: number) => ({
          id: `ai_${idx}_${Date.now()}`,
          selected: true,
          name: stripBidiChars(String(it.nameAr).trim()),
          nameTr: stripBidiChars(String(it.nameTr || '').trim()),
          desc: stripBidiChars(String(it.descAr || '').trim()),
          descTr: stripBidiChars(String(it.descTr || '').trim()),
          category: stripBidiChars(String(it.category || defaultCategory).trim()) || defaultCategory,
          price: Number.isFinite(Number(it.price)) ? Number(Number(it.price).toFixed(2)) : 0,
          icon: typeof it.icon === 'string' && it.icon.trim() ? it.icon.trim() : '🍽️',
        }));

      setDraftItems(mapped);
      if (mapped.length === 0) {
        showAppToast('لم يتم العثور على أطباق واضحة داخل الملف.', 'info');
      } else {
        showAppToast(
          `تم استخراج ${formatNumber(mapped.length)} صنف باللغتين العربية والتركية بنجاح.`,
          'success'
        );
      }
    } catch (err: any) {
      const message = err?.message || 'حدث خطأ أثناء الاستخراج بالذكاء الاصطناعي.';
      setErrorMsg(message);
      showAppToast(message, 'error');
    } finally {
      setIsParsingAi(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      showAppToast('تم نسخ نص Markdown.', 'success');
    } catch {
      showAppToast('تعذر النسخ التلقائي — يمكنك التحديد والنسخ يدوياً من المربع.', 'warning');
    }
  };

  const selectedCount = draftItems.filter((item) => item.selected).length;

  const handleConfirmImport = () => {
    const toImport = draftItems
      .filter((item) => item.selected && item.name.trim())
      .map(
        (item): Omit<MenuItem, 'id'> => ({
          name: stripBidiChars(item.name.trim()),
          ...(item.nameTr.trim() ? { nameTr: stripBidiChars(item.nameTr.trim()) } : {}),
          category: stripBidiChars(item.category.trim()) || defaultCategory,
          price: Number.isFinite(item.price) && item.price >= 0 ? item.price : 0,
          desc: stripBidiChars(item.desc.trim()),
          ...(item.descTr.trim() ? { descTr: stripBidiChars(item.descTr.trim()) } : {}),
          icon: item.icon || '🍽️',
          status: 'available',
        })
      );

    if (toImport.length === 0) {
      showAppToast('يرجى تحديد صنف واحد على الأقل للاستيراد.', 'warning');
      return;
    }

    onImportMenuItems(toImport);
    onClose();
  };

  return (
    <div className="bg-white text-slate-900 rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#5A2D82]/10 text-[#5A2D82] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-base text-slate-900">
              استيراد المنيو من ملف (PDF / Word / Excel / CSV)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              يحوّل المستندات النصية وجداول الأسعار إلى نص منظم بسرعة (بواسطة{' '}
              <bdi dir="ltr" className="font-mono text-[11px] font-bold text-[#5A2D82]">
                anydoc
              </bdi>
              ) دون إرسال الملف لخدمات خارجية، مع إمكانية مراجعة الأصناف قبل الاستيراد.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer shrink-0"
          aria-label="إغلاق لوحة استيراد الملفات"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          void handleFile(dropped);
        }}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
          isDragging
            ? 'border-[#5A2D82] bg-[#5A2D82]/5'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS}
          className="sr-only"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            void handleFile(picked);
          }}
        />
        <div className="flex flex-col items-center gap-2.5">
          {isConverting ? (
            <Loader2 className="w-7 h-7 text-[#5A2D82] animate-spin" />
          ) : (
            <Upload className="w-7 h-7 text-slate-500" />
          )}
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-800">
              {isConverting
                ? 'جارٍ تحويل المستند إلى نص منظم...'
                : 'اسحب الملف هنا أو اختره من جهازك'}
            </p>
            <p className="text-[11px] text-slate-500">
              الصيغ المدعومة:{' '}
              <bdi dir="ltr" className="font-mono">
                PDF, DOCX, DOC, XLSX, XLS, CSV, PPTX, ODT, ODS, RTF, EPUB
              </bdi>{' '}
              · الحد الأقصى <bdi dir="ltr" className="font-mono">6 MB</bdi>
            </p>
          </div>
          <button
            type="button"
            disabled={isConverting}
            onClick={() => fileInputRef.current?.click()}
            className="mt-1 px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] disabled:opacity-60 text-white text-xs font-black transition cursor-pointer"
          >
            اختيار ملف من الجهاز
          </button>
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span className="leading-relaxed">{errorMsg}</span>
        </div>
      )}

      {/* Extracted Markdown Preview & Actions */}
      {(markdown || docMeta) && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-600 font-bold">
              {docMeta && (
                <>
                  <span className="text-slate-900">{docMeta.fileName}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <bdi dir="ltr" className="font-mono text-[#5A2D82]">
                    {docMeta.format}
                  </bdi>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <bdi dir="ltr" className="font-mono tabular-nums">
                    {formatFileSize(docMeta.byteSize)}
                  </bdi>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatNumber(docMeta.charCount)} حرف
                  </span>
                  {docMeta.truncated && (
                    <span className="text-amber-700">(تم اقتصاص العرض لأول 200,000 حرف)</span>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ النص'}</span>
              </button>
              <button
                type="button"
                onClick={handleParseTablesLocally}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Table2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>قراءة الجدول محلياً</span>
              </button>
              <button
                type="button"
                disabled={isParsingAi}
                onClick={() => void handleParseWithAi()}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                {isParsingAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{isParsingAi ? 'جارٍ التحليل...' : 'استخراج الأصناف بالذكاء الاصطناعي'}</span>
              </button>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-slate-500">
              معاينة النص المستخرج (Markdown) — يمكنك تعديله قبل الاستخراج:
            </span>
            <textarea
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              rows={6}
              dir="auto"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base sm:text-xs font-mono text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]"
            />
          </label>
          {markdown.length > MAX_AI_PARSE_CHARS && (
            <p className="text-[11px] text-amber-700 font-bold">
              ملاحظة: عند التحليل بالذكاء الاصطناعي يُرسل أول{' '}
              <span className="font-mono tabular-nums">{formatNumber(MAX_AI_PARSE_CHARS)}</span> حرف فقط.
            </p>
          )}
        </div>
      )}

      {/* Extracted Items Review Table */}
      {draftItems.length > 0 && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-black text-sm text-slate-900">
              الأصناف المستخرجة للمراجعة ({formatNumber(selectedCount)} من{' '}
              {formatNumber(draftItems.length)} محدد)
            </h4>
            <div className="flex items-center gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setDraftItems((prev) => prev.map((it) => ({ ...it, selected: true })))}
                className="text-[#5A2D82] hover:underline cursor-pointer"
              >
                تحديد الكل
              </button>
              <span className="text-slate-300" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={() => setDraftItems((prev) => prev.map((it) => ({ ...it, selected: false })))}
                className="text-slate-600 hover:underline cursor-pointer"
              >
                إلغاء الكل
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center">اختيار</th>
                  <th className="py-2.5 px-3 text-start font-black">اسم الصنف</th>
                  <th className="py-2.5 px-3 text-start font-black">القسم</th>
                  <th className="py-2.5 px-3 text-start font-black w-28">
                    السعر ({currency})
                  </th>
                  <th className="py-2.5 px-3 w-12 text-center">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {draftItems.map((item) => (
                  <tr key={item.id} className={item.selected ? 'bg-white' : 'bg-slate-50/70 opacity-60'}>
                    <td className="py-2 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() =>
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, selected: !row.selected } : row
                            )
                          )
                        }
                        className="w-4 h-4 accent-[#5A2D82] cursor-pointer"
                        aria-label={`تحديد ${item.name}`}
                      />
                    </td>
                    <td className="py-2 px-3 min-w-[180px]">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, name: e.target.value } : row
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-base sm:text-xs font-bold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]"
                      />
                      {item.nameTr && (
                        <p className="text-[11px] text-slate-500 mt-0.5 pe-1">{item.nameTr}</p>
                      )}
                    </td>
                    <td className="py-2 px-3 min-w-[130px]">
                      <input
                        type="text"
                        value={item.category}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, category: e.target.value } : row
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-base sm:text-xs text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        value={item.price}
                        dir="ltr"
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row) =>
                              row.id === item.id
                                ? { ...row, price: Number(e.target.value) || 0 }
                                : row
                            )
                          )
                        }
                        className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 text-base sm:text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5A2D82]"
                      />
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) => prev.filter((row) => row.id !== item.id))
                        }
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                        aria-label={`حذف ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={handleConfirmImport}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                استيراد الأصناف المحددة ({formatNumber(selectedCount)})
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
