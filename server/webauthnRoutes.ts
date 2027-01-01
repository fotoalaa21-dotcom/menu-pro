import express from "express";
import crypto from "crypto";
import type { Auth as AdminAuth } from "firebase-admin/auth";
import type { Firestore as AdminFirestore } from "firebase-admin/firestore";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import {
  consumeWebAuthnChallengeTransactional,
  updateWebAuthnCounterTransactional,
  TransactionConflictError,
} from "./transactions";
import { logStructured, logTransactionFailure } from "./logger";

const CREDENTIALS_COLLECTION = "webauthn_credentials";
const CHALLENGES_COLLECTION = "webauthn_challenges";
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_PASSKEYS_PER_USER = 10;
const RP_NAME = "Menu Pro";
const SAFE_CRED_ID_RE = /^[A-Za-z0-9\-_]{16,512}$/;

export interface WebAuthnVerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
}

interface RegisterWebAuthnDeps {
  app: express.Express;
  getAdminDb: () => AdminFirestore | null;
  getAdminAuth: () => AdminAuth | null;
  verifyBearer: (req: express.Request) => Promise<WebAuthnVerifiedUser | null>;
  superAdminEmail: string;
}

interface StoredCredentialDoc {
  credentialId: string;
  uid: string;
  email: string;
  displayName: string;
  publicKey: string; // base64url encoded Uint8Array
  counter: number;
  transports?: string[];
  deviceName: string;
  rpID: string;
  origin: string;
  createdAt: string;
  lastUsedAt?: string;
}

interface StoredChallengeDoc {
  challenge: string;
  type: "register" | "authenticate";
  uid?: string;
  email?: string;
  rpID: string;
  origin: string;
  deviceName?: string;
  expiresAtMs: number;
  createdAt: string;
}

function resolveAllowedRpContext(req: express.Request): { rpID: string; origin: string } | null {
  const forwardedHost = String(req.headers["x-forwarded-host"] || "")
    .split(",")[0]
    .trim();
  const hostHeader = String(req.get("host") || "").trim();
  const requestHost = forwardedHost || hostHeader;

  const allowedHosts = new Set<string>();
  if (requestHost) allowedHosts.add(requestHost.toLowerCase());

  const appUrlEnv = String(process.env.APP_URL || "").trim();
  if (appUrlEnv) {
    try {
      const parsedAppUrl = new URL(appUrlEnv);
      allowedHosts.add(parsedAppUrl.host.toLowerCase());
    } catch {
      // Ignore malformed env URL
    }
  }

  const rawOrigin = String(req.headers.origin || "").trim();
  if (rawOrigin) {
    try {
      const parsedOrigin = new URL(rawOrigin);
      const isHttps = parsedOrigin.protocol === "https:";
      const isLocalHttp =
        parsedOrigin.protocol === "http:" &&
        (parsedOrigin.hostname === "localhost" || parsedOrigin.hostname === "127.0.0.1");

      if (!isHttps && !isLocalHttp) return null;
      if (allowedHosts.size > 0 && !allowedHosts.has(parsedOrigin.host.toLowerCase())) {
        return null;
      }
      return {
        rpID: parsedOrigin.hostname.toLowerCase(),
        origin: parsedOrigin.origin,
      };
    } catch {
      return null;
    }
  }

  // Fallback only when Origin header is absent (same-host call)
  if (!requestHost) return null;
  const protoHeader = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const proto = protoHeader === "http" ? "http" : "https";
  try {
    const parsedFallback = new URL(`${proto}://${requestHost}`);
    const isLocal =
      parsedFallback.hostname === "localhost" || parsedFallback.hostname === "127.0.0.1";
    if (parsedFallback.protocol === "http:" && !isLocal) return null;
    return {
      rpID: parsedFallback.hostname.toLowerCase(),
      origin: parsedFallback.origin,
    };
  } catch {
    return null;
  }
}

function sanitizeDeviceName(raw: unknown): string {
  if (typeof raw !== "string") return "Passkey Device";
  const cleaned = raw.replace(/[\r\n\t<>]/g, " ").trim().slice(0, 80);
  return cleaned || "Passkey Device";
}

function isFirestorePermissionError(err: any): boolean {
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || "").toLowerCase();
  return (
    code === "7" ||
    code === "permission-denied" ||
    msg.includes("permission_denied") ||
    msg.includes("permission denied") ||
    msg.includes("insufficient permissions") ||
    msg.includes("iam")
  );
}

function handleAdminBackendError(res: express.Response, err: any, fallbackMessage: string) {
  if (err instanceof TransactionConflictError) {
    return res.status(err.status).json({
      success: false,
      code: err.code,
      error: err.message,
    });
  }
  logStructured("ERROR", "webauthn_error", fallbackMessage, { error: err });
  if (isFirestorePermissionError(err)) {
    return res.status(503).json({
      success: false,
      code: "ADMIN_IAM_REQUIRED",
      error:
        "تعذر حفظ أو التحقق من بيانات البصمة على الخادم لأن حساب الخدمة لا يملك صلاحية IAM لقاعدة البيانات/المصادقة بعد.",
    });
  }
  return res.status(500).json({
    success: false,
    error: fallbackMessage,
  });
}

function inferDeviceLabelFromUserAgent(uaHeader: string): string {
  const ua = uaHeader.toLowerCase();
  if (ua.includes("iphone")) return "iPhone (Face ID / Touch ID)";
  if (ua.includes("ipad")) return "iPad (Passkey)";
  if (ua.includes("android")) return "Android (بصمة الجهاز)";
  if (ua.includes("macintosh") || ua.includes("mac os")) return "Mac (Touch ID)";
  if (ua.includes("windows")) return "Windows Hello";
  return "مفتاح مرور (Passkey)";
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase().slice(0, 160);
}

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

function fromBase64Url(b64url: string): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(b64url, "base64url");
  const ab = new ArrayBuffer(buf.length);
  const out = new Uint8Array(ab);
  out.set(buf);
  return out;
}

export function registerWebAuthnRoutes({
  app,
  getAdminDb,
  getAdminAuth,
  verifyBearer,
  superAdminEmail,
}: RegisterWebAuthnDeps): void {
  // 1. List registered passkeys for the signed-in user (strictly owner-scoped)
  app.get("/api/auth/webauthn/credentials", async (req, res) => {
    const user = await verifyBearer(req);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "يرجى تسجيل الدخول أولاً لعرض مفاتيح البصمة المرتبطة بحسابك.",
      });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        error: "خدمة قاعدة البيانات غير مهيأة على الخادم حالياً.",
      });
    }

    try {
      const snap = await adminDb
        .collection(CREDENTIALS_COLLECTION)
        .where("uid", "==", user.uid)
        .limit(MAX_PASSKEYS_PER_USER)
        .get();

      const credentials = snap.docs
        .map((d) => {
          const data = d.data() as StoredCredentialDoc;
          return {
            credentialId: data.credentialId || d.id,
            deviceName: data.deviceName || "Passkey",
            rpID: data.rpID || "",
            createdAt: data.createdAt || "",
            lastUsedAt: data.lastUsedAt || null,
          };
        })
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

      return res.json({
        success: true,
        credentials,
      });
    } catch (err) {
      return handleAdminBackendError(res, err, "تعذر قراءة قائمة مفاتيح البصمة من الخادم.");
    }
  });

  // 2. Generate WebAuthn registration options (authenticated user only)
  app.post("/api/auth/webauthn/register/options", async (req, res) => {
    const user = await verifyBearer(req);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "يرجى تسجيل الدخول أولاً لتفعيل الدخول بالبصمة.",
      });
    }

    const rpCtx = resolveAllowedRpContext(req);
    if (!rpCtx) {
      return res.status(403).json({
        success: false,
        error: "نطاق الطلب غير موثوق لتسجيل مفتاح البصمة.",
      });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        error: "خدمة قاعدة البيانات غير مهيأة على الخادم حالياً.",
      });
    }

    try {
      const existingSnap = await adminDb
        .collection(CREDENTIALS_COLLECTION)
        .where("uid", "==", user.uid)
        .limit(MAX_PASSKEYS_PER_USER + 1)
        .get();

      if (existingSnap.size >= MAX_PASSKEYS_PER_USER) {
        return res.status(400).json({
          success: false,
          error: "وصلت إلى الحد الأقصى لمفاتيح البصمة المسجلة (10 أجهزة). احذف جهازاً قديماً أولاً.",
        });
      }

      const excludeCredentials = existingSnap.docs
        .map((d) => d.data() as StoredCredentialDoc)
        .filter((c) => Boolean(c?.credentialId) && SAFE_CRED_ID_RE.test(c.credentialId))
        .map((c) => ({
          id: c.credentialId,
          transports: Array.isArray(c.transports) ? c.transports : undefined,
        }));

      const rawDisplayName =
        typeof req.body?.displayName === "string" && req.body.displayName.trim()
          ? req.body.displayName.trim().slice(0, 100)
          : user.email || "Menu Pro User";

      const userIdBytes = new Uint8Array(
        crypto.createHash("sha256").update(user.uid).digest()
      );

      const options = await generateRegistrationOptions({
        rpName: RP_NAME,
        rpID: rpCtx.rpID,
        userID: userIdBytes,
        userName: user.email || user.uid,
        userDisplayName: rawDisplayName,
        attestationType: "none",
        timeout: 60000,
        excludeCredentials,
        authenticatorSelection: {
          residentKey: "preferred",
          userVerification: "preferred",
          authenticatorAttachment: "platform",
        },
      });

      const challengeId = crypto.randomBytes(24).toString("base64url");
      const deviceName = sanitizeDeviceName(
        req.body?.deviceName || inferDeviceLabelFromUserAgent(String(req.headers["user-agent"] || ""))
      );

      const challengeDoc: StoredChallengeDoc = {
        challenge: options.challenge,
        type: "register",
        uid: user.uid,
        email: user.email,
        rpID: rpCtx.rpID,
        origin: rpCtx.origin,
        deviceName,
        expiresAtMs: Date.now() + CHALLENGE_TTL_MS,
        createdAt: new Date().toISOString(),
      };

      await adminDb.collection(CHALLENGES_COLLECTION).doc(challengeId).set(challengeDoc);

      return res.json({
        success: true,
        challengeId,
        options,
      });
    } catch (err) {
      return handleAdminBackendError(res, err, "تعذر تجهيز تحدي تسجيل البصمة على الخادم.");
    }
  });

  // 3. Verify WebAuthn registration attestation & store public key in Firestore
  app.post("/api/auth/webauthn/register/verify", async (req, res) => {
    const user = await verifyBearer(req);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "انتهت الجلسة. يرجى إعادة تسجيل الدخول والمحاولة مجدداً.",
      });
    }

    const challengeId = typeof req.body?.challengeId === "string" ? req.body.challengeId.trim() : "";
    const response = req.body?.response;
    const requestedDeviceName = req.body?.deviceName;

    if (!challengeId || !/^[A-Za-z0-9\-_]{16,128}$/.test(challengeId) || !response || typeof response !== "object") {
      return res.status(400).json({
        success: false,
        error: "بيانات التحقق من البصمة غير مكتملة أو غير صالحة.",
      });
    }

    const rpCtx = resolveAllowedRpContext(req);
    if (!rpCtx) {
      return res.status(403).json({
        success: false,
        error: "نطاق الطلب غير موثوق.",
      });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        error: "خدمة قاعدة البيانات غير مهيأة على الخادم حالياً.",
      });
    }

    try {
      // Atomic single-use challenge consumption prevents concurrent replay races
      const storedChallenge = await consumeWebAuthnChallengeTransactional<StoredChallengeDoc>(
        adminDb as any,
        CHALLENGES_COLLECTION,
        challengeId
      );
      if (!storedChallenge) {
        return res.status(400).json({
          success: false,
          error: "انتهت صلاحية طلب تفعيل البصمة أو تم استخدامه مسبقاً. يرجى المحاولة مرة أخرى.",
        });
      }

      if (
        storedChallenge.type !== "register" ||
        storedChallenge.uid !== user.uid ||
        storedChallenge.expiresAtMs < Date.now() ||
        storedChallenge.rpID !== rpCtx.rpID ||
        storedChallenge.origin !== rpCtx.origin
      ) {
        return res.status(400).json({
          success: false,
          error: "طلب التفعيل منتهي الصلاحية أو غير مطابق لهذا الحساب أو النطاق.",
        });
      }

      const verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: storedChallenge.challenge,
        expectedOrigin: storedChallenge.origin,
        expectedRPID: storedChallenge.rpID,
        requireUserVerification: false,
      });

      if (!verification.verified || !verification.registrationInfo) {
        return res.status(400).json({
          success: false,
          error: "لم يكتمل التحقق من مفتاح البصمة. يرجى إعادة المحاولة.",
        });
      }

      const { credential } = verification.registrationInfo;
      const credentialId = String(credential.id || "").trim();
      if (!SAFE_CRED_ID_RE.test(credentialId)) {
        return res.status(400).json({
          success: false,
          error: "معرّف مفتاح البصمة غير صالح.",
        });
      }

      const credRef = adminDb.collection(CREDENTIALS_COLLECTION).doc(credentialId);
      const existingCredSnap = await credRef.get();
      if (existingCredSnap.exists) {
        const existingData = existingCredSnap.data() as StoredCredentialDoc;
        if (existingData.uid !== user.uid) {
          return res.status(409).json({
            success: false,
            error: "مفتاح البصمة هذا مرتبط بحساب آخر بالفعل.",
          });
        }
      }

      const deviceName = sanitizeDeviceName(
        requestedDeviceName || storedChallenge.deviceName || inferDeviceLabelFromUserAgent(String(req.headers["user-agent"] || ""))
      );
      const displayName =
        typeof req.body?.displayName === "string" && req.body.displayName.trim()
          ? req.body.displayName.trim().slice(0, 100)
          : user.email || "Menu Pro User";

      const nowIso = new Date().toISOString();
      const docData: StoredCredentialDoc = {
        credentialId,
        uid: user.uid,
        email: user.email,
        displayName,
        publicKey: toBase64Url(credential.publicKey),
        counter: Number(credential.counter || 0),
        transports: Array.isArray(credential.transports)
          ? credential.transports.filter((t): t is string => typeof t === "string").slice(0, 8)
          : [],
        deviceName,
        rpID: storedChallenge.rpID,
        origin: storedChallenge.origin,
        createdAt: nowIso,
      };

      await credRef.set(docData);

      return res.json({
        success: true,
        credential: {
          credentialId: docData.credentialId,
          deviceName: docData.deviceName,
          rpID: docData.rpID,
          createdAt: docData.createdAt,
          email: docData.email,
        },
      });
    } catch (err) {
      return handleAdminBackendError(res, err, "تعذر إتمام تسجيل مفتاح البصمة على الخادم.");
    }
  });

  // 4. Revoke/delete a passkey (strictly owner-scoped)
  app.delete("/api/auth/webauthn/credentials/:credentialId", async (req, res) => {
    const user = await verifyBearer(req);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "يرجى تسجيل الدخول أولاً لإدارة مفاتيح البصمة.",
      });
    }

    const credentialId = String(req.params.credentialId || "").trim();
    if (!SAFE_CRED_ID_RE.test(credentialId)) {
      return res.status(400).json({
        success: false,
        error: "معرّف مفتاح البصمة غير صالح.",
      });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        error: "خدمة قاعدة البيانات غير مهيأة على الخادم حالياً.",
      });
    }

    try {
      const credRef = adminDb.collection(CREDENTIALS_COLLECTION).doc(credentialId);
      const credSnap = await credRef.get();
      if (!credSnap.exists) {
        return res.status(404).json({
          success: false,
          error: "مفتاح البصمة غير موجود.",
        });
      }

      const data = credSnap.data() as StoredCredentialDoc;
      if (data.uid !== user.uid) {
        return res.status(403).json({
          success: false,
          error: "لا تملك صلاحية حذف مفتاح بصمة تابع لحساب آخر.",
        });
      }

      await credRef.delete();

      return res.json({
        success: true,
        credentialId,
      });
    } catch (err) {
      return handleAdminBackendError(res, err, "تعذر حذف مفتاح البصمة من الخادم.");
    }
  });

  // 5. Generate WebAuthn authentication options (public endpoint, rate-limited by /api/auth)
  app.post("/api/auth/webauthn/authenticate/options", async (req, res) => {
    const rpCtx = resolveAllowedRpContext(req);
    if (!rpCtx) {
      return res.status(403).json({
        success: false,
        error: "نطاق الطلب غير موثوق لتسجيل الدخول بالبصمة.",
      });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        error: "خدمة قاعدة البيانات غير مهيأة على الخادم حالياً.",
      });
    }

    const email = normalizeEmail(req.body?.email);

    try {
      let allowCredentials: { id: string; transports?: string[] }[] | undefined;

      if (email) {
        const snap = await adminDb
          .collection(CREDENTIALS_COLLECTION)
          .where("email", "==", email)
          .limit(MAX_PASSKEYS_PER_USER)
          .get();

        const matching = snap.docs
          .map((d) => d.data() as StoredCredentialDoc)
          .filter((c) => Boolean(c?.credentialId) && SAFE_CRED_ID_RE.test(c.credentialId) && c.rpID === rpCtx.rpID);

        if (matching.length === 0) {
          return res.status(404).json({
            success: false,
            code: "PASSKEY_NOT_FOUND",
            error: "لا يوجد مفتاح بصمة مرتبط بهذا الحساب على هذا النطاق. سجّل الدخول أولاً وفعّل البصمة من الإعدادات.",
          });
        }

        allowCredentials = matching.map((c) => ({
          id: c.credentialId,
          transports: Array.isArray(c.transports) ? c.transports : undefined,
        }));
      }

      const options = await generateAuthenticationOptions({
        rpID: rpCtx.rpID,
        timeout: 60000,
        userVerification: "preferred",
        ...(allowCredentials ? { allowCredentials } : {}),
      });

      const challengeId = crypto.randomBytes(24).toString("base64url");
      const challengeDoc: StoredChallengeDoc = {
        challenge: options.challenge,
        type: "authenticate",
        ...(email ? { email } : {}),
        rpID: rpCtx.rpID,
        origin: rpCtx.origin,
        expiresAtMs: Date.now() + CHALLENGE_TTL_MS,
        createdAt: new Date().toISOString(),
      };

      await adminDb.collection(CHALLENGES_COLLECTION).doc(challengeId).set(challengeDoc);

      return res.json({
        success: true,
        challengeId,
        options,
      });
    } catch (err) {
      return handleAdminBackendError(res, err, "تعذر تجهيز تحدي التحقق من البصمة.");
    }
  });

  // 6. Verify WebAuthn assertion & mint a Firebase Custom Token for signInWithCustomToken()
  app.post("/api/auth/webauthn/authenticate/verify", async (req, res) => {
    const challengeId = typeof req.body?.challengeId === "string" ? req.body.challengeId.trim() : "";
    const response = req.body?.response;

    if (!challengeId || !/^[A-Za-z0-9\-_]{16,128}$/.test(challengeId) || !response || typeof response !== "object") {
      return res.status(400).json({
        success: false,
        error: "بيانات التحقق من البصمة غير صالحة.",
      });
    }

    const credentialId = typeof response.id === "string" ? response.id.trim() : "";
    if (!SAFE_CRED_ID_RE.test(credentialId)) {
      return res.status(400).json({
        success: false,
        error: "معرّف مفتاح البصمة غير صالح.",
      });
    }

    const rpCtx = resolveAllowedRpContext(req);
    if (!rpCtx) {
      return res.status(403).json({
        success: false,
        error: "نطاق الطلب غير موثوق.",
      });
    }

    const adminDb = getAdminDb();
    const adminAuth = getAdminAuth();
    if (!adminDb || !adminAuth) {
      return res.status(503).json({
        success: false,
        error: "خدمات المصادقة غير مهيأة على الخادم حالياً.",
      });
    }

    try {
      // Atomic single-use challenge consumption prevents concurrent replay attacks
      const storedChallenge = await consumeWebAuthnChallengeTransactional<StoredChallengeDoc>(
        adminDb as any,
        CHALLENGES_COLLECTION,
        challengeId
      );
      if (!storedChallenge) {
        return res.status(400).json({
          success: false,
          error: "انتهت صلاحية جلسة البصمة أو تم استخدامها مسبقاً. يرجى المحاولة مجدداً.",
        });
      }

      if (
        storedChallenge.type !== "authenticate" ||
        storedChallenge.expiresAtMs < Date.now() ||
        storedChallenge.rpID !== rpCtx.rpID ||
        storedChallenge.origin !== rpCtx.origin
      ) {
        return res.status(400).json({
          success: false,
          error: "انتهت صلاحية طلب البصمة أو لا يطابق هذا النطاق.",
        });
      }

      const credRef = adminDb.collection(CREDENTIALS_COLLECTION).doc(credentialId);
      const credSnap = await credRef.get();
      if (!credSnap.exists) {
        return res.status(404).json({
          success: false,
          code: "PASSKEY_NOT_FOUND",
          error: "مفتاح البصمة غير مسجل أو تم إلغاؤه من إعدادات الحساب.",
        });
      }

      const storedCred = credSnap.data() as StoredCredentialDoc;
      if (storedChallenge.email && storedCred.email !== storedChallenge.email) {
        return res.status(403).json({
          success: false,
          error: "مفتاح البصمة المستخدم لا يطابق البريد المحدد.",
        });
      }

      const verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: storedChallenge.challenge,
        expectedOrigin: storedChallenge.origin,
        expectedRPID: storedChallenge.rpID,
        credential: {
          id: storedCred.credentialId,
          publicKey: fromBase64Url(storedCred.publicKey),
          counter: Number(storedCred.counter || 0),
          transports: Array.isArray(storedCred.transports)
            ? (storedCred.transports as any[])
            : undefined,
        },
        requireUserVerification: false,
      });

      if (!verification.verified) {
        return res.status(401).json({
          success: false,
          error: "فشل التحقق التشفيري من البصمة.",
        });
      }

      // Transactionally verify & advance signature counter against concurrent clone/replay races
      try {
        await updateWebAuthnCounterTransactional(
          adminDb as any,
          CREDENTIALS_COLLECTION,
          credentialId,
          Number(verification.authenticationInfo.newCounter),
          Number(storedCred.counter || 0),
          new Date().toISOString()
        );
      } catch (txErr) {
        logTransactionFailure("webauthn_counter_update", txErr, req, { credentialIdPrefix: credentialId.slice(0, 8) });
        throw txErr;
      }

      // Double-check live Firebase Auth user before minting token
      let fbEmail = storedCred.email;
      let fbEmailVerified = false;
      let fbDisplayName = storedCred.displayName;
      try {
        const userRecord = await adminAuth.getUser(storedCred.uid);
        if (userRecord.disabled) {
          return res.status(403).json({
            success: false,
            error: "هذا الحساب معطّل حالياً.",
          });
        }
        fbEmail = (userRecord.email || storedCred.email || "").toLowerCase().trim();
        fbEmailVerified = userRecord.emailVerified === true;
        fbDisplayName = userRecord.displayName || storedCred.displayName || fbEmail;
      } catch (lookupErr: any) {
        if (lookupErr?.code === "auth/user-not-found") {
          return res.status(404).json({
            success: false,
            error: "الحساب المرتبط بهذا المفتاح لم يعد موجوداً.",
          });
        }
        throw lookupErr;
      }

      const isMaster = fbEmail === superAdminEmail.toLowerCase() && fbEmailVerified;
      const customToken = await adminAuth.createCustomToken(storedCred.uid, {
        webauthn: true,
        role: isMaster ? "master" : "owner",
        isMaster,
      });

      return res.json({
        success: true,
        customToken,
        user: {
          uid: storedCred.uid,
          email: fbEmail,
          emailVerified: fbEmailVerified,
          displayName: fbDisplayName,
          isMaster,
        },
      });
    } catch (err) {
      return handleAdminBackendError(res, err, "تعذر إتمام التحقق من البصمة على الخادم.");
    }
  });
}
