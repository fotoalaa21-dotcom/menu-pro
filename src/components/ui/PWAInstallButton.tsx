import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { showAppToast } from '../../utils/uiFeedback';

interface PWAInstallButtonProps {
  variant?: 'dark' | 'light' | 'compact';
  className?: string;
  label?: string;
  iconOnly?: boolean;
  iconType?: 'download' | 'android';
}

const AndroidIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993.0001.5511-.4482.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993 0 .5511-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5902 8.2439 13.8533 7.8508 12 7.8508s-3.5902.3931-5.1367 1.0989L4.841 5.4467a.4161.4161 0 00-.5677-.1521.4157.4157 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3435-4.1021-2.6892-7.5743-6.1185-9.4396" />
  </svg>
);

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'dark',
  className = '',
  label,
  iconOnly = false,
  iconType = 'download',
}) => {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Never show install CTA when already running as an installed standalone PWA
  if (isInstalled) return null;

  const isTurkish =
    typeof document !== 'undefined' && (document.documentElement.lang || '').toLowerCase().startsWith('tr');

  const buttonLabel = label || (isTurkish ? 'Uygulamayı Yükle' : 'تثبيت التطبيق');

  const handleClick = async () => {
    if (canInstall) {
      const result = await promptInstall();
      if (result === 'accepted') {
        showAppToast(
          isTurkish
            ? 'Menu Pro cihazınıza başarıyla yüklendi!'
            : 'تم تثبيت تطبيق Menu Pro على جهازك بنجاح!',
          'success'
        );
      }
      return;
    }
    setShowGuideModal(true);
  };

  const baseStyles =
    variant === 'light'
      ? 'bg-slate-900 hover:bg-slate-800 text-white border border-slate-700'
      : variant === 'compact'
      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-300'
      : 'bg-white/15 hover:bg-amber-400 hover:text-slate-950 text-white border border-white/20';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`${iconOnly ? 'h-9 w-9 justify-center' : 'h-8 px-2.5 gap-1.5'} rounded-xl text-[11px] font-black flex items-center shadow-xs transition active:scale-95 cursor-pointer shrink-0 ${baseStyles} ${className}`}
        title={isTurkish ? 'Uygulamayı ana ekrana ekle (PWA)' : 'تثبيت التطبيق (أندرويد / PWA)'}
        aria-label={isTurkish ? 'Uygulamayı Yükle' : 'تثبيت التطبيق'}
      >
        {iconType === 'android' ? (
          <AndroidIcon className="w-4 h-4 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        {!iconOnly && <span className="hidden sm:inline">{buttonLabel}</span>}
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-[9600] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 font-cairo"
          role="dialog"
          aria-modal="true"
          aria-label="تثبيت التطبيق على الجهاز"
        >
          <div className="bg-white text-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-start">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black">
                    {isTurkish ? 'Menu Pro Uygulamasını Yükle' : 'تثبيت تطبيق Menu Pro على جهازك'}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {isTurkish ? 'Hızlı erişim ve tam ekran kasa/mutfak deneyimi' : 'وصول فوري بملء الشاشة للمدير والكاشير والمطبخ'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-rose-600 text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs leading-relaxed">
              {isIOS ? (
                <ol className="space-y-3">
                  <li className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-mono font-black flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <strong className="text-slate-900 block">
                        {isTurkish ? 'Safari Paylaş düğmesine dokunun' : 'اضغط على زر المشاركة (Share) في متصفح Safari'}
                      </strong>
                      <span className="text-slate-600 inline-flex items-center gap-1 mt-0.5">
                        <Share className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{isTurkish ? 'Ekranın alt kısmındaki paylaş simgesi' : 'أيقونة المربع مع السهم للأعلى أسفل الشاشة'}</span>
                      </span>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-mono font-black flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <strong className="text-slate-900 block">
                        {isTurkish ? '«Ana Ekrana Ekle» seçeneğini seçin' : 'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen)'}
                      </strong>
                      <span className="text-slate-600 inline-flex items-center gap-1 mt-0.5">
                        <PlusSquare className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{isTurkish ? 'Ardından sağ üstten «Ekle»ye dokunun' : 'ثم اضغط «إضافة» ليظهر التطبيق فوراً على جهازك'}</span>
                      </span>
                    </div>
                  </li>
                </ol>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="font-black text-slate-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        {isTurkish ? 'Chrome / Edge / Android Kurulumu' : 'التثبيت على أندرويد أو الكمبيوتر (Chrome / Edge)'}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      {isTurkish
                        ? 'Tarayıcı adres çubuğundaki yükleme simgesine veya menüden «Uygulamayı Yükle / Ana ekrana ekle» seçeneğine tıklayın.'
                        : 'اضغط على أيقونة التثبيت في شريط العنوان أعلى المتصفح، أو افتح قائمة المتصفح (⋮) واختر «تثبيت التطبيق / إضافة إلى الشاشة الرئيسية».'}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs cursor-pointer transition"
              >
                {isTurkish ? 'Anladım' : 'حسناً، فهمت'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
