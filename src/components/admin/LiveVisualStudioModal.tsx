import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  MousePointerClick,
  SlidersHorizontal,
  Undo2,
  Redo2,
  SplitSquareHorizontal,
  LayoutTemplate,
  ExternalLink,
  Save,
  X,
  ArrowUp,
  Trash2,
  ImagePlus,
  Minus,
  Plus,
  Bold,
  AlignRight,
  AlignCenter,
  AlignLeft,
  RotateCcw,
  Palette,
  Sparkles,
  Upload,
  Send,
  Layers,
  Code2,
  CheckCircle2,
  Loader2,
  Eraser,
} from 'lucide-react';
import {
  VisualDeviceMode,
  SelectedVisualElement,
  VisualDomOperation,
  instrumentHtmlForEditor,
  buildPreviewSrcDoc,
  applyVisualOperationsToHtml,
  extractGlobalPaletteFromHtml,
  applyGlobalPaletteToHtml,
  compactHtmlSafely,
  compressImageFileInBrowser,
  VISUAL_STUDIO_READY_BLOCKS,
  appendSectionToHtml,
  ReadySectionBlock,
} from '../../utils/visualEditorEngine';
import { optimizeCloudinaryUrl } from '../../utils/imageUpload';
import { showAppToast } from '../../utils/uiFeedback';
import { authorizedFetch } from '../../lib/firebase';

export interface LiveVisualStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  tenantSlug?: string;
  liveUrl: string;
  initialHtml: string;
  initialMode?: 'custom-html' | 'react-live';
  initialPalette?: {
    background?: string;
    text?: string;
    primary?: string;
  };
  onSaveAndPublish: (payload: {
    html: string;
    enableCustomHtml?: boolean;
    palette?: { background?: string; text?: string; primary?: string };
  }) => Promise<void> | void;
}

const DEVICE_SPECS: Record<
  VisualDeviceMode,
  {
    label: string;
    viewportWidth: number;
    viewportHeight: number;
    bezelPadX: number;
    bezelPadTop: number;
    bezelPadBottom: number;
  }
> = {
  desktop: {
    label: 'كمبيوتر',
    viewportWidth: 1280,
    viewportHeight: 800,
    bezelPadX: 0,
    bezelPadTop: 0,
    bezelPadBottom: 0,
  },
  tablet: {
    label: 'تابلت',
    viewportWidth: 1120,
    viewportHeight: 740,
    bezelPadX: 22,
    bezelPadTop: 22,
    bezelPadBottom: 22,
  },
  mobile: {
    label: 'جوال',
    viewportWidth: 420,
    viewportHeight: 850,
    bezelPadX: 12,
    bezelPadTop: 26,
    bezelPadBottom: 14,
  },
};

export const LiveVisualStudioModal: React.FC<LiveVisualStudioModalProps> = ({
  isOpen,
  onClose,
  businessName,
  tenantSlug = 'menu-pro',
  liveUrl,
  initialHtml,
  initialMode,
  initialPalette,
  onSaveAndPublish,
}) => {
  const [previewMode, setPreviewMode] = useState<'custom-html' | 'react-live'>(
    initialMode || (initialHtml?.trim() ? 'custom-html' : 'react-live')
  );
  const [deviceMode, setDeviceMode] = useState<VisualDeviceMode>('desktop');
  const [pickerEnabled, setPickerEnabled] = useState<boolean>(true);
  const [showInspector, setShowInspector] = useState<boolean>(true);

  const [workingHtml, setWorkingHtml] = useState<string>(initialHtml || '');
  const [baselineHtml, setBaselineHtml] = useState<string>(initialHtml || '');
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [compareMode, setCompareMode] = useState<'off' | 'before' | 'split'>('off');
  const [selectedEl, setSelectedEl] = useState<SelectedVisualElement | null>(null);
  const [directTextDraft, setDirectTextDraft] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Global palette state (synced with HTML & optional React theme)
  const [paletteBg, setPaletteBg] = useState<string>(initialPalette?.background || '#ffffff');
  const [paletteText, setPaletteText] = useState<string>(initialPalette?.text || '#0f172a');
  const [palettePrimary, setPalettePrimary] = useState<string>(initialPalette?.primary || '#f59e0b');
  const [extractedSwatches, setExtractedSwatches] = useState<string[]>([]);

  // AI prompt + Ctrl+V image paste + progress bar state
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [attachedImageUrl, setAttachedImageUrl] = useState<string>('');
  const [attachedPreviewDataUrl, setAttachedPreviewDataUrl] = useState<string>('');
  const [attachedMimeType, setAttachedMimeType] = useState<string>('image/webp');
  const [isDraggingImage, setIsDraggingImage] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressStage, setProgressStage] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [aiFeedback, setAiFeedback] = useState<string>('');

  // ResizeObserver stage measurement
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const elementImageInputRef = useRef<HTMLInputElement | null>(null);
  const aiImageInputRef = useRef<HTMLInputElement | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 1100,
    height: 760,
  });

  // Sync state when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setWorkingHtml(initialHtml || '');
    setBaselineHtml(initialHtml || '');
    setUndoStack([]);
    setRedoStack([]);
    setCompareMode('off');
    setSelectedEl(null);
    setAiFeedback('');
    setAttachedImageUrl('');
    setAttachedPreviewDataUrl('');
    setPreviewMode(initialMode || (initialHtml?.trim() ? 'custom-html' : 'react-live'));

    if (initialHtml?.trim()) {
      const extracted = extractGlobalPaletteFromHtml(initialHtml);
      setPaletteBg(extracted.background);
      setPaletteText(extracted.text);
      setPalettePrimary(extracted.primary);
      setExtractedSwatches(extracted.extracted);
    } else if (initialPalette) {
      setPaletteBg(initialPalette.background || '#ffffff');
      setPaletteText(initialPalette.text || '#0f172a');
      setPalettePrimary(initialPalette.primary || '#f59e0b');
      setExtractedSwatches([]);
    }
  }, [isOpen, initialHtml, initialMode, initialPalette]);

  // Keep extracted swatches updated as HTML changes
  useEffect(() => {
    if (!workingHtml?.trim()) return;
    const pal = extractGlobalPaletteFromHtml(workingHtml);
    setExtractedSwatches(pal.extracted);
  }, [workingHtml]);

  // Measure live stage dimensions via ResizeObserver for exact proportional scaling
  useEffect(() => {
    if (!isOpen) return;
    const node = stageContainerRef.current;
    if (!node) return;

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({
          width: Math.max(240, rect.width - 32),
          height: Math.max(240, rect.height - 32),
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(() => updateSize());
    observer.observe(node);
    return () => observer.disconnect();
  }, [isOpen, showInspector]);

  // Listen to iframe postMessage events (element selection & ready handshake)
  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current?.contentWindow || event.source !== iframeRef.current.contentWindow) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'VE_IFRAME_READY') {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'VE_SET_PICKER_MODE', enabled: pickerEnabled },
          '*'
        );
      } else if (msg.type === 'VE_ELEMENT_SELECTED') {
        const nextEl: SelectedVisualElement | null = msg.payload || null;
        setSelectedEl(nextEl);
        setDirectTextDraft(nextEl?.text || '');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isOpen, pickerEnabled]);

  // Sync pickerEnabled into iframe immediately when toggled
  useEffect(() => {
    if (!isOpen || previewMode !== 'custom-html') return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'VE_SET_PICKER_MODE', enabled: pickerEnabled },
      '*'
    );
  }, [pickerEnabled, isOpen, previewMode]);

  // Instrumented HTML + iframe srcDoc
  const instrumentedHtml = useMemo(() => instrumentHtmlForEditor(workingHtml), [workingHtml]);
  const previewSrcDoc = useMemo(() => buildPreviewSrcDoc(instrumentedHtml), [instrumentedHtml]);
  const baselineSrcDoc = useMemo(
    () => buildPreviewSrcDoc(instrumentHtmlForEditor(baselineHtml)),
    [baselineHtml]
  );

  // Push snapshot to Undo stack and apply new HTML (clears Redo stack on new edit)
  const commitHtmlChange = useCallback(
    (nextHtml: string, reselectTargetId?: string | null) => {
      setUndoStack((prev) => [...prev.slice(-24), workingHtml]);
      setRedoStack([]);
      setWorkingHtml(nextHtml);
      if (compareMode === 'before') setCompareMode('off');
      if (reselectTargetId) {
        setTimeout(() => {
          iframeRef.current?.contentWindow?.postMessage(
            { type: 'VE_SELECT_BY_ID', targetId: reselectTargetId },
            '*'
          );
        }, 140);
      }
    },
    [workingHtml, compareMode]
  );

  // Instant surgical operation helper (Zero AI wait)
  const runInstantOperation = useCallback(
    (op: VisualDomOperation, successMessage?: string) => {
      if (previewMode !== 'custom-html') {
        showAppToast('التعديل المباشر للعناصر يعمل على وضع تصميم HTML المخصص.', 'info');
        return;
      }
      const res = applyVisualOperationsToHtml(workingHtml, [op]);
      if (res.appliedCount > 0) {
        commitHtmlChange(res.html, op.op === 'remove' ? null : op.targetId);
        if (op.op === 'remove') {
          setSelectedEl(null);
          setDirectTextDraft('');
        }
        if (successMessage) showAppToast(successMessage, 'success');
      } else if (res.errors.length > 0) {
        showAppToast(res.errors[0], 'error');
      }
    },
    [previewMode, workingHtml, commitHtmlChange]
  );

  // Insert 1-click ready-made section block (after selected element or appended to body)
  const handleInsertReadyBlock = useCallback(
    (block: ReadySectionBlock) => {
      if (previewMode !== 'custom-html') {
        showAppToast('لإدراج البلوكات الجاهزة، يرجى التبديل إلى وضع «HTML المخصص».', 'info');
        return;
      }
      if (selectedEl?.targetId) {
        const res = applyVisualOperationsToHtml(workingHtml, [
          {
            op: 'insert_after',
            targetId: selectedEl.targetId,
            html: block.html,
          },
        ]);
        if (res.appliedCount > 0) {
          commitHtmlChange(res.html, selectedEl.targetId);
          showAppToast(`تم إدراج «${block.title}» بعد العنصر المحدد بنجاح`, 'success');
          return;
        }
      }
      const appended = appendSectionToHtml(workingHtml, block.html);
      commitHtmlChange(appended, null);
      showAppToast(`تم إضافة «${block.title}» في نهاية الصفحة بنجاح`, 'success');
    },
    [previewMode, selectedEl, workingHtml, commitHtmlChange]
  );

  // Undo handler (pushes current state to Redo stack)
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-24), workingHtml]);
    setWorkingHtml(previous);
    setSelectedEl(null);
    showAppToast('تم التراجع عن آخر تعديل بنجاح', 'info');
  }, [undoStack, workingHtml]);

  // Redo handler (restores undone state)
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-24), workingHtml]);
    setWorkingHtml(next);
    setSelectedEl(null);
    showAppToast('تمت إعادة التعديل بنجاح', 'info');
  }, [redoStack, workingHtml]);

  // Keyboard shortcuts: Ctrl+Z (Undo) / Ctrl+Y or Ctrl+Shift+Z (Redo)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleUndo, handleRedo]);

  // Upload & compress image to Cloudinary (NEVER base64 in Firestore or HTML!)
  const uploadCompressedImageToCloud = useCallback(
    async (file: File | Blob, subFolder: string = 'visual_studio'): Promise<{ url: string; previewDataUrl: string; mimeType: string } | null> => {
      try {
        setIsBusy(true);
        setProgressPercent(22);
        setProgressStage('ضغط وتحجيم الصورة في المتصفح...');
        const compressed = await compressImageFileInBrowser(file, 1400, 0.84);

        setProgressPercent(58);
        setProgressStage(`رفع الصورة سحابياً إلى Cloudinary (${compressed.sizeKb} KB)...`);

        const response = await authorizedFetch('/api/media/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dataUrl: compressed.dataUrl,
            folder: `${subFolder}/${tenantSlug.replace(/[^a-zA-Z0-9_-]/g, '_') || 'studio'}`,
            fileName: `visual_${Date.now()}`,
          }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data?.success || !data?.url) {
          throw new Error(data?.error || 'فشل رفع الصورة إلى Cloudinary. تأكد من تهيئة مفاتيح السحابة.');
        }

        setProgressPercent(100);
        setProgressStage('تم رفع الصورة بنجاح');
        const optimizedUrl = optimizeCloudinaryUrl(String(data.url));
        return {
          url: optimizedUrl,
          previewDataUrl: compressed.dataUrl,
          mimeType: compressed.mimeType,
        };
      } catch (err: any) {
        showAppToast(err?.message || 'تعذر رفع الصورة حالياً', 'error');
        return null;
      } finally {
        setTimeout(() => {
          setIsBusy(false);
          setProgressPercent(0);
          setProgressStage('');
        }, 450);
      }
    },
    [tenantSlug]
  );

  // Global Ctrl+V clipboard image paste listener inside Visual Studio
  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          e.preventDefault();
          const uploaded = await uploadCompressedImageToCloud(blob, 'visual_studio_paste');
          if (uploaded) {
            setAttachedImageUrl(uploaded.url);
            setAttachedPreviewDataUrl(uploaded.previewDataUrl);
            setAttachedMimeType(uploaded.mimeType);
            showAppToast('تم لصق الصورة ورفعها سحابياً! يمكنك تطبيقها فوراً على العنصر المحدد.', 'success');
          }
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, uploadCompressedImageToCloud]);

  // Handle instant image upload directly onto selected element
  const handleElementImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedEl) return;
    const uploaded = await uploadCompressedImageToCloud(file, 'visual_studio_elements');
    if (uploaded) {
      runInstantOperation(
        {
          op: 'set_image',
          targetId: selectedEl.targetId,
          imageUrl: uploaded.url,
          expectedTag: selectedEl.tag,
        },
        'تم تحديث الصورة على العنصر المحدد فوراً'
      );
    }
  };

  // Handle AI attachment file pick or drag-drop
  const handleAiImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showAppToast('يرجى اختيار ملف صورة صالح فقط.', 'error');
      return;
    }
    const uploaded = await uploadCompressedImageToCloud(file, 'visual_studio_ai');
    if (uploaded) {
      setAttachedImageUrl(uploaded.url);
      setAttachedPreviewDataUrl(uploaded.previewDataUrl);
      setAttachedMimeType(uploaded.mimeType);
      showAppToast('تم إرفاق الصورة ورفعها بنجاح', 'success');
    }
  };

  // Apply Global Palette instantly
  const handleApplyGlobalPalette = (next: { background?: string; text?: string; primary?: string }) => {
    const updatedBg = next.background ?? paletteBg;
    const updatedText = next.text ?? paletteText;
    const updatedPrimary = next.primary ?? palettePrimary;
    setPaletteBg(updatedBg);
    setPaletteText(updatedText);
    setPalettePrimary(updatedPrimary);

    if (previewMode === 'custom-html' && workingHtml.trim()) {
      const styled = applyGlobalPaletteToHtml(workingHtml, {
        background: updatedBg,
        text: updatedText,
        primary: updatedPrimary,
      });
      commitHtmlChange(styled, selectedEl?.targetId || null);
    }
  };

  // Execute AI Structured DOM Edit Request
  const handleRunAiVisualEdit = async () => {
    if (previewMode !== 'custom-html') {
      showAppToast('المحرر الذكي للعناصر يعمل عند تفعيل وضع تصميم HTML المخصص.', 'info');
      return;
    }
    if (!aiPrompt.trim() && !attachedImageUrl) {
      showAppToast('اكتب التعديل المطلوب أو ألصق صورة بـ Ctrl+V أولاً.', 'info');
      return;
    }

    setIsBusy(true);
    setAiFeedback('');
    setProgressPercent(25);
    setProgressStage('تحليل الطلب وفحص العنصر المحدد...');

    try {
      const progressTimer = setTimeout(() => {
        setProgressPercent(62);
        setProgressStage('توليد عمليات التعديل الدقيقة (Structured DOM Ops)...');
      }, 650);

      const res = await authorizedFetch('/api/design-studio/visual-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(tenantSlug ? { tenantSlug } : {}),
          html: instrumentedHtml,
          prompt: aiPrompt.trim(),
          imageUrl: attachedImageUrl || undefined,
          imageBase64: attachedPreviewDataUrl || undefined,
          imageMimeType: attachedMimeType || undefined,
          selectedElement: selectedEl || undefined,
        }),
      });

      clearTimeout(progressTimer);
      setProgressPercent(86);
      setProgressStage('تطبيق التعديل على الشاشة الحية...');

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'تعذر تنفيذ الطلب الذكي حالياً.');
      }

      if (data.needsTargetSelection || !Array.isArray(data.operations) || data.operations.length === 0) {
        const msg =
          data.explanation ||
          'يرجى تفعيل «تحديد من الشاشة» والنقر على العنصر المطلوب أولاً لتنفيذ التعديل بدقة.';
        setAiFeedback(msg);
        showAppToast(msg, 'info');
        return;
      }

      const applied = applyVisualOperationsToHtml(workingHtml, data.operations as VisualDomOperation[]);
      if (applied.appliedCount > 0) {
        const firstTarget = (data.operations[0] as VisualDomOperation)?.targetId;
        const wasRemoved = (data.operations as VisualDomOperation[]).some((o) => o.op === 'remove');
        commitHtmlChange(applied.html, wasRemoved ? null : firstTarget);
        if (wasRemoved) {
          setSelectedEl(null);
          setDirectTextDraft('');
        }
        setProgressPercent(100);
        setProgressStage('تم تطبيق التعديل بنجاح');
        setAiFeedback(data.explanation || `تم تطبيق ${applied.appliedCount} تعديل بنجاح.`);
        showAppToast(data.explanation || 'تم تطبيق التعديل الذكي على الشاشة الحية', 'success');
        setAiPrompt('');
        setAttachedImageUrl('');
        setAttachedPreviewDataUrl('');
      } else {
        const errText = applied.errors[0] || 'لم يتم مطابقة العنصر المستهدف في الصفحة.';
        setAiFeedback(errText);
        showAppToast(errText, 'error');
      }
    } catch (err: any) {
      const msg = err?.message || 'حدث خطأ أثناء تنفيذ التعديل الذكي.';
      setAiFeedback(msg);
      showAppToast(msg, 'error');
    } finally {
      setTimeout(() => {
        setIsBusy(false);
        setProgressPercent(0);
        setProgressStage('');
      }, 500);
    }
  };

  // Save & Publish
  const handleSave = async () => {
    setIsSaving(true);
    try {
      const compacted = workingHtml.trim() ? compactHtmlSafely(workingHtml) : '';
      await onSaveAndPublish({
        html: compacted,
        enableCustomHtml: previewMode === 'custom-html' && compacted.length > 0,
        palette: {
          background: paletteBg,
          text: paletteText,
          primary: palettePrimary,
        },
      });
      showAppToast('تم حفظ ونشر التصميم بنجاح', 'success');
    } catch (err: any) {
      showAppToast(err?.message || 'تعذر حفظ التصميم حالياً', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  // Compute exact ResizeObserver proportional scaling for real device frames
  const spec = DEVICE_SPECS[deviceMode];
  const logicalViewportW =
    deviceMode === 'desktop' ? Math.max(1280, Math.floor(stageSize.width)) : spec.viewportWidth;
  const logicalViewportH =
    deviceMode === 'desktop' ? Math.max(740, Math.floor(stageSize.height)) : spec.viewportHeight;

  const totalFrameW = logicalViewportW + spec.bezelPadX * 2;
  const totalFrameH = logicalViewportH + spec.bezelPadTop + spec.bezelPadBottom;

  const scale =
    deviceMode === 'desktop'
      ? Math.min(1, stageSize.width / totalFrameW)
      : Math.min(1, stageSize.width / totalFrameW, stageSize.height / totalFrameH);

  const scaledBoxW = Math.round(totalFrameW * scale);
  const scaledBoxH = Math.round(totalFrameH * scale);
  const scalePercent = Math.round(scale * 100);

  const currentFontSize = selectedEl?.computedStyle?.fontSize || 16;
  const isCurrentBold =
    selectedEl?.computedStyle?.fontWeight === 'bold' ||
    Number(selectedEl?.computedStyle?.fontWeight) >= 700;

  return (
    <div
      className="fixed inset-0 z-[9500] bg-slate-950 text-slate-100 flex flex-col font-cairo overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="المحرر المرئي الحي"
    >
      {/* Hidden File Inputs */}
      <input
        ref={elementImageInputRef}
        type="file"
        accept="image/*"
        onChange={handleElementImageFileChange}
        className="hidden"
      />
      <input
        ref={aiImageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleAiImageFile(f);
        }}
        className="hidden"
      />

      {/* ==================== TOP STUDIO BAR ==================== */}
      <header className="h-14 shrink-0 bg-slate-900 border-b border-slate-800 px-3 sm:px-4 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        {/* Start: Brand & Live Slug */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="text-start leading-tight">
            <div className="text-xs sm:text-sm font-black text-white truncate max-w-[160px] sm:max-w-[220px]">
              {businessName || 'المحرر المرئي الحي'}
            </div>
            <div className="text-[10px] font-mono text-slate-400 truncate max-w-[160px]" dir="ltr">
              /{tenantSlug}
            </div>
          </div>

          {/* Preview Mode Toggle: Custom HTML vs React Live */}
          <div className="hidden md:flex items-center bg-slate-950 border border-slate-800 rounded-xl p-0.5 ms-2">
            <button
              type="button"
              onClick={() => setPreviewMode('custom-html')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                previewMode === 'custom-html'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>HTML المخصص</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewMode('react-live');
                setSelectedEl(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                previewMode === 'react-live'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>صفحة المنصة الحية</span>
            </button>
          </div>
        </div>

        {/* Center: Real Device Switcher */}
        <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-xl p-1 shrink-0">
          {(
            [
              { id: 'desktop', icon: Monitor, label: 'كمبيوتر', dim: '1280px' },
              { id: 'tablet', icon: Tablet, label: 'تابلت', dim: '1120×740' },
              { id: 'mobile', icon: Smartphone, label: 'جوال', dim: '420×850' },
            ] as const
          ).map((dev) => {
            const Icon = dev.icon;
            const active = deviceMode === dev.id;
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => setDeviceMode(dev.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                title={`${dev.label} (${dev.dim})`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{dev.label}</span>
              </button>
            );
          })}
          <span className="hidden lg:inline-block px-2 text-[10px] font-mono text-slate-400 border-s border-slate-800">
            <bdi dir="ltr">{scalePercent}%</bdi>
          </span>
        </div>

        {/* End: Studio Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {previewMode === 'custom-html' && (
            <button
              type="button"
              onClick={() => setPickerEnabled((p) => !p)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border cursor-pointer transition ${
                pickerEnabled
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="تفعيل أو إيقاف تحديد العناصر بالنقر من الشاشة"
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تحديد من الشاشة</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowInspector((s) => !s)}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border cursor-pointer transition ${
              showInspector
                ? 'bg-indigo-600/30 border-indigo-400/60 text-indigo-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>يحرر</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer transition"
            title="تراجع عن آخر تعديل (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">تراجع</span>
            {undoStack.length > 0 && (
              <span className="text-[10px] font-mono bg-slate-950 px-1.5 rounded text-amber-300">
                {undoStack.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer transition"
            title="إعادة التعديل (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">إعادة</span>
            {redoStack.length > 0 && (
              <span className="text-[10px] font-mono bg-slate-950 px-1.5 rounded text-emerald-300">
                {redoStack.length}
              </span>
            )}
          </button>

          {previewMode === 'custom-html' && (
            <button
              type="button"
              onClick={() =>
                setCompareMode((prev) => (prev === 'off' ? 'split' : 'off'))
              }
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition ${
                compareMode !== 'off'
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="مقارنة التصميم قبل وبعد التعديلات"
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">قبل / بعد</span>
            </button>
          )}

          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-sky-300 flex items-center gap-1 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden md:inline">الموقع الحي</span>
          </a>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition active:scale-95"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>حفظ ونشر</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white border border-slate-700 cursor-pointer transition"
            aria-label="إغلاق المحرر"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ==================== PROGRESS BAR (VISIBLE DURING UPLOAD / AI EDIT) ==================== */}
      {(isBusy || progressPercent > 0) && (
        <div className="bg-slate-900 border-b border-indigo-500/30 px-4 py-2 flex items-center gap-3 shrink-0">
          <Loader2 className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-indigo-200 truncate">{progressStage || 'جاري المعالجة...'}</span>
              <span className="font-mono text-amber-300 shrink-0">{progressPercent}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-amber-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(5, progressPercent))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== SPLIT STUDIO WORKSPACE ==================== */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LIVE INTERACTIVE PREVIEW STAGE */}
        <main
          ref={stageContainerRef}
          className="flex-1 min-w-0 min-h-0 bg-[radial-gradient(circle_at_top,_#1e293b_0%,_#020617_75%)] flex flex-col items-center justify-center p-4 overflow-auto gap-3"
        >
          {/* Before / After Comparison Mode Switcher */}
          {previewMode === 'custom-html' && compareMode !== 'off' && (
            <div className="w-full max-w-2xl bg-slate-900/95 border border-sky-500/40 rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-lg">
              <div className="flex items-center gap-2 text-xs font-black text-sky-300">
                <SplitSquareHorizontal className="w-4 h-4" />
                <span>وضع مقارنة قبل / بعد</span>
              </div>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setCompareMode('split')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    compareMode === 'split'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  جنباً إلى جنب
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('before')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    compareMode === 'before'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  الأصل قبل التعديل
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('off')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-emerald-300 hover:bg-slate-800 cursor-pointer transition"
                >
                  العودة للتحرير الحي
                </button>
              </div>
            </div>
          )}

          {previewMode === 'custom-html' && compareMode === 'split' ? (
            <div className="w-full flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex flex-col min-h-[380px] rounded-2xl overflow-hidden border border-amber-500/40 bg-slate-900 shadow-xl">
                <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs font-black">
                  <span className="text-amber-300">الأصل قبل التعديل (قبل)</span>
                  <span className="text-[10px] font-mono text-slate-400">Baseline</span>
                </div>
                <iframe
                  title="Before Comparison Preview"
                  srcDoc={baselineSrcDoc}
                  sandbox="allow-scripts"
                  className="w-full flex-1 border-0 bg-white block"
                />
              </div>
              <div className="flex flex-col min-h-[380px] rounded-2xl overflow-hidden border border-emerald-500/50 bg-slate-900 shadow-xl">
                <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs font-black">
                  <span className="text-emerald-300">النسخة المعدّلة الآن (بعد)</span>
                  <span className="text-[10px] font-mono text-emerald-400">
                    {undoStack.length} تعديلات
                  </span>
                </div>
                <iframe
                  ref={iframeRef}
                  title="After Comparison Preview"
                  srcDoc={previewSrcDoc}
                  sandbox="allow-scripts allow-forms"
                  className="w-full flex-1 border-0 bg-white block"
                />
              </div>
            </div>
          ) : (
            /* Explicit scaled wrapper reserving exact scaled pixel dimensions so nothing overflows */
            <div
              dir="ltr"
              style={{
                width: `${scaledBoxW}px`,
                height: `${scaledBoxH}px`,
                position: 'relative',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: `${totalFrameW}px`,
                  height: `${totalFrameH}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                  position: 'absolute',
                  top: 0,
                  left: 0,
                }}
                className={
                  deviceMode === 'mobile'
                    ? 'rounded-[46px] bg-slate-900 border-[4px] border-slate-700 shadow-[0_25px_70px_rgba(0,0,0,0.65)] flex flex-col items-center relative'
                    : deviceMode === 'tablet'
                    ? 'rounded-[32px] bg-slate-900 border-[4px] border-slate-700 shadow-[0_25px_70px_rgba(0,0,0,0.65)] flex items-center justify-center relative'
                    : 'rounded-2xl bg-white border border-slate-700 shadow-2xl overflow-hidden'
                }
              >
                {/* Mobile Top Notch */}
                {deviceMode === 'mobile' && (
                  <div className="h-[26px] w-full flex items-center justify-center shrink-0">
                    <div className="w-28 h-4 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center gap-2">
                      <span className="w-10 h-1 rounded-full bg-slate-800" />
                      <span className="w-2 h-2 rounded-full bg-indigo-900 border border-slate-700" />
                    </div>
                  </div>
                )}

                {/* Tablet Landscape Front Camera */}
                {deviceMode === 'tablet' && (
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-slate-950 border border-slate-600" />
                )}

                {/* Isolated Live Preview Iframe */}
                <div
                  style={{
                    width: `${logicalViewportW}px`,
                    height: `${logicalViewportH}px`,
                  }}
                  className={`bg-white overflow-hidden ${
                    deviceMode === 'mobile'
                      ? 'rounded-[34px]'
                      : deviceMode === 'tablet'
                      ? 'rounded-[18px]'
                      : ''
                  }`}
                >
                  {previewMode === 'custom-html' ? (
                    <iframe
                      ref={iframeRef}
                      title="Live Visual Studio Preview"
                      srcDoc={compareMode === 'before' ? baselineSrcDoc : previewSrcDoc}
                      sandbox="allow-scripts allow-forms"
                      className="w-full h-full border-0 bg-white block"
                    />
                  ) : (
                    <iframe
                      title="Live Platform Interactive Preview"
                      src={liveUrl}
                      className="w-full h-full border-0 bg-white block"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* ==================== INSPECTOR & STUDIO SIDEBAR ==================== */}
        {showInspector && (
          <aside className="w-full lg:w-[375px] xl:w-[400px] shrink-0 bg-slate-900 border-t lg:border-t-0 lg:border-s border-slate-800 flex flex-col max-h-[48vh] lg:max-h-full overflow-y-auto text-start">
            <div className="p-4 space-y-4">
              {/* 1. SELECTED ELEMENT BANNER + PARENT STEP-UP */}
              <section className="rounded-2xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-amber-400 flex items-center gap-1.5">
                    <MousePointerClick className="w-3.5 h-3.5" />
                    <span>العنصر المحدد من الشاشة</span>
                  </span>
                  {selectedEl && (
                    <div className="flex items-center gap-1.5">
                      {selectedEl.hasParent && (
                        <button
                          type="button"
                          onClick={() =>
                            iframeRef.current?.contentWindow?.postMessage({ type: 'VE_SELECT_PARENT' }, '*')
                          }
                          className="px-2 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/40 text-[10px] font-black text-indigo-200 flex items-center gap-1 cursor-pointer transition"
                          title="توسيع التحديد إلى الحاوية الأب خطوة للأعلى"
                        >
                          <ArrowUp className="w-3 h-3" />
                          <span>الأكبر ↑</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEl(null);
                          iframeRef.current?.contentWindow?.postMessage({ type: 'VE_CLEAR_SELECTION' }, '*');
                        }}
                        className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
                        title="إلغاء التحديد"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {selectedEl ? (
                  <div className="space-y-1.5">
                    <div className="text-xs font-black text-white leading-snug">
                      أنت تحدد الآن: <span className="text-amber-300">{selectedEl.humanTitle}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-bold">
                        {selectedEl.locationLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-indigo-950 border border-indigo-800 text-indigo-300 font-mono">
                        &lt;{selectedEl.tag}&gt; #{selectedEl.targetId}
                      </span>
                      {selectedEl.icon && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-950 border border-emerald-800 text-emerald-300 font-mono">
                          icon:{selectedEl.icon}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {previewMode === 'custom-html'
                      ? 'انقر على أي نص أو زر أو صورة في شاشة المعاينة لتعديله أو تنسيقه أو حذفه فوراً.'
                      : 'أنت تعاين الآن صفحة المنصة التفاعلية (React). بدّل إلى «HTML المخصص» لتحديد العناصر مباشرة أو عدّل الألوان العامة أدناه.'}
                  </p>
                )}
              </section>

              {/* 2. INSTANT STYLING, TEXT & TYPOGRAPHY STUDIO (ZERO AI WAIT) */}
              {selectedEl && previewMode === 'custom-html' && (
                <section className="rounded-2xl bg-slate-950/90 border border-amber-500/30 p-3.5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white">التحكم الفوري بالعنصر</span>
                    <button
                      type="button"
                      onClick={() =>
                        runInstantOperation(
                          {
                            op: 'remove',
                            targetId: selectedEl.targetId,
                            expectedTag: selectedEl.tag,
                            expectedIconTokens: selectedEl.iconTokens,
                          },
                          'تم حذف العنصر المحدد وحده بنجاح'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 text-[10px] font-black flex items-center gap-1 cursor-pointer transition"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>حذف العنصر المحدد فوراً</span>
                    </button>
                  </div>

                  {/* Direct Text Input + Add/Replace Image */}
                  {!selectedEl.isImage && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-400 block">تعديل النص المباشر:</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={directTextDraft}
                          onChange={(e) => setDirectTextDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              runInstantOperation(
                                {
                                  op: 'replace_text',
                                  targetId: selectedEl.targetId,
                                  text: directTextDraft,
                                  expectedTag: selectedEl.tag,
                                },
                                'تم تحديث النص فوراً'
                              );
                            }
                          }}
                          className="flex-1 bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            runInstantOperation(
                              {
                                op: 'replace_text',
                                targetId: selectedEl.targetId,
                                text: directTextDraft,
                                expectedTag: selectedEl.tag,
                              },
                              'تم تحديث النص فوراً'
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer shrink-0"
                        >
                          تطبيق
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => elementImageInputRef.current?.click()}
                    disabled={isBusy}
                    className="w-full py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-300 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{selectedEl.isImage ? 'استبدال الصورة (رفع سحابي)' : 'إضافة صورة له (رفع سحابي)'}</span>
                  </button>

                  {/* Font Size (- / +), Bold, Alignment */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-400 block">حجم الخط</span>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.max(10, currentFontSize - 2);
                            runInstantOperation({
                              op: 'set_style',
                              targetId: selectedEl.targetId,
                              style: { 'font-size': `${next}px` },
                            });
                          }}
                          className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white cursor-pointer"
                          title="تصغير الخط"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-mono font-black text-amber-300">
                          <bdi dir="ltr">{currentFontSize}px</bdi>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.min(96, currentFontSize + 2);
                            runInstantOperation({
                              op: 'set_style',
                              targetId: selectedEl.targetId,
                              style: { 'font-size': `${next}px` },
                            });
                          }}
                          className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white cursor-pointer"
                          title="تكبير الخط"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-400 block">الوزن والمحاذاة</span>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            runInstantOperation({
                              op: 'set_style',
                              targetId: selectedEl.targetId,
                              style: { 'font-weight': isCurrentBold ? '400' : '800' },
                            })
                          }
                          className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                            isCurrentBold ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                          title="خط عريض (Bold)"
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        {(
                          [
                            { id: 'right', icon: AlignRight, title: 'يمين' },
                            { id: 'center', icon: AlignCenter, title: 'وسط' },
                            { id: 'left', icon: AlignLeft, title: 'يسار' },
                          ] as const
                        ).map((al) => {
                          const Icon = al.icon;
                          const active = selectedEl.computedStyle.textAlign === al.id;
                          return (
                            <button
                              key={al.id}
                              type="button"
                              onClick={() =>
                                runInstantOperation({
                                  op: 'set_style',
                                  targetId: selectedEl.targetId,
                                  style: { 'text-align': al.id },
                                })
                              }
                              className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                active ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                              title={al.title}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Colors: Text, Background, Border (with clear) */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        label: 'لون النص',
                        cssProp: 'color',
                        value: selectedEl.computedStyle.color || '#ffffff',
                      },
                      {
                        label: 'الخلفية',
                        cssProp: 'background-color',
                        value: selectedEl.computedStyle.backgroundColor || '#0f172a',
                      },
                      {
                        label: 'الإطار',
                        cssProp: 'border-color',
                        value: selectedEl.computedStyle.borderColor || '#f59e0b',
                      },
                    ].map((item) => (
                      <div
                        key={item.cssProp}
                        className="bg-slate-900 border border-slate-800 rounded-xl p-2 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400">{item.label}</span>
                          <button
                            type="button"
                            onClick={() =>
                              runInstantOperation({
                                op: 'set_style',
                                targetId: selectedEl.targetId,
                                style: { [item.cssProp]: '' },
                              })
                            }
                            className="text-slate-500 hover:text-rose-400 cursor-pointer"
                            title={`مسح ${item.label}`}
                          >
                            <Eraser className="w-3 h-3" />
                          </button>
                        </div>
                        <input
                          type="color"
                          value={item.value.startsWith('#') && item.value.length === 7 ? item.value : '#ffffff'}
                          onChange={(e) => {
                            const extra =
                              item.cssProp === 'border-color' ? { 'border-style': 'solid', 'border-width': '1px' } : {};
                            runInstantOperation({
                              op: 'set_style',
                              targetId: selectedEl.targetId,
                              style: { [item.cssProp]: e.target.value, ...extra },
                            });
                          }}
                          className="w-full h-7 rounded-lg cursor-pointer bg-transparent border-0"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Border Radius Slider */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-slate-400">استدارة الزوايا</span>
                      <span className="font-mono text-amber-300">
                        <bdi dir="ltr">{selectedEl.computedStyle.borderRadius || 0}px</bdi>
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={48}
                      step={2}
                      value={Math.min(48, selectedEl.computedStyle.borderRadius || 0)}
                      onChange={(e) =>
                        runInstantOperation({
                          op: 'set_style',
                          targetId: selectedEl.targetId,
                          style: { 'border-radius': `${e.target.value}px` },
                        })
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      runInstantOperation(
                        { op: 'reset_style', targetId: selectedEl.targetId },
                        'تمت إعادة ضبط تنسيق العنصر المحدد'
                      )
                    }
                    className="w-full py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة ضبط تنسيق العنصر</span>
                  </button>
                </section>
              )}

              {/* 3. GLOBAL SITE PALETTE */}
              <section className="rounded-2xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-indigo-400" />
                    <span>ألوان الموقع العامة</span>
                  </span>
                  {extractedSwatches.length > 0 && (
                    <div className="flex items-center gap-1">
                      {extractedSwatches.slice(0, 5).map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => handleApplyGlobalPalette({ primary: hex })}
                          style={{ backgroundColor: hex }}
                          className="w-4 h-4 rounded-full border border-white/30 cursor-pointer hover:scale-110 transition"
                          title={`تطبيق اللون السائد ${hex}`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'background' as const, label: 'خلفية الموقع', value: paletteBg },
                    { key: 'text' as const, label: 'النصوص العامة', value: paletteText },
                    { key: 'primary' as const, label: 'اللون الرئيسي', value: palettePrimary },
                  ].map((field) => (
                    <label
                      key={field.key}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-2 space-y-1 cursor-pointer block"
                    >
                      <span className="text-[10px] font-bold text-slate-400 block truncate">{field.label}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={field.value}
                          onChange={(e) => handleApplyGlobalPalette({ [field.key]: e.target.value })}
                          className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
                        />
                        <span className="text-[9px] font-mono text-slate-300 uppercase" dir="ltr">
                          {field.value}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </section>

              {/* 3.5 READY-MADE 1-CLICK SECTION BLOCKS LIBRARY */}
              {previewMode === 'custom-html' && (
                <section className="rounded-2xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white flex items-center gap-1.5">
                      <LayoutTemplate className="w-4 h-4 text-emerald-400" />
                      <span>مكتبة الأقسام الجاهزة (بضغطة زر)</span>
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      {selectedEl ? 'يُدرج بعد المحدد' : 'يُضاف أسفل الصفحة'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {VISUAL_STUDIO_READY_BLOCKS.map((block) => (
                      <button
                        key={block.id}
                        type="button"
                        onClick={() => handleInsertReadyBlock(block)}
                        className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-400/50 text-start transition cursor-pointer group flex flex-col justify-between gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            {block.badge}
                          </span>
                          <Plus className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-300 transition" />
                        </div>
                        <div>
                          <div className="text-[11px] font-black text-white leading-snug">{block.title}</div>
                          <div className="text-[10px] text-slate-400 leading-tight mt-0.5 line-clamp-2">
                            {block.subtitle}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* 4. SMART AI VISUAL EDITOR + CTRL+V IMAGE PASTE */}
              <section
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingImage(true);
                }}
                onDragLeave={() => setIsDraggingImage(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingImage(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleAiImageFile(file);
                }}
                className={`rounded-2xl border p-3.5 space-y-3 transition ${
                  isDraggingImage
                    ? 'bg-indigo-950/80 border-amber-400 ring-2 ring-amber-400/40'
                    : 'bg-gradient-to-b from-indigo-950/60 to-slate-950 border-indigo-500/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>التعديل الذكي الجراحي (AI)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => aiImageInputRef.current?.click()}
                    disabled={isBusy}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-sky-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>إرفاق / Ctrl+V</span>
                  </button>
                </div>

                {attachedImageUrl && (
                  <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-900 border border-emerald-500/40">
                    <img
                      src={attachedPreviewDataUrl || attachedImageUrl}
                      alt="الصورة المرفقة"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-700 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-black text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>صورة جاهزة على Cloudinary</span>
                      </div>
                      {selectedEl && (
                        <button
                          type="button"
                          onClick={() => {
                            runInstantOperation(
                              {
                                op: 'set_image',
                                targetId: selectedEl.targetId,
                                imageUrl: attachedImageUrl,
                              },
                              'تم إدراج الصورة في العنصر المحدد فوراً'
                            );
                            setAttachedImageUrl('');
                            setAttachedPreviewDataUrl('');
                          }}
                          className="mt-1 text-[10px] font-black text-amber-300 hover:underline cursor-pointer"
                        >
                          تطبيق فوري على العنصر المحدد ←
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedImageUrl('');
                        setAttachedPreviewDataUrl('');
                      }}
                      className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void handleRunAiVisualEdit();
                    }
                  }}
                  placeholder="مثال: اجعل هذا الزر باللون الذهبي وأضف له ظل ناعم — أو ألصق صورة مباشرة بـ Ctrl+V..."
                  className="w-full bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 outline-none resize-none leading-relaxed"
                />

                {aiFeedback && (
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-indigo-500/30 text-[11px] text-indigo-200 leading-relaxed">
                    {aiFeedback}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleRunAiVisualEdit()}
                  disabled={isBusy || previewMode !== 'custom-html'}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-amber-500 hover:from-indigo-500 hover:to-amber-400 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition active:scale-95"
                >
                  {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>تنفيذ التعديل الذكي على العنصر المحدد</span>
                </button>
              </section>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
