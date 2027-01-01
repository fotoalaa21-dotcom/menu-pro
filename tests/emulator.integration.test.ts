/**
 * REAL Firebase Firestore Emulator Integration Test Suite.
 * Runs exclusively against FIRESTORE_EMULATOR_HOST (never touches production).
 * Tests:
 *  1. Real Admin SDK runTransaction() concurrency, sequential numbering & idempotency
 *  2. Multi-instance Express HTTP deduplication sharing the real Firestore Emulator
 *  3. Real coupon maxUses=1 contention, subscription idempotency, balance protection & WebAuthn replay
 *  4. Real Firestore Security Rules evaluation for QR Menu, POS, KDS, Waiter, Driver, Tenant isolation & Super Admin
 */
import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";
import express from "express";
import { initializeApp as initAdmin, deleteApp as deleteAdmin, getApps } from "firebase-admin/app";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import {
  createOrderWithCounterAndIdempotency,
  updateOrderStatusTransactional,
  redeemCouponTransactional,
  applySubscriptionUpdateTransactional,
  adjustBalanceTransactional,
  consumeWebAuthnChallengeTransactional,
  updateWebAuthnCounterTransactional,
  type TransactionalDb,
} from "../server/transactions";
import { extractIdempotencyKey, buildPhoneOrderFingerprint } from "../server/idempotency";

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT_ID = "demo-menu-pro-test";
const DB_ID = "ai-studio-30776438-8471-42a7-9bad-50d61465027f";

if (!EMULATOR_HOST) {
  throw new Error("FIRESTORE_EMULATOR_HOST is not set. Run via: firebase emulators:exec --only firestore ...");
}

// Clear any stale emulator state helper
async function clearEmulatorDb(databaseId = "(default)"): Promise<void> {
  const url = `http://${EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/${databaseId}/documents`;
  await fetch(url, { method: "DELETE" });
}

// Helper: execute real Firestore REST API request with synthetic JWT token so real firestore.rules are enforced!
function makeUnsignedEmulatorJwt(payload: Record<string, any>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    auth_time: Math.floor(Date.now() / 1000),
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...payload,
  })).toString("base64url");
  return `${header}.${body}.`;
}

function toFirestoreValue(v: any): any {
  if (v === null) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFirestoreValue) } };
  if (typeof v === "object") {
    const fields: Record<string, any> = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFirestoreValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function toFirestoreFields(obj: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return fields;
}

async function restWrite(
  method: "POST" | "PATCH" | "GET" | "DELETE",
  docPath: string,
  bodyObj: Record<string, any> | null,
  token?: string,
  updateMask?: string[],
  databaseId = DB_ID
): Promise<{ status: number; json: any }> {
  const maskQuery = updateMask && updateMask.length > 0
    ? `?${updateMask.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join("&")}`
    : "";
  const url = `http://${EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/${databaseId}/documents/${docPath}${maskQuery}`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(url, {
    method,
    headers,
    body: bodyObj ? JSON.stringify({ fields: toFirestoreFields(bodyObj) }) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

test("EMU-1: Real Admin SDK runTransaction concurrency, sequential numbering, coupons, subscriptions, balance & WebAuthn", async () => {
  const appName = "emu-admin-test";
  const existing = getApps().find((a) => a.name === appName);
  const adminApp = existing || initAdmin({ projectId: PROJECT_ID }, appName);
  const db = getAdminFirestore(adminApp, DB_ID);
  const txDb = db as unknown as TransactionalDb;

  try {
    await clearEmulatorDb(DB_ID);

    // 1. Concurrent order creation yields strictly unique sequential numbers
    const [o1, o2, o3] = await Promise.all([
      createOrderWithCounterAndIdempotency({
        db: txDb,
        tenantKey: "emu-t1",
        idempotencyKey: "emu_ord_k1",
        orderPrefix: "ORD-EMU",
        buildOrder: (id, num) => ({ id, orderNumber: num, total: 100, status: "preparing", items: [{ name: "Burger", qty: 1 }] }),
      }),
      createOrderWithCounterAndIdempotency({
        db: txDb,
        tenantKey: "emu-t1",
        idempotencyKey: "emu_ord_k2",
        orderPrefix: "ORD-EMU",
        buildOrder: (id, num) => ({ id, orderNumber: num, total: 200, status: "preparing", items: [{ name: "Pizza", qty: 1 }] }),
      }),
      createOrderWithCounterAndIdempotency({
        db: txDb,
        tenantKey: "emu-t1",
        idempotencyKey: "emu_ord_k3",
        orderPrefix: "ORD-EMU",
        buildOrder: (id, num) => ({ id, orderNumber: num, total: 300, status: "preparing", items: [{ name: "Kebab", qty: 1 }] }),
      }),
    ]);
    assert.deepEqual([o1.order.orderNumber, o2.order.orderNumber, o3.order.orderNumber].sort((a, b) => a - b), [1001, 1002, 1003]);
    assert.equal(new Set([o1.orderId, o2.orderId, o3.orderId]).size, 3);

    // 2. Duplicate idempotencyKey returns duplicate: true with original orderId
    const o1Dup = await createOrderWithCounterAndIdempotency({
      db: txDb,
      tenantKey: "emu-t1",
      idempotencyKey: "emu_ord_k1",
      orderPrefix: "ORD-EMU",
      buildOrder: (id, num) => ({ id, orderNumber: num, total: 100, status: "preparing", items: [{ name: "Burger", qty: 1 }] }),
    });
    assert.equal(o1Dup.duplicate, true);
    assert.equal(o1Dup.orderId, o1.orderId);

    // 3. Concurrent status transitions respect terminal state
    await updateOrderStatusTransactional({ db: txDb, orderId: o1.orderId, nextStatus: "delivered" });
    await assert.rejects(() =>
      updateOrderStatusTransactional({ db: txDb, orderId: o1.orderId, nextStatus: "preparing" })
    );

    // 4. Coupon maxUses=1 contention strictly allows ONLY 1 redemption
    await db.collection("coupons").doc("emu-t1_SAVE10").set({
      tenantKey: "emu-t1",
      code: "SAVE10",
      active: true,
      maxUses: 1,
      usedCount: 0,
      value: 10,
      discountType: "fixed",
    });
    const couponResults = await Promise.allSettled([
      redeemCouponTransactional({ db: txDb, tenantKey: "emu-t1", couponCode: "SAVE10", orderId: o2.orderId, orderSubtotal: 200 }),
      redeemCouponTransactional({ db: txDb, tenantKey: "emu-t1", couponCode: "SAVE10", orderId: o3.orderId, orderSubtotal: 300 }),
    ]);
    assert.equal(couponResults.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(couponResults.filter((r) => r.status === "rejected").length, 1);

    // 5. Subscription duplicate renewal extends ONCE + Balance atomic deduction prevents double-spend
    await db.collection("tenants").doc("emu-t1").set({ id: "emu-t1", expiry: "2027-01-01", plan: "monthly", balance: 100 });
    const [sub1, sub2] = await Promise.all([
      applySubscriptionUpdateTransactional({
        db: txDb,
        tenantDocId: "emu-t1",
        idempotencyKey: "sub_txn_001",
        daysToAdd: 30,
        plan: "monthly",
        paymentId: "PAY-EMU-1",
        source: "printshop_checkout",
      }),
      applySubscriptionUpdateTransactional({
        db: txDb,
        tenantDocId: "emu-t1",
        idempotencyKey: "sub_txn_001",
        daysToAdd: 30,
        plan: "monthly",
        paymentId: "PAY-EMU-1",
        source: "printshop_checkout",
      }),
    ]);
    assert.equal([sub1.duplicate, sub2.duplicate].filter(Boolean).length, 1);
    assert.equal(sub1.newExpiryDate, "2027-01-31");
    assert.equal(sub2.newExpiryDate, "2027-01-31");

    // 6. Balance atomic deduction prevents double-spend & negative balance
    const balResults = await Promise.allSettled([
      adjustBalanceTransactional({ db: txDb, tenantDocId: "emu-t1", deltaAmount: -80, idempotencyKey: "bal_op_1", reason: "purchase" }),
      adjustBalanceTransactional({ db: txDb, tenantDocId: "emu-t1", deltaAmount: -80, idempotencyKey: "bal_op_2", reason: "purchase" }),
    ]);
    assert.equal(balResults.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(balResults.filter((r) => r.status === "rejected").length, 1);
    assert.equal((await db.collection("tenants").doc("emu-t1").get()).data()?.balance, 20);

    // 7. WebAuthn challenge single-use & counter replay prevention
    await db.collection("webauthn_challenges").doc("ch-1").set({
      challenge: "abc",
      type: "authentication",
      expiresAt: Date.now() + 60_000,
    });
    const [ch1, ch2] = await Promise.all([
      consumeWebAuthnChallengeTransactional(txDb, "webauthn_challenges", "ch-1"),
      consumeWebAuthnChallengeTransactional(txDb, "webauthn_challenges", "ch-1"),
    ]);
    assert.equal([ch1, ch2].filter(Boolean).length, 1);

    await db.collection("webauthn_credentials").doc("cred-1").set({ counter: 5, uid: "u1" });
    await updateWebAuthnCounterTransactional(txDb, "webauthn_credentials", "cred-1", 6, 5);
    await assert.rejects(() =>
      updateWebAuthnCounterTransactional(txDb, "webauthn_credentials", "cred-1", 5, 6)
    );
  } finally {
    await deleteAdmin(adminApp);
  }
});

test("EMU-2: Two independent Express instances sharing REAL Firestore Emulator deduplicate cross-instance calls", async () => {
  const appName = "emu-multi-inst";
  const existing = getApps().find((a) => a.name === appName);
  const adminApp = existing || initAdmin({ projectId: PROJECT_ID }, appName);
  const db = getAdminFirestore(adminApp, DB_ID) as unknown as TransactionalDb;

  const buildApp = () => {
    const app = express();
    app.use(express.json());
    app.post("/api/v1/saas/phone-order", async (req, res) => {
      const { restaurantId, customerPhone, items, totalAmountTL } = req.body;
      const idemKey =
        extractIdempotencyKey(req, req.body?.idempotencyKey) ||
        buildPhoneOrderFingerprint({ restaurantId, customerPhone, items, totalAmountTL });
      const result = await createOrderWithCounterAndIdempotency({
        db,
        tenantKey: String(restaurantId),
        idempotencyKey: idemKey,
        orderPrefix: "ORD-TEL",
        buildOrder: (orderId, orderNumber) => ({
          id: orderId,
          orderNumber,
          restaurantId,
          customerPhone,
          items,
          total: totalAmountTL,
          status: "pending",
        }),
      });
      res.json({ success: true, duplicate: result.duplicate, orderId: result.orderId, orderNumber: result.order.orderNumber });
    });
    return app;
  };

  const s1 = http.createServer(buildApp());
  const s2 = http.createServer(buildApp());
  await Promise.all([
    new Promise<void>((r) => s1.listen(0, "127.0.0.1", r)),
    new Promise<void>((r) => s2.listen(0, "127.0.0.1", r)),
  ]);
  const p1 = (s1.address() as any).port;
  const p2 = (s2.address() as any).port;

  try {
    const payload = {
      restaurantId: "emu-multi",
      customerPhone: "+905559998877",
      items: [{ name: "Mixed Grill", qty: 1, price: 350 }],
      totalAmountTL: 350,
      idempotencyKey: "emu_multi_same_key",
    };
    const [r1, r2] = await Promise.all([
      fetch(`http://127.0.0.1:${p1}/api/v1/saas/phone-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then((r) => r.json()),
      fetch(`http://127.0.0.1:${p2}/api/v1/saas/phone-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then((r) => r.json()),
    ]);
    assert.equal(r1.orderId, r2.orderId);
    assert.equal([r1.duplicate, r2.duplicate].filter(Boolean).length, 1);
  } finally {
    await new Promise<void>((r) => s1.close(() => r()));
    await new Promise<void>((r) => s2.close(() => r()));
    await deleteAdmin(adminApp);
  }
});

test("EMU-3: Real firestore.rules enforcement on QR, POS, Waiter, Driver, Tenant isolation & Super Admin", async () => {
  await clearEmulatorDb(DB_ID);

  const ownerAToken = makeUnsignedEmulatorJwt({ sub: "ownerA", user_id: "ownerA", email: "ownerA@test.com", email_verified: true });
  const ownerBToken = makeUnsignedEmulatorJwt({ sub: "ownerB", user_id: "ownerB", email: "ownerB@test.com", email_verified: true });
  const superAdminToken = makeUnsignedEmulatorJwt({ sub: "admin1", user_id: "admin1", email: "fotoalaa21@gmail.com", email_verified: true });

  // 1. Anonymous QR customer CAN create a valid pending/preparing order
  const qrOk = await restWrite("PATCH", "orders/ORD-QR-1", {
    id: "ORD-QR-1",
    table: "طاولة 1",
    items: [{ name: "Tea", qty: 1, price: 20 }],
    total: 20,
    status: "preparing",
    statusVersion: 1,
    idempotencyKey: "qr_emu_1",
  });
  assert.equal(qrOk.status, 200, `QR create failed: ${JSON.stringify(qrOk.json)}`);

  // 2. Anonymous QR customer CANNOT create a direct-paid 'delivered' order
  const qrDeliveredBlocked = await restWrite("PATCH", "orders/ORD-QR-2", {
    id: "ORD-QR-2",
    items: [{ name: "Tea", qty: 1, price: 20 }],
    total: 20,
    status: "delivered",
  });
  assert.equal(qrDeliveredBlocked.status, 403);

  // 3. Anonymous QR customer CANNOT spoof ownerUid
  const qrSpoofOwner = await restWrite("PATCH", "orders/ORD-QR-3", {
    id: "ORD-QR-3",
    ownerUid: "ownerA",
    items: [{ name: "Tea", qty: 1, price: 20 }],
    total: 20,
    status: "pending",
  });
  assert.equal(qrSpoofOwner.status, 403);

  // 4. Verified Tenant Owner CAN create direct-paid POS 'delivered' order with posTerminalDetails & own ownerUid
  const posDirectOk = await restWrite("PATCH", "orders/ORD-POS-A1", {
    id: "ORD-POS-A1",
    ownerUid: "ownerA",
    table: "سفري",
    items: [{ name: "Steak", qty: 1, price: 400 }],
    total: 400,
    status: "delivered",
    paymentMethod: "ماكينة كاشير (POS)",
    paymentCategory: "pos_terminal",
    posTerminalDetails: { terminalId: "T01", authCode: "123456" },
    statusVersion: 1,
    idempotencyKey: "pos_emu_1",
  }, ownerAToken);
  assert.equal(posDirectOk.status, 200, `POS direct create failed: ${JSON.stringify(posDirectOk.json)}`);

  // 5. Verified Tenant Owner CAN create active order, append items (Waiter), assign driver, and record COD collection
  const activeOrderOk = await restWrite("PATCH", "orders/ORD-TBL-A1", {
    id: "ORD-TBL-A1",
    ownerUid: "ownerA",
    table: "طاولة 5",
    items: [{ name: "Soup", qty: 1, price: 50 }],
    total: 50,
    status: "preparing",
    statusVersion: 1,
    idempotencyKey: "waiter_emu_1",
  }, ownerAToken);
  assert.equal(activeOrderOk.status, 200);

  const waiterAppendOk = await restWrite(
    "PATCH",
    "orders/ORD-TBL-A1",
    {
      items: [{ name: "Soup", qty: 1, price: 50 }, { name: "Kebab", qty: 1, price: 200 }],
      total: 250,
      status: "preparing",
      statusVersion: 2,
      updatedAt: new Date().toISOString(),
    },
    ownerAToken,
    ["items", "total", "status", "statusVersion", "updatedAt"]
  );
  assert.equal(waiterAppendOk.status, 200, `Waiter append failed: ${JSON.stringify(waiterAppendOk.json)}`);

  const driverUpdateOk = await restWrite(
    "PATCH",
    "orders/ORD-TBL-A1",
    {
      assignedDriver: "Ali",
      driverAssignedAt: new Date().toISOString(),
      status: "delivered",
      deliveredAt: new Date().toISOString(),
      deliveredByDriverName: "Ali",
      paymentCollectedByDriver: true,
      cashierHandoverConfirmed: true,
      statusVersion: 3,
      updatedAt: new Date().toISOString(),
    },
    ownerAToken,
    [
      "assignedDriver", "driverAssignedAt", "status", "deliveredAt",
      "deliveredByDriverName", "paymentCollectedByDriver", "cashierHandoverConfirmed",
      "statusVersion", "updatedAt",
    ]
  );
  assert.equal(driverUpdateOk.status, 200, `Driver update failed: ${JSON.stringify(driverUpdateOk.json)}`);

  // 6. Cross-tenant isolation: Owner B CANNOT read or modify Owner A's order!
  const crossRead = await restWrite("GET", "orders/ORD-TBL-A1", null, ownerBToken);
  assert.equal(crossRead.status, 403);
  const crossWrite = await restWrite(
    "PATCH",
    "orders/ORD-TBL-A1",
    { status: "cancelled" },
    ownerBToken,
    ["status"]
  );
  assert.equal(crossWrite.status, 403);

  // 7. Tenant Owner CANNOT change ownerUid (immutable)
  const hijackOwner = await restWrite(
    "PATCH",
    "orders/ORD-TBL-A1",
    { ownerUid: "ownerB" },
    ownerAToken,
    ["ownerUid"]
  );
  assert.equal(hijackOwner.status, 403);

  // 8. Super Admin CAN read Owner A's order
  const adminRead = await restWrite("GET", "orders/ORD-TBL-A1", null, superAdminToken);
  assert.equal(adminRead.status, 200);
});
