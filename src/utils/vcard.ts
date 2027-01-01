/**
 * UTF-8 vCard 3.0 generator compatible with iPhone (iOS Contacts) and Android (Google Contacts),
 * with full support for Arabic & Turkish characters (ğ, ş, ı, İ, ö, ü, ç).
 */

export interface VCardSocialLink {
  label: string;
  url: string;
}

export interface VCardContactInput {
  fullName: string;
  organization?: string;
  title?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  mapsUrl?: string;
  websiteUrl?: string;
  note?: string;
  socials?: VCardSocialLink[];
}

export function escapeVCardValue(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
    .trim();
}

export function normalizePhoneForVCard(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function normalizeSocialProfileUrl(
  platform: 'instagram' | 'facebook' | 'tiktok' | 'snapchat' | 'website' | 'maps',
  raw?: string | null
): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const cleanHandle = trimmed.replace(/^@+/, '').replace(/^\/+/, '');
  if (!cleanHandle) return '';

  switch (platform) {
    case 'instagram':
      return `https://instagram.com/${cleanHandle}`;
    case 'facebook':
      return `https://facebook.com/${cleanHandle}`;
    case 'tiktok':
      return `https://tiktok.com/@${cleanHandle}`;
    case 'snapchat':
      return `https://snapchat.com/add/${cleanHandle}`;
    case 'maps':
      return `https://maps.google.com/?q=${encodeURIComponent(trimmed)}`;
    case 'website':
    default:
      return `https://${cleanHandle}`;
  }
}

/**
 * Generates an RFC 2426 vCard 3.0 payload using CRLF (\r\n) line endings
 * and explicit CHARSET=UTF-8 parameters for Arabic and Turkish scripts.
 */
export function buildVCardString(contact: VCardContactInput): string {
  const name = escapeVCardValue(contact.fullName || contact.organization || 'Contact');
  const org = escapeVCardValue(contact.organization || contact.fullName || '');
  const title = escapeVCardValue(contact.title || '');
  const address = escapeVCardValue(contact.address || '');
  const note = escapeVCardValue(contact.note || '');

  const primaryPhone = normalizePhoneForVCard(contact.phone);
  const waPhone = normalizePhoneForVCard(contact.whatsapp);
  const waDigits = (waPhone || primaryPhone).replace(/[^0-9]/g, '');

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N;CHARSET=UTF-8:;${name};;;`,
    `FN;CHARSET=UTF-8:${name}`,
  ];

  if (org) {
    lines.push(`ORG;CHARSET=UTF-8:${org}`);
  }
  if (title) {
    lines.push(`TITLE;CHARSET=UTF-8:${title}`);
  }
  if (primaryPhone) {
    lines.push(`TEL;TYPE=WORK,VOICE:${primaryPhone}`);
  }
  if (waPhone && waPhone !== primaryPhone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${waPhone}`);
  }
  if (address) {
    lines.push(`ADR;TYPE=WORK;CHARSET=UTF-8:;;${address};;;;`);
  }

  const websiteUrl = (contact.websiteUrl || '').trim();
  if (websiteUrl && /^https?:\/\//i.test(websiteUrl)) {
    lines.push(`URL:${websiteUrl}`);
  }

  let itemIdx = 1;
  const appendLabeledUrl = (label: string, url: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) return;
    lines.push(`item${itemIdx}.URL:${cleanUrl}`);
    lines.push(`item${itemIdx}.X-ABLabel:${escapeVCardValue(label)}`);
    itemIdx += 1;
  };

  if (waDigits) {
    appendLabeledUrl('WhatsApp', `https://wa.me/${waDigits}`);
  }

  const mapsUrl = contact.mapsUrl
    ? normalizeSocialProfileUrl('maps', contact.mapsUrl)
    : contact.address
      ? `https://maps.google.com/?q=${encodeURIComponent(contact.address)}`
      : '';
  if (mapsUrl) {
    appendLabeledUrl('Google Maps', mapsUrl);
  }

  if (Array.isArray(contact.socials)) {
    for (const s of contact.socials) {
      if (s && s.label && s.url) {
        appendLabeledUrl(s.label, s.url);
      }
    }
  }

  if (note) {
    lines.push(`NOTE;CHARSET=UTF-8:${note}`);
  }

  lines.push('END:VCARD');
  return `${lines.join('\r\n')}\r\n`;
}

export function buildSafeVCardFilename(rawName?: string | null, fallbackSlug?: string): string {
  const base = (fallbackSlug || rawName || 'contact')
    .trim()
    .replace(/[^a-zA-Z0-9\u0600-\u06FF\u00C0-\u024F_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'contact'}.vcf`;
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}

/**
 * Triggers a clean .vcf download on both iOS Safari and Android Chrome.
 */
export function downloadVCardFile(contact: VCardContactInput, fallbackSlug?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const content = buildVCardString(contact);
  const blob = new Blob([content], { type: 'text/vcard;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const filename = buildSafeVCardFilename(contact.fullName, fallbackSlug);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 2500);
}
