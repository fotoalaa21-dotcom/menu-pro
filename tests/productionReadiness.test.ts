import assert from "node:assert/strict";
import test from "node:test";
import {
  createOrderWithCounterAndIdempotency,
  updateOrderStatusTransactional,
  redeemCouponTransactional,
  applySubscriptionUpdateTransactional,
  adjustBalanceTransactional,
  consumeWebAuthnChallengeTransactional,
  updateWebAuthnCounterTransactional,
  TransactionConflictError,
  type TransactionalDb,
  type TxDocRef,
  type TxHandle,
} from "../server/transactions";
import { FixedWindowRateLimiter } from "../server/rateLimiter";
import { InMemoryIdempotencyStore, IdempotencyConflictError } from "../server/idempotency";
import { redactSensitiveData } from "../server/logger";

/**
 * Isolated in-memory Firestore emulator with true serializable optimistic
 * concurrency control (OCC) + atomic commit/rollback semantics.
 * Zero network calls, zero production data touched.
 */
class FakeTransactionalFirestore implements TransactionalDb {
  private readonly docs = new Map<string, { data: any; version: number }>();
  public failAfterWrites = false;
  public injectTransientConflictOnce = false;
  public transactionRetries = 0;

  seed(path: string, data: any): void {
    this.docs.set(path, { data: structuredClone(data), version: 1 });
  }

  peek(path: string): any | undefined {
    const entry = this.docs.get(path);
    return entry ? structuredClone(entry.data) : undefined;
  }

  countByPrefix(prefix: string): number {
    let count = 0;
    for (const key of this.docs.keys()) {
      if (key.startsWith(prefix)) count += 1;
    }
    return count;
  }

  collection(name: string) {
    return {
      doc: (id: string): TxDocRef => ({ id, path: `${name}/${id}` }),
    };
  }

  async runTransaction<T>(fn: (tx: TxHandle) => Promise<T>): Promise<T> {
    const maxAttempts = 12;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const reads = new Map<string, number>();
      const stagedWrites: Array<{ path: string; op: "set" | "update" | "delete"; data?: any; merge?: boolean }> = [];

      const tx: TxHandle = {
        get: async (ref: TxDocRef) => {
          // Yield to microtask/macrotask loop so parallel transactions genuinely interleave!
          await new Promise((resolve) => setTimeout(resolve, 2));
          const current = this.docs.get(ref.path);
          reads.set(ref.path, current ? current.version : 0);
          return {
            exists: Boolean(current),
            id: ref.id,
            data: () => (current ? structuredClone(current.data) : undefined),
          };
        },
        set: (ref: TxDocRef, data: any, options?: { merge?: boolean }) => {
          stagedWrites.push({ path: ref.path, op: "set", data: structuredClone(data), merge: options?.merge });
        },
        update: (ref: TxDocRef, data: Record<string, any>) => {
          stagedWrites.push({ path: ref.path, op: "update", data: structuredClone(data) });
        },
        delete: (ref: TxDocRef) => {
          stagedWrites.push({ path: ref.path, op: "delete" });
        },
      };

      const result = await fn(tx);

      if (this.failAfterWrites && stagedWrites.length > 0) {
        throw new Error("FIRESTORE_UNAVAILABLE_MID_TRANSACTION");
      }

      if (this.injectTransientConflictOnce && attempt === 1) {
        this.injectTransientConflictOnce = false;
        this.transactionRetries += 1;
        continue;
      }

      // Optimistic conflict verification
      let conflict = false;
      for (const [path, seenVersion] of reads.entries()) {
        const liveVersion = this.docs.get(path)?.version ?? 0;
        if (liveVersion !== seenVersion) {
          conflict = true;
          break;
        }
      }

      if (conflict) {
        this.transactionRetries += 1;
        if (attempt === maxAttempts) {
          throw new Error("TRANSACTION_MAX_RETRIES_EXCEEDED");
        }
        await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 5) + 1));
        continue;
      }

      // Atomic commit
      for (const w of stagedWrites) {
        const existing = this.docs.get(w.path);
        const nextVersion = (existing?.version ?? 0) + 1;
        if (w.op === "delete") {
          this.docs.delete(w.path);
        } else if (w.op === "set") {
          if (w.merge && existing) {
            this.docs.set(w.path, {
              data: { ...structuredClone(existing.data), ...structuredClone(w.data) },
              version: nextVersion,
            });
          } else {
            this.docs.set(w.path, { data: structuredClone(w.data), version: nextVersion });
          }
        } else if (w.op === "update") {
          if (!existing) throw new Error(`Cannot update missing document: ${w.path}`);
          this.docs.set(w.path, {
            data: { ...structuredClone(existing.data), ...structuredClone(w.data) },
            version: nextVersion,
          });
        }
      }

      return result;
    }

    throw new Error("UNREACHABLE_TX_LOOP");
  }
}

test("1. Concurrent creation of 2 orders yields unique sequential numbers without collision", async () => {
  const db = new FakeTransactionalFirestore();

  const [r1, r2] = await Promise.all([
    createOrderWithCounterAndIdempotency({
      db,
      tenantKey: "tenant-a",
      idempotencyKey: "idem_order_1_aaa",
      buildOrder: (orderId) => ({ id: orderId, total: 100, status: "preparing", items: [{ name: "Burger", qty: 1 }] }),
    }),
    createOrderWithCounterAndIdempotency({
      db,
      tenantKey: "tenant-a",
      idempotencyKey: "idem_order_2_bbb",
      buildOrder: (orderId) => ({ id: orderId, total: 200, status: "preparing", items: [{ name: "Pizza", qty: 1 }] }),
    }),
  ]);

  assert.notEqual(r1.orderId, r2.orderId);
  assert.notEqual(r1.orderNumber, r2.orderNumber);
  assert.deepEqual([r1.orderNumber, r2.orderNumber].sort((a, b) => a - b), [1001, 1002]);
  assert.equal(db.countByPrefix("orders/"), 2);
});

test("2. Simultaneous POS + KDS updates to the same order detect conflict & preserve terminal state", async () => {
  const db = new FakeTransactionalFirestore();
  db.seed("orders/ORD-1001", { id: "ORD-1001", status: "preparing", statusVersion: 1, total: 150 });

  // Both read version 1 simultaneously: POS pays/closes, KDS marks ready
  const settled = await Promise.allSettled([
    updateOrderStatusTransactional({
      db,
      orderId: "ORD-1001",
      nextStatus: "delivered",
      expectedVersion: 1,
      actorRole: "cashier",
      extraFields: { paymentMethod: "cash" },
    }),
    updateOrderStatusTransactional({
      db,
      orderId: "ORD-1001",
      nextStatus: "ready",
      expectedVersion: 1,
      actorRole: "kitchen",
    }),
  ]);

  const fulfilled = settled.filter((s) => s.status === "fulfilled");
  const rejected = settled.filter((s) => s.status === "rejected");

  assert.equal(fulfilled.length, 1, "Exactly one concurrent update should succeed");
  assert.equal(rejected.length, 1, "Conflicting stale update must be rejected");
  assert.ok((rejected[0] as PromiseRejectedResult).reason instanceof TransactionConflictError);
  assert.equal(db.peek("orders/ORD-1001")?.statusVersion, 2);

  // Ensure a closed/delivered order cannot be regressed back to preparing
  db.seed("orders/ORD-1002", { id: "ORD-1002", status: "delivered", statusVersion: 3, total: 90 });
  await assert.rejects(
    () =>
      updateOrderStatusTransactional({
        db,
        orderId: "ORD-1002",
        nextStatus: "preparing",
        expectedVersion: 3,
      }),
    (err: any) => err?.code === "INVALID_ORDER_TRANSITION"
  );
});

test("3. Repeated order submission with same Idempotency-Key creates only one order", async () => {
  const db = new FakeTransactionalFirestore();

  const [first, second, third] = await Promise.all([
    createOrderWithCounterAndIdempotency({
      db,
      tenantKey: "tenant-b",
      idempotencyKey: "client_double_click_key_1",
      buildOrder: (orderId) => ({ id: orderId, total: 75, status: "pending" }),
    }),
    createOrderWithCounterAndIdempotency({
      db,
      tenantKey: "tenant-b",
      idempotencyKey: "client_double_click_key_1",
      buildOrder: (orderId) => ({ id: orderId, total: 75, status: "pending" }),
    }),
    createOrderWithCounterAndIdempotency({
      db,
      tenantKey: "tenant-b",
      idempotencyKey: "client_double_click_key_1",
      buildOrder: (orderId) => ({ id: orderId, total: 75, status: "pending" }),
    }),
  ]);

  assert.equal(db.countByPrefix("orders/"), 1);
  assert.equal(first.orderId, second.orderId);
  assert.equal(second.orderId, third.orderId);
  const duplicates = [first, second, third].filter((r) => r.duplicate).length;
  assert.equal(duplicates, 2);
});

test("4. Concurrent coupon redemption strictly enforces maxUses=1 and prevents duplicate discount", async () => {
  const db = new FakeTransactionalFirestore();
  db.seed("coupons/tenant-a_SAVE50", {
    tenantKey: "tenant-a",
    code: "SAVE50",
    active: true,
    discountType: "fixed",
    value: 50,
    maxUses: 1,
    usedCount: 0,
    minOrderAmount: 100,
  });

  const results = await Promise.allSettled([
    redeemCouponTransactional({ db, tenantKey: "tenant-a", couponCode: "SAVE50", orderId: "ORD-1", orderSubtotal: 200 }),
    redeemCouponTransactional({ db, tenantKey: "tenant-a", couponCode: "SAVE50", orderId: "ORD-2", orderSubtotal: 200 }),
  ]);

  const ok = results.filter((r) => r.status === "fulfilled");
  const fail = results.filter((r) => r.status === "rejected");
  assert.equal(ok.length, 1);
  assert.equal(fail.length, 1);
  assert.equal((fail[0] as PromiseRejectedResult).reason.code, "COUPON_LIMIT_REACHED");
  assert.equal(db.peek("coupons/tenant-a_SAVE50")?.usedCount, 1);

  // Re-applying the same coupon on the winning order is idempotent (no second increment)
  const winningOrderId = (ok[0] as PromiseFulfilledResult<any>).value.finalTotal === 150 ? "ORD-1" : "ORD-2";
  const replay = await redeemCouponTransactional({
    db,
    tenantKey: "tenant-a",
    couponCode: "SAVE50",
    orderId: winningOrderId,
    orderSubtotal: 200,
  });
  assert.equal(replay.alreadyAppliedToOrder, true);
  assert.equal(db.peek("coupons/tenant-a_SAVE50")?.usedCount, 1);
});

test("5. Disconnect / mid-request error releases in-memory idempotency claim cleanly", () => {
  const store = new InMemoryIdempotencyStore();
  const claim = store.claim("phone_t1", "idem_disconnect_1");
  assert.equal(claim.duplicate, false);

  // Concurrent duplicate while still in flight gets 409 conflict
  assert.throws(() => store.claim("phone_t1", "idem_disconnect_1"), IdempotencyConflictError);

  // Release after network failure so client can retry safely
  store.release("phone_t1", "idem_disconnect_1");
  const retryClaim = store.claim("phone_t1", "idem_disconnect_1");
  assert.equal(retryClaim.duplicate, false);
});

test("6. Retry after transient conflict succeeds cleanly with the same Idempotency-Key", async () => {
  const db = new FakeTransactionalFirestore();
  db.injectTransientConflictOnce = true;

  const res = await createOrderWithCounterAndIdempotency({
    db,
    tenantKey: "tenant-retry",
    idempotencyKey: "retry_key_after_drop",
    buildOrder: (orderId) => ({ id: orderId, total: 120, status: "pending" }),
  });

  assert.equal(res.orderNumber, 1001);
  assert.ok(db.transactionRetries >= 1);

  const retryRes = await createOrderWithCounterAndIdempotency({
    db,
    tenantKey: "tenant-retry",
    idempotencyKey: "retry_key_after_drop",
    buildOrder: (orderId) => ({ id: orderId, total: 120, status: "pending" }),
  });
  assert.equal(retryRes.duplicate, true);
  assert.equal(retryRes.orderId, res.orderId);
  assert.equal(db.countByPrefix("orders/"), 1);
});

test("7. Firestore failure mid-transaction rolls back atomically with zero partial state", async () => {
  const db = new FakeTransactionalFirestore();
  db.failAfterWrites = true;

  await assert.rejects(
    () =>
      createOrderWithCounterAndIdempotency({
        db,
        tenantKey: "tenant-fail",
        idempotencyKey: "idem_fail_rollback",
        buildOrder: (orderId) => ({ id: orderId, total: 99, status: "pending" }),
      }),
    /FIRESTORE_UNAVAILABLE_MID_TRANSACTION/
  );

  assert.equal(db.countByPrefix("orders/"), 0);
  assert.equal(db.countByPrefix("order_counters/"), 0);
  assert.equal(db.countByPrefix("idempotency_keys/"), 0);
});

test("8. Cross-tenant isolation holds for order counters, idempotency, and coupons", async () => {
  const db = new FakeTransactionalFirestore();
  db.seed("coupons/tenant_1_VIP", {
    tenantKey: "tenant_1",
    active: true,
    discountType: "percent",
    value: 20,
    maxUses: 5,
    usedCount: 0,
  });

  // Same idempotency key in two different tenants creates isolated orders
  const o1 = await createOrderWithCounterAndIdempotency({
    db,
    tenantKey: "tenant_1",
    idempotencyKey: "shared_client_key_001",
    orderPrefix: "T1",
    buildOrder: (id) => ({ id, tenant: "tenant_1", total: 50, status: "pending" }),
  });
  const o2 = await createOrderWithCounterAndIdempotency({
    db,
    tenantKey: "tenant_2",
    idempotencyKey: "shared_client_key_001",
    orderPrefix: "T2",
    buildOrder: (id) => ({ id, tenant: "tenant_2", total: 80, status: "pending" }),
  });
  assert.equal(o1.duplicate, false);
  assert.equal(o2.duplicate, false);
  assert.equal(o1.orderId, "T1-1001");
  assert.equal(o2.orderId, "T2-1001");

  // Tenant 2 cannot redeem Tenant 1's coupon
  await assert.rejects(
    () =>
      redeemCouponTransactional({
        db,
        tenantKey: "tenant_2",
        couponCode: "VIP",
        orderId: o2.orderId,
        orderSubtotal: 80,
      }),
    (err: any) => err?.code === "COUPON_NOT_FOUND"
  );
});

test("9. Prevents duplicate subscription renewals, duplicate balance deductions, and WebAuthn replay", async () => {
  const db = new FakeTransactionalFirestore();
  db.seed("tenants/101", { id: 101, balance: 100, expiry: "2026-12-31" });

  // Concurrent duplicate payment webhooks extend ONLY ONCE
  const [sub1, sub2] = await Promise.all([
    applySubscriptionUpdateTransactional({
      db,
      tenantDocId: "101",
      idempotencyKey: "TXN_PAYMENT_999",
      daysToAdd: 30,
      plan: "monthly",
      paymentId: "TXN_PAYMENT_999",
      source: "printshop_webhook",
    }),
    applySubscriptionUpdateTransactional({
      db,
      tenantDocId: "101",
      idempotencyKey: "TXN_PAYMENT_999",
      daysToAdd: 30,
      plan: "monthly",
      paymentId: "TXN_PAYMENT_999",
      source: "printshop_webhook",
    }),
  ]);
  assert.equal(sub1.newExpiryDate, sub2.newExpiryDate);
  assert.equal([sub1, sub2].filter((s) => s.duplicate).length, 1);

  // Concurrent duplicate balance deductions deduct ONLY ONCE & reject overdraft
  const [b1, b2] = await Promise.all([
    adjustBalanceTransactional({
      db,
      tenantDocId: "101",
      deltaAmount: -60,
      idempotencyKey: "deduct_order_55",
      reason: "addon purchase",
    }),
    adjustBalanceTransactional({
      db,
      tenantDocId: "101",
      deltaAmount: -60,
      idempotencyKey: "deduct_order_55",
      reason: "addon purchase",
    }),
  ]);
  assert.equal(db.peek("tenants/101")?.balance, 40);
  assert.equal([b1, b2].filter((b) => b.duplicate).length, 1);

  await assert.rejects(
    () =>
      adjustBalanceTransactional({
        db,
        tenantDocId: "101",
        deltaAmount: -50,
        idempotencyKey: "overdraft_attempt_1",
        reason: "exceeds balance",
      }),
    (err: any) => err?.code === "INSUFFICIENT_BALANCE"
  );
  assert.equal(db.peek("tenants/101")?.balance, 40);

  // WebAuthn single-use challenge & monotonic counter protection
  db.seed("webauthn_challenges/chal_abc", { challenge: "xyz", type: "authenticate" });
  const [c1, c2] = await Promise.all([
    consumeWebAuthnChallengeTransactional(db, "webauthn_challenges", "chal_abc"),
    consumeWebAuthnChallengeTransactional(db, "webauthn_challenges", "chal_abc"),
  ]);
  assert.equal([c1, c2].filter(Boolean).length, 1);

  db.seed("webauthn_credentials/cred_1", { counter: 5 });
  const [u1, u2] = await Promise.allSettled([
    updateWebAuthnCounterTransactional(db, "webauthn_credentials", "cred_1", 6, 5),
    updateWebAuthnCounterTransactional(db, "webauthn_credentials", "cred_1", 6, 5),
  ]);
  assert.equal([u1, u2].filter((x) => x.status === "fulfilled").length, 1);
  assert.equal([u1, u2].filter((x) => x.status === "rejected").length, 1);
  assert.equal(db.peek("webauthn_credentials/cred_1")?.counter, 6);
});

test("10. Rate limiter & structured log PII redaction behave properly", () => {
  const rl = new FixedWindowRateLimiter({ windowMs: 60_000 });
  assert.equal(rl.check("auth:1.2.3.4", 2, 1000).allowed, true);
  assert.equal(rl.check("auth:1.2.3.4", 2, 1500).allowed, true);
  const blocked = rl.check("auth:1.2.3.4", 2, 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  const redacted = redactSensitiveData({
    password: "super-secret-password",
    authorization: "Bearer eyJhbGciOi...",
    customerEmail: "owner@example.com",
    customerPhone: "+905551234567",
    deliveryAddress: "Street 12, Istanbul",
    note: "normal text",
  }) as Record<string, any>;

  assert.equal(redacted.password, "[REDACTED]");
  assert.equal(redacted.authorization, "[REDACTED]");
  assert.equal(redacted.customerEmail, "ow***@example.com");
  assert.equal(redacted.customerPhone, "***4567");
  assert.equal(redacted.deliveryAddress, "[REDACTED_ADDRESS]");
  assert.equal(redacted.note, "normal text");
});
