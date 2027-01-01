import type { Driver, StaffUser } from '../types';

export const DEFAULT_STAFF_INIT_FLAG_KEY = 'menupro_default_staff_initialized_v1';
export const DEFAULT_DRIVERS_INIT_FLAG_KEY = 'menupro_default_drivers_initialized_v1';

/**
 * Returns an empty driver template with no pre-set password or PIN.
 * Managers must explicitly set a non-empty access credential before activation.
 */
export function createDefaultOperationalDriver(_excludePins: string[] = []): Omit<Driver, 'id'> {
  return {
    name: 'كابتن التوصيل 1',
    username: 'captain_1',
    pin: '',
    password: '',
    phone: '',
    vehicle: 'دباب / دراجة نارية 🏍️',
    status: 'نشط ومتاح',
    deliveredOrdersCount: 0,
  };
}

/**
 * Returns inactive role slot templates with NO default passwords or PINs.
 * Every staff member requires a non-empty password set by the owner before login is permitted.
 */
export function createDefaultOperationalStaff(): StaffUser[] {
  return [
    {
      id: 'staff-default-cashier',
      name: 'الكاشير الرئيسي',
      username: 'cashier_main',
      role: 'cashier',
      active: false,
      allowedViews: ['pos', 'qr-menu'],
    },
    {
      id: 'staff-default-kitchen',
      name: 'رئيس الطهاة',
      username: 'head_chef',
      role: 'kitchen',
      active: false,
      allowedViews: ['kds'],
    },
    {
      id: 'staff-default-waiter',
      name: 'كابتن الصالة',
      username: 'floor_waiter',
      role: 'waiter',
      active: false,
      allowedViews: ['waiter', 'qr-menu'],
    },
    {
      id: 'staff-default-delivery',
      name: 'مسؤول التوصيل',
      username: 'driver_main',
      role: 'delivery',
      active: false,
      allowedViews: ['delivery'],
    },
    {
      id: 'staff-default-admin',
      name: 'مدير الصالة',
      username: 'floor_manager',
      role: 'admin',
      active: false,
      allowedViews: ['pos', 'kds', 'waiter', 'delivery', 'queue', 'admin', 'qr-menu'],
    },
  ];
}
