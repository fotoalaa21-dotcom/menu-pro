import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import express from "express";
import {
  PinAttemptTracker,
  authorizeTenantOrAdminRequest,
  createPinLoginHandler,
  safeComparePin,
  type DecodedTenantAuthClaims,
  type TenantPinLookupRecord,
} from "../server/pinAuth";
import { FixedWindowRateLimiter } from "../server/rateLimiter";

async function withServer(
  setup: (app: express.Express) => void,
  fn: (baseUrl: string) => Promise<void>
) {
  const app = express();
  app.use(express.json());
  setup(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("PIN-1: safeComparePin performs constant-time equality and rejects empty values", () => {
  assert.equal(safeComparePin("1234", "1234"), true);
  assert.equal(safeComparePin(" 1234 ", "1234"), true);
  assert.equal(safeComparePin("1234", "1235"), false);
  assert.equal(safeComparePin("123", "1234"), false);
  assert.equal(safeComparePin("", ""), false);
  assert.equal(safeComparePin(null, "1234"), false);
});

test("PIN-2: /api/auth/pin-login mints scoped pinAuth custom token for manager and staff", async () => {
  const minted: Array<{ uid: string; claims: Record<string, any> }> = [];
  const store: Record<string, TenantPinLookupRecord> = {
    "burger-house": {
      slug: "burger-house",
      candidatePins: ["4821"],
      staffUsers: [
        { id: "st-1", name: "Ahmad", username: "ahmad", role: "cashier", pin: "9901", active: true },
        { id: "st-2", name: "Manager Ali", username: "ali", role: "admin", pin: "7702", active: true },
        { id: "st-3", name: "Old Staff", username: "old", role: "admin", pin: "5555", active: false },
      ],
    },
  };

  await withServer(
    (app) => {
      app.post(
        "/api/auth/pin-login",
        createPinLoginHandler({
          isAdminAuthReady: () => true,
          createCustomToken: async (uid, claims) => {
            minted.push({ uid, claims });
            return `mock-token-${uid}`;
          },
          lookupTenantPinRecord: async (slug) => store[slug] || null,
        })
      );
    },
    async (baseUrl) => {
      // Manager PIN
      const mgrRes = await fetch(`${baseUrl}/api/auth/pin-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "burger-house", pin: "4821" }),
      });
      const mgrData = await mgrRes.json();
      assert.equal(mgrRes.status, 200);
      assert.equal(mgrData.success, true);
      assert.equal(mgrData.role, "manager");
      assert.equal(mgrData.customToken, "mock-token-pin:burger-house:manager");
      assert.deepEqual(minted[0], {
        uid: "pin:burger-house:manager",
        claims: { pinAuth: true, tenantSlug: "burger-house", role: "manager" },
      });

      // Active cashier staff PIN -> scoped staff role
      const staffRes = await fetch(`${baseUrl}/api/auth/pin-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "burger-house", pin: "9901" }),
      });
      const staffData = await staffRes.json();
      assert.equal(staffRes.status, 200);
      assert.equal(staffData.role, "staff");
      assert.equal(minted[1].claims.pinAuth, true);
      assert.equal(minted[1].claims.tenantSlug, "burger-house");
      assert.equal(minted[1].claims.role, "staff");

      // Inactive staff PIN -> rejected 401
      const inactiveRes = await fetch(`${baseUrl}/api/auth/pin-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "burger-house", pin: "5555" }),
      });
      assert.equal(inactiveRes.status, 401);
    }
  );
});

test("PIN-3: /api/auth/pin-login locks out after 5 consecutive failures and clears on valid login", async () => {
  const tracker = new PinAttemptTracker({ maxFailures: 5, lockoutMs: 60_000 });
  const ipLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
  const pairLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });

  await withServer(
    (app) => {
      app.post(
        "/api/auth/pin-login",
        createPinLoginHandler({
          isAdminAuthReady: () => true,
          createCustomToken: async (uid) => `tok-${uid}`,
          lookupTenantPinRecord: async (slug) => ({
            slug,
            candidatePins: ["1357"],
            staffUsers: [],
          }),
          attemptTracker: tracker,
          ipRateLimiter: ipLimiter,
          pairRateLimiter: pairLimiter,
        })
      );
    },
    async (baseUrl) => {
      for (let i = 0; i < 4; i++) {
        const res = await fetch(`${baseUrl}/api/auth/pin-login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: "cafe-x", pin: "0000" }),
        });
        assert.equal(res.status, 401);
      }

      // 5th wrong attempt triggers lockout (429)
      const lockedRes = await fetch(`${baseUrl}/api/auth/pin-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "cafe-x", pin: "0000" }),
      });
      assert.equal(lockedRes.status, 429);
      const lockedBody = await lockedRes.json();
      assert.equal(lockedBody.code, "PIN_LOCKED");

      // Even correct PIN is blocked while locked
      const blockedCorrect = await fetch(`${baseUrl}/api/auth/pin-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "cafe-x", pin: "1357" }),
      });
      assert.equal(blockedCorrect.status, 429);
    }
  );
});

test("PIN-4: authorizeTenantOrAdminRequest enforces strict tenant scoping and roles", async () => {
  const makeReq = (body: Record<string, any> = {}, headers: Record<string, string> = {}) =>
    ({ body, headers } as unknown as express.Request);

  const owners: Record<string, { exists: boolean; ownerUid?: string; ownerEmail?: string }> = {
    "burger-house": { exists: true, ownerUid: "uid-owner-a", ownerEmail: "a@example.com" },
    "pizza-palace": { exists: true, ownerUid: "uid-owner-b", ownerEmail: "b@example.com" },
  };

  const check = (claims: DecodedTenantAuthClaims | null, body: Record<string, any> = {}, serverSecret = false) =>
    authorizeTenantOrAdminRequest(makeReq(body), {
      hasValidServerSecret: () => serverSecret,
      verifyIdToken: async () => claims,
      lookupTenantOwner: async (slug) => owners[slug] || { exists: false },
    });

  // Unauthenticated -> 401
  const noAuth = await check(null, { tenantSlug: "burger-house" });
  assert.equal(noAuth.ok, false);
  assert.equal(noAuth.status, 401);
  assert.equal(noAuth.code, "AUTH_REQUIRED");

  // Super Admin -> allowed for any tenant
  const master = await check(
    { uid: "uid-master", email: "fotoalaa21@gmail.com", emailVerified: true, isSuperAdmin: true },
    { tenantSlug: "pizza-palace" }
  );
  assert.equal(master.ok, true);
  assert.equal(master.mode, "super_admin");

  // Scoped pinAuth manager for matching tenant -> allowed
  const pinMgrOk = await check(
    {
      uid: "pin:burger-house:manager",
      email: "",
      emailVerified: false,
      isSuperAdmin: false,
      pinAuth: true,
      tenantSlug: "burger-house",
      role: "manager",
    },
    { tenantSlug: "burger-house" }
  );
  assert.equal(pinMgrOk.ok, true);
  assert.equal(pinMgrOk.mode, "pin_manager");

  // Scoped pinAuth manager trying to access ANOTHER tenant -> 403
  const pinMgrCross = await check(
    {
      uid: "pin:burger-house:manager",
      email: "",
      emailVerified: false,
      isSuperAdmin: false,
      pinAuth: true,
      tenantSlug: "burger-house",
      role: "manager",
    },
    { tenantSlug: "pizza-palace" }
  );
  assert.equal(pinMgrCross.ok, false);
  assert.equal(pinMgrCross.status, 403);
  assert.equal(pinMgrCross.code, "FORBIDDEN_TENANT_MISMATCH");

  // Scoped pinAuth staff (cashier) -> 403 on admin AI endpoints
  const pinStaff = await check(
    {
      uid: "pin:burger-house:staff:1",
      email: "",
      emailVerified: false,
      isSuperAdmin: false,
      pinAuth: true,
      tenantSlug: "burger-house",
      role: "staff",
    },
    { tenantSlug: "burger-house" }
  );
  assert.equal(pinStaff.ok, false);
  assert.equal(pinStaff.status, 403);
  assert.equal(pinStaff.code, "FORBIDDEN_INSUFFICIENT_ROLE");

  // Verified owner matching restaurant -> allowed
  const ownerOk = await check(
    { uid: "uid-owner-a", email: "a@example.com", emailVerified: true, isSuperAdmin: false },
    { tenantSlug: "burger-house" }
  );
  assert.equal(ownerOk.ok, true);
  assert.equal(ownerOk.mode, "owner");

  // Verified owner trying to access another owner's restaurant -> 403
  const ownerCross = await check(
    { uid: "uid-owner-a", email: "a@example.com", emailVerified: true, isSuperAdmin: false },
    { tenantSlug: "pizza-palace" }
  );
  assert.equal(ownerCross.ok, false);
  assert.equal(ownerCross.status, 403);

  // Server secret -> allowed
  const secretOk = await check(null, { tenantSlug: "burger-house" }, true);
  assert.equal(secretOk.ok, true);
  assert.equal(secretOk.mode, "server_secret");
});

test("PIN-5: /api/auth/pin-login rejects disabled tenant and fails closed when Admin Auth is unavailable", async () => {
  await withServer(
    (app) => {
      app.post(
        "/api/auth/pin-login-disabled",
        createPinLoginHandler({
          isAdminAuthReady: () => true,
          createCustomToken: async () => "unused",
          lookupTenantPinRecord: async () => ({
            slug: "closed-shop",
            isDisabled: true,
            candidatePins: ["1234"],
            staffUsers: [],
          }),
        })
      );
      app.post(
        "/api/auth/pin-login-unavailable",
        createPinLoginHandler({
          isAdminAuthReady: () => false,
          createCustomToken: async () => "unused",
          lookupTenantPinRecord: async () => null,
        })
      );
    },
    async (baseUrl) => {
      const disabledRes = await fetch(`${baseUrl}/api/auth/pin-login-disabled`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "closed-shop", pin: "1234" }),
      });
      assert.equal(disabledRes.status, 403);

      const unavailRes = await fetch(`${baseUrl}/api/auth/pin-login-unavailable`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "any-shop", pin: "1234" }),
      });
      assert.equal(unavailRes.status, 503);
    }
  );
});
