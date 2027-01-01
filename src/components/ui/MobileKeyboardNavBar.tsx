import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Check } from 'lucide-react';
import type { AppLanguage } from '../../utils/translations';

interface MobileKeyboardNavBarProps {
  language: AppLanguage;
}

const FOCUSABLE_FIELD_SELECTOR =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="color"]):not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly]), select:not([disabled])';

function isEditableField(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (!el.matches(FOCUSABLE_FIELD_SELECTOR)) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

function getOrderedFields(activeEl: HTMLElement): HTMLElement[] {
  const scope: ParentNode = activeEl.closest('form, [role="dialog"], main') || document;
  const all = Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_FIELD_SELECTOR));
  return all.filter((el) => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && isEditableField(el);
  });
}

/**
 * Floating mobile navigation bar positioned cleanly above the virtual keyboard
 * providing Previous / Next / Done controls for long forms on touch devices.
 */
export const MobileKeyboardNavBar: React.FC<MobileKeyboardNavBarProps> = ({ language }) => {
  const [activeField, setActiveField] = useState<HTMLElement | null>(null);
  const [bottomOffset, setBottomOffset] = useState<number>(0);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateViewportMetrics = () => {
      const mobile = window.innerWidth < 1024 || 'ontouchstart' in window;
      setIsMobileViewport(mobile);
      const vv = window.visualViewport;
      if (vv) {
        const keyboardHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        setBottomOffset(keyboardHeight);
      } else {
        setBottomOffset(0);
      }
    };

    const applyInputHints = (el: HTMLElement) => {
      if (el instanceof HTMLInputElement) {
        if (!el.getAttribute('inputmode')) {
          if (el.type === 'email') el.setAttribute('inputmode', 'email');
          else if (el.type === 'tel') el.setAttribute('inputmode', 'tel');
          else if (el.type === 'url') el.setAttribute('inputmode', 'url');
          else if (el.type === 'number') el.setAttribute('inputmode', 'decimal');
        }
        if (!el.getAttribute('dir') && (el.type === 'email' || el.type === 'tel' || el.type === 'url')) {
          el.setAttribute('dir', 'ltr');
        }
      }
      if (!el.getAttribute('enterkeyhint') && !(el instanceof HTMLTextAreaElement)) {
        const list = getOrderedFields(el);
        const idx = list.indexOf(el);
        el.setAttribute('enterkeyhint', idx >= 0 && idx < list.length - 1 ? 'next' : 'done');
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (isEditableField(target)) {
        applyInputHints(target);
        setActiveField(target);
        updateViewportMetrics();
      }
    };

    const handleFocusOut = () => {
      setTimeout(() => {
        const current = document.activeElement;
        if (!isEditableField(current)) {
          setActiveField(null);
        } else {
          setActiveField(current);
        }
      }, 120);
    };

    updateViewportMetrics();
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('resize', updateViewportMetrics);
    window.visualViewport?.addEventListener('resize', updateViewportMetrics);
    window.visualViewport?.addEventListener('scroll', updateViewportMetrics);

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('resize', updateViewportMetrics);
      window.visualViewport?.removeEventListener('resize', updateViewportMetrics);
      window.visualViewport?.removeEventListener('scroll', updateViewportMetrics);
    };
  }, []);

  if (!isMobileViewport || !activeField) return null;

  const fields = getOrderedFields(activeField);
  if (fields.length < 2) return null;

  const currentIdx = fields.indexOf(activeField);
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < fields.length - 1;

  const focusFieldAt = (index: number) => {
    const nextEl = fields[index];
    if (!nextEl) return;
    nextEl.focus({ preventScroll: false });
    try {
      nextEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {}
    setActiveField(nextEl);
  };

  const labels =
    language === 'tr'
      ? { prev: 'Önceki', next: 'Sonraki', done: 'Tamam' }
      : language === 'en'
      ? { prev: 'Prev', next: 'Next', done: 'Done' }
      : { prev: 'السابق', next: 'التالي', done: 'تم' };

  return (
    <div
      style={{
        bottom: `${bottomOffset}px`,
        paddingBottom: bottomOffset > 0 ? '0.5rem' : 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
      className="fixed inset-x-0 z-[9990] bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg px-3 pt-2 flex items-center justify-between gap-2 lg:hidden"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => hasPrev && focusFieldAt(currentIdx - 1)}
          disabled={!hasPrev}
          aria-label={labels.prev}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
        >
          <ChevronUp className="w-4 h-4" />
          <span>{labels.prev}</span>
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => hasNext && focusFieldAt(currentIdx + 1)}
          disabled={!hasNext}
          aria-label={labels.next}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
          <span>{labels.next}</span>
        </button>
      </div>

      {currentIdx >= 0 && (
        <span dir="ltr" className="text-[11px] font-mono font-bold text-slate-500 tabular-nums">
          {currentIdx + 1} / {fields.length}
        </span>
      )}

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          activeField.blur();
          setActiveField(null);
        }}
        className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1 transition cursor-pointer"
      >
        <Check className="w-4 h-4" />
        <span>{labels.done}</span>
      </button>
    </div>
  );
};
