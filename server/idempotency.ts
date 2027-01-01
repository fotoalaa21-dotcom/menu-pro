import crypto from "crypto";
import type express from "express";

export const SAFE_IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9._:\-]{8,128}$/;
export const DEFAULT_IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

export function extractIdempotencyKey(req: express.Request, bodyFallback?: unknown): string | null {
  const headerVal = req.headers["idempotency-key"] ?? req.headers["x-idempotency-key"];
  const candidate =
    typeof headerVal === "string"
      ? headerVal.trim()
      : typeof bodyFallback === "string"
        ? bodyFallback.trim()
        : "";
  if (!candidate) return null;
  if (SAFE_IDEMPOTENCY_KEY_RE.test(candidate)) {
    return candidate;
  }
  // Hash non-standard keys cleanly so they remain deterministic & Firestore-ID-safe
  if (candidate.length >= 8 && candidate.length <= 256) {
    return `idem_${crypto.createHash("sha256").update(candidate).digest("hex").slice(0, 40)}`;
  }
  return null;
}

export function buildIdempotencyDocId(scope: string, key: string): string {
  const safeScope = scope.toLowerCase().replace(/[^a-z0-9_\-]/g, "_").slice(0, 40);
  const hash = crypto.createHash("sha256").update(`${safeScope}:${key}`).digest("hex").slice(0, 40);
  return `${safeScope}_${hash}`;
}

export interface IdempotencyRecord<T = unknown> {
  key: string;
  scope: string;
  status: "in_progress" | "completed";
  response?: T;
  createdAtMs: number;
  expiresAtMs: number;
  updatedAt: string;
}

export class IdempotencyConflictError extends Error {
  public readonly code = "IDEMPOTENCY_IN_PROGRESS";
  constructor(message = "العملية قيد التنفيذ بالفعل بنفس مفتاح منع التكرار.") {
    super(message);
    this.name = "IdempotencyConflictError";
  }
}

export interface InMemoryIdempotencyResult<T> {
  duplicate: boolean;
  response?: T;
}

/**
 * In-memory idempotency fallback for isolated tests or when Firestore Admin SDK
 * is temporarily unavailable. Single-instance only; multi-instance Cloud Run
 * deployments should rely on the Firestore transaction helpers in server/transactions.ts.
 */
export class InMemoryIdempotencyStore {
  private readonly store = new Map<string, IdempotencyRecord>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;

  constructor(options: { ttlMs?: number; maxEntries?: number } = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_IDEMPOTENCY_TTL_MS;
    this.maxEntries = options.maxEntries ?? 5000;
  }

  private prune(now: number): void {
    if (this.store.size < this.maxEntries) return;
    for (const [k, v] of this.store.entries()) {
      if (now >= v.expiresAtMs) this.store.delete(k);
    }
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
  }

  get<T = unknown>(scope: string, key: string, now = Date.now()): IdempotencyRecord<T> | null {
    const id = buildIdempotencyDocId(scope, key);
    const entry = this.store.get(id);
    if (!entry) return null;
    if (now >= entry.expiresAtMs) {
      this.store.delete(id);
      return null;
    }
    return entry as IdempotencyRecord<T>;
  }

  claim(scope: string, key: string, now = Date.now()): InMemoryIdempotencyResult<any> {
    this.prune(now);
    const id = buildIdempotencyDocId(scope, key);
    const existing = this.store.get(id);
    if (existing && now < existing.expiresAtMs) {
      if (existing.status === "completed") {
        return { duplicate: true, response: existing.response };
      }
      throw new IdempotencyConflictError();
    }
    this.store.set(id, {
      key,
      scope,
      status: "in_progress",
      createdAtMs: now,
      expiresAtMs: now + this.ttlMs,
      updatedAt: new Date(now).toISOString(),
    });
    return { duplicate: false };
  }

  complete<T>(scope: string, key: string, response: T, now = Date.now()): void {
    const id = buildIdempotencyDocId(scope, key);
    this.store.set(id, {
      key,
      scope,
      status: "completed",
      response,
      createdAtMs: now,
      expiresAtMs: now + this.ttlMs,
      updatedAt: new Date(now).toISOString(),
    });
  }

  release(scope: string, key: string): void {
    const id = buildIdempotencyDocId(scope, key);
    const existing = this.store.get(id);
    if (existing && existing.status === "in_progress") {
      this.store.delete(id);
    }
  }

  clear(): void {
    this.store.clear();
  }
}

export function buildPhoneOrderFingerprint(params: {
  restaurantId: string;
  customerPhone: string;
  items: Array<{ name?: string; qty?: number; quantity?: number; price?: number }>;
  totalAmountTL: number;
  nowMs?: number;
}): string {
  // 2-minute bucket prevents duplicate accidental re-POSTs from telephony retries without an explicit header
  const bucket = Math.floor((params.nowMs ?? Date.now()) / 120_000);
  const itemsKey = params.items
    .map((it) => `${String(it.name || "").trim()}:${Number(it.qty || it.quantity || 1)}:${Number(it.price || 0)}`)
    .sort()
    .join("|");
  const raw = `${params.restaurantId}|${params.customerPhone.replace(/\D/g, "")}|${params.totalAmountTL}|${itemsKey}|${bucket}`;
  return `tel_${crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32)}`;
}
