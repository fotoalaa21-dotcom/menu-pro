import crypto from "crypto";
import type express from "express";

export type LogSeverity = "DEBUG" | "INFO" | "WARNING" | "ERROR" | "CRITICAL";

export interface StructuredLogEntry {
  timestamp: string;
  severity: LogSeverity;
  event: string;
  requestId?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  errorCode?: string;
  message: string;
  meta?: Record<string, unknown>;
}

const SENSITIVE_KEY_PATTERNS = [
  /password/i,
  /passwd/i,
  /secret/i,
  /token/i,
  /authorization/i,
  /cookie/i,
  /api[-_]?key/i,
  /pin$/i,
  /screenspin/i,
  /private[-_]?key/i,
  /credit[-_]?card/i,
  /cvv/i,
  /iban/i,
  /transcript/i,
  /recordingurl/i,
  /customtoken/i,
  /idtoken/i,
];

const EMAIL_KEY_PATTERNS = [/email/i];
const PHONE_KEY_PATTERNS = [/phone/i, /whatsapp/i, /caller/i, /mobile/i];
const ADDRESS_KEY_PATTERNS = [/address/i];

function maskEmail(raw: string): string {
  const trimmed = raw.trim();
  const at = trimmed.indexOf("@");
  if (at <= 0) return "[REDACTED_EMAIL]";
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const safeLocal = local.length <= 2 ? `${local[0] || "*"}*` : `${local.slice(0, 2)}***`;
  return `${safeLocal}@${domain}`;
}

function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 4) return "[REDACTED_PHONE]";
  return `***${digits.slice(-4)}`;
}

function redactInlineSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/sk-[0-9A-Za-z\-_]{16,}/g, "[REDACTED_API_KEY]")
    .replace(/([a-zA-Z0-9._%+-]{1,64})@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, (_m, l, d) => {
      const safeLocal = l.length <= 2 ? `${l[0] || "*"}*` : `${l.slice(0, 2)}***`;
      return `${safeLocal}@${d}`;
    });
}

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return redactInlineSecrets(value).slice(0, 500);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      code: (value as any)?.code ? String((value as any).code) : undefined,
      message: redactInlineSecrets(value.message || "").slice(0, 300),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => redactSensitiveData(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERNS.some((re) => re.test(k))) {
        out[k] = "[REDACTED]";
      } else if (typeof v === "string" && EMAIL_KEY_PATTERNS.some((re) => re.test(k))) {
        out[k] = maskEmail(v);
      } else if (typeof v === "string" && PHONE_KEY_PATTERNS.some((re) => re.test(k))) {
        out[k] = maskPhone(v);
      } else if (typeof v === "string" && ADDRESS_KEY_PATTERNS.some((re) => re.test(k))) {
        out[k] = "[REDACTED_ADDRESS]";
      } else {
        out[k] = redactSensitiveData(v, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export function generateRequestId(): string {
  return `req_${crypto.randomBytes(8).toString("hex")}`;
}

export function attachRequestId(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const incoming = String(req.headers["x-request-id"] || "").trim();
  const safeId = /^[A-Za-z0-9\-_]{8,64}$/.test(incoming) ? incoming : generateRequestId();
  (req as any).requestId = safeId;
  res.setHeader("X-Request-Id", safeId);
  next();
}

export function getRequestId(req?: express.Request): string | undefined {
  return req ? (req as any).requestId : undefined;
}

export function extractErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "UNKNOWN_ERROR";
  const anyErr = err as any;
  if (anyErr.code !== undefined && anyErr.code !== null && String(anyErr.code).trim()) {
    return String(anyErr.code).slice(0, 64);
  }
  if (anyErr.status !== undefined && String(anyErr.status).trim()) {
    return `HTTP_${String(anyErr.status).slice(0, 16)}`;
  }
  if (anyErr.name && String(anyErr.name) !== "Error") {
    return String(anyErr.name).slice(0, 64);
  }
  return "INTERNAL_ERROR";
}

export function logStructured(
  severity: LogSeverity,
  event: string,
  message: string,
  context: {
    req?: express.Request;
    requestId?: string;
    route?: string;
    method?: string;
    statusCode?: number;
    errorCode?: string;
    error?: unknown;
    meta?: Record<string, unknown>;
  } = {}
): StructuredLogEntry {
  const entry: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    severity,
    event,
    requestId: context.requestId || getRequestId(context.req),
    route: context.route || context.req?.originalUrl?.split("?")[0] || context.req?.path,
    method: context.method || context.req?.method,
    statusCode: context.statusCode,
    errorCode: context.errorCode || (context.error ? extractErrorCode(context.error) : undefined),
    message: redactInlineSecrets(message).slice(0, 400),
    meta: context.meta ? (redactSensitiveData(context.meta) as Record<string, unknown>) : undefined,
  };

  // Emit single-line JSON for Cloud Run / Cloud Logging structured ingestion
  const serialized = JSON.stringify(entry);
  if (severity === "ERROR" || severity === "CRITICAL") {
    console.error(serialized);
  } else if (severity === "WARNING") {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
  return entry;
}

export function logFirestoreFailure(
  operation: string,
  path: string,
  err: unknown,
  req?: express.Request,
  extraMeta?: Record<string, unknown>
): StructuredLogEntry {
  return logStructured("ERROR", "firestore_failure", `Firestore ${operation} failed on ${path}`, {
    req,
    errorCode: extractErrorCode(err),
    error: err,
    meta: {
      operation,
      path,
      ...extraMeta,
    },
  });
}

export function logOrderFailure(
  stage: string,
  err: unknown,
  req?: express.Request,
  extraMeta?: Record<string, unknown>
): StructuredLogEntry {
  return logStructured("ERROR", "order_error", `Order operation failed at stage '${stage}'`, {
    req,
    errorCode: extractErrorCode(err),
    error: err,
    meta: {
      stage,
      ...extraMeta,
    },
  });
}

export function logTransactionFailure(
  txName: string,
  err: unknown,
  req?: express.Request,
  extraMeta?: Record<string, unknown>
): StructuredLogEntry {
  return logStructured("ERROR", "transaction_failure", `Transaction '${txName}' failed`, {
    req,
    errorCode: extractErrorCode(err),
    error: err,
    meta: {
      txName,
      ...extraMeta,
    },
  });
}
