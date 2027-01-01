/**
 * Operational Links & Route Helper for Menu Pro Ecosystem
 * Hierarchical structure: /m/qr/:slug/...
 */

export interface RestaurantOperationalLinks {
  qrMenu: string;
  pos: string;
  kds: string;
  waiter: string;
  delivery: string;
  driver: string;
  queue: string;
  admin: string;
}

/**
 * Generate clean and valid URL slug from Arabic or English restaurant name
 */
export function slugifyRestaurantName(name?: string, fallbackSlug?: string): string {
  if (fallbackSlug && fallbackSlug.trim() && fallbackSlug.trim() !== '-----') {
    return fallbackSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  }

  if (!name || !name.trim()) {
    return 'menu-pro';
  }

  const trimmed = name.trim().toLowerCase();

  // Arabic transliterations & common aliases
  const arabicAliases: Record<string, string> = {
    'مطعمك': 'menu-pro',
    'مينيو برو': 'menu-pro',
    'منيو برو': 'menu-pro',
    'الذوق': 'al-thawq',
    'مطعم الذوق': 'al-thawq',
    'الذواقة': 'al-thawq',
    'مطعم الذواقة': 'al-thawq',
    'الفجر': 'al-fajr',
    'مطعم الفجر': 'al-fajr',
    'السعادة': 'saada',
    'مطعم السعادة': 'saada',
    'الأصيل': 'al-aseel',
    'شاورما الشام': 'shawarma-alsham',
    'شاورما وبرجر الشام': 'shawarma-alsham',
    'شهباء روز': 'shahba-rose',
    'حلويات البيت الدمشقي': 'sweet-corner',
  };

  for (const [key, alias] of Object.entries(arabicAliases)) {
    if (trimmed.includes(key)) {
      return alias;
    }
  }

  // Check if name has latin characters
  const latinSlug = trimmed
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (latinSlug && latinSlug.length >= 2) {
    return latinSlug;
  }

  // Fallback to stable clean identifier
  return 'menu-pro';
}

/**
 * Get base URL for the application
 */
export function getAppBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location && window.location.host) {
    return `${window.location.protocol}//${window.location.host}`;
  }
  return 'https://menu.alaareklam.com';
}

/**
 * Build all hierarchical operational URLs for a restaurant slug
 * Format:
 * 📲 /m/qr/:slug (Direct Customer QR Menu)
 * 💻 /m/qr/:slug/pos (Cashier POS)
 * 🍳 /m/qr/:slug/kds (Kitchen Screen)
 * 📱 /m/qr/:slug/waiter (Waiter Tablet)
 * 🛵 /m/qr/:slug/delivery (Delivery Drivers)
 * 📊 /m/qr/:slug/queue (Queue / TV Call Screen)
 * 🔑 /m/qr/:slug/admin (Restaurant Owner Admin Panel)
 */
export function getOperationalLinks(slug?: string, customDomain?: string): RestaurantOperationalLinks {
  const cleanSlug = slugifyRestaurantName(undefined, slug) || 'menu-pro';
  const baseUrl = getAppBaseUrl();

  if (customDomain && customDomain.trim()) {
    const cleanDomain = customDomain.trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
    return {
      qrMenu: `https://${cleanDomain}`,
      pos: `https://${cleanDomain}/pos`,
      kds: `https://${cleanDomain}/kds`,
      waiter: `https://${cleanDomain}/waiter`,
      delivery: `https://${cleanDomain}/delivery`,
      driver: `https://${cleanDomain}/driver`,
      queue: `https://${cleanDomain}/queue`,
      admin: `https://${cleanDomain}/admin`,
    };
  }

  return {
    qrMenu: `${baseUrl}/m/qr/${cleanSlug}`,
    pos: `${baseUrl}/m/qr/${cleanSlug}/pos`,
    kds: `${baseUrl}/m/qr/${cleanSlug}/kds`,
    waiter: `${baseUrl}/m/qr/${cleanSlug}/waiter`,
    delivery: `${baseUrl}/m/qr/${cleanSlug}/delivery`,
    driver: `${baseUrl}/m/qr/${cleanSlug}/driver`,
    queue: `${baseUrl}/m/qr/${cleanSlug}/queue`,
    admin: `${baseUrl}/m/qr/${cleanSlug}/admin`,
  };
}

/**
 * Build direct internal operational URLs (bypassing any custom domain like Canva)
 * This guarantees that iframes, modal previews, and app components always load properly.
 */
export function getInternalOperationalLinks(slug?: string): RestaurantOperationalLinks {
  const cleanSlug = slugifyRestaurantName(undefined, slug) || 'menu-pro';
  const baseUrl = getAppBaseUrl();

  return {
    qrMenu: `${baseUrl}/m/qr/${cleanSlug}`,
    pos: `${baseUrl}/m/qr/${cleanSlug}/pos`,
    kds: `${baseUrl}/m/qr/${cleanSlug}/kds`,
    waiter: `${baseUrl}/m/qr/${cleanSlug}/waiter`,
    delivery: `${baseUrl}/m/qr/${cleanSlug}/delivery`,
    driver: `${baseUrl}/m/qr/${cleanSlug}/driver`,
    queue: `${baseUrl}/m/qr/${cleanSlug}/queue`,
    admin: `${baseUrl}/m/qr/${cleanSlug}/admin`,
  };
}

/**
 * Build Master operational links for SaaS Master / Consultant
 * Dedicated routes decoupled from specific customer/tenant restrictions:
 * Examples: /master/pos, /master/kds, /master/waiter, etc.
 */
export function getMasterOperationalLinks(): RestaurantOperationalLinks {
  const baseUrl = getAppBaseUrl();
  return {
    qrMenu: `${baseUrl}/master/menu`,
    pos: `${baseUrl}/master/pos`,
    kds: `${baseUrl}/master/kds`,
    waiter: `${baseUrl}/master/waiter`,
    delivery: `${baseUrl}/master/delivery`,
    driver: `${baseUrl}/master/driver`,
    queue: `${baseUrl}/master/queue`,
    admin: `${baseUrl}/master/admin`,
  };
}

/**
 * Generate formatted Arabic WhatsApp summary message with all direct operational links
 */
export function generateWhatsAppLinksSummary(
  restaurantName: string,
  slug: string,
  customDomain?: string,
  options?: {
    pin?: string;
    username?: string;
    notes?: string;
  }
): string {
  const links = getOperationalLinks(slug, customDomain);
  const name = restaurantName || 'Menu Pro';

  let msg = `🌟 *روابط الشاشات التشغيلية المباشرة لمطعم: ${name}*\n`;
  msg += `─────────────────────────\n\n`;

  msg += `💻 *1. شاشة الكاشير والمحاسب:*\n${links.pos}\n\n`;
  msg += `🛎️ *2. تابلت نادل الصالة وخدمة الطاولات:*\n${links.waiter}\n\n`;
  msg += `🍳 *3. شاشة المطبخ والطهاة:*\n${links.kds}\n\n`;
  msg += `🛵 *4. شاشة إدارة عمليات التوصيل:*\n${links.delivery}\n\n`;
  msg += `🚗 *5. تطبيق السائق المتنقل:*\n${links.driver}\n\n`;
  msg += `📺 *6. شاشة عرض الدور والانتظار:*\n${links.queue}\n\n`;
  msg += `📲 *7. منيو الزبائن المباشر:*\n${links.qrMenu}\n\n`;
  msg += `🔑 *8. لوحة تحكم وإدارة المطعم:*\n${links.admin}\n\n`;

  if (options?.username || options?.pin) {
    msg += `🔒 *بيانات الدخول السريع:*\n`;
    if (options.username) msg += `👤 اسم المستخدم: ${options.username}\n`;
    if (options.pin) msg += `🔑 رمز PIN / كلمة السر: ${options.pin}\n`;
    msg += `\n`;
  }

  if (options?.notes) {
    msg += `📝 *ملاحظات:* ${options.notes}\n\n`;
  }

  msg += `─────────────────────────\n`;
  msg += `✨ *برعاية Menu Pro 👑*`;

  return msg;
}

/**
 * Generate WhatsApp share URL (with optional recipient phone number)
 */
export function getWhatsAppShareUrl(phoneNumber: string | undefined, message: string): string {
  const cleanPhone = (phoneNumber || '').replace(/[^0-9+]/g, '').replace(/^00/, '');
  const digitsOnly = cleanPhone.replace(/^\+/, '');

  if (digitsOnly) {
    return `https://api.whatsapp.com/send?phone=${digitsOnly}&text=${encodeURIComponent(message)}`;
  }
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
}
