import type express from "express";

export interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
}

export function getClientIp(req: express.Request): string {
  if (req.ip) {
    return req.ip.toString().slice(0, 64);
  }
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    const parts = fwd.split(",").map(p => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1].slice(0, 64);
    }
  }
  return (req.socket?.remoteAddress || "unknown").toString().slice(0, 64);
}

export class FixedWindowRateLimiter {
  private readonly buckets = new Map<string, RateLimitBucket>();
  private readonly maxEntries: number;
  private readonly windowMs: number;

  constructor(options: { windowMs?: number; maxEntries?: number } = {}) {
    this.windowMs = options.windowMs ?? 60_000;
    this.maxEntries = options.maxEntries ?? 4000;
  }

  private prune(now: number): void {
    if (this.buckets.size < this.maxEntries) return;
    for (const [k, v] of this.buckets.entries()) {
      if (now >= v.resetAt) {
        this.buckets.delete(k);
      }
    }
    if (this.buckets.size >= this.maxEntries) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey) this.buckets.delete(oldestKey);
    }
  }

  check(key: string, limit: number, now = Date.now()): RateLimitResult {
    this.prune(now);
    const safeKey = String(key || "unknown").slice(0, 180);
    const entry = this.buckets.get(safeKey);
    if (!entry || now >= entry.resetAt) {
      this.buckets.set(safeKey, { count: 1, resetAt: now + this.windowMs });
      return {
        allowed: true,
        limit,
        remaining: Math.max(0, limit - 1),
        retryAfterSec: 0,
      };
    }

    if (entry.count >= limit) {
      return {
        allowed: false,
        limit,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }

    entry.count += 1;
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - entry.count),
      retryAfterSec: 0,
    };
  }

  getSize(): number {
    return this.buckets.size;
  }

  clear(): void {
    this.buckets.clear();
  }
}

export const RATE_LIMITS = {
  GENERAL_PER_MIN: 120,
  GEMINI_PER_MIN: 30,
  AUTH_IP_PER_MIN: 20,
  AUTH_VERIFY_PER_MIN: 12,
  PHONE_ORDER_IP_PER_MIN: 15,
  PHONE_ORDER_CALLER_PER_MIN: 6,
  WEBHOOK_IP_PER_MIN: 30,
  TENANT_EVENT_PER_MIN: 15,
} as const;

export function applyRateLimitHeaders(res: express.Response, result: RateLimitResult): void {
  res.setHeader("X-RateLimit-Limit", String(result.limit));
  res.setHeader("X-RateLimit-Remaining", String(result.remaining));
  if (!result.allowed) {
    res.setHeader("Retry-After", String(result.retryAfterSec));
  }
}

export function createRateLimitMiddleware(
  limiter: FixedWindowRateLimiter,
  options: {
    limit: number;
    keyFn?: (req: express.Request) => string;
    skip?: (req: express.Request) => boolean;
    errorMessage?: string;
    scope: string;
  }
): express.RequestHandler {
  return (req, res, next) => {
    if (options.skip && options.skip(req)) {
      return next();
    }
    const rawKey = options.keyFn ? options.keyFn(req) : getClientIp(req);
    const result = limiter.check(`${options.scope}:${rawKey}`, options.limit);
    applyRateLimitHeaders(res, result);
    if (!result.allowed) {
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: result.retryAfterSec,
        error: options.errorMessage || "تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار والمحاولة مجدداً.",
      });
    }
    return next();
  };
}
