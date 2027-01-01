export interface RememberedOrderItem {
  id?: number;
  name: string;
  qty: number;
  price: number;
}

export interface CustomerOrderMemory {
  slug: string;
  lastItems: RememberedOrderItem[];
  lastNotes?: string;
  lastOrderType?: 'صالة' | 'توصيل' | 'حجز' | 'سفري';
  lastTotal?: number;
  savedAt: string;
}

const MEMORY_KEY_PREFIX = 'menupro_customer_memory_v1_';

export function loadCustomerMemory(slug?: string): CustomerOrderMemory | null {
  if (typeof window === 'undefined') return null;
  const cleanSlug = (slug || 'default').trim().toLowerCase();
  try {
    const raw = localStorage.getItem(`${MEMORY_KEY_PREFIX}${cleanSlug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.lastItems) || parsed.lastItems.length === 0) return null;
    return parsed as CustomerOrderMemory;
  } catch {
    return null;
  }
}

export function saveCustomerMemory(
  slug: string | undefined,
  items: RememberedOrderItem[],
  notes?: string,
  orderType?: 'صالة' | 'توصيل' | 'حجز' | 'سفري',
  total?: number
): void {
  if (typeof window === 'undefined' || !items || items.length === 0) return;
  const cleanSlug = (slug || 'default').trim().toLowerCase();
  const payload: CustomerOrderMemory = {
    slug: cleanSlug,
    lastItems: items.slice(0, 20),
    lastNotes: notes?.trim() || undefined,
    lastOrderType: orderType,
    lastTotal: total,
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(`${MEMORY_KEY_PREFIX}${cleanSlug}`, JSON.stringify(payload));
  } catch {}
}

export function clearCustomerMemory(slug?: string): void {
  if (typeof window === 'undefined') return;
  const cleanSlug = (slug || 'default').trim().toLowerCase();
  try {
    localStorage.removeItem(`${MEMORY_KEY_PREFIX}${cleanSlug}`);
  } catch {}
}
