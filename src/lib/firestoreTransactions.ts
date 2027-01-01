import { doc, runTransaction } from 'firebase/firestore';
import { db, isQuotaExceeded, handleFirestoreError, OperationType } from './firebase';

const ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  pending: ['pending', 'preparing', 'ready', 'delivered', 'cancelled'],
  preparing: ['preparing', 'ready', 'served', 'delivered', 'cancelled'],
  ready: ['ready', 'served', 'delivered', 'cancelled'],
  served: ['served', 'delivered', 'cancelled'],
  delivered: ['delivered'],
  cancelled: ['cancelled'],
};

export function generateIdempotencyKey(prefix = 'ord'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`;
}

export function buildRetryOrderId(baseOrderId: string, attempt: number): string {
  const cleanBase = String(baseOrderId || 'ORD').replace(/-\d{1,6}$/, '') || 'ORD';
  const suffix = `${Date.now().toString(36).slice(-3).toUpperCase()}${Math.floor(10 + Math.random() * 89)}${attempt}`;
  return `${cleanBase}-${suffix}`.slice(0, 120);
}

export interface ClientOrderStatusTxOptions {
  orderId: string;
  nextStatus: 'pending' | 'preparing' | 'ready' | 'served' | 'delivered' | 'cancelled';
  expectedVersion?: number;
  extraFields?: Record<string, any>;
}

/**
 * Updates an order's status using a real Firestore transaction so concurrent
 * POS, Kitchen (KDS), and Waiter actions cannot silently overwrite a terminal
 * state (e.g., paid/delivered) or lose updates.
 */
export async function updateOrderStatusWithTransaction(
  options: ClientOrderStatusTxOptions
): Promise<{ ok: boolean; conflict?: boolean; newVersion?: number; error?: string }> {
  if (!db || isQuotaExceeded()) {
    return { ok: false, error: 'offline_or_quota' };
  }

  const orderRef = doc(db, 'orders', options.orderId);
  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists()) {
        return { ok: false, conflict: false, error: 'order_not_found' };
      }

      const data = snap.data() || {};
      const currentStatus = String(data.status || 'pending');
      const currentVersion = Number(data.statusVersion || 1);

      if (
        options.expectedVersion !== undefined &&
        Number.isFinite(options.expectedVersion) &&
        currentVersion !== options.expectedVersion
      ) {
        return { ok: false, conflict: true, error: 'version_conflict' };
      }

      const allowed = ORDER_STATUS_TRANSITIONS[currentStatus] || [];
      if (!allowed.includes(options.nextStatus)) {
        return { ok: false, conflict: true, error: `invalid_transition:${currentStatus}->${options.nextStatus}` };
      }

      const newVersion = currentVersion + 1;
      tx.update(orderRef, {
        ...(options.extraFields || {}),
        status: options.nextStatus,
        statusVersion: newVersion,
        updatedAt: new Date().toISOString(),
      });
      return { ok: true, newVersion };
    });

    return result;
  } catch (err: any) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${options.orderId}`);
    return { ok: false, error: err?.code || err?.message || 'tx_failed' };
  }
}

/**
 * Safely updates arbitrary order fields inside a Firestore transaction with
 * optional optimistic-lock version check (used for driver assignment, COD settlement, etc.).
 */
export async function updateOrderFieldsWithTransaction(options: {
  orderId: string;
  fields: Record<string, any>;
  expectedVersion?: number;
  bumpVersion?: boolean;
}): Promise<{ ok: boolean; conflict?: boolean; newVersion?: number; error?: string }> {
  if (!db || isQuotaExceeded()) {
    return { ok: false, error: 'offline_or_quota' };
  }

  const orderRef = doc(db, 'orders', options.orderId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists()) {
        return { ok: false, conflict: false, error: 'order_not_found' };
      }
      const data = snap.data() || {};
      const currentVersion = Number(data.statusVersion || 1);
      if (
        options.expectedVersion !== undefined &&
        Number.isFinite(options.expectedVersion) &&
        currentVersion !== options.expectedVersion
      ) {
        return { ok: false, conflict: true, error: 'version_conflict' };
      }
      const newVersion = options.bumpVersion ? currentVersion + 1 : currentVersion;
      tx.update(orderRef, {
        ...options.fields,
        ...(options.bumpVersion ? { statusVersion: newVersion } : {}),
        updatedAt: new Date().toISOString(),
      });
      return { ok: true, newVersion };
    });
  } catch (err: any) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${options.orderId}`);
    return { ok: false, error: err?.code || err?.message || 'tx_failed' };
  }
}

/**
 * Atomically appends items to an existing active table order so two waiters
 * submitting items simultaneously never overwrite each other's additions.
 */
export async function appendOrderItemsWithTransaction(options: {
  orderId: string;
  newItems: Array<{ name: string; qty: number; price: number; category?: string; [k: string]: any }>;
  calculateTotal: (subtotal: number) => number;
}): Promise<{ ok: boolean; conflict?: boolean; order?: Record<string, any>; error?: string }> {
  if (!db || isQuotaExceeded()) {
    return { ok: false, error: 'offline_or_quota' };
  }

  const orderRef = doc(db, 'orders', options.orderId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists()) {
        return { ok: false, conflict: false, error: 'order_not_found' };
      }
      const data = snap.data() || {};
      const currentStatus = String(data.status || 'pending');
      if (currentStatus === 'delivered' || currentStatus === 'cancelled') {
        return { ok: false, conflict: true, error: `order_closed:${currentStatus}` };
      }

      const mergedItems: Array<Record<string, any>> = Array.isArray(data.items)
        ? data.items.map((item: any) => ({ ...item }))
        : [];
      for (const ni of options.newItems) {
        const idx = mergedItems.findIndex((existing) => existing?.name === ni?.name);
        if (idx >= 0) {
          mergedItems[idx] = {
            ...mergedItems[idx],
            qty: Number(mergedItems[idx].qty || 0) + Number(ni.qty || 0),
          };
        } else {
          mergedItems.push({ ...ni });
        }
      }

      const newSubtotal = mergedItems.reduce(
        (sum, item) => sum + Number(item?.price || 0) * Number(item?.qty || 0),
        0
      );
      const newTotal = options.calculateTotal(newSubtotal);
      const newVersion = Number(data.statusVersion || 1) + 1;
      const patch = {
        items: mergedItems,
        total: newTotal,
        status: 'preparing',
        statusVersion: newVersion,
        updatedAt: new Date().toISOString(),
      };
      tx.update(orderRef, patch);
      return { ok: true, order: { ...data, ...patch, id: options.orderId } };
    });
  } catch (err: any) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${options.orderId}`);
    return { ok: false, error: err?.code || err?.message || 'tx_failed' };
  }
}

/**
 * Atomically removes a single item from an active order inside a transaction
 * so concurrent cashier/waiter edits cannot lose items or leave stale totals.
 */
export async function removeOrderItemWithTransaction(options: {
  orderId: string;
  itemName: string;
  calculateTotal: (subtotal: number) => number;
}): Promise<{ ok: boolean; closed?: boolean; order?: Record<string, any>; error?: string }> {
  if (!db || isQuotaExceeded()) {
    return { ok: false, error: 'offline_or_quota' };
  }

  const orderRef = doc(db, 'orders', options.orderId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists()) {
        return { ok: false, error: 'order_not_found' };
      }
      const data = snap.data() || {};
      const currentItems: Array<Record<string, any>> = Array.isArray(data.items) ? data.items : [];
      const updatedItems = currentItems.filter((item) => item?.name !== options.itemName);
      const newVersion = Number(data.statusVersion || 1) + 1;

      if (updatedItems.length === 0) {
        const patch = {
          items: [],
          total: 0,
          status: 'delivered',
          statusVersion: newVersion,
          updatedAt: new Date().toISOString(),
        };
        tx.update(orderRef, patch);
        return { ok: true, closed: true, order: { ...data, ...patch, id: options.orderId } };
      }

      const newSubtotal = updatedItems.reduce(
        (sum, item) => sum + Number(item?.price || 0) * Number(item?.qty || 0),
        0
      );
      const newTotal = options.calculateTotal(newSubtotal);
      const patch = {
        items: updatedItems,
        total: newTotal,
        statusVersion: newVersion,
        updatedAt: new Date().toISOString(),
      };
      tx.update(orderRef, patch);
      return { ok: true, closed: false, order: { ...data, ...patch, id: options.orderId } };
    });
  } catch (err: any) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${options.orderId}`);
    return { ok: false, error: err?.code || err?.message || 'tx_failed' };
  }
}

/**
 * Safely creates an order document only if it does not already exist (idempotent
 * protection against double clicks and offline-queue retries).
 */
export async function createOrderIfAbsentWithTransaction(
  orderId: string,
  payload: Record<string, any>
): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  if (!db || isQuotaExceeded()) {
    return { ok: false, error: 'offline_or_quota' };
  }

  const orderRef = doc(db, 'orders', orderId);
  try {
    const res = await runTransaction(db, async (tx) => {
      const existing = await tx.get(orderRef);
      if (existing.exists()) {
        const existingData = existing.data() || {};
        if (
          payload.idempotencyKey &&
          existingData.idempotencyKey &&
          existingData.idempotencyKey === payload.idempotencyKey
        ) {
          return { ok: true, duplicate: true };
        }
        // Collision with another client's order ID — abort instead of overwriting!
        return { ok: false, duplicate: false, error: 'order_id_collision' };
      }
      // Strip undefined values so Firestore never rejects optional keys
      const cleanPayload: Record<string, any> = {};
      for (const [k, v] of Object.entries(payload)) {
        if (v !== undefined) cleanPayload[k] = v;
      }
      tx.set(orderRef, {
        ...cleanPayload,
        statusVersion: cleanPayload.statusVersion ?? 1,
        updatedAt: new Date().toISOString(),
      });
      return { ok: true, duplicate: false };
    });
    return res;
  } catch (err: any) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    return { ok: false, error: err?.code || err?.message || 'tx_failed' };
  }
}

/**
 * Creates an order transactionally and automatically retries with a fresh
 * collision-free order ID if two tablets race for the same ID simultaneously.
 * Preserves idempotencyKey across retries so the same order is never duplicated.
 */
export async function createOrderWithAutoRetry(
  order: Record<string, any> & { id: string },
  maxRetries = 5
): Promise<{
  ok: boolean;
  finalOrderId: string;
  duplicate?: boolean;
  shouldQueueOffline?: boolean;
  error?: string;
}> {
  const idempotencyKey = order.idempotencyKey || generateIdempotencyKey('ord');
  let candidateId = String(order.id);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await createOrderIfAbsentWithTransaction(candidateId, {
      ...order,
      id: candidateId,
      idempotencyKey,
    });

    if (res.ok) {
      return { ok: true, finalOrderId: candidateId, duplicate: res.duplicate };
    }

    if (res.error === 'order_id_collision' && attempt < maxRetries) {
      candidateId = buildRetryOrderId(String(order.id), attempt + 1);
      continue;
    }

    const code = String(res.error || '');
    const isTransientOffline =
      code === 'offline_or_quota' ||
      code === 'unavailable' ||
      code === 'deadline-exceeded' ||
      code === 'resource-exhausted' ||
      code.toLowerCase().includes('network') ||
      code.toLowerCase().includes('offline');

    return {
      ok: false,
      finalOrderId: candidateId,
      shouldQueueOffline: isTransientOffline,
      error: res.error,
    };
  }

  return {
    ok: false,
    finalOrderId: candidateId,
    shouldQueueOffline: false,
    error: 'max_collision_retries_exceeded',
  };
}
