import crypto from "crypto";
import type express from "express";
import { FixedWindowRateLimiter, applyRateLimitHeaders, getClientIp } from "./rateLimiter";

export interface DecodedTenantAuthClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
  pinAuth?: boolean;
  staffAuth?: boolean;
  restaurantId?: string;
  tenantSlug?: string;
  role?: string;
  staffRole?: string;
  ssoVerified?: boolean;
}

export interface TenantPinStaffRecord {
  id?: string | number;
  name?: string;
  username?: string;
  role?: string;
  pin?: string;
  password?: string;
  passwordHash?: string;
  active?: boolean;
}

export interface TenantPinLookupRecord {
  slug: string;
  isDisabled?: boolean;
  candidatePins: string[];
  staffUsers: TenantPinStaffRecord[];
}

export interface TenantOwnerLookupRecord {
  exists: boolean;
  ownerUid?: string | null;
  ownerEmail?: string | null;
}

export interface TenantAuthResult {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  mode?: "server_secret" | "super_admin" | "pin_manager" | "owner";
  effectiveSlug?: string | null;
  user?: DecodedTenantAuthClaims;
}

const SLUG_REGEX = /^[a-z0-9._-]{1,128}$/;

export function normalizeTenantSlug(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim()
    .toLowerCase();
  if (!cleaned || !SLUG_REGEX.test(cleaned)) return null;
  return cleaned;
}

export function extractRequestedTenantSlug(req: express.Request): string | null {
  const fromBody =
    (req.body && typeof req.body === "object"
      ? req.body.tenantSlug ?? req.body.slug
      : undefined);
  const fromHeader = req.headers["x-tenant-slug"];
  const raw =
    typeof fromBody === "string" && fromBody.trim()
      ? fromBody
      : typeof fromHeader === "string" && fromHeader.trim()
        ? fromHeader
        : undefined;
  return normalizeTenantSlug(raw);
}

/**
 * Constant-time PIN/passcode comparison using SHA-256 digests so differing lengths
 * never leak timing information.
 */
export function safeComparePin(provided: unknown, expected: unknown): boolean {
  if (typeof provided !== "string" || typeof expected !== "string") return false;
  const a = provided.trim();
  const b = expected.trim();
  if (!a || !b) return false;
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

interface LockoutEntry {
  failures: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

export class PinAttemptTracker {
  private readonly entries = new Map<string, LockoutEntry>();
  private readonly maxFailures: number;
  private readonly lockoutMs: number;
  private readonly resetIdleMs: number;
  private readonly maxEntries: number;

  constructor(options: {
    maxFailures?: number;
    lockoutMs?: number;
    resetIdleMs?: number;
    maxEntries?: number;
  } = {}) {
    this.maxFailures = options.maxFailures ?? 5;
    this.lockoutMs = options.lockoutMs ?? 15 * 60_000;
    this.resetIdleMs = options.resetIdleMs ?? 15 * 60_000;
    this.maxEntries = options.maxEntries ?? 4000;
  }

  private prune(now: number): void {
    if (this.entries.size < this.maxEntries) return;
    for (const [k, v] of this.entries.entries()) {
      if (now >= v.lockedUntil && now - v.lastAttemptAt >= this.resetIdleMs) {
        this.entries.delete(k);
      }
    }
    if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey) this.entries.delete(oldestKey);
    }
  }

  checkLocked(key: string, now = Date.now()): { locked: boolean; retryAfterSec: number } {
    const entry = this.entries.get(key);
    if (!entry) return { locked: false, retryAfterSec: 0 };
    if (entry.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
      };
    }
    if (now - entry.lastAttemptAt >= this.resetIdleMs) {
      this.entries.delete(key);
    }
    return { locked: false, retryAfterSec: 0 };
  }

  recordFailure(key: string, now = Date.now()): { locked: boolean; retryAfterSec: number } {
    this.prune(now);
    const existing = this.entries.get(key);
    const baseFailures =
      existing && now - existing.lastAttemptAt < this.resetIdleMs && existing.lockedUntil <= now
        ? existing.failures
        : 0;
    const failures = baseFailures + 1;
    if (failures >= this.maxFailures) {
      const lockedUntil = now + this.lockoutMs;
      this.entries.set(key, { failures, lockedUntil, lastAttemptAt: now });
      return {
        locked: true,
        retryAfterSec: Math.max(1, Math.ceil(this.lockoutMs / 1000)),
      };
    }
    this.entries.set(key, { failures, lockedUntil: 0, lastAttemptAt: now });
    return { locked: false, retryAfterSec: 0 };
  }

  clear(key: string): void {
    this.entries.delete(key);
  }
}

export interface PinLoginHandlerDeps {
  isAdminAuthReady: () => boolean;
  createCustomToken: (uid: string, claims: Record<string, any>) => Promise<string>;
  lookupTenantPinRecord: (slug: string) => Promise<TenantPinLookupRecord | null>;
  ipRateLimiter?: FixedWindowRateLimiter;
  pairRateLimiter?: FixedWindowRateLimiter;
  attemptTracker?: PinAttemptTracker;
  onLog?: (severity: "INFO" | "WARNING" | "ERROR", event: string, message: string, meta?: Record<string, any>) => void;
}

export function createPinLoginHandler(deps: PinLoginHandlerDeps): express.RequestHandler {
  const ipLimiter = deps.ipRateLimiter ?? new FixedWindowRateLimiter({ windowMs: 5 * 60_000 });
  const pairLimiter = deps.pairRateLimiter ?? new FixedWindowRateLimiter({ windowMs: 5 * 60_000 });
  const tracker = deps.attemptTracker ?? new PinAttemptTracker({ maxFailures: 5, lockoutMs: 15 * 60_000 });

  return async (req: express.Request, res: express.Response) => {
    const ip = getClientIp(req);
    const ipResult = ipLimiter.check(`pin_ip:${ip}`, 25);
    applyRateLimitHeaders(res, ipResult);
    if (!ipResult.allowed) {
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: ipResult.retryAfterSec,
        error: "تم تجاوز الحد المسموح لمحاولات الدخول. يرجى الانتظار قليلاً والمحاولة مجدداً.",
      });
    }

    const cleanSlug = normalizeTenantSlug(req.body?.slug ?? req.body?.tenantSlug);
    const rawPin = typeof req.body?.pin === "string" || typeof req.body?.pin === "number"
      ? String(req.body.pin).trim()
      : "";

    if (!cleanSlug || !rawPin || rawPin.length > 64) {
      return res.status(400).json({
        success: false,
        code: "INVALID_REQUEST",
        error: "يرجى تحديد المطعم وإدخال رمز الدخول بشكل صحيح.",
      });
    }

    const pairKey = `${ip}:${cleanSlug}`;
    const lockState = tracker.checkLocked(pairKey);
    if (lockState.locked) {
      res.setHeader("Retry-After", String(lockState.retryAfterSec));
      return res.status(429).json({
        success: false,
        code: "PIN_LOCKED",
        retryAfterSec: lockState.retryAfterSec,
        error: "تم إيقاف محاولات الدخول مؤقتاً لكثرة المحاولات الخاطئة. يرجى المحاولة لاحقاً.",
      });
    }

    const pairResult = pairLimiter.check(`pin_pair:${pairKey}`, 8);
    if (!pairResult.allowed) {
      res.setHeader("Retry-After", String(pairResult.retryAfterSec));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: pairResult.retryAfterSec,
        error: "تم تجاوز الحد المسموح لمحاولات رمز الدخول لهذا المطعم. يرجى الانتظار قليلاً.",
      });
    }

    if (!deps.isAdminAuthReady()) {
      return res.status(503).json({
        success: false,
        code: "AUTH_SERVICE_UNAVAILABLE",
        error: "خدمة توثيق الدخول غير متاحة مؤقتاً. يرجى المحاولة لاحقاً.",
      });
    }

    try {
      const record = await deps.lookupTenantPinRecord(cleanSlug);
      if (!record) {
        tracker.recordFailure(pairKey);
        return res.status(401).json({
          success: false,
          code: "INVALID_PIN",
          error: "رمز الدخول غير صحيح، حاول مرة أخرى",
        });
      }

      if (record.isDisabled) {
        return res.status(403).json({
          success: false,
          code: "TENANT_DISABLED",
          error: "لوحة تحكم هذا المطعم موقوفة حالياً. يرجى التواصل مع الإدارة.",
        });
      }

      const managerMatched = record.candidatePins.some((candidate) => safeComparePin(rawPin, candidate));
      let matchedRole: "manager" | "staff" | null = managerMatched ? "manager" : null;
      let matchedStaff: TenantPinStaffRecord | null = null;

      if (!matchedRole) {
        for (const staff of record.staffUsers) {
          if (staff?.active === false) continue;
          let pinHit = false;
          if (typeof staff?.passwordHash === "string" && staff.passwordHash.startsWith("scrypt$")) {
            const parts = staff.passwordHash.split("$");
            if (parts.length === 3 && parts[1] && parts[2]) {
              try {
                const expectedBuf = Buffer.from(parts[2], "hex");
                const derivedBuf = crypto.scryptSync(rawPin, parts[1], 64);
                pinHit = derivedBuf.length === expectedBuf.length && crypto.timingSafeEqual(derivedBuf, expectedBuf);
              } catch {
                pinHit = false;
              }
            }
          }
          if (!pinHit) {
            pinHit =
              Boolean(staff?.pin && safeComparePin(rawPin, String(staff.pin))) ||
              Boolean(staff?.password && safeComparePin(rawPin, String(staff.password)));
          }
          if (pinHit) {
            matchedStaff = staff;
            matchedRole = staff.role === "admin" ? "manager" : "staff";
            break;
          }
        }
      }

      if (!matchedRole) {
        const failLock = tracker.recordFailure(pairKey);
        deps.onLog?.("WARNING", "pin_login_failed", "Failed PIN login attempt", {
          slug: cleanSlug,
          locked: failLock.locked,
        });
        if (failLock.locked) {
          res.setHeader("Retry-After", String(failLock.retryAfterSec));
          return res.status(429).json({
            success: false,
            code: "PIN_LOCKED",
            retryAfterSec: failLock.retryAfterSec,
            error: "تم إيقاف محاولات الدخول مؤقتاً لكثرة المحاولات الخاطئة. يرجى المحاولة لاحقاً.",
          });
        }
        return res.status(401).json({
          success: false,
          code: "INVALID_PIN",
          error: "رمز الدخول غير صحيح، حاول مرة أخرى",
        });
      }

      tracker.clear(pairKey);

      const safeStaffSuffix = matchedStaff?.id
        ? String(matchedStaff.id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "member"
        : "";
      const scopedUid = matchedStaff
        ? `pin:${cleanSlug}:staff:${safeStaffSuffix}`
        : `pin:${cleanSlug}:manager`;

      const claims: Record<string, any> = {
        pinAuth: true,
        tenantSlug: cleanSlug,
        role: matchedRole,
      };
      if (matchedStaff?.role) {
        claims.staffRole = String(matchedStaff.role).slice(0, 32);
      }

      const customToken = await deps.createCustomToken(scopedUid, claims);
      deps.onLog?.("INFO", "pin_login_succeeded", "Issued scoped pinAuth custom token", {
        slug: cleanSlug,
        role: matchedRole,
      });

      return res.json({
        success: true,
        customToken,
        tenantSlug: cleanSlug,
        role: matchedRole,
        ...(matchedStaff?.name ? { staffName: String(matchedStaff.name).slice(0, 80) } : {}),
        ...(matchedStaff?.username ? { staffUsername: String(matchedStaff.username).slice(0, 80) } : {}),
      });
    } catch (err: any) {
      deps.onLog?.("ERROR", "pin_login_error", err?.message || "PIN login failed", { slug: cleanSlug });
      return res.status(500).json({
        success: false,
        code: "PIN_LOGIN_ERROR",
        error: "تعذر إتمام التحقق من رمز الدخول حالياً. يرجى المحاولة لاحقاً.",
      });
    }
  };
}

export interface AuthorizeTenantOrAdminDeps {
  hasValidServerSecret: (req: express.Request) => boolean;
  verifyIdToken: (req: express.Request) => Promise<DecodedTenantAuthClaims | null>;
  lookupTenantOwner: (slug: string) => Promise<TenantOwnerLookupRecord>;
}

/**
 * Authorization guard for tenant-facing AI endpoints.
 * Accepts:
 * 1. Valid server-to-server secret
 * 2. Verified Super Admin Firebase ID token
 * 3. Scoped `pinAuth` manager token matching the requested tenantSlug
 * 4. Verified owner Firebase ID token matching the target tenant's ownerUid or email
 */
export async function authorizeTenantOrAdminRequest(
  req: express.Request,
  deps: AuthorizeTenantOrAdminDeps
): Promise<TenantAuthResult> {
  if (deps.hasValidServerSecret(req)) {
    return {
      ok: true,
      status: 200,
      mode: "server_secret",
      effectiveSlug: extractRequestedTenantSlug(req),
    };
  }

  const user = await deps.verifyIdToken(req);
  if (!user) {
    return {
      ok: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error: "انتهت جلسة الدخول أو لم يتم تسجيل الدخول. يرجى إعادة إدخال رمز PIN أو تسجيل الدخول مجدداً.",
    };
  }

  const requestedSlug = extractRequestedTenantSlug(req);

  if (user.isSuperAdmin) {
    return {
      ok: true,
      status: 200,
      mode: "super_admin",
      effectiveSlug: requestedSlug,
      user,
    };
  }

  if (user.pinAuth === true || user.staffAuth === true) {
    const claimSlug = normalizeTenantSlug(user.tenantSlug);
    if (!claimSlug && !user.restaurantId) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN_TENANT_MISMATCH",
        error: "جلسة الدخول لا ترتبط بمطعم صالح. يرجى إعادة تسجيل الدخول.",
      };
    }
    if (requestedSlug && claimSlug && requestedSlug !== claimSlug) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN_TENANT_MISMATCH",
        error: "غير مصرح لك باستخدام أدوات الذكاء الاصطناعي لمطعم آخر.",
      };
    }
    const role = (user.role || "").toLowerCase();
    if (role !== "manager" && role !== "admin") {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN_INSUFFICIENT_ROLE",
        error: "هذه الأداة الذكية متاحة لمدير المطعم فقط.",
      };
    }
    return {
      ok: true,
      status: 200,
      mode: "pin_manager",
      effectiveSlug: claimSlug || requestedSlug,
      user,
    };
  }

  // Standard Firebase Auth user (Google / Email / SSO / WebAuthn)
  if (!user.emailVerified && !user.ssoVerified) {
    return {
      ok: false,
      status: 403,
      code: "EMAIL_NOT_VERIFIED",
      error: "يرجى توثيق بريدك الإلكتروني أولاً لاستخدام أدوات الذكاء الاصطناعي.",
    };
  }

  if (requestedSlug) {
    const ownerRecord = await deps.lookupTenantOwner(requestedSlug);
    if (ownerRecord.exists && (ownerRecord.ownerUid || ownerRecord.ownerEmail)) {
      const uidMatch = Boolean(ownerRecord.ownerUid && user.uid === ownerRecord.ownerUid);
      const emailMatch = Boolean(
        ownerRecord.ownerEmail &&
        user.email &&
        user.email.toLowerCase().trim() === ownerRecord.ownerEmail.toLowerCase().trim()
      );
      if (!uidMatch && !emailMatch) {
        return {
          ok: false,
          status: 403,
          code: "FORBIDDEN_TENANT_MISMATCH",
          error: "هذا الحساب لا يملك صلاحية استخدام أدوات الذكاء الاصطناعي لهذا المطعم.",
        };
      }
    }
  }

  return {
    ok: true,
    status: 200,
    mode: "owner",
    effectiveSlug: requestedSlug,
    user,
  };
}
