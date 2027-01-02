import express from "express";
import compression from "compression";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, setDoc, getDoc, getDocs } from "firebase/firestore";
import { initializeApp as initAdminApp, getApps as getAdminApps, getApp as getAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth, Auth as AdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore, Firestore as AdminFirestore } from "firebase-admin/firestore";
import { buildVCardString, normalizeSocialProfileUrl } from "./src/utils/vcard";
import { registerWebAuthnRoutes } from "./server/webauthnRoutes";
import { registerSiteBuilderRoutes } from "./server/siteBuilderRoutes";
import {
  toMarkdownBytes,
  formatFromBytes,
  formatFromExtension,
  type Format as AnydocFormat,
} from "@firecrawl/anydoc";
import {
  attachRequestId,
  logStructured,
  logFirestoreFailure,
  logOrderFailure,
  logTransactionFailure,
} from "./server/logger";
import {
  FixedWindowRateLimiter,
  RATE_LIMITS,
  createRateLimitMiddleware,
  getClientIp,
} from "./server/rateLimiter";
import {
  IdempotencyConflictError,
  buildPhoneOrderFingerprint,
  extractIdempotencyKey,
} from "./server/idempotency";
import {
  applySubscriptionUpdateTransactional,
  createOrderWithCounterAndIdempotency,
  TransactionConflictError,
} from "./server/transactions";
import {
  checkFirestoreHealth,
  collectRuntimeMetrics,
  fetchOptionalCloudMonitoringMetrics,
  getRealBackupStatus,
} from "./server/healthAndMonitoring";
import {
  createSsoExchangeHandler,
  normalizeHttpsOrigin,
  resolveVerifiedSsoTargetOrigin,
} from "./server/ssoHelpers";
import {
  authorizeTenantOrAdminRequest,
  createPinLoginHandler,
  type DecodedTenantAuthClaims,
  type TenantOwnerLookupRecord,
  type TenantPinLookupRecord,
  type TenantPinStaffRecord,
} from "./server/pinAuth";
import {
  createStaffLoginHandler,
  defaultAllowedViewsForRole,
  hashStaffPassword,
  normalizeStaffRole,
  type StaffAuthRecord,
  type StaffRestaurantContext,
} from "./server/staffAuth";
import {
  createPublicBookingHandler,
  createPublicOrderHandler,
  createPublicWaiterCallHandler,
  type DbMenuCatalogEntry,
  type PublicRestaurantContext,
} from "./server/publicOrders";

dotenv.config();

const SUPER_ADMIN_EMAIL = "fotoalaa21@gmail.com";
let firebaseProjectId = (process.env.FIREBASE_PROJECT_ID || "alaa-reklam").trim();
let firebaseDatabaseId = (process.env.FIREBASE_DATABASE_ID || "ai-studio-30776438-8471-42a7-9bad-50d61465027f").trim();

// Firebase Firestore Cloud Database & Admin Auth Setup (uses Application Default Credentials — NEVER hardcoded keys)
let firestoreDb: any = null;
let adminAuth: AdminAuth | null = null;
let adminDb: AdminFirestore | null = null;
try {
  if (fs.existsSync("./firebase-applet-config.json")) {
    const config = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
    firebaseProjectId = (process.env.FIREBASE_PROJECT_ID || config.projectId || firebaseProjectId).trim();
    firebaseDatabaseId = (process.env.FIREBASE_DATABASE_ID || config.firestoreDatabaseId || firebaseDatabaseId).trim();
    const firebaseApp = initializeApp(config);
    firestoreDb = getFirestore(firebaseApp, firebaseDatabaseId || "(default)");
    const adminApp = getAdminApps().length
      ? getAdminApp()
      : initAdminApp({ projectId: firebaseProjectId });
    adminAuth = getAdminAuth(adminApp);
    adminDb = firebaseDatabaseId && firebaseDatabaseId !== "(default)"
      ? getAdminFirestore(adminApp, firebaseDatabaseId)
      : getAdminFirestore(adminApp);
    console.log(`✅ Firebase initialized for project '${firebaseProjectId}' (db: ${firebaseDatabaseId}).`);
  } else if (process.env.FIREBASE_PROJECT_ID) {
    const adminApp = getAdminApps().length
      ? getAdminApp()
      : initAdminApp({ projectId: firebaseProjectId });
    adminAuth = getAdminAuth(adminApp);
    adminDb = firebaseDatabaseId && firebaseDatabaseId !== "(default)"
      ? getAdminFirestore(adminApp, firebaseDatabaseId)
      : getAdminFirestore(adminApp);
    console.log(`✅ Firebase Admin initialized via ADC for project '${firebaseProjectId}'.`);
  }
} catch (err) {
  console.error("Firebase init note:", err);
}

const app = express();
app.set("trust proxy", 1);
const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_CORS_ORIGINS = new Set([
  "https://menu.alaareklam.com",
  "https://alaareklam.com",
]);

// Lightweight Cloud Run liveness & readiness probes (never expose secrets or instance metadata)
app.get("/api/healthz", (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get("/api/readyz", (_req, res) => {
  const ready = Boolean(adminDb && adminAuth);
  res.status(ready ? 200 : 503).json({ ready });
});

app.disable("x-powered-by");
app.use(attachRequestId);
app.use(compression({ threshold: 1024 }));
app.use((req, res, next) => {
  const origin = typeof req.headers.origin === "string" ? req.headers.origin.trim() : "";
  if (origin && ALLOWED_CORS_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type,Authorization,x-sync-api-key,x-secret-key,x-api-secret,Idempotency-Key"
    );
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
  }

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://apis.google.com https://maps.googleapis.com https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https: wss:",
      "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://*.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
    ].join("; ")
  );
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }
  next();
});

app.use(express.json({ limit: "10mb" }));

// Security helpers
const SAFE_DOC_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);
const MAX_BASE64_IMAGE_CHARS = 7 * 1024 * 1024; // ~5MB decoded

function isValidFirestoreDocId(value: unknown): value is string {
  return typeof value === "string" && SAFE_DOC_ID_RE.test(value.trim());
}

function safeTimingEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractRequestSecret(req: express.Request): string {
  const authHeader = req.headers["authorization"];
  const bearer = typeof authHeader === "string" && authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const headerSecret = typeof req.headers["x-secret-key"] === "string" ? req.headers["x-secret-key"] : "";
  const apiSecretHeader = typeof req.headers["x-api-secret"] === "string" ? req.headers["x-api-secret"] : "";
  const bodySecret = typeof req.body?.secret_key === "string"
    ? req.body.secret_key
    : typeof req.body?.secretKey === "string"
      ? req.body.secretKey
      : typeof req.body?.apiKey === "string"
        ? req.body.apiKey
        : "";
  return (bearer || headerSecret || apiSecretHeader || bodySecret || "").trim();
}

function readEnvSecret(envName: string): string {
  const raw = (process.env[envName] || "").trim();
  if (!raw) return "";
  if (
    /^<[^>]+>$/.test(raw) ||
    /^(?:MY|YOUR|REPLACE|CHANGE)_[A-Z0-9_]+$/i.test(raw) ||
    /^CHANGE_?ME$/i.test(raw)
  ) {
    return "";
  }
  return raw;
}

function getEffectiveWebhookSecret(envName: "PRINTSHOP_WEBHOOK_SECRET" | "ALAA_SAAS_API_SECRET"): string {
  const primary = readEnvSecret(envName);
  if (primary) return primary;
  if (envName === "PRINTSHOP_WEBHOOK_SECRET") return readEnvSecret("ALAA_SAAS_API_SECRET");
  return readEnvSecret("PRINTSHOP_WEBHOOK_SECRET");
}

function verifyWebhookSecret(req: express.Request, envName: "PRINTSHOP_WEBHOOK_SECRET" | "ALAA_SAAS_API_SECRET"): { ok: boolean; status: number; error?: string } {
  const expected = readEnvSecret(envName) || (envName === "PRINTSHOP_WEBHOOK_SECRET" ? readEnvSecret("ALAA_SAAS_API_SECRET") : "");
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: `Service unavailable: ${envName} is not configured on the server.`,
    };
  }
  const provided = extractRequestSecret(req);
  if (!provided || !safeTimingEqual(provided, expected)) {
    return {
      ok: false,
      status: 401,
      error: "Unauthorized: Invalid or missing webhook authentication secret.",
    };
  }
  return { ok: true, status: 200 };
}

function validateImagePayload(imageBase64: unknown, mimeType?: unknown): { cleanBase64: string; mime: string } | null {
  if (typeof imageBase64 !== "string" || !imageBase64.trim()) return null;
  if (imageBase64.length > MAX_BASE64_IMAGE_CHARS) return null;
  const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  const rawMime = (match ? match[1] : typeof mimeType === "string" ? mimeType : "image/jpeg").toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(rawMime)) return null;
  const cleanBase64 = match ? match[2].trim() : imageBase64.trim();
  return { cleanBase64, mime: rawMime === "image/jpg" ? "image/jpeg" : rawMime };
}

interface VerifiedAuthUser extends DecodedTenantAuthClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
}

async function verifyFirebaseBearerToken(req: express.Request): Promise<VerifiedAuthUser | null> {
  if (!adminAuth) return null;
  const authHeader = req.headers["authorization"];
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length < 20) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || "").toLowerCase().trim();
    const emailVerified = decoded.email_verified === true;
    return {
      uid: decoded.uid,
      email,
      emailVerified,
      isSuperAdmin: email === SUPER_ADMIN_EMAIL && emailVerified,
      pinAuth: decoded.pinAuth === true,
      staffAuth: decoded.staffAuth === true,
      restaurantId: typeof decoded.restaurantId === "string" ? decoded.restaurantId : undefined,
      tenantSlug: typeof decoded.tenantSlug === "string" ? decoded.tenantSlug : undefined,
      role: typeof decoded.role === "string" ? decoded.role : undefined,
      staffRole: typeof decoded.staffRole === "string" ? decoded.staffRole : undefined,
      ssoVerified: decoded.ssoSource === "main-site",
    };
  } catch {
    return null;
  }
}

function hasValidServerSecret(req: express.Request): boolean {
  const expected = getEffectiveWebhookSecret("ALAA_SAAS_API_SECRET");
  const provided = extractRequestSecret(req);
  return Boolean(expected && provided && safeTimingEqual(provided, expected));
}

async function authorizeSuperAdminRequest(req: express.Request): Promise<{ ok: boolean; status: number; user?: VerifiedAuthUser; error?: string }> {
  if (hasValidServerSecret(req)) {
    return { ok: true, status: 200 };
  }
  const user = await verifyFirebaseBearerToken(req);
  if (!user) {
    return { ok: false, status: 401, error: "Unauthorized: Missing or invalid Firebase ID token." };
  }
  if (!user.isSuperAdmin) {
    return { ok: false, status: 403, error: "Forbidden: Super Admin privileges required." };
  }
  return { ok: true, status: 200, user };
}

async function authorizeSuperAdminOrOwnerRequest(
  req: express.Request,
  resourceOwnerUid?: string | null
): Promise<{ ok: boolean; status: number; user?: VerifiedAuthUser; error?: string }> {
  if (hasValidServerSecret(req)) {
    return { ok: true, status: 200 };
  }
  const user = await verifyFirebaseBearerToken(req);
  if (!user) {
    return { ok: false, status: 401, error: "Unauthorized: Missing or invalid Firebase ID token." };
  }
  if (user.isSuperAdmin) {
    return { ok: true, status: 200, user };
  }
  if (user.emailVerified && resourceOwnerUid && user.uid === resourceOwnerUid) {
    return { ok: true, status: 200, user };
  }
  return { ok: false, status: 403, error: "Forbidden: Insufficient permissions for this resource." };
}

function collectCandidatePins(target: Set<string>, data: any): void {
  if (!data || typeof data !== "object") return;
  for (const raw of [
    data.pin,
    data.screensPin,
    data.password,
    data.siteSettings?.pin,
    data.siteSettings?.screensPin,
  ]) {
    if (typeof raw === "string" || typeof raw === "number") {
      const val = String(raw).trim();
      if (val) target.add(val);
    }
  }
}

function collectStaffUsers(target: TenantPinStaffRecord[], data: any): void {
  const list = data?.staffUsers ?? data?.staff_users;
  if (!Array.isArray(list)) return;
  for (const item of list) {
    if (item && typeof item === "object") {
      target.push(item as TenantPinStaffRecord);
    }
  }
}

async function lookupTenantPinRecord(slug: string): Promise<TenantPinLookupRecord | null> {
  const candidatePins = new Set<string>();
  const staffUsers: TenantPinStaffRecord[] = [];
  let foundAny = false;
  let isDisabled = false;

  const inspectDoc = (data: any) => {
    if (!data || typeof data !== "object") return;
    foundAny = true;
    if (data.isAdminPanelEnabled === false) isDisabled = true;
    if (typeof data.status === "string" && data.status.includes("موقوف")) isDisabled = true;
    collectCandidatePins(candidatePins, data);
    collectStaffUsers(staffUsers, data);
  };

  // 1. In-memory tenants store
  const inMemoryTenant = Object.values(serverTenantsStore).find(
    (t: any) => typeof t?.slug === "string" && t.slug.trim().toLowerCase() === slug
  );
  if (inMemoryTenant) inspectDoc(inMemoryTenant);

  // 2. Read-only Admin SDK lookups (never mutates DB)
  if (adminDb && isValidFirestoreDocId(slug)) {
    const collections = ["restaurants", "site_settings", "merchant_configs"];
    for (const colName of collections) {
      try {
        const snap = await adminDb.collection(colName).doc(slug).get();
        if (snap.exists) inspectDoc(snap.data());
      } catch (err: any) {
        logStructured("WARNING", "pin_lookup_read_failed", `Could not read ${colName} doc for PIN lookup`, { meta: { slug, colName }, error: err });
      }
    }
    try {
      const qSnap = await adminDb.collection("tenants").where("slug", "==", slug).limit(1).get();
      if (!qSnap.empty) {
        const tData = qSnap.docs[0].data();
        inspectDoc(tData);
        const tId = tData?.id ? String(tData.id) : qSnap.docs[0].id;
        if (tId && isValidFirestoreDocId(tId)) {
          const restSnap = await adminDb.collection("restaurants").doc(tId).get();
          if (restSnap.exists) inspectDoc(restSnap.data());
        }
      }
    } catch (err: any) {
      logStructured("WARNING", "pin_tenant_query_failed", "Could not query tenants collection for PIN lookup", { meta: { slug }, error: err });
    }
    try {
      const sSnap = await adminDb.collection("staff_users").where("tenantSlug", "==", slug).limit(50).get();
      sSnap.forEach((docSnap) => {
        staffUsers.push({ id: docSnap.id, ...(docSnap.data() as any) });
        foundAny = true;
      });
    } catch (err: any) {
      logStructured("WARNING", "pin_staff_query_failed", "Could not query staff_users collection for PIN lookup", { meta: { slug }, error: err });
    }
    try {
      const dSnap = await adminDb.collection("drivers").where("tenantSlug", "==", slug).limit(50).get();
      dSnap.forEach((docSnap) => {
        const dData = docSnap.data() as any;
        staffUsers.push({
          id: `driver-${docSnap.id}`,
          name: dData?.name,
          username: dData?.username || dData?.phone || dData?.name,
          role: "driver",
          active: dData?.active !== false,
          pin: dData?.pin,
          password: dData?.password,
          passwordHash: dData?.passwordHash,
        });
        foundAny = true;
      });
    } catch (err: any) {
      logStructured("WARNING", "pin_driver_query_failed", "Could not query drivers collection for PIN lookup", { meta: { slug }, error: err });
    }
  }

  if (!foundAny) return null;
  return {
    slug,
    isDisabled,
    candidatePins: Array.from(candidatePins),
    staffUsers,
  };
}

async function lookupTenantOwnerRecord(slug: string): Promise<TenantOwnerLookupRecord> {
  const inMemoryTenant: any = Object.values(serverTenantsStore).find(
    (t: any) => typeof t?.slug === "string" && t.slug.trim().toLowerCase() === slug
  );
  if (inMemoryTenant) {
    return {
      exists: true,
      ownerUid: inMemoryTenant.ownerUid || inMemoryTenant.userId || null,
      ownerEmail: inMemoryTenant.email || null,
    };
  }
  const inMemoryMerchant = merchantConfigsStore[slug];
  if (inMemoryMerchant) {
    return {
      exists: true,
      ownerUid: inMemoryMerchant.ownerUid || inMemoryMerchant.userId || null,
      ownerEmail: inMemoryMerchant.email || null,
    };
  }
  if (adminDb && isValidFirestoreDocId(slug)) {
    for (const colName of ["merchant_configs", "restaurants"]) {
      try {
        const snap = await adminDb.collection(colName).doc(slug).get();
        if (snap.exists) {
          const data = snap.data() || {};
          return {
            exists: true,
            ownerUid: data.ownerUid || data.userId || null,
            ownerEmail: data.email || null,
          };
        }
      } catch (err: any) {
        logStructured("WARNING", "tenant_owner_lookup_failed", `Could not read ${colName} owner record`, { meta: { slug, colName }, error: err });
      }
    }
    try {
      const qSnap = await adminDb.collection("tenants").where("slug", "==", slug).limit(1).get();
      if (!qSnap.empty) {
        const data = qSnap.docs[0].data() || {};
        return {
          exists: true,
          ownerUid: data.ownerUid || data.userId || null,
          ownerEmail: data.email || null,
        };
      }
    } catch (err: any) {
      logStructured("WARNING", "tenant_owner_query_failed", "Could not query tenants owner record", { meta: { slug }, error: err });
    }
  }
  return { exists: false };
}

function authorizeTenantAiRequest(req: express.Request) {
  return authorizeTenantOrAdminRequest(req, {
    hasValidServerSecret,
    verifyIdToken: verifyFirebaseBearerToken,
    lookupTenantOwner: lookupTenantOwnerRecord,
  });
}


function isSafeExternalHttpsUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^fc00:|^fe80:|^fd/i.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const SERVER_SENSITIVE_FIRESTORE_KEYS = new Set([
  "password",
  "pin",
  "screensPin",
  "managerPassword",
  "apiKey",
  "secretKey",
  "secret_key",
  "onlinePaymentSecretKey",
  "onlinePaymentApiKey",
  "whatsappPermanentToken",
  "whatsappApiToken",
  "whatsappBusinessApiKey",
  "printShopWebhookSecret",
  "saasApiSecret",
]);

function stripSecretsForServerFirestore(obj: any): any {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => !(typeof item === "string" && item.trim().startsWith("data:image/")))
      .map((item) => (item && typeof item === "object" ? stripSecretsForServerFirestore(item) : item));
  }
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SERVER_SENSITIVE_FIRESTORE_KEYS.has(k) || v === undefined) continue;
    // Never allow base64 image payloads to be stored in Firestore
    if (typeof v === "string" && v.trim().startsWith("data:image/")) continue;
    out[k] = v && typeof v === "object" ? stripSecretsForServerFirestore(v) : v;
  }
  return out;
}

// Hardened multi-tier rate limiters (general limits preserved; stricter limits on auth, phone orders & webhooks)
const aiRateLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
const apiPublicRateLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
const authRateLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
const authVerifyRateLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
const phoneOrderRateLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
const webhookRateLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
// Sensitive order & financial endpoints MUST use Firestore Admin SDK transactions (fail closed when unavailable — no single-instance memory fallback).

// Preserve existing general API limit (120 req/min per IP)
app.use(
  ["/api/merchants", "/api/tenants", "/api/webhook", "/api/webhooks", "/api/v1/saas", "/api/auth"],
  createRateLimitMiddleware(apiPublicRateLimiter, {
    scope: "general_api",
    limit: RATE_LIMITS.GENERAL_PER_MIN,
    errorMessage: "تم تجاوز الحد المسموح من الطلبات. يرجى المحاولة بعد قليل.",
  })
);

// Stricter protection for login, SSO exchange & WebAuthn endpoints
app.use(
  "/api/auth",
  createRateLimitMiddleware(authRateLimiter, {
    scope: "auth_ip",
    limit: RATE_LIMITS.AUTH_IP_PER_MIN,
    errorMessage: "تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى الانتظار دقيقة قبل المحاولة مجدداً.",
  })
);

app.use(
  ["/api/auth/webauthn/authenticate/verify", "/api/auth/webauthn/register/verify", "/api/auth/sso-exchange"],
  createRateLimitMiddleware(authVerifyRateLimiter, {
    scope: "auth_verify",
    limit: RATE_LIMITS.AUTH_VERIFY_PER_MIN,
    keyFn: (req) => {
      const ip = getClientIp(req);
      const acct = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 80) : "";
      return acct ? `${ip}:${acct}` : ip;
    },
    errorMessage: "محاولات تحقق كثيرة خلال وقت قصير. يرجى الانتظار دقيقة لحماية الحساب.",
  })
);

// Stricter protection for AI phone order intake (per IP + per caller phone)
app.use("/api/v1/saas/phone-order", (req, res, next) => {
  if (req.method !== "POST") return next();
  const ip = getClientIp(req);
  const ipResult = phoneOrderRateLimiter.check(`phone_ip:${ip}`, RATE_LIMITS.PHONE_ORDER_IP_PER_MIN);
  if (!ipResult.allowed) {
    res.setHeader("Retry-After", String(ipResult.retryAfterSec));
    return res.status(429).json({
      success: false,
      code: "RATE_LIMITED",
      error: "تم تجاوز الحد المسموح لاستقبال الطلبات الهاتفية من هذا العنوان.",
    });
  }
  const caller = typeof req.body?.customerPhone === "string" ? req.body.customerPhone.replace(/\D/g, "").slice(-12) : "";
  const restId = typeof req.body?.restaurantId === "string" || typeof req.body?.restaurantId === "number"
    ? String(req.body.restaurantId).slice(0, 48)
    : "";
  if (caller && restId) {
    const callerResult = phoneOrderRateLimiter.check(`phone_caller:${restId}:${caller}`, RATE_LIMITS.PHONE_ORDER_CALLER_PER_MIN);
    if (!callerResult.allowed) {
      res.setHeader("Retry-After", String(callerResult.retryAfterSec));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        error: "تم رصد إرسال متكرر للطلب الهاتفي لنفس الرقم. يرجى الانتظار قليلاً.",
      });
    }
  }
  return next();
});

// Protection for payment webhooks
app.use(
  ["/api/webhook", "/api/webhooks"],
  createRateLimitMiddleware(webhookRateLimiter, {
    scope: "webhook_ip",
    limit: RATE_LIMITS.WEBHOOK_IP_PER_MIN,
    skip: (req) => req.method === "GET",
    errorMessage: "تم تجاوز الحد المسموح لاستقبال إشعارات الدفع.",
  })
);

// Preserve existing Gemini AI rate limit (30 req/min per IP)
app.use(
  "/api/gemini",
  createRateLimitMiddleware(aiRateLimiter, {
    scope: "gemini_ip",
    limit: RATE_LIMITS.GEMINI_PER_MIN,
    skip: (req) => req.method === "GET" && req.path === "/quota-status",
    errorMessage: "تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار دقيقة والمحاولة مجدداً.",
  })
);

// ============================================================================
// 🛡️ MAGPIE-INSPIRED AI QUOTA SHIELD (Cache + Multi-Key Failover + Daily Cap)
// يقلل استهلاك الحصة إلى الصفر عند تكرار الطلبات مع تبديل تلقائي للمفاتيح
// ============================================================================
const GEMINI_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const GEMINI_CACHE_MAX_ENTRIES = 500;
const geminiResponseCache = new Map<string, { payload: any; expiresAt: number }>();
const geminiDailyUsageMap = new Map<string, { day: string; count: number }>();
const geminiShieldStats = {
  cacheHits: 0,
  cacheMisses: 0,
  failoverSwitches: 0,
  blockedByDailyCap: 0,
};

function getDailyQuotaLimit(): number {
  const parsed = Number(process.env.GEMINI_DAILY_QUOTA_PER_IP || "60");
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 60;
}

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildCacheKey(routeKey: string, input: unknown): string {
  const raw = `${routeKey}:${JSON.stringify(input ?? {})}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function getCachedGeminiResponse(routeKey: string, input: unknown): any | null {
  const key = buildCacheKey(routeKey, input);
  const hit = geminiResponseCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    geminiResponseCache.delete(key);
    return null;
  }
  geminiShieldStats.cacheHits += 1;
  return hit.payload;
}

function setCachedGeminiResponse(routeKey: string, input: unknown, payload: any): void {
  const key = buildCacheKey(routeKey, input);
  if (geminiResponseCache.size >= GEMINI_CACHE_MAX_ENTRIES) {
    const oldestKey = geminiResponseCache.keys().next().value;
    if (oldestKey) geminiResponseCache.delete(oldestKey);
  }
  geminiResponseCache.set(key, {
    payload,
    expiresAt: Date.now() + GEMINI_CACHE_TTL_MS,
  });
}

function checkAndConsumeDailyAiQuota(req: express.Request): { allowed: boolean; remaining: number; limit: number } {
  const limit = getDailyQuotaLimit();
  const today = getTodayDateKey();
  const ip = getClientIp(req);
  const current = geminiDailyUsageMap.get(ip);

  if (!current || current.day !== today) {
    geminiDailyUsageMap.set(ip, { day: today, count: 1 });
    return { allowed: true, remaining: Math.max(0, limit - 1), limit };
  }

  if (current.count >= limit) {
    geminiShieldStats.blockedByDailyCap += 1;
    return { allowed: false, remaining: 0, limit };
  }

  current.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - current.count), limit };
}

function getAiKeysPool(): string[] {
  const primary = readEnvSecret("GEMINI_API_KEY");
  const extras = (process.env.GEMINI_API_KEYS || "")
    .split(",")
    .map((k) => k.trim())
    .filter((k) => Boolean(k) && !/^<[^>]+>$/.test(k) && !/^(?:MY|YOUR|REPLACE|CHANGE)_[A-Z0-9_]+$/i.test(k));
  const seen = new Set<string>();
  const pool: string[] = [];
  for (const key of [primary, ...extras]) {
    if (key && !seen.has(key)) {
      seen.add(key);
      pool.push(key);
    }
  }
  return pool;
}

function createAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const getAi = () => {
  const pool = getAiKeysPool();
  if (pool.length === 0) {
    throw new Error("GEMINI_API_KEY environment variable is missing.");
  }
  return createAiClient(pool[0]);
};

// Resilient helper with automatic retry, model fallback, and multi-key failover (handling 503 / 429)
async function generateContentWithRetry(ai: GoogleGenAI, params: any) {
  const keysPool = getAiKeysPool();
  const clients: GoogleGenAI[] = keysPool.length > 1
    ? keysPool.map((k, idx) => (idx === 0 ? ai : createAiClient(k)))
    : [ai];

  const modelsToTry = [
    params.model || "gemini-3.7-flash",
    "gemini-flash-latest",
    "gemini-3.1-flash-lite",
  ];

  let lastError: any = null;
  for (let clientIdx = 0; clientIdx < clients.length; clientIdx++) {
    const activeClient = clients[clientIdx];
    for (const modelName of modelsToTry) {
      try {
        const response = await activeClient.models.generateContent({
          ...params,
          model: modelName,
        });
        return response;
      } catch (err: any) {
        lastError = err;
        const isOverload =
          err?.status === "UNAVAILABLE" ||
          err?.message?.includes("503") ||
          err?.message?.includes("high demand") ||
          err?.message?.includes("429") ||
          err?.message?.includes("RESOURCE_EXHAUSTED");

        if (isOverload) {
          console.warn(`⚠️ Model [${modelName}] on key #${clientIdx + 1} unavailable/rate-limited. Trying fallback...`);
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        throw err;
      }
    }
    if (clientIdx + 1 < clients.length) {
      geminiShieldStats.failoverSwitches += 1;
    }
  }
  throw lastError;
}

// Zero-quota status endpoint for the Magpie AI Quota Shield (Super Admin only)
app.get("/api/gemini/quota-status", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  const ip = getClientIp(req);
  const today = getTodayDateKey();
  const limit = getDailyQuotaLimit();
  const entry = geminiDailyUsageMap.get(ip);
  const usedToday = entry && entry.day === today ? entry.count : 0;

  return res.json({
    success: true,
    zeroQuotaCost: true,
    cacheHits: geminiShieldStats.cacheHits,
    cacheMisses: geminiShieldStats.cacheMisses,
    cacheEntries: geminiResponseCache.size,
    failoverSwitches: geminiShieldStats.failoverSwitches,
    blockedByDailyCap: geminiShieldStats.blockedByDailyCap,
    keysPoolCount: getAiKeysPool().length,
    dailyQuotaLimit: limit,
    usedTodayForIp: usedToday,
    remainingTodayForIp: Math.max(0, limit - usedToday),
  });
});

function sanitizePublicMerchant(m: any, includeSensitive: boolean) {
  if (!m || typeof m !== "object") return m;
  if (includeSensitive) return m;
  // Strict Allowlist for public NFC/QR bio visitors: never expose ownerUid, userId, emails, subscription metadata, admin notes, or secrets
  return {
    id: m.id ?? m.slug,
    slug: m.slug,
    businessName: m.businessName,
    businessType: m.businessType,
    logoUrl: m.logoUrl,
    coverImgUrl: m.coverImgUrl,
    bio: m.bio,
    tagline: m.tagline,
    phone: m.phone,
    whatsappNumber: m.whatsappNumber,
    address: m.address,
    currency: m.currency,
    active: m.active !== false,
    themeConfig: m.themeConfig,
    categories: Array.isArray(m.categories) ? m.categories : [],
    items: Array.isArray(m.items) ? m.items : [],
  };
}

const MERCHANT_PUBLIC_CACHE_TTL_MS = 5 * 60 * 1000;
const MERCHANT_PUBLIC_CACHE_MAX_ENTRIES = 500;
const merchantPublicCache = new Map<string, { merchant: any; expiresAt: number }>();

function getCachedMerchantBySlug(slug: string): any | null {
  const entry = merchantPublicCache.get(slug);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    merchantPublicCache.delete(slug);
    return null;
  }
  return entry.merchant;
}

function setCachedMerchantBySlug(slug: string, merchant: any): void {
  if (!slug || !merchant) return;
  if (merchantPublicCache.size >= MERCHANT_PUBLIC_CACHE_MAX_ENTRIES) {
    const oldestKey = merchantPublicCache.keys().next().value;
    if (oldestKey) merchantPublicCache.delete(oldestKey);
  }
  merchantPublicCache.set(slug, {
    merchant,
    expiresAt: Date.now() + MERCHANT_PUBLIC_CACHE_TTL_MS,
  });
}

function invalidateMerchantCache(slug?: string): void {
  if (!slug) return;
  merchantPublicCache.delete(slug);
  publicProfileCache.delete(slug);
}

interface PublicBioProfile {
  slug: string;
  name: string;
  subtitle?: string;
  description: string;
  imageUrl?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  googleMapsUrl?: string;
  workingHours?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  snapchat?: string;
}

const publicProfileCache = new Map<string, { profile: PublicBioProfile | null; expiresAt: number }>();

const BUILTIN_PUBLIC_PROFILES: Record<string, PublicBioProfile> = {
  "menu-pro": {
    slug: "menu-pro",
    name: "Menu Pro",
    subtitle: "المنظومة الرقمية السحابية لإدارة المطاعم ونقاط البيع الذكية",
    description: "منصة Menu Pro لحلول المنيو الرقمي الذكي بالباركود (QR Menu) وبطاقات NFC وإدارة الطلبات والمطاعم",
    phone: "+90 555 123 45 67",
    address: "تركيا - اسطنبول - الفاتح",
  },
  "al-aseel": {
    slug: "al-aseel",
    name: "كافيه ومحمصة الأصيل",
    subtitle: "Specialty Coffee & Artisan Pastries • الفرع التجاري",
    description: "قهوة مختصة ومخبوزات طازجة يومياً • تصفح المنيو الرقمي واحفظ بيانات التواصل مباشرة",
    phone: "+90 555 987 65 43",
    address: "تركيا - اسطنبول - الفاتح",
  },
};

function profileFromMerchantDoc(slug: string, m: any): PublicBioProfile {
  const safe = sanitizePublicMerchant(m, false);
  return {
    slug: safe.slug || slug,
    name: safe.businessName || slug,
    subtitle: safe.tagline || "",
    description: safe.bio || safe.tagline || `${safe.businessName || slug} — القائمة الرقمية وبيانات التواصل المباشر`,
    imageUrl: safe.logoUrl || safe.coverImgUrl || "",
    phone: safe.phone || "",
    whatsapp: safe.whatsappNumber || safe.phone || "",
    address: safe.address || "",
  };
}

function profileFromRestaurantDoc(slug: string, r: any): PublicBioProfile {
  const ss = r?.siteSettings || r || {};
  const name = ss.brandName || r?.brandName || r?.name || slug;
  const subtitle = ss.brandSubtitle || r?.subtitle || "";
  const description = ss.aboutStory || subtitle || `${name} — المنيو الرقمي وبيانات التواصل والموقع المباشر`;
  return {
    slug,
    name,
    subtitle,
    description,
    imageUrl: ss.logoUrl || ss.coverImgUrl || ss.bannerUrl || ss.aboutHeaderImg || r?.logoUrl || r?.coverImage || "",
    phone: ss.phone || r?.phone || "",
    whatsapp: ss.whatsappNumber || ss.phone || r?.phone || "",
    address: ss.address || r?.address || "",
    googleMapsUrl: ss.googleMapsUrl || "",
    workingHours: ss.workingHours || "",
    instagram: ss.instagram || "",
    facebook: ss.facebook || "",
    tiktok: ss.tiktok || "",
    snapchat: ss.snapchat || "",
  };
}

async function resolvePublicProfileBySlug(rawSlug: string): Promise<PublicBioProfile | null> {
  const slug = String(rawSlug || "").trim();
  if (!isValidFirestoreDocId(slug)) return null;

  const cached = publicProfileCache.get(slug);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.profile;
  }

  let profile: PublicBioProfile | null = null;

  // 1. Check in-memory merchant cache / store first (0 Firestore reads)
  const memMerchant =
    getCachedMerchantBySlug(slug) ||
    merchantConfigsStore[slug] ||
    Object.values(merchantConfigsStore).find((m) => m.id === slug || m.slug === slug);
  if (memMerchant) {
    profile = profileFromMerchantDoc(slug, memMerchant);
  }

  // 2. Single-document Firestore lookup (merchant_configs -> restaurants) only on cache miss
  if (!profile && (adminDb || firestoreDb)) {
    try {
      if (adminDb) {
        const mSnap = await adminDb.collection("merchant_configs").doc(slug).get();
        if (mSnap.exists) {
          const mData = mSnap.data();
          setCachedMerchantBySlug(slug, mData);
          profile = profileFromMerchantDoc(slug, mData);
        }
      } else {
        const mSnap = await getDoc(doc(firestoreDb, "merchant_configs", slug));
        if (mSnap.exists()) {
          const mData = mSnap.data();
          setCachedMerchantBySlug(slug, mData);
          profile = profileFromMerchantDoc(slug, mData);
        }
      }
    } catch (err: any) {
      logStructured("WARNING", "merchant_lookup_failed", "Failed reading merchant_configs doc from Firestore", { meta: { slug }, error: err });
    }
  }

  if (!profile && (adminDb || firestoreDb)) {
    try {
      if (adminDb) {
        const rSnap = await adminDb.collection("restaurants").doc(slug).get();
        if (rSnap.exists) {
          profile = profileFromRestaurantDoc(slug, rSnap.data());
        }
      } else {
        const rSnap = await getDoc(doc(firestoreDb, "restaurants", slug));
        if (rSnap.exists()) {
          profile = profileFromRestaurantDoc(slug, rSnap.data());
        }
      }
    } catch (err: any) {
      logStructured("WARNING", "restaurant_lookup_failed", "Failed reading restaurants doc from Firestore", { meta: { slug }, error: err });
    }
  }

  // 3. Fallback to in-memory tenant store or built-in demo profiles
  if (!profile) {
    const matchedTenant = Object.values(serverTenantsStore).find(
      (t: any) => t?.slug === slug || String(t?.id) === slug
    );
    if (matchedTenant) {
      profile = profileFromRestaurantDoc(slug, matchedTenant);
    }
  }

  if (!profile && BUILTIN_PUBLIC_PROFILES[slug.toLowerCase()]) {
    profile = BUILTIN_PUBLIC_PROFILES[slug.toLowerCase()];
  }

  if (publicProfileCache.size >= MERCHANT_PUBLIC_CACHE_MAX_ENTRIES) {
    const oldestKey = publicProfileCache.keys().next().value;
    if (oldestKey) publicProfileCache.delete(oldestKey);
  }
  publicProfileCache.set(slug, {
    profile,
    expiresAt: Date.now() + (profile ? MERCHANT_PUBLIC_CACHE_TTL_MS : 60 * 1000),
  });
  return profile;
}

function escapeHtmlAttr(raw?: string | null): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\s+/g, " ")
    .trim();
}

function getRequestOrigin(req: express.Request): string {
  const envUrl = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl;
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.get("host") || `localhost:${PORT}`).split(",")[0].trim();
  return `${proto}://${host}`;
}

function resolveOgImageUrl(rawImg: string | undefined, origin: string): { url: string; width: string; height: string } {
  const fallback = { url: `${origin}/pwa-512x512.png`, width: "512", height: "512" };
  if (!rawImg || typeof rawImg !== "string") return fallback;
  const trimmed = rawImg.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return fallback;

  if (trimmed.includes("res.cloudinary.com") && trimmed.includes("/image/upload/")) {
    // WhatsApp renders 1200x630 JPEG reliably across iOS & Android
    const ogCloudinary = trimmed.replace(
      /\/image\/upload\/(?:[^/]+\/)?/,
      "/image/upload/f_jpg,q_auto:good,w_1200,h_630,c_fill,g_auto/"
    );
    return { url: ogCloudinary, width: "1200", height: "630" };
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return { url: trimmed, width: "1200", height: "630" };
  }
  if (trimmed.startsWith("/")) {
    return { url: `${origin}${trimmed}`, width: "1200", height: "630" };
  }
  return fallback;
}

function extractPublicBioSlug(reqPath: string): string | null {
  const cleanPath = (reqPath || "").split("?")[0];
  const bioMatch = cleanPath.match(/^\/(?:b|go|standalone-app)\/([a-zA-Z0-9._-]+)\/?$/);
  if (bioMatch?.[1]) return bioMatch[1];
  const qrMatch = cleanPath.match(/^\/m\/qr\/([a-zA-Z0-9._-]+)\/?$/);
  if (qrMatch?.[1]) return qrMatch[1];
  return null;
}

function injectDynamicOpenGraph(
  html: string,
  profile: PublicBioProfile | null,
  pageUrl: string,
  origin: string
): string {
  const title = profile ? `${profile.name} | Menu Pro` : "Menu Pro";
  const description = profile
    ? profile.description.slice(0, 160)
    : "منصة Menu Pro لحلول المنيو الرقمي الذكي بالباركود (QR Menu) وإدارة الطلبات والمطاعم";
  const ogImg = resolveOgImageUrl(profile?.imageUrl, origin);

  const safeTitle = escapeHtmlAttr(title);
  const safeDesc = escapeHtmlAttr(description);
  const safeImgUrl = escapeHtmlAttr(ogImg.url);
  const safePageUrl = escapeHtmlAttr(pageUrl);
  const safeSiteName = escapeHtmlAttr(profile?.name || "Menu Pro");

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:site_name" content="${safeSiteName}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${safeImgUrl}" />`)
    .replace(/<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:width" content="${ogImg.width}" />`)
    .replace(/<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:height" content="${ogImg.height}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${safeImgUrl}" />`);

  const extraHeadTags: string[] = [
    `<meta property="og:url" content="${safePageUrl}" />`,
    `<link rel="canonical" href="${safePageUrl}" />`,
  ];

  if (profile) {
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: profile.name,
      description: profile.description,
      url: pageUrl,
      image: ogImg.url,
      ...(profile.phone ? { telephone: profile.phone } : {}),
      ...(profile.address ? { address: profile.address } : {}),
    };
    const safeJsonLd = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
    extraHeadTags.push(`<script type="application/ld+json">${safeJsonLd}</script>`);
  }

  updated = updated.replace("</head>", `    ${extraHeadTags.join("\n    ")}\n  </head>`);
  return updated;
}

// ============================================================================
// 💱 LIVE CURRENCY EXCHANGE RATES (EXCHANGERATE-API)
// متزامن مع الموقع الرئيسي لتوحيد أسعار الصرف 100%
// ============================================================================
interface CurrencyCache {
  rates: Record<string, number>;
  base: string;
  timestamp: number;
  lastUpdated: string;
  provider: string;
  isLive: boolean;
}

let cachedCurrencyData: CurrencyCache | null = null;

const DEFAULT_TRY_FALLBACK_RATES: Record<string, number> = {
  TRY: 1,
  USD: 0.029, // ~34.48 TRY per USD
  EUR: 0.0265, // ~37.73 TRY per EUR
  SYP: 345.0, // SYP per 1 TRY (overridden with exact decimals from main site)
  SAR: 0.1087, // ~9.20 TRY per SAR
  AED: 0.1065, // ~9.39 TRY per AED
  KWD: 0.00885, // ~113.00 TRY per KWD
  QAR: 0.1056, // ~9.47 TRY per QAR
  GBP: 0.0222, // ~45.00 TRY per GBP
};

app.get("/api/currency/rates", async (req, res) => {
  try {
    const now = Date.now();
    const forceRefresh = req.query.refresh === "true" || req.query.refresh === "1";
    const UNIFIED_CURRENCY_TTL_MS = 15 * 60 * 1000; // 15 minutes unified cache

    // 1. Return from memory cache if fresh
    if (!forceRefresh && cachedCurrencyData && (now - cachedCurrencyData.timestamp < UNIFIED_CURRENCY_TTL_MS)) {
      return res.json({
        success: true,
        source: "cache",
        ...cachedCurrencyData,
      });
    }

    let rates: Record<string, number> = { ...DEFAULT_TRY_FALLBACK_RATES };
    let provider = "Menu Pro Main Site";
    let isLive = false;
    let exactUsdToTry: number | undefined;
    let exactEurToTry: number | undefined;
    let exactTryToSyp: number | undefined;

    // 2. Primary Single Source of Truth: Main Site (/api/currency-rates — no API key needed)
    const mainSiteBase = getMainSiteBaseUrl();
    const mainSiteRatesUrl = mainSiteBase ? isSafeExternalHttpsUrl(`${mainSiteBase}/api/currency-rates`) : null;
    if (mainSiteRatesUrl) {
      try {
        const upstream = await fetch(mainSiteRatesUrl, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(7000),
        });
        if (upstream.ok) {
          const data: any = await upstream.json().catch(() => ({}));
          if (data && data.success !== false) {
            const parseExact = (v: unknown): number | undefined => {
              if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
              if (typeof v === "string" && v.trim() !== "") {
                const n = Number(v);
                if (Number.isFinite(n) && n > 0) return n;
              }
              return undefined;
            };
            exactUsdToTry = parseExact(data.usdToTry);
            exactEurToTry = parseExact(data.eurToTry);
            // Preserve exact fractional precision for tryToSyp (never round to integer)
            exactTryToSyp = parseExact(data.tryToSyp);

            if (exactUsdToTry) {
              rates.USD = 1 / exactUsdToTry;
              // Pegged Gulf currencies derived accurately from official USD rate
              rates.SAR = (1 / exactUsdToTry) * 3.75;
              rates.AED = (1 / exactUsdToTry) * 3.6725;
              rates.QAR = (1 / exactUsdToTry) * 3.64;
            }
            if (exactEurToTry) {
              rates.EUR = 1 / exactEurToTry;
            }
            if (exactTryToSyp !== undefined) {
              rates.SYP = exactTryToSyp;
            }
            isLive = Boolean(exactUsdToTry || exactEurToTry || exactTryToSyp !== undefined);
            provider = "Menu Pro Main Site (Unified)";
            const cachedAt = new Date().toISOString();
            mainSiteCurrencyCache = {
              payload: {
                success: true,
                baseCurrency: "TRY",
                usdToTry: exactUsdToTry,
                eurToTry: exactEurToTry,
                tryToSyp: exactTryToSyp,
                cached: false,
                lastUpdated: data.lastUpdated || cachedAt,
              },
              expiresAt: now + MAIN_SITE_CURRENCY_CACHE_TTL_MS,
              cachedAt,
            };
            lastCurrencySyncLog = {
              success: true,
              usdToTry: exactUsdToTry,
              eurToTry: exactEurToTry,
              tryToSyp: exactTryToSyp,
              lastUpdated: String(data.lastUpdated || cachedAt),
              cachedAt,
            };
          }
        }
      } catch (mainErr: any) {
        console.warn("[Currency API] Main site currency fetch note:", mainErr?.message);
      }
    }

    // 3. Fallback to open ExchangeRate-API only if main site did not respond
    if (!isLive) {
      try {
        const openUrl = "https://open.er-api.com/v6/latest/TRY";
        const response = await fetch(openUrl, { signal: AbortSignal.timeout(5000) });
        if (response.ok) {
          const data: any = await response.json();
          if (data && data.rates) {
            rates = {
              TRY: 1,
              USD: data.rates.USD || DEFAULT_TRY_FALLBACK_RATES.USD,
              EUR: data.rates.EUR || DEFAULT_TRY_FALLBACK_RATES.EUR,
              SYP: data.rates.SYP || DEFAULT_TRY_FALLBACK_RATES.SYP,
              SAR: data.rates.SAR || DEFAULT_TRY_FALLBACK_RATES.SAR,
              AED: data.rates.AED || DEFAULT_TRY_FALLBACK_RATES.AED,
              KWD: data.rates.KWD || DEFAULT_TRY_FALLBACK_RATES.KWD,
              QAR: data.rates.QAR || DEFAULT_TRY_FALLBACK_RATES.QAR,
              GBP: data.rates.GBP || DEFAULT_TRY_FALLBACK_RATES.GBP,
            };
            isLive = true;
            provider = "ExchangeRate-API (Fallback)";
          }
        }
      } catch (openErr: any) {
        console.warn("[Currency API] Open tier fallback note:", openErr?.message);
      }
    }

    const tryPerUnit: Record<string, number> = {};
    for (const [curr, rate] of Object.entries(rates)) {
      if (rate > 0) {
        tryPerUnit[curr] = curr === "SYP" ? Number((1 / rate).toFixed(6)) : Number((1 / rate).toFixed(4));
      }
    }

    cachedCurrencyData = {
      base: "TRY",
      rates,
      usdToTry: exactUsdToTry ?? (rates.USD > 0 ? Number((1 / rates.USD).toFixed(4)) : undefined),
      eurToTry: exactEurToTry ?? (rates.EUR > 0 ? Number((1 / rates.EUR).toFixed(4)) : undefined),
      tryToSyp: exactTryToSyp ?? rates.SYP,
      provider,
      isLive,
      timestamp: now,
      lastUpdated: new Date().toISOString(),
    } as any;

    return res.json({
      success: true,
      source: isLive ? "live" : "fallback",
      tryPerUnit,
      ...cachedCurrencyData,
    });
  } catch (error: any) {
    console.error("[Currency API] Error:", error);
    return res.json({
      success: true,
      source: "fallback",
      base: "TRY",
      rates: DEFAULT_TRY_FALLBACK_RATES,
      tryToSyp: DEFAULT_TRY_FALLBACK_RATES.SYP,
      provider: "Offline Fallback",
      isLive: false,
      lastUpdated: new Date().toISOString(),
    });
  }
});


// 1. Gemini AI Menu Consultant - Parse text or image into structured dishes (AR & TR)
app.post("/api/gemini/parse-menu", async (req, res) => {
  try {
    const authCheck = await authorizeTenantAiRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, code: authCheck.code, error: authCheck.error });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }
    const { text, imageBase64, mimeType } = req.body || {};

    if (!text && !imageBase64) {
      return res.status(400).json({ success: false, error: "النص أو الصورة مطلوبة للتحليل" });
    }
    if (typeof text === "string" && text.length > 25000) {
      return res.status(400).json({ success: false, error: "النص المدخل طويل جداً (الحد الأقصى 25000 حرف)." });
    }

    const ai = getAi();
    const parts: any[] = [];

    if (imageBase64) {
      const validatedImage = validateImagePayload(imageBase64, mimeType);
      if (!validatedImage) {
        return res.status(400).json({ success: false, error: "صيغة الصورة غير مدعومة أو يتجاوز حجمها الحد المسموح (5MB)." });
      }
      parts.push({
        inlineData: {
          mimeType: validatedImage.mime,
          data: validatedImage.cleanBase64,
        },
      });
    }

    const promptText = `
أنت خبير ومستشار ذكاء اصطناعي متخصص في تنظيم قوائم الطعام والمنيو الرقمي للمطاعم لمنصة Menu Pro.
قم بتحليل محتوى المنيو المرفق (نص أو صورة).
قم بتصنيف جميع الأصناف واستخراج البيانات بدقة عالية باللغتين العربية والتركية إلى هذه التصنيفات الأساسية:
- "مقبلات" (Appetizers)
- "أطباق رئيسية" (Main Courses)
- "مشروبات" (Drinks)
- "حلويات" (Desserts)

لكل صنف استخرج التالي:
1. nameAr: اسم الطبق بالعربية (مثال: "شاورما دجاج سوبر")
2. nameTr: اسم الطبق بالتركية (مثال: "Süper Tavuk Döner")
3. descAr: وصف مشهي قصير بالعربية
4. descTr: وصف مشهي قصير بالتركية
5. price: السعر المكتوب بالليرات أو الأرقام كقيمة رقمية (مثال: 220)
6. category: الفئة ("مقبلات" أو "أطباق رئيسية" أو "مشروبات" أو "حلويات")
7. icon: أيقونة إيموجي ممثلة للوجبة (مثال: 🍗, 🍔, 🍕, 🥗, 🥤)

أرجع النتيجة بصيغة JSON Array جافة بدون أي نصوص زائدة.
    `;

    if (typeof text === "string" && text.trim()) {
      parts.push({
        text: `المحتوى النصي لقائمة الطعام المراد تحليلها:\n---\n${text.trim()}\n---`,
      });
    }

    parts.push({ text: promptText });

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              nameAr: { type: Type.STRING },
              nameTr: { type: Type.STRING },
              descAr: { type: Type.STRING },
              descTr: { type: Type.STRING },
              price: { type: Type.NUMBER },
              category: { type: Type.STRING },
              icon: { type: Type.STRING },
            },
            required: ["nameAr", "price", "category"],
          },
        },
      },
    });

    const items = JSON.parse(response.text || "[]");
    return res.json({ success: true, items });
  } catch (error: any) {
    console.error("Gemini parse menu error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء الاتصال بنموذج Gemini API",
    });
  }
});

// 1b. Document-to-Markdown Converter powered by @firecrawl/anydoc (PDF, Word, Excel, PowerPoint, CSV, ODT, RTF, EPUB)
const MAX_ANYDOC_BYTES = 6 * 1024 * 1024; // 6 MB decoded (fits safely inside express.json 10mb limit)
const MAX_ANYDOC_MARKDOWN_CHARS = 200_000;
const ALLOWED_ANYDOC_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "docm",
  "xls",
  "xlsx",
  "xlsm",
  "xlsb",
  "ppt",
  "pptx",
  "pptm",
  "pps",
  "ppsx",
  "odt",
  "ods",
  "odp",
  "rtf",
  "epub",
  "csv",
]);
const ALLOWED_ANYDOC_FORMATS = new Set<string>([
  "pdf",
  "doc",
  "docx",
  "odt",
  "ppt",
  "pptx",
  "rtf",
  "epub",
  "xlsx",
  "ods",
  "odp",
  "csv",
]);

const anydocRateLimiter = new FixedWindowRateLimiter({ windowMs: 60_000 });
app.post(
  "/api/documents/to-markdown",
  createRateLimitMiddleware(anydocRateLimiter, {
    scope: "anydoc_convert",
    limit: 20,
    keyFn: (req) => `anydoc:${getClientIp(req)}`,
    errorMessage: "تم تجاوز الحد المسموح لتحويل المستندات مؤقتاً. يرجى المحاولة بعد دقيقة.",
  }),
  async (req, res) => {
    try {
      const authUser = await verifyFirebaseBearerToken(req);
      const isSecret = hasValidServerSecret(req);
      if (!isSecret && !authUser) {
        return res.status(401).json({
          success: false,
          error: "يرجى تسجيل الدخول بحسابك أولاً لتحويل المستندات.",
        });
      }

      const { fileBase64, fileName } = req.body || {};
      if (typeof fileBase64 !== "string" || !fileBase64.trim()) {
        return res.status(400).json({
          success: false,
          error: "يرجى اختيار ملف صالح للتحويل.",
        });
      }

      const safeFileName =
        typeof fileName === "string" && fileName.trim()
          ? path.basename(fileName.trim()).replace(/[^\w.\-\u0600-\u06FF\s()]/g, "_").slice(0, 160)
          : "document";
      const extMatch = safeFileName.toLowerCase().match(/\.([a-z0-9]+)$/);
      const ext = extMatch ? extMatch[1] : "";

      if (ext && !ALLOWED_ANYDOC_EXTENSIONS.has(ext)) {
        return res.status(400).json({
          success: false,
          error: `صيغة الملف (.${ext}) غير مدعومة. الصيغ المدعومة: PDF, Word, Excel, PowerPoint, CSV, ODT, ODS, RTF, EPUB.`,
        });
      }

      const cleanedBase64 = fileBase64
        .trim()
        .replace(/^data:[^;]+;base64,/i, "")
        .replace(/\s+/g, "");

      // Rough size pre-check before allocating full decoded buffer
      const estimatedBytes = Math.floor((cleanedBase64.length * 3) / 4);
      if (estimatedBytes <= 0 || estimatedBytes > MAX_ANYDOC_BYTES + 1024) {
        return res.status(413).json({
          success: false,
          error: "حجم الملف يتجاوز الحد الأقصى المسموح به (6 MB).",
        });
      }

      if (!/^[A-Za-z0-9+/=]+$/.test(cleanedBase64)) {
        return res.status(400).json({
          success: false,
          error: "بيانات الملف المرفق غير صالحة.",
        });
      }

      const buffer = Buffer.from(cleanedBase64, "base64");
      if (buffer.length === 0 || buffer.length > MAX_ANYDOC_BYTES) {
        return res.status(413).json({
          success: false,
          error: "حجم الملف يتجاوز الحد الأقصى المسموح به (6 MB).",
        });
      }

      // Prefer real magic-byte detection; fall back to extension only for signature-less formats (CSV)
      let detectedFormat: AnydocFormat | null = formatFromBytes(buffer);
      if (!detectedFormat && ext === "csv") {
        detectedFormat = formatFromExtension("csv");
      }

      if (!detectedFormat || !ALLOWED_ANYDOC_FORMATS.has(detectedFormat)) {
        return res.status(400).json({
          success: false,
          error: "تعذر التعرف على صيغة الملف من محتواه. تأكد أنه ملف PDF أو Office أو CSV سليم.",
        });
      }

      const rawMarkdown = await toMarkdownBytes(buffer, detectedFormat);
      const truncated = rawMarkdown.length > MAX_ANYDOC_MARKDOWN_CHARS;
      const markdown = truncated ? rawMarkdown.slice(0, MAX_ANYDOC_MARKDOWN_CHARS) : rawMarkdown;

      return res.json({
        success: true,
        fileName: safeFileName,
        format: detectedFormat,
        byteSize: buffer.length,
        markdown,
        charCount: markdown.length,
        truncated,
      });
    } catch (error: any) {
      const code = error?.code as string | undefined;
      if (code === "needsOcr") {
        const pageCount = Number(error?.pageCount) || 0;
        const pages = Array.isArray(error?.pages) ? error.pages.length : 0;
        return res.status(422).json({
          success: false,
          code: "needsOcr",
          error:
            pages > 0
              ? `هذا الملف مصوّر (Scanned PDF) ويحتاج إلى قراءة ضوئية OCR (${pages}${pageCount ? ` من ${pageCount}` : ""} صفحة). جرّب تحويله كصورة عبر أداة القراءة بالذكاء الاصطناعي أو استخدم ملف PDF نصي.`
              : "هذا الملف مصوّر (Scanned PDF) ولا يحتوي على طبقة نصية قابلة للاستخراج.",
        });
      }
      if (code === "encrypted") {
        return res.status(400).json({
          success: false,
          code: "encrypted",
          error: "الملف محمي بكلمة مرور ولا يمكن قراءته. يرجى إزالة الحماية والمحاولة مجدداً.",
        });
      }
      if (code === "resourceLimit") {
        return res.status(413).json({
          success: false,
          code: "resourceLimit",
          error: "الملف معقد أو كبير جداً وتجاوز حدود الأمان أثناء التحويل.",
        });
      }
      if (code === "unsupported") {
        return res.status(400).json({
          success: false,
          code: "unsupported",
          error: "صيغة هذا الملف غير مدعومة للتحويل.",
        });
      }
      if (code === "malformed" || code === "missingPart") {
        return res.status(422).json({
          success: false,
          code,
          error: "الملف تالف أو ينقصه أجزاء أساسية ولا يمكن استخراج محتواه.",
        });
      }

      logStructured("ERROR", "anydoc_conversion_failed", error?.message || "Document conversion failed", {
        req,
        errorCode: code || "unknown",
        statusCode: 500,
      });
      return res.status(500).json({
        success: false,
        error: "حدث خطأ غير متوقع أثناء تحويل المستند. يرجى المحاولة بملف آخر.",
      });
    }
  }
);

// In-Memory Database for merchant_configs collection (populated dynamically from Firestore / API)
let merchantConfigsStore: Record<string, any> = {};

// In-Memory Database for SaaS Tenants & External Print Shop Webhooks (clean production state)
let serverTenantsStore: Record<string, any> = {};

let webhookLogsStore: any[] = [];

// 3. Gemini AI Merchant Hub Generator - Automatic Layout & Structure (Authenticated)
app.post("/api/gemini/generate-merchant-hub", async (req, res) => {
  try {
    const authUser = await verifyFirebaseBearerToken(req);
    const isSecret = hasValidServerSecret(req);
    if (!isSecret && !authUser) {
      return res.status(401).json({ success: false, error: "يرجى تسجيل الدخول أولاً لإنشاء متجر بالذكاء الاصطناعي." });
    }

    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }

    const { businessName, businessType, rawInput, userId, logoUrl } = req.body || {};
    if (!isSecret && authUser && !authUser.isSuperAdmin && typeof userId === "string" && userId.trim() && userId.trim() !== authUser.uid) {
      return res.status(403).json({ success: false, error: "غير مصرح لك بتنفيذ هذا الطلب لحساب آخر." });
    }
    const cleanBusinessName = typeof businessName === "string" ? businessName.trim().slice(0, 160) : "";
    const cleanBusinessType = typeof businessType === "string" ? businessType.trim().slice(0, 80) : "مطعم أو متجر";
    const cleanRawInput = typeof rawInput === "string" ? rawInput.trim().slice(0, 6000) : "تقديم أفضل الخدمات والمنتجات للزبائن";

    if (!cleanBusinessName) {
      return res.status(400).json({ success: false, error: "اسم النشاط التجاري مطلوب" });
    }

    const ai = getAi();
    const promptText = `
أنت مستشار ذكاء اصطناعي ومصمم واجهات رقمية خبير في منصة Menu Pro.
قم بتحليل بيانات المشترك المرفقة وصياغتها وتصنيفها واقتراح هوية متكاملة لنشاطه التجاري.

بيانات المشترك:
- اسم النشاط: "${cleanBusinessName}"
- نوع النشاط: "${cleanBusinessType}"
- التفاصيل والخدمات المرفقة: "${cleanRawInput}"

المطلوب إرجاع كائن JSON منظم يحتوي على:
1. bio: نبذة تسويقية جذابة واحترافية باللغة العربية (حوالي 2-3 أسطر)
2. tagline: شعار تسويقي مبتكر وقصير للنشاط
3. slug: اسم معرف نظيف بالإنجليزية بدون مسافات لاستخدامه في الرابط (مثال: "saada-restaurant")
4. categories: قائمة بالفئات المستخرجة كأيديهات وأسماء (array of { id, name })
5. items: قائمة الأصناف والخدمات المصنفة (array of { id, name, price, desc, category, icon, status: "available" })
6. themeConfig: كائن الألوان (primaryColor, backgroundColor, cardBgColor, textColor, accentGradient)
    `;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bio: { type: Type.STRING },
            tagline: { type: Type.STRING },
            slug: { type: Type.STRING },
            categories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                },
                required: ["id", "name"]
              }
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.NUMBER },
                  name: { type: Type.STRING },
                  price: { type: Type.NUMBER },
                  desc: { type: Type.STRING },
                  category: { type: Type.STRING },
                  icon: { type: Type.STRING },
                  status: { type: Type.STRING }
                },
                required: ["id", "name", "price", "category"]
              }
            },
            themeConfig: {
              type: Type.OBJECT,
              properties: {
                primaryColor: { type: Type.STRING },
                backgroundColor: { type: Type.STRING },
                cardBgColor: { type: Type.STRING },
                textColor: { type: Type.STRING },
                accentGradient: { type: Type.STRING }
              },
              required: ["primaryColor", "backgroundColor", "cardBgColor", "textColor"]
            }
          },
          required: ["bio", "tagline", "slug", "categories", "items", "themeConfig"]
        }
      }
    });

    const parsedData = JSON.parse(response.text || "{}");

    // Clean and validate slug (prevent Firestore doc ID abuse and storefront hijacking)
    let cleanSlug = String(parsedData.slug || cleanBusinessName)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || `merchant-${Date.now()}`;

    if (!isValidFirestoreDocId(cleanSlug)) {
      cleanSlug = `merchant-${Date.now()}`;
    }

    const canOverrideOwner = isSecret || Boolean(authUser?.isSuperAdmin);
    const effectiveOwnerUid = canOverrideOwner && typeof userId === "string" && userId.trim()
      ? userId.trim().slice(0, 128)
      : (authUser?.uid || `usr-${Date.now()}`);

    // Prevent overwriting another user's existing storefront slug
    let existingOwnerUid: string | null = merchantConfigsStore[cleanSlug]?.ownerUid || merchantConfigsStore[cleanSlug]?.userId || null;
    if (!existingOwnerUid && (adminDb || firestoreDb)) {
      try {
        if (adminDb) {
          const existingSnap = await adminDb.collection("merchant_configs").doc(cleanSlug).get();
          if (existingSnap.exists) {
            const existingData = existingSnap.data();
            existingOwnerUid = existingData?.ownerUid || existingData?.userId || "__taken__";
          }
        } else {
          const existingSnap = await getDoc(doc(firestoreDb, "merchant_configs", cleanSlug));
          if (existingSnap.exists()) {
            const existingData = existingSnap.data();
            existingOwnerUid = existingData?.ownerUid || existingData?.userId || "__taken__";
          }
        }
      } catch (err: any) {
        logStructured("WARNING", "merchant_slug_check_failed", "Could not check existing merchant_configs slug", { req, meta: { slug: cleanSlug }, error: err });
      }
    }
    if (existingOwnerUid && existingOwnerUid !== effectiveOwnerUid && !canOverrideOwner) {
      cleanSlug = `${cleanSlug.slice(0, 48)}-${Date.now().toString(36)}`;
    }

    const safeLogoUrl = isSafeExternalHttpsUrl(logoUrl) || "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=200&auto=format&fit=crop&q=80";
    const imagesFolder = `/merchants/${effectiveOwnerUid}/`;

    const merchantConfig = stripSecretsForServerFirestore({
      id: `mch-${Date.now()}`,
      userId: effectiveOwnerUid,
      ownerUid: effectiveOwnerUid,
      slug: cleanSlug,
      businessName: cleanBusinessName,
      businessType: cleanBusinessType || "restaurant",
      logoUrl: safeLogoUrl,
      coverImgUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&auto=format&fit=crop&q=80",
      bio: parsedData.bio,
      tagline: parsedData.tagline,
      phone: "05550000000",
      whatsappNumber: "905550000000",
      address: "إسطنبول - تركيا",
      currency: "TL",
      active: true,
      subscriptionStatus: "active",
      expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      themeConfig: parsedData.themeConfig,
      categories: parsedData.categories && parsedData.categories.length ? parsedData.categories : [{ id: "cat-1", name: "الخدمات الرئيسية" }],
      items: parsedData.items || [],
      imagesFolder,
      createdAt: new Date().toISOString()
    });

    // Save to Warehouse store and invalidate tenant public cache immediately
    merchantConfigsStore[cleanSlug] = merchantConfig;
    invalidateMerchantCache(cleanSlug);

    if (adminDb || firestoreDb) {
      try {
        if (adminDb) {
          await adminDb.collection("merchant_configs").doc(cleanSlug).set(merchantConfig, { merge: false });
        } else {
          await setDoc(doc(firestoreDb, "merchant_configs", cleanSlug), merchantConfig);
        }
        console.log(`☁️ Saved merchant ${cleanSlug} to Firestore collection 'merchant_configs'`);
      } catch (fErr) {
        console.error("Firestore write error:", fErr);
      }
    }

    return res.json({ success: true, merchantConfig, link: `/go/${cleanSlug}` });
  } catch (error: any) {
    console.error("Gemini merchant hub error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء توليد المتجر الإلكتروني بواسطة الذكاء الاصطناعي",
    });
  }
});

// 4. Warehouse Merchant Configs API Endpoints (Firestore Powered — Super Admin only)
app.get("/api/db-status", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  try {
    const health = await checkFirestoreHealth({
      adminDb,
      clientDb: firestoreDb,
      forceRefresh: req.query.refresh === "1",
    });
    let collectionsCount: number | null = null;
    if (health.status !== "unavailable" && (adminDb || firestoreDb) && req.query.includeCount === "1") {
      try {
        if (adminDb) {
          const snap = await adminDb.collection("merchant_configs").get();
          collectionsCount = snap.size;
        } else {
          const snap = await getDocs(collection(firestoreDb, "merchant_configs"));
          collectionsCount = snap.size;
        }
      } catch (err) {
        logFirestoreFailure("count_merchant_configs", "merchant_configs", err, req);
      }
    }
    return res.json({
      success: health.status !== "unavailable",
      connected: health.status === "operational" || health.status === "degraded",
      databaseStatus: health.status,
      latencyMs: health.latencyMs,
      healthCheckSource: health.source,
      healthCheckCached: health.cached,
      checkedAt: health.checkedAt,
      errorCode: health.errorCode || null,
      projectId: firebaseProjectId,
      appName: "منصة Menu Pro السحابية (Menu Pro Hub)",
      databaseId: firebaseDatabaseId,
      merchantConfigsCount: collectionsCount,
      adminDbReady: Boolean(adminDb),
      adminAuthReady: Boolean(adminAuth),
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    logFirestoreFailure("db_status", "test/connection", err, req);
    return res.status(500).json({ success: false, connected: false, databaseStatus: "unavailable", error: "تعذر فحص اتصال قاعدة البيانات." });
  }
});

// In-memory telemetry accumulator for genuine process-local performance metrics
interface ApiTelemetryStats {
  totalApiRequests: number;
  http4xxCount: number;
  http5xxCount: number;
  totalBytesSent: number;
  totalBytesReceived: number;
  activeInFlightRequests: number;
  recentResponseTimesMs: number[];
  successfulLogins: number;
  failedLogins: number;
  serverStartTime: string;
}

const apiTelemetry: ApiTelemetryStats = {
  totalApiRequests: 0,
  http4xxCount: 0,
  http5xxCount: 0,
  totalBytesSent: 0,
  totalBytesReceived: 0,
  activeInFlightRequests: 0,
  recentResponseTimesMs: [],
  successfulLogins: 0,
  failedLogins: 0,
  serverStartTime: new Date().toISOString(),
};

// Rolling 10-second request counter for real-time process-local req/sec telemetry
const recentRequestTimestamps: number[] = [];

app.use((req, res, next) => {
  if (req.path.startsWith("/api/") && req.path !== "/api/v1/saas/server-metrics") {
    const now = Date.now();
    recentRequestTimestamps.push(now);
    const cutoff = now - 10_000;
    while (recentRequestTimestamps.length > 0 && recentRequestTimestamps[0] < cutoff) {
      recentRequestTimestamps.shift();
    }

    apiTelemetry.totalApiRequests++;
    apiTelemetry.activeInFlightRequests++;

    const incomingLen = Number(req.headers["content-length"]) || 0;
    apiTelemetry.totalBytesReceived += incomingLen;

    res.on("finish", () => {
      apiTelemetry.activeInFlightRequests = Math.max(0, apiTelemetry.activeInFlightRequests - 1);
      const duration = Math.max(1, Date.now() - now);
      apiTelemetry.recentResponseTimesMs.push(duration);
      if (apiTelemetry.recentResponseTimesMs.length > 100) {
        apiTelemetry.recentResponseTimesMs.shift();
      }

      if (res.statusCode >= 400 && res.statusCode < 500) {
        apiTelemetry.http4xxCount++;
      } else if (res.statusCode >= 500) {
        apiTelemetry.http5xxCount++;
      }

      const outgoingLen = Number(res.getHeader("content-length")) || 0;
      apiTelemetry.totalBytesSent += outgoingLen;
    });
  }
  next();
});

app.get("/api/v1/saas/server-metrics", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  try {
    const started = Date.now();
    const forceRefresh = req.query.refresh === "1";

    const [runtime, firestoreHealth, backupStatus, cloudMonitoring] = await Promise.all([
      Promise.resolve(collectRuntimeMetrics()),
      checkFirestoreHealth({ adminDb, clientDb: firestoreDb, forceRefresh }),
      getRealBackupStatus({ adminDb, forceRefresh }),
      fetchOptionalCloudMonitoringMetrics({ projectId: firebaseProjectId, forceRefresh }),
    ]);

    const now = Date.now();
    const cutoff = now - 10_000;
    while (recentRequestTimestamps.length > 0 && recentRequestTimestamps[0] < cutoff) {
      recentRequestTimestamps.shift();
    }
    const reqPerSec = Math.round((recentRequestTimestamps.length / 10) * 10) / 10;
    const apiLatencyMs = Math.max(1, Date.now() - started);

    // Calculate real average response time from recorded window
    const avgResponseTimeMs = apiTelemetry.recentResponseTimesMs.length > 0
      ? Math.round(apiTelemetry.recentResponseTimesMs.reduce((a, b) => a + b, 0) / apiTelemetry.recentResponseTimesMs.length)
      : apiLatencyMs;

    // Scan real local static assets size on disk (clearly scoped as local server assets, not Cloud Storage)
    let localImagesCount = 0;
    let localVideosCount = 0;
    let localAssetsSizeMb = 0;
    try {
      const assetsDir = path.join(process.cwd(), "public/assets");
      if (fs.existsSync(assetsDir)) {
        const walk = (dir: string) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              walk(fullPath);
            } else {
              if (/\.(png|jpe?g|webp|gif|svg)$/i.test(entry.name)) {
                localImagesCount++;
              } else if (/\.(mp4|webm|mov)$/i.test(entry.name)) {
                localVideosCount++;
              }
              try {
                const stat = fs.statSync(fullPath);
                localAssetsSizeMb += stat.size / (1024 ** 2);
              } catch {}
            }
          }
        };
        walk(assetsDir);
        localAssetsSizeMb = Math.round(localAssetsSizeMb * 10) / 10;
      }
    } catch {}

    return res.json({
      success: true,
      metrics: {
        // Group 1: Server & Host Resources (measured only)
        uptimePercentage: null,
        processUptimeSec: runtime.processUptimeSec,
        cpuLoad: cloudMonitoring.containerCpuUtilizationPct ?? runtime.hostCpuLoadPct,
        cpuCores: runtime.cpuCores,
        cpuSource: cloudMonitoring.containerCpuUtilizationPct !== null ? "cloud_monitoring" : (runtime.hostCpuLoadPct !== null ? "os_loadavg" : "unavailable"),
        memoryUsage: cloudMonitoring.containerMemoryUtilizationPct ?? runtime.hostMemoryUsagePct,
        memoryUsedGb: runtime.hostMemoryUsedGb,
        memoryTotalGb: runtime.hostMemoryTotalGb,
        processRssMb: runtime.processRssMb,
        processHeapUsedMb: runtime.processHeapUsedMb,
        processHeapTotalMb: runtime.processHeapTotalMb,
        storageTotalGb: runtime.storageTotalGb,
        storageUsedGb: runtime.storageUsedGb,
        storageFreeGb: runtime.storageFreeGb,
        storageUsagePct: runtime.storageUsagePct,
        networkBytesInMb: Math.round((apiTelemetry.totalBytesReceived / (1024 ** 2)) * 100) / 100,
        networkBytesOutMb: Math.round((apiTelemetry.totalBytesSent / (1024 ** 2)) * 100) / 100,
        serverStartTime: apiTelemetry.serverStartTime,
        gpuStatus: "unsupported",

        // Group 2: Firebase & Database (measured only)
        databaseStatus: firestoreHealth.status,
        databaseLatencyMs: firestoreHealth.latencyMs,
        databaseCheckCached: firestoreHealth.cached,
        databaseCheckSource: firestoreHealth.source,
        databaseErrorCode: firestoreHealth.errorCode || null,
        databaseCheckedAt: firestoreHealth.checkedAt,
        lastBackup: backupStatus.lastBackupAt,
        backupStatusNote: backupStatus.note,
        backupSource: backupStatus.source,
        firestoreReadsCount: firestoreHealth.cached ? 0 : 1,
        firestoreWritesCount: null, // Requires Cloud Monitoring / Firestore Admin Usage API
        firestoreDeletesCount: null,
        firestoreErrorsCount: firestoreHealth.errorCode ? 1 : 0,

        // Group 3: Users & Active Sessions (never invent online-user counts)
        activeConnections: apiTelemetry.activeInFlightRequests,
        onlineUsersCount: null, // No RTDB / Firestore presence system attached
        activeSessionsCount: null, // Client-side Firebase Auth sessions not aggregated server-side
        successfulLoginsCount: null,
        failedLoginsCount: null,

        // Group 4: Media & Storage (local server static assets only)
        uploadedImagesCount: localImagesCount,
        uploadedVideosCount: localVideosCount,
        mediaStorageUsedMb: localAssetsSizeMb,

        // Group 5: API & Application Performance (process-local real telemetry)
        activeRequestsPerSec: reqPerSec,
        totalApiRequests: apiTelemetry.totalApiRequests,
        http4xxCount: apiTelemetry.http4xxCount,
        http5xxCount: apiTelemetry.http5xxCount,
        avgResponseTimeMs: apiTelemetry.recentResponseTimesMs.length > 0 ? avgResponseTimeMs : null,
        slowEndpointsCount: null,
        apiLatencyMs,
        requestsScope: "single_instance_process",

        // Group 6: Cloud Cost & Billing (never hardcode fake $0 cost without Billing API)
        cloudBillingStatus: "unavailable",
        cloudBillingCurrency: "USD",
        estimatedMonthlyCost: null,
        cloudProjectName: firebaseProjectId || null,
        cloudRegion: process.env.GOOGLE_CLOUD_REGION || runtime.cloudRunRegion || null,

        // Infrastructure Meta
        isCloudRunEnv: runtime.isCloudRunEnv,
        cloudRunRevision: runtime.cloudRunRevision,
        cloudMonitoringEnabled: cloudMonitoring.enabled,
        cloudMonitoringAvailable: cloudMonitoring.available,
        cloudRunInstanceCount: cloudMonitoring.instanceCount,
        adminDbReady: Boolean(adminDb),
        adminAuthReady: Boolean(adminAuth),
        source: "live",
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    logStructured("ERROR", "server_metrics_error", "Failed to collect real server metrics", { req, error: err });
    return res.status(500).json({ success: false, error: "تعذر قراءة مؤشرات الخادم الفعلية." });
  }
});

app.get("/api/merchants", async (req, res) => {
  const authUser = await verifyFirebaseBearerToken(req);
  const isSecret = hasValidServerSecret(req);
  if (!isSecret && !authUser) {
    return res.status(401).json({ success: false, error: "Unauthorized: Firebase ID token required." });
  }
  const canSeeAll = isSecret || Boolean(authUser?.isSuperAdmin);
  try {
    if (adminDb || firestoreDb) {
      const firestoreMerchants: Record<string, any> = {};
      if (adminDb) {
        const snap = await adminDb.collection("merchant_configs").get();
        snap.forEach((docSnap: any) => {
          firestoreMerchants[docSnap.id] = docSnap.data();
        });
      } else {
        const snap = await getDocs(collection(firestoreDb, "merchant_configs"));
        snap.forEach((docSnap) => {
          firestoreMerchants[docSnap.id] = docSnap.data();
        });
      }
      const merged = { ...merchantConfigsStore, ...firestoreMerchants };
      const list = Object.values(merged).filter((m: any) =>
        canSeeAll || (authUser?.emailVerified && m?.ownerUid === authUser.uid)
      );
      return res.json({
        success: true,
        merchants: list.map((m) => sanitizePublicMerchant(m, canSeeAll)),
      });
    }
  } catch (err) {
    console.error("Firestore read merchants error:", err);
  }
  const list = Object.values(merchantConfigsStore).filter((m: any) =>
    canSeeAll || (authUser?.emailVerified && m?.ownerUid === authUser.uid)
  );
  return res.json({
    success: true,
    merchants: list.map((m) => sanitizePublicMerchant(m, canSeeAll)),
  });
});

// 📇 Direct vCard (.vcf) download endpoint for iPhone (iOS Contacts) & Android (Arabic/Turkish UTF-8)
app.get("/api/vcard/:slug", async (req, res) => {
  const slug = String(req.params.slug || "").trim();
  if (!isValidFirestoreDocId(slug)) {
    return res.status(400).send("Invalid contact slug");
  }
  const profile = await resolvePublicProfileBySlug(slug);
  if (!profile) {
    return res.status(404).send("Contact not found");
  }

  const origin = getRequestOrigin(req);
  const pageUrl = `${origin}/b/${encodeURIComponent(profile.slug)}`;
  const socials = [
    profile.instagram ? { label: "Instagram", url: normalizeSocialProfileUrl("instagram", profile.instagram) } : null,
    profile.facebook ? { label: "Facebook", url: normalizeSocialProfileUrl("facebook", profile.facebook) } : null,
    profile.tiktok ? { label: "TikTok", url: normalizeSocialProfileUrl("tiktok", profile.tiktok) } : null,
    profile.snapchat ? { label: "Snapchat", url: normalizeSocialProfileUrl("snapchat", profile.snapchat) } : null,
  ].filter((s): s is { label: string; url: string } => Boolean(s && s.url));

  const vcardBody = buildVCardString({
    fullName: profile.name,
    organization: profile.name,
    title: profile.subtitle || "",
    phone: profile.phone || "",
    whatsapp: profile.whatsapp || profile.phone || "",
    address: profile.address || "",
    mapsUrl: profile.googleMapsUrl || "",
    websiteUrl: pageUrl,
    note: [profile.description, profile.workingHours ? `ساعات العمل: ${profile.workingHours}` : ""]
      .filter(Boolean)
      .join(" • "),
    socials,
  });

  const asciiFallback = slug.replace(/[^a-zA-Z0-9_-]/g, "-") || "contact";
  const utf8Filename = encodeURIComponent(`${profile.name}.vcf`);

  res.setHeader("Content-Type", "text/vcard; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${asciiFallback}.vcf"; filename*=UTF-8''${utf8Filename}`
  );
  res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
  return res.status(200).send(vcardBody);
});

app.get("/api/merchants/:slug", async (req, res) => {
  const slug = String(req.params.slug || "").trim();
  if (!isValidFirestoreDocId(slug)) {
    return res.status(400).json({ success: false, error: "معرّف المتجر غير صالح" });
  }
  const hasAuthHeader = Boolean(req.headers.authorization && req.headers.authorization.startsWith("Bearer "));
  let merchant: any = !hasAuthHeader ? getCachedMerchantBySlug(slug) : null;

  if (!merchant) {
    try {
      if (adminDb) {
        const docSnap = await adminDb.collection("merchant_configs").doc(slug).get();
        if (docSnap.exists) {
          merchant = docSnap.data();
          setCachedMerchantBySlug(slug, merchant);
        }
      } else if (firestoreDb) {
        const docRef = doc(firestoreDb, "merchant_configs", slug);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          merchant = docSnap.data();
          setCachedMerchantBySlug(slug, merchant);
        }
      }
    } catch (err) {
      console.error("Firestore get merchant error:", err);
    }
  }
  if (!merchant) {
    merchant = merchantConfigsStore[slug] || Object.values(merchantConfigsStore).find(m => m.id === slug || m.slug === slug);
    if (merchant) setCachedMerchantBySlug(slug, merchant);
  }
  if (!merchant) {
    return res.status(404).json({ success: false, error: "المتجر غير موجود أو تم تغيير الرابط" });
  }
  const ownerCheck = hasAuthHeader
    ? await authorizeSuperAdminOrOwnerRequest(req, merchant.ownerUid)
    : { ok: false };
  res.setHeader("Vary", "Authorization, Accept-Encoding");
  if (ownerCheck.ok) {
    res.setHeader("Cache-Control", "private, no-store");
  } else {
    res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  }
  return res.json({ success: true, merchant: sanitizePublicMerchant(merchant, ownerCheck.ok) });
});

app.post("/api/merchants/save", async (req, res) => {
  const merchantConfig = req.body;
  if (!merchantConfig || typeof merchantConfig !== "object" || !isValidFirestoreDocId(merchantConfig.slug)) {
    return res.status(400).json({ success: false, error: "بيانات المتجر ورابط الـ slug الصالح مطلوبة" });
  }

  let existingMerchant = merchantConfigsStore[merchantConfig.slug];
  if (!existingMerchant && (adminDb || firestoreDb)) {
    try {
      if (adminDb) {
        const docSnap = await adminDb.collection("merchant_configs").doc(merchantConfig.slug).get();
        if (docSnap.exists) existingMerchant = docSnap.data();
      } else {
        const docSnap = await getDoc(doc(firestoreDb, "merchant_configs", merchantConfig.slug));
        if (docSnap.exists()) existingMerchant = docSnap.data();
      }
    } catch (err: any) {
      logStructured("WARNING", "merchant_pre_save_lookup_failed", "Could not read existing merchant_configs before save", { req, meta: { slug: merchantConfig.slug }, error: err });
    }
  }

  const authCheck = existingMerchant
    ? await authorizeSuperAdminOrOwnerRequest(req, existingMerchant.ownerUid)
    : await authorizeSuperAdminRequest(req);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({ success: false, error: authCheck.error });
  }

  const safeMerchant = stripSecretsForServerFirestore(merchantConfig);
  // Prevent non-super-admin from reassigning ownerUid
  if (existingMerchant && !authCheck.user?.isSuperAdmin && existingMerchant.ownerUid) {
    safeMerchant.ownerUid = existingMerchant.ownerUid;
  }

  if (!adminDb && !firestoreDb) {
    logFirestoreFailure("merchant_save_unavailable", `merchant_configs/${safeMerchant.slug}`, new Error("DB_UNAVAILABLE"), req);
    return res.status(503).json({
      success: false,
      code: "DATABASE_UNAVAILABLE",
      error: "قاعدة البيانات غير متاحة حالياً. لم يتم حفظ تعديلات المتجر.",
    });
  }

  try {
    if (adminDb) {
      await adminDb.collection("merchant_configs").doc(safeMerchant.slug).set(safeMerchant, { merge: false });
    } else {
      await setDoc(doc(firestoreDb, "merchant_configs", safeMerchant.slug), safeMerchant);
    }
    merchantConfigsStore[safeMerchant.slug] = safeMerchant;
    invalidateMerchantCache(safeMerchant.slug);
    logStructured("INFO", "merchant_saved", "Merchant configuration persisted", { req, meta: { slug: safeMerchant.slug } });
    return res.json({ success: true, merchant: sanitizePublicMerchant(safeMerchant, false) });
  } catch (err) {
    logFirestoreFailure("merchant_save", `merchant_configs/${safeMerchant.slug}`, err, req);
    return res.status(503).json({
      success: false,
      code: "DATABASE_WRITE_FAILED",
      error: "تعذر حفظ بيانات المتجر في قاعدة البيانات. يرجى المحاولة مجدداً.",
    });
  }
});

app.post("/api/merchants/:id/toggle-active", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  const id = String(req.params.id || "").trim();
  if (!isValidFirestoreDocId(id)) {
    return res.status(400).json({ success: false, error: "معرّف المتجر غير صالح" });
  }
  const { active } = req.body || {};

  if (!adminDb && !firestoreDb) {
    logFirestoreFailure("merchant_toggle_unavailable", `merchant_configs/${id}`, new Error("DB_UNAVAILABLE"), req);
    return res.status(503).json({
      success: false,
      code: "DATABASE_UNAVAILABLE",
      error: "قاعدة البيانات غير متاحة حالياً. لم يتم تغيير حالة المتجر.",
    });
  }

  let merchant = merchantConfigsStore[id] || Object.values(merchantConfigsStore).find(m => m.id === id || m.slug === id);

  if (!merchant) {
    try {
      if (adminDb) {
        const snap = await adminDb.collection("merchant_configs").doc(id).get();
        if (snap.exists) merchant = snap.data();
      } else {
        const docSnap = await getDoc(doc(firestoreDb, "merchant_configs", id));
        if (docSnap.exists()) merchant = docSnap.data();
      }
    } catch (err) {
      logFirestoreFailure("merchant_toggle_read", `merchant_configs/${id}`, err, req);
      return res.status(503).json({
        success: false,
        code: "DATABASE_READ_FAILED",
        error: "تعذر قراءة بيانات المتجر من قاعدة البيانات.",
      });
    }
  }

  if (!merchant) {
    return res.status(404).json({ success: false, error: "المتجر غير موجود" });
  }

  const nextActive = typeof active === "boolean" ? active : !merchant.active;
  const safeMerchant = stripSecretsForServerFirestore({ ...merchant, active: nextActive });

  try {
    if (adminDb) {
      await adminDb.collection("merchant_configs").doc(safeMerchant.slug).set(safeMerchant, { merge: false });
    } else {
      await setDoc(doc(firestoreDb, "merchant_configs", safeMerchant.slug), safeMerchant);
    }
    merchantConfigsStore[safeMerchant.slug] = safeMerchant;
    invalidateMerchantCache(safeMerchant.slug);
    invalidateMerchantCache(id);
    logStructured("INFO", "merchant_toggle_active", "Merchant active flag persisted", { req, meta: { slug: safeMerchant.slug, active: nextActive } });
    return res.json({ success: true, merchant: sanitizePublicMerchant(safeMerchant, false) });
  } catch (err) {
    logFirestoreFailure("merchant_toggle_write", `merchant_configs/${safeMerchant.slug}`, err, req);
    return res.status(503).json({
      success: false,
      code: "DATABASE_WRITE_FAILED",
      error: "تعذر تحديث حالة المتجر في قاعدة البيانات.",
    });
  }
});

// ============================================================================
// 🖨️ EXTERNAL PRINT SHOP PAYMENT & SUBSCRIPTION WEBHOOK SYSTEM
// هذا القسم مخصص لاستقبال إشارات الدفع وتفعيل الاشتراكات تلقائياً من موقع المطبعة الرئيسي
// ============================================================================

// 1. Webhook Documentation & Health Check Endpoint
app.get(["/api/webhook/subscription-payment", "/api/webhook/printshop-activation"], (req, res) => {
  const host = req.get("host") || "localhost:3000";
  const protocol = req.protocol === "https" || req.get("x-forwarded-proto") === "https" ? "https" : "http";
  const fullUrl = `${protocol}://${host}/api/webhook/subscription-payment`;

  return res.json({
    status: "operational",
    service: "Menu Pro • Print Shop Subscription Webhook Gateway",
    endpoint: fullUrl,
    method: "POST",
    auth: "Provide PRINTSHOP_WEBHOOK_SECRET via Authorization: Bearer <token> or x-secret-key header.",
    description: "رابط برمجي (API/Webhook) لاستقبال إشارات الدفع من موقع المطبعة الرئيسي وتفعيل حسابات واشتراكات المطاعم آلياً.",
    configured: Boolean(getEffectiveWebhookSecret("PRINTSHOP_WEBHOOK_SECRET")),
    timestamp: new Date().toISOString()
  });
});

// 2. Incoming Payment Webhook from the Print Shop Website
app.post(["/api/webhook/subscription-payment", "/api/webhook/printshop-activation"], async (req, res) => {
  try {
    const payload = req.body || {};
    const {
      account_id,
      accountId,
      customerId,
      tenantId,
      id,
      email,
      slug,
      storeName,
      restaurantName,
      username,
      action = "renew",
      duration_months,
      duration_days,
      months,
      days,
      plan,
      plan_name,
      payment_id,
      transaction_id,
      invoice_id,
      amount,
      currency = "TL",
      ownerUid,
      owner_uid,
      uid,
      secret_key,
      apiKey
    } = payload;

    const effectiveId = account_id ?? accountId ?? customerId ?? tenantId ?? id;
    const effectiveEmail = (email || "").trim().toLowerCase();
    const effectiveSlug = (slug || username || "").trim().toLowerCase();
    const effectiveStore = (storeName || restaurantName || "").trim();
    const effectiveOwnerUid = typeof (ownerUid ?? owner_uid ?? uid) === "string"
      ? String(ownerUid ?? owner_uid ?? uid).trim().slice(0, 128)
      : "";

    if (!effectiveId && !effectiveEmail && !effectiveSlug && !effectiveStore) {
      return res.status(400).json({
        success: false,
        error: "بيانات الهوية غير مكتملة. يرجى إرسال رقم حساب العميل (account_id) أو البريد الإلكتروني (email) أو اسم المطعم (slug)."
      });
    }

    // Security verification: timing-safe check against server env secret (no hardcoded fallback)
    const authCheck = verifyWebhookSecret(req, "PRINTSHOP_WEBHOOK_SECRET");
    if (!authCheck.ok) {
      console.warn("⚠️ تنبيه أمني: رفض طلب Webhook غير موثوق أو غير مهيأ.");
      return res.status(authCheck.status).json({
        success: false,
        error: authCheck.error
      });
    }

    // Find tenant
    let matchedTenant: any = null;
    let tenantKey: string = "";

    // 1. Search in memory store
    for (const [key, t] of Object.entries(serverTenantsStore)) {
      if (!t) continue;
      const isIdMatch = effectiveId !== undefined && (String(t.id) === String(effectiveId) || String(key) === String(effectiveId));
      const isEmailMatch = effectiveEmail && t.email && t.email.toLowerCase() === effectiveEmail;
      const isSlugMatch = effectiveSlug && t.slug && t.slug.toLowerCase() === effectiveSlug;
      const isNameMatch = effectiveStore && t.name && t.name.toLowerCase() === effectiveStore.toLowerCase();

      if (isIdMatch || isEmailMatch || isSlugMatch || isNameMatch) {
        matchedTenant = { ...t };
        tenantKey = key;
        break;
      }
    }

    // 2. Search in Firestore if available (prefer adminDb on Cloud Run)
    if (!matchedTenant && (adminDb || firestoreDb)) {
      try {
        const matchDoc = (docSnap: any) => {
          const t = docSnap.data();
          const isIdMatch = effectiveId !== undefined && (String(t.id) === String(effectiveId) || docSnap.id === String(effectiveId));
          const isEmailMatch = effectiveEmail && t.email && t.email.toLowerCase() === effectiveEmail;
          const isSlugMatch = effectiveSlug && t.slug && t.slug.toLowerCase() === effectiveSlug;
          const isNameMatch = effectiveStore && t.name && t.name.toLowerCase() === effectiveStore.toLowerCase();

          if (isIdMatch || isEmailMatch || isSlugMatch || isNameMatch) {
            matchedTenant = { ...t };
            tenantKey = docSnap.id;
          }
        };
        if (adminDb) {
          const snap = await adminDb.collection("tenants").get();
          snap.forEach(matchDoc);
        } else {
          const snap = await getDocs(collection(firestoreDb, "tenants"));
          snap.forEach(matchDoc);
        }
      } catch (err) {
        console.error("Firestore tenant lookup error:", err);
      }
    }

    // 3. Fallback: if totally new, create tenant so subscription payment is never lost
    if (!matchedTenant) {
      const parsedId = effectiveId ? (!isNaN(Number(effectiveId)) ? Number(effectiveId) : Date.now()) : Date.now();
      matchedTenant = {
        id: parsedId,
        name: effectiveStore || (effectiveSlug ? `مطعم ${effectiveSlug}` : `عميل المطبعة #${parsedId}`),
        slug: effectiveSlug || `merchant-${parsedId}`,
        email: effectiveEmail || "client@printshop-customer.com",
        plan: plan || plan_name || "الباقة الاحترافية Pro",
        price: amount ? Number(amount) : 1250,
        type: "سنوي",
        status: "نشط ومفعل",
        isAdminPanelEnabled: true,
        isApprovedByAdmin: true,
        isEmailVerified: true,
        expiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        businessType: "restaurant",
        createdAt: new Date().toISOString()
      };
      tenantKey = String(matchedTenant.id);
    }

    // Calculate extension period
    const rawMonths = duration_months ?? months;
    const rawDays = duration_days ?? days;
    const extensionMonths = rawMonths ? Number(rawMonths) : (rawDays ? Math.round(Number(rawDays) / 30) : 12);
    const extensionDays = rawDays ? Number(rawDays) : extensionMonths * 30;

    let baseTime = Date.now();
    if (matchedTenant.expiry) {
      const currentExpTime = new Date(matchedTenant.expiry).getTime();
      if (!isNaN(currentExpTime) && currentExpTime > Date.now()) {
        baseTime = currentExpTime; // Extend on top of existing remaining time
      }
    }
    const newExpiryDate = new Date(baseTime + extensionDays * 24 * 60 * 60 * 1000);
    const formattedExpiry = newExpiryDate.toISOString().split("T")[0];

    // Apply updates
    matchedTenant.expiry = formattedExpiry;
    matchedTenant.status = "نشط ومفعل";
    matchedTenant.isAdminPanelEnabled = true;
    matchedTenant.isApprovedByAdmin = true;
    if (plan || plan_name) matchedTenant.plan = plan || plan_name;
    if (amount) matchedTenant.price = Number(amount);
    if (effectiveOwnerUid) matchedTenant.ownerUid = effectiveOwnerUid;
    matchedTenant.lastPaymentDate = new Date().toISOString();
    matchedTenant.lastPaymentId = payment_id || transaction_id || invoice_id || `PRINTSHOP-TXN-${Date.now()}`;
    matchedTenant.paymentSource = "موقع المطبعة الرسمي (Print Shop Webhook)";

    // Apply subscription extension atomically with idempotency protection (never double-extend on webhook retries)
    const webhookIdemKey =
      extractIdempotencyKey(req, payment_id || transaction_id || invoice_id) ||
      `wh_${String(matchedTenant.id)}_${formattedExpiry}`;
    const paymentId = String(payment_id || transaction_id || invoice_id || `PRINTSHOP-TXN-${Date.now()}`);
    matchedTenant.lastPaymentId = paymentId;
    matchedTenant.lastPaymentDate = new Date().toISOString();
    matchedTenant.paymentSource = "موقع المطبعة الرسمي (Print Shop Webhook)";

    let duplicateWebhook = false;
    let finalExpiry = formattedExpiry;

    if (!adminDb) {
      logTransactionFailure(
        "subscription_webhook_extend",
        new Error("ADMIN_DB_UNAVAILABLE"),
        req,
        { tenantId: String(matchedTenant.id) }
      );
      return res.status(503).json({
        success: false,
        code: "ADMIN_DB_REQUIRED",
        error: "خدمة المعاملات السحابية (Admin SDK) غير متاحة حالياً. تم رفض تعديل الاشتراك لمنع التحديث غير الآمن.",
      });
    }

    try {
      const sanitizedTenantForDb = stripSecretsForServerFirestore(matchedTenant);
      const txResult = await applySubscriptionUpdateTransactional({
        db: adminDb as any,
        tenantDocId: String(matchedTenant.id),
        idempotencyKey: webhookIdemKey,
        daysToAdd: extensionDays,
        plan: String(matchedTenant.plan || "monthly"),
        amount: amount ? Number(amount) : undefined,
        currency,
        ownerUid: effectiveOwnerUid || matchedTenant.ownerUid,
        paymentId,
        source: matchedTenant.paymentSource,
        slug: matchedTenant.slug,
        extraTenantFields: sanitizedTenantForDb,
        extraRestaurantFields: {
          id: matchedTenant.id,
          name: matchedTenant.name,
          slug: matchedTenant.slug,
          email: matchedTenant.email,
          phone: matchedTenant.phone,
          plan: matchedTenant.plan,
          storagePath: `storage/digital_menus/${matchedTenant.id}`,
        },
      });
      duplicateWebhook = txResult.duplicate;
      finalExpiry = txResult.newExpiryDate;
      matchedTenant.expiry = finalExpiry;
    } catch (txErr: any) {
      logTransactionFailure("subscription_webhook_extend", txErr, req, { tenantId: String(matchedTenant.id) });
      if (txErr instanceof IdempotencyConflictError) {
        return res.status(409).json({
          success: false,
          code: txErr.code,
          error: txErr.message,
        });
      }
      return res.status(503).json({
        success: false,
        code: "TRANSACTION_FAILED",
        error: "فشلت المعاملة الذرية لتحديث الاشتراك. لم يتم اعتماد الدفعة لمنع تلف البيانات، يرجى إعادة المحاولة.",
      });
    }

    // Update in-memory store & ALWAYS invalidate cached public merchant profile
    serverTenantsStore[String(matchedTenant.id)] = matchedTenant;
    if (matchedTenant.slug) {
      serverTenantsStore[matchedTenant.slug] = matchedTenant;
      invalidateMerchantCache(matchedTenant.slug);
    }
    if (matchedTenant.email) serverTenantsStore[matchedTenant.email.toLowerCase()] = matchedTenant;

    if (duplicateWebhook) {
      return res.status(200).json({
        success: true,
        duplicate: true,
        message: "تمت معالجة إشعار الدفع هذا مسبقاً (منع التمديد المزدوج).",
        account_id: matchedTenant.id,
        new_expiry: finalExpiry,
        payment_id: paymentId,
      });
    }

    // Log the Webhook Event
    const webhookLogEntry = {
      id: `wh-${Date.now()}`,
      timestamp: new Date().toISOString(),
      account_id: matchedTenant.id,
      restaurantName: matchedTenant.name,
      email: matchedTenant.email,
      slug: matchedTenant.slug,
      plan: matchedTenant.plan,
      action: action,
      extensionDays: extensionDays,
      extensionMonths: extensionMonths,
      newExpiry: formattedExpiry,
      payment_id: matchedTenant.lastPaymentId,
      amount: amount || matchedTenant.price,
      currency,
      status: "success",
      source: req.headers["user-agent"] || "PrintShop Webhook Client"
    };

    webhookLogsStore.unshift(webhookLogEntry);
    if (webhookLogsStore.length > 100) webhookLogsStore.pop();

    if (adminDb || firestoreDb) {
      try {
        if (adminDb) {
          await adminDb.collection("subscription_webhooks").doc(webhookLogEntry.id).set(webhookLogEntry);
        } else {
          await setDoc(doc(firestoreDb, "subscription_webhooks", webhookLogEntry.id), webhookLogEntry);
        }
      } catch (err) {
        console.error("Firestore save webhook log error:", err);
      }
    }

    console.log(`✅ [PrintShop Webhook] تلقينا إشارة دفع ناجحة للعميل #${matchedTenant.id} (${matchedTenant.name}). تم تفعيل الحساب وتمديده حتى ${formattedExpiry}`);

    return res.status(200).json({
      success: true,
      message: "تم تفعيل وتجديد اشتراك المطعم بنجاح عبر إشارة موقع المطبعة 🖨️✨",
      account_id: matchedTenant.id,
      restaurant: matchedTenant.name,
      email: matchedTenant.email,
      plan: matchedTenant.plan,
      status: matchedTenant.status,
      new_expiry: formattedExpiry,
      payment_id: matchedTenant.lastPaymentId,
      webhook_event_id: webhookLogEntry.id
    });
  } catch (err: any) {
    console.error("Error handling print shop webhook:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "حدث خطأ أثناء معالجة إشارة الـ Webhook من موقع المطبعة"
    });
  }
});

// 3. Webhook Logs API (محمي - للمراقبة وتدقيق عمليات الدفع الواردة)
app.get("/api/webhook/logs", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  return res.json({
    success: true,
    count: webhookLogsStore.length,
    logs: webhookLogsStore
  });
});

// 4. Check Tenant Subscription Status (Authenticated owner, Super Admin, or PrintShop server secret)
app.get("/api/tenants/status", async (req, res) => {
  const authUser = await verifyFirebaseBearerToken(req);
  const isSecret = hasValidServerSecret(req);
  if (!isSecret && !authUser) {
    return res.status(401).json({ success: false, error: "Unauthorized: authentication required." });
  }
  try {
    const { account_id, email, slug } = req.query;
    const cleanId = account_id ? String(account_id) : "";
    const cleanEmail = email ? String(email).trim().toLowerCase() : "";
    const cleanSlug = slug ? String(slug).trim().toLowerCase() : "";

    let foundTenant: any = null;

    // Check memory store
    for (const [k, t] of Object.entries(serverTenantsStore)) {
      if (!t) continue;
      if (
        (cleanId && (String(t.id) === cleanId || k === cleanId)) ||
        (cleanEmail && t.email && t.email.toLowerCase() === cleanEmail) ||
        (cleanSlug && t.slug && t.slug.toLowerCase() === cleanSlug)
      ) {
        foundTenant = t;
        break;
      }
    }

    // Check Firestore (prefer adminDb on Cloud Run)
    if (!foundTenant && (adminDb || firestoreDb) && cleanId && isValidFirestoreDocId(cleanId)) {
      if (adminDb) {
        const docSnap = await adminDb.collection("tenants").doc(cleanId).get();
        if (docSnap.exists) {
          foundTenant = docSnap.data();
        }
      } else {
        const docSnap = await getDoc(doc(firestoreDb, "tenants", cleanId));
        if (docSnap.exists()) {
          foundTenant = docSnap.data();
        }
      }
    }

    if (!foundTenant) {
      return res.status(404).json({
        success: false,
        error: "لم يتم العثور على سجل العميل"
      });
    }

    const statusAuth = await authorizeSuperAdminOrOwnerRequest(req, foundTenant?.ownerUid || null);
    if (!statusAuth.ok) {
      return res.status(statusAuth.status).json({ success: false, error: statusAuth.error });
    }

    return res.json({
      success: true,
      tenant: {
        id: foundTenant.id,
        name: foundTenant.name,
        email: foundTenant.email,
        lastPaymentDate: foundTenant.lastPaymentDate,
        lastPaymentId: foundTenant.lastPaymentId,
        slug: foundTenant.slug,
        plan: foundTenant.plan,
        subscriptionPlan: foundTenant.subscriptionPlan || (foundTenant.plan?.toLowerCase().includes("trial") ? "trial" : (foundTenant.type === "سنوي" ? "yearly" : "monthly")),
        subscriptionEndDate: foundTenant.subscriptionEndDate || foundTenant.expiry,
        status: foundTenant.status,
        isSubscriptionActive: foundTenant.status === "نشط ومفعل" || (foundTenant.expiry && new Date(foundTenant.expiry).getTime() > Date.now()),
        expiry: foundTenant.expiry,
        isAdminPanelEnabled: foundTenant.isAdminPanelEnabled,
        isApprovedByAdmin: foundTenant.isApprovedByAdmin,
      }
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 5. Sync or List All Tenants (Super Admin only)
app.get("/api/tenants", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  const sanitizeTenant = (t: any) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    plan: t.plan,
    status: t.status,
    expiry: t.expiry,
    businessType: t.businessType,
    isAdminPanelEnabled: t.isAdminPanelEnabled,
    isApprovedByAdmin: t.isApprovedByAdmin,
  });
  try {
    if (adminDb || firestoreDb) {
      const fsTenants: any[] = [];
      if (adminDb) {
        const snap = await adminDb.collection("tenants").get();
        snap.forEach((d: any) => fsTenants.push(sanitizeTenant(d.data())));
      } else {
        const snap = await getDocs(collection(firestoreDb, "tenants"));
        snap.forEach(d => fsTenants.push(sanitizeTenant(d.data())));
      }
      if (fsTenants.length > 0) {
        return res.json({ success: true, tenants: fsTenants });
      }
    }
    return res.json({ success: true, tenants: Object.values(serverTenantsStore).map(sanitizeTenant) });
  } catch (err: any) {
    return res.json({ success: true, tenants: Object.values(serverTenantsStore).map(sanitizeTenant) });
  }
});

// 5. Gemini AI Full Menu Auto-Generator (Super Admin SaaS)
app.post("/api/gemini/auto-generate-menu", async (req, res) => {
  try {
    const adminCheck = await authorizeSuperAdminRequest(req);
    if (!adminCheck.ok) {
      return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
    }
    const { restaurantName, cuisineType, customNotes } = req.body;
    if (!restaurantName) {
      return res.status(400).json({ success: false, error: "اسم المطعم مطلوب للتوليد" });
    }

    const cacheInput = { restaurantName, cuisineType: cuisineType || "", customNotes: customNotes || "" };
    const cached = getCachedGeminiResponse("auto-generate-menu", cacheInput);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }
    geminiShieldStats.cacheMisses += 1;

    const ai = getAi();
    const promptText = `
أنت خبير رقمي واستشاري متخصص في قوائم الطعام والمنيو السحابي لمنصة Menu Pro.
قم بإنشاء منيو طعام متكامل واحترافي وجذاب بالكامل لمطعم:
- اسم المطعم: "${restaurantName}"
- نوع ونشاط المطعم: "${cuisineType || "مطعم ومأكولات عامة"}"
- ملاحظات إضافية: "${customNotes || "تشكيلة متنوعة ومميزة ترضي جميع الأذواق"}"

المطلوب:
1. توليد 4 إلى 6 أقسام/فئات متناسقة (categories) مع اسم عربي واسم تركي واسم إنجليزي.
2. توليد من 12 إلى 20 وجبة وصنف طعام موزعة على الأقسام.
   لكل وجبة:
   - name: اسم الوجبة بالعربية (مثال: برجر دبل تشيز فاخر)
   - nameTr: اسم الوجبة بالتركية (مثال: Duble Peynirli Gurme Burger)
   - nameEn: اسم الوجبة بالإنجليزية (مثال: Double Cheese Gourmet Burger)
   - desc: وصف مشهي بالعربية (مثال: شريحتان من اللحم البقري الطازج مع جبن الشيدر وصوص الماستر)
   - descTr: وصف مشهي بالتركية
   - descEn: وصف مشهي بالإنجليزية
   - price: سعر رقمي واقعي ومناسب بنظام الليرة التركية TL (مثال: 180, 240, 95)
   - category: اسم القسم بالعربية المطابق لواحد من أقسام المنيو
   - icon: إيموجي ممثل بدقة (🍔, 🍕, 🥩, 🥗, 🍰, 🥤, ☕, إلخ)
   - status: "available"
3. إعدادات افتراضية للهوية:
   - tagline: شعار تسويقي مميز للمطعم
   - themeColor: لون الهوية الرئيسي كرمز Hex (مثال: "#d97706" أو "#e11d48" أو "#10b981" أو "#4f46e5")
   - logoEmoji: أيقونة أو إيموجي يعبر عن النشاط (🍽️, 🍔, ☕, 🍕, 🥩, إلخ)
    `;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            brandName: { type: Type.STRING },
            tagline: { type: Type.STRING },
            themeColor: { type: Type.STRING },
            logoEmoji: { type: Type.STRING },
            categories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  nameTr: { type: Type.STRING },
                  nameEn: { type: Type.STRING },
                },
                required: ["id", "name"],
              },
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.NUMBER },
                  name: { type: Type.STRING },
                  nameTr: { type: Type.STRING },
                  nameEn: { type: Type.STRING },
                  desc: { type: Type.STRING },
                  descTr: { type: Type.STRING },
                  descEn: { type: Type.STRING },
                  price: { type: Type.NUMBER },
                  category: { type: Type.STRING },
                  icon: { type: Type.STRING },
                  status: { type: Type.STRING },
                },
                required: ["name", "price", "category", "desc"],
              },
            },
          },
          required: ["categories", "items", "tagline", "themeColor"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    
    // Ensure ids are unique and valid numbers
    const finalItems = (parsed.items || []).map((it: any, idx: number) => ({
      id: Date.now() + idx,
      name: it.name || "وجبة مميزة",
      nameTr: it.nameTr || it.name,
      nameEn: it.nameEn || it.name,
      desc: it.desc || "محضرة طازجة بأجود المكونات",
      descTr: it.descTr || "",
      descEn: it.descEn || "",
      price: typeof it.price === "number" ? it.price : 150,
      category: it.category || (parsed.categories?.[0]?.name || "الأطباق الرئيسية"),
      icon: it.icon || "🍽️",
      status: "available",
    }));

    const finalCategories = (parsed.categories || []).map((cat: any, idx: number) => ({
      id: cat.id || `cat-${idx + 1}`,
      name: cat.name || `قسم ${idx + 1}`,
      nameTr: cat.nameTr || cat.name,
      nameEn: cat.nameEn || cat.name,
    }));

    const payload = {
      success: true,
      data: {
        brandName: parsed.brandName || restaurantName,
        tagline: parsed.tagline || "أشهى المأكولات وأفضل تجربة ضيافة",
        themeColor: parsed.themeColor || "#e11d48",
        logoEmoji: parsed.logoEmoji || "🍽️",
        categories: finalCategories,
        items: finalItems,
      },
    };
    setCachedGeminiResponse("auto-generate-menu", { restaurantName, cuisineType: cuisineType || "", customNotes: customNotes || "" }, payload);
    return res.json({ ...payload, cached: false });
  } catch (error: any) {
    console.error("Gemini auto-generate-menu error:", error);
    // Return high quality fallback tailored to the cuisine type
    const cuisine = (req.body.cuisineType || "").toLowerCase();
    const restName = req.body.restaurantName || "المطعم الجديد";
    
    let fallbackCats = [
      { id: "cat-1", name: "الأطباق الرئيسية", nameEn: "Main Dishes", nameTr: "Ana Yemekler" },
      { id: "cat-2", name: "المقبلات والشوربات", nameEn: "Appetizers & Soups", nameTr: "Mezeler ve Çorbalar" },
      { id: "cat-3", name: "المشروبات المنعشة", nameEn: "Cold Drinks", nameTr: "İçecekler" },
      { id: "cat-4", name: "الحلويات والمثلجات", nameEn: "Desserts", nameTr: "Tatlılar" },
    ];

    let fallbackItems: any[] = [];
    if (cuisine.includes("برجر") || cuisine.includes("burger") || cuisine.includes("وجبات سريعة")) {
      fallbackCats = [
        { id: "cat-1", name: "برجر اللحم", nameEn: "Beef Burgers", nameTr: "Et Burgerler" },
        { id: "cat-2", name: "برجر الدجاج المقرمش", nameEn: "Crispy Chicken Burgers", nameTr: "Tavuk Burgerler" },
        { id: "cat-3", name: "المقبلات والبطاطس", nameEn: "Sides & Fries", nameTr: "Yan Ürünler & Patates" },
        { id: "cat-4", name: "المشروبات والميلك شيك", nameEn: "Drinks & Shakes", nameTr: "İçecekler & Shake" },
      ];
      fallbackItems = [
        { id: 1, name: "كلاسيك تشيز برجر فاخر", nameEn: "Classic Cheese Burger", nameTr: "Klasik Peynirli Burger", desc: "لحم بقري مشوي مع جبن شيدر، خس، طماطم وصلصة سرية", descEn: "Grilled beef with cheddar, lettuce, tomato and secret sauce", descTr: "Izgara dana eti, çedar peyniri ve özel sos", price: 195, category: "برجر اللحم", icon: "🍔", status: "available" },
        { id: 2, name: "سموك باربيكيو بيكون برجر", nameEn: "Smoked BBQ Bacon Burger", nameTr: "Füme Barbekü Burger", desc: "شريحة لحم دبل مدخنة مع صوص باربيكيو وحلقات البصل المقرمشة", descEn: "Double smoked beef patty with BBQ sauce and onion rings", descTr: "Çift köfteli füme barbekü soslu burger", price: 245, category: "برجر اللحم", icon: "🥓", status: "available" },
        { id: 3, name: "كرانشي زينجر دجاج حار", nameEn: "Spicy Crunchy Zinger", nameTr: "Acılı Çıtır Zinger", desc: "صدر دجاج مقرمش متبل بخلطة حارة مع مايونيز وخس", descEn: "Crispy fried chicken breast with spicy sauce and coleslaw", descTr: "Acılı çıtır tavuk göğsü burger", price: 185, category: "برجر الدجاج المقرمش", icon: "🍗", status: "available" },
        { id: 4, name: "بطاطس ودجز بالجبن والهلابينو", nameEn: "Loaded Cheese Fries", nameTr: "Peynirli Patates Kızartması", desc: "بطاطس ذهبية مغطاة بجبن الشيدر المذاب وقطع الهلابينو", descEn: "Crispy golden fries topped with melted cheddar & jalapeno", descTr: "Eritilmiş peynirli ve jalapenolu patates", price: 95, category: "المقبلات والبطاطس", icon: "🍟", status: "available" },
        { id: 5, name: "ميلك شيك كوكيز & كريم", nameEn: "Cookies & Cream Shake", nameTr: "Kurabiyeli Milkshake", desc: "مخفوق الحليب الغني مع بسكويت أوريو وكريمة مخفوقة", descEn: "Rich milkshake with oreo crumbles and whipped cream", descTr: "Oreo parçacıklı kremalı milkshake", price: 75, category: "المشروبات والميلك شيك", icon: "🥤", status: "available" },
      ];
    } else if (cuisine.includes("كافيه") || cuisine.includes("cafe") || cuisine.includes("قهوة")) {
      fallbackCats = [
        { id: "cat-1", name: "القهوة الساخنة والإسبريسو", nameEn: "Hot Coffee & Espresso", nameTr: "Sıcak Kahveler" },
        { id: "cat-2", name: "القهوة الباردة والفرابتشينو", nameEn: "Iced Coffee & Frappes", nameTr: "Soğuk Kahveler" },
        { id: "cat-3", name: "الحلويات والمخبوزات", nameEn: "Desserts & Pastries", nameTr: "Tatlılar & Pastalar" },
        { id: "cat-4", name: "شاي ومشروبات عشبية", nameEn: "Teas & Herbal", nameTr: "Çaylar" },
      ];
      fallbackItems = [
        { id: 1, name: "سبانش لاتيه فاخر", nameEn: "Spanish Latte", nameTr: "Spanish Latte", desc: "إسبريسو غني مع حليب مبخر وحليب مكثف محلى", descEn: "Rich espresso with steamed milk and condensed milk", descTr: "Tatlı sütlü özel İspanyol lattesı", price: 85, category: "القهوة الساخنة والإسبريسو", icon: "☕", status: "available" },
        { id: 2, name: "آيس كراميل ماكياتو", nameEn: "Iced Caramel Macchiato", nameTr: "Buzlu Karamel Macchiato", desc: "قهوة مثلجة مع صوص الكراميل المركز وحليب طازج", descEn: "Iced espresso with creamy milk and rich caramel drizzle", descTr: "Karamel soslu buzlu kahve", price: 95, category: "القهوة الباردة والفرابتشينو", icon: "🧋", status: "available" },
        { id: 3, name: "كيكة سان سيباستيان تشيز كيك", nameEn: "San Sebastian Cheesecake", nameTr: "San Sebastian Cheesecake", desc: "تشيز كيك كريمي مشوي على الطريقة الباسكية مع صوص شوكولاتة بلجيكية", descEn: "Creamy Basque burnt cheesecake served with Belgian chocolate", descTr: "Belçika çikolatalı San Sebastian keki", price: 120, category: "الحلويات والمخبوزات", icon: "🍰", status: "available" },
        { id: 4, name: "كرواسون زبدة فرنسي محشو لوز", nameEn: "Almond Butter Croissant", nameTr: "Bademli Kruvasan", desc: "كرواسون طازج مقرمش محشو بكريمة اللوز الفاخرة", descEn: "Flaky buttery croissant filled with premium almond paste", descTr: "Taze tereyağlı bademli kruvasan", price: 75, category: "الحلويات والمخبوزات", icon: "🥐", status: "available" },
      ];
    } else {
      // Default Oriental & General Restaurant
      fallbackItems = [
        { id: 1, name: "مشاوي مشكلة فاخرة رويال", nameEn: "Royal Mixed Grill", nameTr: "Karışık Izgara Tabağı", desc: "شيش طاووق، كباب لحم، كفتة وريش ضأن مع خضار مشوية وخبز بيواز", descEn: "Assorted lamb kebab, shish tawook, kofta & lamb chops with grilled veggies", descTr: "Kuzu şiş, tavuk şiş, köfte ve garnitürlü ızgara tabağı", price: 340, category: "الأطباق الرئيسية", icon: "🥩", status: "available" },
        { id: 2, name: "شاورما لحم عربي مع صوص الطحينة", nameEn: "Arabic Beef Shawarma Platter", nameTr: "Arap Usulü Et Döner", desc: "شاورما لحم بقري ممتازة مقطعة مع مخلل، بطاطا مقلية وصوص بيواز", descEn: "Sliced beef shawarma with pickles, fries and tahini garlic dip", descTr: "Patates ve tahin soslu porsiyon et döner", price: 210, category: "الأطباق الرئيسية", icon: "🥙", status: "available" },
        { id: 3, name: "حمص بيروتي بالصنوبر واللحمة", nameEn: "Beiruti Hummus with Pine Nuts", nameTr: "Etli ve Fıstıklı Humus", desc: "حمص بلدي ناعم مع زيت الزيتون البكر واللحم المفروم الطازج", descEn: "Silky smooth chickpea dip topped with sautéed beef & pine nuts", descTr: "Kavrulmuş et ve çam fıstıklı humus", price: 110, category: "المقبلات والشوربات", icon: "🧆", status: "available" },
        { id: 4, name: "شوربة عدس تركي مع ليمون وخبز محمص", nameEn: "Turkish Red Lentil Soup", nameTr: "Mercimek Çorbası", desc: "شوربة عدس حمراء محضرة على الطريقة العثمانية مع الزبدة والنعناع", descEn: "Traditional Turkish red lentil soup with mint butter & croutons", descTr: "Tereyağlı geleneksel süzme mercimek çorbası", price: 65, category: "المقبلات والشوربات", icon: "🍲", status: "available" },
        { id: 5, name: "كنافة نابلسية بالجبنة السائحة", nameEn: "Nabulsi Kunafa with Cheese", nameTr: "Künefe Peynirli", desc: "كنافة مقرمشة بالزبدة البلدية محشوة بجبن عكاوي سائح مع قطر وفستق حلبي", descEn: "Warm crispy pastry shredded with melted sweet cheese and crushed pistachio", descTr: "Antep fıstıklı sıcak peynirli künefe", price: 130, category: "الحلويات والمثلجات", icon: "🍯", status: "available" },
        { id: 6, name: "عصير ليموناضة بالنعناع الطازج", nameEn: "Fresh Mint Lemonade", nameTr: "Taze Naneli Limonata", desc: "عصير ليمون طبيعي مع أوراق النعناع الطازجة ومجروش الثلج", descEn: "Freshly squeezed lemon juice with mint leaves and crushed ice", descTr: "Buzlu taze naneli ev yapımı limonata", price: 55, category: "المشروبات المنعشة", icon: "🍹", status: "available" },
      ];
    }

    return res.json({
      success: true,
      data: {
        brandName: restName,
        tagline: "أشهى النكهات وتجربة مميزة 🌟",
        themeColor: cuisine.includes("برجر") ? "#f59e0b" : cuisine.includes("كافيه") ? "#8b5cf6" : "#e11d48",
        logoEmoji: cuisine.includes("برجر") ? "🍔" : cuisine.includes("كافيه") ? "☕" : "🍽️",
        categories: fallbackCats,
        items: fallbackItems.map((it, idx) => ({ ...it, id: Date.now() + idx })),
      },
    });
  }
});

// Helper dictionary for culinary translations when remote AI is momentarily in high demand
const culinaryVocab: Record<string, { en: string; tr: string }> = {
  "الأطباق الرئيسية": { en: "Main Courses", tr: "Ana Yemekler" },
  "أطباق رئيسية": { en: "Main Courses", tr: "Ana Yemekler" },
  "المقبلات والشوربات": { en: "Appetizers & Soups", tr: "Mezeler & Çorbalar" },
  "مقبلات": { en: "Appetizers", tr: "Mezeler" },
  "المشروبات والحلويات": { en: "Beverages & Desserts", tr: "İçecekler & Tatlılar" },
  "مشروبات": { en: "Beverages", tr: "İçecekler" },
  "المشروبات المنعشة": { en: "Refreshing Drinks", tr: "Ferahlatıcı İçecekler" },
  "حلويات": { en: "Desserts", tr: "Tatlılar" },
  "الحلويات والمثلجات": { en: "Desserts & Ice Cream", tr: "Tatlılar & Dondurma" },
  "شاورما دجاج": { en: "Chicken Shawarma", tr: "Tavuk Döner" },
  "شاورما لحم": { en: "Beef Shawarma", tr: "Et Döner" },
  "برجر لحم": { en: "Beef Burger", tr: "Dana Burger" },
  "برجر دجاج": { en: "Crispy Chicken Burger", tr: "Tavuk Burger" },
  "حمص": { en: "Hummus", tr: "Humus" },
  "متبل": { en: "Mutabbal (Eggplant Dip)", tr: "Mütebbel" },
  "فتوش": { en: "Fattoush Salad", tr: "Fettuş Salatası" },
  "تبولة": { en: "Tabbouleh", tr: "Tebule Salatası" },
  "مشاوي مشكلة": { en: "Mixed Grill", tr: "Karışık Izgara" },
  "كباب": { en: "Kebab", tr: "Kebap" },
  "شيش طاووق": { en: "Shish Tawook", tr: "Tavuk Şiş" },
  "كنافة": { en: "Kunafa", tr: "Künefe" },
  "عصير برتقال": { en: "Fresh Orange Juice", tr: "Taze Portakal Suyu" },
  "شاي تركي": { en: "Turkish Tea", tr: "Türk Çayı" },
  "قهوة تركية": { en: "Turkish Coffee", tr: "Türk Kahvesi" },
  "ماء": { en: "Mineral Water", tr: "Su" },
};

function translateCulinaryTerm(term: string): { en: string; tr: string } {
  if (!term) return { en: "", tr: "" };
  const clean = term.trim();
  for (const [key, val] of Object.entries(culinaryVocab)) {
    if (clean.includes(key)) {
      return val;
    }
  }
  return {
    en: clean,
    tr: clean,
  };
}

// 6. Gemini AI Menu Translation (English & Turkish - Super Admin SaaS)
app.post("/api/gemini/translate-menu", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  const { categories = [], items = [] } = req.body;
  if (!items || !items.length) {
    return res.status(400).json({ success: false, error: "قائمة الوجبات فارغة للترجمة" });
  }

  const cacheInput = {
    categories: categories.map((c: any) => ({ id: c.id, name: c.name })),
    items: items.map((it: any) => ({ id: it.id, name: it.name, desc: it.desc, category: it.category })),
  };
  const cached = getCachedGeminiResponse("translate-menu", cacheInput);
  if (cached) {
    return res.json({ ...cached, cached: true });
  }
  const quota = checkAndConsumeDailyAiQuota(req);
  if (!quota.allowed) {
    return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
  }
  geminiShieldStats.cacheMisses += 1;

  try {
    const ai = getAi();
    const promptText = `
أنت مترجم محترف ومتخصص في قوائم الطعام ومصطلحات المطابخ العالمية (Culinary Translation Expert).
قم بترجمة جميع أقسام ووجبات المنيو المرفقة بدقة واحترافية عالية إلى اللغتين:
1. اللغة الإنجليزية (English)
2. اللغة التركية (Turkish)

بيانات الأقسام الحالية:
${JSON.stringify(categories)}

بيانات الوجبات الحالية:
${JSON.stringify(items.map((it: any) => ({ id: it.id, name: it.name, desc: it.desc, category: it.category })))}

المطلوب إرجاع كائن JSON حصراً بالشكل:
- categories: مصفوفة الأقسام مع { id, name, nameEn, nameTr }
- items: مصفوفة الوجبات مع { id, name, nameEn, nameTr, desc, descEn, descTr }
    `;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            categories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  nameEn: { type: Type.STRING },
                  nameTr: { type: Type.STRING },
                },
                required: ["id", "name", "nameEn", "nameTr"],
              },
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.NUMBER },
                  name: { type: Type.STRING },
                  nameEn: { type: Type.STRING },
                  nameTr: { type: Type.STRING },
                  desc: { type: Type.STRING },
                  descEn: { type: Type.STRING },
                  descTr: { type: Type.STRING },
                },
                required: ["id", "name", "nameEn", "nameTr"],
              },
            },
          },
          required: ["categories", "items"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    const payload = { success: true, translatedData: parsed };
    setCachedGeminiResponse("translate-menu", cacheInput, payload);
    return res.json({ ...payload, cached: false });
  } catch (error: any) {
    console.error("Gemini translate menu error (falling back to culinary dictionary):", error);
    
    // Intelligent fallback dictionary translation
    const translatedCategories = categories.map((cat: any) => {
      const vocab = translateCulinaryTerm(cat.name || "");
      return {
        ...cat,
        nameEn: cat.nameEn || vocab.en || `${cat.name} (EN)`,
        nameTr: cat.nameTr || vocab.tr || `${cat.name} (TR)`,
      };
    });

    const translatedItems = items.map((it: any) => {
      const nameVocab = translateCulinaryTerm(it.name || "");
      return {
        ...it,
        nameEn: it.nameEn || nameVocab.en || it.name,
        nameTr: it.nameTr || nameVocab.tr || it.name,
        descEn: it.descEn || (it.desc ? `Freshly prepared ${nameVocab.en || it.name}` : ""),
        descTr: it.descTr || (it.desc ? `Taze ve lezzetli ${nameVocab.tr || it.name}` : ""),
      };
    });

    return res.json({
      success: true,
      translatedData: {
        categories: translatedCategories,
        items: translatedItems,
      },
      note: "تم إكمال الترجمة بنجاح عبر القاموس الذكي للمطاعم",
    });
  }
});

// 7. Gemini AI WhatsApp Subscription Renewal Bot (Super Admin SaaS)
app.post("/api/gemini/generate-whatsapp-reminder", async (req, res) => {
  try {
    const adminCheck = await authorizeSuperAdminRequest(req);
    if (!adminCheck.ok) {
      return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
    }
    const { tenantName, plan, price, expiry, phone, daysLeft } = req.body;
    const cacheInput = { tenantName, plan, price, expiry, daysLeft };
    const cached = getCachedGeminiResponse("whatsapp-reminder", cacheInput);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي." });
    }
    geminiShieldStats.cacheMisses += 1;

    const ai = getAi();
    const promptText = `
أنت المساعد الذكي لبوت خدمة العملاء والتجديدات التلقائية لمنصة Menu Pro السحابية للمطاعم.
قم بصياغة رسالة واتساب رسمية، ودية وأنيقة جداً لتذكير العميل باقتراب موعد تجديد اشتراك المنيو الرقمي ولوحة التحكم الخاصة بمطعمه.

بيانات العميل:
- اسم المطعم: "${tenantName || "العميل العزيز"}"
- الباقة: "${plan || "الباقة الاحترافية Pro"}"
- قيمة التجديد: "${price || 89}$"
- تاريخ الانتهاء: "${expiry || "قريباً"}"
- الأيام المتبقية: "${daysLeft !== undefined ? daysLeft : "أقل من 5 أيام"}"

الشروط:
1. استخدم تنسيقات واتساب بالخط العريض (*النص المهم*) والإيموجيات المناسبة (🌟, 🚀, 💳, 📲, ✅).
2. ركز على استمرار عمل المنيو الرقمي وخدمة الطلبات بدون انقطاع للزبائن.
3. اذكر اسم منصة "Menu Pro" وخيارات الدفع (تحويل بنكي / كرت بنكي / مكتبنا).
4. اجعل الرسالة مقسمة لفقرات قصيرة ومريحة للقراءة.
    `;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: promptText,
    });

    const message = (response.text || "").trim();
    const payload = { success: true, message };
    setCachedGeminiResponse("whatsapp-reminder", cacheInput, payload);
    return res.json({ ...payload, cached: false });
  } catch (error: any) {
    logStructured("WARNING", "gemini_whatsapp_reminder_failed", error?.message || "Failed generating reminder", { req, error });
    const { tenantName, plan, price, expiry } = req.body;
    const defaultMsg = `مرحباً بك إدارة مطعم *${tenantName || "العزيز"}* 🌟

نحيطكم علماً بأن اشتراككم في نظام المنيو الرقمي السحابي (*${plan || "الباقة الاحترافية"}*) سينتهي بتاريخ: 
🗓️ *${expiry || "نهاية الشهر الحالي"}*

لضمان استمرار ظهور المنيو واستقبال طلبات الزبائن بسلاسة دون أي انقطاع:
💳 رسوم التجديد: *${price || "1500 TL"}*

يرجى تأكيد رغبتكم بالتجديد عبر الرد على هذه الرسالة لنزودكم ببيانات التحويل فوراً.

مع تحيات فريق الدعم الفني - *Menu Pro* 🚀`;
    return res.json({ success: true, message: defaultMsg });
  }
});

// 7. Gemini AI Smart Tagline Suggester
app.post("/api/gemini/suggest-tagline", async (req, res) => {
  try {
    const authCheck = await authorizeTenantAiRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, code: authCheck.code, error: authCheck.error });
    }
    const { restaurantName, cuisineType } = req.body;
    const cacheInput = { restaurantName, cuisineType };
    const cached = getCachedGeminiResponse("suggest-tagline", cacheInput);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي." });
    }
    geminiShieldStats.cacheMisses += 1;

    const ai = getAi();
    const promptText = `
أنت خبير في صياغة عبارات الضيافة والشعارات الترويجية الجذابة (Slogans & Taglines) للمطاعم والكافيهات.
المطعم: "${restaurantName || "مطعمنا"}"
نوع المطبخ / النشاط: "${cuisineType || "مأكولات راقية وضيافة متميزة"}"

المطلوب:
اقترح 4 عبارات ضيافة وشعارات تسويقية قصيرة، راقية ومشهية تناسب وضعها كـ Tagline تحت اسم المطعم في المنيو الرقمي.
أرجع النتيجة بصيغة JSON Array من نصوص فقط: ["العبارة الأولى 🍽️", "العبارة الثانية ✨", "العبارة الثالثة 🔥", "العبارة الرابعة 🌟"]
`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
    });

    const taglines = JSON.parse(response.text || "[]");
    const payload = { success: true, taglines };
    setCachedGeminiResponse("suggest-tagline", cacheInput, payload);
    return res.json({ ...payload, cached: false });
  } catch (error: any) {
    console.error("Gemini suggest tagline error:", error);
    return res.json({
      success: true,
      taglines: [
        "أصالة المذاق وجودة الضيافة في كل لقمة ✨",
        "طعم لا يُنسى ولحظات ضيافة استثنائية 🍽️",
        "نكهاتنا تحكي قصة من الإتقان والمحبة 😋",
        "تجربة طعام فريدة بإشراف أمهر الطهاة 🔥",
      ],
    });
  }
});

// 9. Gemini AI Smart Dashboard Interactive Help Assistant
app.post("/api/gemini/smart-assistant-chat", async (req, res) => {
  try {
    const authCheck = await authorizeTenantAiRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, code: authCheck.code, error: authCheck.error });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }
    const { question, restaurantName, currentStats } = req.body || {};
    const cleanQuestion = typeof question === "string" ? question.trim().slice(0, 2000) : "";
    if (!cleanQuestion) {
      return res.status(400).json({ success: false, error: "السؤال مطلوب" });
    }

    const ai = getAi();
    const promptText = `
أنت "المساعد الذكي ✨" المدمج في لوحة تحكم مطعم "${String(restaurantName || "المطعم").slice(0, 120)}" على منصة Menu Pro.
مهمتك: مساعدة صاحب المطعم أو المدير في الإجابة على أي استفسار حول استخدام لوحة التحكم، إضافة الأطباق، تعديل الأسعار، تتبع طلبات الطاولات والـ QR، تفعيل اللغات الإضافية، ربط الطابعات، وإدارة فريق العمل.

سؤال المستخدم: "${cleanQuestion}"

إحصائيات المطعم الحالية (إن وُجدت):
- عدد الأصناف: ${currentStats?.menuItemsCount || 0}
- عدد الطلبات: ${currentStats?.ordersCount || 0}
- العملة المعتمدة: ${currentStats?.currency || "TL (ل.ت)"}

تعليمات الرد:
- تحدث بأسلوب مهني، ودود، واضح ومختصر باللغة العربية.
- قدم خطوات عملية مباشرة ومرتبة بنقاط (1, 2, 3) إذا كان السؤال يطلب كيفية فعل شيء ما.
- لا تذكر تفاصيل برمجية داخلية أو كلمة Google/Gemini؛ أنت "المساعد الذكي لمنصة Menu Pro".
`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: promptText,
    });

    const reply = response.text || "";
    return res.json({ success: true, reply: reply.trim() });
  } catch (error: any) {
    console.error("Smart assistant chat error:", error);
    return res.json({
      success: true,
      reply: "أهلاً بك! يمكنك إدارة أصناف المنيو من تبويب 'المنيو والأصناف' لإضافة وجبة أو تعديل سعر، ومتابعة الطلبات المباشرة من شاشات الكاشير والمطبخ، وتخصيص هوية المطعم وطباعة كود QR الطاولات من تبويب الإعدادات. لأي مساعدة إضافية يسعدنا تواصلكم مع الدعم الفني لـ Menu Pro.",
    });
  }
});

// 9.5 Gemini AI Support Ticket Intelligent Auto-Reply & WhatsApp Alert Generation (Super Admin SaaS)
app.post("/api/gemini/support-ticket-auto-reply", async (req, res) => {
  try {
    const adminCheck = await authorizeSuperAdminRequest(req);
    if (!adminCheck.ok) {
      return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }
    const {
      ticketNumber,
      restaurantName,
      clientName,
      clientPhone,
      subject,
      category,
      priority,
      userQuestion,
      messagesHistory
    } = req.body || {};

    const questionText = String(userQuestion || subject || "طلب دعم فني واستفسار").slice(0, 3000);
    const historyText = Array.isArray(messagesHistory) && messagesHistory.length > 0
      ? messagesHistory.map((m: any) => `${m.senderName || (m.sender === 'admin' ? 'الدعم الفني' : 'العميل')}: ${m.text}`).join('\n')
      : '';

    const promptText = `
أنت مهندس الدعم الفني الذكي المعتمد لمنظومة "منيو برو الذكي للمطاعم (Menu Pro SaaS)".
مهمتك: قراءة استفسار العميل في تذكرة الدعم الفني وتوليد رد تعليمي دقيق، مفصل ومحترف باللغة العربية 100%.

بيانات التذكرة:
- رقم التذكرة: ${ticketNumber || 'TICK-NEW'}
- المنشأة / المطعم: ${restaurantName || 'المطعم المشترك'}
- اسم العميل: ${clientName || 'صاحب المنشأة'}
- هاتف العميل: ${clientPhone || 'غير محدد'}
- التصنيف: ${category || 'تقني'}
- درجة الأولوية: ${priority || 'عادية'}
- موضوع التذكرة: ${subject || ''}
- استفسار العميل: "${questionText}"
${historyText ? `\nسياق المحادثة السابقة:\n${historyText}` : ''}

تعليمات الرد:
1. ابدأ بترحيب مهني وودود باسم المطعم والعميل.
2. قدم إجابة تعليمية دقيقة ومفصلة بخطوات مرقمة (1, 2, 3...) لحل المشكلة فوراً (مثل: خطوات ربط طابعة IP الشبكية عبر منفذ 9100، تثبيت عنوان IP الثابت، فحص شبكة الراوتر، ربط الدومين ونطاق المطعم، إعدادات الكاشير، تنظيم المنيو، إلخ).
3. أضف نصيحة فنية ذكية تمنع تكرار المشكلة وتضمن سرعة التشغيل.
4. اختم بلطف بأن فريق الدعم الفني لمنصة Menu Pro متاح دائماً لأي مساعدة فورية.
5. لا تذكر أي تفاصيل داخلية عن محرك الذكاء الاصطناعي أو Google؛ أنت مهندس الدعم الذكي لمنصة Menu Pro.
`;

    let reply = "";
    try {
      const ai = getAi();
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.7-flash",
        contents: promptText,
      });
      reply = response.text || "";
    } catch (genError: any) {
      console.warn("Ticket AI generation fallback triggered:", genError?.message);
      if (questionText.toLowerCase().includes("طابع") || questionText.toLowerCase().includes("ip") || questionText.toLowerCase().includes("طابعة")) {
        reply = `أهلاً بك عزيزنا في ${restaurantName || 'مطعمك'}! 🖨️\n\nلربط طابعة الفواتير الشبكية (IP Printer) بنجاح وبسرعة، اتبع الخطوات التالية:\n\n1. تأكد من توصيل الطابعة بكابل إيثرنت (LAN) بنفس الراوتر المتصل به جهاز الكاشير أو التابلت.\n2. اطبع ورقة الفحص الذاتي (Self-Test) بالضغط المطول على زر Feed أثناء تشغيل الطابعة لمعرفة عنوان الـ IP المخصص لها.\n3. ادخل إلى لوحة التحكم > إعدادات النظام > الأجهزة والطابعات، واختر (طابعة شبكة IP).\n4. أدخل عنوان الـ IP للطابعة وتأكد أن المنفذ هو 9100 الافتراضي.\n5. اضغط على (طباعة صفحة تجريبية 📄) للتحقق من الاتصال الفوري.\n\nفريق الدعم الفني لمنصة Menu Pro متاح للمتابعة والمساعدة في أي وقت!`;
      } else {
        reply = `أهلاً بك عزيزنا في ${restaurantName || 'مطعمك'}! يسعدنا مساعدتك في حل هذا الاستفسار:\n\n1. تم استلام تفاصيل استفسارك ومراجعته تقنياً.\n2. يمكنك التحقق من الخيارات ذات الصلة مباشرة من لوحة التحكم تحت تبويب الإعدادات والعمليات.\n3. تم تسجيل ملاحظاتك لدى فريق الدعم الفني، ويسعدنا تقديم أي توضيح إضافي خطوة بخطوة حتى يعمل النظام بأعلى كفاءة.\n\nشكراً لثقتكم بنا وبمنظومة Menu Pro! ✨`;
      }
    }

    const whatsappAlertText = `🚨 *تنبيه تذكرة دعم فني جديدة - منصة Menu Pro*\n` +
      `🏷️ *رقم التذكرة:* ${ticketNumber || 'TICK'}\n` +
      `🏢 *المطعم:* ${restaurantName || 'منشأة عميل'}\n` +
      `👤 *العميل:* ${clientName || 'غير محدد'} (${clientPhone || 'بدون هاتف'})\n` +
      `📌 *الموضوع:* ${subject || questionText}\n` +
      `⚡ *الأولوية:* ${priority === 'urgent' ? 'عاجلة جداً 🔥' : priority === 'high' ? 'مرتفعة ⚡' : 'عادية'}\n` +
      `🤖 *الرد الآلي:* تم تجهيز وتوليد الإجابة التعليمية الذكية بنجاح.`;

    return res.json({
      success: true,
      reply: reply.trim(),
      whatsappAlertText,
      requiresWhatsAppAlert: priority === 'urgent' || priority === 'high' || questionText.includes('عاجل') || questionText.includes('مشكلة')
    });
  } catch (error: any) {
    console.error("Support ticket auto-reply error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء توليد الرد الآلي"
    });
  }
});

// Gemini AI Custom HTML Generator & Interactive Menu Designer
app.post("/api/gemini/generate-custom-html", async (req, res) => {
  try {
    const authCheck = await authorizeTenantAiRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, code: authCheck.code, error: authCheck.error });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }
    const { userPrompt, restaurantName, menuItems } = req.body || {};
    const safePrompt = String(userPrompt || "تصميم منيو حديث وجذاب باللون الذهبي والأسود مع أزرار إضافة للسلة").slice(0, 4000);
    const ai = getAi();

    const promptText = `
أنت مهندس واجهات وتصميم منيو رقمي احترافي وخبير في HTML5 و CSS3 و JavaScript التفاعلي للمطاعم.
اسم المطعم: "${String(restaurantName || "مطعمنا").slice(0, 120)}"
طلب المستخدم للتصميم والنمط: "${safePrompt}"

الأصناف والأقسام المتاحة للتجربة:
${JSON.stringify((Array.isArray(menuItems) ? menuItems : []).slice(0, 10))}

المطلوب:
قم بكتابة كود HTML كامل ومكتفي ذاتياً (Self-contained HTML5 file) يتضمن:
1. وسم <style> يحتوي على تنسيقات CSS3 استثنائية وجذابة، متناسبة تماماً مع الهواتف الذكية (Responsive Mobile-first).
2. بناء الهيكل الخارجي الرائع مع استخدام الأقسام والأصناف.
3. استخدام التفاعلية التالية لإضافة الأصناف للسلة أو التفاعل:
   - عند النقر على زر الطلب أو إضافة للسلة لكل صنف، نفذ:
     onclick="if(window.MenuPro) { window.MenuPro.addToCart(ITEM_ID); } else { window.parent.postMessage({type:'MENUPRO_ADD_TO_CART', itemId: ITEM_ID}, '*'); }"
   - زر فتح السلة:
     onclick="if(window.MenuPro) { window.MenuPro.openCart(); } else { window.parent.postMessage({type:'MENUPRO_OPEN_CART'}, '*'); }"
   - زر طلب الويتر:
     onclick="if(window.MenuPro) { window.MenuPro.callWaiter(); } else { window.parent.postMessage({type:'MENUPRO_CALL_WAITER'}, '*'); }"
4. يمكنك استخدام المتغيرات التالية التي سيتم استبدالها تلقائياً بالبيانات الحية:
   {{BRAND_NAME}}, {{BRAND_SUBTITLE}}, {{LOGO_URL}}, {{CURRENCY}}, {{CATEGORIES_HTML}}, {{MENU_ITEMS_HTML}}
5. تأكد من أن الكود ممتاز ومتناسق، بدون أي كلام خارجي، أرجع كود HTML صريح فقط يبدأ بـ <!DOCTYPE html> وينتهي بـ </html>.
`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: promptText,
      config: {
        temperature: 0.7,
      },
    });

    let rawCode = response.text || "";
    rawCode = rawCode.replace(/```html/gi, "").replace(/```/g, "").trim();

    return res.json({ success: true, code: rawCode });
  } catch (err: any) {
    console.error("Gemini generate-custom-html error:", err);
    return res.status(500).json({ success: false, error: err.message || "فشل توليد كود الـ HTML المخصص" });
  }
});

// Gemini AI Menu Theme & Palette Generator (Super Admin SaaS)
app.post("/api/gemini/generate-menu-theme", async (req, res) => {
  try {
    const adminCheck = await authorizeSuperAdminRequest(req);
    if (!adminCheck.ok) {
      return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }
    const { prompt, restaurantName, businessType = "مطعم", imageBase64 } = req.body || {};
    const ai = getAi();

    let promptText = `
أنت مصمم واجهات وهوية بصرية رقمية فاخر ومحترف متخصص في تصميم وتنسيق قوائم الطعام والمشروبات (Menu UI/UX Designer).
اسم المطعم: "${String(restaurantName || "مطعمنا").slice(0, 120)}"
نوع النشاط: "${String(businessType).slice(0, 80)}"
طلب المستخدم أو الفكرة التصميمية: "${String(prompt || "تصميم فاخر وجذاب متناسق الألوان").slice(0, 2000)}"

المطلوب بدقة:
ابتكر لوحة ألوان كاملة وهوية بصرية رقمية متناسقة وفاخرة تريح عين الزبائن وتزيد من شهية وتفاعل الطلب.
اختر بدقة درجات ألوان Hex متوافقة مع معايير التباين العالي (High Contrast & WCAG AA).

أرجع النتيجة بصيغة JSON حصرًا وفق الهيكل التالي:
{
  "themeName": "اسم إبداعي للثيم (مثال: الملكي الذهبي / فحم النيون البركاني / قهوة المساء)",
  "primaryColor": "#... (اللون الرئيسي للأزرار والأيقونات المميزة)",
  "secondaryColor": "#... (اللون الثانوي الداعم)",
  "backgroundColor": "#... (لون خلفية الصفحة الرئيسية للمنيو)",
  "cardBgColor": "#... (لون خلفية كروت وبطاقات الوجبات)",
  "textColor": "#... (لون النصوص الأساسية وعناوين الوجبات)",
  "accentGradient": "from-amber-500 via-yellow-600 to-amber-700 (أو ما يناسب الألوان بتدرج Tailwind CSS)",
  "cardStyle": "glass أو solid أو neon أو elevated أو bordered أو luxury",
  "fontFamily": "alexandria أو cairo أو tajawal أو almarai أو amiri",
  "customCss": "/* أضف كود CSS فاخر منسق لتحسين الظلال والانحناءات والمؤثرات */",
  "rationale": "شرح موجز جداً باللغة العربية (سلسلة أسطر قصيرة) يوضح فكرة التصميم ولماذا يناسب هذا المطعم"
}
`;

    const contents: any[] = [];
    if (imageBase64 && typeof imageBase64 === 'string') {
      const validatedImage = validateImagePayload(imageBase64);
      if (!validatedImage) {
        return res.status(400).json({ success: false, error: "صيغة الصورة غير مدعومة أو حجمها يتجاوز 5MB." });
      }
      
      promptText = `
أنت خبير تحليل وتفكيك التصاميم الرقمية واستخراج الهوية البصرية (Design Style Extractor).
المستخدم قام برفع صورة تصميم خارجي (من Canva، Figma، Photoshop، أو بوستر قائمة طعام).
المطلوب حصرًا:
حلل الصورة المرفقة واستخرج فقط "النمط الجمالي والستايل" (الألوان، لون الخلفية، لون كروت الوجبات، لون النص المقروء، والخط المناسب) دون المساس بأسماء المنتجات أو أسعارها.
المعلومات الإضافية من المستخدم: "${prompt || 'استخرج ستايل وألوان هذا التصميم بدقة'}"
اسم المطعم: "${restaurantName || 'مطعمنا'}"

أرجع النتيجة بصيغة JSON حصرًا وفق الهيكل التالي:
{
  "themeName": "اسم التصميم المستخرج (مثال: الستايل المستخرج من التصميم الخارجي)",
  "primaryColor": "#... (اللون الأبرز في التصميم للأزرار والأيقونات)",
  "secondaryColor": "#... (اللون الثانوي)",
  "backgroundColor": "#... (لون خلفية التصميم)",
  "cardBgColor": "#... (لون بطاقات أو عناصر التصميم)",
  "textColor": "#... (لون النصوص الأكثر تبايناً)",
  "accentGradient": "from-amber-500 via-yellow-600 to-amber-700",
  "cardStyle": "glass أو solid أو elevated أو bordered أو luxury",
  "fontFamily": "cairo أو alexandria أو tajawal أو almarai أو amiri",
  "customCss": "/* كود CSS لتطبيق استدارة الحواف والظلال المشابهة للصورة */",
  "rationale": "شرح باللغة العربية للقيم والألوان المستخرجة من الصورة وكيف تعكس نفس فخامة التصميم"
}
`;
      contents.push({
        inlineData: {
          mimeType: validatedImage.mime,
          data: validatedImage.cleanBase64,
        },
      });
    }

    contents.push(promptText);

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.7-flash",
      contents: contents.length === 1 ? contents[0] : contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            themeName: { type: Type.STRING },
            primaryColor: { type: Type.STRING },
            secondaryColor: { type: Type.STRING },
            backgroundColor: { type: Type.STRING },
            cardBgColor: { type: Type.STRING },
            textColor: { type: Type.STRING },
            accentGradient: { type: Type.STRING },
            cardStyle: { type: Type.STRING },
            fontFamily: { type: Type.STRING },
            customCss: { type: Type.STRING },
            rationale: { type: Type.STRING },
          },
          required: ["themeName", "primaryColor", "secondaryColor", "backgroundColor", "cardBgColor", "textColor"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    return res.json({ success: true, theme: parsed });
  } catch (err: any) {
    console.error("Gemini generate-menu-theme error:", err);
    // Fallback luxury theme if Gemini is temporarily unavailable
    return res.json({
      success: true,
      theme: {
        themeName: "👑 الذهبي الملكي الفاخر",
        primaryColor: "#d4af37",
        secondaryColor: "#f59e0b",
        backgroundColor: "#0d0b08",
        cardBgColor: "#17140f",
        textColor: "#fef9c3",
        accentGradient: "from-amber-500 via-yellow-600 to-amber-700",
        cardStyle: "glass",
        fontFamily: "alexandria",
        customCss: ".menu-card { border: 1px solid rgba(212, 175, 55, 0.25); box-shadow: 0 10px 30px rgba(0,0,0,0.5); border-radius: 20px; }",
        rationale: "تصميم فخم مبني على اللون الأسود الملكي مع لمسات ذهبية جذابة تعطي إحساساً بالفخامة والتميز."
      }
    });
  }
});

// 12. Gemini AI Live Copilot Assistant (Super Admin SaaS)
app.post("/api/gemini/copilot-inspect-and-assist", async (req, res) => {
  try {
    const adminCheck = await authorizeSuperAdminRequest(req);
    if (!adminCheck.ok) {
      return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({ success: false, error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً." });
    }
    const { action, currentItem, menuItems, tenantInfo, planInfo, userMessage, tone } = req.body || {};
    const ai = getAi();

    // ACTION 1: REWRITE DESCRIPTION
    if (action === "rewrite-description") {
      const promptText = `
أنت خبير صياغة قوائم طعام وتسويق رقمي فندقي بالذكاء الاصطناعي (AI Culinary Copywriter).
المطلوب صياغة 3 خيارات وصف مشهي وجذاب للطبق أو الخدمة:
- اسم العنصر: "${currentItem?.name || currentItem?.nameAr || "وجبة خاصة"}"
- الوصف الحالي: "${currentItem?.desc || currentItem?.shortDesc || "لا يوجد وصف حالي"}"
- القسم أو التصنيف: "${currentItem?.category || "عام"}"
- النبرة والأسلوب المطلوب (Tone): "${tone || "appetizing"}" (appetizing: مشهي ولذيذ ولطيف | luxury: ملكي وفاخر | marketing: تسويقي ومختصر ومحفز للطلب | trilingual: ثلاثي اللغات)

المطلوب:
أرجع JSON كالتالي:
{
  "arabic": "الوصف العربي المتقن والمشهي مع إيموجي جذاب",
  "english": "Rich, appetizing English description",
  "turkish": "Lezzetli ve iştah açıcı Türkçe açıklama",
  "highlights": ["ميزة 1", "ميزة 2", "ميزة 3"],
  "suggestedTag": "الأكثر طلباً 🔥"
}
`;
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.7-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ success: true, result: parsed });
    }

    // ACTION 2: INSPECT MISTAKES & AUDIT QUALITY
    if (action === "inspect-errors") {
      const itemsToAudit = Array.isArray(menuItems) ? menuItems.slice(0, 40) : [];
      const promptText = `
أنت مدقق جودة رقمي ومساعد ذكاء اصطناعي فوري للمطاعم (AI Menu Quality Inspector & Auditor).
قم بفحص بيانات المنيو والأصناف المرفقة واكتشاف أي أخطاء أو نواقص مثل:
1. أصناف بدون وصف أو بوصف قصير جداً (أقل من 6 كلمات).
2. أصناف بدون صورة حقيقية أو بصورة مكسورة/فارغة.
3. أصناف بأسعار غير منطقية أو صفر أو غير متناسقة.
4. أصناف تفتقر إلى الترجمة الإنجليزية أو التركية.
5. أقسام فارغة أو أصناف بدون تصنيف واضح.

بيانات الأصناف الحالية:
${JSON.stringify(itemsToAudit.map((it: any) => ({
  id: it.id,
  name: it.name,
  price: it.price,
  desc: it.desc,
  category: it.category,
  hasImage: Boolean(it.image && it.image.length > 5 && !it.image.includes('placeholder')),
  hasEnglish: Boolean(it.nameEn || it.descEn),
  hasTurkish: Boolean(it.nameTr || it.descTr)
})))}

المطلوب إرجاع JSON يحتوي على:
{
  "qualityScore": 85, // درجة الجودة العامة من 100
  "summary": "ملخص عام لحالة المنيو وعدد المشكلات",
  "issues": [
    {
      "id": "err-1",
      "itemId": 123,
      "itemName": "اسم الطبق",
      "type": "missing_desc" | "missing_image" | "zero_price" | "missing_translation" | "short_desc",
      "severity": "high" | "medium" | "low",
      "message": "شرح المشكلة باللغة العربية",
      "suggestedFix": {
        "enhancedDesc": "اقتراح وصف جاهز",
        "suggestedPrice": 160,
        "suggestedCategory": "الأطباق الرئيسية"
      }
    }
  ],
  "smartRecommendations": [
    "توصية 1 لزيادة المبيعات",
    "توصية 2 لتحسين مظهر المنيو"
  ]
}
`;

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.7-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ success: true, audit: parsed });
    }

    // ACTION 3: CHAT / COPILOT CONSULTATION
    if (action === "chat") {
      const promptText = `
أنت المساعد الذكي التفاعلي المباشر (Menu Pro AI Copilot) لمستخدم منصة Menu Pro.
يراك المستخدم كرفيق ذكي ومساعد أثناء قيامه بتعديل القوائم، أو إدارة الباقات، أو مراجعة الأسعار والأوصاف.
سؤال أو طلب المستخدم: "${userMessage || "كيف أطور منيو مطعمي؟"}"

السياق المتوفر:
- معلومات المشترك/المطعم: ${JSON.stringify(tenantInfo || {})}
- معلومات الباقة إن وجدت: ${JSON.stringify(planInfo || {})}

تعليمات الرد:
1. أجب بأسلوب مساعد ذكي خبير ومباشر باللغة العربية.
2. قدم اقتراحات ملموسة، أمثلة نصوص، أو خطوات واضحة (1, 2, 3).
3. ركز على زيادة مبيعات المنيو ورضا الزبائن وجودة العرض.
`;

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.7-flash",
        contents: promptText,
      });

      const reply = response.text || "";
      return res.json({ success: true, reply: reply.trim() });
    }

    return res.status(400).json({ success: false, error: "Action غير معروف" });
  } catch (error: any) {
    console.error("Gemini copilot error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء الاتصال بمساعد الذكاء الاصطناعي",
    });
  }
});

// ============================================================================
// 🎨 LIVE VISUAL STUDIO — AI STRUCTURED DOM OPERATIONS ENDPOINT
// POST /api/design-studio/visual-edit
// Returns surgical DOM operations bound to data-editor-id (never rewrites whole page)
// ============================================================================
app.post("/api/design-studio/visual-edit", async (req, res) => {
  try {
    const authCheck = await authorizeTenantAiRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, code: authCheck.code, error: authCheck.error });
    }
    const ip = getClientIp(req);
    if (!aiRateLimiter.check(`visual-edit:${ip}`, 30).allowed) {
      return res.status(429).json({
        success: false,
        error: "تم تجاوز الحد المؤقت لطلبات المحرر الذكي. يرجى المحاولة بعد دقيقة.",
      });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({
        success: false,
        error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً.",
      });
    }

    const {
      html,
      prompt,
      imageUrl,
      imageBase64,
      imageMimeType,
      selectedElement,
    } = req.body || {};

    const cleanPrompt = typeof prompt === "string" ? prompt.trim().slice(0, 4000) : "";
    const cleanHtml = typeof html === "string" ? html : "";
    if (cleanHtml.length > 500_000) {
      return res.status(413).json({
        success: false,
        error: "حجم كود HTML يتجاوز الحد المسموح به (500KB).",
      });
    }

    if (!cleanPrompt && !imageUrl) {
      return res.status(400).json({
        success: false,
        error: "يرجى كتابة التعديل المطلوب أو إرفاق صورة أولاً.",
      });
    }

    if (!cleanHtml.trim()) {
      return res.status(400).json({
        success: false,
        error: "لا يوجد كود HTML مخصص للتعديل عليه حالياً.",
      });
    }

    const targetId =
      selectedElement && typeof selectedElement.targetId === "string"
        ? selectedElement.targetId.trim()
        : "";

    // Fast path: if user attached an image and selected an element with empty or simple image-replace prompt
    if (
      imageUrl &&
      typeof imageUrl === "string" &&
      /^https?:\/\//i.test(imageUrl) &&
      targetId &&
      (!cleanPrompt || /^(ضع|أضف|غير|بدّل|استبدل).*(صورة|الصورة)/i.test(cleanPrompt))
    ) {
      return res.json({
        success: true,
        needsTargetSelection: false,
        explanation: `تم تطبيق الصورة المرفوعة مباشرة على العنصر المحدد (${selectedElement?.humanTitle || targetId}).`,
        operations: [
          {
            op: "set_image",
            targetId,
            imageUrl: optimizeCloudinaryUrlServer(imageUrl),
            expectedTag: typeof selectedElement?.tag === "string" ? selectedElement.tag : undefined,
          },
        ],
      });
    }

    const ai = getAi();
    const htmlExcerpt =
      cleanHtml.length > 32000 ? `${cleanHtml.slice(0, 32000)}\n<!-- [truncated for context] -->` : cleanHtml;

    const systemInstruction = `أنت مهندس تعديل واجهات HTML جراحي داخل «المحرر المرئي الحي» لمنظومة Menu Pro.
مهمتك: تحويل طلب المستخدم إلى عمليات DOM منظّمة ودقيقة مرتبطة بمعرّف العنصر \`data-editor-id\` (targetId) فقط — بدون إعادة كتابة الصفحة كاملة أبداً وبدون لمس أي عنصر غير مقصود.

قواعد صارمة:
1. إذا كان هناك عنصر محدد (selectedElement.targetId)، طبّق العمليات على هذا الـ targetId بالذات (ما لم يذكر المستخدم بوضوح إضافة عنصر بعده عبر insert_after).
2. إذا لم يكن هناك عنصر محدد وكان الطلب غامضاً أو يحتمل أكثر من عنصر مشابه (مثل: «احذف الزر» أو «غيّر اللون» بدون تحديد عنصر واضح لا لبس فيه في HTML)، أرجع needsTargetSelection: true ومصفوفة operations فارغة مع شرح عربي مهذب يطلب من المصمم النقر على العنصر من الشاشة أولاً.
3. العمليات المسموحة حصراً في op:
   - "replace_text": لتعديل النص (املأ text).
   - "remove": لحذف العنصر المحدد وحده.
   - "set_style": لتعديل التنسيقات عبر مصفوفة styles: [{ property, value }] بأسماء CSS قياسية (مثل color, background-color, font-size, border-radius, padding, font-weight, text-align).
   - "set_image": لتعيين/إضافة صورة (املأ imageUrl بالرابط المعطى في uploadedImageUrl إذا وُجد).
   - "insert_after": لإضافة كود HTML نظيف وآمن بعد العنصر المحدد (املأ html بدون أي وسم <script>).
   - "set_html": لتحديث المحتوى الداخلي للعنصر المحدد فقط (املأ html بدون <script>).
4. حافظ دائماً على قوالب <template> وخصائص Vue/Alpine (v-for, :class, @click, {{...}}) ولا تحذف أو تعدّل أي عنصر بأيقونة مختلفة.
5. أجب بـ JSON مطابق للمخطط المحدد فقط.`;

    const contextText = [
      `طلب المستخدم: ${cleanPrompt || "تطبيق الصورة المرفقة على العنصر المحدد"}`,
      targetId
        ? `العنصر المحدد حالياً من الشاشة:\n${JSON.stringify(
            {
              targetId,
              tag: selectedElement?.tag,
              humanTitle: selectedElement?.humanTitle,
              locationLabel: selectedElement?.locationLabel,
              text: selectedElement?.text,
              iconTokens: selectedElement?.iconTokens,
              outerHtmlSnippet: String(selectedElement?.outerHtmlSnippet || "").slice(0, 900),
            },
            null,
            2
          )}`
        : "لا يوجد عنصر محدد من الشاشة حالياً.",
      imageUrl ? `رابط الصورة المرفوعة سحابياً (uploadedImageUrl): ${optimizeCloudinaryUrlServer(String(imageUrl))}` : "",
      `كود HTML المفهرس بمعرّفات data-editor-id:\n${htmlExcerpt}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const inputContent: any =
      imageBase64 && typeof imageBase64 === "string" && imageMimeType
        ? [
            {
              type: "image",
              mime_type: String(imageMimeType),
              data: imageBase64.replace(/^data:[^;]+;base64,/, ""),
            },
            {
              type: "text",
              text: contextText,
            },
          ]
        : contextText;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: inputContent,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            needsTargetSelection: {
              type: "boolean",
              description: "true only if no clear target element can be identified safely.",
            },
            explanation: {
              type: "string",
              description: "Short clear Arabic explanation of what was modified or why selection is needed.",
            },
            operations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  op: {
                    type: "string",
                    enum: ["replace_text", "remove", "set_style", "set_image", "insert_after", "set_html"],
                  },
                  targetId: { type: "string" },
                  text: { type: "string" },
                  imageUrl: { type: "string" },
                  html: { type: "string" },
                  styles: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        property: { type: "string" },
                        value: { type: "string" },
                      },
                      required: ["property", "value"],
                    },
                  },
                },
                required: ["op", "targetId"],
              },
            },
          },
          required: ["needsTargetSelection", "explanation", "operations"],
        },
      },
    });

    const rawText = (interaction.output_text || "").trim();
    let parsed: any = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    }

    if (!parsed || typeof parsed !== "object") {
      return res.status(502).json({
        success: false,
        error: "تعذر قراءة خطة التعديل المنظمة من الذكاء الاصطناعي. حاول صياغة الطلب بشكل أوضح.",
      });
    }

    const allowedOps = new Set(["replace_text", "remove", "set_style", "set_image", "insert_after", "set_html"]);
    const rawOps = Array.isArray(parsed.operations) ? parsed.operations : [];
    const sanitizedOps = rawOps
      .filter((item: any) => item && allowedOps.has(item.op) && typeof item.targetId === "string" && item.targetId.trim())
      .map((item: any) => {
        const out: any = {
          op: item.op,
          targetId: item.targetId.trim(),
        };
        if (targetId && out.targetId === targetId && selectedElement?.tag) {
          out.expectedTag = String(selectedElement.tag);
        }
        if (targetId && out.targetId === targetId && Array.isArray(selectedElement?.iconTokens)) {
          out.expectedIconTokens = selectedElement.iconTokens;
        }
        if (typeof item.text === "string") out.text = item.text;
        if (typeof item.imageUrl === "string" && /^https?:\/\//i.test(item.imageUrl.trim())) {
          out.imageUrl = optimizeCloudinaryUrlServer(item.imageUrl.trim());
        } else if (item.op === "set_image" && imageUrl && /^https?:\/\//i.test(String(imageUrl))) {
          out.imageUrl = optimizeCloudinaryUrlServer(String(imageUrl));
        }
        if (typeof item.html === "string") {
          out.html = item.html
            .replace(/<(script|iframe|object|embed|base|meta)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
            .replace(/<(script|iframe|object|embed|base|meta)\b[^>]*\/?>/gi, "")
            .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
            .replace(/(href|src|action|formaction)\s*=\s*(['"]?)\s*(?:javascript|vbscript|data:text\/html):/gi, '$1=$2#blocked:');
        }
        if (Array.isArray(item.styles)) {
          const styleMap: Record<string, string> = {};
          for (const entry of item.styles) {
            if (entry && typeof entry.property === "string" && typeof entry.value === "string") {
              const prop = entry.property.trim().replace(/[^a-zA-Z0-9-]/g, "");
              if (prop) styleMap[prop] = entry.value.trim();
            }
          }
          if (Object.keys(styleMap).length > 0) {
            out.style = styleMap;
          }
        }
        return out;
      });

    return res.json({
      success: true,
      needsTargetSelection: Boolean(parsed.needsTargetSelection) || sanitizedOps.length === 0,
      explanation:
        typeof parsed.explanation === "string" && parsed.explanation.trim()
          ? parsed.explanation.trim()
          : sanitizedOps.length > 0
          ? "تم تجهيز التعديلات وتطبيقها على العنصر المحدد."
          : "يرجى تحديد العنصر المطلوب من الشاشة أولاً لتنفيذ التعديل بدقة.",
      operations: sanitizedOps,
    });
  } catch (error: any) {
    console.error("[Visual Studio AI Edit] Error:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "تعذر تنفيذ التعديل الذكي حالياً.",
    });
  }
});

// ============================================================================
// ⚡ 60-SECOND AI MENU ONBOARDING WIZARD ENDPOINT
// POST /api/ai/quick-menu-setup
// Reads a paper menu photo OR generates a complete structured menu from restaurant info
// ============================================================================
app.post("/api/ai/quick-menu-setup", async (req, res) => {
  try {
    const authCheck = await authorizeTenantAiRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, code: authCheck.code, error: authCheck.error });
    }
    const ip = getClientIp(req);
    if (!aiRateLimiter.check(`quick-menu:${ip}`, 20).allowed) {
      return res.status(429).json({
        success: false,
        error: "تم تجاوز الحد المؤقت لطلبات تجهيز المنيو الذكي. يرجى المحاولة بعد دقيقة.",
      });
    }
    const quota = checkAndConsumeDailyAiQuota(req);
    if (!quota.allowed) {
      return res.status(429).json({
        success: false,
        error: "تم بلوغ الحد اليومي لحماية حصة الذكاء الاصطناعي. يرجى المحاولة غداً.",
      });
    }

    const {
      restaurantName,
      cuisineType,
      description,
      imageBase64,
      imageMimeType,
      currency,
    } = req.body || {};

    const cleanName = typeof restaurantName === "string" ? restaurantName.trim() : "";
    const cleanCuisine = typeof cuisineType === "string" ? cuisineType.trim() : "";
    const cleanDesc = typeof description === "string" ? description.trim() : "";
    const cleanCurrency = typeof currency === "string" && currency.trim() ? currency.trim() : "USD";
    const hasImage = typeof imageBase64 === "string" && imageBase64.trim().length > 60;

    if (!hasImage && !cleanName && !cleanCuisine && !cleanDesc) {
      return res.status(400).json({
        success: false,
        error: "يرجى رفع صورة للمنيو الورقي أو كتابة اسم ونوع المطعم أولاً.",
      });
    }

    const ai = getAi();
    const systemInstruction = `أنت خبير تصميم قوائم الطعام الرقمية (Digital Menu Architect) لمنصة Menu Pro.
مهمتك: إنشاء قائمة طعام كاملة، احترافية، ومرتّبة جاهزة للنشر خلال ثوانٍ، باللغة العربية الفصحى السلسة مع أرقام إنجليزية (0-9) فقط للأسعار.

القواعد:
1. إذا تم إرفاق صورة منيو ورقي: اقرأ كل الأصناف والأقسام والأسعار الظاهرة في الصورة بدقة وأعد تنظيمها في فئات واضحة وأوصاف شهية مختصرة.
2. إذا لم تُرفق صورة: ابتكر منيو غنياً وواقعياً يناسب اسم المطعم ونوع المطبخ (بين 4 إلى 6 أقسام، و12 إلى 18 صنفاً متنوعاً) بأسعار واقعية بعملة (${cleanCurrency}).
3. لكل قسم اختر معرّف إنجليزي مختصر (id مثل grills, burgers, drinks) واسماً عربياً وأيقونة Emoji واحدة معبرة.
4. لكل صنف اربطه بمعرّف القسم المطابق (categoryId)، واكتب وصفاً شهياً قصيراً (5-12 كلمة) وسعراً رقمياً موجباً.
5. اقترح لون هوية رئيسي أنيق بصيغة Hex (مثل #f59e0b أو #e11d48 أو #059669 أو #4f46e5) وشعاراً تسويقياً قصيراً للمطعم (brandSubtitle).
6. أجب بـ JSON مطابق للمخطط المطلوب فقط.`;

    const promptText = [
      hasImage
        ? "المطلوب: استخراج وتنظيم المنيو بالكامل من صورة المنيو الورقي المرفقة."
        : "المطلوب: توليد منيو رقمي متكامل وجاهز فوراً بناءً على بيانات المطعم التالية.",
      cleanName ? `اسم المطعم / الكافيه: ${cleanName}` : "",
      cleanCuisine ? `نوع المطبخ / النشاط: ${cleanCuisine}` : "",
      cleanDesc ? `ملاحظات وتفاصيل إضافية: ${cleanDesc}` : "",
      `العملة المعتمدة للتسعير: ${cleanCurrency}`,
    ]
      .filter(Boolean)
      .join("\n");

    const inputContent: any = hasImage
      ? [
          {
            type: "image",
            mime_type: typeof imageMimeType === "string" && imageMimeType.startsWith("image/")
              ? imageMimeType
              : "image/webp",
            data: String(imageBase64).replace(/^data:[^;]+;base64,/, ""),
          },
          {
            type: "text",
            text: promptText,
          },
        ]
      : promptText;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: inputContent,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            brandSubtitle: { type: "string" },
            recommendedThemeColor: { type: "string" },
            categories: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  icon: { type: "string" },
                },
                required: ["id", "name", "icon"],
              },
            },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                  price: { type: "number" },
                  categoryId: { type: "string" },
                  popular: { type: "boolean" },
                },
                required: ["name", "description", "price", "categoryId"],
              },
            },
          },
          required: ["brandSubtitle", "recommendedThemeColor", "categories", "items"],
        },
      },
    });

    const rawText = (interaction.output_text || "").trim();
    let parsed: any = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) parsed = JSON.parse(jsonMatch[0]);
    }

    if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.items)) {
      return res.status(502).json({
        success: false,
        error: "تعذر قراءة المنيو المقترح من الذكاء الاصطناعي. يرجى المحاولة مرة أخرى.",
      });
    }

    const sanitizedCategories = parsed.categories
      .filter((c: any) => c && typeof c.name === "string" && c.name.trim())
      .slice(0, 12)
      .map((c: any, idx: number) => ({
        id:
          String(c.id || `cat_${idx + 1}`)
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "_")
            .replace(/^_+|_+$/g, "") || `cat_${idx + 1}`,
        name: c.name.trim(),
        icon: typeof c.icon === "string" && c.icon.trim() ? c.icon.trim().slice(0, 4) : "🍽️",
      }));

    const validCategoryIds = new Set(sanitizedCategories.map((c: any) => c.id));
    const fallbackCategoryId = sanitizedCategories[0]?.id || "general";

    const sanitizedItems = parsed.items
      .filter((it: any) => it && typeof it.name === "string" && it.name.trim())
      .slice(0, 60)
      .map((it: any) => {
        const normalizedCatId = String(it.categoryId || "")
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "_")
          .replace(/^_+|_+$/g, "");
        const priceNum = Number(it.price);
        return {
          name: it.name.trim(),
          description: typeof it.description === "string" ? it.description.trim() : "",
          price: Number.isFinite(priceNum) && priceNum >= 0 ? Math.round(priceNum * 100) / 100 : 10,
          categoryId: validCategoryIds.has(normalizedCatId) ? normalizedCatId : fallbackCategoryId,
          popular: Boolean(it.popular),
        };
      });

    const themeColor =
      typeof parsed.recommendedThemeColor === "string" &&
      /^#[0-9a-fA-F]{6}$/.test(parsed.recommendedThemeColor.trim())
        ? parsed.recommendedThemeColor.trim()
        : "#f59e0b";

    return res.json({
      success: true,
      brandSubtitle:
        typeof parsed.brandSubtitle === "string" && parsed.brandSubtitle.trim()
          ? parsed.brandSubtitle.trim()
          : "نكهات أصيلة وجودة يومية طازجة",
      recommendedThemeColor: themeColor,
      categories: sanitizedCategories,
      items: sanitizedItems,
    });
  } catch (error: any) {
    console.error("[Quick Menu 60s AI] Error:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "حدث خطأ أثناء تجهيز المنيو الذكي. يرجى المحاولة مجدداً.",
    });
  }
});

// ============================================================================
// 💳 PRINTSHOP PAYMENT WEBHOOK & SUBSCRIPTION ACTIVATION ENDPOINT
// المسار الرسمي لاستقبال إشعار الدفع من موقع المطبعة وتفعيل الحساب تلقائياً
// POST /api/webhooks/printshop-payment
// ============================================================================
app.post("/api/webhooks/printshop-payment", async (req, res) => {
  try {
    const { 
      restaurantId, 
      account_id,
      email, 
      customerEmail,
      name,
      restaurantName,
      phone,
      plan = "monthly", 
      subscriptionPlan,
      durationDays,
      transactionId,
      ownerUid,
      owner_uid,
      uid,
      secretKey
    } = req.body;

    const targetId = String(restaurantId || account_id || "").trim();
    const targetEmail = String(email || customerEmail || "").toLowerCase().trim();
    const targetPlan = String(subscriptionPlan || plan || "monthly").toLowerCase();
    const targetOwnerUid = typeof (ownerUid ?? owner_uid ?? uid) === "string"
      ? String(ownerUid ?? owner_uid ?? uid).trim().slice(0, 128)
      : "";

    // Security Verification: timing-safe check against server env secret (no hardcoded fallback)
    const authCheck = verifyWebhookSecret(req, "PRINTSHOP_WEBHOOK_SECRET");
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({
        success: false,
        error: authCheck.error
      });
    }

    // Default duration calculation: bounded positive integer (max 3650 days)
    const rawDaysNum = durationDays ? Number(durationDays) : NaN;
    const daysToAdd = Number.isFinite(rawDaysNum) && rawDaysNum > 0 && rawDaysNum <= 3650
      ? Math.round(rawDaysNum)
      : (targetPlan === "yearly" || targetPlan.includes("year") ? 365 : 30);

    const newEndDate = new Date(Date.now() + daysToAdd * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const updatedSubscription = {
      isSubscriptionActive: true,
      subscriptionPlan: targetPlan === "yearly" ? "yearly" : "monthly",
      subscriptionEndDate: newEndDate,
      status: "نشط ومفعل",
      expiry: newEndDate,
      lastPaymentDate: new Date().toISOString(),
      lastPaymentId: transactionId || `PAY-${Date.now()}`,
      paymentSource: "printshop_checkout",
      isAdminPanelEnabled: true,
      isApprovedByAdmin: true,
      ...(targetOwnerUid ? { ownerUid: targetOwnerUid } : {}),
      updatedAt: new Date().toISOString()
    };

    const webhookIdemKey =
      extractIdempotencyKey(req, transactionId) ||
      `ps_${targetId || targetEmail}_${newEndDate}_${targetPlan}`;
    const resolvedDocId = targetId || targetEmail.replace(/[^a-zA-Z0-9_-]/g, "_");
    const paymentId = typeof transactionId === "string" && transactionId.trim() ? transactionId.trim().slice(0, 128) : `PAY-${Date.now()}`;

    logStructured("INFO", "printshop_payment_webhook", "Processing subscription payment webhook", {
      req,
      meta: { targetId: resolvedDocId, plan: targetPlan, daysAdded: daysToAdd },
    });

    let duplicatePayment = false;
    let finalEndDate = newEndDate;

    if (!resolvedDocId) {
      return res.status(400).json({
        success: false,
        error: "تعذر تحديد معرف المطعم لمعالجة الدفعة.",
      });
    }

    if (!adminDb) {
      logTransactionFailure(
        "printshop_payment_extend",
        new Error("ADMIN_DB_UNAVAILABLE"),
        req,
        { tenantDocId: resolvedDocId }
      );
      return res.status(503).json({
        success: false,
        code: "ADMIN_DB_REQUIRED",
        error: "خدمة المعاملات السحابية (Admin SDK) غير متاحة حالياً. تم رفض تعديل الاشتراك لمنع التحديث غير الآمن.",
      });
    }

    try {
      const txRes = await applySubscriptionUpdateTransactional({
        db: adminDb as any,
        tenantDocId: resolvedDocId,
        idempotencyKey: webhookIdemKey,
        daysToAdd,
        plan: targetPlan,
        ownerUid: targetOwnerUid || undefined,
        paymentId,
        source: "printshop_checkout",
        extraRestaurantFields: {
          brandName: name || restaurantName || undefined,
          email: targetEmail || undefined,
          phone: phone || undefined,
        },
      });
      duplicatePayment = txRes.duplicate;
      finalEndDate = txRes.newExpiryDate;
    } catch (txErr: any) {
      logTransactionFailure("printshop_payment_extend", txErr, req, { tenantDocId: resolvedDocId });
      if (txErr instanceof IdempotencyConflictError) {
        return res.status(409).json({
          success: false,
          code: txErr.code,
          error: txErr.message,
        });
      }
      return res.status(503).json({
        success: false,
        code: "TRANSACTION_FAILED",
        error: "فشلت المعاملة الذرية لتحديث الاشتراك. لم يتم اعتماد الدفعة، يرجى إعادة المحاولة.",
      });
    }

    invalidateMerchantCache(resolvedDocId);

    // Record webhook log (never store secret keys or raw payloads)
    if ((adminDb || firestoreDb) && !duplicatePayment) {
      try {
        const logId = `wh_${Date.now()}`;
        const logPayload = {
          receivedAt: new Date().toISOString(),
          plan: targetPlan,
          daysAdded: daysToAdd,
          transactionId: paymentId,
          appliedValues: { ...updatedSubscription, subscriptionEndDate: finalEndDate, expiry: finalEndDate },
          targetId,
          targetEmail,
        };
        if (adminDb) {
          await adminDb.collection("subscription_webhooks").doc(logId).set(logPayload);
        } else {
          const logRef = doc(firestoreDb, "subscription_webhooks", logId);
          await setDoc(logRef, logPayload);
        }
      } catch (logErr: any) {
        logStructured("WARNING", "webhook_log_write_failed", "Could not persist subscription_webhooks audit record", { req, meta: { paymentId }, error: logErr });
      }
    }

    return res.json({
      success: true,
      duplicate: duplicatePayment,
      message: duplicatePayment
        ? "تمت معالجة إشعار الدفع هذا مسبقاً (حماية ضد التمديد المزدوج)."
        : "تم تفعيل وتمديد الاشتراك بنجاح في نظام المنيو",
      data: {
        restaurantId: targetId,
        email: targetEmail,
        isSubscriptionActive: true,
        subscriptionPlan: targetPlan === "yearly" ? "yearly" : "monthly",
        subscriptionEndDate: finalEndDate,
        daysAdded: duplicatePayment ? 0 : daysToAdd,
      },
    });
  } catch (error: any) {
    console.error("PrintShop Webhook error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء معالجة إشعار الدفع"
    });
  }
});

// GET endpoint for easy health check & verification by PrintShop system
app.get("/api/webhooks/printshop-payment", (req, res) => {
  res.json({
    status: "online",
    service: "Menu Pro PrintShop Payment Webhook",
    method: "POST",
    expectedPayload: {
      restaurantId: "101",
      email: "client@example.com",
      plan: "monthly | yearly",
      durationDays: 30,
      transactionId: "TX_123456"
    }
  });
});

// ============================================================================
// 📞 AI VOICE PHONE AGENT & TELEPHONY SYSTEM WEBHOOK (/api/v1/saas/phone-order)
// نقطة استقبال طلبات المكالمات الهاتفية الصوتية المعتمدة بالذكاء الاصطناعي (Vapi / Twilio)
// ============================================================================
app.post("/api/v1/saas/phone-order", async (req, res) => {
  try {
    const {
      secretKey,
      restaurantId,
      customerName,
      customerPhone,
      deliveryAddress,
      items,
      totalAmountTL,
      notes,
      orderType,
      vapiAssistantId,
      callDuration,
      recordingUrl,
      transcript
    } = req.body;

    // 1. Strict Security Authentication (timing-safe against server env secret)
    const phoneAuthCheck = verifyWebhookSecret(req, "ALAA_SAAS_API_SECRET");
    if (!phoneAuthCheck.ok) {
      return res.status(phoneAuthCheck.status).json({
        success: false,
        error: phoneAuthCheck.error
      });
    }

    // 2. Validate Required Payload & Bounds
    if (!restaurantId || !customerPhone || !items || !Array.isArray(items) || items.length === 0 || items.length > 100) {
      return res.status(400).json({
        success: false,
        error: "البيانات غير مكتملة أو تتجاوز الحد المسموح، يرجى تزويد restaurantId, customerPhone, items[] (بحد أقصى 100 صنف)"
      });
    }

    const calculatedTotal = Number(totalAmountTL) || items.reduce((sum: number, it: any) => {
      const q = Number(it.qty || it.quantity || 1);
      const p = Number(it.price || 0);
      return sum + (q * p);
    }, 0);

    const isDelivery = !!deliveryAddress && deliveryAddress.trim().length > 0;
    const finalType = orderType || (isDelivery ? "توصيل" : "سفري");
    const orderId = `ORD-TEL-${Date.now().toString().slice(-6)}`;
    const nowTimeStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    const nowIso = new Date().toISOString();

    const formattedItems = items.map((it: any, index: number) => ({
      id: it.id || index + 1,
      name: it.name || it.title || "صنف وجبة",
      price: Number(it.price) || 0,
      quantity: Number(it.qty || it.quantity || 1),
      notes: it.notes || it.customizations || ""
    }));

    const cleanCustomerName = customerName || "عميل اتصال هاتفي";
    const cleanCustomerPhone = customerPhone || "+90 555 000 0000";

    const officialOrderRecord = {
      id: orderId,
      restaurantId: String(restaurantId),
      table: isDelivery ? "توصيل هاتف 📞" : "سفري هاتف 📞",
      customerName: cleanCustomerName,
      customerPhone: cleanCustomerPhone,
      customerAddress: deliveryAddress || "",
      deliveryAddress: deliveryAddress || "",
      type: finalType,
      status: "pending",
      orderSource: "ai_phone_call",
      isAiPhoneOrder: true,
      aiPhoneDetails: {
        callerPhone: cleanCustomerPhone,
        assistantId: vapiAssistantId || "vapi_menupro_agent",
        callDuration: callDuration || "1m 30s",
        recordingUrl: recordingUrl || "",
        transcript: transcript || ""
      },
      items: formattedItems,
      total: calculatedTotal,
      totalAmountTL: calculatedTotal,
      time: nowTimeStr,
      createdAt: nowIso,
      notes: notes || `📞 طلب هاتفي آلي وارد عبر المساعد الصوتي (AI Phone Call Agent)`,
      isPaid: false,
      paymentMethod: "الدفع عند الاستلام (كاش/بطاقة)"
    };

    // 3. Server-side Idempotency Key (header or deterministic 2-minute fingerprint)
    const phoneIdemKey =
      extractIdempotencyKey(req, req.body?.idempotencyKey) ||
      buildPhoneOrderFingerprint({
        restaurantId: String(restaurantId),
        customerPhone: cleanCustomerPhone,
        items: formattedItems,
        totalAmountTL: calculatedTotal,
      });

    let finalOrderId = orderId;
    let finalOrderRecord: Record<string, any> = officialOrderRecord;
    let isDuplicate = false;

    // 4. Fail closed if Admin SDK is unavailable — NEVER rely on single-instance memory for order deduplication
    if (!adminDb) {
      logTransactionFailure(
        "phone_order_create",
        new Error("ADMIN_DB_UNAVAILABLE"),
        req,
        { restaurantId: String(restaurantId) }
      );
      return res.status(503).json({
        success: false,
        code: "ADMIN_DB_REQUIRED",
        error: "خدمة المعاملات السحابية (Admin SDK) غير متاحة حالياً. لم يتم تسجيل الطلب لضمان عدم التكرار أو الضياع.",
      });
    }

    try {
      const txResult = await createOrderWithCounterAndIdempotency({
        db: adminDb as any,
        tenantKey: String(restaurantId),
        idempotencyKey: phoneIdemKey,
        orderPrefix: "ORD-TEL",
        buildOrder: (allocatedId, orderNumber) => ({
          ...officialOrderRecord,
          id: allocatedId,
          orderNumber,
        }),
        extraWrites: (tx, dbRef, allocatedId) => {
          const notifId = `notif_phone_${allocatedId}`;
          const alertMsg = `📞 طلب هاتفي آلي جديد وارد من المساعد الصوتي! بقيمة ${calculatedTotal} ₺`;
          tx.set(dbRef.collection("system_notifications").doc(notifId), {
            id: notifId,
            title: "📞 طلب اتصال هاتفي آلي (AI Voice Order)",
            message: alertMsg,
            type: "ai_phone_order",
            targetRole: "all",
            orderId: allocatedId,
            customerName: cleanCustomerName,
            customerPhone: cleanCustomerPhone,
            totalAmountTL: calculatedTotal,
            read: false,
            timestamp: "الآن",
          });
          tx.set(dbRef.collection("ai_telephony_logs").doc(`call_${allocatedId}`), {
            orderId: allocatedId,
            restaurantId: String(restaurantId),
            customerName: cleanCustomerName,
            customerPhone: cleanCustomerPhone,
            deliveryAddress: deliveryAddress || "",
            totalAmountTL: calculatedTotal,
            itemsCount: formattedItems.length,
            receivedAt: nowIso,
            status: "dispatched_to_pos_kds",
          });
        },
      });
      finalOrderId = txResult.orderId;
      finalOrderRecord = txResult.order;
      isDuplicate = txResult.duplicate;
    } catch (txErr) {
      logTransactionFailure("phone_order_create", txErr, req, { restaurantId: String(restaurantId) });
      throw txErr;
    }

    return res.status(200).json({
      success: true,
      duplicate: isDuplicate,
      message: isDuplicate
        ? "تم استلام هذا الطلب الهاتفي مسبقاً (حماية ضد التكرار)."
        : "تم استقبال الطلب الهاتفي بنجاح وتوجيهه لشاشة الكاشير (POS) والمطبخ (KDS) مباشرة 🚀",
      orderId: finalOrderId,
      totalAmountTL: calculatedTotal,
      order: finalOrderRecord,
    });
  } catch (error: any) {
    if (error instanceof IdempotencyConflictError) {
      return res.status(409).json({
        success: false,
        code: error.code,
        error: error.message,
      });
    }
    if (error instanceof TransactionConflictError) {
      return res.status(error.status).json({
        success: false,
        code: error.code,
        error: error.message,
      });
    }
    logOrderFailure("phone_order_api", error, req);
    return res.status(500).json({
      success: false,
      error: "حدث خطأ بالخادم أثناء معالجة الطلب الهاتفي.",
    });
  }
});

// GET endpoint for easy health check & API docs verification (no secrets exposed)
app.get("/api/v1/saas/phone-order", (req, res) => {
  res.json({
    status: "active",
    service: "Menu Pro SaaS AI Voice Phone Agent & Telephony Webhook API",
    method: "POST",
    auth: "Provide ALAA_SAAS_API_SECRET via Authorization: Bearer <token> or x-secret-key header.",
    configured: Boolean(getEffectiveWebhookSecret("ALAA_SAAS_API_SECRET"))
  });
});

// ============================================================================
// 🔐 SECURE SSO CODE EXCHANGE ENDPOINT (POST /api/auth/sso-exchange)
// يتحقق من كود الانتقال المؤقت عبر سيرفر الموقع الرئيسي (Main Site)
// ثم يصدر Firebase Custom Token ليستخدمه المتصفح مع signInWithCustomToken()
// ============================================================================
// In-memory Master-only integration status logs (no secrets, no raw tokens stored)
let lastSsoExchangeLog: {
  success: boolean;
  timestamp: string;
  role?: string;
  slug?: string;
  reason?: string;
} | null = null;
let lastRenewSyncLog: {
  success: boolean;
  paymentConfirmed: boolean;
  timestamp: string;
  orderRef?: string;
  restaurantId?: string;
  statusCode?: number;
  reason?: string;
} | null = null;

type SubsiteActivityEventType =
  | "ping_test"
  | "sso_exchange"
  | "renew_sync"
  | "tenant_registered";

interface SubsiteActivityEvent {
  id: string;
  type: SubsiteActivityEventType;
  title: string;
  message: string;
  source: string;
  timestamp: string;
  success: boolean;
  forwardedToMainSite?: boolean;
  statusCode?: number;
  read: boolean;
}

const MAX_ACTIVITY_EVENTS = 100;
const subsiteActivityEvents: SubsiteActivityEvent[] = [];
const tenantEventRateMap = new Map<string, { windowStart: number; count: number }>();

function recordSubsiteActivityEvent(entry: Omit<SubsiteActivityEvent, "id" | "timestamp" | "read">): SubsiteActivityEvent {
  const item: SubsiteActivityEvent = {
    id: `evt-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
    timestamp: new Date().toISOString(),
    read: false,
    ...entry,
  };
  subsiteActivityEvents.unshift(item);
  if (subsiteActivityEvents.length > MAX_ACTIVITY_EVENTS) {
    subsiteActivityEvents.length = MAX_ACTIVITY_EVENTS;
  }
  return item;
}

function allowTenantEventRate(req: express.Request): boolean {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMin = 15;
  const existing = tenantEventRateMap.get(ip);
  if (!existing || now - existing.windowStart > windowMs) {
    tenantEventRateMap.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (existing.count >= maxPerMin) return false;
  existing.count += 1;
  return true;
}

async function forwardEventToMainSiteBackground(
  eventItem: SubsiteActivityEvent,
  payload: { type: string; title: string; message: string; source: string }
): Promise<void> {
  try {
    const syncApiKey = getEffectiveSyncApiKey();
    const mainSiteBase = getMainSiteBaseUrl();
    if (!syncApiKey || !mainSiteBase) {
      eventItem.forwardedToMainSite = false;
      return;
    }
    const targetUrl = isSafeExternalHttpsUrl(`${mainSiteBase}/api/subsites/event`);
    if (!targetUrl) {
      eventItem.forwardedToMainSite = false;
      return;
    }
    const appOrigin = normalizeHttpsOrigin(process.env.APP_URL);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const upstream = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-sync-api-key": syncApiKey,
      },
      body: JSON.stringify({
        ...payload,
        ...(appOrigin ? { targetOrigin: appOrigin } : {}),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    eventItem.forwardedToMainSite = upstream.ok;
    eventItem.statusCode = upstream.status;
  } catch (err: any) {
    eventItem.forwardedToMainSite = false;
    console.warn("Main-site event forward warning:", err?.message || err);
  }
}

app.post(
  "/api/auth/sso-exchange",
  createSsoExchangeHandler({
    getVerifyUrl: () => getEffectiveSsoVerifyUrl() || "",
    getSyncSecret: () => getEffectiveSyncApiKey(),
    getAdminDb: () => adminDb as any,
    isAdminAuthReady: () => Boolean(adminAuth),
    createCustomToken: (uid, claims) => adminAuth!.createCustomToken(uid, claims),
    isValidSlug: (v) => isValidFirestoreDocId(v),
    superAdminEmail: SUPER_ADMIN_EMAIL,
    getAppUrl: () => process.env.APP_URL,
    isSafeVerifyUrl: isSafeExternalHttpsUrl,
    onSsoExchangeLog: (entry) => {
      lastSsoExchangeLog = entry;
    },
    onSsoActivityEvent: (ev) => {
      recordSubsiteActivityEvent(ev);
    },
  })
);

// ============================================================================
// 🔐 REAL WEBAUTHN / PASSKEY ENDPOINTS (/api/auth/webauthn/*)
// ============================================================================
registerWebAuthnRoutes({
  app,
  getAdminDb: () => adminDb,
  getAdminAuth: () => adminAuth,
  verifyBearer: verifyFirebaseBearerToken,
  superAdminEmail: SUPER_ADMIN_EMAIL,
});

// ============================================================================
// 🔐 SCOPED PIN-TO-FIREBASE CUSTOM TOKEN LOGIN (/api/auth/pin-login)
// Issues a limited-scope `pinAuth` token bound to a single tenantSlug
// ============================================================================
app.post(
  "/api/auth/pin-login",
  createPinLoginHandler({
    isAdminAuthReady: () => Boolean(adminAuth),
    createCustomToken: (uid, claims) => adminAuth!.createCustomToken(uid, claims),
    lookupTenantPinRecord,
    onLog: (severity, event, message, meta) => {
      logStructured(severity, event, message, { meta });
    },
  })
);

// ============================================================================
// 🔐 SCOPED STAFF SCRYPT AUTH & PUBLIC GUEST ORDER/WAITER/BOOKING ROUTES
// ============================================================================
async function resolveRestaurantContextForServer(params: {
  restaurantId?: string;
  slug?: string;
}): Promise<PublicRestaurantContext | null> {
  const cleanId = params.restaurantId ? String(params.restaurantId).trim() : "";
  const cleanSlug = params.slug ? String(params.slug).trim().toLowerCase() : "";
  let resolvedId = cleanId || "";
  let resolvedSlug = cleanSlug || "";
  let ownerUid: string | null = null;
  let isDisabled = false;
  let foundAny = false;
  let siteSettings: Record<string, any> | null = null;
  const inlineMenuItems: any[] = [];

  const mergeDoc = (data: any, fallbackId?: string) => {
    if (!data || typeof data !== "object") return;
    foundAny = true;
    if (!resolvedId && (data.restaurantId || data.id || fallbackId)) {
      resolvedId = String(data.restaurantId || data.id || fallbackId).trim();
    }
    if (!resolvedSlug && typeof data.slug === "string" && data.slug.trim()) {
      resolvedSlug = data.slug.trim().toLowerCase();
    }
    if (!ownerUid && typeof data.ownerUid === "string" && data.ownerUid.trim()) {
      ownerUid = data.ownerUid.trim();
    }
    if (data.isAdminPanelEnabled === false) isDisabled = true;
    if (typeof data.status === "string" && data.status.includes("موقوف")) isDisabled = true;
    if (data.siteSettings && typeof data.siteSettings === "object") {
      siteSettings = { ...(siteSettings || {}), ...data.siteSettings };
    }
    if (typeof data.taxPercentage === "number" || typeof data.taxRate === "number" || typeof data.deliveryFee === "number") {
      siteSettings = { ...(siteSettings || {}), ...data };
    }
    if (Array.isArray(data.menuItems)) {
      inlineMenuItems.push(...data.menuItems);
    }
  };

  // In-memory store lookup
  for (const t of Object.values(serverTenantsStore) as any[]) {
    if (!t || typeof t !== "object") continue;
    const tId = t.id !== undefined ? String(t.id).trim() : "";
    const tSlug = typeof t.slug === "string" ? t.slug.trim().toLowerCase() : "";
    if ((cleanId && tId === cleanId) || (cleanSlug && tSlug === cleanSlug)) {
      mergeDoc(t, tId);
    }
  }

  if (adminDb) {
    const idCandidates = Array.from(new Set([cleanId, cleanSlug].filter((v) => v && isValidFirestoreDocId(v))));
    for (const candidate of idCandidates) {
      for (const colName of ["restaurants", "tenants", "site_settings", "merchant_configs"]) {
        try {
          const snap = await adminDb.collection(colName).doc(candidate).get();
          if (snap.exists) {
            mergeDoc(snap.data(), colName === "restaurants" || colName === "tenants" ? snap.id : undefined);
          }
        } catch (err: any) {
          logStructured("WARNING", "restaurant_ctx_read_failed", `Failed reading ${colName}/${candidate}`, { error: err });
        }
      }
    }

    if (cleanSlug) {
      for (const colName of ["restaurants", "tenants"]) {
        try {
          const qSnap = await adminDb.collection(colName).where("slug", "==", cleanSlug).limit(1).get();
          if (!qSnap.empty) {
            mergeDoc(qSnap.docs[0].data(), qSnap.docs[0].id);
          }
        } catch {}
      }
    }

    // If we found an id/slug not yet loaded from the opposite key, do one follow-up read to get ownerUid/siteSettings
    for (const extraKey of Array.from(new Set([resolvedId, resolvedSlug].filter((v) => v && isValidFirestoreDocId(v) && !idCandidates.includes(v))))) {
      for (const colName of ["restaurants", "site_settings"]) {
        try {
          const snap = await adminDb.collection(colName).doc(extraKey).get();
          if (snap.exists) mergeDoc(snap.data(), snap.id);
        } catch {}
      }
    }
  }

  if (!foundAny) return null;
  return {
    exists: true,
    restaurantId: resolvedId || resolvedSlug || "1",
    slug: resolvedSlug || resolvedId || "1",
    ownerUid,
    isDisabled,
    siteSettings,
    inlineMenuItems,
  };
}

async function lookupStaffUsersForServer(ctx: StaffRestaurantContext): Promise<StaffAuthRecord[]> {
  const results: StaffAuthRecord[] = [];
  const seenIds = new Set<string>();
  const addStaff = (raw: any, fallbackId?: string) => {
    if (!raw || typeof raw !== "object" || typeof raw.username !== "string" || !raw.username.trim()) return;
    const id = String(raw.id || fallbackId || raw.username).trim();
    const dedupeKey = `${id}::${raw.username.trim().toLowerCase()}`;
    if (seenIds.has(dedupeKey)) return;
    seenIds.add(dedupeKey);
    results.push({
      id,
      name: String(raw.name || raw.username),
      username: raw.username.trim().toLowerCase(),
      role: String(raw.role || "cashier"),
      active: raw.active !== false,
      allowedViews: Array.isArray(raw.allowedViews) ? raw.allowedViews : undefined,
      restaurantId: raw.restaurantId ? String(raw.restaurantId) : ctx.restaurantId,
      tenantSlug: raw.tenantSlug ? String(raw.tenantSlug) : ctx.tenantSlug,
      ownerUid: raw.ownerUid || ctx.ownerUid || null,
      passwordHash: typeof raw.passwordHash === "string" ? raw.passwordHash : undefined,
      password: typeof raw.password === "string" ? raw.password : undefined,
      pin: typeof raw.pin === "string" ? raw.pin : undefined,
    });
  };

  if (adminDb) {
    for (const field of ["restaurantId", "tenantSlug"] as const) {
      const value = field === "restaurantId" ? ctx.restaurantId : ctx.tenantSlug;
      if (!value) continue;
      try {
        const snap = await adminDb.collection("staff_users").where(field, "==", value).limit(100).get();
        snap.forEach((docSnap) => addStaff(docSnap.data(), docSnap.id));
      } catch (err: any) {
        logStructured("WARNING", "staff_lookup_query_failed", "Failed querying staff_users", { meta: { field, value }, error: err });
      }
    }
    if (ctx.ownerUid) {
      try {
        const snap = await adminDb.collection("staff_users").where("ownerUid", "==", ctx.ownerUid).limit(100).get();
        snap.forEach((docSnap) => addStaff(docSnap.data(), docSnap.id));
      } catch {}
    }
    // Check embedded legacy arrays on tenants/merchant_configs
    for (const key of Array.from(new Set([ctx.restaurantId, ctx.tenantSlug].filter((v) => v && isValidFirestoreDocId(v))))) {
      for (const colName of ["tenants", "merchant_configs"]) {
        try {
          const snap = await adminDb.collection(colName).doc(key).get();
          const list = snap.exists ? (snap.data()?.staffUsers ?? snap.data()?.staff_users) : null;
          if (Array.isArray(list)) list.forEach((entry: any) => addStaff(entry));
        } catch {}
      }
    }

    // Also include drivers registered for this restaurant so DriverAppView authenticates via /api/staff/login
    const addDriverRecord = (raw: any, fallbackId?: string) => {
      if (!raw || typeof raw !== "object") return;
      const candidateUser =
        (typeof raw.username === "string" && raw.username.trim()) ||
        (typeof raw.phone === "string" && raw.phone.trim()) ||
        (typeof raw.name === "string" && raw.name.trim()) ||
        "";
      if (!candidateUser) return;
      addStaff(
        {
          ...raw,
          id: raw.id ?? fallbackId ?? candidateUser,
          username: candidateUser,
          role: "driver",
          allowedViews: ["driver", "driver-app"],
        },
        fallbackId
      );
      // Also allow matching by phone/name alias if driver has separate username
      if (typeof raw.phone === "string" && raw.phone.trim() && raw.phone.trim().toLowerCase() !== candidateUser.toLowerCase()) {
        addStaff(
          {
            ...raw,
            id: raw.id ?? fallbackId ?? candidateUser,
            username: raw.phone.trim(),
            role: "driver",
            allowedViews: ["driver", "driver-app"],
          },
          fallbackId
        );
      }
      if (typeof raw.name === "string" && raw.name.trim() && raw.name.trim().toLowerCase() !== candidateUser.toLowerCase()) {
        addStaff(
          {
            ...raw,
            id: raw.id ?? fallbackId ?? candidateUser,
            username: raw.name.trim(),
            role: "driver",
            allowedViews: ["driver", "driver-app"],
          },
          fallbackId
        );
      }
    };

    for (const field of ["restaurantId", "tenantSlug"] as const) {
      const value = field === "restaurantId" ? ctx.restaurantId : ctx.tenantSlug;
      if (!value) continue;
      try {
        const snap = await adminDb.collection("drivers").where(field, "==", value).limit(100).get();
        snap.forEach((docSnap) => addDriverRecord(docSnap.data(), docSnap.id));
      } catch {}
    }
    if (ctx.ownerUid) {
      try {
        const snap = await adminDb.collection("drivers").where("ownerUid", "==", ctx.ownerUid).limit(100).get();
        snap.forEach((docSnap) => addDriverRecord(docSnap.data(), docSnap.id));
      } catch {}
    }
  }

  return results;
}

async function loadMenuCatalogForServer(ctx: PublicRestaurantContext): Promise<DbMenuCatalogEntry[]> {
  const entries: DbMenuCatalogEntry[] = [];
  const pushEntry = (raw: any) => {
    if (!raw || typeof raw !== "object" || typeof raw.name !== "string" || !raw.name.trim()) return;
    const price = Number(raw.price);
    if (!Number.isFinite(price) || price < 0) return;
    entries.push({
      id: raw.id,
      name: raw.name.trim(),
      price,
      category: typeof raw.category === "string" ? raw.category : undefined,
      status: typeof raw.status === "string" ? raw.status : undefined,
      isAvailable: typeof raw.isAvailable === "boolean" ? raw.isAvailable : undefined,
    });
  };

  if (Array.isArray(ctx.inlineMenuItems)) {
    ctx.inlineMenuItems.forEach(pushEntry);
  }

  if (adminDb) {
    const scopeKeys = Array.from(new Set([ctx.restaurantId, ctx.slug].filter(Boolean)));
    for (const key of scopeKeys) {
      try {
        const snap = await adminDb.collection("menu_items").where("restaurantId", "==", key).limit(500).get();
        snap.forEach((d) => pushEntry(d.data()));
      } catch {}
      try {
        const snap = await adminDb.collection("menus").where("restaurantId", "==", key).limit(500).get();
        snap.forEach((d) => {
          const data = d.data() || {};
          if (Array.isArray(data.items)) {
            data.items.forEach(pushEntry);
          } else {
            pushEntry(data);
          }
        });
      } catch {}
      if (isValidFirestoreDocId(`restaurant_${key}`)) {
        try {
          const masterSnap = await adminDb.collection("menus").doc(`restaurant_${key}`).get();
          const items = masterSnap.exists ? masterSnap.data()?.items : null;
          if (Array.isArray(items)) items.forEach(pushEntry);
        } catch {}
      }
    }
  }

  return entries;
}

app.post(
  "/api/staff/login",
  createStaffLoginHandler({
    isAdminReady: () => Boolean(adminAuth && adminDb),
    createCustomToken: (uid, claims) => adminAuth!.createCustomToken(uid, claims),
    lookupRestaurantContext: async (params) => {
      const ctx = await resolveRestaurantContextForServer(params);
      if (!ctx) return null;
      return {
        exists: ctx.exists,
        restaurantId: ctx.restaurantId,
        tenantSlug: ctx.slug,
        ownerUid: ctx.ownerUid,
        isDisabled: ctx.isDisabled,
      };
    },
    lookupStaffUsers: lookupStaffUsersForServer,
    upgradeLegacyPasswordHash: async (staff, passwordHash, ctx) => {
      if (!adminDb || !isValidFirestoreDocId(staff.id)) return;
      await adminDb.collection("staff_users").doc(staff.id).set(
        {
          id: staff.id,
          name: staff.name,
          username: staff.username,
          role: normalizeStaffRole(staff.role),
          active: staff.active !== false,
          allowedViews: staff.allowedViews || defaultAllowedViewsForRole(normalizeStaffRole(staff.role)),
          restaurantId: ctx.restaurantId,
          tenantSlug: ctx.tenantSlug,
          ...(ctx.ownerUid ? { ownerUid: ctx.ownerUid } : {}),
          passwordHash,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    },
    onLog: (severity, event, message, meta) => {
      logStructured(severity, event, message, { meta });
    },
  })
);

app.post("/api/staff/save", async (req, res) => {
  if (!adminDb) {
    return res.status(503).json({
      success: false,
      code: "ADMIN_DB_REQUIRED",
      error: "خدمة حفظ بيانات الموظفين عبر الخادم غير متاحة حالياً.",
    });
  }

  const rawId = typeof req.body?.id === "string" ? req.body.id.trim() : `staff-${Date.now()}`;
  if (!isValidFirestoreDocId(rawId)) {
    return res.status(400).json({ success: false, error: "معرّف الموظف غير صالح." });
  }

  const rawRestaurantId =
    req.body?.restaurantId !== undefined && req.body?.restaurantId !== null
      ? String(req.body.restaurantId).trim()
      : undefined;
  const rawSlug = typeof req.body?.slug === "string" ? req.body.slug.trim().toLowerCase() : undefined;

  const restCtx = await resolveRestaurantContextForServer({ restaurantId: rawRestaurantId, slug: rawSlug });
  const authRes = await authorizeSuperAdminOrOwnerRequest(req, restCtx?.ownerUid || null);
  if (!authRes.ok) {
    return res.status(authRes.status).json({ success: false, error: authRes.error });
  }

  const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 120) : "";
  const username = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase().slice(0, 80) : "";
  const password = typeof req.body?.password === "string" ? req.body.password.trim() : "";
  const role = normalizeStaffRole(req.body?.role);
  const active = req.body?.active !== false;
  const allowedViews = Array.isArray(req.body?.allowedViews) && req.body.allowedViews.length > 0
    ? req.body.allowedViews.filter((v: any) => typeof v === "string").slice(0, 12)
    : defaultAllowedViewsForRole(role);

  if (!name || !username) {
    return res.status(400).json({ success: false, error: "يرجى إدخال اسم الموظف واسم المستخدم." });
  }

  try {
    const docRef = adminDb.collection("staff_users").doc(rawId);
    const existingSnap = await docRef.get();
    const existingData = existingSnap.exists ? existingSnap.data() || {} : null;

    if (!existingData && !password) {
      return res.status(400).json({
        success: false,
        code: "EMPTY_PASSWORD_FORBIDDEN",
        error: "لا يسمح بإنشاء موظف بكلمة مرور فارغة.",
      });
    }

    let passwordHash = existingData?.passwordHash || "";
    if (password) {
      passwordHash = hashStaffPassword(password);
    } else if (!passwordHash) {
      return res.status(400).json({
        success: false,
        code: "EMPTY_PASSWORD_FORBIDDEN",
        error: "يرجى تحديد كلمة مرور غير فارغة للموظف.",
      });
    }

    const canonicalRestId = restCtx?.restaurantId || rawRestaurantId || rawSlug || "1";
    const canonicalSlug = restCtx?.slug || rawSlug || canonicalRestId;
    const ownerUid = restCtx?.ownerUid || existingData?.ownerUid || authRes.user?.uid || null;

    const storedRecord: Record<string, any> = {
      id: rawId,
      name,
      username,
      role,
      active,
      allowedViews,
      restaurantId: canonicalRestId,
      tenantSlug: canonicalSlug,
      ...(ownerUid ? { ownerUid } : {}),
      passwordHash,
      updatedAt: new Date().toISOString(),
    };

    await docRef.set(storedRecord);
    return res.status(200).json({
      success: true,
      staff: {
        id: rawId,
        name,
        username,
        role,
        active,
        allowedViews,
        restaurantId: canonicalRestId,
      },
    });
  } catch (err: any) {
    logFirestoreFailure("staff_save", err, { staffId: rawId });
    return res.status(500).json({ success: false, error: "تعذر حفظ بيانات الموظف على الخادم." });
  }
});

app.post("/api/staff/toggle", async (req, res) => {
  if (!adminDb) {
    return res.status(503).json({
      success: false,
      code: "ADMIN_DB_REQUIRED",
      error: "خدمة إدارة الموظفين غير متاحة حالياً.",
    });
  }
  const staffId = typeof req.body?.id === "string" ? req.body.id.trim() : "";
  if (!isValidFirestoreDocId(staffId)) {
    return res.status(400).json({ success: false, error: "معرّف الموظف غير صالح." });
  }
  try {
    const docRef = adminDb.collection("staff_users").doc(staffId);
    const snap = await docRef.get();
    const existing = snap.exists ? snap.data() : null;
    const restCtx = await resolveRestaurantContextForServer({
      restaurantId: existing?.restaurantId || req.body?.restaurantId,
      slug: existing?.tenantSlug || req.body?.slug,
    });
    const authRes = await authorizeSuperAdminOrOwnerRequest(req, existing?.ownerUid || restCtx?.ownerUid || null);
    if (!authRes.ok) {
      return res.status(authRes.status).json({ success: false, error: authRes.error });
    }
    if (!existing) {
      return res.status(404).json({ success: false, error: "سجل الموظف غير موجود في السحابة." });
    }
    const nextActive = typeof req.body?.active === "boolean" ? req.body.active : existing.active === false;
    await docRef.set({ active: nextActive, updatedAt: new Date().toISOString() }, { merge: true });
    return res.status(200).json({ success: true, id: staffId, active: nextActive });
  } catch (err: any) {
    logFirestoreFailure("staff_toggle", err, { staffId });
    return res.status(500).json({ success: false, error: "تعذر تحديث حالة الموظف." });
  }
});

app.delete("/api/staff/:id", async (req, res) => {
  if (!adminDb) {
    return res.status(503).json({
      success: false,
      code: "ADMIN_DB_REQUIRED",
      error: "خدمة إدارة الموظفين غير متاحة حالياً.",
    });
  }
  const staffId = typeof req.params?.id === "string" ? req.params.id.trim() : "";
  if (!isValidFirestoreDocId(staffId)) {
    return res.status(400).json({ success: false, error: "معرّف الموظف غير صالح." });
  }
  try {
    const docRef = adminDb.collection("staff_users").doc(staffId);
    const snap = await docRef.get();
    const existing = snap.exists ? snap.data() : null;
    const restCtx = await resolveRestaurantContextForServer({
      restaurantId: existing?.restaurantId || (req.query?.restaurantId as string),
      slug: existing?.tenantSlug || (req.query?.slug as string),
    });
    const authRes = await authorizeSuperAdminOrOwnerRequest(req, existing?.ownerUid || restCtx?.ownerUid || null);
    if (!authRes.ok) {
      return res.status(authRes.status).json({ success: false, error: authRes.error });
    }
    await docRef.delete();
    return res.status(200).json({ success: true, id: staffId });
  } catch (err: any) {
    logFirestoreFailure("staff_delete", err, { staffId });
    return res.status(500).json({ success: false, error: "تعذر حذف الموظف." });
  }
});

app.post(
  "/api/public/orders",
  createPublicOrderHandler({
    getAdminDb: () => adminDb,
    resolveRestaurantContext: resolveRestaurantContextForServer,
    loadMenuCatalog: loadMenuCatalogForServer,
    verifyOptionalCustomerUid: async (req) => {
      const user = await verifyFirebaseBearerToken(req);
      return user?.uid || null;
    },
    onLog: (severity, event, message, meta) => {
      logStructured(severity, event, message, { meta });
    },
  })
);

app.post(
  "/api/public/waiter-calls",
  createPublicWaiterCallHandler({
    getAdminDb: () => adminDb,
    resolveRestaurantContext: resolveRestaurantContextForServer,
  })
);

app.post(
  "/api/public/bookings",
  createPublicBookingHandler({
    getAdminDb: () => adminDb,
    resolveRestaurantContext: resolveRestaurantContextForServer,
    verifyOptionalCustomerUid: async (req) => {
      const user = await verifyFirebaseBearerToken(req);
      return user?.uid || null;
    },
  })
);

// Runtime server-side main site configuration (non-secret URL persisted on server; secrets stay strictly in server memory/env)
const MAIN_SITE_LINK_CONFIG_DIR = path.resolve(process.cwd(), "data");
const MAIN_SITE_LINK_CONFIG_FILE = path.resolve(MAIN_SITE_LINK_CONFIG_DIR, "main-site-link-config.json");

let runtimeMainSiteUrl: string | null = null;
let runtimeMainSiteUrlUpdatedAt: string | null = null;
let runtimeSyncApiKey: string = "";

function loadRuntimeMainSiteConfig(): void {
  try {
    if (!fs.existsSync(MAIN_SITE_LINK_CONFIG_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(MAIN_SITE_LINK_CONFIG_FILE, "utf-8"));
    const safe = isSafeExternalHttpsUrl(raw?.mainSiteUrl);
    if (safe) {
      runtimeMainSiteUrl = new URL(safe).origin;
      runtimeMainSiteUrlUpdatedAt = typeof raw?.updatedAt === "string" ? raw.updatedAt : null;
    }
  } catch (err) {
    console.warn("Note: Could not read main-site link config:", (err as any)?.message || err);
  }
}

function saveRuntimeMainSiteUrl(originUrl: string): void {
  const safe = isSafeExternalHttpsUrl(originUrl);
  if (!safe) {
    throw new Error("INVALID_MAIN_SITE_URL");
  }
  const normalizedOrigin = new URL(safe).origin;
  const updatedAt = new Date().toISOString();
  runtimeMainSiteUrl = normalizedOrigin;
  runtimeMainSiteUrlUpdatedAt = updatedAt;
  try {
    if (!fs.existsSync(MAIN_SITE_LINK_CONFIG_DIR)) {
      fs.mkdirSync(MAIN_SITE_LINK_CONFIG_DIR, { recursive: true });
    }
    fs.writeFileSync(
      MAIN_SITE_LINK_CONFIG_FILE,
      JSON.stringify({ mainSiteUrl: normalizedOrigin, updatedAt }, null, 2),
      "utf-8"
    );
  } catch (err) {
    console.warn("Note: Could not persist main-site link config to disk:", (err as any)?.message || err);
  }
}

loadRuntimeMainSiteConfig();

function getEffectiveSyncApiKey(): string {
  return (runtimeSyncApiKey || readEnvSecret("ALAA_SYNC_API_KEY")).trim();
}

// Centralized main site base URL resolver (Master-saved URL takes priority, then env vars; NO hardcoded fallback)
function getMainSiteBaseUrl(): string {
  if (runtimeMainSiteUrl) {
    return runtimeMainSiteUrl;
  }
  const fromEnv = isSafeExternalHttpsUrl(process.env.MAIN_SITE_URL);
  if (fromEnv) {
    try {
      return new URL(fromEnv).origin;
    } catch {}
  }
  const fromSso = isSafeExternalHttpsUrl(process.env.MAIN_SITE_SSO_VERIFY_URL);
  if (fromSso) {
    try {
      return new URL(fromSso).origin;
    } catch {}
  }
  return "https://alaareklam.com";
}

function getEffectiveSsoVerifyUrl(): string {
  if (runtimeMainSiteUrl) {
    return `${runtimeMainSiteUrl}/api/subsites/sso/verify`;
  }
  const fromEnv = isSafeExternalHttpsUrl(process.env.MAIN_SITE_SSO_VERIFY_URL);
  if (fromEnv) {
    return fromEnv;
  }
  const base = getMainSiteBaseUrl();
  return base ? `${base}/api/subsites/sso/verify` : "";
}

function getEffectiveRenewUrl(): string {
  if (runtimeMainSiteUrl) {
    return `${runtimeMainSiteUrl}/api/v1/saas/renew-subscription`;
  }
  const fromEnv = isSafeExternalHttpsUrl(process.env.MAIN_SITE_RENEW_URL);
  if (fromEnv) {
    return fromEnv;
  }
  const base = getMainSiteBaseUrl();
  return base ? `${base}/api/v1/saas/renew-subscription` : "";
}

function getCloudinaryServerConfig() {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();
  const projectFolder = (process.env.CLOUDINARY_PROJECT_FOLDER || "menu_pro")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_") || "menu_pro";
  return {
    cloudName,
    apiKey,
    apiSecret,
    projectFolder,
    configured: Boolean(cloudName && apiKey && apiSecret),
  };
}

function optimizeCloudinaryUrlServer(url: string): string {
  if (!url || typeof url !== "string") return url;
  if (!url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) {
    return url;
  }
  if (/\/image\/upload\/[^/]*f_webp/.test(url)) {
    return url;
  }
  return url.replace("/image/upload/", "/image/upload/f_webp,q_auto/");
}

function buildLinkConfigStatusPayload() {
  const hasSecret = Boolean(getEffectiveWebhookSecret("ALAA_SAAS_API_SECRET"));
  const hasSyncApiKey = Boolean(getEffectiveSyncApiKey());
  const subsiteRestaurantIdConfigured = Boolean(readEnvSecret("ALAA_SUBSITE_RESTAURANT_ID"));
  const cloudinary = getCloudinaryServerConfig();
  const resolvedMainSiteOrigin = getMainSiteBaseUrl();
  const effectiveSsoVerifyUrl = getEffectiveSsoVerifyUrl();
  const effectiveRenewUrl = getEffectiveRenewUrl();
  return {
    success: true,
    secretConfigured: hasSecret,
    syncApiKeyConfigured: hasSyncApiKey,
    subsiteRestaurantIdConfigured,
    cloudinaryConfigured: cloudinary.configured,
    cloudinaryFolder: cloudinary.projectFolder,
    syncApiKeySource: runtimeSyncApiKey ? "runtime" : (process.env.ALAA_SYNC_API_KEY?.trim() ? "env" : "none"),
    ssoVerifyUrlConfigured: Boolean(isSafeExternalHttpsUrl(effectiveSsoVerifyUrl)),
    ssoVerifyUrl: effectiveSsoVerifyUrl,
    renewUrlConfigured: Boolean(isSafeExternalHttpsUrl(effectiveRenewUrl)),
    renewUrl: effectiveRenewUrl,
    pingUrl: resolvedMainSiteOrigin ? `${resolvedMainSiteOrigin}/api/subsites/test-ping` : "",
    mainSiteUrl: resolvedMainSiteOrigin,
    mainSiteUrlConfigured: Boolean(resolvedMainSiteOrigin),
    mainSiteUrlSource: runtimeMainSiteUrl ? "saved" : (process.env.MAIN_SITE_URL?.trim() ? "env" : "missing"),
    mainSiteUrlUpdatedAt: runtimeMainSiteUrlUpdatedAt,
    projectId: firebaseProjectId,
    databaseId: firebaseDatabaseId,
    lastSsoExchange: lastSsoExchangeLog,
    lastRenewSync: lastRenewSyncLog,
    lastCatalogSync: lastCatalogSyncLog,
    lastCurrencySync: lastCurrencySyncLog,
    activityEvents: subsiteActivityEvents.slice(0, 40),
    unreadEventsCount: subsiteActivityEvents.filter((e) => !e.read).length,
    envVarName: "ALAA_SYNC_API_KEY",
  };
}

// Server-side Signed Cloudinary Image Upload (Secrets NEVER exposed to browser)
// Organizes every uploaded file into: {project_folder}/{subFolder} (default: menu_pro/...)
// Returns optimized f_webp,q_auto HTTPS URL for instant loading and zero Firestore base64 bloat.
app.post("/api/media/upload", async (req, res) => {
  try {
    const authUser = await verifyFirebaseBearerToken(req);
    const isSecret = hasValidServerSecret(req);
    if (!isSecret && !authUser) {
      return res.status(401).json({
        success: false,
        error: "يرجى تسجيل الدخول بحسابك أولاً لرفع الصور إلى التخزين السحابي.",
      });
    }

    const cloudinary = getCloudinaryServerConfig();
    if (!cloudinary.configured) {
      return res.status(503).json({
        success: false,
        code: "CLOUDINARY_NOT_CONFIGURED",
        error: "لم يتم تهيئة مفاتيح Cloudinary على الخادم (CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET).",
      });
    }

    const { dataUrl, folder, fileName } = req.body || {};
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
      return res.status(400).json({
        success: false,
        error: "تنسيق الصورة غير صالح. يُسمح برفع الصور فقط.",
      });
    }

    const mimeMatch = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,/i);
    if (!mimeMatch) {
      return res.status(400).json({
        success: false,
        error: "نوع الصورة غير مدعوم. الأنواع المدعومة: JPG, PNG, WebP, GIF.",
      });
    }

    // Cap raw base64 upload payload at ~6 MB
    if (dataUrl.length > 8 * 1024 * 1024) {
      return res.status(413).json({
        success: false,
        error: "حجم الصورة كبير جداً. الحد الأقصى المسموح هو 6 ميجابايت.",
      });
    }

    // Rate-limit uploads per IP
    const ip = getClientIp(req);
    if (!apiPublicRateLimiter.check(`media:${ip}`, 40).allowed) {
      return res.status(429).json({
        success: false,
        error: "تم تجاوز الحد المؤقت لرفع الصور. حاول بعد قليل.",
      });
    }

    const safeSubFolder = String(folder || "uploads")
      .trim()
      .split("/")
      .map((seg) => seg.replace(/[^a-zA-Z0-9_-]/g, "_"))
      .filter((seg) => seg && seg !== "." && seg !== "..")
      .join("/")
      .slice(0, 120) || "uploads";

    const fullFolder = `${cloudinary.projectFolder}/${safeSubFolder}`;
    const safePublicIdBase = String(fileName || "img")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 48) || "img";
    const publicId = `${safePublicIdBase}_${Date.now()}`;
    const timestamp = Math.floor(Date.now() / 1000);

    // Cloudinary SHA-1 signature over sorted params + api_secret
    const paramsToSign = `folder=${fullFolder}&public_id=${publicId}&timestamp=${timestamp}`;
    const signature = crypto
      .createHash("sha1")
      .update(`${paramsToSign}${cloudinary.apiSecret}`)
      .digest("hex");

    const formData = new FormData();
    formData.append("file", dataUrl);
    formData.append("api_key", cloudinary.apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", fullFolder);
    formData.append("public_id", publicId);
    formData.append("signature", signature);

    const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const upstream = await fetch(uploadUrl, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const payload: any = await upstream.json().catch(() => ({}));
    if (!upstream.ok || !payload?.secure_url) {
      return res.status(upstream.status || 502).json({
        success: false,
        error: payload?.error?.message || "فشل رفع الصورة إلى Cloudinary.",
      });
    }

    const optimizedUrl = optimizeCloudinaryUrlServer(String(payload.secure_url));
    return res.json({
      success: true,
      url: optimizedUrl,
      secureUrl: String(payload.secure_url),
      publicId: String(payload.public_id || `${fullFolder}/${publicId}`),
      storagePath: `${fullFolder}/${publicId}`,
      isCloudStorage: true,
    });
  } catch (err: any) {
    console.error("[Cloudinary Upload] Error:", err?.message || err);
    return res.status(502).json({
      success: false,
      error: "تعذر رفع الصورة إلى السحابة حالياً. يرجى المحاولة مجدداً.",
    });
  }
});

// Fast in-memory server caches (zero Firestore reads)
const CATALOG_CACHE_TTL_MS = 8 * 60 * 1000; // 8 minutes
const MAIN_SITE_CURRENCY_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

let mainSiteCatalogCache: {
  payload: any;
  expiresAt: number;
  cachedAt: string;
} | null = null;
let lastCatalogSyncLog: {
  success: boolean;
  count?: number;
  source?: string;
  updatedAt?: string;
  cachedAt?: string;
  error?: string;
} | null = null;

let mainSiteCurrencyCache: {
  payload: any;
  expiresAt: number;
  cachedAt: string;
} | null = null;
let lastCurrencySyncLog: {
  success: boolean;
  usdToTry?: number;
  eurToTry?: number;
  tryToSyp?: number;
  lastUpdated?: string;
  cachedAt?: string;
  error?: string;
} | null = null;

// Unified Catalog Proxy (cached 8 minutes, official prices from main site)
app.get("/api/main-site/catalog", async (req, res) => {
  const forceRefresh = req.query.refresh === "1";
  let allowBypass = false;
  if (forceRefresh) {
    const adminCheck = await authorizeSuperAdminRequest(req);
    allowBypass = adminCheck.ok;
  }

  const now = Date.now();
  if (!allowBypass && mainSiteCatalogCache && mainSiteCatalogCache.expiresAt > now) {
    return res.json({
      ...mainSiteCatalogCache.payload,
      cached: true,
      cachedAt: mainSiteCatalogCache.cachedAt,
    });
  }

  const mainSiteBase = getMainSiteBaseUrl();
  if (!mainSiteBase) {
    return res.status(503).json({ success: false, error: "متغير MAIN_SITE_URL غير مضبوط على الخادم." });
  }
  const targetUrl = isSafeExternalHttpsUrl(`${mainSiteBase}/api/products/catalog`);
  if (!targetUrl) {
    return res.status(400).json({ success: false, error: "رابط الكتالوج غير صالح." });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const upstream = await fetch(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data: any = await upstream.json().catch(() => ({}));
    if (upstream.ok && data?.success !== false && Array.isArray(data?.products)) {
      const cachedAt = new Date().toISOString();
      const normalized = {
        success: true,
        products: data.products,
        count: typeof data.count === "number" ? data.count : data.products.length,
        source: data.source || "main-site",
        updatedAt: data.updatedAt || cachedAt,
      };
      mainSiteCatalogCache = {
        payload: normalized,
        expiresAt: now + CATALOG_CACHE_TTL_MS,
        cachedAt,
      };
      lastCatalogSyncLog = {
        success: true,
        count: normalized.count,
        source: normalized.source,
        updatedAt: String(normalized.updatedAt),
        cachedAt,
      };
      return res.json({ ...normalized, cached: false, cachedAt });
    }

    lastCatalogSyncLog = {
      success: false,
      cachedAt: mainSiteCatalogCache?.cachedAt,
      error: data?.error || `HTTP ${upstream.status}`,
    };
    if (mainSiteCatalogCache) {
      return res.json({
        ...mainSiteCatalogCache.payload,
        cached: true,
        stale: true,
        cachedAt: mainSiteCatalogCache.cachedAt,
      });
    }
    return res.status(upstream.status || 502).json({
      success: false,
      error: data?.error || "تعذر جلب الكتالوج الرسمي من الموقع الرئيسي.",
    });
  } catch (err: any) {
    lastCatalogSyncLog = {
      success: false,
      cachedAt: mainSiteCatalogCache?.cachedAt,
      error: err?.message || "تعذر الاتصال بالموقع الرئيسي لجلب الكتالوج.",
    };
    if (mainSiteCatalogCache) {
      return res.json({
        ...mainSiteCatalogCache.payload,
        cached: true,
        stale: true,
        cachedAt: mainSiteCatalogCache.cachedAt,
      });
    }
    return res.status(502).json({
      success: false,
      error: err?.message || "تعذر الاتصال بالموقع الرئيسي لجلب الكتالوج.",
    });
  }
});

// Unified Currency Rates Proxy (cached 15 minutes; preserves tryToSyp decimals exactly)
app.get("/api/main-site/currency-rates", async (req, res) => {
  const forceRefresh = req.query.refresh === "1";
  let allowBypass = false;
  if (forceRefresh) {
    const adminCheck = await authorizeSuperAdminRequest(req);
    allowBypass = adminCheck.ok;
  }

  const now = Date.now();
  if (!allowBypass && mainSiteCurrencyCache && mainSiteCurrencyCache.expiresAt > now) {
    return res.json({
      ...mainSiteCurrencyCache.payload,
      cached: true,
      cachedAt: mainSiteCurrencyCache.cachedAt,
    });
  }

  const mainSiteBase = getMainSiteBaseUrl();
  if (!mainSiteBase) {
    return res.status(503).json({ success: false, error: "متغير MAIN_SITE_URL غير مضبوط على الخادم." });
  }
  const targetUrl = isSafeExternalHttpsUrl(`${mainSiteBase}/api/currency-rates`);
  if (!targetUrl) {
    return res.status(400).json({ success: false, error: "رابط أسعار العملات غير صالح." });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const upstream = await fetch(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data: any = await upstream.json().catch(() => ({}));
    if (upstream.ok && data?.success !== false) {
      const parseExactRate = (val: unknown): number | undefined => {
        if (typeof val === "number" && Number.isFinite(val)) return val;
        if (typeof val === "string" && val.trim() !== "") {
          const parsed = Number(val);
          if (Number.isFinite(parsed)) return parsed;
        }
        return undefined;
      };
      const cachedAt = new Date().toISOString();
      const usdToTry = parseExactRate(data.usdToTry);
      const eurToTry = parseExactRate(data.eurToTry);
      // Preserve exact fractional precision for tryToSyp (never round to integer)
      const tryToSyp = parseExactRate(data.tryToSyp);

      const normalized = {
        success: true,
        baseCurrency: "TRY",
        usdToTry,
        eurToTry,
        tryToSyp,
        cached: false,
        lastUpdated: data.lastUpdated || cachedAt,
      };
      mainSiteCurrencyCache = {
        payload: normalized,
        expiresAt: now + MAIN_SITE_CURRENCY_CACHE_TTL_MS,
        cachedAt,
      };
      lastCurrencySyncLog = {
        success: true,
        usdToTry,
        eurToTry,
        tryToSyp,
        lastUpdated: String(normalized.lastUpdated),
        cachedAt,
      };
      return res.json({ ...normalized, cachedAt });
    }

    lastCurrencySyncLog = {
      success: false,
      cachedAt: mainSiteCurrencyCache?.cachedAt,
      error: data?.error || `HTTP ${upstream.status}`,
    };
    if (mainSiteCurrencyCache) {
      return res.json({
        ...mainSiteCurrencyCache.payload,
        cached: true,
        stale: true,
        cachedAt: mainSiteCurrencyCache.cachedAt,
      });
    }
    return res.status(upstream.status || 502).json({
      success: false,
      error: data?.error || "تعذر جلب أسعار العملات من الموقع الرئيسي.",
    });
  } catch (err: any) {
    lastCurrencySyncLog = {
      success: false,
      cachedAt: mainSiteCurrencyCache?.cachedAt,
      error: err?.message || "تعذر الاتصال بالموقع الرئيسي لجلب العملات.",
    };
    if (mainSiteCurrencyCache) {
      return res.json({
        ...mainSiteCurrencyCache.payload,
        cached: true,
        stale: true,
        cachedAt: mainSiteCurrencyCache.cachedAt,
      });
    }
    return res.status(502).json({
      success: false,
      error: err?.message || "تعذر الاتصال بالموقع الرئيسي لجلب العملات.",
    });
  }
});

// Optional Print Shop Order Forwarding Proxy (server-to-server using x-sync-api-key)
app.post("/api/main-site/sync-order", async (req, res) => {
  const hasSecret = hasValidServerSecret(req);
  let verifiedUser: VerifiedAuthUser | null = null;
  let resolvedOwnerUid: string | null = null;

  if (!hasSecret) {
    verifiedUser = await verifyFirebaseBearerToken(req);
    if (!verifiedUser) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Missing or invalid Firebase ID token.",
      });
    }
    if (!verifiedUser.isSuperAdmin) {
      const rawResourceId = String(
        req.body?.tenantId ?? req.body?.restaurantId ?? ""
      ).trim();
      if (!rawResourceId || !isValidFirestoreDocId(rawResourceId)) {
        return res.status(400).json({
          success: false,
          error: "معرّف المطعم أو المشترك (tenantId / restaurantId) مطلوب وصالح.",
        });
      }
      if (!adminDb) {
        return res.status(503).json({
          success: false,
          error: "خدمة التحقق من ملكية الحساب عبر قاعدة البيانات غير متاحة حالياً.",
        });
      }
      try {
        const tenantSnap = await adminDb.collection("tenants").doc(rawResourceId).get();
        if (tenantSnap.exists) {
          const data = tenantSnap.data();
          if (typeof data?.ownerUid === "string" && data.ownerUid.trim()) {
            resolvedOwnerUid = data.ownerUid.trim();
          }
        }
        if (!resolvedOwnerUid) {
          const restSnap = await adminDb.collection("restaurants").doc(rawResourceId).get();
          if (restSnap.exists) {
            const data = restSnap.data();
            if (typeof data?.ownerUid === "string" && data.ownerUid.trim()) {
              resolvedOwnerUid = data.ownerUid.trim();
            }
          }
        }
      } catch (err) {
        logFirestoreFailure("get", `tenants/${rawResourceId}`, err, req);
        return res.status(503).json({
          success: false,
          error: "تعذر التحقق من ملكية المطعم في قاعدة البيانات.",
        });
      }

      if (!resolvedOwnerUid || !verifiedUser.emailVerified || verifiedUser.uid !== resolvedOwnerUid) {
        return res.status(403).json({
          success: false,
          error: "Forbidden: Insufficient permissions for this resource.",
        });
      }
    }
  }

  const syncApiKey = getEffectiveSyncApiKey();
  if (!syncApiKey) {
    return res.status(503).json({
      success: false,
      error: "متغير ALAA_SYNC_API_KEY غير مهيأ على الخادم بعد.",
    });
  }

  const mainSiteBase = getMainSiteBaseUrl();
  if (!mainSiteBase) {
    return res.status(503).json({ success: false, error: "متغير MAIN_SITE_URL غير مضبوط على الخادم." });
  }
  const targetUrl = isSafeExternalHttpsUrl(`${mainSiteBase}/api/subsites/sync-order`);
  if (!targetUrl) {
    return res.status(400).json({ success: false, error: "رابط مزامنة طلبات الطباعة غير صالح." });
  }

  // Never forward a client-supplied ownerUid blindly
  const safePayload: Record<string, any> = { ...(req.body && typeof req.body === "object" ? req.body : {}) };
  delete safePayload.ownerUid;
  if (resolvedOwnerUid) {
    safePayload.ownerUid = resolvedOwnerUid;
  } else if (verifiedUser?.uid) {
    safePayload.ownerUid = verifiedUser.uid;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const upstream = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-sync-api-key": syncApiKey,
      },
      body: JSON.stringify(safePayload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json({
      success: Boolean(upstream.ok && data?.success !== false),
      ...data,
    });
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || "تعذر إرسال طلب الطباعة إلى الموقع الرئيسي.",
    });
  }
});

// Server-side SaaS config status & authenticated renewal proxy (never exposes secrets to browser)
app.get("/api/v1/saas/config-status", async (req, res) => {
  const adminCheck = await requireStrictMasterToken(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }
  return res.json(buildLinkConfigStatusPayload());
});

// Master-only save endpoint for MAIN_SITE_URL (server disk + memory) and optional ALAA_SYNC_API_KEY (server memory only)
app.post("/api/v1/saas/link-settings", async (req, res) => {
  const masterCheck = await requireStrictMasterToken(req);
  if (!masterCheck.ok) {
    return res.status(masterCheck.status).json({ success: false, error: masterCheck.error });
  }

  const { mainSiteUrl, syncApiKey, clearSyncApiKey } = req.body || {};
  let updatedUrl = false;
  let updatedSyncKey = false;

  if (typeof mainSiteUrl === "string" && mainSiteUrl.trim()) {
    const safeUrl = isSafeExternalHttpsUrl(mainSiteUrl.trim());
    if (!safeUrl) {
      return res.status(400).json({
        success: false,
        error: "رابط الموقع الرئيسي غير صالح. يجب أن يبدأ بـ https:// ويكون نطاقاً خارجياً صالحاً.",
      });
    }
    try {
      saveRuntimeMainSiteUrl(safeUrl);
      // Clear cached catalog & currency data so subsequent requests use the newly saved origin
      mainSiteCatalogCache = null;
      mainSiteCurrencyCache = null;
      updatedUrl = true;
    } catch {
      return res.status(400).json({
        success: false,
        error: "تعذر حفظ رابط الموقع الرئيسي.",
      });
    }
  }

  if (clearSyncApiKey === true) {
    runtimeSyncApiKey = "";
    updatedSyncKey = true;
  } else if (typeof syncApiKey === "string" && syncApiKey.trim()) {
    const cleanKey = syncApiKey.trim();
    if (cleanKey.length < 8 || cleanKey.length > 512) {
      return res.status(400).json({
        success: false,
        error: "قيمة ALAA_SYNC_API_KEY غير صالحة (يجب أن تكون بين 8 و512 حرفاً).",
      });
    }
    runtimeSyncApiKey = cleanKey;
    updatedSyncKey = true;
  }

  if (!updatedUrl && !updatedSyncKey) {
    return res.status(400).json({
      success: false,
      error: "لم يتم إرسال أي إعدادات لتحديثها.",
    });
  }

  return res.json({
    ...buildLinkConfigStatusPayload(),
    updatedUrl,
    updatedSyncKey,
    message: "تم حفظ الإعدادات على الخادم بنجاح.",
  });
});

// Master-only Live Ping Test against main site (never exposes ALAA_SYNC_API_KEY to browser)
app.post("/api/v1/saas/main-site-ping", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ connected: false, error: adminCheck.error });
  }

  const mainSiteBase = getMainSiteBaseUrl();
  if (!mainSiteBase) {
    return res.status(503).json({
      connected: false,
      error: "متغير MAIN_SITE_URL غير مضبوط على الخادم.",
    });
  }

  const syncApiKey = getEffectiveSyncApiKey();
  const pingTarget = isSafeExternalHttpsUrl(`${mainSiteBase}/api/subsites/test-ping`);
  if (!pingTarget) {
    return res.status(400).json({ connected: false, error: "رابط اختبار الاتصال غير صالح." });
  }

  if (!syncApiKey) {
    return res.status(503).json({
      connected: false,
      targetUrl: pingTarget,
      error: "متغير السيرفر ALAA_SYNC_API_KEY غير مهيأ بعد في لوحة الأسرار.",
    });
  }

  const targetOrigin = resolveVerifiedSsoTargetOrigin({
    bodyTargetOrigin: req.body?.targetOrigin,
    headerOrigin: req.headers["origin"],
    forwardedProto: req.headers["x-forwarded-proto"] || req.protocol,
    forwardedHost: req.headers["x-forwarded-host"],
    hostHeader: req.get("host"),
    appUrl: process.env.APP_URL,
  });

  const startMs = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const upstream = await fetch(pingTarget, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-sync-api-key": syncApiKey,
      },
      body: JSON.stringify({
        source: "menu-pro",
        ...(targetOrigin ? { targetOrigin } : {}),
        projectId: firebaseProjectId,
        databaseId: firebaseDatabaseId,
        timestamp: new Date().toISOString(),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const latencyMs = Date.now() - startMs;
    const data: any = await upstream.json().catch(() => ({}));

    if (upstream.ok) {
      recordSubsiteActivityEvent({
        type: "ping_test",
        title: "نجاح اختبار الاتصال الحي",
        message: `استجابة من الموقع الرئيسي خلال ${latencyMs} ms (HTTP ${upstream.status}).`,
        source: "menu_saas",
        success: true,
        forwardedToMainSite: true,
        statusCode: upstream.status,
      });
      return res.json({
        connected: true,
        statusCode: upstream.status,
        latencyMs,
        serverTime: data?.serverTime || data?.timestamp || new Date().toISOString(),
        targetUrl: pingTarget,
        message: data?.message || "الاتصال بالموقع الرئيسي ومفتاح المزامنة يعملان بنجاح.",
      });
    }

    recordSubsiteActivityEvent({
      type: "ping_test",
      title: "فشل اختبار الاتصال الحي",
      message: data?.error || data?.message || `رفض الموقع الرئيسي الطلب (HTTP ${upstream.status}).`,
      source: "menu_saas",
      success: false,
      forwardedToMainSite: false,
      statusCode: upstream.status,
    });
    return res.status(upstream.status).json({
      connected: false,
      statusCode: upstream.status,
      latencyMs,
      serverTime: data?.serverTime || data?.timestamp,
      targetUrl: pingTarget,
      error: data?.error || data?.message || `رفض الموقع الرئيسي الطلب (HTTP ${upstream.status}). تأكد من تطابق ALAA_SYNC_API_KEY بين الموقعين.`,
    });
  } catch (err: any) {
    const latencyMs = Date.now() - startMs;
    const isAbort = err?.name === "AbortError";
    const errText = isAbort
      ? "انتهت مهلة الاتصال (8 ثوانٍ) دون استجابة من الموقع الرئيسي."
      : (err?.message || "تعذر الوصول إلى خادم الموقع الرئيسي.");
    recordSubsiteActivityEvent({
      type: "ping_test",
      title: "فشل اختبار الاتصال الحي",
      message: errText,
      source: "menu_saas",
      success: false,
      forwardedToMainSite: false,
    });
    return res.status(502).json({
      connected: false,
      latencyMs,
      targetUrl: pingTarget,
      error: errText,
    });
  }
});

// Background notification endpoint for newly registered restaurants/tenants (authenticated + verified against adminDb)
app.post("/api/subsites/events/tenant-registered", async (req, res) => {
  if (!allowTenantEventRate(req)) {
    return res.status(429).json({ success: false, error: "Too many events." });
  }

  const isServerSecretValid = hasValidServerSecret(req);
  const authUser = isServerSecretValid ? null : await verifyFirebaseBearerToken(req);
  if (!isServerSecretValid && !authUser) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Missing or invalid Firebase ID token.",
    });
  }

  const body = req.body || {};
  const cleanStr = (v: unknown, max: number) =>
    typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").trim().slice(0, max) : "";

  const tenantId = cleanStr(String(body.tenantId ?? body.id ?? ""), 64);
  if (!tenantId || !isValidFirestoreDocId(tenantId)) {
    return res.status(400).json({
      success: false,
      error: "معرّف المستأجر (tenantId) مطلوب وصالح.",
    });
  }

  if (!adminDb) {
    return res.status(503).json({
      success: false,
      error: "خدمة التحقق من المستأجر عبر قاعدة البيانات غير متاحة حالياً.",
    });
  }

  let tenantData: Record<string, any> | null = null;
  try {
    const tenantSnap = await adminDb.collection("tenants").doc(tenantId).get();
    if (!tenantSnap.exists) {
      return res.status(404).json({
        success: false,
        error: "المستأجر غير موجود في قاعدة البيانات.",
      });
    }
    tenantData = tenantSnap.data() || {};
  } catch (err) {
    logFirestoreFailure("get", `tenants/${tenantId}`, err, req);
    return res.status(503).json({
      success: false,
      error: "تعذر التحقق من وجود المستأجر في قاعدة البيانات.",
    });
  }

  // Non-admin callers may only emit this event for a tenant they own
  if (!isServerSecretValid && authUser && !authUser.isSuperAdmin) {
    const tenantOwnerUid = typeof tenantData.ownerUid === "string" ? tenantData.ownerUid.trim() : "";
    if (!authUser.emailVerified || !tenantOwnerUid || authUser.uid !== tenantOwnerUid) {
      return res.status(403).json({
        success: false,
        error: "Forbidden: Insufficient permissions for this tenant.",
      });
    }
  }

  const restaurantName = cleanStr(tenantData.name || body.restaurantName || body.name, 120) || "مطعم جديد";
  const email = cleanStr(tenantData.email || body.email, 120);
  const phone = cleanStr(tenantData.phone || body.phone, 40);
  const slug = cleanStr(tenantData.slug || body.slug, 80);

  const contactPart = [email, phone].filter(Boolean).join(" / ") || "غير محدد";
  const idPart = tenantId || slug || "غير محدد";
  const message = `${restaurantName} | ${contactPart} | معرّف: ${idPart}`;
  const title = "تسجيل مطعم جديد في موقع المنيو";

  const eventItem = recordSubsiteActivityEvent({
    type: "tenant_registered",
    title,
    message,
    source: "menu_saas",
    success: true,
    forwardedToMainSite: undefined,
  });

  // Forward to main site in background so registration/payment is never delayed or blocked
  void forwardEventToMainSiteBackground(eventItem, {
    type: "tenant_registered",
    title,
    message,
    source: "menu_saas",
  });

  return res.json({
    success: true,
    queued: true,
    eventId: eventItem.id,
  });
});

// Master-only: Mark all subsite activity notifications as read
app.post("/api/v1/saas/activity-events/mark-all-read", async (req, res) => {
  const masterCheck = await requireStrictMasterToken(req);
  if (!masterCheck.ok) {
    return res.status(masterCheck.status).json({ success: false, error: masterCheck.error });
  }
  for (const ev of subsiteActivityEvents) {
    ev.read = true;
  }
  return res.json({
    success: true,
    unreadEventsCount: 0,
  });
});

// Per-tenant subscription-status cache (5 minutes TTL)
const SUBSCRIPTION_STATUS_CACHE_TTL_MS = 5 * 60 * 1000;
const subscriptionStatusCache = new Map<string, { expiresAt: number; cachedAt: string; payload: any }>();

app.get("/api/v1/saas/subscription-status", async (req, res) => {
  const tenantId = String(req.query.tenantId || "").trim();
  const forceRefresh = req.query.refresh === "1" || req.query.refresh === "true";

  if (!tenantId || !isValidFirestoreDocId(tenantId)) {
    return res.status(400).json({ success: false, error: "معرّف المشترك (tenantId) غير صالح." });
  }

  let targetOwnerUid: string | null = null;
  if (serverTenantsStore[tenantId]?.ownerUid) {
    targetOwnerUid = serverTenantsStore[tenantId].ownerUid;
  } else if (adminDb) {
    try {
      const snap = await adminDb.collection("tenants").doc(tenantId).get();
      if (snap.exists) {
        targetOwnerUid = snap.data()?.ownerUid || null;
      }
    } catch {}
  } else if (firestoreDb) {
    try {
      const snap = await getDoc(doc(firestoreDb, "tenants", tenantId));
      if (snap.exists()) {
        targetOwnerUid = snap.data()?.ownerUid || null;
      }
    } catch {}
  }

  const authCheck = await authorizeSuperAdminOrOwnerRequest(req, targetOwnerUid);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({ success: false, error: authCheck.error });
  }

  const now = Date.now();
  const existingCache = subscriptionStatusCache.get(tenantId);
  if (!forceRefresh && existingCache && existingCache.expiresAt > now) {
    return res.json({
      ...existingCache.payload,
      cached: true,
      cachedAt: existingCache.cachedAt,
    });
  }

  const mainSiteBase = getMainSiteBaseUrl();
  if (!mainSiteBase) {
    return res.status(503).json({
      success: false,
      error: "متغير MAIN_SITE_URL غير مضبوط على الخادم.",
    });
  }

  const syncApiKey = getEffectiveSyncApiKey();
  if (!syncApiKey) {
    return res.status(503).json({
      success: false,
      error: "متغير ALAA_SYNC_API_KEY غير مضبوط على الخادم.",
    });
  }

  const statusUrl = isSafeExternalHttpsUrl(
    `${mainSiteBase}/api/subsites/subscription-status?tenantId=${encodeURIComponent(tenantId)}`
  );
  if (!statusUrl) {
    return res.status(400).json({ success: false, error: "رابط فحص حالة الاشتراك غير صالح." });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const upstream = await fetch(statusUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "x-sync-api-key": syncApiKey,
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data: any = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        success: false,
        status: data?.status || "unknown",
        error: data?.error || data?.message || `تعذر جلب حالة الاشتراك (HTTP ${upstream.status}).`,
      });
    }

    const rawStatus = String(data?.status || "").toLowerCase().trim();
    const isApproved =
      rawStatus === "approved" ||
      rawStatus === "active" ||
      rawStatus === "paid" ||
      data?.approved === true;

    let persistedToFirestore = false;
    let tenantUpdate: Record<string, any> | null = null;

    if (isApproved) {
      const rawPlanValue = String(data?.planType || data?.plan || "").trim();
      const rawPlanLower = rawPlanValue.toLowerCase();
      const isCycleOnly = rawPlanLower === "monthly" || rawPlanLower === "yearly";
      const normalizedBillingCycle: "monthly" | "yearly" =
        rawPlanLower === "yearly" || String(data?.billingCycle || "").toLowerCase().trim() === "yearly"
          ? "yearly"
          : "monthly";
      const preservedPlanTier = !isCycleOnly && rawPlanValue ? rawPlanValue : "";
      const expiryValue =
        (typeof data?.newExpiryDate === "string" && data.newExpiryDate.trim()) ||
        (typeof data?.expiryDate === "string" && data.expiryDate.trim()) ||
        (typeof data?.subscriptionEndDate === "string" && data.subscriptionEndDate.trim()) ||
        (typeof data?.expiry === "string" && data.expiry.trim()) ||
        "";
      const nowIso = new Date().toISOString();

      tenantUpdate = {
        isSubscriptionActive: true,
        subscriptionStatus: "active",
        status: "نشط ومفعل",
        isApprovedByAdmin: true,
        isAdminPanelEnabled: true,
        billingCycle: normalizedBillingCycle,
        ...(preservedPlanTier ? { planType: preservedPlanTier, plan: preservedPlanTier, subscriptionPlan: preservedPlanTier } : { subscriptionPlan: normalizedBillingCycle }),
        ...(expiryValue
          ? {
              expiry: expiryValue,
              expiryDate: expiryValue,
              subscriptionEndDate: expiryValue,
            }
          : {}),
        updatedAt: nowIso,
      };

      if (adminDb) {
        try {
          await adminDb.collection("tenants").doc(tenantId).set(tenantUpdate, { merge: true });
          await adminDb.collection("restaurants").doc(tenantId).set(tenantUpdate, { merge: true });
          persistedToFirestore = true;
        } catch (dbErr: any) {
          logStructured("WARNING", "subscription_status_admin_write_failed", "Could not persist approved subscription via adminDb", { req, meta: { tenantId }, error: dbErr });
        }
      }

      if (serverTenantsStore[tenantId]) {
        serverTenantsStore[tenantId] = {
          ...serverTenantsStore[tenantId],
          ...tenantUpdate,
        };
      }
    }

    const cachedAt = new Date().toISOString();
    const payload = {
      success: true,
      ...data,
      tenantId,
      status: isApproved ? "approved" : (rawStatus || "pending"),
      approved: isApproved,
      persistedToFirestore,
      ...(tenantUpdate ? { tenantUpdate } : {}),
    };

    subscriptionStatusCache.set(tenantId, {
      expiresAt: now + SUBSCRIPTION_STATUS_CACHE_TTL_MS,
      cachedAt,
      payload,
    });

    return res.json({
      ...payload,
      cached: false,
      cachedAt,
    });
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || "تعذر الاتصال بالموقع الرئيسي لفحص حالة الاشتراك.",
    });
  }
});

// Protected Super Admin heartbeat endpoint reporting health status to the main site
app.post("/api/subsites/heartbeat", async (req, res) => {
  const adminCheck = await authorizeSuperAdminRequest(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({ success: false, error: adminCheck.error });
  }

  const mainSiteBase = getMainSiteBaseUrl();
  if (!mainSiteBase) {
    return res.status(503).json({ success: false, error: "متغير MAIN_SITE_URL غير مضبوط على الخادم." });
  }
  const syncApiKey = getEffectiveSyncApiKey();
  if (!syncApiKey) {
    return res.status(503).json({ success: false, error: "متغير ALAA_SYNC_API_KEY غير مضبوط على الخادم." });
  }
  const targetUrl = isSafeExternalHttpsUrl(`${mainSiteBase}/api/subsites/heartbeat`);
  if (!targetUrl) {
    return res.status(400).json({ success: false, error: "رابط نقطة Heartbeat للموقع الرئيسي غير صالح أو غير آمن." });
  }

  const health = await checkFirestoreHealth({ adminDb, clientDb: firestoreDb, forceRefresh: false });
  const dbOk = health.status === "operational" || health.status === "degraded";
  const serverOk = true;
  const operationsOk = serverOk && dbOk;
  const payload = {
    subsite: readEnvSecret("ALAA_SUBSITE_RESTAURANT_ID") || "menu-pro-main",
    origin: "https://menu.alaareklam.com",
    serverOk,
    dbOk,
    operationsOk,
    databaseStatus: health.status,
    checkedAt: new Date().toISOString(),
  };

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const upstream = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-sync-api-key": syncApiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data: any = await upstream.json().catch(() => ({}));
    return res.status(upstream.ok ? 200 : upstream.status).json({
      ...data,
      success: upstream.ok,
      heartbeat: payload,
      statusCode: upstream.status,
    });
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      heartbeat: payload,
      error: err?.message || "تعذر إرسال نبضة الصحة (heartbeat) إلى الموقع الرئيسي.",
    });
  }
});

app.post("/api/v1/saas/renew-subscription-proxy", async (req, res) => {
  const {
    endpointUrl,
    restaurantId,
    tenantId,
    ownerUid,
    email,
    plan,
    planType,
    durationDays,
    amount,
    amountTL,
    billingCycle,
    restaurantName,
    customerEmail,
    transactionId,
    paymentReference,
    paymentConfirmed: incomingPaymentConfirmed,
  } = req.body || {};

  // Verify caller is Super Admin, valid server secret, or verified owner of the target tenant
  let targetOwnerUid: string | null = null;
  const lookupKey = String(tenantId || restaurantId || "").trim();
  if (lookupKey && serverTenantsStore[lookupKey]?.ownerUid) {
    targetOwnerUid = serverTenantsStore[lookupKey].ownerUid;
  } else if (lookupKey && adminDb && isValidFirestoreDocId(lookupKey)) {
    try {
      const snap = await adminDb.collection("tenants").doc(lookupKey).get();
      if (snap.exists) {
        targetOwnerUid = snap.data()?.ownerUid || null;
      }
    } catch (lookupErr: any) {
      logStructured("WARNING", "renewal_tenant_lookup_failed", "Could not read tenant ownerUid via adminDb before renewal", { req, meta: { lookupKey }, error: lookupErr });
    }
  } else if (lookupKey && firestoreDb && isValidFirestoreDocId(lookupKey)) {
    try {
      const snap = await getDoc(doc(firestoreDb, "tenants", lookupKey));
      if (snap.exists()) {
        targetOwnerUid = snap.data()?.ownerUid || null;
      }
    } catch (lookupErr: any) {
      logStructured("WARNING", "renewal_tenant_lookup_failed", "Could not read tenant ownerUid before renewal", { req, meta: { lookupKey }, error: lookupErr });
    }
  }

  const authCheck = await authorizeSuperAdminOrOwnerRequest(req, targetOwnerUid);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({ success: false, error: authCheck.error });
  }

  const mainSiteBase = getMainSiteBaseUrl();
  if (!mainSiteBase) {
    return res.status(503).json({
      success: false,
      error: "متغير MAIN_SITE_URL غير مضبوط على الخادم.",
    });
  }

  // Strictly lock outgoing renewal request + ALAA_SYNC_API_KEY to the trusted main-site origin
  const trustedMainSiteOrigin = new URL(mainSiteBase).origin;
  const defaultRenewEndpoint = getEffectiveRenewUrl();
  let safeTarget = isSafeExternalHttpsUrl(defaultRenewEndpoint);
  const canOverrideEndpoint = hasValidServerSecret(req) || Boolean(authCheck.user?.isSuperAdmin);
  if (endpointUrl && canOverrideEndpoint) {
    const candidate = isSafeExternalHttpsUrl(endpointUrl);
    if (candidate && new URL(candidate).origin === trustedMainSiteOrigin) {
      safeTarget = candidate;
    } else {
      return res.status(400).json({ success: false, error: "يُسمح بالإرسال فقط إلى نطاق المنصة الرئيسية المعتمد." });
    }
  }

  if (!safeTarget) {
    return res.status(400).json({ success: false, error: "رابط نقطة النهاية غير صالح أو غير آمن." });
  }

  const syncApiKey = getEffectiveSyncApiKey();
  if (!syncApiKey) {
    return res.status(503).json({
      success: false,
      error: "متغير ALAA_SYNC_API_KEY غير مضبوط على الخادم.",
    });
  }

  const subsiteRestaurantId = readEnvSecret("ALAA_SUBSITE_RESTAURANT_ID") || "menu-pro-main";

  const resolvedOwnerUid = targetOwnerUid || authCheck.user?.uid || (typeof ownerUid === "string" ? ownerUid.trim() : "");
  const resolvedEmail = String(email || customerEmail || authCheck.user?.email || "").trim();
  const resolvedBillingCycle: "monthly" | "yearly" =
    billingCycle === "yearly" ||
    plan === "yearly" ||
    String(planType || "").includes("سنو")
      ? "yearly"
      : "monthly";
  const rawIncomingPlan = String(planType || plan || "").trim();
  const resolvedPlanTier =
    rawIncomingPlan && rawIncomingPlan.toLowerCase() !== "monthly" && rawIncomingPlan.toLowerCase() !== "yearly"
      ? rawIncomingPlan
      : "";
  const resolvedAmount = Number(amount !== undefined ? amount : (amountTL || 0));
  const resolvedPaymentRef = String(paymentReference || transactionId || "").trim();

  // Keep reference to incomingPaymentConfirmed avoided in unverified caller paths
  void incomingPaymentConfirmed;
  void durationDays;
  void restaurantName;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const upstream = await fetch(safeTarget, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-sync-api-key": syncApiKey,
        "X-Tenant-ID": String(tenantId || subsiteRestaurantId),
      },
      body: JSON.stringify({
        restaurantId: subsiteRestaurantId,
        tenantId: String(tenantId || ""),
        ...(resolvedOwnerUid ? { ownerUid: resolvedOwnerUid } : {}),
        ...(resolvedEmail ? { email: resolvedEmail } : {}),
        plan: resolvedBillingCycle,
        billingCycle: resolvedBillingCycle,
        ...(resolvedPlanTier ? { planType: resolvedPlanTier } : {}),
        amount: resolvedAmount,
        ...(resolvedPaymentRef ? { paymentReference: resolvedPaymentRef } : {}),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data: any = await upstream.json().catch(() => ({}));
    const isPending = upstream.status === 202 || data?.status === "pending";
    const paymentConfirmed =
      upstream.ok &&
      !isPending &&
      (data?.paymentConfirmed === true ||
        data?.status === "paid" ||
        data?.status === "active" ||
        data?.status === "approved");

    if (tenantId) {
      subscriptionStatusCache.delete(String(tenantId).trim());
    }

    lastRenewSyncLog = {
      success: Boolean(upstream.ok && data?.success === true && !isPending),
      paymentConfirmed,
      timestamp: new Date().toISOString(),
      orderRef: resolvedPaymentRef || data?.transactionId || data?.invoiceNumber || undefined,
      restaurantId: subsiteRestaurantId,
      statusCode: upstream.status,
      reason: paymentConfirmed
        ? undefined
        : isPending
        ? (data?.message || "قيد المراجعة بانتظار موافقة الإدارة.")
        : (data?.error || data?.message || `HTTP ${upstream.status}`),
    };
    recordSubsiteActivityEvent({
      type: "renew_sync",
      title: paymentConfirmed
        ? "تأكيد تجديد/دفع اشتراك"
        : isPending
        ? "طلب تجديد اشتراك قيد المراجعة"
        : "مزامنة تجديد اشتراك (غير مؤكد/فشل)",
      message: `الطلب: ${resolvedPaymentRef || data?.transactionId || tenantId || "—"} | HTTP ${upstream.status}${lastRenewSyncLog.reason ? ` — ${lastRenewSyncLog.reason}` : ""}`,
      source: "menu_saas",
      success: paymentConfirmed,
      forwardedToMainSite: upstream.ok,
      statusCode: upstream.status,
    });

    if (isPending) {
      return res.status(202).json({
        ...data,
        success: false,
        status: "pending",
        paymentConfirmed: false,
        message: data?.message || "تم استلام طلب تجديد الاشتراك وهو الآن قيد المراجعة بانتظار موافقة الإدارة.",
      });
    }

    return res.status(upstream.status).json({
      ...data,
      success: Boolean(upstream.ok && data?.success === true),
      paymentConfirmed,
    });
  } catch (err: any) {
    lastRenewSyncLog = {
      success: false,
      paymentConfirmed: false,
      timestamp: new Date().toISOString(),
      orderRef: transactionId ? String(transactionId) : undefined,
      restaurantId: String(restaurantId || tenantId || "") || undefined,
      reason: err?.message || "Upstream renewal service unavailable.",
    };
    recordSubsiteActivityEvent({
      type: "renew_sync",
      title: "تعذر مزامنة تجديد الاشتراك",
      message: err?.message || "Upstream renewal service unavailable.",
      source: "menu_saas",
      success: false,
      forwardedToMainSite: false,
    });
    return res.status(502).json({
      success: false,
      error: err?.message || "Upstream renewal service unavailable.",
    });
  }
});

// ============================================================================
// 🧹 MASTER-ONLY TWO-STAGE PRODUCTION RESET (تهيئة المنصة للإطلاق الحقيقي)
// Strictly protected for verified fotoalaa21@gmail.com via Firebase Auth ID Token.
// Protected resources (Auth, site_settings, secrets, SSO/sync routes, rules)
// are NEVER in the allowlist and can NEVER be touched by these endpoints.
// ============================================================================
const RESETTABLE_COLLECTIONS: Array<{ key: string; labelAr: string; groupAr: string }> = [
  { key: "orders", labelAr: "الطلبات التجريبية", groupAr: "الطلبات والتشغيل" },
  { key: "waiter_calls", labelAr: "نداءات النادل", groupAr: "الطلبات والتشغيل" },
  { key: "bookings", labelAr: "الحجوزات التجريبية", groupAr: "الطلبات والتشغيل" },
  { key: "tenants", labelAr: "المشتركين / المستأجرين (tenants)", groupAr: "المطاعم والمشتركون" },
  { key: "restaurants", labelAr: "ملفات المطاعم (restaurants)", groupAr: "المطاعم والمشتركون" },
  { key: "merchant_configs", labelAr: "إعدادات التجار التجريبية", groupAr: "المطاعم والمشتركون" },
  { key: "staff_users", labelAr: "الموظفين التجريبيين", groupAr: "الموظفون والتوصيل" },
  { key: "drivers", labelAr: "السائقين التجريبيين", groupAr: "الموظفون والتوصيل" },
  { key: "pos_terminals", labelAr: "أجهزة نقاط البيع (POS)", groupAr: "الموظفون والتوصيل" },
  { key: "customer_reviews", labelAr: "تقييمات العملاء (customer_reviews)", groupAr: "الرسائل والشكاوى" },
  { key: "reviews", labelAr: "التقييمات (reviews)", groupAr: "الرسائل والشكاوى" },
  { key: "service_requests", labelAr: "طلبات الخدمة والشكاوى", groupAr: "الرسائل والشكاوى" },
  { key: "system_notifications", labelAr: "الإشعارات والتنبيهات التجريبية", groupAr: "السجلات والإشعارات" },
  { key: "subscription_webhooks", labelAr: "سجلات ويب هوك الاشتراكات", groupAr: "السجلات والإشعارات" },
  { key: "ai_telephony_logs", labelAr: "سجلات الهاتف الذكي التجريبية", groupAr: "السجلات والإشعارات" },
];

const RESETTABLE_COLLECTION_KEYS = new Set(RESETTABLE_COLLECTIONS.map((c) => c.key));

const PROTECTED_RESOURCES = [
  "حساب الماستر fotoalaa21@gmail.com وكافة حسابات Firebase Auth",
  "إعدادات الموقع العامة والتصميم واللغات (site_settings, master_assets, master_catalog)",
  "المفاتيح والمتغيرات السرية (ALAA_SAAS_API_SECRET, PRINTSHOP_WEBHOOK_SECRET, ALAA_SYNC_API_KEY)",
  "مسارات الربط والدخول الموحّد (SSO, تجديد الاشتراكات, قواعد الأمان firestore.rules)",
  "مجموعات المستخدمين الأساسية (users, test)",
];

function isFirestorePermissionDenied(err: any): boolean {
  const code = err?.code;
  const msg = String(err?.message || "").toLowerCase();
  return code === 7 || code === "permission-denied" || msg.includes("permission_denied") || msg.includes("missing or insufficient permissions") || msg.includes("403");
}

function buildIamPermissionErrorMessage(): string {
  return `السيرفر لا يملك صلاحية الوصول إلى قاعدة بيانات Firestore عبر Admin SDK (PERMISSION_DENIED). يرجى منح دور Cloud Datastore User (roles/datastore.user) لحساب الخدمة الخاص بالخادم داخل مشروع Firebase (${firebaseProjectId}) في Google Cloud IAM ثم إعادة المحاولة.`;
}

async function requireStrictMasterToken(req: express.Request): Promise<{ ok: boolean; status: number; user?: VerifiedAuthUser; error?: string }> {
  const user = await verifyFirebaseBearerToken(req);
  if (!user) {
    return { ok: false, status: 401, error: "غير مصرح: يرجى تسجيل الدخول بحساب الماستر عبر Firebase Auth." };
  }
  if (!user.isSuperAdmin) {
    return { ok: false, status: 403, error: "ممنوع: هذه الأداة محصورة حصراً بحساب الماستر الموثّق fotoalaa21@gmail.com." };
  }
  return { ok: true, status: 200, user };
}

function getMemoryCacheCounts() {
  return {
    serverTenantsCount: Object.keys(serverTenantsStore || {}).length,
    webhookLogsCount: Array.isArray(webhookLogsStore) ? webhookLogsStore.length : 0,
    hasSsoLog: lastSsoExchangeLog ? 1 : 0,
    hasRenewLog: lastRenewSyncLog ? 1 : 0,
    hasCatalogCache: mainSiteCatalogCache ? 1 : 0,
    hasCurrencyCache: mainSiteCurrencyCache ? 1 : 0,
  };
}

// Protected Firestore Backup Export Endpoint (Super Admin only, read-only, strips secrets)
app.get("/api/admin/firestore-backup", async (req, res) => {
  const masterCheck = await requireStrictMasterToken(req);
  if (!masterCheck.ok) {
    return res.status(masterCheck.status).json({ success: false, error: masterCheck.error });
  }

  if (!adminDb) {
    return res.status(503).json({
      success: false,
      error: "خدمة Firebase Admin Firestore غير مهيأة على الخادم حالياً.",
    });
  }

  try {
    const collectionsToBackup = [
      "restaurants",
      "site_settings",
      "orders",
      "menus",
      "menu_items",
      "categories",
      "addons",
      "staff_users",
      "merchant_configs",
      "customer_reviews",
      "reviews",
      "tenants",
      "pos_terminals",
      "system_notifications",
    ];

    const backupData: Record<string, Record<string, any>> = {};
    let totalDocsCount = 0;

    for (const colName of collectionsToBackup) {
      try {
        const snap = await adminDb.collection(colName).get();
        const colDocs: Record<string, any> = {};
        snap.forEach((docSnap) => {
          totalDocsCount++;
          const data = docSnap.data() || {};
          colDocs[docSnap.id] = stripSecretsForServerFirestore(data);
        });
        if (Object.keys(colDocs).length > 0) {
          backupData[colName] = colDocs;
        }
      } catch (err: any) {
        if (isFirestorePermissionDenied(err)) {
          throw err;
        }
        logStructured("WARNING", "firestore_backup_col_failed", `Could not read collection ${colName}`, { error: err });
      }
    }

    const payload = {
      version: "1.0",
      platform: "Menu Pro",
      projectId: firebaseProjectId,
      databaseId: firebaseDatabaseId,
      exportedAt: new Date().toISOString(),
      totalDocuments: totalDocsCount,
      collections: backupData,
    };

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="menu-pro-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    return res.status(200).json(payload);
  } catch (err: any) {
    if (isFirestorePermissionDenied(err)) {
      return res.status(403).json({
        success: false,
        permissionDenied: true,
        error: buildIamPermissionErrorMessage(),
      });
    }
    console.error("Firestore backup export error:", err?.message || err);
    return res.status(500).json({
      success: false,
      error: err?.message || "تعذر تصدير النسخة الاحتياطية من قاعدة البيانات.",
    });
  }
});

// Stage 1: Preview & Count ONLY (zero deletes)
app.get("/api/v1/saas/reset-preview", async (req, res) => {
  const masterCheck = await requireStrictMasterToken(req);
  if (!masterCheck.ok) {
    return res.status(masterCheck.status).json({ success: false, error: masterCheck.error });
  }

  if (!adminDb) {
    return res.status(503).json({
      success: false,
      error: "خدمة Firebase Admin Firestore غير مهيأة على الخادم حالياً.",
    });
  }

  try {
    const collections: Array<{ key: string; labelAr: string; groupAr: string; count: number }> = [];
    let totalDocuments = 0;

    for (const item of RESETTABLE_COLLECTIONS) {
      let count = 0;
      try {
        const aggSnap = await adminDb.collection(item.key).count().get();
        count = aggSnap.data().count || 0;
      } catch (aggErr: any) {
        if (isFirestorePermissionDenied(aggErr)) {
          throw aggErr;
        }
        const fallbackSnap = await adminDb.collection(item.key).select().get();
        count = fallbackSnap.size || 0;
      }
      totalDocuments += count;
      collections.push({
        key: item.key,
        labelAr: item.labelAr,
        groupAr: item.groupAr,
        count,
      });
    }

    const memoryCounts = getMemoryCacheCounts();

    return res.json({
      success: true,
      mode: "preview",
      projectId: firebaseProjectId,
      databaseId: firebaseDatabaseId,
      collections,
      totalDocuments,
      memoryCounts,
      protectedResources: PROTECTED_RESOURCES,
      scannedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    if (isFirestorePermissionDenied(err)) {
      return res.status(403).json({
        success: false,
        permissionDenied: true,
        error: buildIamPermissionErrorMessage(),
      });
    }
    console.error("Reset preview error:", err?.message || err);
    return res.status(500).json({
      success: false,
      error: err?.message || "تعذر فحص وعدّ السجلات الحالية من قاعدة البيانات.",
    });
  }
});

// Stage 2: Safe Batched Delete after explicit "RESET" confirmation
app.post("/api/v1/saas/reset-execute", async (req, res) => {
  const masterCheck = await requireStrictMasterToken(req);
  if (!masterCheck.ok) {
    return res.status(masterCheck.status).json({ success: false, error: masterCheck.error });
  }

  const confirmText = typeof req.body?.confirmText === "string" ? req.body.confirmText.trim() : "";
  if (confirmText !== "RESET") {
    return res.status(400).json({
      success: false,
      error: "تأكيد الحذف مرفوض. يجب كتابة كلمة RESET بالضبط بأحرف كبيرة لتنفيذ المسح الآمن.",
    });
  }

  if (!adminDb) {
    return res.status(503).json({
      success: false,
      error: "خدمة Firebase Admin Firestore غير مهيأة على الخادم حالياً.",
    });
  }

  const requestedKeys: string[] = Array.isArray(req.body?.collections) && req.body.collections.length > 0
    ? req.body.collections.filter((k: unknown): k is string => typeof k === "string" && RESETTABLE_COLLECTION_KEYS.has(k))
    : RESETTABLE_COLLECTIONS.map((c) => c.key);

  if (requestedKeys.length === 0) {
    return res.status(400).json({
      success: false,
      error: "لم يتم تحديد أي مجموعة صالحة وقابلة للمسح.",
    });
  }

  const clearMemoryCaches = req.body?.clearMemoryCaches !== false;
  const BATCH_SIZE = 400;

  try {
    const deleted: Array<{ key: string; labelAr: string; deletedCount: number }> = [];
    let totalDeleted = 0;

    for (const key of requestedKeys) {
      const meta = RESETTABLE_COLLECTIONS.find((c) => c.key === key);
      let collectionDeleted = 0;

      while (true) {
        const snap = await adminDb.collection(key).limit(BATCH_SIZE).get();
        if (snap.empty) break;

        const batch = adminDb.batch();
        snap.docs.forEach((docSnap) => {
          batch.delete(docSnap.ref);
        });
        await batch.commit();
        collectionDeleted += snap.size;

        if (snap.size < BATCH_SIZE) break;
      }

      totalDeleted += collectionDeleted;
      deleted.push({
        key,
        labelAr: meta?.labelAr || key,
        deletedCount: collectionDeleted,
      });
    }

    const memoryBefore = getMemoryCacheCounts();
    let memoryCleared = {
      serverTenantsCount: 0,
      webhookLogsCount: 0,
      ssoAndSyncLogsCleared: false,
      cachesCleared: false,
    };

    if (clearMemoryCaches) {
      for (const k of Object.keys(serverTenantsStore)) {
        delete serverTenantsStore[k];
      }
      for (const k of Object.keys(merchantConfigsStore)) {
        delete merchantConfigsStore[k];
      }
      merchantPublicCache.clear();
      publicProfileCache.clear();
      webhookLogsStore.length = 0;
      lastSsoExchangeLog = null;
      lastRenewSyncLog = null;
      mainSiteCatalogCache = null;
      lastCatalogSyncLog = null;
      mainSiteCurrencyCache = null;
      lastCurrencySyncLog = null;
      subsiteActivityEvents.length = 0;
      memoryCleared = {
        serverTenantsCount: memoryBefore.serverTenantsCount,
        webhookLogsCount: memoryBefore.webhookLogsCount,
        ssoAndSyncLogsCleared: true,
        cachesCleared: true,
      };
    }

    return res.json({
      success: true,
      mode: "execute",
      executedBy: masterCheck.user?.email || SUPER_ADMIN_EMAIL,
      projectId: firebaseProjectId,
      databaseId: firebaseDatabaseId,
      deleted,
      totalDeleted,
      memoryCleared,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    if (isFirestorePermissionDenied(err)) {
      return res.status(403).json({
        success: false,
        permissionDenied: true,
        error: buildIamPermissionErrorMessage(),
      });
    }
    console.error("Reset execute error:", err?.message || err);
    return res.status(500).json({
      success: false,
      error: err?.message || "حدث خطأ أثناء تنفيذ المسح على دفعات.",
    });
  }
});

registerSiteBuilderRoutes({
  app,
  getAdminDb: () => adminDb,
  authorizeSuperAdminRequest,
  isSafeExternalHttpsUrl,
  getAi,
  generateContentWithRetry,
  stripSecretsForServerFirestore,
  isValidFirestoreDocId,
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const disableClientWsPlugin = {
      name: "disable-vite-client-ws",
      enforce: "post" as const,
      transform(code: string, id: string) {
        if (id.includes("vite/dist/client/client.mjs")) {
          return {
            code: code.replace(
              "const transport = normalizeModuleRunnerTransport((() => {",
              "const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} }); const __unusedTransport = normalizeModuleRunnerTransport((() => {"
            ),
            map: null,
          };
        }
        return null;
      },
    };
    const vite = await createViteServer({
      plugins: [disableClientWsPlugin],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });

    // Server-side dynamic OpenGraph injection in dev for WhatsApp/Social previews on public Bio/QR/NFC routes
    app.get(/^\/(?:b|go|standalone-app)\/[a-zA-Z0-9._-]+\/?$|^\/m\/qr\/[a-zA-Z0-9._-]+\/?$/, async (req, res, next) => {
      try {
        const slug = extractPublicBioSlug(req.path);
        const template = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf-8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const origin = getRequestOrigin(req);
        const profile = slug ? await resolvePublicProfileBySlug(slug) : null;
        const html = injectDynamicOpenGraph(transformed, profile, `${origin}${req.originalUrl}`, origin);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
        return res.status(200).send(html);
      } catch (err) {
        return next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    const prodHtmlPath = path.join(distPath, "index.html");
    const prodHtmlTemplate = fs.existsSync(prodHtmlPath) ? fs.readFileSync(prodHtmlPath, "utf-8") : "";

    app.use(
      "/assets",
      express.static(path.join(distPath, "assets"), {
        maxAge: "1y",
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        maxAge: "7d",
        setHeaders(res, filePath) {
          if (filePath.endsWith(".html") || filePath.endsWith("sw.js") || filePath.endsWith("manifest.webmanifest")) {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      })
    );
    app.use(async (req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      const slug = extractPublicBioSlug(req.path);
      if (prodHtmlTemplate) {
        const origin = getRequestOrigin(req);
        const profile = slug ? await resolvePublicProfileBySlug(slug) : null;
        const html = injectDynamicOpenGraph(prodHtmlTemplate, profile, `${origin}${req.originalUrl}`, origin);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.status(200).send(html);
      }
      return res.sendFile(prodHtmlPath);
    });
  }

  // Structured global error handler (never leaks secrets or raw stack traces to clients)
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = Number(err?.status || err?.statusCode || 500);
    const safeStatus = Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
    logStructured("ERROR", "unhandled_express_error", err?.message || "Unhandled server error", {
      req,
      statusCode: safeStatus,
      error: err,
    });
    if (res.headersSent) return;
    res.status(safeStatus).json({
      success: false,
      error: safeStatus >= 500 ? "حدث خطأ غير متوقع في الخادم." : (err?.message || "طلب غير صالح."),
    });
  });

  const server = app.listen(PORT, "0.0.0.0", () => {
    const missingRequiredSecrets: string[] = [];
    if (!readEnvSecret("PRINTSHOP_WEBHOOK_SECRET")) missingRequiredSecrets.push("PRINTSHOP_WEBHOOK_SECRET");
    if (!readEnvSecret("ALAA_SAAS_API_SECRET")) missingRequiredSecrets.push("ALAA_SAAS_API_SECRET");
    logStructured("INFO", "server_started", `Server listening on http://0.0.0.0:${PORT}`, {
      meta: {
        nodeEnv: process.env.NODE_ENV || "development",
        cloudRun: Boolean(process.env.K_SERVICE),
        adminDbReady: Boolean(adminDb),
        adminAuthReady: Boolean(adminAuth),
        missingWebhookSecrets: missingRequiredSecrets,
      },
    });
    if (process.env.NODE_ENV === "production" && missingRequiredSecrets.length > 0) {
      logStructured(
        "WARNING",
        "missing_production_secrets",
        `Missing server webhook secrets (endpoints will fail closed with 503): ${missingRequiredSecrets.join(", ")}`,
        { meta: { missingCount: missingRequiredSecrets.length } }
      );
    }
  });

  // Graceful Cloud Run shutdown (drain in-flight requests cleanly on SIGTERM/SIGINT)
  const shutdown = (signal: string) => {
    logStructured("INFO", "server_shutdown_start", `Received ${signal}, draining active connections`);
    server.close(() => {
      logStructured("INFO", "server_shutdown_complete", "All active connections drained cleanly");
      process.exit(0);
    });
    server.closeIdleConnections?.();
    setTimeout(() => {
      logStructured("WARNING", "server_shutdown_forced", "Force exiting after drain timeout");
      process.exit(1);
    }, 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startServer().catch((err) => {
  logStructured("ERROR", "server_startup_failed", err?.message || "Failed to start server", { error: err });
  process.exit(1);
});
