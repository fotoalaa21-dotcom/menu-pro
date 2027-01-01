import { Category, MenuItem, SiteSettings } from '../types';

export type AuditSeverity = 'critical' | 'warning' | 'info';

export interface MenuAuditIssue {
  id: string;
  severity: AuditSeverity;
  category: 'contrast' | 'images' | 'pricing' | 'content' | 'translations' | 'structure';
  title: string;
  detail: string;
  itemId?: number;
}

export interface MenuAuditReport {
  issues: MenuAuditIssue[];
  criticalCount: number;
  warningCount: number;
  imageCoveragePct: number;
  descriptionCoveragePct: number;
  contrastRatio: number | null;
  checkedAt: string;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!hex || typeof hex !== 'string') return null;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return null;
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function calculateWcagContrast(fgHex?: string, bgHex?: string): number | null {
  if (!fgHex || !bgHex) return null;
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return null;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function runMenuReadinessAudit(
  menuItems: MenuItem[],
  categories: Category[],
  siteSettings: SiteSettings
): MenuAuditReport {
  const issues: MenuAuditIssue[] = [];
  const items = menuItems || [];
  const cats = (categories || []).filter((c) => c && c.id !== 'all' && !c.name?.startsWith('الكل'));

  // 1. Theme Contrast Check (Hallmark Accessibility Guard)
  const cardBg = siteSettings.aiThemeConfig?.cardBgColor || siteSettings.cardBgColor || '#ffffff';
  const textCol = siteSettings.aiThemeConfig?.textColor || siteSettings.textColor || '#1c1917';
  const contrastRatio = calculateWcagContrast(textCol, cardBg);

  if (contrastRatio !== null && contrastRatio < 4.5) {
    issues.push({
      id: 'contrast-card-text',
      severity: contrastRatio < 3 ? 'critical' : 'warning',
      category: 'contrast',
      title: `تباين لون النص مع البطاقة منخفض (${contrastRatio}:1)`,
      detail: 'يفضّل ألا يقل التباين عن 4.5:1 لضمان وضوح القراءة للزبائن في الإضاءة القوية.',
    });
  }

  // 2. Dish-level checks (pricing, images, descriptions, translations)
  const activeLanguages = siteSettings.languages || [];
  const needsTr = activeLanguages.includes('tr');
  const needsEn = activeLanguages.includes('en');

  let itemsWithImages = 0;
  let itemsWithDesc = 0;

  items.forEach((item) => {
    if (!item) return;

    if (!Number.isFinite(Number(item.price)) || Number(item.price) <= 0) {
      issues.push({
        id: `price-zero-${item.id}`,
        severity: 'critical',
        category: 'pricing',
        title: `صنف بدون سعر صالح: ${item.name}`,
        detail: 'السعر الحالي صفر أو غير محدد، مما يربك الزبون عند الإضافة للسلة.',
        itemId: item.id,
      });
    }

    const rawImg = item.imgUrl?.trim() || '';
    const isMalformedImg =
      rawImg.length > 0 &&
      (rawImg.startsWith('blob:') ||
        (!rawImg.startsWith('https://') &&
          !rawImg.startsWith('http://') &&
          !rawImg.startsWith('data:image/') &&
          !rawImg.startsWith('/')));

    if (rawImg.length > 0 && !isMalformedImg) {
      itemsWithImages += 1;
    } else if (isMalformedImg) {
      issues.push({
        id: `invalid-img-${item.id}`,
        severity: 'critical',
        category: 'images',
        title: `رابط صورة غير صالح أو مؤقت: ${item.name}`,
        detail: 'الرابط الحالي غير مدعوم أو مؤقت وقد لا يظهر للزبائن. أعد رفع الصورة أو أدخل رابط HTTPS مباشر.',
        itemId: item.id,
      });
    } else {
      issues.push({
        id: `missing-img-${item.id}`,
        severity: 'warning',
        category: 'images',
        title: `صورة مفقودة: ${item.name}`,
        detail: 'الأطباق المزوّدة بصورة واضحة تحقق معدل طلب أعلى.',
        itemId: item.id,
      });
    }

    if (item.desc && item.desc.trim().length >= 6) {
      itemsWithDesc += 1;
    } else {
      issues.push({
        id: `short-desc-${item.id}`,
        severity: 'info',
        category: 'content',
        title: `وصف مختصر أو مفقود: ${item.name}`,
        detail: 'أضف مكونات الوجبة لمساعدة الزبائن وتقليل الأسئلة للنادل.',
        itemId: item.id,
      });
    }

    if ((needsTr && !item.nameTr?.trim()) || (needsEn && !item.nameEn?.trim())) {
      issues.push({
        id: `missing-lang-${item.id}`,
        severity: 'info',
        category: 'translations',
        title: `ترجمة ناقصة: ${item.name}`,
        detail: 'فعّلت لغات إضافية في المنيو لكن هذا الصنف ينقصه الاسم المترجم.',
        itemId: item.id,
      });
    }
  });

  // 3. Empty visible categories check
  cats.forEach((cat) => {
    if (cat.hidden) return;
    const count = items.filter(
      (i) => i.category === cat.name || i.category === cat.id || i.category?.toLowerCase() === cat.id?.toLowerCase()
    ).length;
    if (count === 0) {
      issues.push({
        id: `empty-cat-${cat.id}`,
        severity: 'warning',
        category: 'structure',
        title: `قسم ظاهر بدون أصناف: ${cat.name}`,
        detail: 'يُفضل إخفاء القسم مؤقتاً أو إضافة أصناف إليه حتى لا يظهر فارغاً للزبون.',
      });
    }
  });

  const imageCoveragePct = items.length > 0 ? Math.round((itemsWithImages / items.length) * 100) : 0;
  const descriptionCoveragePct = items.length > 0 ? Math.round((itemsWithDesc / items.length) * 100) : 0;
  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    issues,
    criticalCount,
    warningCount,
    imageCoveragePct,
    descriptionCoveragePct,
    contrastRatio,
    checkedAt: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }),
  };
}
