export interface MenuChangelogEntry {
  id: string;
  action: 'add' | 'edit' | 'delete' | 'status' | 'import' | 'bulk_delete';
  label: string;
  detail: string;
  timestamp: string;
}

const STORAGE_KEY = 'menupro_changelog_v1';
const MAX_ENTRIES = 40;

export function getMenuChangelog(restaurantSlug?: string): MenuChangelogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const key = restaurantSlug ? `${STORAGE_KEY}_${restaurantSlug}` : STORAGE_KEY;
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendMenuChangelog(
  entry: Omit<MenuChangelogEntry, 'id' | 'timestamp'>,
  restaurantSlug?: string
): MenuChangelogEntry[] {
  if (typeof window === 'undefined') return [];
  const nextEntry: MenuChangelogEntry = {
    ...entry,
    id: `chg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleString('ar-EG-u-nu-latn', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
  const existing = getMenuChangelog(restaurantSlug);
  const updated = [nextEntry, ...existing].slice(0, MAX_ENTRIES);
  try {
    const key = restaurantSlug ? `${STORAGE_KEY}_${restaurantSlug}` : STORAGE_KEY;
    localStorage.setItem(key, JSON.stringify(updated));
  } catch {}
  return updated;
}

export function clearMenuChangelog(restaurantSlug?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const key = restaurantSlug ? `${STORAGE_KEY}_${restaurantSlug}` : STORAGE_KEY;
    localStorage.removeItem(key);
  } catch {}
}
