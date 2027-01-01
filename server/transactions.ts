import { buildIdempotencyDocId, DEFAULT_IDEMPOTENCY_TTL_MS } from "./idempotency";

/**
 * Minimal structural interface compatible with firebase-admin/firestore Firestore
 * and our isolated in-memory transactional fake used in automated tests.
 */
export interface TxDocRef {
  id: string;
  path: string;
}

export interface TxDocSnap {
  exists: boolean;
  id: string;
  data(): any | undefined;
}

export interface TxHandle {
  get(ref: TxDocRef): Promise<TxDocSnap>;
  set(ref: TxDocRef, data: any, options?: { merge?: boolean }): any;
  update(ref: TxDocRef, data: Record<string, any>): any;
  delete(ref: TxDocRef): any;
}

export interface TxCollectionRef {
  doc(id: string): TxDocRef;
}

export interface TransactionalDb {
  collection(name: string): TxCollectionRef;
  runTransaction<T>(fn: (tx: TxHandle) => Promise<T>): Promise<T>;
}

export class TransactionConflictError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status = 409) {
    super(message);
    this.name = "TransactionConflictError";
    this.code = code;
    this.status = status;
  }
}

export const ORDER_STATUS_ORDER = {
  pending: 0,
  preparing: 1,
  ready: 2,
  served: 3,
  delivered: 4,
  cancelled: 5,
} as const;

export type OrderStatus = keyof typeof ORDER_STATUS_ORDER;

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["pending", "preparing", "ready", "delivered", "cancelled"],
  preparing: ["preparing", "ready", "served", "delivered", "cancelled"],
  ready: ["ready", "served", "delivered", "cancelled"],
  served: ["served", "delivered", "cancelled"],
  delivered: ["delivered"], // Terminal state — prevents KDS overwriting a paid/closed order
  cancelled: ["cancelled"], // Terminal state
};

export function isOrderTransitionAllowed(fromStatus: string, toStatus: string): boolean {
  const from = fromStatus as OrderStatus;
  const to = toStatus as OrderStatus;
  const allowed = ALLOWED_ORDER_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.includes(to);
}

export function sanitizeCounterKey(raw: string): string {
  const cleaned = String(raw || "default")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-]/g, "_")
    .slice(0, 80);
  return cleaned || "default";
}

export interface CreateOrderTxParams {
  db: TransactionalDb;
  tenantKey: string;
  idempotencyKey?: string | null;
  orderPrefix?: string;
  buildOrder: (orderId: string, orderNumber: number) => Record<string, any>;
  extraWrites?: (tx: TxHandle, db: TransactionalDb, orderId: string, order: Record<string, any>) => void;
  nowMs?: number;
}

export interface CreateOrderTxResult {
  orderId: string;
  orderNumber: number;
  order: Record<string, any>;
  duplicate: boolean;
}

/**
 * Atomically allocates a unique sequential order number per tenant, checks/writes
 * the idempotency record, and persists the order document in a single Firestore transaction.
 */
export async function createOrderWithCounterAndIdempotency(
  params: CreateOrderTxParams
): Promise<CreateOrderTxResult> {
  const { db, tenantKey, idempotencyKey, orderPrefix = "ORD", buildOrder, extraWrites } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const safeTenant = sanitizeCounterKey(tenantKey);
  const counterRef = db.collection("order_counters").doc(safeTenant);
  const idemRef = idempotencyKey
    ? db.collection("idempotency_keys").doc(buildIdempotencyDocId(`order_${safeTenant}`, idempotencyKey))
    : null;

  return db.runTransaction(async (tx) => {
    // 1. All reads MUST happen before any writes inside a Firestore transaction
    if (idemRef) {
      const idemSnap = await tx.get(idemRef);
      if (idemSnap.exists) {
        const existing = idemSnap.data();
        if (existing && existing.expiresAtMs > nowMs && existing.response?.orderId) {
          return {
            orderId: existing.response.orderId,
            orderNumber: Number(existing.response.orderNumber || 0),
            order: existing.response.order || {},
            duplicate: true,
          };
        }
      }
    }

    const counterSnap = await tx.get(counterRef);
    const currentSeq = counterSnap.exists ? Number(counterSnap.data()?.nextNumber || 1000) : 1000;
    const nextNumber = Number.isFinite(currentSeq) && currentSeq >= 1000 ? Math.floor(currentSeq) + 1 : 1001;
    const orderId = `${orderPrefix}-${nextNumber}`;
    const orderRef = db.collection("orders").doc(orderId);
    const orderData = {
      ...buildOrder(orderId, nextNumber),
      id: orderId,
      orderNumber: nextNumber,
      statusVersion: 1,
      idempotencyKey: idempotencyKey || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // 2. Atomic writes
    tx.set(
      counterRef,
      {
        tenantKey: safeTenant,
        nextNumber,
        lastOrderId: orderId,
        updatedAt: nowIso,
      },
      { merge: true }
    );
    tx.set(orderRef, orderData);

    if (idemRef && idempotencyKey) {
      tx.set(idemRef, {
        key: idempotencyKey,
        scope: `order_${safeTenant}`,
        status: "completed",
        response: { orderId, orderNumber: nextNumber, order: orderData },
        createdAtMs: nowMs,
        expiresAtMs: nowMs + DEFAULT_IDEMPOTENCY_TTL_MS,
        updatedAt: nowIso,
      });
    }

    if (extraWrites) {
      extraWrites(tx, db, orderId, orderData);
    }

    return {
      orderId,
      orderNumber: nextNumber,
      order: orderData,
      duplicate: false,
    };
  });
}

export interface UpdateOrderStatusTxParams {
  db: TransactionalDb;
  orderId: string;
  nextStatus: OrderStatus;
  expectedVersion?: number;
  actorRole?: string;
  extraFields?: Record<string, any>;
  nowMs?: number;
}

export interface UpdateOrderStatusTxResult {
  orderId: string;
  previousStatus: string;
  status: OrderStatus;
  statusVersion: number;
  unchanged: boolean;
}

/**
 * Updates an order's status inside a Firestore transaction using optimistic
 * version checking (statusVersion) and a state-machine transition guard so
 * concurrent POS/KDS/Waiter actions cannot overwrite a newer/terminal status.
 */
export async function updateOrderStatusTransactional(
  params: UpdateOrderStatusTxParams
): Promise<UpdateOrderStatusTxResult> {
  const { db, orderId, nextStatus, expectedVersion, actorRole, extraFields } = params;
  const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
  const orderRef = db.collection("orders").doc(orderId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new TransactionConflictError("ORDER_NOT_FOUND", `Order '${orderId}' not found.`, 404);
    }
    const data = snap.data() || {};
    const currentStatus = String(data.status || "pending");
    const currentVersion = Number(data.statusVersion || 1);

    if (expectedVersion !== undefined && Number.isFinite(expectedVersion) && currentVersion !== expectedVersion) {
      throw new TransactionConflictError(
        "ORDER_VERSION_CONFLICT",
        "تم تحديث حالة الطلب من شاشة أخرى. يرجى تحديث القائمة قبل المحاولة مجدداً.",
        409
      );
    }

    if (!isOrderTransitionAllowed(currentStatus, nextStatus)) {
      throw new TransactionConflictError(
        "INVALID_ORDER_TRANSITION",
        `لا يمكن تغيير حالة الطلب من '${currentStatus}' إلى '${nextStatus}'.`,
        409
      );
    }

    if (currentStatus === nextStatus && (!extraFields || Object.keys(extraFields).length === 0)) {
      return {
        orderId,
        previousStatus: currentStatus,
        status: nextStatus,
        statusVersion: currentVersion,
        unchanged: true,
      };
    }

    const nextVersion = currentVersion + 1;
    const cleanExtra: Record<string, any> = {};
    if (extraFields) {
      for (const [k, v] of Object.entries(extraFields)) {
        if (v !== undefined) cleanExtra[k] = v;
      }
    }
    tx.update(orderRef, {
      ...cleanExtra,
      status: nextStatus,
      statusVersion: nextVersion,
      ...(actorRole ? { lastStatusUpdatedBy: actorRole } : {}),
      updatedAt: nowIso,
    });

    return {
      orderId,
      previousStatus: currentStatus,
      status: nextStatus,
      statusVersion: nextVersion,
      unchanged: false,
    };
  });
}

export interface RedeemCouponTxParams {
  db: TransactionalDb;
  tenantKey: string;
  couponCode: string;
  orderId: string;
  orderSubtotal: number;
  nowMs?: number;
}

export interface RedeemCouponTxResult {
  couponCode: string;
  discountAmount: number;
  finalTotal: number;
  usedCount: number;
  alreadyAppliedToOrder: boolean;
}

/**
 * Atomically validates and redeems a discount coupon inside a transaction.
 * Prevents concurrent over-redemption beyond maxUses and blocks duplicate discounts on the same order.
 */
export async function redeemCouponTransactional(
  params: RedeemCouponTxParams
): Promise<RedeemCouponTxResult> {
  const { db, tenantKey, orderId, orderSubtotal } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const safeTenant = sanitizeCounterKey(tenantKey);
  const normalizedCode = String(params.couponCode || "").trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, "");

  if (!normalizedCode || normalizedCode.length < 2 || normalizedCode.length > 64) {
    throw new TransactionConflictError("INVALID_COUPON_CODE", "رمز الكوبون غير صالح.", 400);
  }
  if (!Number.isFinite(orderSubtotal) || orderSubtotal < 0) {
    throw new TransactionConflictError("INVALID_SUBTOTAL", "قيمة الطلب غير صالحة.", 400);
  }

  const couponDocId = `${safeTenant}_${normalizedCode}`;
  const couponRef = db.collection("coupons").doc(couponDocId);
  const redemptionRef = db.collection("idempotency_keys").doc(
    buildIdempotencyDocId(`coupon_${safeTenant}`, `${normalizedCode}:${orderId}`)
  );

  return db.runTransaction(async (tx) => {
    const [couponSnap, redemptionSnap] = await Promise.all([
      tx.get(couponRef),
      tx.get(redemptionRef),
    ]);

    if (redemptionSnap.exists) {
      const prev = redemptionSnap.data();
      if (prev?.response) {
        return {
          ...prev.response,
          alreadyAppliedToOrder: true,
        };
      }
      throw new TransactionConflictError(
        "COUPON_ALREADY_APPLIED",
        "تم تطبيق هذا الكوبون على هذا الطلب مسبقاً.",
        409
      );
    }

    if (!couponSnap.exists) {
      throw new TransactionConflictError("COUPON_NOT_FOUND", "الكوبون غير موجود أو غير مخصص لهذا المطعم.", 404);
    }

    const coupon = couponSnap.data() || {};
    if (coupon.tenantKey && sanitizeCounterKey(coupon.tenantKey) !== safeTenant) {
      throw new TransactionConflictError("COUPON_TENANT_MISMATCH", "هذا الكوبون لا يتبع لهذا المطعم.", 403);
    }
    if (coupon.active === false) {
      throw new TransactionConflictError("COUPON_INACTIVE", "هذا الكوبون موقوف حالياً.", 400);
    }
    if (coupon.expiresAt) {
      const expMs = new Date(coupon.expiresAt).getTime();
      if (Number.isFinite(expMs) && expMs < nowMs) {
        throw new TransactionConflictError("COUPON_EXPIRED", "انتهت صلاحية هذا الكوبون.", 400);
      }
    }

    const minOrder = Number(coupon.minOrderAmount || 0);
    if (orderSubtotal < minOrder) {
      throw new TransactionConflictError("COUPON_MIN_ORDER", "قيمة الطلب أقل من الحد الأدنى لتطبيق الكوبون.", 400);
    }

    const usedCount = Number(coupon.usedCount || 0);
    const maxUses = coupon.maxUses !== undefined && coupon.maxUses !== null ? Number(coupon.maxUses) : Infinity;
    if (usedCount >= maxUses) {
      throw new TransactionConflictError("COUPON_LIMIT_REACHED", "تم استهلاك الحد الأقصى لاستخدام هذا الكوبون.", 409);
    }

    const discountType = String(coupon.discountType || "fixed");
    const rawValue = Number(coupon.value || 0);
    let discountAmount = 0;
    if (discountType === "percent") {
      const pct = Math.min(100, Math.max(0, rawValue));
      discountAmount = Math.round(((orderSubtotal * pct) / 100) * 100) / 100;
    } else {
      discountAmount = Math.min(orderSubtotal, Math.max(0, Math.round(rawValue * 100) / 100));
    }
    const maxDiscount = coupon.maxDiscount !== undefined ? Number(coupon.maxDiscount) : Infinity;
    if (Number.isFinite(maxDiscount) && maxDiscount >= 0) {
      discountAmount = Math.min(discountAmount, maxDiscount);
    }

    const finalTotal = Math.max(0, Math.round((orderSubtotal - discountAmount) * 100) / 100);
    const nextUsedCount = usedCount + 1;

    const resultPayload: RedeemCouponTxResult = {
      couponCode: normalizedCode,
      discountAmount,
      finalTotal,
      usedCount: nextUsedCount,
      alreadyAppliedToOrder: false,
    };

    tx.update(couponRef, {
      usedCount: nextUsedCount,
      lastUsedAt: nowIso,
      updatedAt: nowIso,
    });

    tx.set(redemptionRef, {
      key: `${normalizedCode}:${orderId}`,
      scope: `coupon_${safeTenant}`,
      status: "completed",
      orderId,
      response: resultPayload,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + 30 * 24 * 60 * 60 * 1000,
      updatedAt: nowIso,
    });

    return resultPayload;
  });
}

export interface SubscriptionUpdateTxParams {
  db: TransactionalDb;
  tenantDocId: string;
  idempotencyKey: string;
  daysToAdd: number;
  plan: string;
  amount?: number;
  currency?: string;
  ownerUid?: string;
  paymentId: string;
  source: string;
  slug?: string;
  extraTenantFields?: Record<string, any>;
  extraRestaurantFields?: Record<string, any>;
  nowMs?: number;
}

export interface SubscriptionUpdateTxResult {
  tenantDocId: string;
  newExpiryDate: string;
  daysAdded: number;
  duplicate: boolean;
  paymentId: string;
}

/**
 * Atomically extends a tenant subscription in Firestore with idempotency protection
 * so retried payment webhooks can never double-extend or double-charge a restaurant.
 */
export async function applySubscriptionUpdateTransactional(
  params: SubscriptionUpdateTxParams
): Promise<SubscriptionUpdateTxResult> {
  const { db, tenantDocId, idempotencyKey, daysToAdd, plan, paymentId, source, slug } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const boundedDays = Math.min(3650, Math.max(1, Math.round(daysToAdd)));

  const tenantRef = db.collection("tenants").doc(tenantDocId);
  const restaurantRef = db.collection("restaurants").doc(tenantDocId);
  const merchantRef = slug ? db.collection("merchant_configs").doc(slug) : null;
  const idemRef = db.collection("idempotency_keys").doc(
    buildIdempotencyDocId(`sub_${sanitizeCounterKey(tenantDocId)}`, idempotencyKey)
  );

  return db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      const existing = idemSnap.data();
      if (existing?.response?.newExpiryDate) {
        return {
          tenantDocId,
          newExpiryDate: existing.response.newExpiryDate,
          daysAdded: Number(existing.response.daysAdded || 0),
          duplicate: true,
          paymentId: String(existing.response.paymentId || paymentId),
        };
      }
    }

    const tenantSnap = await tx.get(tenantRef);
    const existingTenant = tenantSnap.exists ? tenantSnap.data() || {} : {};
    const existingExpiryStr = existingTenant.subscriptionEndDate || existingTenant.expiry || "";

    let baseTimeMs = nowMs;
    if (existingExpiryStr) {
      const parsedExp = new Date(existingExpiryStr).getTime();
      if (Number.isFinite(parsedExp) && parsedExp > nowMs) {
        baseTimeMs = parsedExp;
      }
    }

    const newExpiryDate = new Date(baseTimeMs + boundedDays * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    const rawPlanStr = String(plan || "").trim();
    const rawPlanLower = rawPlanStr.toLowerCase();
    const isCycleOnly = rawPlanLower === "monthly" || rawPlanLower === "yearly" || rawPlanLower === "";
    const resolvedBillingCycle: "monthly" | "yearly" = rawPlanLower.includes("year") ? "yearly" : "monthly";
    const existingTier =
      existingTenant.planType ||
      (existingTenant.plan && !["monthly", "yearly"].includes(String(existingTenant.plan).toLowerCase()) ? existingTenant.plan : "");
    const resolvedPlanTier = !isCycleOnly ? rawPlanStr : (existingTier || "");

    const subFields = {
      isSubscriptionActive: true,
      billingCycle: resolvedBillingCycle,
      subscriptionPlan: resolvedPlanTier || resolvedBillingCycle,
      ...(resolvedPlanTier ? { planType: resolvedPlanTier } : {}),
      subscriptionEndDate: newExpiryDate,
      subscriptionStatus: "active",
      expiry: newExpiryDate,
      expiryDate: newExpiryDate,
      status: "نشط ومفعل",
      isAdminPanelEnabled: true,
      isApprovedByAdmin: true,
      lastPaymentDate: nowIso,
      lastPaymentId: paymentId,
      paymentSource: source,
      ...(params.ownerUid ? { ownerUid: params.ownerUid } : {}),
      updatedAt: nowIso,
    };

    tx.set(
      tenantRef,
      {
        ...existingTenant,
        ...(params.extraTenantFields || {}),
        ...subFields,
      },
      { merge: true }
    );

    tx.set(
      restaurantRef,
      {
        ...(params.extraRestaurantFields || {}),
        restaurantId: tenantDocId,
        ...subFields,
      },
      { merge: true }
    );

    if (merchantRef) {
      tx.set(
        merchantRef,
        {
          active: true,
          subscriptionStatus: "active",
          expiryDate: newExpiryDate,
          lastPaymentDate: nowIso,
          lastPaymentId: paymentId,
          ...(params.ownerUid ? { ownerUid: params.ownerUid } : {}),
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }

    const response: SubscriptionUpdateTxResult = {
      tenantDocId,
      newExpiryDate,
      daysAdded: boundedDays,
      duplicate: false,
      paymentId,
    };

    tx.set(idemRef, {
      key: idempotencyKey,
      scope: `sub_${sanitizeCounterKey(tenantDocId)}`,
      status: "completed",
      response,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + 30 * 24 * 60 * 60 * 1000,
      updatedAt: nowIso,
    });

    return response;
  });
}

export interface AdjustBalanceTxParams {
  db: TransactionalDb;
  tenantDocId: string;
  deltaAmount: number;
  idempotencyKey: string;
  reason: string;
  nowMs?: number;
}

export interface AdjustBalanceTxResult {
  tenantDocId: string;
  previousBalance: number;
  newBalance: number;
  duplicate: boolean;
}

/**
 * Atomically adjusts a tenant wallet/credit balance inside a transaction.
 * Rejects overdrafts (balance < 0) and blocks duplicate deductions/credits with the same idempotencyKey.
 */
export async function adjustBalanceTransactional(
  params: AdjustBalanceTxParams
): Promise<AdjustBalanceTxResult> {
  const { db, tenantDocId, deltaAmount, idempotencyKey, reason } = params;
  if (!Number.isFinite(deltaAmount)) {
    throw new TransactionConflictError("INVALID_AMOUNT", "قيمة الرصيد غير صالحة.", 400);
  }
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const tenantRef = db.collection("tenants").doc(tenantDocId);
  const idemRef = db.collection("idempotency_keys").doc(
    buildIdempotencyDocId(`bal_${sanitizeCounterKey(tenantDocId)}`, idempotencyKey)
  );

  return db.runTransaction(async (tx) => {
    const [idemSnap, tenantSnap] = await Promise.all([
      tx.get(idemRef),
      tx.get(tenantRef),
    ]);

    if (idemSnap.exists) {
      const existing = idemSnap.data();
      if (existing?.response) {
        return {
          ...existing.response,
          duplicate: true,
        };
      }
    }

    if (!tenantSnap.exists) {
      throw new TransactionConflictError("TENANT_NOT_FOUND", "الحساب غير موجود.", 404);
    }

    const data = tenantSnap.data() || {};
    const currentBalance = Number(data.balance || 0);
    const newBalance = Math.round((currentBalance + deltaAmount) * 100) / 100;

    if (newBalance < 0) {
      throw new TransactionConflictError("INSUFFICIENT_BALANCE", "الرصيد غير كافٍ لإتمام هذه العملية.", 409);
    }

    tx.update(tenantRef, {
      balance: newBalance,
      lastBalanceReason: reason.slice(0, 160),
      updatedAt: nowIso,
    });

    const resultPayload: AdjustBalanceTxResult = {
      tenantDocId,
      previousBalance: currentBalance,
      newBalance,
      duplicate: false,
    };

    tx.set(idemRef, {
      key: idempotencyKey,
      scope: `bal_${sanitizeCounterKey(tenantDocId)}`,
      status: "completed",
      response: resultPayload,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + 30 * 24 * 60 * 60 * 1000,
      updatedAt: nowIso,
    });

    return resultPayload;
  });
}

/**
 * Atomically consumes a WebAuthn challenge document so concurrent replay requests
 * can never read/use the same challenge more than once.
 */
export async function consumeWebAuthnChallengeTransactional<T = any>(
  db: TransactionalDb,
  collectionName: string,
  challengeId: string
): Promise<T | null> {
  const ref = db.collection(collectionName).doc(challengeId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const data = snap.data() as T;
    tx.delete(ref);
    return data;
  });
}

/**
 * Atomically verifies and advances a WebAuthn credential signature counter.
 * Guards against concurrent assertions and cloned authenticator replays.
 */
export async function updateWebAuthnCounterTransactional(
  db: TransactionalDb,
  collectionName: string,
  credentialId: string,
  newCounter: number,
  previousVerifiedCounter: number,
  nowIso = new Date().toISOString()
): Promise<{ counter: number }> {
  const ref = db.collection(collectionName).doc(credentialId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new TransactionConflictError("PASSKEY_NOT_FOUND", "مفتاح البصمة غير موجود.", 404);
    }
    const storedCounter = Number(snap.data()?.counter || 0);
    // Reject if another request already advanced the counter past what we verified against
    if (storedCounter > previousVerifiedCounter) {
      throw new TransactionConflictError(
        "WEBAUTHN_COUNTER_RACE",
        "تم استخدام مفتاح البصمة في طلب متزامن آخر. يرجى إعادة المحاولة.",
        409
      );
    }
    const nextCounter = Math.max(storedCounter, Number(newCounter || 0));
    if (storedCounter > 0 && nextCounter <= storedCounter) {
      throw new TransactionConflictError(
        "WEBAUTHN_COUNTER_REPLAY",
        "تم رصد عداد توقيع غير متزايد لمفتاح البصمة (حماية ضد النسخ).",
        401
      );
    }
    tx.update(ref, {
      counter: nextCounter,
      lastUsedAt: nowIso,
    });
    return { counter: nextCounter };
  });
}
