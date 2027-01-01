import crypto from "crypto";
import type express from "express";
import { FixedWindowRateLimiter, applyRateLimitHeaders, getClientIp } from "./rateLimiter";
import { extractIdempotencyKey, IdempotencyConflictError } from "./idempotency";
import { createOrderWithCounterAndIdempotency, TransactionConflictError } from "./transactions";

export interface PublicRestaurantContext {
  exists: boolean;
  restaurantId: string;
  slug: string;
  ownerUid?: string | null;
  isDisabled?: boolean;
  siteSettings?: Record<string, any> | null;
  inlineMenuItems?: any[];
}

export interface DbMenuCatalogEntry {
  id?: string | number;
  name: string;
  price: number;
  category?: string;
  status?: string;
  isAvailable?: boolean;
}

export interface ResolvedOrderLineItem {
  name: string;
  qty: number;
  price: number;
  category?: string;
  station?: "kitchen" | "grill" | "beverage" | "dessert";
  notes?: string;
  modifiers?: string[];
}

export function inferStationFromMenu(category?: string, name?: string): "kitchen" | "grill" | "beverage" | "dessert" {
  const text = `${category || ""} ${name || ""}`.toLowerCase();
  if (
    text.includes("مشروب") ||
    text.includes("عصير") ||
    text.includes("بارد") ||
    text.includes("قهوة") ||
    text.includes("شاي") ||
    text.includes("بيبسي") ||
    text.includes("كولا") ||
    text.includes("ماء") ||
    text.includes("beverage") ||
    text.includes("drink") ||
    text.includes("coffee") ||
    text.includes("tea")
  ) {
    return "beverage";
  }
  if (
    text.includes("حلو") ||
    text.includes("كيك") ||
    text.includes("آيس") ||
    text.includes("سلط") ||
    text.includes("مقبل") ||
    text.includes("dessert") ||
    text.includes("salad") ||
    text.includes("appetizer")
  ) {
    return "dessert";
  }
  if (
    text.includes("شوا") ||
    text.includes("لحم") ||
    text.includes("برجر") ||
    text.includes("ستيك") ||
    text.includes("كباب") ||
    text.includes("دجاج") ||
    text.includes("مشوي") ||
    text.includes("grill") ||
    text.includes("burger")
  ) {
    return "grill";
  }
  return "kitchen";
}

export function calculateAuthoritativeOrderTotal(
  subtotal: number,
  isDelivery: boolean,
  siteSettings?: Record<string, any> | null
): number {
  const isTaxActive =
    siteSettings?.enableTax !== false && siteSettings?.enableTaxCalculation !== false;
  const rawRate = Number(siteSettings?.taxPercentage ?? siteSettings?.taxRate ?? 15);
  const taxRate = !isTaxActive || !Number.isFinite(rawRate) || rawRate <= 0
    ? 0
    : rawRate > 1
      ? rawRate / 100
      : rawRate;
  const tax = Math.max(0, subtotal) * taxRate;
  const rawDelivery = Number(siteSettings?.deliveryFee ?? siteSettings?.deliveryCost ?? 0);
  const deliveryFee =
    isDelivery && siteSettings?.enableDeliveryFee === true && Number.isFinite(rawDelivery) && rawDelivery > 0
      ? rawDelivery
      : 0;
  return Math.round((Math.max(0, subtotal) + tax + deliveryFee) * 100) / 100;
}

export function sanitizeWaiterTableDocId(restaurantId: string, table: string): string {
  const safeRest = String(restaurantId || "1").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "1";
  const asciiDigits = String(table || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  const tablePart = asciiDigits
    ? `table_${asciiDigits}`
    : `table_${Array.from(String(table || "")).reduce((acc, ch) => ((acc * 31 + ch.charCodeAt(0)) >>> 0), 7)}`;
  return `${safeRest}__${tablePart}`.slice(0, 128);
}

export function matchCatalogItemAndPrice(
  catalog: DbMenuCatalogEntry[],
  requestedItems: any[]
): { ok: true; items: ResolvedOrderLineItem[]; subtotal: number } | { ok: false; code: string; error: string } {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0 || requestedItems.length > 100) {
    return {
      ok: false,
      code: "INVALID_ITEMS",
      error: "يجب أن يحتوي الطلب على صنف واحد على الأقل وبحد أقصى 100 صنف.",
    };
  }

  const byId = new Map<string, DbMenuCatalogEntry>();
  const byName = new Map<string, DbMenuCatalogEntry>();
  for (const entry of catalog) {
    if (!entry || typeof entry.name !== "string") continue;
    if (entry.id !== undefined && entry.id !== null) {
      byId.set(String(entry.id).trim(), entry);
    }
    const cleanName = entry.name.trim().toLowerCase();
    if (cleanName && !byName.has(cleanName)) {
      byName.set(cleanName, entry);
    }
  }

  const resolved: ResolvedOrderLineItem[] = [];
  let subtotal = 0;

  for (const rawItem of requestedItems) {
    if (!rawItem || typeof rawItem !== "object") {
      return { ok: false, code: "INVALID_ITEM_FORMAT", error: "بيانات أحد الأصناف غير صالحة." };
    }
    const qty = Number(rawItem.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      return { ok: false, code: "INVALID_QUANTITY", error: "الكمية المطلوبة غير صالحة." };
    }

    const reqId = rawItem.itemId ?? rawItem.id;
    const reqName = typeof rawItem.name === "string" ? rawItem.name.trim() : "";

    let dbMatch: DbMenuCatalogEntry | undefined;
    if (reqId !== undefined && reqId !== null && String(reqId).trim() !== "") {
      dbMatch = byId.get(String(reqId).trim());
    }
    if (!dbMatch && reqName) {
      dbMatch = byName.get(reqName.toLowerCase());
    }

    if (!dbMatch) {
      return {
        ok: false,
        code: "ITEM_NOT_IN_MENU",
        error: `الصنف (${reqName || reqId || "غير معروف"}) غير موجود في قائمة هذا المطعم.`,
      };
    }

    if (dbMatch.status === "out_of_stock" || dbMatch.isAvailable === false) {
      return {
        ok: false,
        code: "ITEM_UNAVAILABLE",
        error: `الصنف (${dbMatch.name}) غير متاح حالياً في المطبخ.`,
      };
    }

    const unitPrice = Number(dbMatch.price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 100000) {
      return {
        ok: false,
        code: "INVALID_DB_PRICE",
        error: `تعذر التحقق من سعر الصنف (${dbMatch.name}) في قاعدة البيانات.`,
      };
    }

    subtotal += unitPrice * qty;

    const cleanNotes = typeof rawItem.notes === "string" ? rawItem.notes.trim().slice(0, 200) : undefined;
    const cleanModifiers = Array.isArray(rawItem.modifiers)
      ? rawItem.modifiers
          .filter((m: any) => typeof m === "string" && m.trim())
          .map((m: string) => m.trim().slice(0, 60))
          .slice(0, 10)
      : undefined;

    resolved.push({
      name: dbMatch.name.slice(0, 120),
      qty,
      price: unitPrice,
      ...(dbMatch.category ? { category: String(dbMatch.category).slice(0, 80) } : {}),
      station: inferStationFromMenu(dbMatch.category, dbMatch.name),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(cleanModifiers && cleanModifiers.length > 0 ? { modifiers: cleanModifiers } : {}),
    });
  }

  return {
    ok: true,
    items: resolved,
    subtotal: Math.round(subtotal * 100) / 100,
  };
}

export interface PublicOrderDeps {
  getAdminDb: () => any;
  resolveRestaurantContext: (params: {
    restaurantId?: string;
    slug?: string;
  }) => Promise<PublicRestaurantContext | null>;
  loadMenuCatalog: (ctx: PublicRestaurantContext) => Promise<DbMenuCatalogEntry[]>;
  verifyOptionalCustomerUid?: (req: express.Request) => Promise<string | null>;
  ipRateLimiter?: FixedWindowRateLimiter;
  onLog?: (
    severity: "INFO" | "WARNING" | "ERROR",
    event: string,
    message: string,
    meta?: Record<string, any>
  ) => void;
}

export function createPublicOrderHandler(deps: PublicOrderDeps): express.RequestHandler {
  const ipLimiter = deps.ipRateLimiter ?? new FixedWindowRateLimiter({ windowMs: 5 * 60_000 });

  return async (req: express.Request, res: express.Response) => {
    const ip = getClientIp(req);
    const rateRes = ipLimiter.check(`pub_order:${ip}`, 20);
    applyRateLimitHeaders(res, rateRes);
    if (!rateRes.allowed) {
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: rateRes.retryAfterSec,
        error: "تم تجاوز الحد المسموح للطلبات المتتالية. يرجى الانتظار قليلاً والمحاولة مجدداً.",
      });
    }

    const adminDb = deps.getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        code: "ADMIN_DB_REQUIRED",
        error: "خدمة الطلبات السحابية غير متاحة حالياً.",
      });
    }

    const rawRestaurantId =
      req.body?.restaurantId !== undefined && req.body?.restaurantId !== null
        ? String(req.body.restaurantId).trim()
        : undefined;
    const rawSlug = typeof req.body?.slug === "string" ? req.body.slug.trim().toLowerCase() : undefined;

    if (!rawRestaurantId && !rawSlug) {
      return res.status(400).json({
        success: false,
        code: "MISSING_RESTAURANT_SCOPE",
        error: "يرجى تحديد المطعم قبل إرسال الطلب.",
      });
    }

    try {
      const ctx = await deps.resolveRestaurantContext({
        restaurantId: rawRestaurantId,
        slug: rawSlug,
      });

      if (!ctx || !ctx.exists) {
        return res.status(404).json({
          success: false,
          code: "RESTAURANT_NOT_FOUND",
          error: "المطعم المطلوب غير موجود.",
        });
      }

      if (ctx.isDisabled) {
        return res.status(403).json({
          success: false,
          code: "TENANT_DISABLED",
          error: "استقبال الطلبات متوقف حالياً لهذا المطعم.",
        });
      }

      const catalog = await deps.loadMenuCatalog(ctx);
      const pricing = matchCatalogItemAndPrice(catalog, req.body?.items);
      if (pricing.ok === false) {
        return res.status(400).json({
          success: false,
          code: pricing.code,
          error: pricing.error,
        });
      }

      const rawType = typeof req.body?.orderType === "string" ? req.body.orderType.trim() : typeof req.body?.type === "string" ? req.body.type.trim() : "صالة";
      const canonicalType: "صالة" | "سفري" | "توصيل" =
        rawType === "توصيل" || rawType === "delivery"
          ? "توصيل"
          : rawType === "سفري" || rawType === "takeaway" || rawType === "takeout"
            ? "سفري"
            : "صالة";
      const isDelivery = canonicalType === "توصيل";

      const authoritativeTotal = calculateAuthoritativeOrderTotal(
        pricing.subtotal,
        isDelivery,
        ctx.siteSettings
      );

      const safeStatus = req.body?.status === "pending" ? "pending" : "preparing";
      const cleanTable = typeof req.body?.table === "string" && req.body.table.trim()
        ? req.body.table.trim().slice(0, 60)
        : "طلب منيو QR";
      const cleanNotes = typeof req.body?.notes === "string" ? req.body.notes.trim().slice(0, 500) : "";
      const cleanCustomerName = typeof req.body?.customerName === "string" ? req.body.customerName.trim().slice(0, 120) : undefined;
      const cleanCustomerPhone = typeof req.body?.customerPhone === "string" ? req.body.customerPhone.trim().slice(0, 40) : undefined;
      const cleanDeliveryAddress = typeof req.body?.deliveryAddress === "string"
        ? req.body.deliveryAddress.trim().slice(0, 300)
        : typeof req.body?.customerAddress === "string"
          ? req.body.customerAddress.trim().slice(0, 300)
          : undefined;
      const customerUid = deps.verifyOptionalCustomerUid
        ? await deps.verifyOptionalCustomerUid(req).catch(() => null)
        : null;

      const nowIso = new Date().toISOString();
      const timeStr = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

      const rawIdem = extractIdempotencyKey(req, req.body?.idempotencyKey);
      const idempotencyKey =
        rawIdem ||
        `pub_${ctx.restaurantId}_${crypto
          .createHash("sha256")
          .update(
            JSON.stringify({
              restaurantId: ctx.restaurantId,
              table: cleanTable,
              items: pricing.items.map((i) => ({ name: i.name, qty: i.qty })),
              bucket: Math.floor(Date.now() / 60_000),
            })
          )
          .digest("hex")
          .slice(0, 24)}`;

      const baseOrderRecord: Record<string, any> = {
        restaurantId: ctx.restaurantId,
        ...(ctx.ownerUid ? { ownerUid: ctx.ownerUid } : {}),
        ...(customerUid ? { userId: customerUid } : {}),
        table: cleanTable,
        items: pricing.items,
        total: authoritativeTotal,
        totalAmountTL: authoritativeTotal,
        status: safeStatus,
        type: canonicalType,
        orderType: canonicalType,
        time: timeStr,
        notes: cleanNotes,
        ...(cleanCustomerName ? { customerName: cleanCustomerName } : {}),
        ...(cleanCustomerPhone ? { customerPhone: cleanCustomerPhone } : {}),
        ...(cleanDeliveryAddress ? { deliveryAddress: cleanDeliveryAddress } : {}),
        isWhatsAppOrder: Boolean(req.body?.isWhatsAppOrder),
        orderSource:
          req.body?.orderSource === "whatsapp" || req.body?.orderSource === "online_link"
            ? req.body.orderSource
            : "qr_table",
        idempotencyKey,
        statusVersion: 1,
        updatedAt: nowIso,
      };

      const txResult = await createOrderWithCounterAndIdempotency({
        db: adminDb,
        tenantKey: ctx.restaurantId,
        idempotencyKey,
        orderPrefix: "ORD-QR",
        buildOrder: (allocatedId, orderNumber) => ({
          ...baseOrderRecord,
          id: allocatedId,
          orderNumber,
        }),
      });

      deps.onLog?.("INFO", "public_order_created", "Guest order created via authoritative server endpoint", {
        restaurantId: ctx.restaurantId,
        orderId: txResult.orderId,
        duplicate: txResult.duplicate,
        total: authoritativeTotal,
      });

      return res.status(txResult.duplicate ? 200 : 201).json({
        success: true,
        duplicate: txResult.duplicate,
        orderId: txResult.orderId,
        order: txResult.order,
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
      deps.onLog?.("ERROR", "public_order_error", error?.message || "Failed to create guest order");
      return res.status(500).json({
        success: false,
        code: "ORDER_CREATE_FAILED",
        error: "تعذر إرسال الطلب إلى الخادم حالياً.",
      });
    }
  };
}

export function createPublicWaiterCallHandler(deps: {
  getAdminDb: () => any;
  resolveRestaurantContext: (params: {
    restaurantId?: string;
    slug?: string;
  }) => Promise<PublicRestaurantContext | null>;
  ipRateLimiter?: FixedWindowRateLimiter;
}): express.RequestHandler {
  const ipLimiter = deps.ipRateLimiter ?? new FixedWindowRateLimiter({ windowMs: 5 * 60_000 });

  return async (req: express.Request, res: express.Response) => {
    const ip = getClientIp(req);
    const rateRes = ipLimiter.check(`pub_waiter:${ip}`, 25);
    applyRateLimitHeaders(res, rateRes);
    if (!rateRes.allowed) {
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: rateRes.retryAfterSec,
        error: "تم تجاوز الحد المسموح لنداءات النادل. يرجى الانتظار قليلاً.",
      });
    }

    const adminDb = deps.getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        code: "ADMIN_DB_REQUIRED",
        error: "خدمة نداء النادل السحابية غير متاحة حالياً.",
      });
    }

    const rawRestaurantId =
      req.body?.restaurantId !== undefined && req.body?.restaurantId !== null
        ? String(req.body.restaurantId).trim()
        : undefined;
    const rawSlug = typeof req.body?.slug === "string" ? req.body.slug.trim().toLowerCase() : undefined;
    const table = typeof req.body?.table === "string" ? req.body.table.trim().slice(0, 60) : "";
    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 200)
        : "طلب مساعدة / نداء عام";
    const time =
      typeof req.body?.time === "string" && req.body.time.trim()
        ? req.body.time.trim().slice(0, 60)
        : new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

    if ((!rawRestaurantId && !rawSlug) || !table) {
      return res.status(400).json({
        success: false,
        code: "INVALID_REQUEST",
        error: "يرجى تحديد المطعم ورقم الطاولة.",
      });
    }

    try {
      const ctx = await deps.resolveRestaurantContext({
        restaurantId: rawRestaurantId,
        slug: rawSlug,
      });

      if (!ctx || !ctx.exists) {
        return res.status(404).json({
          success: false,
          code: "RESTAURANT_NOT_FOUND",
          error: "المطعم المطلوب غير موجود.",
        });
      }

      if (ctx.isDisabled) {
        return res.status(403).json({
          success: false,
          code: "TENANT_DISABLED",
          error: "هذه الخدمة متوقفة حالياً لهذا المطعم.",
        });
      }

      const callId = sanitizeWaiterTableDocId(ctx.restaurantId, table);
      const callRecord = {
        id: callId,
        restaurantId: ctx.restaurantId,
        ...(ctx.ownerUid ? { ownerUid: ctx.ownerUid } : {}),
        table,
        time,
        reason,
        updatedAt: new Date().toISOString(),
      };

      await adminDb.collection("waiter_calls").doc(callId).set(callRecord, { merge: true });
      return res.status(201).json({
        success: true,
        callId,
        waiterCall: callRecord,
      });
    } catch {
      return res.status(500).json({
        success: false,
        code: "WAITER_CALL_FAILED",
        error: "تعذر إرسال نداء النادل حالياً.",
      });
    }
  };
}

export function createPublicBookingHandler(deps: {
  getAdminDb: () => any;
  resolveRestaurantContext: (params: {
    restaurantId?: string;
    slug?: string;
  }) => Promise<PublicRestaurantContext | null>;
  verifyOptionalCustomerUid?: (req: express.Request) => Promise<string | null>;
  ipRateLimiter?: FixedWindowRateLimiter;
}): express.RequestHandler {
  const ipLimiter = deps.ipRateLimiter ?? new FixedWindowRateLimiter({ windowMs: 5 * 60_000 });

  return async (req: express.Request, res: express.Response) => {
    const ip = getClientIp(req);
    const rateRes = ipLimiter.check(`pub_booking:${ip}`, 15);
    applyRateLimitHeaders(res, rateRes);
    if (!rateRes.allowed) {
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        retryAfterSec: rateRes.retryAfterSec,
        error: "تم تجاوز الحد المسموح لطلبات الحجز. يرجى الانتظار قليلاً.",
      });
    }

    const adminDb = deps.getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        code: "ADMIN_DB_REQUIRED",
        error: "خدمة الحجوزات السحابية غير متاحة حالياً.",
      });
    }

    const rawRestaurantId =
      req.body?.restaurantId !== undefined && req.body?.restaurantId !== null
        ? String(req.body.restaurantId).trim()
        : undefined;
    const rawSlug = typeof req.body?.slug === "string" ? req.body.slug.trim().toLowerCase() : undefined;
    const customerName = typeof req.body?.customerName === "string" ? req.body.customerName.trim().slice(0, 120) : "";
    const customerPhone = typeof req.body?.customerPhone === "string" ? req.body.customerPhone.trim().slice(0, 40) : "";
    const date = typeof req.body?.date === "string" ? req.body.date.trim().slice(0, 40) : "";
    const time = typeof req.body?.time === "string" ? req.body.time.trim().slice(0, 40) : "";
    const rawGuests = req.body?.guestCount !== undefined ? Number(req.body.guestCount) : undefined;
    const guestCount =
      rawGuests !== undefined && Number.isFinite(rawGuests) && rawGuests >= 1 && rawGuests <= 100
        ? Math.floor(rawGuests)
        : undefined;
    const service = typeof req.body?.service === "string" ? req.body.service.trim().slice(0, 120) : undefined;
    const notes = typeof req.body?.notes === "string" ? req.body.notes.trim().slice(0, 400) : undefined;

    if ((!rawRestaurantId && !rawSlug) || !customerName || !customerPhone || !date || !time) {
      return res.status(400).json({
        success: false,
        code: "INVALID_BOOKING_REQUEST",
        error: "يرجى إدخال اسم العميل والهاتف والتاريخ والوقت.",
      });
    }

    try {
      const ctx = await deps.resolveRestaurantContext({
        restaurantId: rawRestaurantId,
        slug: rawSlug,
      });

      if (!ctx || !ctx.exists) {
        return res.status(404).json({
          success: false,
          code: "RESTAURANT_NOT_FOUND",
          error: "المطعم المطلوب غير موجود.",
        });
      }

      if (ctx.isDisabled) {
        return res.status(403).json({
          success: false,
          code: "TENANT_DISABLED",
          error: "استقبال الحجوزات متوقف حالياً لهذا المطعم.",
        });
      }

      const customerUid = deps.verifyOptionalCustomerUid
        ? await deps.verifyOptionalCustomerUid(req).catch(() => null)
        : null;

      const bookingId = `bk_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
      const bookingRecord = {
        id: bookingId,
        restaurantId: ctx.restaurantId,
        ...(ctx.ownerUid ? { ownerUid: ctx.ownerUid } : {}),
        ...(customerUid ? { userId: customerUid } : {}),
        customerName,
        customerPhone,
        date,
        time,
        ...(guestCount !== undefined ? { guestCount } : {}),
        ...(service ? { service } : {}),
        ...(notes ? { notes } : {}),
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      await adminDb.collection("bookings").doc(bookingId).set(bookingRecord);
      return res.status(201).json({
        success: true,
        bookingId,
        booking: bookingRecord,
      });
    } catch {
      return res.status(500).json({
        success: false,
        code: "BOOKING_CREATE_FAILED",
        error: "تعذر تسجيل الحجز حالياً.",
      });
    }
  };
}
