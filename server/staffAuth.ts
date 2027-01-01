import crypto from "crypto";
import type express from "express";
import { FixedWindowRateLimiter, applyRateLimitHeaders, getClientIp } from "./rateLimiter";
import { PinAttemptTracker, normalizeTenantSlug, safeComparePin } from "./pinAuth";

const SCRYPT_PREFIX = "scrypt$";
const SCRYPT_KEYLEN = 64;
const VALID_STAFF_ROLES = new Set(["admin", "cashier", "kitchen", "waiter", "delivery"]);

export interface StaffAuthRecord {
  id: string;
  name: string;
  username: string;
  role: string;
  active?: boolean;
  allowedViews?: string[];
  restaurantId?: string;
  tenantSlug?: string;
  ownerUid?: string | null;
  passwordHash?: string;
  password?: string;
  pin?: string;
}

export interface StaffRestaurantContext {
  exists: boolean;
  restaurantId: string;
  tenantSlug: string;
  ownerUid?: string | null;
  isDisabled?: boolean;
}

export function hashStaffPassword(plainPassword: string): string {
  const normalized = typeof plainPassword === "string" ? plainPassword.trim() : "";
  if (!normalized) {
    throw new Error("EMPTY_PASSWORD_FORBIDDEN");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(normalized, salt, SCRYPT_KEYLEN).toString("hex");
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function verifyStaffPassword(plainPassword: string, storedHash: string): boolean {
  const normalized = typeof plainPassword === "string" ? plainPassword.trim() : "";
  const stored = typeof storedHash === "string" ? storedHash.trim() : "";
  if (!normalized || !stored || !stored.startsWith(SCRYPT_PREFIX)) {
    return false;
  }
  const parts = stored.split("$");
  if (parts.length !== 3 || !parts[1] || !parts[2]) {
    return false;
  }
  const salt = parts[1];
  const expectedBuf = Buffer.from(parts[2], "hex");
  if (expectedBuf.length !== SCRYPT_KEYLEN) {
    return false;
  }
  try {
    const derivedBuf = crypto.scryptSync(normalized, salt, SCRYPT_KEYLEN);
    return derivedBuf.length === expectedBuf.length && crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function normalizeStaffRole(rawRole: unknown): string {
  const candidate = typeof rawRole === "string" ? rawRole.trim().toLowerCase() : "";
  return VALID_STAFF_ROLES.has(candidate) ? candidate : "cashier";
}

export function defaultAllowedViewsForRole(role: string): string[] {
  switch (role) {
    case "admin":
      return ["admin", "pos", "kds", "waiter", "delivery", "queue", "qr-menu"];
    case "cashier":
      return ["pos", "qr-menu"];
    case "waiter":
      return ["waiter", "qr-menu"];
    case "kitchen":
      return ["kds"];
    case "delivery":
      return ["delivery"];
    default:
      return ["pos"];
  }
}

export interface StaffLoginHandlerDeps {
  isAdminReady: () => boolean;
  createCustomToken: (uid: string, claims: Record<string, any>) => Promise<string>;
  lookupRestaurantContext: (params: {
    restaurantId?: string;
    slug?: string;
  }) => Promise<StaffRestaurantContext | null>;
  lookupStaffUsers: (ctx: StaffRestaurantContext) => Promise<StaffAuthRecord[]>;
  upgradeLegacyPasswordHash?: (staff: StaffAuthRecord, passwordHash: string, ctx: StaffRestaurantContext) => Promise<void>;
  ipRateLimiter?: FixedWindowRateLimiter;
  pairRateLimiter?: FixedWindowRateLimiter;
  attemptTracker?: PinAttemptTracker;
  onLog?: (
    severity: "INFO" | "WARNING" | "ERROR",
    event: string,
    message: string,
    meta?: Record<string, any>
  ) => void;
}

export function createStaffLoginHandler(deps: StaffLoginHandlerDeps): express.RequestHandler {
  const ipLimiter = deps.ipRateLimiter ?? new FixedWindowRateLimiter({ windowMs: 5 * 60_000 });
  const pairLimiter = deps.pairRateLimiter ?? new FixedWindowRateLimiter({ windowMs: 5 * 60_000 });
  const tracker = deps.attemptTracker ?? new PinAttemptTracker({ maxFailures: 5, lockoutMs: 15 * 60_000 });

  return async (req: express.Request, res: express.Response) => {
    const ip = getClientIp(req);
    const ipResult = ipLimiter.check(`staff_ip:${ip}`, 25);
    applyRateLimitHeaders(res, ipResult);
    if (!ipResult.allowed) {
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: ipResult.retryAfterSec,
        error: "تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى الانتظار قليلاً والمحاولة مجدداً.",
      });
    }

    const rawUsername = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";
    const rawPassword = typeof req.body?.password === "string" ? req.body.password.trim() : "";
    const rawSlug = normalizeTenantSlug(req.body?.slug ?? req.body?.tenantSlug) ?? undefined;
    const rawRestaurantId =
      typeof req.body?.restaurantId === "string" || typeof req.body?.restaurantId === "number"
        ? String(req.body.restaurantId).trim()
        : undefined;

    if (!rawUsername || rawUsername.length > 80 || !rawPassword || rawPassword.length > 128) {
      return res.status(400).json({
        success: false,
        code: "EMPTY_CREDENTIALS",
        error: "يرجى إدخال اسم المستخدم وكلمة المرور (كلمة المرور الفارغة غير مسموحة).",
      });
    }

    if (!rawSlug && !rawRestaurantId) {
      return res.status(400).json({
        success: false,
        code: "MISSING_RESTAURANT_SCOPE",
        error: "يرجى تحديد المطعم لتسجيل دخول الموظف.",
      });
    }

    const scopeKey = rawSlug || rawRestaurantId || "unknown";
    const pairKey = `${ip}:${scopeKey}:${rawUsername}`;
    const lockState = tracker.checkLocked(pairKey);
    if (lockState.locked) {
      res.setHeader("Retry-After", String(lockState.retryAfterSec));
      return res.status(429).json({
        success: false,
        code: "STAFF_LOGIN_LOCKED",
        retryAfterSec: lockState.retryAfterSec,
        error: "تم إيقاف محاولات الدخول مؤقتاً لكثرة المحاولات الخاطئة. يرجى المحاولة لاحقاً.",
      });
    }

    const pairResult = pairLimiter.check(`staff_pair:${pairKey}`, 8);
    if (!pairResult.allowed) {
      res.setHeader("Retry-After", String(pairResult.retryAfterSec));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: pairResult.retryAfterSec,
        error: "تم تجاوز الحد المسموح لمحاولات الدخول لهذا الحساب. يرجى الانتظار قليلاً.",
      });
    }

    if (!deps.isAdminReady()) {
      return res.status(503).json({
        success: false,
        code: "ADMIN_DB_REQUIRED",
        error: "خدمة توثيق الموظفين عبر الخادم غير متاحة حالياً.",
      });
    }

    try {
      const restaurantCtx = await deps.lookupRestaurantContext({
        restaurantId: rawRestaurantId,
        slug: rawSlug,
      });

      if (!restaurantCtx || !restaurantCtx.exists) {
        tracker.recordFailure(pairKey);
        return res.status(401).json({
          success: false,
          code: "INVALID_CREDENTIALS",
          error: "اسم المستخدم أو كلمة المرور غير صحيحة.",
        });
      }

      if (restaurantCtx.isDisabled) {
        return res.status(403).json({
          success: false,
          code: "TENANT_DISABLED",
          error: "لوحة تحكم هذا المطعم موقوفة حالياً. يرجى التواصل مع الإدارة.",
        });
      }

      const staffList = await deps.lookupStaffUsers(restaurantCtx);
      const matched = staffList.find(
        (s) => s && typeof s.username === "string" && s.username.trim().toLowerCase() === rawUsername
      );

      if (!matched) {
        const failLock = tracker.recordFailure(pairKey);
        deps.onLog?.("WARNING", "staff_login_unknown_user", "Staff login failed (user not found)", {
          restaurantId: restaurantCtx.restaurantId,
          username: rawUsername,
          locked: failLock.locked,
        });
        return res.status(401).json({
          success: false,
          code: "INVALID_CREDENTIALS",
          error: "اسم المستخدم أو كلمة المرور غير صحيحة.",
        });
      }

      if (matched.active === false) {
        return res.status(403).json({
          success: false,
          code: "STAFF_DISABLED",
          error: "تم إيقاف حساب هذا الموظف مؤقتاً. يرجى مراجعة المدير.",
        });
      }

      let authenticated = false;
      let needsHashUpgrade = false;

      if (typeof matched.passwordHash === "string" && matched.passwordHash.trim()) {
        authenticated = verifyStaffPassword(rawPassword, matched.passwordHash);
      } else {
        const legacySecret =
          (typeof matched.password === "string" && matched.password.trim()) ||
          (typeof matched.pin === "string" && matched.pin.trim()) ||
          "";
        if (legacySecret) {
          authenticated = safeComparePin(rawPassword, legacySecret);
          if (authenticated) {
            needsHashUpgrade = true;
          }
        }
      }

      if (!authenticated) {
        const failLock = tracker.recordFailure(pairKey);
        deps.onLog?.("WARNING", "staff_login_bad_password", "Staff login failed (invalid password)", {
          restaurantId: restaurantCtx.restaurantId,
          staffId: matched.id,
          locked: failLock.locked,
        });
        if (failLock.locked) {
          res.setHeader("Retry-After", String(failLock.retryAfterSec));
          return res.status(429).json({
            success: false,
            code: "STAFF_LOGIN_LOCKED",
            retryAfterSec: failLock.retryAfterSec,
            error: "تم إيقاف محاولات الدخول مؤقتاً لكثرة المحاولات الخاطئة. يرجى المحاولة لاحقاً.",
          });
        }
        return res.status(401).json({
          success: false,
          code: "INVALID_CREDENTIALS",
          error: "اسم المستخدم أو كلمة المرور غير صحيحة.",
        });
      }

      tracker.clear(pairKey);

      if (needsHashUpgrade && deps.upgradeLegacyPasswordHash) {
        const upgradedHash = hashStaffPassword(rawPassword);
        void deps.upgradeLegacyPasswordHash(matched, upgradedHash, restaurantCtx).catch(() => {});
      }

      const staffRole = normalizeStaffRole(matched.role);
      const safeStaffSuffix =
        String(matched.id || rawUsername)
          .replace(/[^a-zA-Z0-9_-]/g, "")
          .slice(0, 40) || "member";
      const safeRestSuffix =
        String(restaurantCtx.restaurantId || restaurantCtx.tenantSlug || "default")
          .replace(/[^a-zA-Z0-9_-]/g, "")
          .slice(0, 40) || "default";
      const customUid = `staff:${safeRestSuffix}:${safeStaffSuffix}`;

      const claims: Record<string, any> = {
        role: staffRole,
        staffRole,
        restaurantId: restaurantCtx.restaurantId,
        tenantSlug: restaurantCtx.tenantSlug,
        ...(restaurantCtx.ownerUid ? { ownerUid: restaurantCtx.ownerUid } : {}),
        staffAuth: true,
        ...(staffRole === "admin" ? { pinAuth: true } : {}),
      };

      const customToken = await deps.createCustomToken(customUid, claims);
      deps.onLog?.("INFO", "staff_login_succeeded", "Issued scoped scrypt-verified staff custom token", {
        restaurantId: restaurantCtx.restaurantId,
        role: staffRole,
      });

      const allowedViews =
        Array.isArray(matched.allowedViews) && matched.allowedViews.length > 0
          ? matched.allowedViews
          : defaultAllowedViewsForRole(staffRole);

      return res.status(200).json({
        success: true,
        customToken,
        role: staffRole,
        restaurantId: restaurantCtx.restaurantId,
        tenantSlug: restaurantCtx.tenantSlug,
        staff: {
          id: matched.id,
          name: matched.name,
          username: matched.username,
          role: staffRole,
          active: true,
          allowedViews,
          restaurantId: restaurantCtx.restaurantId,
        },
      });
    } catch (err: any) {
      deps.onLog?.("ERROR", "staff_login_error", err?.message || "Staff login error", {
        scopeKey,
        username: rawUsername,
      });
      return res.status(500).json({
        success: false,
        code: "STAFF_LOGIN_ERROR",
        error: "حدث خطأ أثناء التحقق من بيانات الموظف. يرجى المحاولة لاحقاً.",
      });
    }
  };
}
