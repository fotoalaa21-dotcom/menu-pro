/**
 * Unified Operational Screen & Feature Access Helpers for Menu Pro.
 * Normalizes legacy aliases ('kitchen' <-> 'kds', 'qr' <-> 'qr-menu')
 * without modifying Firestore schemas or existing screen URLs.
 */

export type OperationalFeatureKey =
  | 'qr-menu'
  | 'pos'
  | 'kds'
  | 'waiter'
  | 'delivery'
  | 'driver'
  | 'queue'
  | 'admin';

export const DEFAULT_OPERATIONAL_FEATURES: string[] = [
  'qr-menu',
  'pos',
  'kds',
  'waiter',
  'delivery',
  'driver',
  'queue',
  'customHtml',
  'aiStudio',
];

export const FEATURE_ALIASES: Record<string, string[]> = {
  'qr-menu': ['qr-menu', 'qr', 'qrMenu', 'menu'],
  qr: ['qr-menu', 'qr', 'qrMenu', 'menu'],
  qrMenu: ['qr-menu', 'qr', 'qrMenu', 'menu'],
  pos: ['pos', 'cashier'],
  cashier: ['pos', 'cashier'],
  kds: ['kds', 'kitchen'],
  kitchen: ['kds', 'kitchen'],
  waiter: ['waiter', 'tables'],
  tables: ['waiter', 'tables'],
  delivery: ['delivery'],
  driver: ['driver'],
  queue: ['queue'],
  admin: ['admin'],
};

export interface MasterScreenToggleItem {
  key: Exclude<OperationalFeatureKey, 'admin'>;
  label: string;
  shortLabel: string;
  description: string;
  icon: string;
}

export const MASTER_SCREEN_TOGGLES: MasterScreenToggleItem[] = [
  {
    key: 'pos',
    label: 'الكاشير ونقاط البيع (POS)',
    shortLabel: 'الكاشير POS',
    description: 'نقطة البيع وإصدار الفواتير والمحاسبة',
    icon: '💻',
  },
  {
    key: 'kds',
    label: 'شاشة المطبخ (KDS)',
    shortLabel: 'المطبخ KDS',
    description: 'تذاكر التحضير المباشرة للطهاة',
    icon: '🍳',
  },
  {
    key: 'waiter',
    label: 'تابلت النادل (Waiter)',
    shortLabel: 'النادل Waiter',
    description: 'طلبات الصالة والطاولات ونداء النادل',
    icon: '🛎️',
  },
  {
    key: 'delivery',
    label: 'إدارة التوصيل (Delivery)',
    shortLabel: 'التوصيل Delivery',
    description: 'متابعة طلبات الدليفري وتوزيعها',
    icon: '🛵',
  },
  {
    key: 'queue',
    label: 'شاشة الانتظار والدور (Queue)',
    shortLabel: 'الانتظار Queue',
    description: 'شاشة عرض أرقام الطلبات للزبائن',
    icon: '📺',
  },
  {
    key: 'driver',
    label: 'تطبيق السائق (Driver)',
    shortLabel: 'السائق Driver',
    description: 'واجهة كباتن التوصيل على الهاتف',
    icon: '🚗',
  },
  {
    key: 'qr-menu',
    label: 'منيو الزبائن (QR Menu)',
    shortLabel: 'المنيو QR',
    description: 'قائمة الطعام الرقمية للزبائن',
    icon: '📱',
  },
];

/**
 * Checks whether a feature key is enabled in a tenant's enabledFeatures array.
 * - undefined / null => true (preserves compatibility for legacy tenants with no restrictions configured)
 * - [] (explicit empty array) => false (all features explicitly disabled by Master)
 * - matches aliases ('kds' <-> 'kitchen', 'qr-menu' <-> 'qr'/'qrMenu', 'pos' <-> 'cashier', etc.)
 */
export function isFeatureEnabled(
  enabledFeatures: string[] | undefined | null,
  key: string
): boolean {
  if (!Array.isArray(enabledFeatures)) return true;
  if (enabledFeatures.length === 0) return false;
  const aliases = FEATURE_ALIASES[key] || [key];
  return aliases.some((alias) => enabledFeatures.includes(alias));
}

/**
 * Canonicalizes a feature toggle: when disabling, strips all aliases so legacy
 * keys cannot accidentally keep a screen active. When enabling, adds the canonical key.
 */
export function toggleFeatureWithAliases(
  currentFeatures: string[] | undefined | null,
  key: string
): { nextFeatures: string[]; enabled: boolean } {
  const base = Array.isArray(currentFeatures)
    ? [...currentFeatures]
    : [...DEFAULT_OPERATIONAL_FEATURES];
  const aliases = FEATURE_ALIASES[key] || [key];
  const canonicalKey = aliases[0] || key;
  const currentlyEnabled = aliases.some((alias) => base.includes(alias));

  if (currentlyEnabled) {
    return {
      nextFeatures: base.filter((item) => !aliases.includes(item)),
      enabled: false,
    };
  }

  const next = Array.from(new Set([...base.filter((item) => !aliases.includes(item)), canonicalKey]));
  return {
    nextFeatures: next,
    enabled: true,
  };
}

/**
 * Maps a StaffUser role to its canonical operational screen feature key.
 */
export function getFeatureKeyForStaffRole(role: string): OperationalFeatureKey {
  switch (role) {
    case 'cashier':
      return 'pos';
    case 'kitchen':
      return 'kds';
    case 'waiter':
      return 'waiter';
    case 'delivery':
      return 'delivery';
    case 'driver':
      return 'driver';
    case 'admin':
    default:
      return 'admin';
  }
}

/**
 * Returns whether a staff role is allowed under the tenant's Master feature toggles.
 * Note: 'admin' is always kept allowed here because admin access is governed separately
 * by isAdminPanelEnabled (prevents accidental lockout from legacy preset arrays).
 */
export function isStaffRoleEnabledByMaster(
  enabledFeatures: string[] | undefined | null,
  role: string
): boolean {
  if (role === 'admin') return true;
  return isFeatureEnabled(enabledFeatures, getFeatureKeyForStaffRole(role));
}
