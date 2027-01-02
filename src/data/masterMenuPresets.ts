import { SAMPLE_HTML_TEMPLATES } from './htmlTemplates';
import { defaultRestaurantsDatabase } from './restaurantsDb';
import type { Category, MenuItem } from '../types';

export type PresetCategory = 'مطاعم' | 'كافيهات' | 'حلويات' | 'وجبات سريعة';
export type PresetRunMode = 'html_standalone' | 'interactive_menu';

export interface MasterMenuPreset {
  id: string;
  name: string;
  category: PresetCategory;
  runMode: PresetRunMode;
  summary: string;
  recommendedPlan: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  sampleCategories: Category[];
  sampleItems: MenuItem[];
  previewHtml: string;
  coverImage?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMenuPresetPreviewHtml(params: {
  name: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  coverImage?: string;
  categories: Category[];
  items: MenuItem[];
}): string {
  const {
    name,
    subtitle,
    primaryColor,
    secondaryColor,
    backgroundColor,
    textColor,
    coverImage,
    categories,
    items,
  } = params;

  const visibleCats = categories.filter((c) => c.id !== 'all').slice(0, 5);
  const catChips = visibleCats
    .map(
      (c, i) =>
        `<span style="display:inline-block;padding:6px 14px;border-radius:10px;font-size:12px;font-weight:700;background:${i === 0 ? primaryColor : '#FFFFFF'};color:${i === 0 ? '#FFFFFF' : '#334155'};border:1px solid ${i === 0 ? primaryColor : '#E2E8F0'};">${escapeHtml(c.name)}</span>`
    )
    .join('');

  const cards = items
    .slice(0, 6)
    .map((item) => {
      const media = item.imgUrl
        ? `<img src="${escapeHtml(item.imgUrl)}" alt="${escapeHtml(item.name)}" style="width:74px;height:74px;border-radius:12px;object-fit:cover;flex-shrink:0;" />`
        : `<div style="width:74px;height:74px;border-radius:12px;background:#F1F5F9;display:flex;align-items:center;justify-content:center;font-size:26px;flex-shrink:0;">${escapeHtml(item.icon || '🍽️')}</div>`;
      return `<article style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;padding:12px;display:flex;gap:12px;align-items:center;">
        ${media}
        <div style="flex:1;min-width:0;">
          <div style="font-size:14px;font-weight:800;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.name)}</div>
          <div style="font-size:11px;color:#64748B;margin:3px 0 6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(item.desc)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:13px;font-weight:900;color:${primaryColor};font-variant-numeric:tabular-nums;">${item.price} TL</span>
            <span style="background:${secondaryColor};color:#0F172A;font-size:10px;font-weight:800;padding:3px 10px;border-radius:7px;">أضف للسلة</span>
          </div>
        </div>
      </article>`;
    })
    .join('');

  const heroBg = coverImage
    ? `linear-gradient(135deg, rgba(90,45,130,0.88), rgba(15,23,42,0.78)), url('${escapeHtml(coverImage)}') center/cover`
    : `linear-gradient(135deg, ${escapeHtml(primaryColor)}, #3B1B58)`;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(name)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Cairo', sans-serif; background: ${escapeHtml(backgroundColor)}; color: ${escapeHtml(textColor)}; }
    .hero { background: ${heroBg}; color: #FFFFFF; padding: 30px 20px; text-align: center; }
    .wrap { max-width: 920px; margin: 0 auto; padding: 18px; }
    .cats { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
  </style>
</head>
<body>
  <header class="hero">
    <h1 style="margin:0;font-size:26px;font-weight:900;">${escapeHtml(name)}</h1>
    <p style="margin:6px auto 0;max-width:520px;font-size:13px;color:#F8FAFC;opacity:0.92;">${escapeHtml(subtitle)}</p>
  </header>
  <main class="wrap">
    <nav class="cats">${catChips}</nav>
    <section class="grid">${cards}</section>
  </main>
</body>
</html>`;
}

export const MASTER_PRESET_CATEGORIES: PresetCategory[] = [
  'مطاعم',
  'كافيهات',
  'حلويات',
  'وجبات سريعة',
];

function stripHtmlTagsForThumb(rawHtml: string): string {
  // Keep styling & structure clean without script tags in static card thumbnails
  return rawHtml.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '');
}

const htmlTemplatePresets: MasterMenuPreset[] = SAMPLE_HTML_TEMPLATES.map((tpl, idx) => {
  const category: PresetCategory =
    tpl.id === 'modern-glass'
      ? 'وجبات سريعة'
      : idx === 0
      ? 'مطاعم'
      : 'مطاعم';
  return {
    id: `html_${tpl.id}`,
    name: tpl.name.replace(/^[👑🧊]\s*/, '').trim(),
    category,
    runMode: 'html_standalone',
    summary: tpl.desc,
    recommendedPlan: idx === 0 ? 'Pro / Enterprise' : 'Plus / Pro',
    primaryColor: idx === 0 ? '#7E341B' : idx === 1 ? '#D4AF37' : '#38BDF8',
    secondaryColor: '#F59E0B',
    backgroundColor: idx === 0 ? '#FAF6F0' : '#080A10',
    textColor: idx === 0 ? '#1E1611' : '#F8FAFC',
    sampleCategories: [],
    sampleItems: [],
    previewHtml: stripHtmlTagsForThumb(tpl.code),
  };
});

const dbInteractivePresets: MasterMenuPreset[] = [
  {
    id: 'db_al_aseel_cafe',
    name: 'كافيه ومحمصة الأصيل',
    category: 'كافيهات',
    runMode: 'interactive_menu',
    summary: 'منيو تفاعلي متخصص للقهوة المختصة والمشروبات الباردة والمخبوزات مع تصنيفات سريعة وأسعار بالليرة.',
    recommendedPlan: 'Basic / Plus',
    primaryColor: '#5A2D82',
    secondaryColor: '#F59E0B',
    backgroundColor: '#F8FAFC',
    textColor: '#0F172A',
    coverImage: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=80',
    sampleCategories: defaultRestaurantsDatabase['al-aseel']?.categories || [],
    sampleItems: defaultRestaurantsDatabase['al-aseel']?.menuItems || [],
    previewHtml: buildMenuPresetPreviewHtml({
      name: 'كافيه ومحمصة الأصيل',
      subtitle: 'Specialty Coffee & Artisan Pastries • قهوة مختصة يومياً',
      primaryColor: '#5A2D82',
      secondaryColor: '#F59E0B',
      backgroundColor: '#F8FAFC',
      textColor: '#0F172A',
      coverImage: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=80',
      categories: defaultRestaurantsDatabase['al-aseel']?.categories || [],
      items: defaultRestaurantsDatabase['al-aseel']?.menuItems || [],
    }),
  },
  {
    id: 'db_shawarma_alsham',
    name: 'شاورما وبرجر الشام',
    category: 'وجبات سريعة',
    runMode: 'interactive_menu',
    summary: 'قالب وجبات سريعة عالية التحويل مع بطاقات واضحة للشاورما والبرجر والمقبلات وتكامل التوصيل.',
    recommendedPlan: 'Plus / Pro',
    primaryColor: '#4A226D',
    secondaryColor: '#F59E0B',
    backgroundColor: '#F8FAFC',
    textColor: '#0F172A',
    coverImage: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1000&q=80',
    sampleCategories: defaultRestaurantsDatabase['shawarma-alsham']?.categories || [],
    sampleItems: defaultRestaurantsDatabase['shawarma-alsham']?.menuItems || [],
    previewHtml: buildMenuPresetPreviewHtml({
      name: 'شاورما وبرجر الشام',
      subtitle: 'Authentic Shawarma & Smash Burgers • توصيل سريع',
      primaryColor: '#4A226D',
      secondaryColor: '#F59E0B',
      backgroundColor: '#F8FAFC',
      textColor: '#0F172A',
      coverImage: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1000&q=80',
      categories: defaultRestaurantsDatabase['shawarma-alsham']?.categories || [],
      items: defaultRestaurantsDatabase['shawarma-alsham']?.menuItems || [],
    }),
  },
  {
    id: 'db_sweet_corner',
    name: 'حلويات البيت الدمشقي',
    category: 'حلويات',
    runMode: 'interactive_menu',
    summary: 'قالب راقٍ لمحلات البقلاوة والكنافة والحلويات الشرقية والغربية مع عرض واضح للصور والأوزان.',
    recommendedPlan: 'Basic / Plus',
    primaryColor: '#5A2D82',
    secondaryColor: '#F59E0B',
    backgroundColor: '#FAF8F5',
    textColor: '#0F172A',
    coverImage: 'https://images.unsplash.com/photo-1579888944880-d98341245702?auto=format&fit=crop&w=1000&q=80',
    sampleCategories: defaultRestaurantsDatabase['sweet-corner']?.categories || [],
    sampleItems: defaultRestaurantsDatabase['sweet-corner']?.menuItems || [],
    previewHtml: buildMenuPresetPreviewHtml({
      name: 'حلويات البيت الدمشقي',
      subtitle: 'بقلاوة بالفستق الحلبي وكنافة نابلسية طازجة يومياً',
      primaryColor: '#5A2D82',
      secondaryColor: '#F59E0B',
      backgroundColor: '#FAF8F5',
      textColor: '#0F172A',
      coverImage: 'https://images.unsplash.com/photo-1579888944880-d98341245702?auto=format&fit=crop&w=1000&q=80',
      categories: defaultRestaurantsDatabase['sweet-corner']?.categories || [],
      items: defaultRestaurantsDatabase['sweet-corner']?.menuItems || [],
    }),
  },
  {
    id: 'preset_grills_palace',
    name: 'قصر المشاوي والستيك',
    category: 'مطاعم',
    runMode: 'interactive_menu',
    summary: 'قالب متكامل لمطاعم المشاوي والستيك والمقبلات الشرقية مع جاهزية كاملة لطلبات الصالة والتوصيل.',
    recommendedPlan: 'Pro / Enterprise',
    primaryColor: '#5A2D82',
    secondaryColor: '#F59E0B',
    backgroundColor: '#F8FAFC',
    textColor: '#0F172A',
    coverImage: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1000&q=80',
    sampleCategories: [
      { id: 'grills', name: 'المشاوي على الفحم', nameTr: 'Izgaralar', nameEn: 'Charcoal Grills', icon: '🥩' },
      { id: 'mezze', name: 'المقبلات الباردة', nameTr: 'Mezeler', nameEn: 'Cold Mezze', icon: '🥗' },
      { id: 'drinks', name: 'العصائر والمشروبات', nameTr: 'İçecekler', nameEn: 'Drinks', icon: '🥤' },
    ],
    sampleItems: [
      { id: 501, name: 'مشاوي مشكلة عائلية', nameTr: 'Karışık Izgara', nameEn: 'Mixed Grill Platter', category: 'grills', price: 680, desc: 'كباب، شيش طاووق، ريش غنم مع أرز وخضار مشوية', icon: '🥩', imgUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 502, name: 'متبل باذنجان بالرمان', nameTr: 'Patlıcan Mezesi', nameEn: 'Smoky Baba Ghanoush', category: 'mezze', price: 110, desc: 'باذنجان مشوي مع طحينة وزيت زيتون بكر', icon: '🥗', imgUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 503, name: 'عيران تركي طازج', nameTr: 'Yayık Ayran', nameEn: 'Fresh Ayran', category: 'drinks', price: 45, desc: 'بارد ومخفوق مع رغوة طبيعية', icon: '🥤', imgUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&auto=format&fit=crop&q=80', status: 'available' },
    ],
    previewHtml: buildMenuPresetPreviewHtml({
      name: 'قصر المشاوي والستيك',
      subtitle: 'أشهى المشاوي الشرقية والستيك الطازج على الفحم',
      primaryColor: '#5A2D82',
      secondaryColor: '#F59E0B',
      backgroundColor: '#F8FAFC',
      textColor: '#0F172A',
      coverImage: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1000&q=80',
      categories: [
        { id: 'grills', name: 'المشاوي على الفحم' },
        { id: 'mezze', name: 'المقبلات الباردة' },
        { id: 'drinks', name: 'العصائر والمشروبات' },
      ],
      items: [
        { id: 501, name: 'مشاوي مشكلة عائلية', category: 'grills', price: 680, desc: 'كباب، شيش طاووق، ريش غنم مع أرز وخضار مشوية', icon: '🥩', imgUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&auto=format&fit=crop&q=80', status: 'available' },
        { id: 502, name: 'متبل باذنجان بالرمان', category: 'mezze', price: 110, desc: 'باذنجان مشوي مع طحينة وزيت زيتون بكر', icon: '🥗', imgUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&auto=format&fit=crop&q=80', status: 'available' },
        { id: 503, name: 'عيران تركي طازج', category: 'drinks', price: 45, desc: 'بارد ومخفوق مع رغوة طبيعية', icon: '🥤', imgUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&auto=format&fit=crop&q=80', status: 'available' },
      ],
    }),
  },
  {
    id: 'preset_artisan_bakery',
    name: 'مخبز ومعجنات فيينا',
    category: 'حلويات',
    runMode: 'interactive_menu',
    summary: 'تصميم دافئ ومشرق للمخابز الحرفية والكرواسون والفطور الصباحي مع تصفية سهلة حسب القسم.',
    recommendedPlan: 'Basic / Plus',
    primaryColor: '#5A2D82',
    secondaryColor: '#F59E0B',
    backgroundColor: '#FFFDF9',
    textColor: '#0F172A',
    coverImage: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1000&q=80',
    sampleCategories: [
      { id: 'croissant', name: 'كرواسون ومخبوزات', nameTr: 'Kruvasan', nameEn: 'Croissants', icon: '🥐' },
      { id: 'cakes', name: 'كيك وتارت', nameTr: 'Pastalar', nameEn: 'Cakes & Tarts', icon: '🎂' },
      { id: 'coffee', name: 'قهوة الصباح', nameTr: 'Sabah Kahvesi', nameEn: 'Morning Coffee', icon: '☕' },
    ],
    sampleItems: [
      { id: 601, name: 'كرواسون اللوز المحمص', nameTr: 'Bademli Kruvasan', nameEn: 'Almond Croissant', category: 'croissant', price: 135, desc: 'عجينة فرنسية بالزبدة الطبيعية وكريمة اللوز', icon: '🥐', imgUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 602, name: 'تارت الفواكه الموسمية', nameTr: 'Meyveli Tart', nameEn: 'Seasonal Fruit Tart', category: 'cakes', price: 165, desc: 'كريم باتيسيير فاخر مع فواكه طازجة', icon: '🍰', imgUrl: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=400&auto=format&fit=crop&q=80', status: 'available' },
    ],
    previewHtml: buildMenuPresetPreviewHtml({
      name: 'مخبز ومعجنات فيينا',
      subtitle: 'خبز طازج يومياً وكرواسون فرنسي بالزبدة الطبيعية',
      primaryColor: '#5A2D82',
      secondaryColor: '#F59E0B',
      backgroundColor: '#FFFDF9',
      textColor: '#0F172A',
      coverImage: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1000&q=80',
      categories: [
        { id: 'croissant', name: 'كرواسون ومخبوزات' },
        { id: 'cakes', name: 'كيك وتارت' },
        { id: 'coffee', name: 'قهوة الصباح' },
      ],
      items: [
        { id: 601, name: 'كرواسون اللوز المحمص', category: 'croissant', price: 135, desc: 'عجينة فرنسية بالزبدة الطبيعية وكريمة اللوز', icon: '🥐', imgUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&auto=format&fit=crop&q=80', status: 'available' },
        { id: 602, name: 'تارت الفواكه الموسمية', category: 'cakes', price: 165, desc: 'كريم باتيسيير فاخر مع فواكه طازجة', icon: '🍰', imgUrl: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=400&auto=format&fit=crop&q=80', status: 'available' },
      ],
    }),
  },
  {
    id: 'preset_specialty_matcha',
    name: 'بار القهوة والماتشا',
    category: 'كافيهات',
    runMode: 'interactive_menu',
    summary: 'منيو أنيق وعصري لكافيهات الماتشا والقهوة الباردة مع إبراز الإضافات والحليب النباتي.',
    recommendedPlan: 'Basic / Plus',
    primaryColor: '#5A2D82',
    secondaryColor: '#F59E0B',
    backgroundColor: '#F8FAFC',
    textColor: '#0F172A',
    coverImage: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=1000&q=80',
    sampleCategories: [
      { id: 'iced', name: 'آيس كوفي', nameTr: 'Soğuk Kahve', nameEn: 'Iced Coffee', icon: '🧊' },
      { id: 'matcha', name: 'ماتشا وشاي', nameTr: 'Matcha', nameEn: 'Matcha & Tea', icon: '🍵' },
    ],
    sampleItems: [
      { id: 701, name: 'آيس سبانيش لاتيه', nameTr: 'Iced Spanish Latte', nameEn: 'Iced Spanish Latte', category: 'iced', price: 165, desc: 'دبل إسبريسو مع حليب محلى وثلج نقي', icon: '🧊', imgUrl: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 702, name: 'ماتشا لاتيه بارد', nameTr: 'Iced Matcha Latte', nameEn: 'Iced Matcha Latte', category: 'matcha', price: 185, desc: 'ماتشا يابانية فاخرة مع حليب الشوفان', icon: '🍵', imgUrl: 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=400&auto=format&fit=crop&q=80', status: 'available' },
    ],
    previewHtml: buildMenuPresetPreviewHtml({
      name: 'بار القهوة والماتشا',
      subtitle: 'مشروبات باردة وحرفية محضرة حسب طلبك',
      primaryColor: '#5A2D82',
      secondaryColor: '#F59E0B',
      backgroundColor: '#F8FAFC',
      textColor: '#0F172A',
      coverImage: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=1000&q=80',
      categories: [
        { id: 'iced', name: 'آيس كوفي' },
        { id: 'matcha', name: 'ماتشا وشاي' },
      ],
      items: [
        { id: 701, name: 'آيس سبانيش لاتيه', category: 'iced', price: 165, desc: 'دبل إسبريسو مع حليب محلى وثلج نقي', icon: '🧊', imgUrl: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=400&auto=format&fit=crop&q=80', status: 'available' },
        { id: 702, name: 'ماتشا لاتيه بارد', category: 'matcha', price: 185, desc: 'ماتشا يابانية فاخرة مع حليب الشوفان', icon: '🍵', imgUrl: 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=400&auto=format&fit=crop&q=80', status: 'available' },
      ],
    }),
  },
];

export const MASTER_MENU_PRESETS: MasterMenuPreset[] = [
  ...dbInteractivePresets,
  ...htmlTemplatePresets,
];
