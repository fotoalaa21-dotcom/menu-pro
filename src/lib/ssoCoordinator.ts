/**
 * Shared single-flight coordinator for ?sso_code= consumption.
 * Prevents duplicate /api/auth/sso-exchange calls (and 409/401 race errors)
 * when App.tsx and TenantAdminAuthGate mount simultaneously.
 */

export interface SsoExchangeResult {
  ok: boolean;
  status: number;
  data: any;
  error?: string;
}

const inFlightOrCompletedExchanges = new Map<string, Promise<SsoExchangeResult>>();

export function clearSsoParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('sso_code');
    cleanUrl.searchParams.delete('sso_token');
    cleanUrl.searchParams.delete('token');

    if (cleanUrl.hash && cleanUrl.hash.includes('sso_code')) {
      const hashWithoutPrefix = cleanUrl.hash.slice(1);
      const qIndex = hashWithoutPrefix.indexOf('?');
      if (qIndex >= 0) {
        const hashPath = hashWithoutPrefix.slice(0, qIndex);
        const hashQuery = new URLSearchParams(hashWithoutPrefix.slice(qIndex + 1));
        hashQuery.delete('sso_code');
        hashQuery.delete('sso_token');
        hashQuery.delete('token');
        const nextQuery = hashQuery.toString();
        cleanUrl.hash = nextQuery ? `#${hashPath}?${nextQuery}` : (hashPath ? `#${hashPath}` : '');
      } else {
        const hashParams = new URLSearchParams(hashWithoutPrefix.replace(/^\//, ''));
        hashParams.delete('sso_code');
        hashParams.delete('sso_token');
        hashParams.delete('token');
        const nextParams = hashParams.toString();
        cleanUrl.hash = nextParams ? `#${nextParams}` : '';
      }
    }

    window.history.replaceState(
      {},
      document.title,
      cleanUrl.pathname + cleanUrl.search + cleanUrl.hash
    );
  } catch {}
}

export function extractSsoParamsFromLocation(): { code: string; slug: string } {
  if (typeof window === 'undefined') return { code: '', slug: '' };
  try {
    const params = new URLSearchParams(window.location.search);
    let rawCode = (params.get('sso_code') || '').trim();
    let urlSlug = (params.get('slug') || params.get('store') || params.get('restaurant') || '')
      .trim()
      .toLowerCase();

    if (!rawCode && window.location.hash.includes('sso_code=')) {
      const afterHash =
        window.location.hash.split('?')[1] || window.location.hash.replace(/^#\/?/, '');
      const hashParams = new URLSearchParams(afterHash);
      rawCode = (hashParams.get('sso_code') || '').trim();
      if (!urlSlug) {
        urlSlug = (hashParams.get('slug') || hashParams.get('store') || '')
          .trim()
          .toLowerCase();
      }
    }

    return { code: rawCode, slug: urlSlug };
  } catch {
    return { code: '', slug: '' };
  }
}

export function exchangeSsoCodeOnce(
  code: string,
  slug?: string,
  targetOrigin?: string
): Promise<SsoExchangeResult> {
  const trimmedCode = (code || '').trim();
  const existing = inFlightOrCompletedExchanges.get(trimmedCode);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<SsoExchangeResult> => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('/api/auth/sso-exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: trimmedCode,
          ...(slug ? { slug } : {}),
          ...(targetOrigin ? { targetOrigin } : {}),
        }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      clearSsoParamsFromUrl();
      if (!response.ok || !data?.success || !data?.customToken) {
        return {
          ok: false,
          status: response.status,
          data,
          error: data?.error || '🔒 تعذر التحقق من رمز الدخول الموحّد عبر الخادم. يرجى تسجيل الدخول مجدداً.',
        };
      }
      return { ok: true, status: response.status, data };
    } catch {
      clearSsoParamsFromUrl();
      return {
        ok: false,
        status: 0,
        data: null,
        error: 'تعذر الاتصال بخدمة الدخول الموحّد حالياً.',
      };
    } finally {
      window.clearTimeout(timeoutId);
    }
  })();

  inFlightOrCompletedExchanges.set(trimmedCode, promise);
  return promise;
}
