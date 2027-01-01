import { SaaSTenant } from '../types';

export const MAIN_SITE_RENEWAL_BASE_URL = '';

export interface TenantExpiryReminderInfo {
  expiryDateIso: string | null;
  expiryFormatted: string;
  daysRemaining: number | null;
  status: 'expired' | 'expiring_soon' | 'active' | 'unknown';
  renewalUrl: string;
  whatsappReminderMessage: string;
  whatsappReminderUrl: string | null;
  cleanPhone: string;
}

function parseTenantExpiryDate(tenant?: SaaSTenant | null): Date | null {
  if (!tenant) return null;
  const raw = tenant.subscriptionEndDate || tenant.expiryDate || tenant.expiry;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'غير محدد' || trimmed === '-') return null;

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  // Fallback for DD/MM/YYYY or YYYY/MM/DD strings
  const slashMatch = trimmed.match(/^(\d{1,4})[\/-](\d{1,2})[\/-](\d{1,4})$/);
  if (slashMatch) {
    const [, p1, p2, p3] = slashMatch;
    const isYearFirst = p1.length === 4;
    const year = Number(isYearFirst ? p1 : p3);
    const month = Number(p2) - 1;
    const day = Number(isYearFirst ? p3 : p1);
    const d = new Date(year, month, day, 23, 59, 59);
    if (!Number.isNaN(d.getTime())) return d;
  }

  return null;
}

export function sanitizeWhatsAppPhone(rawPhone?: string): string {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/[^\d]/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) {
    // Common Turkish local mobile format 05XXXXXXXXX -> 905XXXXXXXXX
    digits = `90${digits.slice(1)}`;
  }
  return digits.length >= 8 ? digits : '';
}

export function getTenantExpiryReminderInfo(
  tenant?: SaaSTenant | null,
  warningWindowDays: number = 3
): TenantExpiryReminderInfo {
  const expiryDate = parseTenantExpiryDate(tenant);
  const slug = (tenant?.slug || '').trim();
  const businessName = (tenant?.name || tenant?.restaurantName || 'مطعمكم').trim();
  const renewalUrl = `${MAIN_SITE_RENEWAL_BASE_URL}/?source=menu_pro&action=renew${
    slug ? `&slug=${encodeURIComponent(slug)}` : ''
  }${tenant?.id ? `&tenantId=${encodeURIComponent(String(tenant.id))}` : ''}`;

  const rawPhone = tenant?.phone || tenant?.phoneNumber || '';
  const cleanPhone = sanitizeWhatsAppPhone(rawPhone);

  if (!expiryDate) {
    const fallbackExpired =
      tenant?.status === 'بانتظار التجديد' ||
      tenant?.status === 'موقوف / تجميد' ||
      tenant?.isSubscriptionActive === false;
    const msg = `مرحباً إدارة «${businessName}» 👋\nنود تذكيركم بتجديد اشتراككم في منظومة Menu Pro لضمان استمرار عمل المنيو الإلكتروني ونقطة البيع دون توقف.\nرابط التجديد المباشر:\n${renewalUrl}`;
    return {
      expiryDateIso: null,
      expiryFormatted: tenant?.expiry || '—',
      daysRemaining: fallbackExpired ? 0 : null,
      status: fallbackExpired ? 'expired' : 'unknown',
      renewalUrl,
      whatsappReminderMessage: msg,
      whatsappReminderUrl: cleanPhone
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
        : null,
      cleanPhone,
    };
  }

  const now = new Date();
  const diffMs = expiryDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const expiryFormatted = expiryDate.toLocaleDateString('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  let status: TenantExpiryReminderInfo['status'] = 'active';
  if (daysRemaining <= 0 || tenant?.isSubscriptionActive === false) {
    status = 'expired';
  } else if (daysRemaining <= warningWindowDays) {
    status = 'expiring_soon';
  }

  const countdownLine =
    daysRemaining <= 0
      ? `انتهت صلاحية اشتراككم بتاريخ ${expiryFormatted}.`
      : daysRemaining === 1
      ? `يتبقى يوم واحد فقط (1 يوم) على انتهاء اشتراككم بتاريخ ${expiryFormatted}.`
      : `يتبقى ${daysRemaining} أيام فقط على انتهاء اشتراككم بتاريخ ${expiryFormatted}.`;

  const whatsappReminderMessage = `مرحباً إدارة «${businessName}» 👋\nتذكير ودي من منصة Menu Pro:\n${countdownLine}\nلتفادي توقف المنيو الإلكتروني أو نظام الكاشير، يمكنكم التجديد الفوري عبر الرابط التالي:\n${renewalUrl}\nنسعد دائماً بخدمتكم 🌿`;

  const whatsappReminderUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(whatsappReminderMessage)}`
    : null;

  return {
    expiryDateIso: expiryDate.toISOString(),
    expiryFormatted,
    daysRemaining,
    status,
    renewalUrl,
    whatsappReminderMessage,
    whatsappReminderUrl,
    cleanPhone,
  };
}
