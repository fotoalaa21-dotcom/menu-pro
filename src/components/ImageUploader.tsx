import React, { useState, useRef, useEffect } from 'react';
import { Upload, Image as ImageIcon, Link as LinkIcon, Trash2, Check, Sparkles, Camera, CheckCircle2, Cloud, AlertTriangle } from 'lucide-react';
import { processAndUploadImage, FALLBACK_LOGO_IMAGE, isValidImageSrc, optimizeCloudinaryUrl } from '../utils/imageUpload';
import { showAppToast } from '../utils/uiFeedback';

interface ImageUploaderProps {
  label?: string;
  value?: string;
  onChange: (url: string) => void;
  type?: 'logo' | 'banner' | 'dish' | 'offer' | 'general';
  placeholder?: string;
  className?: string;
  hint?: string;
  compact?: boolean;
  restaurantId?: string | number;
}

const PRESETS: Record<string, { label: string; url: string }[]> = {
  logo: [
    { label: 'لوجو مطعم برجر', url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=200&auto=format&fit=crop&q=80' },
    { label: 'لوجو كافيه عصري', url: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=200&auto=format&fit=crop&q=80' },
    { label: 'لوجو مطبخ شرقي', url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=200&auto=format&fit=crop&q=80' },
    { label: 'لوجو بيتزا إيطالي', url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=200&auto=format&fit=crop&q=80' },
  ],
  banner: [
    { label: 'لاونج ومطعم فاخر', url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80' },
    { label: 'مشاوي ومطبخ شرقي', url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&auto=format&fit=crop&q=80' },
    { label: 'كافيه عصري ومخبوزات', url: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1200&auto=format&fit=crop&q=80' },
    { label: 'أجواء ليلية راقية', url: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&auto=format&fit=crop&q=80' },
  ],
  dish: [
    { label: 'برجر لحم مشوي 🍔', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80' },
    { label: 'شاورما عربي مقطعة 🌯', url: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=600&auto=format&fit=crop&q=80' },
    { label: 'بيتزا إيطالية طازجة 🍕', url: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=600&auto=format&fit=crop&q=80' },
    { label: 'مشاوي مشكلة وكباب 🍢', url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&auto=format&fit=crop&q=80' },
    { label: 'قهوة وحلويات شرقية ☕', url: 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=600&auto=format&fit=crop&q=80' },
    { label: 'مقبلات وسلطات فريش 🥗', url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
  ],
  offer: [
    { label: 'عرض كومبو برجر 🍔', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80' },
    { label: 'عرض شاورما عربي عائلي 🌯', url: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=800&auto=format&fit=crop&q=80' },
    { label: 'عرض بيتزا 2+1 مجاناً 🍕', url: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=800&auto=format&fit=crop&q=80' },
  ],
  general: [
    { label: 'صورة مطعم عامة', url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&auto=format&fit=crop&q=80' },
    { label: 'صورة طاولة وضيافة', url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80' },
  ]
};

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label,
  value = '',
  onChange,
  type = 'general',
  placeholder = 'https://...',
  className = '',
  hint,
  compact = false,
  restaurantId = '1',
}) => {
  const [mode, setMode] = useState<'upload' | 'url' | 'presets'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeStoragePath, setActiveStoragePath] = useState<string>(`menu_pro/menus/${restaurantId}`);
  const [uploadOrigin, setUploadOrigin] = useState<'cloud' | 'compressed' | 'external'>('external');
  const [previewError, setPreviewError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPreviewError(false);
  }, [value]);

  const handleFileChange = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      return;
    }

    try {
      setIsProcessing(true);
      const dims =
        type === 'logo'
          ? { maxWidth: 640, maxHeight: 640, quality: 0.88, maxDataUrlBytes: 500 * 1024, preserveAlpha: true }
          : type === 'banner'
          ? { maxWidth: 1600, maxHeight: 900, quality: 0.84, maxDataUrlBytes: 900 * 1024 }
          : { maxWidth: 1100, maxHeight: 1100, quality: 0.84, maxDataUrlBytes: 750 * 1024 };

      const uploadResult = await processAndUploadImage(file, {
        restaurantId,
        customName: file.name ? file.name.split('.')[0] : type,
        ...dims,
      });

      setActiveStoragePath(uploadResult.storagePath);
      setUploadOrigin(uploadResult.isCloudStorage ? 'cloud' : 'compressed');
      setPreviewError(false);
      if (uploadResult.url) {
        onChange(optimizeCloudinaryUrl(uploadResult.url));
        showAppToast('تم رفع الصورة على سحابة Cloudinary بنجاح', 'success');
      } else {
        showAppToast(
          uploadResult.error || 'تعذر رفع الصورة إلى Cloudinary. تحقق من إعدادات السيرفر.',
          'error',
          3800
        );
      }
    } catch (e: any) {
      console.error('Cloudinary image upload failed', e);
      showAppToast(e?.message || 'تعذر رفع الصورة إلى سحابة Cloudinary.', 'error', 3600);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const presetsList = PRESETS[type] || PRESETS.dish;

  return (
    <div className={`space-y-2 bg-white/80 p-3 rounded-2xl border border-slate-200 ${className}`}>
      {/* Header & Mode Selector Tabs */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {label && (
          <label className="block text-slate-800 font-bold text-xs flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
            <span>{label}</span>
          </label>
        )}
        
        {/* Mode selector pills (Device upload vs Direct URL vs Presets) */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl text-[11px] font-semibold border border-slate-200 ms-auto">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer ${
              mode === 'upload' ? 'bg-amber-400 text-slate-950 font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-3 h-3" />
            <span>رفع من الجهاز</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer ${
              mode === 'url' ? 'bg-amber-400 text-slate-950 font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LinkIcon className="w-3 h-3" />
            <span>رابط مباشر (URL)</span>
          </button>
          {presetsList && presetsList.length > 0 && (
            <button
              type="button"
              onClick={() => setMode('presets')}
              className={`px-2 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer ${
                mode === 'presets' ? 'bg-amber-400 text-slate-950 font-black shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3 h-3 text-amber-600" />
              <span>جاهزة</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode 1: Direct File Upload from Phone / PC */}
      {mode === 'upload' && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
            isDragging
              ? 'border-amber-500 bg-amber-50/70 scale-[1.01]'
              : 'border-amber-300 hover:border-amber-500 bg-white hover:bg-amber-50/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileChange(e.target.files[0]);
              }
            }}
          />
          
          <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shadow-xs">
            {isProcessing ? (
              <div className="w-5 h-5 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Camera className="w-5 h-5" />
            )}
          </div>

          <div>
            <div className="text-xs font-bold text-slate-800">
              <span className="text-amber-600 hover:underline">اضغط لاختيار صورة من جهازك أو جوالك 📁</span>
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5">
              أو اسحب الصورة وأفلتها هنا (PNG, JPG, WebP - يتم تحسين الحجم تلقائياً)
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Direct Image URL */}
      {mode === 'url' && (
        <div className="space-y-1.5 bg-white p-3 rounded-2xl border border-slate-200">
          <label className="block text-[11px] font-bold text-slate-600">ألصق رابط الصورة المباشر من الإنترنت:</label>
          <div className="relative">
            <input
              type="url"
              value={value}
              onChange={(e) => onChange(optimizeCloudinaryUrl(e.target.value))}
              placeholder={placeholder || 'https://res.cloudinary.com/...'}
              className="w-full bg-white border border-slate-300 rounded-xl ps-3 pe-8 py-2 font-mono text-xs text-slate-800 outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
              dir="ltr"
            />
            <LinkIcon className="w-4 h-4 text-slate-600 absolute end-2.5 top-1/2 -translate-y-1/2" />
          </div>
          <p className="text-[10px] text-slate-600">
            يدعم روابط Cloudinary (تحسين تلقائي WebP) أو أي رابط صورة مباشر
          </p>
        </div>
      )}

      {/* Mode 3: Curated Presets */}
      {mode === 'presets' && presetsList && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
          {presetsList.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onChange(optimizeCloudinaryUrl(preset.url))}
              className={`p-2 rounded-xl border text-start transition flex flex-col gap-1.5 group relative overflow-hidden cursor-pointer ${
                value === preset.url ? 'border-amber-500 bg-amber-50/80 ring-2 ring-amber-300' : 'border-slate-200 bg-white hover:border-amber-400 hover:bg-white'
              }`}
            >
              <div className="w-full h-14 rounded-lg bg-slate-200 overflow-hidden relative">
                <img src={preset.url} alt={preset.label} className="w-full h-full object-cover group-hover:scale-105 transition" />
                {value === preset.url && (
                  <div className="absolute inset-0 bg-amber-500/40 flex items-center justify-center text-white">
                    <Check className="w-5 h-5 stroke-[3]" />
                  </div>
                )}
              </div>
              <span className="text-[10px] font-bold text-slate-700 truncate block w-full text-center">{preset.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Current Preview Card */}
      {value && (
        <div className={`flex items-center justify-between gap-3 p-2.5 bg-white rounded-xl border shadow-xs ${
          previewError || !isValidImageSrc(value) ? 'border-amber-300 bg-amber-50/30' : 'border-emerald-200'
        }`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className={`overflow-hidden rounded-xl bg-white border border-slate-200 shrink-0 ${
              type === 'logo' ? 'w-12 h-12' : type === 'banner' ? 'w-20 h-12' : 'w-14 h-12'
            }`}>
              <img
                src={isValidImageSrc(value) ? optimizeCloudinaryUrl(value) : FALLBACK_LOGO_IMAGE}
                alt="معاينة الصورة"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallbackApplied !== '1') {
                    img.dataset.fallbackApplied = '1';
                    img.src = FALLBACK_LOGO_IMAGE;
                  }
                  setPreviewError(true);
                }}
              />
            </div>
            <div className="min-w-0">
              {previewError || !isValidImageSrc(value) ? (
                <span className="text-[11px] font-black text-amber-800 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>تعذر تحميل معاينة الرابط — تأكد من صحة الرابط أو ارفع الصورة</span>
                </span>
              ) : (
                <span className="text-[11px] font-black text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {uploadOrigin === 'cloud'
                      ? 'تم رفع الصورة في التخزين السحابي'
                      : uploadOrigin === 'compressed'
                      ? 'تم ضغط وحفظ الصورة بنجاح'
                      : 'تم اعتماد الصورة بنجاح'}
                  </span>
                </span>
              )}
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] bg-white text-slate-700 px-1.5 py-0.5 rounded font-mono font-bold flex items-center gap-1 border border-slate-200 truncate max-w-[220px]">
                  <Cloud className="w-3 h-3 text-indigo-500 shrink-0" />
                  <span className="truncate">{activeStoragePath}</span>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPreviewError(false);
              onChange('');
            }}
            className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 text-[11px] font-bold rounded-lg transition shrink-0 flex items-center gap-1 border border-rose-200"
            title="إزالة الصورة"
          >
            <Trash2 className="w-3 h-3" />
            <span>إزالة</span>
          </button>
        </div>
      )}

      {hint && <p className="text-[10px] text-slate-600 mt-0.5">{hint}</p>}
    </div>
  );
};

