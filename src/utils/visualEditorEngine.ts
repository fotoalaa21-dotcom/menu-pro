/**
 * ============================================================================
 * 🎨 LIVE VISUAL STUDIO ENGINE (Menu Pro)
 * - Deterministic data-editor-id instrumentation (preserving <template>, Vue/Alpine, <script>, <style>)
 * - Smart leaf-first element picker runtime for isolated preview iframes
 * - Arabic humanTitle + locationLabel + specific icon token extraction
 * - Surgical DOM operations (replace_text, remove, set_style, set_image, insert_after, set_html, reset_style)
 * - Global palette extraction & live injection + safe HTML compaction + client image compression
 * ============================================================================
 */

export type VisualDeviceMode = 'desktop' | 'tablet' | 'mobile';

export interface ComputedElementStyle {
  fontSize: number;
  fontWeight: string;
  textAlign: 'right' | 'center' | 'left' | 'start';
  color: string;
  backgroundColor: string;
  borderColor: string;
  borderRadius: number;
}

export interface SelectedVisualElement {
  targetId: string;
  tag: string;
  index: number;
  text: string;
  humanTitle: string;
  locationLabel: string;
  icon: string;
  iconTokens: string[];
  outerHtmlSnippet: string;
  hasParent: boolean;
  parentTargetId?: string;
  isImage: boolean;
  imgSrc?: string;
  computedStyle: ComputedElementStyle;
}

export interface VisualDomOperation {
  op: 'replace_text' | 'remove' | 'set_style' | 'set_image' | 'insert_after' | 'set_html' | 'reset_style';
  targetId: string;
  text?: string;
  style?: Record<string, string>;
  imageUrl?: string;
  html?: string;
  expectedTag?: string;
  expectedIconTokens?: string[];
}

export interface GlobalSitePalette {
  background: string;
  text: string;
  primary: string;
  extracted: string[];
}

const IGNORED_TAGS = new Set([
  'html',
  'head',
  'meta',
  'link',
  'title',
  'style',
  'script',
  'noscript',
  'template',
  'br',
  'wbr',
  'source',
  'track',
  'param',
]);

const KNOWN_ICON_KEYWORDS = [
  'whatsapp',
  'phone',
  'call',
  'bars',
  'menu',
  'instagram',
  'facebook',
  'tiktok',
  'snapchat',
  'twitter',
  'youtube',
  'telegram',
  'map',
  'location',
  'pin',
  'cart',
  'bag',
  'basket',
  'search',
  'star',
  'heart',
  'clock',
  'time',
  'utensils',
  'fire',
  'user',
  'share',
  'qr',
  'wifi',
  'home',
  'check',
  'close',
  'times',
  'plus',
  'minus',
  'trash',
  'edit',
  'globe',
  'bell',
];

/**
 * Extract specific semantic icon tokens from class names, hrefs, or inner markup
 * so similar elements (e.g., WhatsApp button vs Phone button vs Menu bars) are never confused.
 */
export function extractSpecificIconTokens(source: string): string[] {
  if (!source) return [];
  const lower = source.toLowerCase();
  const found = new Set<string>();

  for (const kw of KNOWN_ICON_KEYWORDS) {
    if (lower.includes(kw)) {
      found.add(kw);
    }
  }

  // Extract FontAwesome / Lucide / RemixIcon specific names like fa-whatsapp, ri-phone-line, lucide-menu
  const classMatches = lower.match(/(?:fa|bi|ri|ti|lucide|icon)-[a-z0-9-]+/g) || [];
  for (const token of classMatches) {
    const clean = token.replace(/^(?:fa|bi|ri|ti|lucide|icon)-/, '').replace(/-(?:solid|regular|brands|line|fill)$/, '');
    if (clean && !['solid', 'regular', 'brands', 'lg', 'xl', '2x', 'fw', 'spin'].includes(clean)) {
      found.add(clean);
    }
  }

  if (lower.includes('wa.me') || lower.includes('api.whatsapp.com')) found.add('whatsapp');
  if (lower.includes('tel:')) found.add('phone');
  if (lower.includes('mailto:')) found.add('email');

  return Array.from(found);
}

/**
 * Safely protects <template>, <script>, and <style> blocks with placeholders before regex or DOM manipulation,
 * guaranteeing Vue/Alpine directives (v-for, :class, @click, {{...}}) and scripts are never mangled.
 */
function protectSensitiveBlocks(html: string): { masked: string; restore: (input: string) => string } {
  const blocks: string[] = [];
  const mask = (match: string) => {
    const key = `<!--__VE_BLOCK_${blocks.length}__-->`;
    blocks.push(match);
    return key;
  };

  let masked = html;
  masked = masked.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, mask);
  masked = masked.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, mask);
  masked = masked.replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, mask);

  return {
    masked,
    restore: (input: string) =>
      input.replace(/<!--__VE_BLOCK_(\d+)__-->/g, (_, idx) => blocks[Number(idx)] ?? ''),
  };
}

/**
 * Strips any previously injected editor attributes/runtime scripts so saved HTML stays clean.
 */
export function stripEditorArtifacts(rawHtml: string): string {
  if (!rawHtml) return '';
  let clean = rawHtml;
  clean = clean.replace(/<style\b[^>]*id=["']ve-editor-runtime-style["'][^>]*>[\s\S]*?<\/style>/gi, '');
  clean = clean.replace(/<script\b[^>]*id=["']ve-editor-runtime-script["'][^>]*>[\s\S]*?<\/script>/gi, '');
  clean = clean.replace(/\sdata-editor-id=["'][^"']*["']/gi, '');
  return clean;
}

/**
 * Safely compacts HTML without ever damaging <script>, <style>, <template>, <pre>, or <textarea>.
 */
export function compactHtmlSafely(rawHtml: string): string {
  const cleaned = stripEditorArtifacts(rawHtml || '');
  if (!cleaned.trim()) return '';

  const preserved: string[] = [];
  const mask = (m: string) => {
    const id = `__VE_KEEP_${preserved.length}__`;
    preserved.push(m);
    return id;
  };

  let work = cleaned;
  work = work.replace(/<(script|style|template|pre|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, mask);
  // Collapse inter-tag excessive newlines/indentation safely
  work = work
    .replace(/>\s{2,}</g, '>\n<')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  work = work.replace(/__VE_KEEP_(\d+)__/g, (_, i) => preserved[Number(i)] ?? '');
  return work;
}

/**
 * Assigns deterministic data-editor-id="ve-N" attributes directly to opening HTML tags
 * while preserving <template>, <script>, <style>, Vue/Alpine directives (v-for, :class, @click, {{...}}).
 */
export function instrumentHtmlForEditor(rawHtml: string): string {
  const clean = stripEditorArtifacts(rawHtml || '');
  if (!clean.trim()) return '';

  const { masked, restore } = protectSensitiveBlocks(clean);
  let counter = 0;

  // Match HTML opening tags (excluding closing tags, comments, doctype, and sensitive/ignored tags)
  const tagRegex = /<([a-zA-Z][a-zA-Z0-9-]*)(\s(?:[^"'<>]|"[^"]*"|'[^']*')*)?(\/?)>/g;

  const instrumented = masked.replace(tagRegex, (fullMatch, rawTag: string, rawAttrs: string = '', selfClose: string = '') => {
    const tag = rawTag.toLowerCase();
    if (IGNORED_TAGS.has(tag)) {
      return fullMatch;
    }
    const id = `ve-${counter++}`;
    return `<${rawTag}${rawAttrs} data-editor-id="${id}"${selfClose}>`;
  });

  return restore(instrumented);
}

/**
 * Builds the isolated iframe srcDoc with the Live Element Picker runtime script & visual overlays.
 */
export function buildPreviewSrcDoc(instrumentedHtml: string): string {
  const baseHtml = instrumentedHtml?.trim()
    ? instrumentedHtml
    : `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><style>body{font-family:'Cairo',sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8fafc;color:#334155;text-align:center;padding:24px}</style></head><body><div><h2 data-editor-id="ve-0">لا يوجد كود HTML مخصص بعد</h2><p data-editor-id="ve-1">اختر قالباً جاهزاً أو ألصق كود التصميم للبدء بالتعديل المرئي المباشر.</p></div></body></html>`;

  const editorStyle = `<style id="ve-editor-runtime-style">
    [data-ve-hover="true"] {
      outline: 2px dashed #6366f1 !important;
      outline-offset: 2px !important;
      cursor: crosshair !important;
    }
    [data-ve-selected="true"] {
      outline: 2.5px solid #f59e0b !important;
      outline-offset: 2px !important;
      box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.22) !important;
    }
    #ve-floating-badge {
      position: fixed;
      z-index: 2147483647;
      pointer-events: none;
      background: #0f172a;
      color: #f8fafc;
      font-family: 'Cairo', system-ui, sans-serif;
      font-size: 11px;
      font-weight: 800;
      padding: 3px 9px;
      border-radius: 8px;
      border: 1px solid rgba(245, 158, 11, 0.7);
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.35);
      white-space: nowrap;
      direction: rtl;
      display: none;
    }
    #ve-floating-badge.is-hover {
      background: #312e81;
      border-color: #818cf8;
    }
  </style>`;

  const editorScript = `<script id="ve-editor-runtime-script">
  (function() {
    var pickerEnabled = true;
    var selectedEl = null;
    var hoveredEl = null;
    var badge = null;

    var ICON_KEYWORDS = ${JSON.stringify(KNOWN_ICON_KEYWORDS)};

    function ensureBadge() {
      if (!badge) {
        badge = document.createElement('div');
        badge.id = 've-floating-badge';
        document.body && document.body.appendChild(badge);
      }
      return badge;
    }

    function rgbToHex(colorStr) {
      if (!colorStr) return '';
      if (colorStr === 'transparent' || colorStr === 'rgba(0, 0, 0, 0)') return '';
      var m = colorStr.match(/rgba?\\((\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)/i);
      if (!m) return colorStr.startsWith('#') ? colorStr : '';
      var r = parseInt(m[1], 10).toString(16).padStart(2, '0');
      var g = parseInt(m[2], 10).toString(16).padStart(2, '0');
      var b = parseInt(m[3], 10).toString(16).padStart(2, '0');
      return '#' + r + g + b;
    }

    function extractIconTokens(el) {
      if (!el) return [];
      var src = ((el.className && typeof el.className === 'string' ? el.className : '') + ' ' +
        (el.getAttribute('href') || '') + ' ' +
        (el.getAttribute('aria-label') || '') + ' ' +
        (el.innerHTML || '').slice(0, 400)).toLowerCase();
      var found = [];
      for (var i = 0; i < ICON_KEYWORDS.length; i++) {
        if (src.indexOf(ICON_KEYWORDS[i]) !== -1 && found.indexOf(ICON_KEYWORDS[i]) === -1) {
          found.push(ICON_KEYWORDS[i]);
        }
      }
      if (src.indexOf('wa.me') !== -1 && found.indexOf('whatsapp') === -1) found.push('whatsapp');
      if (src.indexOf('tel:') !== -1 && found.indexOf('phone') === -1) found.push('phone');
      return found;
    }

    function getLocationLabel(el) {
      var cur = el;
      while (cur && cur !== document.body) {
        var tag = (cur.tagName || '').toLowerCase();
        var cls = (typeof cur.className === 'string' ? cur.className : '').toLowerCase();
        var id = (cur.id || '').toLowerCase();
        if (tag === 'header' || tag === 'nav' || cls.indexOf('header') !== -1 || cls.indexOf('navbar') !== -1 || id.indexOf('header') !== -1) {
          return 'في الشريط العلوي';
        }
        if (tag === 'footer' || cls.indexOf('footer') !== -1 || id.indexOf('footer') !== -1) {
          return 'في التذييل';
        }
        if (cls.indexOf('hero') !== -1 || cls.indexOf('banner') !== -1 || id.indexOf('hero') !== -1) {
          return 'في القسم الرئيسي';
        }
        if (cls.indexOf('card') !== -1 || cls.indexOf('item') !== -1 || cls.indexOf('menu') !== -1 || tag === 'article') {
          return 'في بطاقة المحتوى';
        }
        if (tag === 'section' || tag === 'main') {
          return 'في القسم الرئيسي';
        }
        cur = cur.parentElement;
      }
      return 'في محتوى الصفحة';
    }

    function getHumanTitle(el, iconTokens) {
      var tag = (el.tagName || '').toLowerCase();
      var text = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
      var shortText = text.length > 26 ? text.slice(0, 26) + '…' : text;

      if (tag === 'img') {
        var alt = (el.getAttribute('alt') || '').trim();
        return alt ? ('صورة: ' + alt.slice(0, 24)) : 'صورة';
      }
      if (iconTokens.indexOf('whatsapp') !== -1) return shortText ? ('زر واتساب: ' + shortText) : 'أيقونة/زر واتساب';
      if (iconTokens.indexOf('phone') !== -1) return shortText ? ('زر اتصال: ' + shortText) : 'أيقونة/زر اتصال';
      if (iconTokens.indexOf('instagram') !== -1) return 'أيقونة إنستغرام';
      if (iconTokens.indexOf('bars') !== -1 || iconTokens.indexOf('menu') !== -1) return 'زر القائمة';
      if (iconTokens.indexOf('cart') !== -1 || iconTokens.indexOf('bag') !== -1) return shortText ? ('زر السلة: ' + shortText) : 'زر السلة';

      var map = {
        h1: 'عنوان رئيسي',
        h2: 'عنوان قسم',
        h3: 'عنوان فرعي',
        h4: 'عنوان فرعي',
        h5: 'عنوان صغير',
        h6: 'عنوان صغير',
        p: 'فقرة نصية',
        span: 'نص',
        a: 'رابط',
        button: 'زر',
        li: 'عنصر قائمة',
        svg: 'أيقونة',
        i: 'أيقونة',
        header: 'الشريط العلوي',
        nav: 'شريط التنقل',
        footer: 'التذييل',
        section: 'قسم',
        article: 'بطاقة',
        div: 'حاوية',
        ul: 'قائمة',
        input: 'حقل إدخال',
        label: 'تسمية'
      };
      var base = map[tag] || ('عنصر (' + tag + ')');
      return shortText ? (base + ': «' + shortText + '»') : base;
    }

    function isLargeContainer(el) {
      var tag = (el.tagName || '').toLowerCase();
      if (['header', 'footer', 'main', 'section', 'nav', 'body', 'html'].indexOf(tag) !== -1) return true;
      if (tag === 'div' || tag === 'article' || tag === 'ul') {
        var rect = el.getBoundingClientRect();
        if (rect.width > window.innerWidth * 0.82 && rect.height > 140 && el.children.length >= 2) {
          return true;
        }
      }
      return false;
    }

    function resolveBestTarget(rawTarget, clientX, clientY) {
      var candidate = rawTarget;
      if (typeof clientX === 'number' && typeof clientY === 'number' && document.elementsFromPoint) {
        var stack = document.elementsFromPoint(clientX, clientY);
        for (var i = 0; i < stack.length; i++) {
          var node = stack[i];
          if (!node || node.id === 've-floating-badge' || node === document.body || node === document.documentElement) continue;
          var tagged = node.closest ? node.closest('[data-editor-id]') : null;
          if (!tagged) continue;
          var t = (tagged.tagName || '').toLowerCase();
          // If user clicked an icon inside a button/link, select the button/link if small & interactive
          if ((t === 'path' || t === 'circle' || t === 'rect' || t === 'line' || t === 'polyline' || t === 'polygon') && tagged.closest('svg')) {
            tagged = tagged.closest('button[data-editor-id], a[data-editor-id], svg[data-editor-id]') || tagged;
          }
          if (!isLargeContainer(tagged)) {
            return tagged;
          }
          if (!candidate || candidate === document.body) {
            candidate = tagged;
          }
        }
      }
      if (candidate && candidate.closest) {
        return candidate.closest('[data-editor-id]');
      }
      return null;
    }

    function positionBadge(el, isHover) {
      var b = ensureBadge();
      if (!el || !b) {
        if (b) b.style.display = 'none';
        return;
      }
      var rect = el.getBoundingClientRect();
      var tokens = extractIconTokens(el);
      b.textContent = getHumanTitle(el, tokens);
      b.className = isHover ? 'is-hover' : '';
      b.style.display = 'block';
      var top = Math.max(6, rect.top - 28);
      var left = Math.min(window.innerWidth - 180, Math.max(6, rect.left));
      b.style.top = top + 'px';
      b.style.left = left + 'px';
    }

    function serializeElement(el) {
      var targetId = el.getAttribute('data-editor-id') || '';
      var tag = (el.tagName || '').toLowerCase();
      var allSameTag = Array.prototype.slice.call(document.querySelectorAll(tag));
      var idx = allSameTag.indexOf(el);
      var cs = window.getComputedStyle(el);
      var tokens = extractIconTokens(el);
      var parentWithId = el.parentElement ? el.parentElement.closest('[data-editor-id]') : null;
      if (parentWithId === document.body || parentWithId === document.documentElement) parentWithId = null;

      var align = cs.textAlign || 'start';
      if (align === 'end') align = document.dir === 'rtl' ? 'left' : 'right';
      if (['right', 'center', 'left', 'start'].indexOf(align) === -1) align = 'start';

      var rawSnippet = (el.outerHTML || '').replace(/\\sdata-ve-(?:hover|selected)=["'][^"']*["']/g, '');
      if (rawSnippet.length > 900) rawSnippet = rawSnippet.slice(0, 900) + '…';

      return {
        targetId: targetId,
        tag: tag,
        index: idx,
        text: (el.innerText || el.textContent || '').trim(),
        humanTitle: getHumanTitle(el, tokens),
        locationLabel: getLocationLabel(el),
        icon: tokens[0] || '',
        iconTokens: tokens,
        outerHtmlSnippet: rawSnippet,
        hasParent: Boolean(parentWithId),
        parentTargetId: parentWithId ? parentWithId.getAttribute('data-editor-id') : undefined,
        isImage: tag === 'img',
        imgSrc: tag === 'img' ? (el.getAttribute('src') || '') : undefined,
        computedStyle: {
          fontSize: Math.round(parseFloat(cs.fontSize) || 16),
          fontWeight: String(cs.fontWeight || '400'),
          textAlign: align,
          color: rgbToHex(cs.color),
          backgroundColor: rgbToHex(cs.backgroundColor),
          borderColor: rgbToHex(cs.borderColor),
          borderRadius: Math.round(parseFloat(cs.borderRadius) || 0)
        }
      };
    }

    function selectElement(el) {
      if (selectedEl && selectedEl !== el) {
        selectedEl.removeAttribute('data-ve-selected');
      }
      if (hoveredEl) {
        hoveredEl.removeAttribute('data-ve-hover');
        hoveredEl = null;
      }
      selectedEl = el;
      if (!el) {
        if (badge) badge.style.display = 'none';
        window.parent.postMessage({ type: 'VE_ELEMENT_SELECTED', payload: null }, '*');
        return;
      }
      el.setAttribute('data-ve-selected', 'true');
      positionBadge(el, false);
      window.parent.postMessage({ type: 'VE_ELEMENT_SELECTED', payload: serializeElement(el) }, '*');
    }

    document.addEventListener('mousemove', function(e) {
      if (!pickerEnabled) return;
      var target = resolveBestTarget(e.target, e.clientX, e.clientY);
      if (target === hoveredEl) return;
      if (hoveredEl && hoveredEl !== selectedEl) {
        hoveredEl.removeAttribute('data-ve-hover');
      }
      hoveredEl = target;
      if (hoveredEl && hoveredEl !== selectedEl) {
        hoveredEl.setAttribute('data-ve-hover', 'true');
        positionBadge(hoveredEl, true);
      } else if (selectedEl) {
        positionBadge(selectedEl, false);
      } else if (badge) {
        badge.style.display = 'none';
      }
    }, true);

    document.addEventListener('mouseleave', function() {
      if (hoveredEl && hoveredEl !== selectedEl) {
        hoveredEl.removeAttribute('data-ve-hover');
      }
      hoveredEl = null;
      if (selectedEl) {
        positionBadge(selectedEl, false);
      } else if (badge) {
        badge.style.display = 'none';
      }
    });

    document.addEventListener('click', function(e) {
      if (!pickerEnabled) return;
      e.preventDefault();
      e.stopPropagation();
      var target = resolveBestTarget(e.target, e.clientX, e.clientY);
      if (target) {
        selectElement(target);
      }
    }, true);

    document.addEventListener('submit', function(e) {
      if (!pickerEnabled) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    window.addEventListener('scroll', function() {
      if (selectedEl) positionBadge(selectedEl, false);
    }, true);

    window.addEventListener('message', function(e) {
      var msg = e.data || {};
      if (msg.type === 'VE_SET_PICKER_MODE') {
        pickerEnabled = Boolean(msg.enabled);
        if (!pickerEnabled && hoveredEl) {
          hoveredEl.removeAttribute('data-ve-hover');
          hoveredEl = null;
        }
      } else if (msg.type === 'VE_SELECT_BY_ID' && msg.targetId) {
        var found = document.querySelector('[data-editor-id="' + msg.targetId + '"]');
        if (found) selectElement(found);
      } else if (msg.type === 'VE_SELECT_PARENT') {
        if (selectedEl && selectedEl.parentElement) {
          var parent = selectedEl.parentElement.closest('[data-editor-id]');
          if (parent && parent !== document.body && parent !== document.documentElement) {
            selectElement(parent);
          }
        }
      } else if (msg.type === 'VE_CLEAR_SELECTION') {
        selectElement(null);
      }
    });

    window.parent.postMessage({ type: 'VE_IFRAME_READY' }, '*');
  })();
  </script>`;

  let result = baseHtml;
  if (/<\/head>/i.test(result)) {
    result = result.replace(/<\/head>/i, `${editorStyle}\n</head>`);
  } else {
    result = `${editorStyle}\n${result}`;
  }

  if (/<\/body>/i.test(result)) {
    result = result.replace(/<\/body>/i, `${editorScript}\n</body>`);
  } else {
    result = `${result}\n${editorScript}`;
  }

  return result;
}

/**
 * Applies one or more structured VisualDomOperations directly to the instrumented HTML
 * using DOMParser (preserving <template>, Vue/Alpine directives, <script>, and <style> via masking),
 * and returns clean, un-instrumented HTML ready for saving or re-instrumenting.
 */
export function applyVisualOperationsToHtml(
  rawHtml: string,
  operations: VisualDomOperation[]
): { html: string; appliedCount: number; errors: string[] } {
  if (!rawHtml?.trim() || !Array.isArray(operations) || operations.length === 0) {
    return { html: rawHtml, appliedCount: 0, errors: [] };
  }

  const instrumented = instrumentHtmlForEditor(rawHtml);
  const { masked, restore } = protectSensitiveBlocks(instrumented);

  const parser = new DOMParser();
  const doc = parser.parseFromString(masked, 'text/html');
  let appliedCount = 0;
  const errors: string[] = [];

  for (const op of operations) {
    if (!op || !op.targetId) {
      errors.push('عملية بدون معرّف عنصر مستهدف.');
      continue;
    }

    const safeId = op.targetId.replace(/[^a-zA-Z0-9_-]/g, '');
    const el = doc.querySelector(`[data-editor-id="${safeId}"]`) as HTMLElement | null;
    if (!el) {
      errors.push(`لم يتم العثور على العنصر (${safeId}).`);
      continue;
    }

    // Safety guard: verify tag and icon tokens when provided so sibling icons are never touched by mistake
    if (op.expectedTag && el.tagName.toLowerCase() !== op.expectedTag.toLowerCase()) {
      errors.push(`تطابق الوسم غير صحيح للعنصر (${safeId}).`);
      continue;
    }
    if (op.expectedIconTokens && op.expectedIconTokens.length > 0) {
      const actualTokens = extractSpecificIconTokens(el.outerHTML);
      const overlaps = op.expectedIconTokens.some((tok) => actualTokens.includes(tok));
      if (actualTokens.length > 0 && !overlaps) {
        errors.push(`تم إيقاف التعديل لحماية عنصر بأيقونة مختلفة (${safeId}).`);
        continue;
      }
    }

    try {
      switch (op.op) {
        case 'remove': {
          el.remove();
          appliedCount++;
          break;
        }
        case 'replace_text': {
          const nextText = typeof op.text === 'string' ? op.text : '';
          // Preserve child icons (svg / i) when replacing button/link label text
          const iconChildren = Array.from(el.children).filter(
            (c) => c.tagName.toLowerCase() === 'svg' || c.tagName.toLowerCase() === 'i'
          );
          if (iconChildren.length > 0 && el.children.length === iconChildren.length) {
            const firstIcon = iconChildren[0].cloneNode(true);
            el.textContent = '';
            el.appendChild(firstIcon);
            el.appendChild(doc.createTextNode(' ' + nextText));
          } else {
            el.textContent = nextText;
          }
          appliedCount++;
          break;
        }
        case 'set_style': {
          if (op.style && typeof op.style === 'object') {
            for (const [prop, val] of Object.entries(op.style)) {
              const kebab = prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
              if (val === '' || val === null || val === undefined) {
                el.style.removeProperty(kebab);
              } else {
                el.style.setProperty(kebab, String(val));
              }
            }
            appliedCount++;
          }
          break;
        }
        case 'reset_style': {
          el.removeAttribute('style');
          appliedCount++;
          break;
        }
        case 'set_image': {
          const imgUrl = (op.imageUrl || '').trim();
          const isSafeUrl =
            /^https?:\/\//i.test(imgUrl) ||
            (imgUrl.startsWith('/') && !imgUrl.startsWith('//'));
          if (!imgUrl || !isSafeUrl) {
            errors.push('رابط الصورة غير صالح (يُسمح فقط بروابط HTTP/HTTPS الآمنة).');
            break;
          }
          if (el.tagName.toLowerCase() === 'img') {
            el.setAttribute('src', imgUrl);
          } else {
            const existingImg = el.querySelector('img');
            if (existingImg) {
              existingImg.setAttribute('src', imgUrl);
            } else {
              const img = doc.createElement('img');
              img.setAttribute('src', imgUrl);
              img.setAttribute('alt', (el.textContent || 'صورة').trim().slice(0, 60));
              img.style.maxWidth = '100%';
              img.style.borderRadius = '12px';
              img.style.objectFit = 'cover';
              img.style.display = 'block';
              img.style.marginTop = '8px';
              el.appendChild(img);
            }
          }
          appliedCount++;
          break;
        }
        case 'insert_after':
        case 'set_html': {
          if (typeof op.html === 'string' && (op.op === 'set_html' || op.html.trim())) {
            const temp = doc.createElement('div');
            temp.innerHTML = op.html;
            temp.querySelectorAll('script, iframe, object, embed, base, meta, link, style').forEach((n) => n.remove());
            temp.querySelectorAll('*').forEach((node) => {
              Array.from(node.attributes).forEach((attr) => {
                const name = attr.name.toLowerCase();
                const val = attr.value.trim().toLowerCase();
                if (name.startsWith('on') || name === 'srcdoc') {
                  node.removeAttribute(attr.name);
                } else if (
                  (name === 'href' || name === 'xlink:href' || name === 'src' || name === 'action' || name === 'formaction') &&
                  /^(?:javascript|vbscript|data:(?!image\/))/i.test(val)
                ) {
                  node.removeAttribute(attr.name);
                }
              });
            });
            if (op.op === 'insert_after') {
              el.insertAdjacentHTML('afterend', temp.innerHTML);
            } else {
              el.innerHTML = temp.innerHTML;
            }
            appliedCount++;
          }
          break;
        }
      }
    } catch (err: any) {
      errors.push(err?.message || 'فشل تطبيق العملية.');
    }
  }

  const hasDoctype = /<!doctype\s+html>/i.test(rawHtml);
  const serialized = `${hasDoctype ? '<!DOCTYPE html>\n' : ''}${doc.documentElement.outerHTML}`;
  const restored = restore(serialized);
  return {
    html: stripEditorArtifacts(restored),
    appliedCount,
    errors,
  };
}

/**
 * Extracts dominant hex colors from HTML/CSS for the Global Site Palette bar.
 */
export function extractGlobalPaletteFromHtml(rawHtml: string): GlobalSitePalette {
  const hexMatches = (rawHtml || '').match(/#[0-9a-fA-F]{6}\b/g) || [];
  const counts = new Map<string, number>();
  for (const raw of hexMatches) {
    const hex = raw.toLowerCase();
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }
  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex);

  // Extract explicit existing global palette override if present
  const bgMatch = rawHtml.match(/--ve-site-bg:\s*(#[0-9a-fA-F]{6})/i);
  const textMatch = rawHtml.match(/--ve-site-text:\s*(#[0-9a-fA-F]{6})/i);
  const primaryMatch = rawHtml.match(/--ve-site-primary:\s*(#[0-9a-fA-F]{6})/i);

  return {
    background: bgMatch?.[1] || sorted[0] || '#ffffff',
    text: textMatch?.[1] || sorted[1] || '#0f172a',
    primary: primaryMatch?.[1] || sorted[2] || '#f59e0b',
    extracted: sorted.slice(0, 8),
  };
}

/**
 * Injects or updates a clean reversible Global Site Palette style block in HTML.
 */
export function applyGlobalPaletteToHtml(
  rawHtml: string,
  updates: { background?: string; text?: string; primary?: string }
): string {
  let clean = (rawHtml || '').replace(/<style\b[^>]*id=["']ve-global-palette["'][^>]*>[\s\S]*?<\/style>/gi, '');
  const rules: string[] = [];
  const vars: string[] = [];

  if (updates.background) {
    vars.push(`--ve-site-bg: ${updates.background};`);
    rules.push(`html, body { background-color: ${updates.background} !important; }`);
  }
  if (updates.text) {
    vars.push(`--ve-site-text: ${updates.text};`);
    rules.push(`body, p, h1, h2, h3, h4, h5, h6, li, span { color: ${updates.text}; }`);
  }
  if (updates.primary) {
    vars.push(`--ve-site-primary: ${updates.primary};`);
    rules.push(`button, .btn, a.cta, [role="button"] { background-color: ${updates.primary}; border-color: ${updates.primary}; }`);
  }

  if (rules.length === 0) return clean;

  const styleBlock = `<style id="ve-global-palette">\n:root { ${vars.join(' ')} }\n${rules.join('\n')}\n</style>`;
  if (/<\/head>/i.test(clean)) {
    return clean.replace(/<\/head>/i, `${styleBlock}\n</head>`);
  }
  return `${styleBlock}\n${clean}`;
}

/**
 * Compresses large images & Ctrl+V clipboard screenshots in the browser before cloud upload
 * (resizing + WebP/JPEG encoding to guarantee fast, reliable Cloudinary uploads).
 */
export async function compressImageFileInBrowser(
  file: File | Blob,
  maxDimension: number = 1400,
  quality: number = 0.84
): Promise<{ dataUrl: string; mimeType: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر ضغط الصورة في المتصفح.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', quality);
        let mimeType = 'image/webp';
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
          mimeType = 'image/jpeg';
        }
        const sizeKb = Math.round((dataUrl.length * 3) / 4 / 1024);
        resolve({ dataUrl, mimeType, sizeKb });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export interface ReadySectionBlock {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  html: string;
}

/**
 * 1-Click Ready-Made Responsive HTML Section Blocks for the Live Visual Studio Editor.
 * Inline styles guarantee full isolation and instant visual fidelity regardless of template CSS.
 */
export const VISUAL_STUDIO_READY_BLOCKS: ReadySectionBlock[] = [
  {
    id: 'special_offer',
    title: 'بانر عرض خاص',
    subtitle: 'شريط ترويجي بارز مع نسبة خصم وزر طلب مباشر',
    badge: 'عرض 🔥',
    html: `<section dir="rtl" style="margin:20px auto;max-width:960px;padding:24px 22px;border-radius:20px;background:linear-gradient(135deg,#0f172a 0%,#312e81 60%,#4338ca 100%);color:#ffffff;font-family:'Cairo',sans-serif;box-shadow:0 16px 36px rgba(15,23,42,0.22);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
  <div style="flex:1;min-width:220px;">
    <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#f59e0b;color:#0f172a;font-size:12px;font-weight:900;margin-bottom:8px;">عرض خاص لفترة محدودة • خصم 20%</span>
    <h3 style="margin:0 0 6px;font-size:22px;font-weight:900;color:#ffffff;">استمتع بوجبتك المفضلة بسعر استثنائي</h3>
    <p style="margin:0;font-size:13px;color:#cbd5e1;line-height:1.6;">اطلب الآن مباشرة عبر المنيو الإلكتروني واحصل على توصيل سريع وخدمة فورية.</p>
  </div>
  <a href="#menu" style="display:inline-flex;align-items:center;justify-content:center;padding:12px 24px;border-radius:14px;background:#f59e0b;color:#0f172a;font-size:14px;font-weight:900;text-decoration:none;white-space:nowrap;">اطلب العرض الآن</a>
</section>`,
  },
  {
    id: 'whatsapp_bar',
    title: 'شريط تواصل واتساب سريع',
    subtitle: 'شريط أخضر أنيق للطلب أو الحجز الفوري عبر واتساب',
    badge: 'واتساب 💬',
    html: `<section dir="rtl" style="margin:18px auto;max-width:960px;padding:18px 22px;border-radius:18px;background:#ecfdf5;border:1.5px solid #6ee7b7;color:#064e3b;font-family:'Cairo',sans-serif;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;">
  <div style="flex:1;min-width:200px;">
    <strong style="display:block;font-size:16px;font-weight:900;color:#065f46;">هل ترغب بالطلب السريع أو حجز طاولة؟</strong>
    <span style="font-size:13px;color:#047857;">فريقنا متاح للرد الفوري على استفساراتكم وطلبات التوصيل عبر واتساب.</span>
  </div>
  <a href="https://wa.me/905000000000" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:11px 22px;border-radius:12px;background:#10b981;color:#ffffff;font-size:14px;font-weight:900;text-decoration:none;white-space:nowrap;">تواصل عبر واتساب</a>
</section>`,
  },
  {
    id: 'reviews_strip',
    title: 'شريط آراء الزبائن (5 نجوم)',
    subtitle: '3 بطاقات تقييم حقيقية المظهر لرفع ثقة الزبون',
    badge: 'تقييمات ⭐',
    html: `<section dir="rtl" style="margin:22px auto;max-width:960px;padding:24px 18px;border-radius:20px;background:#f8fafc;border:1px solid #e2e8f0;font-family:'Cairo',sans-serif;">
  <div style="text-align:center;margin-bottom:18px;">
    <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:12px;font-weight:800;">تقييم 4.9 / 5 من زبائننا</span>
    <h3 style="margin:8px 0 0;font-size:20px;font-weight:900;color:#0f172a;">ماذا يقول ضيوفنا عن التجربة؟</h3>
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;">
    <article style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:16px;">
      <div style="color:#f59e0b;font-size:14px;margin-bottom:6px;">★★★★★</div>
      <p style="margin:0 0 10px;font-size:13px;color:#334155;line-height:1.6;">«طعم رائع وجودة عالية جداً، والطلب وصل ساخناً ومرتباً بالكامل.»</p>
      <strong style="font-size:12px;color:#0f172a;">أحمد ك. • زبون دائم</strong>
    </article>
    <article style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:16px;">
      <div style="color:#f59e0b;font-size:14px;margin-bottom:6px;">★★★★★</div>
      <p style="margin:0 0 10px;font-size:13px;color:#334155;line-height:1.6;">«أفضل خدمة وأسرع تحضير في المنطقة، أنصح الجميع بتجربته.»</p>
      <strong style="font-size:12px;color:#0f172a;">سارة م. • تقييم موثّق</strong>
    </article>
    <article style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:16px;">
      <div style="color:#f59e0b;font-size:14px;margin-bottom:6px;">★★★★★</div>
      <p style="margin:0 0 10px;font-size:13px;color:#334155;line-height:1.6;">«أسعار ممتازة مقابل الجودة، والمنيو الإلكتروني سهل وسريع للغاية.»</p>
      <strong style="font-size:12px;color:#0f172a;">محمود ع. • زائر</strong>
    </article>
  </div>
</section>`,
  },
  {
    id: 'location_hours',
    title: 'بطاقة الموقع وساعات العمل',
    subtitle: 'العنوان، أوقات الدوام اليومية، ورقم الاتصال المباشر',
    badge: 'الموقع 📍',
    html: `<section dir="rtl" style="margin:20px auto;max-width:960px;padding:22px;border-radius:20px;background:#ffffff;border:1px solid #e2e8f0;font-family:'Cairo',sans-serif;box-shadow:0 10px 28px rgba(15,23,42,0.06);">
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;align-items:center;">
    <div>
      <span style="font-size:11px;font-weight:800;color:#4f46e5;">ساعات العمل اليومية</span>
      <h4 style="margin:4px 0 6px;font-size:16px;font-weight:900;color:#0f172a;">نستقبلكم طوال أيام الأسبوع</h4>
      <p style="margin:0;font-size:13px;color:#475569;">يومياً من 09:00 صباحاً حتى 12:00 منتصف الليل</p>
    </div>
    <div>
      <span style="font-size:11px;font-weight:800;color:#059669;">العنوان والتوصيل</span>
      <h4 style="margin:4px 0 6px;font-size:16px;font-weight:900;color:#0f172a;">الفرع الرئيسي • وسط المدينة</h4>
      <p style="margin:0;font-size:13px;color:#475569;">توصيل سريع متاح لجميع الأحياء المجاورة خلال 30 دقيقة.</p>
    </div>
    <div style="text-align:start;">
      <a href="tel:+905000000000" style="display:inline-flex;align-items:center;justify-content:center;padding:11px 20px;border-radius:12px;background:#0f172a;color:#ffffff;font-size:13px;font-weight:900;text-decoration:none;">اتصل بنا الآن</a>
    </div>
  </div>
</section>`,
  },
];

/**
 * Safely appends a ready-made HTML section right before </body> (or at the end if partial HTML)
 * without touching scripts or styles.
 */
export function appendSectionToHtml(rawHtml: string, sectionHtml: string): string {
  const safeFragment = (sectionHtml || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').trim();
  if (!safeFragment) return rawHtml;
  const clean = stripEditorArtifacts(rawHtml || '');
  if (!clean.trim()) {
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:16px;background:#f8fafc;font-family:'Cairo',sans-serif;">\n${safeFragment}\n</body></html>`;
  }
  if (/<\/body>/i.test(clean)) {
    return clean.replace(/<\/body>/i, `\n${safeFragment}\n</body>`);
  }
  return `${clean}\n${safeFragment}`;
}

