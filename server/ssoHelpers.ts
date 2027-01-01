import crypto from "node:crypto";
import type express from "express";
import type { TransactionalDb } from "./transactions";

/**
 * Normalizes a URL/origin string into a strict public HTTPS origin (scheme + host + optional port),
 * blocking localhost/private IPs and placeholders.
 */
export function normalizeHttpsOrigin(rawUrl: unknown): string {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return "";
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return "";
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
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
      return "";
    }
    return parsed.origin;
  } catch {
    return "";
  }
}

export interface SsoOriginInputs {
  bodyTargetOrigin?: unknown;
  headerOrigin?: unknown;
  forwardedProto?: unknown;
  forwardedHost?: unknown;
  hostHeader?: unknown;
  appUrl?: unknown;
}

/**
 * Resolves the verified HTTPS targetOrigin for this Menu Pro instance.
 * Never trusts query params or Referer headers, and never trusts an unverified
 * third-party targetOrigin supplied in request body unless it matches one of the
 * server-configured/observed HTTPS origins (APP_URL, Origin header, or forwarded HTTPS host).
 */
export function resolveVerifiedSsoTargetOrigin(inputs: SsoOriginInputs): string {
  const appUrlOrigin = normalizeHttpsOrigin(inputs.appUrl);
  const headerOrigin = normalizeHttpsOrigin(inputs.headerOrigin);
  const proto = String(inputs.forwardedProto || "").split(",")[0].trim().toLowerCase();
  const rawHost = String(inputs.forwardedHost || inputs.hostHeader || "").split(",")[0].trim();
  const forwardedOrigin =
    proto === "https" && rawHost ? normalizeHttpsOrigin(`https://${rawHost}`) : "";

  const officialOrigin = normalizeHttpsOrigin("https://menu.alaareklam.com");
  const trustedOrigins = [officialOrigin, appUrlOrigin, headerOrigin, forwardedOrigin].filter(Boolean);
  const trustedSet = new Set(trustedOrigins);

  const requestedOrigin = normalizeHttpsOrigin(inputs.bodyTargetOrigin);
  if (requestedOrigin && trustedSet.has(requestedOrigin)) {
    return requestedOrigin;
  }

  return trustedOrigins[0] || "";
}

/**
 * Validates that if the main site returns a targetOrigin/allowedOrigin/expectedOrigin
 * from subsites_registry, it matches the Menu Pro targetOrigin being exchanged.
 */
export function doesVerifyResponseMatchTargetOrigin(
  verifyData: Record<string, any> | null | undefined,
  expectedTargetOrigin: string
): boolean {
  if (!verifyData || typeof verifyData !== "object") return true;
  const rawReturned =
    verifyData.targetOrigin ??
    verifyData.allowedOrigin ??
    verifyData.expectedOrigin ??
    verifyData.subsiteOrigin ??
    verifyData.user?.targetOrigin;

  if (typeof rawReturned !== "string" || !rawReturned.trim()) {
    return true;
  }

  const normalizedReturned = normalizeHttpsOrigin(rawReturned);
  if (!normalizedReturned) return false;
  if (!expectedTargetOrigin) return true;
  return normalizedReturned === expectedTargetOrigin;
}

export function hashSsoCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export class SsoCodeReplayError extends Error {
  public readonly code: string;
  constructor(message: string, code = "SSO_CODE_ALREADY_USED") {
    super(message);
    this.name = "SsoCodeReplayError";
    this.code = code;
  }
}

const SSO_IN_FLIGHT_LEASE_MS = 30_000;

/**
 * Atomically reserves a one-time SSO code hash in Firestore so concurrent or repeat
 * exchange requests for the same code fail closed across all Cloud Run instances.
 */
export async function claimSsoCodeUsage(params: {
  db: TransactionalDb;
  code: string;
  slug?: string;
  targetOrigin?: string;
}): Promise<string> {
  const codeHash = hashSsoCode(params.code);
  const ref = params.db.collection("sso_consumed_codes").doc(codeHash);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  await params.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      const data = snap.data() || {};
      if (data.status === "consumed" || data.status === "rejected") {
        throw new SsoCodeReplayError("رمز الدخول الموحّد تم استخدامه مسبقاً أو لم يعد صالحاً.", "SSO_CODE_ALREADY_USED");
      }
      if (data.status === "in_flight" && Number(data.expiresAtMs || 0) > nowMs) {
        throw new SsoCodeReplayError("جاري التحقق من رمز الدخول الموحّد بالفعل.", "SSO_CODE_IN_FLIGHT");
      }
    }
    tx.set(ref, {
      status: "in_flight",
      ...(params.slug ? { slug: params.slug } : {}),
      ...(params.targetOrigin ? { targetOrigin: params.targetOrigin } : {}),
      createdAt: nowIso,
      expiresAtMs: nowMs + SSO_IN_FLIGHT_LEASE_MS,
    });
  });

  return codeHash;
}

export async function finalizeSsoCodeUsage(
  db: TransactionalDb,
  codeHash: string,
  outcome: "consumed" | "rejected"
): Promise<void> {
  const ref = db.collection("sso_consumed_codes").doc(codeHash);
  const nowIso = new Date().toISOString();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      tx.set(ref, { status: outcome, updatedAt: nowIso });
      return;
    }
    tx.update(ref, {
      status: outcome,
      ...(outcome === "consumed" ? { consumedAt: nowIso } : { rejectedAt: nowIso }),
      updatedAt: nowIso,
    });
  });
}

export async function releaseSsoCodeClaim(db: TransactionalDb, codeHash: string): Promise<void> {
  const ref = db.collection("sso_consumed_codes").doc(codeHash);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists && snap.data()?.status === "in_flight") {
      tx.delete(ref);
    }
  });
}

export interface SsoExchangeDependencies {
  getVerifyUrl: () => string;
  getSyncSecret: () => string;
  getAdminDb: () => TransactionalDb | null;
  createCustomToken: (uid: string, claims: Record<string, any>) => Promise<string>;
  isAdminAuthReady: () => boolean;
  isValidSlug: (value: unknown) => boolean;
  superAdminEmail: string;
  getAppUrl?: () => string | undefined;
  isSafeVerifyUrl?: (rawUrl: unknown) => string | null;
  fetchImpl?: typeof fetch;
  onSsoExchangeLog?: (entry: {
    success: boolean;
    timestamp: string;
    role?: string;
    slug?: string;
    reason?: string;
  }) => void;
  onSsoActivityEvent?: (event: {
    type: "sso_exchange";
    title: string;
    message: string;
    source: "menu_saas";
    success: boolean;
    statusCode?: number;
  }) => void;
}

export function createSsoExchangeHandler(deps: SsoExchangeDependencies) {
  const fetchFn = deps.fetchImpl || fetch;
  const safeUrlValidator = deps.isSafeVerifyUrl || ((raw: unknown) => (normalizeHttpsOrigin(raw) ? String(raw).trim() : null));

  return async function handleSsoExchange(req: express.Request, res: express.Response) {
    let claimedCodeHash: string | null = null;
    const adminDb = deps.getAdminDb();
    try {
      const { code, slug, targetOrigin: rawBodyTargetOrigin } = req.body || {};
      const cleanCode = typeof code === "string" ? code.trim() : "";
      const cleanSlug = typeof slug === "string" ? slug.trim().toLowerCase() : "";
      const targetOrigin = resolveVerifiedSsoTargetOrigin({
        bodyTargetOrigin: rawBodyTargetOrigin,
        headerOrigin: req.headers["origin"],
        forwardedProto: req.headers["x-forwarded-proto"] || req.protocol,
        forwardedHost: req.headers["x-forwarded-host"],
        hostHeader: req.get("host"),
        appUrl: deps.getAppUrl ? deps.getAppUrl() : process.env.APP_URL,
      });

      if (!cleanCode || cleanCode.length < 8 || cleanCode.length > 512) {
        return res.status(400).json({
          success: false,
          error: "رمز الدخول الموحّد (code) غير صالح.",
        });
      }

      if (cleanSlug && !deps.isValidSlug(cleanSlug)) {
        return res.status(400).json({
          success: false,
          error: "معرّف المطعم (slug) غير صالح.",
        });
      }

      const verifyUrlRaw = deps.getVerifyUrl() || "";
      const safeVerifyUrl = safeUrlValidator(verifyUrlRaw);
      const syncSecret = deps.getSyncSecret();

      if (!safeVerifyUrl || !syncSecret) {
        return res.status(503).json({
          success: false,
          error: "بوابة الدخول الموحّد غير مهيأة بعد على الخادم. يرجى ضبط MAIN_SITE_URL و ALAA_SYNC_API_KEY.",
        });
      }

      if (!deps.isAdminAuthReady()) {
        return res.status(503).json({
          success: false,
          error: "خدمة Firebase Admin Auth غير متوفرة حالياً.",
        });
      }

      if (adminDb) {
        try {
          claimedCodeHash = await claimSsoCodeUsage({
            db: adminDb,
            code: cleanCode,
            slug: cleanSlug || undefined,
            targetOrigin: targetOrigin || undefined,
          });
        } catch (replayErr: any) {
          if (replayErr instanceof SsoCodeReplayError) {
            const status = replayErr.code === "SSO_CODE_IN_FLIGHT" ? 409 : 401;
            return res.status(status).json({
              success: false,
              code: replayErr.code,
              error: replayErr.message,
            });
          }
          throw replayErr;
        }
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const verifyRes = await fetchFn(safeVerifyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-sync-api-key": syncSecret,
        },
        body: JSON.stringify({
          code: cleanCode,
          ...(cleanSlug ? { slug: cleanSlug } : {}),
          ...(targetOrigin ? { targetOrigin } : {}),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const verifyData: any = await verifyRes.json().catch(() => ({}));
      const verifiedUser = verifyData?.user && typeof verifyData.user === "object" ? verifyData.user : verifyData;
      const rawUid = typeof verifiedUser?.uid === "string"
        ? verifiedUser.uid.trim()
        : (typeof verifiedUser?.ownerUid === "string" ? verifiedUser.ownerUid.trim() : "");

      const isVerified = verifyData?.valid === true || verifyData?.success === true;
      if (!verifyRes.ok || verifyData?.success === false || !isVerified || !rawUid) {
        if (adminDb && claimedCodeHash) {
          if (verifyRes.status >= 500) {
            await releaseSsoCodeClaim(adminDb, claimedCodeHash).catch(() => {});
          } else {
            await finalizeSsoCodeUsage(adminDb, claimedCodeHash, "rejected").catch(() => {});
          }
          claimedCodeHash = null;
        }
        deps.onSsoExchangeLog?.({
          success: false,
          timestamp: new Date().toISOString(),
          slug: cleanSlug || undefined,
          reason: verifyData?.error || `رفض الموقع الرئيسي رمز SSO (HTTP ${verifyRes.status}).`,
        });
        deps.onSsoActivityEvent?.({
          type: "sso_exchange",
          title: "فشل دخول موحّد (SSO)",
          message: verifyData?.error || `رفض الموقع الرئيسي رمز SSO (HTTP ${verifyRes.status})${cleanSlug ? ` — المطعم: ${cleanSlug}` : ""}.`,
          source: "menu_saas",
          success: false,
          statusCode: verifyRes.status,
        });
        return res.status(verifyRes.status === 403 ? 403 : 401).json({
          success: false,
          error: verifyData?.error || "رمز الدخول الموحّد منتهي الصلاحية أو غير معتمد من الموقع الرئيسي.",
        });
      }

      if (!doesVerifyResponseMatchTargetOrigin(verifyData, targetOrigin)) {
        if (adminDb && claimedCodeHash) {
          await finalizeSsoCodeUsage(adminDb, claimedCodeHash, "rejected").catch(() => {});
          claimedCodeHash = null;
        }
        return res.status(403).json({
          success: false,
          error: "نطاق الموقع الفرعي (targetOrigin) لا يطابق الرمز المصرّح به.",
        });
      }

      const verifiedOwnerUid = typeof verifiedUser?.ownerUid === "string" && verifiedUser.ownerUid.trim()
        ? verifiedUser.ownerUid.trim()
        : rawUid;
      const verifiedEmail = typeof verifiedUser?.email === "string" ? verifiedUser.email.trim().toLowerCase() : "";
      const emailVerified = verifiedUser?.emailVerified === true || verifiedUser?.email_verified === true;
      const verifiedName = typeof verifiedUser?.name === "string" ? verifiedUser.name.trim() : "";
      const verifiedSlug = typeof (verifiedUser?.tenantSlug ?? verifyData?.tenantSlug ?? verifiedUser?.slug) === "string"
        ? String(verifiedUser?.tenantSlug ?? verifyData?.tenantSlug ?? verifiedUser?.slug).trim().toLowerCase()
        : "";

      // Enforce two roles strictly: master (verified superAdminEmail or trusted main-site isMaster) or owner
      const isMaster = (verifiedEmail === deps.superAdminEmail || verifiedUser?.isMaster === true) && emailVerified;
      const resolvedRole = isMaster ? "master" : "owner";

      if (cleanSlug && !isMaster && verifiedSlug && verifiedSlug !== cleanSlug) {
        if (adminDb && claimedCodeHash) {
          await finalizeSsoCodeUsage(adminDb, claimedCodeHash, "rejected").catch(() => {});
          claimedCodeHash = null;
        }
        return res.status(403).json({
          success: false,
          error: "هذا الحساب لا يملك صلاحية الدخول إلى لوحة المطعم المطلوب.",
        });
      }

      let customToken = "";
      try {
        customToken = await deps.createCustomToken(rawUid, {
          ssoSource: "main-site",
          role: resolvedRole,
          isMaster,
          ownerUid: verifiedOwnerUid,
          ...(verifiedSlug ? { tenantSlug: verifiedSlug } : {}),
          ...(targetOrigin ? { targetOrigin } : {}),
        });
      } catch (tokenErr: any) {
        if (adminDb && claimedCodeHash) {
          await releaseSsoCodeClaim(adminDb, claimedCodeHash).catch(() => {});
          claimedCodeHash = null;
        }
        console.error("SSO createCustomToken error:", tokenErr?.message || tokenErr);
        return res.status(503).json({
          success: false,
          error: "تعذر إصدار Firebase Custom Token. تأكد من صلاحية IAM لحساب الخدمة على المشروع.",
        });
      }

      if (adminDb && claimedCodeHash) {
        await finalizeSsoCodeUsage(adminDb, claimedCodeHash, "consumed").catch(() => {});
        claimedCodeHash = null;
      }

      deps.onSsoExchangeLog?.({
        success: true,
        timestamp: new Date().toISOString(),
        role: resolvedRole,
        slug: verifiedSlug || cleanSlug || undefined,
      });
      deps.onSsoActivityEvent?.({
        type: "sso_exchange",
        title: "دخول موحّد ناجح (SSO)",
        message: `الدور: ${resolvedRole}${verifiedSlug || cleanSlug ? ` — المطعم: ${verifiedSlug || cleanSlug}` : ""}`,
        source: "menu_saas",
        success: true,
        statusCode: 200,
      });

      return res.json({
        success: true,
        customToken,
        user: {
          uid: rawUid,
          ownerUid: verifiedOwnerUid,
          email: verifiedEmail,
          emailVerified,
          name: verifiedName || undefined,
          role: resolvedRole,
          isMaster,
          isSuperAdmin: isMaster,
          tenantSlug: verifiedSlug || undefined,
          tenantId: verifiedUser?.tenantId ?? verifyData?.tenantId,
        },
      });
    } catch (err: any) {
      if (adminDb && claimedCodeHash) {
        await releaseSsoCodeClaim(adminDb, claimedCodeHash).catch(() => {});
        claimedCodeHash = null;
      }
      deps.onSsoExchangeLog?.({
        success: false,
        timestamp: new Date().toISOString(),
        reason: err?.message || "تعذر التواصل مع خادم الموقع الرئيسي للتحقق من رمز SSO.",
      });
      deps.onSsoActivityEvent?.({
        type: "sso_exchange",
        title: "تعذر الدخول الموحّد (SSO)",
        message: err?.message || "تعذر التواصل مع خادم الموقع الرئيسي للتحقق من رمز SSO.",
        source: "menu_saas",
        success: false,
      });
      console.error("SSO exchange error:", err?.message || err);
      return res.status(502).json({
        success: false,
        error: "تعذر التواصل مع خادم الموقع الرئيسي للتحقق من رمز الدخول الموحّد.",
      });
    }
  };
}
