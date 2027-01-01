import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import test from "node:test";
import express from "express";
import {
  createStaffLoginHandler,
  hashStaffPassword,
  verifyStaffPassword,
  type StaffAuthRecord,
  type StaffRestaurantContext,
} from "../server/staffAuth";
import {
  calculateAuthoritativeOrderTotal,
  createPublicBookingHandler,
  createPublicOrderHandler,
  createPublicWaiterCallHandler,
  matchCatalogItemAndPrice,
  type PublicRestaurantContext,
} from "../server/publicOrders";
import { FixedWindowRateLimiter } from "../server/rateLimiter";
import { PinAttemptTracker } from "../server/pinAuth";
import type { TransactionalDb, TxDocRef, TxHandle } from "../server/transactions";

class FakeAdminFirestore implements TransactionalDb {
  private readonly docs = new Map<string, { data: any; version: number }>();

  seed(path: string, data: any): void {
    this.docs.set(path, { data: structuredClone(data), version: 1 });
  }

  peek(path: string): any | undefined {
    const entry = this.docs.get(path);
    return entry ? structuredClone(entry.data) : undefined;
  }

  collection(name: string) {
    const self = this;
    return {
      doc: (id: string): TxDocRef & { set: (data: any, opts?: { merge?: boolean }) => Promise<void>; get: () => Promise<any> } => {
        const docPath = `${name}/${id}`;
        return {
          id,
          path: docPath,
          set: async (data: any, opts?: { merge?: boolean }) => {
            const existing = self.docs.get(docPath);
            self.docs.set(docPath, {
              data: opts?.merge && existing
                ? { ...structuredClone(existing.data), ...structuredClone(data) }
                : structuredClone(data),
              version: (existing?.version ?? 0) + 1,
            });
          },
          get: async () => {
            const existing = self.docs.get(docPath);
            return {
              exists: Boolean(existing),
              id,
              data: () => (existing ? structuredClone(existing.data) : undefined),
            };
          },
        };
      },
    };
  }

  async runTransaction<T>(fn: (tx: TxHandle) => Promise<T>): Promise<T> {
    const reads = new Map<string, number>();
    const writes: Array<{ path: string; op: "set" | "update" | "delete"; data?: any; merge?: boolean }> = [];
    const tx: TxHandle = {
      get: async (ref: TxDocRef) => {
        const current = this.docs.get(ref.path);
        reads.set(ref.path, current ? current.version : 0);
        return {
          exists: Boolean(current),
          id: ref.id,
          data: () => (current ? structuredClone(current.data) : undefined),
        };
      },
      set: (ref: TxDocRef, data: any, options?: { merge?: boolean }) => {
        writes.push({ path: ref.path, op: "set", data: structuredClone(data), merge: options?.merge });
      },
      update: (ref: TxDocRef, data: Record<string, any>) => {
        writes.push({ path: ref.path, op: "update", data: structuredClone(data) });
      },
      delete: (ref: TxDocRef) => {
        writes.push({ path: ref.path, op: "delete" });
      },
    };

    const res = await fn(tx);
    for (const w of writes) {
      const existing = this.docs.get(w.path);
      const nextVersion = (existing?.version ?? 0) + 1;
      if (w.op === "delete") {
        this.docs.delete(w.path);
      } else if (w.op === "set") {
        this.docs.set(w.path, {
          data: w.merge && existing
            ? { ...structuredClone(existing.data), ...structuredClone(w.data) }
            : structuredClone(w.data),
          version: nextVersion,
        });
      } else if (w.op === "update") {
        if (!existing) throw new Error(`Missing doc ${w.path}`);
        this.docs.set(w.path, {
          data: { ...structuredClone(existing.data), ...structuredClone(w.data) },
          version: nextVersion,
        });
      }
    }
    return res;
  }
}

async function startTestServer(setup: (app: express.Express) => void) {
  const app = express();
  app.use(express.json());
  setup(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test("STAFF-1: hashStaffPassword & verifyStaffPassword use scrypt with timing-safe verification and forbid empty strings", () => {
  assert.throws(() => hashStaffPassword(""), /EMPTY_PASSWORD_FORBIDDEN/);
  assert.throws(() => hashStaffPassword("   "), /EMPTY_PASSWORD_FORBIDDEN/);

  const hashA = hashStaffPassword("S3cur3!Pass");
  const hashB = hashStaffPassword("S3cur3!Pass");
  assert.ok(hashA.startsWith("scrypt$"));
  assert.notEqual(hashA, hashB, "Random per-password salt must make hashes unique");

  assert.equal(verifyStaffPassword("S3cur3!Pass", hashA), true);
  assert.equal(verifyStaffPassword("wrong-pass", hashA), false);
  assert.equal(verifyStaffPassword("", hashA), false);
  assert.equal(verifyStaffPassword("S3cur3!Pass", "plaintext_or_invalid"), false);
});

test("STAFF-2: /api/staff/login rejects empty credentials, verifies scrypt password, mints { role, restaurantId } custom token, and enforces rate limit/lockout", async () => {
  const cashierHash = hashStaffPassword("Cashier#2026");
  const mintedTokens: Array<{ uid: string; claims: Record<string, any> }> = [];
  const staffRecords: StaffAuthRecord[] = [
    {
      id: "st_cashier_1",
      name: "سالم الكاشير",
      username: "salem",
      role: "cashier",
      active: true,
      passwordHash: cashierHash,
      restaurantId: "42",
      tenantSlug: "shawarma-king",
      ownerUid: "owner-uid-42",
    },
    {
      id: "st_inactive",
      name: "موقوف",
      username: "disabled_user",
      role: "waiter",
      active: false,
      passwordHash: hashStaffPassword("Waiter#999"),
      restaurantId: "42",
    },
  ];
  const ctx: StaffRestaurantContext = {
    exists: true,
    restaurantId: "42",
    tenantSlug: "shawarma-king",
    ownerUid: "owner-uid-42",
    isDisabled: false,
  };

  const srv = await startTestServer((app) => {
    app.post(
      "/api/staff/login",
      createStaffLoginHandler({
        isAdminReady: () => true,
        createCustomToken: async (uid, claims) => {
          mintedTokens.push({ uid, claims });
          return `tok_${uid}`;
        },
        lookupRestaurantContext: async ({ restaurantId, slug }) =>
          restaurantId === "42" || slug === "shawarma-king" ? ctx : null,
        lookupStaffUsers: async () => staffRecords,
        attemptTracker: new PinAttemptTracker({ maxFailures: 5, lockoutMs: 60_000 }),
        ipRateLimiter: new FixedWindowRateLimiter({ windowMs: 60_000 }),
        pairRateLimiter: new FixedWindowRateLimiter({ windowMs: 60_000 }),
      })
    );
  });

  try {
    // 1. Empty password strictly forbidden (400)
    const emptyRes = await fetch(`${srv.baseUrl}/api/staff/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: "shawarma-king", username: "salem", password: "" }),
    });
    assert.equal(emptyRes.status, 400);
    assert.equal((await emptyRes.json()).code, "EMPTY_CREDENTIALS");

    // 2. Inactive employee rejected (403)
    const disabledRes = await fetch(`${srv.baseUrl}/api/staff/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: "shawarma-king", username: "disabled_user", password: "Waiter#999" }),
    });
    assert.equal(disabledRes.status, 403);

    // 3. Valid scrypt staff login succeeds & mints { role, restaurantId } claims
    const okRes = await fetch(`${srv.baseUrl}/api/staff/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: "shawarma-king", username: "salem", password: "Cashier#2026" }),
    });
    const okJson = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okJson.success, true);
    assert.equal(okJson.role, "cashier");
    assert.equal(okJson.restaurantId, "42");
    assert.equal(mintedTokens.length, 1);
    assert.equal(mintedTokens[0].claims.role, "cashier");
    assert.equal(mintedTokens[0].claims.restaurantId, "42");
    assert.equal(mintedTokens[0].claims.staffAuth, true);

    // 4. 5 consecutive wrong passwords trigger 429 lockout
    for (let i = 0; i < 4; i++) {
      const badRes = await fetch(`${srv.baseUrl}/api/staff/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "shawarma-king", username: "salem", password: "wrong" }),
      });
      assert.equal(badRes.status, 401);
    }
    const lockedRes = await fetch(`${srv.baseUrl}/api/staff/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: "shawarma-king", username: "salem", password: "wrong" }),
    });
    assert.equal(lockedRes.status, 429);
    assert.equal((await lockedRes.json()).code, "STAFF_LOGIN_LOCKED");
  } finally {
    await srv.close();
  }
});

test("PUBLIC-1: /api/public/orders derives ownerUid from restaurantId, ignores client forged price/total, enforces stock & rate limit", async () => {
  const adminDb = new FakeAdminFirestore();
  const ctx: PublicRestaurantContext = {
    exists: true,
    restaurantId: "77",
    slug: "albaik-demo",
    ownerUid: "real-owner-uid-77",
    isDisabled: false,
    siteSettings: {
      enableTax: true,
      taxPercentage: 10,
      enableDeliveryFee: true,
      deliveryFee: 25,
    },
  };
  const catalog = [
    { id: 101, name: "وجبة برجر", price: 150, category: "burgers", status: "available" },
    { id: 102, name: "عصير طازج", price: 50, category: "drinks", status: "out_of_stock" },
  ];

  // Authoritative unit test check
  const matched = matchCatalogItemAndPrice(catalog, [{ itemId: 101, name: "وجبة برجر", qty: 2, price: 0.01 }]);
  assert.equal(matched.ok, true);
  if (matched.ok) {
    assert.equal(matched.subtotal, 300);
    assert.equal(calculateAuthoritativeOrderTotal(matched.subtotal, true, ctx.siteSettings), 300 + 30 + 25);
  }

  const srv = await startTestServer((app) => {
    app.post(
      "/api/public/orders",
      createPublicOrderHandler({
        getAdminDb: () => adminDb,
        resolveRestaurantContext: async ({ restaurantId, slug }) =>
          restaurantId === "77" || slug === "albaik-demo" ? ctx : null,
        loadMenuCatalog: async () => catalog,
        ipRateLimiter: new FixedWindowRateLimiter({ windowMs: 60_000 }),
      })
    );
    app.post(
      "/api/public/waiter-calls",
      createPublicWaiterCallHandler({
        getAdminDb: () => adminDb,
        resolveRestaurantContext: async ({ restaurantId, slug }) =>
          restaurantId === "77" || slug === "albaik-demo" ? ctx : null,
        ipRateLimiter: new FixedWindowRateLimiter({ windowMs: 60_000 }),
      })
    );
    app.post(
      "/api/public/bookings",
      createPublicBookingHandler({
        getAdminDb: () => adminDb,
        resolveRestaurantContext: async ({ restaurantId, slug }) =>
          restaurantId === "77" || slug === "albaik-demo" ? ctx : null,
        ipRateLimiter: new FixedWindowRateLimiter({ windowMs: 60_000 }),
      })
    );
  });

  try {
    // Attacker sends forged ownerUid, delivered status, and total=1 TL
    const orderRes = await fetch(`${srv.baseUrl}/api/public/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: "albaik-demo",
        ownerUid: "attacker-uid",
        status: "delivered",
        total: 1,
        table: "توصيل",
        orderType: "توصيل",
        items: [{ itemId: 101, name: "وجبة برجر", qty: 2, price: 0.5 }],
        idempotencyKey: "pub_order_test_1",
      }),
    });
    const orderJson = await orderRes.json();
    assert.equal(orderRes.status, 201);
    assert.equal(orderJson.success, true);
    // Derived ownerUid from DB, forced non-delivered status, authoritative DB total (300 + 10% tax + 25 delivery = 355)
    assert.equal(orderJson.order.ownerUid, "real-owner-uid-77");
    assert.equal(orderJson.order.restaurantId, "77");
    assert.equal(orderJson.order.status, "preparing");
    assert.equal(orderJson.order.total, 355);
    assert.equal(orderJson.order.items[0].price, 150);

    // Out-of-stock item rejected (400)
    const oosRes = await fetch(`${srv.baseUrl}/api/public/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: "77",
        items: [{ itemId: 102, name: "عصير طازج", qty: 1 }],
      }),
    });
    assert.equal(oosRes.status, 400);
    assert.equal((await oosRes.json()).code, "ITEM_UNAVAILABLE");

    // Waiter call stamps server-derived ownerUid & restaurantId
    const wcRes = await fetch(`${srv.baseUrl}/api/public/waiter-calls`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: "albaik-demo", ownerUid: "spoofed", table: "طاولة 5", reason: "طلب الفاتورة" }),
    });
    const wcJson = await wcRes.json();
    assert.equal(wcRes.status, 201);
    assert.equal(wcJson.waiterCall.ownerUid, "real-owner-uid-77");
    assert.equal(wcJson.waiterCall.restaurantId, "77");

    // Booking stamps server-derived ownerUid & pending status
    const bkRes = await fetch(`${srv.baseUrl}/api/public/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: "77",
        customerName: "أحمد",
        customerPhone: "+905551112233",
        date: "2026-06-01",
        time: "20:00",
        guestCount: 4,
      }),
    });
    const bkJson = await bkRes.json();
    assert.equal(bkRes.status, 201);
    assert.equal(bkJson.booking.ownerUid, "real-owner-uid-77");
    assert.equal(bkJson.booking.restaurantId, "77");
    assert.equal(bkJson.booking.status, "pending");
  } finally {
    await srv.close();
  }
});

test("SECURITY-STATIC: Hardcoded default staff passwords are removed and firestore.rules enforces ownsRestaurant & staff claims", () => {
  const appSrc = fs.readFileSync("src/App.tsx", "utf-8");
  const initialDataSrc = fs.readFileSync("src/data/initialData.ts", "utf-8");
  const defaultStaffSrc = fs.readFileSync("src/utils/defaultStaff.ts", "utf-8");
  const quickAccessSrc = fs.readFileSync("src/components/QuickAccessLogin.tsx", "utf-8");
  const rulesSrc = fs.readFileSync("firestore.rules", "utf-8");

  assert.equal(appSrc.includes("initialStaffUsers"), false);
  assert.equal(/password\s*:\s*['"]1234?['"]/.test(initialDataSrc), false);
  assert.equal(/pin\s*:\s*['"]1234?['"]/.test(defaultStaffSrc), false);
  assert.ok(quickAccessSrc.includes("/api/staff/login"));
  assert.ok(rulesSrc.includes("function ownsRestaurant(rid)"));
  assert.ok(rulesSrc.includes("ownsRestaurant(request.resource.data.restaurantId)"));
  assert.ok(rulesSrc.includes("function isStaffForRestaurant(rid)"));
});
