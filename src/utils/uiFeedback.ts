export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastEventDetail {
  id: number;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

export interface ConfirmRequestDetail extends ConfirmDialogOptions {
  resolve: (confirmed: boolean) => void;
}

export interface PromptDialogOptions {
  title?: string;
  message: string;
  defaultValue?: string;
  placeholder?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

export interface PromptRequestDetail extends PromptDialogOptions {
  resolve: (value: string | null) => void;
}

const TOAST_EVENT_NAME = 'menupro-centered-toast';
const CONFIRM_EVENT_NAME = 'menupro-confirm-dialog';
const PROMPT_EVENT_NAME = 'menupro-prompt-dialog';

let toastSeq = 0;

/**
 * Displays a centered, auto-dismissing notification toast (no click required).
 * Safe replacement for browser alert popups.
 */
export function showAppToast(
  message: string,
  variant: ToastVariant = 'info',
  durationMs = 2800
): void {
  if (!message || typeof window === 'undefined') return;
  toastSeq += 1;
  window.dispatchEvent(
    new CustomEvent<ToastEventDetail>(TOAST_EVENT_NAME, {
      detail: {
        id: toastSeq,
        message: String(message),
        variant,
        durationMs,
      },
    })
  );
}

/**
 * Displays an in-app mobile & iframe-compatible confirmation dialog.
 * Safe replacement for browser confirm popups.
 */
export function requestConfirmDialog(
  input: string | ConfirmDialogOptions
): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const options: ConfirmDialogOptions =
    typeof input === 'string' ? { message: input } : input;

  return new Promise<boolean>((resolve) => {
    window.dispatchEvent(
      new CustomEvent<ConfirmRequestDetail>(CONFIRM_EVENT_NAME, {
        detail: {
          ...options,
          resolve,
        },
      })
    );
  });
}

/**
 * Displays an in-app mobile & iframe-compatible input prompt dialog.
 * Safe replacement for browser prompt popups.
 */
export function requestPromptDialog(
  input: string | PromptDialogOptions,
  defaultValue?: string
): Promise<string | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const options: PromptDialogOptions =
    typeof input === 'string' ? { message: input, defaultValue } : input;

  return new Promise<string | null>((resolve) => {
    window.dispatchEvent(
      new CustomEvent<PromptRequestDetail>(PROMPT_EVENT_NAME, {
        detail: {
          ...options,
          resolve,
        },
      })
    );
  });
}

/**
 * Safely navigates/opens an external or internal URL without using browser popup APIs.
 * Uses an ephemeral anchor element with rel="noopener noreferrer" to stay iframe-compliant.
 */
export function openSafeExternalUrl(rawUrl: string): boolean {
  if (typeof document === 'undefined' || !rawUrl || typeof rawUrl !== 'string') {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  // Allow relative paths, http:, https:, tel:, mailto: only (block javascript:/data:)
  const isSafeRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
  let isSafeProtocol = false;
  if (!isSafeRelative) {
    try {
      const parsed = new URL(trimmed, window.location.origin);
      isSafeProtocol = ['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol);
    } catch {
      return false;
    }
  }
  if (!isSafeRelative && !isSafeProtocol) return false;

  try {
    const anchor = document.createElement('a');
    anchor.href = trimmed;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.position = 'fixed';
    anchor.style.opacity = '0';
    anchor.style.pointerEvents = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      try {
        anchor.remove();
      } catch {}
    }, 100);
    return true;
  } catch {
    return false;
  }
}

export function subscribeToAppToasts(
  listener: (detail: ToastEventDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<ToastEventDetail>;
    if (custom?.detail?.message) {
      listener(custom.detail);
    }
  };
  window.addEventListener(TOAST_EVENT_NAME, handler);
  return () => window.removeEventListener(TOAST_EVENT_NAME, handler);
}

export function subscribeToConfirmDialogs(
  listener: (detail: ConfirmRequestDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<ConfirmRequestDetail>;
    if (custom?.detail?.message && typeof custom.detail.resolve === 'function') {
      listener(custom.detail);
    }
  };
  window.addEventListener(CONFIRM_EVENT_NAME, handler);
  return () => window.removeEventListener(CONFIRM_EVENT_NAME, handler);
}

export function subscribeToPromptDialogs(
  listener: (detail: PromptRequestDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<PromptRequestDetail>;
    if (custom?.detail?.message && typeof custom.detail.resolve === 'function') {
      listener(custom.detail);
    }
  };
  window.addEventListener(PROMPT_EVENT_NAME, handler);
  return () => window.removeEventListener(PROMPT_EVENT_NAME, handler);
}
