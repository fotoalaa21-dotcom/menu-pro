import { useCallback, useEffect, useState } from 'react';

const BLOCKED_DRAFT_KEY_RE =
  /(password|passcode|pin|secret|token|apikey|api_key|card|cvv|cvc|iban|email|phone|mobile|tel|national|identity|tcno|ssn|taxid|vergi)/i;

function sanitizeDraftObject<T extends Record<string, any>>(data: T): Partial<T> {
  const safe: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (BLOCKED_DRAFT_KEY_RE.test(key)) continue;
    if (typeof value === 'function') continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      safe[key] = sanitizeDraftObject(value);
    } else {
      safe[key] = value;
    }
  }
  return safe as Partial<T>;
}

/**
 * Safely persists non-sensitive form drafts in sessionStorage to prevent data loss
 * on page refresh. Passwords, secrets, tokens, card details, phone numbers, emails,
 * and identity numbers are strictly excluded from storage.
 */
export function useSafeFormDraft<T extends Record<string, any>>(
  draftKey: string,
  initialValues: T
): [T, React.Dispatch<React.SetStateAction<T>>, () => void] {
  const storageKey = `menu_pro_draft_${draftKey}`;

  const [values, setValues] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValues;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (!raw) return initialValues;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...initialValues, ...sanitizeDraftObject(parsed) };
      }
    } catch {}
    return initialValues;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const sanitized = sanitizeDraftObject(values);
      window.sessionStorage.setItem(storageKey, JSON.stringify(sanitized));
    } catch {}
  }, [storageKey, values]);

  const clearDraft = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(storageKey);
      } catch {}
    }
    setValues(initialValues);
  }, [initialValues, storageKey]);

  return [values, setValues, clearDraft];
}
