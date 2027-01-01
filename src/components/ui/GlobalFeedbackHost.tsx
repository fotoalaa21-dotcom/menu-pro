import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import {
  ConfirmRequestDetail,
  PromptRequestDetail,
  ToastEventDetail,
  subscribeToAppToasts,
  subscribeToConfirmDialogs,
  subscribeToPromptDialogs,
} from '../../utils/uiFeedback';
import type { AppLanguage } from '../../utils/translations';

interface GlobalFeedbackHostProps {
  language: AppLanguage;
}

export const GlobalFeedbackHost: React.FC<GlobalFeedbackHostProps> = ({ language }) => {
  const [activeToast, setActiveToast] = useState<ToastEventDetail | null>(null);
  const [activeConfirm, setActiveConfirm] = useState<ConfirmRequestDetail | null>(null);
  const [activePrompt, setActivePrompt] = useState<PromptRequestDetail | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubToast = subscribeToAppToasts((detail) => {
      setActiveToast(detail);
      if (timerRef.current) clearTimeout(timerRef.current);
      // Important error messages stay visible until the user reads or dismisses them
      if (detail.variant !== 'error') {
        timerRef.current = setTimeout(() => {
          setActiveToast((curr) => (curr && curr.id === detail.id ? null : curr));
        }, detail.durationMs || 2800);
      }
    });

    const unsubConfirm = subscribeToConfirmDialogs((detail) => {
      setActiveConfirm(detail);
    });

    const unsubPrompt = subscribeToPromptDialogs((detail) => {
      setPromptInput(detail.defaultValue || '');
      setActivePrompt(detail);
    });

    return () => {
      unsubToast();
      unsubConfirm();
      unsubPrompt();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Scroll lock & Escape key dismissal for open dialogs
  useEffect(() => {
    const isDialogOpen = Boolean(activeConfirm || activePrompt);
    if (!isDialogOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activePrompt) {
          const resolver = activePrompt.resolve;
          setActivePrompt(null);
          setPromptInput('');
          resolver(null);
        } else if (activeConfirm) {
          const resolver = activeConfirm.resolve;
          setActiveConfirm(null);
          resolver(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeConfirm, activePrompt]);

  const handleConfirmChoice = (accepted: boolean) => {
    if (!activeConfirm) return;
    const resolver = activeConfirm.resolve;
    setActiveConfirm(null);
    resolver(accepted);
  };

  const handlePromptSubmit = (confirmed: boolean) => {
    if (!activePrompt) return;
    const resolver = activePrompt.resolve;
    const value = promptInput;
    setActivePrompt(null);
    setPromptInput('');
    resolver(confirmed ? value : null);
  };

  const defaultConfirmTitle =
    language === 'tr' ? 'İşlemi Onayla' : language === 'en' ? 'Confirm Action' : 'تأكيد الإجراء';
  const defaultPromptTitle =
    language === 'tr' ? 'Bilgi Girişi' : language === 'en' ? 'Enter Information' : 'إدخال البيانات';
  const defaultConfirmBtn =
    language === 'tr' ? 'Onayla' : language === 'en' ? 'Confirm' : 'تأكيد';
  const defaultCancelBtn =
    language === 'tr' ? 'İptal' : language === 'en' ? 'Cancel' : 'إلغاء';
  const closeToastLabel =
    language === 'tr' ? 'Kapat' : language === 'en' ? 'Close' : 'إغلاق';

  const variantMeta = {
    success: {
      icon: CheckCircle2,
      ring: 'border-emerald-300 bg-white/95 text-slate-900',
      badge: 'bg-emerald-100 text-emerald-700',
    },
    error: {
      icon: XCircle,
      ring: 'border-rose-400 bg-white text-slate-900',
      badge: 'bg-rose-100 text-rose-700',
    },
    warning: {
      icon: AlertTriangle,
      ring: 'border-amber-300 bg-white/95 text-slate-900',
      badge: 'bg-amber-100 text-amber-700',
    },
    info: {
      icon: Info,
      ring: 'border-indigo-300 bg-white/95 text-slate-900',
      badge: 'bg-indigo-100 text-indigo-700',
    },
  };

  return (
    <>
      {/* Centered Toast (success/info auto-dismiss; errors stay visible until dismissed) */}
      {activeToast && (() => {
        const meta = variantMeta[activeToast.variant] || variantMeta.info;
        const Icon = meta.icon;
        const isPersistentError = activeToast.variant === 'error';
        return (
          <div
            role={isPersistentError ? 'alert' : 'status'}
            aria-live={isPersistentError ? 'assertive' : 'polite'}
            className="fixed inset-0 z-[10000] flex items-center justify-center pointer-events-none px-4"
          >
            <div
              className={`max-w-[90vw] sm:max-w-md w-auto rounded-2xl border-2 shadow-2xl backdrop-blur-md px-5 py-3.5 flex items-center gap-3 select-none animate-in fade-in zoom-in-95 duration-200 ${
                isPersistentError ? 'pointer-events-auto' : ''
              } ${meta.ring}`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${meta.badge}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-sm font-black leading-relaxed text-start">
                {activeToast.message}
              </span>
              {isPersistentError && (
                <button
                  type="button"
                  onClick={() => setActiveToast(null)}
                  aria-label={closeToastLabel}
                  className="ms-1 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Mobile & iFrame Friendly Confirm Dialog */}
      {activeConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleConfirmChoice(false);
          }}
          className="fixed inset-0 z-[10001] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 text-start animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  activeConfirm.danger
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="font-black text-sm text-slate-900">
                  {activeConfirm.title || defaultConfirmTitle}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {activeConfirm.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleConfirmChoice(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                {activeConfirm.cancelText || defaultCancelBtn}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmChoice(true)}
                className={`px-4 py-2 rounded-xl text-white text-xs font-black transition cursor-pointer shadow-xs ${
                  activeConfirm.danger
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {activeConfirm.confirmText || defaultConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile & iFrame Friendly Input Prompt Dialog */}
      {activePrompt && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) handlePromptSubmit(false);
          }}
          className="fixed inset-0 z-[10002] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handlePromptSubmit(true);
            }}
            className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 text-start animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="space-y-1.5">
              <h3 className="font-black text-sm text-slate-900">
                {activePrompt.title || defaultPromptTitle}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {activePrompt.message}
              </p>
            </div>
            <input
              type="text"
              autoFocus
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={activePrompt.placeholder || ''}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handlePromptSubmit(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                {activePrompt.cancelText || defaultCancelBtn}
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-xl text-white text-xs font-black transition cursor-pointer shadow-xs ${
                  activePrompt.danger
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {activePrompt.confirmText || defaultConfirmBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
