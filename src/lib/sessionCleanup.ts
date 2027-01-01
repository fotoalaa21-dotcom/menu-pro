/**
 * Centralized client-side session & tenant cache cleanup utility.
 * Clears all restaurant-scoped caches and auth flags on logout / account deletion
 * to prevent cross-tenant data leakage across sessions.
 */

const EXACT_STORAGE_KEYS = [
  'saas_super_admin',
  'menupro_is_master',
  'owner_logged_in',
  'owner_store',
  'owner_phone',
  'session_user_v1',
  'saas_site_settings_v1',
  'saas_categories_v1',
  'saas_menu_items_v1',
  'saas_orders_v1',
  'saas_drivers_v1',
  'saas_tenants_v1',
  'saas_notifications_v1',
  'saas_offers_v1',
  'saas_reviews_v1',
  'saas_staff_users_v1',
  'saas_audit_logs_v1',
  'menupro_driver_auth',
  'master_active_saas_nav',
  'menupro_active_tenant_slug',
  'tenant_slug',
  'active_slug',
];

const STORAGE_KEY_PREFIXES = [
  'public_fs_',
  'saas_store_data_',
  'auth_gate_',
  'tenant_admin_auth_',
  'draft_',
  'menupro_draft_',
  'menupro_sso_consumed_',
];

export function clearAllTenantClientStorage(): void {
  if (typeof window === 'undefined') return;

  try {
    EXACT_STORAGE_KEYS.forEach((key) => {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    });

    Object.keys(window.localStorage).forEach((key) => {
      if (STORAGE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        try {
          window.localStorage.removeItem(key);
        } catch {}
      }
    });
  } catch {}

  try {
    Object.keys(window.sessionStorage).forEach((key) => {
      if (
        STORAGE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
        EXACT_STORAGE_KEYS.includes(key)
      ) {
        try {
          window.sessionStorage.removeItem(key);
        } catch {}
      }
    });
  } catch {}

  try {
    window.dispatchEvent(new CustomEvent('operational-auth-lock'));
  } catch {}
}
