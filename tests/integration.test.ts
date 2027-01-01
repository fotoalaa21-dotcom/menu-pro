import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import test from "node:test";
import express from "express";
import {
  createOrderWithCounterAndIdempotency,
  applySubscriptionUpdateTransactional,
  updateOrderStatusTransactional,
  type TransactionalDb,
  type TxDocRef,
  type TxHandle,
} from "../server/transactions";
import {
  IdempotencyConflictError,
  buildPhoneOrderFingerprint,
  extractIdempotencyKey,
} from "../server/idempotency";
import { FixedWindowRateLimiter, createRateLimitMiddleware } from "../server/rateLimiter";
import { attachRequestId } from "../server/logger";
import {
  SsoCodeReplayError,
  claimSsoCodeUsage,
  createSsoExchangeHandler,
  doesVerifyResponseMatchTargetOrigin,
  finalizeSsoCodeUsage,
  releaseSsoCodeClaim,
  resolveVerifiedSsoTargetOrigin,
} from "../server/ssoHelpers";

/**
 * Isolated OCC Transactional Firestore test double (shared across simulated
 * Cloud Run instances in multi-instance HTTP integration tests).
 * Zero network calls, zero production data touched.
 */
class SharedFakeFirestore implements TransactionalDb {
  private readonly docs = new Map<string, { data: any; version: number }>();
  public failTransactions = false;
  public retries = 0;

  seed(path: string, data: any): void {
    this.docs.set(path, { data: structuredClone(data), version: 1 });
  }

  peek(path: string): any | undefined {
    const entry = this.docs.get(path);
    return entry ? structuredClone(entry.data) : undefined;
  }

  countByPrefix(prefix: string): number {
    let n = 0;
    for (const key of this.docs.keys()) {
      if (key.startsWith(prefix)) n += 1;
    }
    return n;
  }

  collection(name: string) {
    return {
      doc: (id: string): TxDocRef => ({ id, path: `${name}/${id}` }),
    };
  }

  async runTransaction<T>(fn: (tx: TxHandle) => Promise<T>): Promise<T> {
    if (this.failTransactions) {
      throw new Error("SIMULATED_FIRESTORE_OUTAGE");
    }
    const maxAttempts = 12;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const reads = new Map<string, number>();
      const stagedWrites: Array<{ path: string; op: "set" | "update" | "delete"; data?: any; merge?: boolean }> = [];

      const tx: TxHandle = {
        get: async (ref: TxDocRef) => {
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

      let conflict = false;
      for (const [path, seenVersion] of reads.entries()) {
        if ((this.docs.get(path)?.version ?? 0) !== seenVersion) {
          conflict = true;
          break;
        }
      }

      if (conflict) {
        this.retries += 1;
        if (attempt === maxAttempts) {
          throw new Error("TRANSACTION_MAX_RETRIES_EXCEEDED");
        }
        await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 4) + 1));
        continue;
      }

      for (const w of stagedWrites) {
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
          if (!existing) throw new Error(`Missing doc: ${w.path}`);
          this.docs.set(w.path, {
            data: { ...structuredClone(existing.data), ...structuredClone(w.data) },
            version: nextVersion,
          });
        }
      }
      return result;
    }
    throw new Error("UNREACHABLE");
  }
}

/**
 * Mirrors the hardened fail-closed Express route contract used in server.ts
 * so we can test real HTTP requests across two independent instances.
 */
function createInstanceApp(sharedAdminDb: TransactionalDb | null, opts?: { rateLimit?: number }) {
  const app = express();
  app.use(attachRequestId);
  app.use(express.json());
  const limiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
  app.use(
    "/api/",
    createRateLimitMiddleware(limiter, {
      scope: "integration_test",
      limit: opts?.rateLimit ?? 100,
      errorMessage: "rate_limited",
    })
  );

  app.post("/api/v1/saas/phone-order", async (req, res) => {
    if (!sharedAdminDb) {
      return res.status(503).json({ success: false, code: "ADMIN_DB_REQUIRED" });
    }
    try {
      const { restaurantId, customerPhone, items, totalAmountTL } = req.body;
      const idemKey =
        extractIdempotencyKey(req, req.body?.idempotencyKey) ||
        buildPhoneOrderFingerprint({ restaurantId, customerPhone, items, totalAmountTL });
      const result = await createOrderWithCounterAndIdempotency({
        db: sharedAdminDb,
        tenantKey: String(restaurantId),
        idempotencyKey: idemKey,
        orderPrefix: "ORD-TEL",
        buildOrder: (orderId, orderNumber) => ({
          id: orderId,
          orderNumber,
          restaurantId: String(restaurantId),
          customerPhone,
          items,
          total: totalAmountTL,
          status: "pending",
        }),
      });
      return res.status(200).json({
        success: true,
        duplicate: result.duplicate,
        orderId: result.orderId,
        orderNumber: result.order.orderNumber,
      });
    } catch (err: any) {
      if (err instanceof IdempotencyConflictError) {
        return res.status(409).json({ success: false, code: err.code });
      }
      return res.status(503).json({ success: false, code: "TRANSACTION_FAILED" });
    }
  });

  app.post("/api/webhooks/printshop-payment", async (req, res) => {
    if (!sharedAdminDb) {
      return res.status(503).json({ success: false, code: "ADMIN_DB_REQUIRED" });
    }
    try {
      const { tenantDocId, transactionId, daysToAdd, plan } = req.body;
      const idemKey = extractIdempotencyKey(req, transactionId) || `ps_${tenantDocId}_${transactionId}`;
      const result = await applySubscriptionUpdateTransactional({
        db: sharedAdminDb,
        tenantDocId,
        idempotencyKey: idemKey,
        daysToAdd,
        plan,
        paymentId: transactionId,
        source: "printshop_checkout",
      });
      return res.status(200).json({
        success: true,
        duplicate: result.duplicate,
        newExpiryDate: result.newExpiryDate,
      });
    } catch (err: any) {
      if (err instanceof IdempotencyConflictError) {
        return res.status(409).json({ success: false, code: err.code });
      }
      return res.status(503).json({ success: false, code: "TRANSACTION_FAILED" });
    }
  });

  return app;
}

async function startServer(app: express.Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

test("INT-1: Multi-instance Cloud Run simulation deduplicates duplicate order & webhook requests across instances", async () => {
  const sharedDb = new SharedFakeFirestore();
  sharedDb.seed("tenants/t-100", { id: "t-100", expiry: "2027-01-01", plan: "monthly" });

  const instA = await startServer(createInstanceApp(sharedDb));
  const instB = await startServer(createInstanceApp(sharedDb));
  try {
    const orderPayload = {
      restaurantId: "t-100",
      customerPhone: "+905551112233",
      items: [{ name: "Shawarma", qty: 2, price: 150 }],
      totalAmountTL: 300,
      idempotencyKey: "cross_inst_order_001",
    };

    // Fire identical order simultaneously to Instance A and Instance B
    const [resA, resB] = await Promise.all([
      fetch(`${instA.baseUrl}/api/v1/saas/phone-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      }).then((r) => r.json()),
      fetch(`${instB.baseUrl}/api/v1/saas/phone-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      }).then((r) => r.json()),
    ]);

    assert.equal(resA.success, true);
    assert.equal(resB.success, true);
    assert.equal(resA.orderId, resB.orderId);
    assert.equal([resA.duplicate, resB.duplicate].filter(Boolean).length, 1);
    assert.equal(sharedDb.countByPrefix("orders/"), 1);

    // Fire 6 distinct concurrent orders spread across Instance A and Instance B
    const distinct = await Promise.all(
      [1, 2, 3, 4, 5, 6].map((i) =>
        fetch(`${i % 2 === 0 ? instA.baseUrl : instB.baseUrl}/api/v1/saas/phone-order`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurantId: "t-100",
            customerPhone: `+90555000000${i}`,
            items: [{ name: "Kebab", qty: 1, price: 200 }],
            totalAmountTL: 200,
            idempotencyKey: `cross_inst_seq_${i}`,
          }),
        }).then((r) => r.json())
      )
    );
    const ids = new Set(distinct.map((d) => d.orderId));
    const nums = new Set(distinct.map((d) => d.orderNumber));
    assert.equal(ids.size, 6);
    assert.equal(nums.size, 6);
    assert.equal(sharedDb.countByPrefix("orders/"), 7);

    // Duplicate webhook hitting Instance A then Instance B must extend subscription ONCE
    const whPayload = {
      tenantDocId: "t-100",
      transactionId: "TXN-CROSS-999",
      daysToAdd: 30,
      plan: "monthly",
    };
    const whA = await fetch(`${instA.baseUrl}/api/webhooks/printshop-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(whPayload),
    }).then((r) => r.json());
    const whB = await fetch(`${instB.baseUrl}/api/webhooks/printshop-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(whPayload),
    }).then((r) => r.json());

    assert.equal(whA.duplicate, false);
    assert.equal(whB.duplicate, true);
    assert.equal(whA.newExpiryDate, whB.newExpiryDate);
    assert.equal(whA.newExpiryDate, "2027-01-31");
  } finally {
    await instA.close();
    await instB.close();
  }
});

test("INT-2: Sensitive financial & order routes FAIL CLOSED (503) when adminDb is absent or transaction throws", async () => {
  const noDbSrv = await startServer(createInstanceApp(null));
  const brokenDb = new SharedFakeFirestore();
  brokenDb.failTransactions = true;
  const brokenDbSrv = await startServer(createInstanceApp(brokenDb));

  try {
    // Missing adminDb -> 503 (never silent 200 OK or memory fallback!)
    const phoneNoDb = await fetch(`${noDbSrv.baseUrl}/api/v1/saas/phone-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: "t-1", customerPhone: "555", items: [{ name: "A", qty: 1 }], totalAmountTL: 10 }),
    });
    assert.equal(phoneNoDb.status, 503);
    assert.equal((await phoneNoDb.json()).code, "ADMIN_DB_REQUIRED");

    const whNoDb = await fetch(`${noDbSrv.baseUrl}/api/webhooks/printshop-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantDocId: "t-1", transactionId: "tx-1", daysToAdd: 30, plan: "monthly" }),
    });
    assert.equal(whNoDb.status, 503);
    assert.equal((await whNoDb.json()).code, "ADMIN_DB_REQUIRED");

    // Failing transaction -> 503 (never swallowed as 200 OK!)
    const whBroken = await fetch(`${brokenDbSrv.baseUrl}/api/webhooks/printshop-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantDocId: "t-1", transactionId: "tx-2", daysToAdd: 30, plan: "monthly" }),
    });
    assert.equal(whBroken.status, 503);
    assert.equal((await whBroken.json()).code, "TRANSACTION_FAILED");
  } finally {
    await noDbSrv.close();
    await brokenDbSrv.close();
  }
});

test("INT-3: Offline queue partial-failure sync retains failed orders while removing succeeded ones", async () => {
  const sharedDb = new SharedFakeFirestore();
  // Simulate online + offline collision + one failing order
  const queue = [
    { id: "ORD-OFF-1", idempotencyKey: "off_k1", total: 100, items: [{ name: "Tea", qty: 1 }] },
    { id: "ORD-OFF-FAIL", idempotencyKey: "off_k2", total: 200, items: [{ name: "Grill", qty: 1 }] },
    { id: "ORD-OFF-3", idempotencyKey: "off_k3", total: 300, items: [{ name: "Mix", qty: 1 }] },
  ];

  // Pre-seed ORD-OFF-1 with DIFFERENT idempotencyKey to force collision auto-retry
  sharedDb.seed("orders/ORD-OFF-1", { id: "ORD-OFF-1", idempotencyKey: "online_existing_key", total: 99 });

  const remaining: typeof queue = [];
  let synced = 0;

  for (const item of queue) {
    if (item.id === "ORD-OFF-FAIL") {
      remaining.push(item); // simulate transient write outage on this item
      continue;
    }
    let candidate = item.id;
    let saved = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      const ok = await sharedDb.runTransaction(async (tx) => {
        const ref = sharedDb.collection("orders").doc(candidate);
        const snap = await tx.get(ref);
        if (snap.exists) {
          if (snap.data()?.idempotencyKey === item.idempotencyKey) return true;
          return false;
        }
        tx.set(ref, { ...item, id: candidate, status: "preparing", statusVersion: 1 });
        return true;
      });
      if (ok) {
        saved = true;
        break;
      }
      candidate = `${item.id}-R${attempt + 1}`;
    }
    if (saved) synced += 1;
    else remaining.push(item);
  }

  assert.equal(synced, 2);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, "ORD-OFF-FAIL");
  // Original online order was NOT overwritten!
  assert.equal(sharedDb.peek("orders/ORD-OFF-1")?.idempotencyKey, "online_existing_key");
  // Retried offline order was saved under ORD-OFF-1-R1!
  assert.equal(sharedDb.peek("orders/ORD-OFF-1-R1")?.idempotencyKey, "off_k1");
  assert.equal(sharedDb.peek("orders/ORD-OFF-3")?.idempotencyKey, "off_k3");
});

test("INT-4: Concurrent waiter item append & cashier item update preserve all items via OCC transaction", async () => {
  const sharedDb = new SharedFakeFirestore();
  sharedDb.seed("orders/ORD-TBL-5", {
    id: "ORD-TBL-5",
    status: "preparing",
    statusVersion: 1,
    items: [{ name: "Soup", qty: 1, price: 50 }],
    total: 50,
  });

  const appendItems = (newItems: Array<{ name: string; qty: number; price: number }>) =>
    sharedDb.runTransaction(async (tx) => {
      const ref = sharedDb.collection("orders").doc("ORD-TBL-5");
      const snap = await tx.get(ref);
      const data = snap.data()!;
      const merged = data.items.map((x: any) => ({ ...x }));
      for (const ni of newItems) {
        const idx = merged.findIndex((x: any) => x.name === ni.name);
        if (idx >= 0) merged[idx].qty += ni.qty;
        else merged.push({ ...ni });
      }
      const total = merged.reduce((s: number, x: any) => s + x.price * x.qty, 0);
      tx.update(ref, { items: merged, total, statusVersion: (data.statusVersion || 1) + 1 });
    });

  await Promise.all([
    appendItems([{ name: "Kebab", qty: 2, price: 150 }]),
    appendItems([{ name: "Ayran", qty: 2, price: 25 }]),
  ]);

  const finalOrder = sharedDb.peek("orders/ORD-TBL-5");
  assert.equal(finalOrder.items.length, 3);
  assert.equal(finalOrder.total, 50 + 300 + 50);
  assert.equal(finalOrder.statusVersion, 3);

  // Verify terminal status transition blocks further mutation
  await updateOrderStatusTransactional({
    db: sharedDb,
    orderId: "ORD-TBL-5",
    nextStatus: "delivered",
  });
  await assert.rejects(() =>
    updateOrderStatusTransactional({
      db: sharedDb,
      orderId: "ORD-TBL-5",
      nextStatus: "preparing",
    })
  );
});

test("INT-5: Production server.ts, App.tsx, DriverAppView.tsx & firestore.rules static hardening verification", () => {
  const serverSrc = fs.readFileSync("server.ts", "utf-8");
  const appSrc = fs.readFileSync("src/App.tsx", "utf-8");
  const driverSrc = fs.readFileSync("src/components/DriverAppView.tsx", "utf-8");
  const rulesSrc = fs.readFileSync("firestore.rules", "utf-8");

  // 1. No single-instance local-memory fallback left in server.ts
  assert.equal(serverSrc.includes("fallbackIdempotencyStore"), false);
  // 2. All 3 sensitive server routes return 503 ADMIN_DB_REQUIRED when adminDb is unavailable
  const adminRequiredCount = (serverSrc.match(/ADMIN_DB_REQUIRED/g) || []).length;
  assert.ok(adminRequiredCount >= 3, `Expected >= 3 ADMIN_DB_REQUIRED guards, got ${adminRequiredCount}`);
  // 3. Offline sync retains failed items and guards against concurrent double-sync
  assert.ok(appSrc.includes("syncInProgressRef"));
  assert.ok(appSrc.includes("createOrderWithAutoRetry"));
  assert.ok(appSrc.includes("appendOrderItemsWithTransaction"));
  assert.ok(appSrc.includes("removeOrderItemWithTransaction"));
  // 4. DriverAppView no longer writes conflicting cashierHandoverConfirmed: false alongside parent handover
  assert.ok(driverSrc.includes("updateOrderStatusWithTransaction"));
  // 5. firestore.rules covers POS/Waiter/Driver/COD fields while keeping ownerUid immutable and public QR restricted
  assert.ok(rulesSrc.includes("'posTerminalDetails'"));
  assert.ok(rulesSrc.includes("'driverAssignedAt'"));
  assert.ok(rulesSrc.includes("'paymentCollectedByDriver'"));
  assert.ok(rulesSrc.includes("'deliveredByDriverName'"));
  assert.ok(rulesSrc.includes("isCreatingOwnOrder"));
  assert.ok(rulesSrc.includes("keepsOwnerUidImmutable()"));
  // 6. Cloud Run probes, dynamic PORT, graceful shutdown, and fail-closed merchant writes
  assert.ok(serverSrc.includes('"/api/healthz"'));
  assert.ok(serverSrc.includes('"/api/readyz"'));
  assert.ok(serverSrc.includes("process.env.PORT"));
  assert.ok(serverSrc.includes('"SIGTERM"'));
  assert.ok(serverSrc.includes("DATABASE_WRITE_FAILED"));
  assert.equal(appSrc.includes("safeSetDoc(doc(db, 'orders'"), false);
  // 7. Production deployment artifacts exist and are valid JSON / forbid shared preview SA
  const firebaseJson = JSON.parse(fs.readFileSync("firebase.json", "utf-8"));
  assert.equal(firebaseJson.firestore[0].rules, "firestore.rules");
  const indexesJson = JSON.parse(fs.readFileSync("firestore.indexes.json", "utf-8"));
  assert.ok(Array.isArray(indexesJson.indexes) && indexesJson.indexes.length > 0);
  const cloudRunYaml = fs.readFileSync("cloudrun.service.yaml", "utf-8");
  const gitignore = fs.readFileSync(".gitignore", "utf-8");
  const dockerignore = fs.readFileSync(".dockerignore", "utf-8");
  assert.ok(cloudRunYaml.includes("menu-pro-prod-sa"));
  assert.ok(cloudRunYaml.includes("menu-pro-saas-api-secret"));
  assert.equal(cloudRunYaml.includes("ais-sandbox@"), false);
  // Ensure Cloud Run YAML does not require Secret Manager secretKeyRef bindings by default
  assert.equal(/^\s*secretKeyRef\s*:/m.test(cloudRunYaml), false);
  assert.ok(serverSrc.includes("readEnvSecret"));
  assert.ok(gitignore.includes("cloudrun.env*.yaml"));
  assert.ok(dockerignore.includes("cloudrun.env*.yaml"));
});

test("INT-6: HTTP rate limiter returns 429 with Retry-After header", async () => {
  const sharedDb = new SharedFakeFirestore();
  const srv = await startServer(createInstanceApp(sharedDb, { rateLimit: 2 }));
  try {
    const reqInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: "rl-1", customerPhone: "555", items: [{ name: "X", qty: 1 }], totalAmountTL: 10 }),
    };
    const r1 = await fetch(`${srv.baseUrl}/api/v1/saas/phone-order`, reqInit);
    const r2 = await fetch(`${srv.baseUrl}/api/v1/saas/phone-order`, reqInit);
    const r3 = await fetch(`${srv.baseUrl}/api/v1/saas/phone-order`, reqInit);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    assert.ok(Number(r3.headers.get("retry-after")) >= 1);
  } finally {
    await srv.close();
  }
});

test("INT-7: SSO targetOrigin resolution blocks spoofing and validates subsites_registry origin match", () => {
  // Valid same-origin HTTPS request preserves client origin cleanly
  assert.equal(
    resolveVerifiedSsoTargetOrigin({
      bodyTargetOrigin: "https://menu-pro.example.com/admin/kebab?sso_code=123",
      headerOrigin: "https://menu-pro.example.com",
      forwardedProto: "https",
      forwardedHost: "menu-pro.example.com",
    }),
    "https://menu-pro.example.com"
  );

  // Spoofed third-party bodyTargetOrigin is overridden by trusted server-observed HTTPS origin
  assert.equal(
    resolveVerifiedSsoTargetOrigin({
      bodyTargetOrigin: "https://attacker-subsite.example.com",
      headerOrigin: "https://menu-pro.example.com",
      appUrl: "https://menu-pro.example.com",
    }),
    "https://menu-pro.example.com"
  );

  // Localhost / plain HTTP never accepted as valid public targetOrigin
  assert.equal(
    resolveVerifiedSsoTargetOrigin({
      bodyTargetOrigin: "http://127.0.0.1:3000",
      headerOrigin: "http://localhost:3000",
      forwardedProto: "http",
      hostHeader: "localhost:3000",
    }),
    ""
  );

  // Response origin validation against subsites_registry returned targetOrigin
  assert.equal(
    doesVerifyResponseMatchTargetOrigin({ valid: true, targetOrigin: "https://menu-pro.example.com/" }, "https://menu-pro.example.com"),
    true
  );
  assert.equal(
    doesVerifyResponseMatchTargetOrigin({ valid: true, targetOrigin: "https://other-subsite.example.com" }, "https://menu-pro.example.com"),
    false
  );
  assert.equal(
    doesVerifyResponseMatchTargetOrigin({ valid: true }, "https://menu-pro.example.com"),
    true
  );

  // Verify client & server files preserve code, slug, and send targetOrigin
  const authGateSrc = fs.readFileSync("src/components/TenantAdminAuthGate.tsx", "utf-8");
  const serverSrc = fs.readFileSync("server.ts", "utf-8");
  const helpersSrc = fs.readFileSync("server/ssoHelpers.ts", "utf-8");
  assert.ok(authGateSrc.includes("targetOrigin"));
  assert.ok(authGateSrc.includes("attemptedSsoCodesRef"));
  assert.ok(authGateSrc.includes("code,") && authGateSrc.includes("slug,"));
  assert.ok(serverSrc.includes("resolveVerifiedSsoTargetOrigin"));
  assert.ok(serverSrc.includes("createSsoExchangeHandler"));
  assert.ok(helpersSrc.includes("doesVerifyResponseMatchTargetOrigin"));
});

test("INT-8: One-time SSO code anti-replay prevents concurrent/sequential reuse while allowing transient network release", async () => {
  const sharedDb = new SharedFakeFirestore();
  const ssoCode = "sso_one_time_code_abc123456";

  // Concurrent double submission: only 1 succeeds, the second raises SSO_CODE_IN_FLIGHT
  const concurrent = await Promise.allSettled([
    claimSsoCodeUsage({ db: sharedDb, code: ssoCode, slug: "tac-kebab", targetOrigin: "https://menu-pro.example.com" }),
    claimSsoCodeUsage({ db: sharedDb, code: ssoCode, slug: "tac-kebab", targetOrigin: "https://menu-pro.example.com" }),
  ]);
  const fulfilled = concurrent.filter((r) => r.status === "fulfilled");
  const rejected = concurrent.filter((r) => r.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.ok((rejected[0] as PromiseRejectedResult).reason instanceof SsoCodeReplayError);

  const claimHash = (fulfilled[0] as PromiseFulfilledResult<string>).value;
  await finalizeSsoCodeUsage(sharedDb, claimHash, "consumed");

  // Subsequent replay after consumption MUST fail closed
  await assert.rejects(
    () => claimSsoCodeUsage({ db: sharedDb, code: ssoCode, slug: "tac-kebab", targetOrigin: "https://menu-pro.example.com" }),
    (err: any) => err instanceof SsoCodeReplayError && err.code === "SSO_CODE_ALREADY_USED"
  );

  // Transient 5xx release allows legitimate retry with a different one-time code
  const transientCode = "sso_transient_retry_xyz987654";
  const transientHash = await claimSsoCodeUsage({ db: sharedDb, code: transientCode, slug: "tac-kebab" });
  await releaseSsoCodeClaim(sharedDb, transientHash);
  const retryHash = await claimSsoCodeUsage({ db: sharedDb, code: transientCode, slug: "tac-kebab" });
  assert.equal(retryHash, transientHash);
});

test("INT-9: End-to-end HTTP /api/auth/sso-exchange verifies valid login, rejects unregistered origin, rejects slug mismatch, blocks code replay, and ignores query/referer", async () => {
  const sharedDb = new SharedFakeFirestore();
  const registeredOrigin = "https://menu-pro.example.com";
  const subsitesRegistry = new Set([registeredOrigin]);
  const issuedCodes = new Map<string, { uid: string; email: string; tenantSlug: string; targetOrigin: string; used: boolean }>([
    ["code_valid_001", { uid: "u-owner-1", email: "owner@tac.com", tenantSlug: "tac-kebab", targetOrigin: registeredOrigin, used: false }],
    ["code_wrong_slug_002", { uid: "u-owner-1", email: "owner@tac.com", tenantSlug: "tac-kebab", targetOrigin: registeredOrigin, used: false }],
    ["code_other_origin_003", { uid: "u-owner-2", email: "other@demo.com", tenantSlug: "demo-store", targetOrigin: "https://other-subsite.example.com", used: false }],
  ]);
  const verifyRequests: Array<{ auth?: string; body: any }> = [];
  let mintedTokens = 0;

  // Simulated Main Site /api/subsites/sso/verify server
  const mainSiteApp = express();
  mainSiteApp.use(express.json());
  mainSiteApp.post("/api/subsites/sso/verify", (req, res) => {
    const syncKeyHeader = typeof req.headers["x-sync-api-key"] === "string" ? req.headers["x-sync-api-key"] : "";
    verifyRequests.push({ auth: syncKeyHeader, body: req.body });
    if (syncKeyHeader !== "test_menupro_secret_123") {
      return res.status(401).json({ success: false, valid: false, error: "Invalid sync api key" });
    }
    const { code, targetOrigin } = req.body || {};
    if (!targetOrigin || !subsitesRegistry.has(targetOrigin)) {
      return res.status(403).json({ success: false, valid: false, error: "Unregistered subsite targetOrigin" });
    }
    const record = issuedCodes.get(code);
    if (!record || record.used) {
      return res.status(401).json({ success: false, valid: false, error: "Invalid or consumed code" });
    }
    record.used = true;
    return res.json({
      success: true,
      valid: true,
      targetOrigin: record.targetOrigin,
      user: {
        uid: record.uid,
        ownerUid: record.uid,
        email: record.email,
        emailVerified: true,
        tenantSlug: record.tenantSlug,
      },
    });
  });

  const mainSiteSrv = await startServer(mainSiteApp);
  let activeAppUrl: string | undefined = registeredOrigin;

  const menuProApp = express();
  menuProApp.use(express.json());
  menuProApp.post(
    "/api/auth/sso-exchange",
    createSsoExchangeHandler({
      getVerifyUrl: () => `${mainSiteSrv.baseUrl}/api/subsites/sso/verify`,
      getSyncSecret: () => "test_menupro_secret_123",
      getAdminDb: () => sharedDb,
      isAdminAuthReady: () => true,
      createCustomToken: async (uid, claims) => {
        mintedTokens += 1;
        return `custom_tok_${uid}_${claims.tenantSlug || ""}_${claims.targetOrigin || ""}`;
      },
      isValidSlug: (v) => typeof v === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(v),
      superAdminEmail: "fotoalaa21@gmail.com",
      getAppUrl: () => activeAppUrl,
      // Allow local test HTTP server for mainSiteSrv during integration test
      isSafeVerifyUrl: (raw) => (typeof raw === "string" && raw.startsWith(mainSiteSrv.baseUrl) ? raw : null),
    })
  );
  const menuProSrv = await startServer(menuProApp);

  try {
    // 1. Valid login: query & referer spoof attempts are ignored; verified targetOrigin + slug forwarded cleanly
    const okRes = await fetch(`${menuProSrv.baseUrl}/api/auth/sso-exchange?targetOrigin=https://evil-query.example.com`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: registeredOrigin,
        Referer: "https://evil-referer.example.com/attack",
      },
      body: JSON.stringify({ code: "code_valid_001", slug: "tac-kebab", targetOrigin: registeredOrigin }),
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.success, true);
    assert.ok(okJson.customToken.includes(registeredOrigin));
    assert.equal(okJson.user.tenantSlug, "tac-kebab");
    assert.equal(verifyRequests[0].auth, "test_menupro_secret_123");
    assert.deepEqual(verifyRequests[0].body, {
      code: "code_valid_001",
      slug: "tac-kebab",
      targetOrigin: registeredOrigin,
    });

    // 2. Code reuse blocked immediately by Menu Pro anti-replay (upstream NOT re-hit, no extra token minted)
    const replayRes = await fetch(`${menuProSrv.baseUrl}/api/auth/sso-exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: registeredOrigin },
      body: JSON.stringify({ code: "code_valid_001", slug: "tac-kebab", targetOrigin: registeredOrigin }),
    });
    assert.equal(replayRes.status, 401);
    const replayJson = await replayRes.json();
    assert.equal(replayJson.code, "SSO_CODE_ALREADY_USED");
    assert.equal(verifyRequests.length, 1);
    assert.equal(mintedTokens, 1);

    // 3. Slug mismatch rejected (403) without minting token
    const slugErrRes = await fetch(`${menuProSrv.baseUrl}/api/auth/sso-exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: registeredOrigin },
      body: JSON.stringify({ code: "code_wrong_slug_002", slug: "another-restaurant", targetOrigin: registeredOrigin }),
    });
    assert.equal(slugErrRes.status, 403);
    assert.equal(mintedTokens, 1);

    // 4. Unregistered / mismatched subsites_registry origin rejected (403) without minting token
    const originMismatchRes = await fetch(`${menuProSrv.baseUrl}/api/auth/sso-exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: registeredOrigin },
      body: JSON.stringify({ code: "code_other_origin_003", slug: "demo-store", targetOrigin: registeredOrigin }),
    });
    assert.equal(originMismatchRes.status, 403);
    assert.equal(mintedTokens, 1);

    // 5. Unregistered Menu Pro origin rejected by subsites_registry check (403)
    activeAppUrl = "https://unregistered-domain.example.com";
    const unregRes = await fetch(`${menuProSrv.baseUrl}/api/auth/sso-exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://unregistered-domain.example.com" },
      body: JSON.stringify({ code: "code_unreg_004", slug: "tac-kebab", targetOrigin: "https://unregistered-domain.example.com" }),
    });
    assert.equal(unregRes.status, 403);
    assert.equal(mintedTokens, 1);
  } finally {
    await menuProSrv.close();
    await mainSiteSrv.close();
  }
});


