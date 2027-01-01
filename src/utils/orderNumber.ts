import { Order } from '../types';

/**
 * Generates a unified, sequential, and human-friendly Order ID (e.g. ORD-1001, ORD-1002, ...)
 * consistent across POS, Waiter Tablet, QR Menu Client, Delivery Hub, and Kitchen KDS.
 */
export const generateUnifiedOrderId = (existingOrders: Order[] = []): string => {
  // Extract all numeric parts from existing order IDs (handles ORD-1001, #1001, 1001, etc.)
  const numericIds = (existingOrders || [])
    .map(o => {
      if (!o || !o.id) return 0;
      const match = String(o.id).replace(/\D/g, '');
      const num = parseInt(match, 10);
      return isNaN(num) ? 0 : num;
    })
    .filter(n => n >= 1000 && n <= 999999);

  if (numericIds.length > 0) {
    const maxNum = Math.max(...numericIds);
    return `ORD-${maxNum + 1}`;
  }

  // Fallback if no existing orders exist
  return 'ORD-1001';
};

/**
 * Extracts and returns a clean 4-digit order number for kitchen/POS display (e.g. 1001 from ORD-1001).
 */
export const getCleanOrderNumber = (orderId: string | number): string => {
  if (!orderId) return '1001';
  const str = String(orderId);
  const digits = str.replace(/\D/g, '');
  if (digits.length >= 4) {
    return digits.slice(-4);
  }
  return digits || str;
};
