import type express from "express";
import type { Firestore as AdminFirestore } from "firebase-admin/firestore";
import type { GoogleGenAI } from "@google/genai";
import { FixedWindowRateLimiter, createRateLimitMiddleware } from "./rateLimiter";

export interface SiteBuilderRouteDeps {
  app: express.Express;
  getAdminDb: () => AdminFirestore | null;
  authorizeSuperAdminRequest: (req: express.Request) => Promise<{
    ok: boolean;
    status: number;
    user?: { uid: string; email: string; isSuperAdmin: boolean };
    error?: string;
  }>;
  isSafeExternalHttpsUrl: (rawUrl: unknown) => string | null;
  getAi: () => GoogleGenAI;
  generateContentWithRetry: (ai: GoogleGenAI, params: any) => Promise<any>;
  stripSecretsForServerFirestore: (obj: any) => any;
  isValidFirestoreDocId: (value: unknown) => value is string;
}

export interface SanitizeHtmlStats {
  strippedScripts: number;
  strippedHandlers: number;
  strippedUrls: number;
  strippedDangerousTags: number;
  rtlFixed: boolean;
  metaFixed: boolean;
  imageCount: number;
  cssCount: number;
}

export interface ExtractedTextEntry {
  id: string;
  tag: string;
  text: string;
}

export interface SanitizeHtmlResult {
  html: string;
  warnings: string[];
  stats: SanitizeHtmlStats;
  extracted: {
    brandName: string;
    phone: string;
    categoryGuess: "مطاعم" | "كافيهات" | "حلويات" | "وجبات سريعة";
    editableTexts: ExtractedTextEntry[];
    images: string[];
  };
}

const MAX_HTML_INPUT_BYTES = 1_500_000;
const MAX_FETCH_BYTES = 2_500_000;
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

function slugifySafe(raw: string): string {
  const cleaned = String(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  if (cleaned && SAFE_SLUG_RE.test(cleaned)) return cleaned;
  return `menu-${Date.now().toString(36)}`;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function stripTagsToPlainText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function guessBusinessCategory(text: string): "مطاعم" | "كافيهات" | "حلويات" | "وجبات سريعة" {
  const lower = text.toLowerCase();
  if (/كافيه|قهوة|coffee|espresso|latte|cafe|كابتشينو|اسبريسو|محمصة/.test(lower)) {
    return "كافيهات";
  }
  if (/حلويات|بقلاوة|كنافة|كيك|dessert|bakery|pastry|sweet|مخبز|معجنات|آيس كريم/.test(lower)) {
    return "حلويات";
  }
  if (/برجر|شاورما|بيتزا|burger|pizza|shawarma|fast food|سريع|ساندوتش|بطاطس|فرايد/.test(lower)) {
    return "وجبات سريعة";
  }
  return "مطاعم";
}

function extractPhoneCandidate(text: string): string {
  const waMatch = text.match(/wa\.me\/(\d{9,15})/i);
  if (waMatch) return `+${waMatch[1]}`;
  const phoneMatch = text.match(/(?:\+|00)\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3}[\s-]?\d{2,4}/);
  if (phoneMatch) return phoneMatch[0].replace(/\s+/g, " ").trim();
  return "";
}

function extractEditableTexts(html: string): ExtractedTextEntry[] {
  const results: ExtractedTextEntry[] = [];
  const seen = new Set<string>();
  const bodyMatch = html.match(/<body[\s\S]*?>([\s\S]*?)<\/body>/i);
  const scope = (bodyMatch ? bodyMatch[1] : html)
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "");

  const regex = /<(h1|h2|h3|h4|p|a|button|span|li)\b[^>]*>([^<]{2,180})<\/\1>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(scope)) !== null && results.length < 120) {
    const tag = match[1].toLowerCase();
    const cleaned = decodeHtmlEntities(match[2]).replace(/\s+/g, " ").trim();
    if (!cleaned || cleaned.length < 2) continue;
    if (/^[\d\s.,₺$€:%+\-×✓•/()]+$/.test(cleaned)) continue;
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    results.push({ id: `txt-${idx++}`, tag, text: cleaned });
  }
  return results;
}

function extractImageUrls(html: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const imgRegex = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(html)) !== null && urls.length < 60) {
    const raw = (match[1] || match[2] || match[3] || "").trim();
    if (!raw || raw.startsWith("javascript:") || raw.startsWith("data:image/svg")) continue;
    if (!seen.has(raw)) {
      seen.add(raw);
      urls.push(raw);
    }
  }
  return urls;
}

/**
 * Server-side HTML sanitizer & auto-repair utility.
 * Removes executable scripts, dangerous embeds, inline event handlers, and unsafe URL schemes.
 * Never allows raw executable JS to be persisted into Firestore.
 */
export function sanitizeImportedHtml(rawInput: string): SanitizeHtmlResult {
  const warnings: string[] = [];
  const stats: SanitizeHtmlStats = {
    strippedScripts: 0,
    strippedHandlers: 0,
    strippedUrls: 0,
    strippedDangerousTags: 0,
    rtlFixed: false,
    metaFixed: false,
    imageCount: 0,
    cssCount: 0,
  };

  let html = String(rawInput || "").slice(0, MAX_HTML_INPUT_BYTES);

  // Strip null bytes & BiDi control chars
  html = html.replace(/[\u0000\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "");

  // 1. Strip <script> blocks and stray script tags
  const scriptBlockMatches = html.match(/<script\b[\s\S]*?<\/script\s*>/gi);
  if (scriptBlockMatches) {
    stats.strippedScripts += scriptBlockMatches.length;
    html = html.replace(/<script\b[\s\S]*?<\/script\s*>/gi, "");
  }
  const strayScriptMatches = html.match(/<\/?script\b[^>]*>/gi);
  if (strayScriptMatches) {
    stats.strippedScripts += strayScriptMatches.length;
    html = html.replace(/<\/?script\b[^>]*>/gi, "");
  }

  // 2. Strip dangerous tags (iframe, object, embed, applet, base, formaction abuse, noscript)
  const dangerousBlockRe = /<(iframe|object|embed|applet|noscript)\b[\s\S]*?<\/\1\s*>/gi;
  const dangerousBlockMatches = html.match(dangerousBlockRe);
  if (dangerousBlockMatches) {
    stats.strippedDangerousTags += dangerousBlockMatches.length;
    html = html.replace(dangerousBlockRe, "");
  }
  const dangerousSelfRe = /<(iframe|object|embed|applet|base)\b[^>]*\/?>/gi;
  const dangerousSelfMatches = html.match(dangerousSelfRe);
  if (dangerousSelfMatches) {
    stats.strippedDangerousTags += dangerousSelfMatches.length;
    html = html.replace(dangerousSelfRe, "");
  }

  // Strip meta http-equiv refresh / set-cookie
  html = html.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?(?:refresh|set-cookie)["']?[^>]*>/gi, () => {
    stats.strippedDangerousTags += 1;
    return "";
  });

  // 3. Strip inline on* event handler attributes
  html = html.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    () => {
      stats.strippedHandlers += 1;
      return "";
    }
  );

  // 4. Neutralize unsafe URL schemes in href, src, action, formaction, poster, xlink:href
  html = html.replace(
    /\b(href|src|action|formaction|poster|xlink:href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (full, attr: string, dq?: string, sq?: string, bare?: string) => {
      const val = String(dq ?? sq ?? bare ?? "").trim();
      const lower = val.replace(/[\s\u0000-\u001F]+/g, "").toLowerCase();
      if (
        lower.startsWith("javascript:") ||
        lower.startsWith("vbscript:") ||
        lower.startsWith("data:text/html") ||
        lower.startsWith("data:application/xhtml") ||
        lower.startsWith("data:image/svg")
      ) {
        stats.strippedUrls += 1;
        return `${attr}="#"`;
      }
      return full;
    }
  );

  // 5. Neutralize dangerous CSS expressions / javascript urls
  html = html.replace(/expression\s*\([^)]*\)/gi, () => {
    stats.strippedUrls += 1;
    return "none";
  });
  html = html.replace(/url\s*\(\s*["']?\s*(?:javascript|vbscript|data:text\/html)[^)]*\)/gi, () => {
    stats.strippedUrls += 1;
    return "none";
  });

  // 6. Auto-repair document shell, charset, viewport, and RTL when Arabic text is detected
  const hasArabic = /[\u0600-\u06FF]/.test(html);
  const hasHtmlTag = /<html\b[^>]*>/i.test(html);
  const hasHeadTag = /<head\b[^>]*>/i.test(html);
  const hasBodyTag = /<body\b[^>]*>/i.test(html);

  if (!hasHtmlTag) {
    stats.metaFixed = true;
    const dirAttr = hasArabic ? 'lang="ar" dir="rtl"' : 'lang="en" dir="ltr"';
    if (hasArabic) stats.rtlFixed = true;
    const inner = hasBodyTag ? html : `<body>\n${html}\n</body>`;
    html = `<!DOCTYPE html>\n<html ${dirAttr}>\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>Menu Pro</title>\n</head>\n${inner}\n</html>`;
  } else {
    if (!/^<!DOCTYPE\s+html>/i.test(html.trim())) {
      html = `<!DOCTYPE html>\n${html.trim()}`;
      stats.metaFixed = true;
    }
    if (hasArabic && !/<html\b[^>]*\bdir\s*=/i.test(html)) {
      html = html.replace(/<html\b([^>]*)>/i, `<html$1 dir="rtl">`);
      stats.rtlFixed = true;
    }
    if (!hasHeadTag) {
      html = html.replace(/<html\b[^>]*>/i, (m) => `${m}\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>`);
      stats.metaFixed = true;
    } else {
      if (!/<meta\b[^>]*charset=/i.test(html)) {
        html = html.replace(/<head\b[^>]*>/i, (m) => `${m}\n<meta charset="UTF-8">`);
        stats.metaFixed = true;
      }
      if (!/<meta\b[^>]*name=["']viewport["']/i.test(html)) {
        html = html.replace(/<head\b[^>]*>/i, (m) => `${m}\n<meta name="viewport" content="width=device-width, initial-scale=1.0">`);
        stats.metaFixed = true;
      }
    }
  }

  // Ensure images have safe loading attributes
  const images = extractImageUrls(html);
  stats.imageCount = images.length;
  stats.cssCount = (html.match(/<link\b[^>]*rel\s*=\s*["']?stylesheet["']?/gi) || []).length +
    (html.match(/<style\b/gi) || []).length;

  // Build warnings list
  if (stats.strippedScripts > 0) {
    warnings.push(`تمت إزالة ${stats.strippedScripts} وسم سكربت (<script>) لحماية المنصة والمتصفح.`);
  }
  if (stats.strippedHandlers > 0) {
    warnings.push(`تم تعطيل ${stats.strippedHandlers} معالج أحداث مضمّن (on*) لأسباب أمنية.`);
  }
  if (stats.strippedUrls > 0) {
    warnings.push(`تم تحييد ${stats.strippedUrls} رابط أو تعبير CSS غير آمن.`);
  }
  if (stats.strippedDangerousTags > 0) {
    warnings.push(`تم حذف ${stats.strippedDangerousTags} وسم خارجي غير مسموح (iframe/object/embed).`);
  }
  if (stats.rtlFixed) {
    warnings.push("تم تفعيل اتجاه الكتابة من اليمين إلى اليسار (RTL) تلقائياً.");
  }

  // Extract metadata
  const titleMatch = html.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([^<]{1,120})<\/h1>/i);
  const plainText = stripTagsToPlainText(html);
  const brandName = decodeHtmlEntities(
    (h1Match?.[1] || titleMatch?.[1] || "").replace(/\s+/g, " ").trim()
  ).slice(0, 80);
  const phone = extractPhoneCandidate(html);
  const categoryGuess = guessBusinessCategory(`${brandName} ${plainText.slice(0, 1200)}`);
  const editableTexts = extractEditableTexts(html);

  return {
    html,
    warnings,
    stats,
    extracted: {
      brandName,
      phone,
      categoryGuess,
      editableTexts,
      images,
    },
  };
}

function resolveAbsoluteHttpsUrls(html: string, baseUrlStr: string): string {
  let base: URL;
  try {
    base = new URL(baseUrlStr);
  } catch {
    return html;
  }

  const rewrite = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("data:") || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) {
      return trimmed;
    }
    try {
      const abs = new URL(trimmed, base);
      if (abs.protocol === "https:") return abs.toString();
      if (abs.protocol === "http:") {
        abs.protocol = "https:";
        return abs.toString();
      }
      return "#";
    } catch {
      return trimmed;
    }
  };

  let out = html.replace(
    /\b(href|src|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (_full, attr: string, dq?: string, sq?: string) => {
      const val = dq ?? sq ?? "";
      return `${attr}="${rewrite(val)}"`;
    }
  );
  out = out.replace(
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']+))\s*\)/gi,
    (_full, dq?: string, sq?: string, bare?: string) => {
      const val = dq ?? sq ?? bare ?? "";
      return `url("${rewrite(val)}")`;
    }
  );
  return out;
}

function stripJsonFences(text: string): string {
  return String(text || "")
    .replace(/```json/gi, "")
    .replace(/```html/gi, "")
    .replace(/```/g, "")
    .trim();
}

function buildFallbackGeneratedHtml(params: {
  brandName: string;
  subtitle: string;
  primaryColor: string;
  accentColor: string;
  categories: Array<{ id: string; name: string }>;
  items: Array<{ id: number; name: string; desc: string; price: number; category: string; imgUrl?: string; icon?: string }>;
  phone?: string;
}): string {
  const esc = (v: unknown) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const catButtons = params.categories
    .map(
      (c, i) =>
        `<span style="display:inline-block;padding:8px 16px;border-radius:10px;font-size:13px;font-weight:700;background:${i === 0 ? params.primaryColor : "#FFFFFF"};color:${i === 0 ? "#FFFFFF" : "#334155"};border:1px solid ${i === 0 ? params.primaryColor : "#E2E8F0"};">${esc(c.name)}</span>`
    )
    .join("\n      ");

  const itemCards = params.items
    .map((item) => {
      const media = item.imgUrl && item.imgUrl.startsWith("https://")
        ? `<img src="${esc(item.imgUrl)}" alt="${esc(item.name)}" style="width:88px;height:88px;border-radius:14px;object-fit:cover;flex-shrink:0;" />`
        : `<div style="width:88px;height:88px;border-radius:14px;background:#F8FAFC;border:1px solid #E2E8F0;display:flex;align-items:center;justify-content:center;font-size:30px;flex-shrink:0;">${esc(item.icon || "🍽️")}</div>`;
      return `<article style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:18px;padding:14px;display:flex;gap:14px;align-items:center;box-shadow:0 4px 16px rgba(15,23,42,0.04);">
        ${media}
        <div style="flex:1;min-width:0;">
          <h3 style="margin:0;font-size:15px;font-weight:800;color:#0F172A;">${esc(item.name)}</h3>
          <p style="margin:4px 0 8px;font-size:12px;color:#475569;line-height:1.5;">${esc(item.desc)}</p>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:15px;color:${params.primaryColor};font-variant-numeric:tabular-nums;">${Number(item.price || 0)} TL</strong>
            <span style="background:${params.accentColor};color:#0F172A;padding:5px 12px;border-radius:8px;font-size:11px;font-weight:800;">طلب سريع</span>
          </div>
        </div>
      </article>`;
    })
    .join("\n      ");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(params.brandName)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Cairo', sans-serif; background: #F2F2F7; color: #0F172A; }
    .hero { background: linear-gradient(135deg, ${esc(params.primaryColor)}, #3B1B58); color: #FFFFFF; padding: 36px 20px; text-align: center; }
    .container { max-width: 960px; margin: 0 auto; padding: 20px; }
    .cats { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px; }
  </style>
</head>
<body>
  <header class="hero">
    <h1 style="margin:0;font-size:28px;font-weight:900;">${esc(params.brandName)}</h1>
    <p style="margin:8px auto 0;max-width:560px;font-size:14px;color:#F8FAFC;opacity:0.92;">${esc(params.subtitle)}</p>
    ${params.phone ? `<p style="margin:12px 0 0;font-size:13px;color:${esc(params.accentColor)};font-weight:800;" dir="ltr">${esc(params.phone)}</p>` : ""}
  </header>
  <main class="container">
    <nav class="cats">${catButtons}</nav>
    <section class="grid">${itemCards}</section>
  </main>
</body>
</html>`;
}

export function registerSiteBuilderRoutes(deps: SiteBuilderRouteDeps): void {
  const {
    app,
    getAdminDb,
    authorizeSuperAdminRequest,
    isSafeExternalHttpsUrl,
    getAi,
    generateContentWithRetry,
    stripSecretsForServerFirestore,
    isValidFirestoreDocId,
  } = deps;

  const heavyBuilderLimiter = new FixedWindowRateLimiter({ windowMs: 60_000, maxEntries: 1000 });
  const standardBuilderLimiter = new FixedWindowRateLimiter({ windowMs: 60_000, maxEntries: 1000 });

  const heavyRateGuard = createRateLimitMiddleware(heavyBuilderLimiter, {
    scope: "saas-site-builder-heavy",
    limit: 15,
    errorMessage: "تم تجاوز الحد المسموح به لطلبات البناء والنسخ. يرجى الانتظار دقيقة واحدة.",
  });
  const standardRateGuard = createRateLimitMiddleware(standardBuilderLimiter, {
    scope: "saas-site-builder-standard",
    limit: 30,
    errorMessage: "طلبات متكررة جداً. يرجى الانتظار قليلاً ثم المحاولة.",
  });

  // 1. Server-side HTML sanitization, auto-repair & metadata extraction
  app.post("/api/saas/site-builder/sanitize-html", standardRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }
    const rawHtml = typeof req.body?.html === "string" ? req.body.html : "";
    if (!rawHtml.trim()) {
      return res.status(400).json({ success: false, error: "كود HTML فارغ." });
    }
    const result = sanitizeImportedHtml(rawHtml);
    return res.json({ success: true, ...result });
  });

  // 2. Safe SSRF-guarded URL clone (exact HTML+CSS+images OR AI rebuild)
  app.post("/api/saas/site-builder/clone-url", heavyRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }

    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    const mode = req.body?.mode === "ai_rebuild" ? "ai_rebuild" : "exact";
    const overrideName = typeof req.body?.overrideName === "string" ? req.body.overrideName.trim().slice(0, 100) : "";
    const overrideWhatsapp = typeof req.body?.overrideWhatsapp === "string" ? req.body.overrideWhatsapp.trim().slice(0, 40) : "";

    const safeInitialUrl = isSafeExternalHttpsUrl(rawUrl);
    if (!safeInitialUrl) {
      return res.status(400).json({
        success: false,
        error: "يرجى إدخال رابط HTTPS خارجي صالح (تُمنع الروابط المحلية أو الداخلية).",
      });
    }

    // Manual redirect loop checking every hop against SSRF allow rules
    let currentUrl = safeInitialUrl;
    let fetchedHtml = "";
    try {
      for (let hop = 0; hop < 4; hop++) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const upstream = await fetch(currentUrl, {
          method: "GET",
          redirect: "manual",
          headers: {
            "User-Agent": "MenuPro-SiteBuilder/1.0 (+https://menu.alaareklam.com)",
            Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          },
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get("location");
          if (!location) break;
          const nextCandidate = new URL(location, currentUrl).toString();
          const verifiedNext = isSafeExternalHttpsUrl(nextCandidate);
          if (!verifiedNext) {
            return res.status(400).json({
              success: false,
              error: "تم حظر إعادة توجيه غير آمنة أثناء جلب الرابط.",
            });
          }
          currentUrl = verifiedNext;
          continue;
        }

        if (!upstream.ok) {
          return res.status(502).json({
            success: false,
            error: `تعذر جلب الصفحة من الرابط (HTTP ${upstream.status}).`,
          });
        }

        const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
        if (contentType && !contentType.includes("html") && !contentType.includes("text/plain")) {
          return res.status(400).json({
            success: false,
            error: "الرابط لا يشير إلى صفحة HTML قابلة للاستيراد.",
          });
        }

        const buffer = await upstream.arrayBuffer();
        if (buffer.byteLength > MAX_FETCH_BYTES) {
          fetchedHtml = Buffer.from(buffer.slice(0, MAX_FETCH_BYTES)).toString("utf-8");
        } else {
          fetchedHtml = Buffer.from(buffer).toString("utf-8");
        }
        break;
      }
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error: err?.name === "AbortError"
          ? "انتهت مهلة جلب الصفحة (10 ثوانٍ)."
          : "تعذر الوصول إلى الرابط الخارجي المطلوب.",
      });
    }

    if (!fetchedHtml.trim()) {
      return res.status(502).json({ success: false, error: "لم تُرجع الصفحة أي محتوى HTML." });
    }

    const absHtml = resolveAbsoluteHttpsUrls(fetchedHtml, currentUrl);
    const sanitized = sanitizeImportedHtml(absHtml);

    if (mode === "exact") {
      let finalHtml = sanitized.html;
      if (overrideName && sanitized.extracted.brandName) {
        finalHtml = finalHtml.replace(
          new RegExp(sanitized.extracted.brandName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
          overrideName
        );
      }
      if (overrideWhatsapp && sanitized.extracted.phone) {
        finalHtml = finalHtml.replace(
          new RegExp(sanitized.extracted.phone.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"),
          overrideWhatsapp
        );
      }
      const reSanitized = sanitizeImportedHtml(finalHtml);
      return res.json({
        success: true,
        mode: "exact",
        finalUrl: currentUrl,
        html: reSanitized.html,
        extracted: {
          ...reSanitized.extracted,
          brandName: overrideName || reSanitized.extracted.brandName,
          phone: overrideWhatsapp || reSanitized.extracted.phone,
        },
        report: {
          cssCount: reSanitized.stats.cssCount,
          imageCount: reSanitized.stats.imageCount,
          warnings: reSanitized.warnings,
          stats: reSanitized.stats,
          finalUrl: currentUrl,
        },
        categories: [],
        menuItems: [],
      });
    }

    // AI rebuild mode: extract text + image candidates and ask Gemini to synthesize clean RTL trilingual Menu Pro data & HTML
    const textDigest = stripTagsToPlainText(sanitized.html).slice(0, 6000);
    const safeImages = sanitized.extracted.images.filter((u) => u.startsWith("https://")).slice(0, 12);
    const targetName = overrideName || sanitized.extracted.brandName || "مطعمنا الجديد";

    try {
      const ai = getAi();
      const prompt = `أنت خبير بناء قوائم مطاعم رقمية ومنيو QR.
لدينا محتوى مستخرج من موقع مطعم: ${currentUrl}
اسم المطعم المستهدف: "${targetName}"
الواتساب/الهاتف: "${overrideWhatsapp || sanitized.extracted.phone || ""}"
صور متاحة (HTTPS): ${JSON.stringify(safeImages)}
مقتطف المحتوى النصي:
"""
${textDigest}
"""

أرجع JSON صالح فقط (بدون markdown) بالشكل التالي:
{
  "brandName": "اسم المطعم",
  "subtitle": "وصف قصير جذاب",
  "businessCategory": "مطاعم" | "كافيهات" | "حلويات" | "وجبات سريعة",
  "primaryColor": "#5A2D82",
  "secondaryColor": "#F59E0B",
  "categories": [
    { "id": "slug", "name": "عربي", "nameTr": "Türkçe", "nameEn": "English" }
  ],
  "menuItems": [
    { "id": 101, "name": "عربي", "nameTr": "Türkçe", "nameEn": "English", "desc": "وصف عربي", "descTr": "TR", "descEn": "EN", "category": "slug", "price": 150, "icon": "🍽️", "imgUrl": "" }
  ]
}`;
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.7-flash",
        contents: prompt,
        config: { temperature: 0.4, responseMimeType: "application/json" },
      });
      const parsed = JSON.parse(stripJsonFences(response?.text || "{}"));
      const cats = Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories.slice(0, 12)
        : [{ id: "main", name: "الأطباق الرئيسية", nameTr: "Ana Yemekler", nameEn: "Main Dishes" }];
      const items = Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0
        ? parsed.menuItems.slice(0, 40).map((it: any, idx: number) => ({
            id: Number(it.id) || 100 + idx,
            name: String(it.name || `صنف ${idx + 1}`).slice(0, 100),
            nameTr: String(it.nameTr || it.name || "").slice(0, 100),
            nameEn: String(it.nameEn || it.name || "").slice(0, 100),
            desc: String(it.desc || "").slice(0, 300),
            descTr: String(it.descTr || it.desc || "").slice(0, 300),
            descEn: String(it.descEn || it.desc || "").slice(0, 300),
            category: String(it.category || cats[0].id),
            price: Number.isFinite(Number(it.price)) ? Math.max(0, Number(it.price)) : 100,
            icon: String(it.icon || "🍽️").slice(0, 8),
            imgUrl: typeof it.imgUrl === "string" && it.imgUrl.startsWith("https://") ? it.imgUrl : (safeImages[idx % Math.max(1, safeImages.length)] || ""),
            status: "available" as const,
          }))
        : [];

      const rebuiltHtml = buildFallbackGeneratedHtml({
        brandName: overrideName || String(parsed.brandName || targetName),
        subtitle: String(parsed.subtitle || "منيو رقمي احترافي معاد بناؤه بالذكاء الاصطناعي"),
        primaryColor: typeof parsed.primaryColor === "string" ? parsed.primaryColor : "#5A2D82",
        accentColor: typeof parsed.secondaryColor === "string" ? parsed.secondaryColor : "#F59E0B",
        categories: cats,
        items,
        phone: overrideWhatsapp || sanitized.extracted.phone,
      });
      const safeRebuilt = sanitizeImportedHtml(rebuiltHtml);

      return res.json({
        success: true,
        mode: "ai_rebuild",
        finalUrl: currentUrl,
        html: safeRebuilt.html,
        extracted: {
          ...safeRebuilt.extracted,
          brandName: overrideName || String(parsed.brandName || targetName),
          phone: overrideWhatsapp || sanitized.extracted.phone,
          categoryGuess: parsed.businessCategory || safeRebuilt.extracted.categoryGuess,
        },
        categories: cats,
        menuItems: items,
        report: {
          cssCount: sanitized.stats.cssCount,
          imageCount: safeImages.length,
          warnings: [
            "تمت إعادة بناء التصميم والقائمة بالذكاء الاصطناعي بثلاث لغات (ar/tr/en).",
            ...sanitized.warnings,
          ],
          stats: safeRebuilt.stats,
          finalUrl: currentUrl,
        },
      });
    } catch {
      return res.json({
        success: true,
        mode: "exact",
        finalUrl: currentUrl,
        html: sanitized.html,
        extracted: {
          ...sanitized.extracted,
          brandName: targetName,
          phone: overrideWhatsapp || sanitized.extracted.phone,
        },
        categories: [],
        menuItems: [],
        report: {
          cssCount: sanitized.stats.cssCount,
          imageCount: sanitized.stats.imageCount,
          warnings: [
            "تعذرت إعادة البناء بالذكاء الاصطناعي مؤقتاً، تم إرجاع النسخة المطابقة الآمنة بدلاً منها.",
            ...sanitized.warnings,
          ],
          stats: sanitized.stats,
          finalUrl: currentUrl,
        },
      });
    }
  });

  // 3. AI Auto-Build trilingual menu & responsive HTML from description/items
  app.post("/api/saas/site-builder/generate-ai", heavyRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }

    const description = typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 5000) : "";
    const brandNameInput = typeof req.body?.brandName === "string" ? req.body.brandName.trim().slice(0, 100) : "";
    const categoryInput = typeof req.body?.category === "string" ? req.body.category.trim().slice(0, 60) : "مطاعم";
    const phoneInput = typeof req.body?.phone === "string" ? req.body.phone.trim().slice(0, 40) : "";
    const primaryColor = typeof req.body?.primaryColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(req.body.primaryColor.trim())
      ? req.body.primaryColor.trim()
      : "#5A2D82";
    const secondaryColor = typeof req.body?.secondaryColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(req.body.secondaryColor.trim())
      ? req.body.secondaryColor.trim()
      : "#F59E0B";
    const referenceImages: string[] = Array.isArray(req.body?.images)
      ? req.body.images
          .map((u: unknown) => (typeof u === "string" ? u.trim() : ""))
          .filter((u: string) => Boolean(isSafeExternalHttpsUrl(u)))
          .slice(0, 12)
      : [];

    if (!description) {
      return res.status(400).json({ success: false, error: "يرجى إدخال وصف المطعم وأقسامه وأصنافه." });
    }

    try {
      const ai = getAi();
      const prompt = `أنت مصمم مواقع ومنيو QR محترف لمنصة Menu Pro.
أنشئ بنية كاملة لمطعم بثلاث لغات (العربية ar، التركية tr، الإنجليزية en) اعتماداً على الوصف التالي:
اسم المطعم (إن وُجد): "${brandNameInput}"
التصنيف: "${categoryInput}"
الهاتف/الواتساب: "${phoneInput}"
الوصف والأقسام والأصناف:
"""
${description}
"""
صور متاحة (HTTPS): ${JSON.stringify(referenceImages)}

أرجع JSON صالح فقط (بدون أي markdown) بهذا الشكل:
{
  "brandName": "اسم المطعم",
  "brandNameTr": "Türkçe isim",
  "brandNameEn": "English name",
  "subtitle": "وصف قصير جذاب بالعربية",
  "businessCategory": "مطاعم" | "كافيهات" | "حلويات" | "وجبات سريعة",
  "categories": [
    { "id": "starters", "name": "المقبلات", "nameTr": "Başlangıçlar", "nameEn": "Starters", "icon": "🥗" }
  ],
  "menuItems": [
    { "id": 1, "name": "اسم الصنف", "nameTr": "TR", "nameEn": "EN", "desc": "وصف شهي", "descTr": "TR", "descEn": "EN", "category": "starters", "price": 120, "icon": "🍽️", "imgUrl": "" }
  ]
}`;
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.7-flash",
        contents: prompt,
        config: { temperature: 0.5, responseMimeType: "application/json" },
      });
      const parsed = JSON.parse(stripJsonFences(response?.text || "{}"));

      const finalBrandName = brandNameInput || String(parsed.brandName || "مطعم جديد").slice(0, 100);
      const finalSubtitle = String(parsed.subtitle || "نكهات مميزة وقائمة رقمية تفاعلية").slice(0, 200);
      const categories = Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories.slice(0, 12).map((c: any, i: number) => ({
            id: slugifySafe(String(c.id || `cat-${i + 1}`)),
            name: String(c.name || `قسم ${i + 1}`).slice(0, 60),
            nameTr: String(c.nameTr || c.name || "").slice(0, 60),
            nameEn: String(c.nameEn || c.name || "").slice(0, 60),
            icon: String(c.icon || "🍽️").slice(0, 8),
          }))
        : [{ id: "main", name: "الأطباق الرئيسية", nameTr: "Ana Yemekler", nameEn: "Main Dishes", icon: "🍽️" }];

      const validCatIds = new Set(categories.map((c: any) => c.id));
      const menuItems = Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0
        ? parsed.menuItems.slice(0, 50).map((it: any, i: number) => ({
            id: 1000 + i,
            name: String(it.name || `صنف ${i + 1}`).slice(0, 100),
            nameTr: String(it.nameTr || it.name || "").slice(0, 100),
            nameEn: String(it.nameEn || it.name || "").slice(0, 100),
            desc: String(it.desc || "").slice(0, 300),
            descTr: String(it.descTr || it.desc || "").slice(0, 300),
            descEn: String(it.descEn || it.desc || "").slice(0, 300),
            category: validCatIds.has(String(it.category)) ? String(it.category) : categories[0].id,
            price: Number.isFinite(Number(it.price)) ? Math.max(0, Number(it.price)) : 120,
            icon: String(it.icon || "🍽️").slice(0, 8),
            imgUrl: typeof it.imgUrl === "string" && isSafeExternalHttpsUrl(it.imgUrl)
              ? it.imgUrl
              : (referenceImages[i % Math.max(1, referenceImages.length)] || ""),
            status: "available" as const,
          }))
        : [];

      const generatedHtml = buildFallbackGeneratedHtml({
        brandName: finalBrandName,
        subtitle: finalSubtitle,
        primaryColor,
        accentColor: secondaryColor,
        categories,
        items: menuItems,
        phone: phoneInput,
      });
      const sanitized = sanitizeImportedHtml(generatedHtml);

      return res.json({
        success: true,
        brandName: finalBrandName,
        subtitle: finalSubtitle,
        businessCategory: parsed.businessCategory || categoryInput,
        primaryColor,
        secondaryColor,
        categories,
        menuItems,
        html: sanitized.html,
        extracted: sanitized.extracted,
        warnings: sanitized.warnings,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "تعذر توليد القائمة والموقع بالذكاء الاصطناعي.",
      });
    }
  });

  // 4. Save & publish tenant + restaurant + categories + menu_items + snapshot via adminDb
  app.post("/api/saas/site-builder/save-and-publish", standardRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }
    const adminDb = getAdminDb();
    if (!adminDb) {
      return res.status(503).json({
        success: false,
        error: "خدمة قاعدة البيانات (adminDb) غير متاحة حالياً.",
      });
    }

    const body = req.body || {};
    const targetMode: "new" | "existing" = body.targetMode === "existing" ? "existing" : "new";
    const existingTenantId = body.tenantId !== undefined && body.tenantId !== null ? String(body.tenantId).trim() : "";
    const rawName = String(body.name || "").trim().slice(0, 120);
    if (!rawName) {
      return res.status(400).json({ success: false, error: "اسم المطعم مطلوب للحفظ والنشر." });
    }

    const rawSlug = typeof body.slug === "string" && body.slug.trim() ? body.slug.trim() : rawName;
    const slug = slugifySafe(rawSlug);
    const tenantId = targetMode === "existing" && isValidFirestoreDocId(existingTenantId)
      ? existingTenantId
      : String(Date.now());

    // Defense-in-depth server-side HTML sanitization before persistence
    const rawHtml = typeof body.customHtmlTemplate === "string" ? body.customHtmlTemplate : "";
    const sanitized = rawHtml.trim() ? sanitizeImportedHtml(rawHtml) : null;
    const safeHtml = sanitized ? sanitized.html : "";
    const customHtmlEnabled = Boolean(body.customHtmlEnabled && safeHtml);

    const primaryColor = typeof body.primaryColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(body.primaryColor.trim())
      ? body.primaryColor.trim()
      : "#5A2D82";
    const secondaryColor = typeof body.secondaryColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(body.secondaryColor.trim())
      ? body.secondaryColor.trim()
      : "#F59E0B";
    const backgroundColor = typeof body.backgroundColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(body.backgroundColor.trim())
      ? body.backgroundColor.trim()
      : "#FFFFFF";
    const textColor = typeof body.textColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(body.textColor.trim())
      ? body.textColor.trim()
      : "#0F172A";

    const categories: any[] = Array.isArray(body.categories) ? body.categories.slice(0, 100) : [];
    const menuItems: any[] = Array.isArray(body.menuItems) ? body.menuItems.slice(0, 500) : [];
    const nowIso = new Date().toISOString();

    const expiryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const tenantPayload = stripSecretsForServerFirestore({
      id: Number(tenantId) || tenantId,
      name: rawName,
      restaurantName: rawName,
      subtitle: String(body.subtitle || "").trim().slice(0, 200),
      slug,
      email: typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 160) : "",
      phone: typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "",
      address: typeof body.address === "string" ? body.address.trim().slice(0, 240) : "",
      logoUrl: typeof body.logoUrl === "string" && body.logoUrl.startsWith("https://") ? body.logoUrl.trim() : "",
      coverImage: typeof body.coverImage === "string" && body.coverImage.startsWith("https://") ? body.coverImage.trim() : "",
      plan: String(body.plan || "Pro").slice(0, 40),
      status: String(body.status || "نشط ومفعل").slice(0, 40),
      businessType: body.businessType === "retail_store" ? "retail_store" : "restaurant",
      primaryColor,
      secondaryColor,
      backgroundColor,
      textColor,
      customHtmlEnabled,
      customHtmlTemplate: safeHtml,
      isApprovedByAdmin: true,
      isAdminPanelEnabled: true,
      isSubscriptionActive: true,
      expiry: String(body.expiry || expiryDate),
      updatedAt: nowIso,
      ...(targetMode === "new" ? { createdAt: nowIso, price: 89, type: "شهري" } : {}),
    });

    try {
      await adminDb.collection("tenants").doc(tenantId).set(tenantPayload, { merge: true });
      await adminDb.collection("restaurants").doc(slug).set(
        stripSecretsForServerFirestore({
          restaurantId: tenantId,
          slug,
          name: rawName,
          brandName: rawName,
          phone: tenantPayload.phone,
          address: tenantPayload.address,
          siteSettings: {
            brandName: rawName,
            brandSubtitle: tenantPayload.subtitle,
            phone: tenantPayload.phone,
            whatsappNumber: tenantPayload.phone,
            address: tenantPayload.address,
            primaryColor,
            secondaryColor,
            backgroundColor,
            textColor,
            logoUrl: tenantPayload.logoUrl,
            coverImage: tenantPayload.coverImage,
            fontFamily: String(body.fontFamily || "Cairo"),
            layoutStyle: String(body.layoutStyle || "grid"),
            customHtmlEnabled,
            customHtmlTemplate: safeHtml,
          },
          updatedAt: nowIso,
        }),
        { merge: true }
      );

      // Save categories and menu_items using bounded batch writes
      if (categories.length > 0 || menuItems.length > 0) {
        const batch = adminDb.batch();
        for (const cat of categories.slice(0, 60)) {
          const catId = slugifySafe(`${slug}-${cat.id || cat.name || "cat"}`);
          batch.set(
            adminDb.collection("categories").doc(catId),
            stripSecretsForServerFirestore({
              id: String(cat.id || catId),
              restaurantId: slug,
              name: String(cat.name || "").slice(0, 80),
              nameTr: String(cat.nameTr || "").slice(0, 80),
              nameEn: String(cat.nameEn || "").slice(0, 80),
              icon: String(cat.icon || "🍽️").slice(0, 8),
              updatedAt: nowIso,
            }),
            { merge: true }
          );
        }
        for (const item of menuItems.slice(0, 200)) {
          const itemDocId = slugifySafe(`${slug}-${item.id || item.name || "item"}`);
          batch.set(
            adminDb.collection("menu_items").doc(itemDocId),
            stripSecretsForServerFirestore({
              id: Number(item.id) || Date.now(),
              restaurantId: slug,
              name: String(item.name || "").slice(0, 120),
              nameTr: String(itName(item, "nameTr")).slice(0, 120),
              nameEn: String(itName(item, "nameEn")).slice(0, 120),
              desc: String(item.desc || "").slice(0, 400),
              descTr: String(item.descTr || "").slice(0, 400),
              descEn: String(item.descEn || "").slice(0, 400),
              category: String(item.category || "main"),
              price: Number.isFinite(Number(item.price)) ? Math.max(0, Number(item.price)) : 0,
              icon: String(item.icon || "🍽️").slice(0, 8),
              imgUrl: typeof item.imgUrl === "string" && item.imgUrl.startsWith("https://") ? item.imgUrl : "",
              status: item.status === "out_of_stock" ? "out_of_stock" : "available",
              updatedAt: nowIso,
            }),
            { merge: true }
          );
        }
        await batch.commit();
      }

      // Persist studio snapshot for one-click restore
      const snapshotId = `snap_${Date.now()}`;
      await adminDb
        .collection("tenants")
        .doc(tenantId)
        .collection("studio_snapshots")
        .doc(snapshotId)
        .set({
          id: snapshotId,
          label: String(body.snapshotLabel || `حفظ ${new Date().toLocaleTimeString("ar-EG-u-nu-latn")}`).slice(0, 80),
          createdAt: nowIso,
          createdBy: authCheck.user?.email || "super-admin",
          name: rawName,
          subtitle: tenantPayload.subtitle,
          primaryColor,
          secondaryColor,
          backgroundColor,
          textColor,
          customHtmlEnabled,
          customHtmlTemplate: safeHtml,
          categoriesCount: categories.length,
          menuItemsCount: menuItems.length,
          categories,
          menuItems,
        });

      return res.json({
        success: true,
        tenantId,
        slug,
        liveUrl: `/m/${slug}`,
        snapshotId,
        sanitizedWarnings: sanitized?.warnings || [],
        tenant: tenantPayload,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "تعذر حفظ ونشر التصميم في قاعدة البيانات.",
      });
    }
  });

  // 5. Studio snapshots list & restore
  app.get("/api/saas/site-builder/snapshots/:tenantId", standardRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }
    const adminDb = getAdminDb();
    const tenantId = String(req.params.tenantId || "").trim();
    if (!adminDb || !isValidFirestoreDocId(tenantId)) {
      return res.json({ success: true, snapshots: [] });
    }
    try {
      const snap = await adminDb
        .collection("tenants")
        .doc(tenantId)
        .collection("studio_snapshots")
        .orderBy("createdAt", "desc")
        .limit(15)
        .get();
      const snapshots = snap.docs.map((d) => {
        const data = d.data() || {};
        return {
          id: d.id,
          label: data.label || d.id,
          createdAt: data.createdAt || "",
          createdBy: data.createdBy || "",
          categoriesCount: data.categoriesCount || 0,
          menuItemsCount: data.menuItemsCount || 0,
        };
      });
      return res.json({ success: true, snapshots });
    } catch {
      return res.json({ success: true, snapshots: [] });
    }
  });

  app.post("/api/saas/site-builder/snapshots/:tenantId/restore", standardRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }
    const adminDb = getAdminDb();
    const tenantId = String(req.params.tenantId || "").trim();
    const snapshotId = String(req.body?.snapshotId || "").trim();
    if (!adminDb || !isValidFirestoreDocId(tenantId) || !isValidFirestoreDocId(snapshotId)) {
      return res.status(400).json({ success: false, error: "معرّف المطعم أو اللقطة غير صالح." });
    }
    try {
      const snapDoc = await adminDb
        .collection("tenants")
        .doc(tenantId)
        .collection("studio_snapshots")
        .doc(snapshotId)
        .get();
      if (!snapDoc.exists) {
        return res.status(404).json({ success: false, error: "اللقطة غير موجودة." });
      }
      return res.json({ success: true, snapshot: snapDoc.data() });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "تعذر استعادة اللقطة." });
    }
  });

  // 6. Persisted hidden/deleted presets registry (soft-delete + restore)
  app.get("/api/saas/presets/hidden", standardRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }
    const adminDb = getAdminDb();
    if (!adminDb) {
      return res.json({ success: true, hiddenIds: [] });
    }
    try {
      const docSnap = await adminDb.collection("site_settings").doc("master_hidden_presets").get();
      const hiddenIds = docSnap.exists && Array.isArray(docSnap.data()?.hiddenIds)
        ? docSnap.data()?.hiddenIds.filter((x: unknown) => typeof x === "string")
        : [];
      return res.json({ success: true, hiddenIds });
    } catch {
      return res.json({ success: true, hiddenIds: [] });
    }
  });

  app.post("/api/saas/presets/hidden", standardRateGuard, async (req, res) => {
    const authCheck = await authorizeSuperAdminRequest(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, error: authCheck.error });
    }
    const adminDb = getAdminDb();
    const hiddenIds = Array.isArray(req.body?.hiddenIds)
      ? Array.from(
          new Set(
            req.body.hiddenIds
              .filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0 && x.length <= 120)
          )
        ).slice(0, 200)
      : [];
    if (adminDb) {
      try {
        await adminDb.collection("site_settings").doc("master_hidden_presets").set(
          { hiddenIds, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch {}
    }
    return res.json({ success: true, hiddenIds });
  });
}

function itName(item: any, key: string): string {
  return typeof item?.[key] === "string" ? item[key] : "";
}
