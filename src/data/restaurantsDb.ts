import { Category, MenuItem, Order, SiteSettings } from '../types';
import { initialCategories, initialMenuItems, initialOrders, initialSiteSettings } from './initialData';

export interface RestaurantStoreData {
  slug: string;
  siteSettings: SiteSettings;
  categories: Category[];
  menuItems: MenuItem[];
  orders: Order[];
}

export const defaultRestaurantsDatabase: Record<string, RestaurantStoreData> = {
  'menu-pro': {
    slug: 'menu-pro',
    siteSettings: {
      ...initialSiteSettings,
      brandName: 'Menu Pro',
      brandSubtitle: 'المنظومة الرقمية السحابية لإدارة المطاعم ونقاط البيع الذكية',
      logoEmoji: '🍽️',
      customDomain: '',
    },
    categories: initialCategories,
    menuItems: initialMenuItems,
    orders: initialOrders,
  },
  'al-thawq': {
    slug: 'menu-pro',
    siteSettings: {
      ...initialSiteSettings,
      brandName: 'Menu Pro',
      brandSubtitle: 'المنظومة الرقمية السحابية لإدارة المطاعم ونقاط البيع الذكية',
      logoEmoji: '🍽️',
      customDomain: '',
    },
    categories: initialCategories,
    menuItems: initialMenuItems,
    orders: initialOrders,
  },
  'al-aseel': {
    slug: 'al-aseel',
    siteSettings: {
      ...initialSiteSettings,
      brandName: 'كافيه ومحمصة الأصيل',
      brandSubtitle: 'Specialty Coffee & Artisan Pastries • الفرع التجاري',
      logoEmoji: '☕',
      phone: '+90 555 987 65 43',
    },
    categories: [
      { id: 'all', name: 'الكل ☕' },
      { id: 'hot_coffee', name: 'المشروبات الساخنة ☕' },
      { id: 'cold_drinks', name: 'المشروبات الباردة 🍹' },
      { id: 'sweets', name: 'الحلويات والكيك 🍰' },
      { id: 'bakery', name: 'المخبوزات والكرواسون 🥐' },
    ],
    menuItems: [
      { id: 201, name: 'إسپرسو سينجل / دبل', category: 'hot_coffee', price: 90.00, desc: 'بن كولومبي مختص محمص طازجاً', icon: '☕', imgUrl: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 202, name: 'كابتشينو إيطالي فاخر', category: 'hot_coffee', price: 140.00, desc: 'حليب مبخر مع رغوة كثيفة ورشة كاكاو', icon: '☕', imgUrl: 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 203, name: 'سبانيش لاتيه بارد', category: 'cold_drinks', price: 160.00, desc: 'قهوة مختصة مع الحليب المكثف والثلج', icon: '🥤', imgUrl: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 204, name: 'تشيز كيك التوت الأزرق', category: 'sweets', price: 180.00, desc: 'تشيز كيك نيويورك الفاخر مع صوص التوت الطبيعي', icon: '🍰', imgUrl: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 205, name: 'كرواسون زبدة بالجبن', category: 'bakery', price: 110.00, desc: 'هش ومحشو بجبنة الموزاريلا والشيدر', icon: '🥐', imgUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&auto=format&fit=crop&q=80', status: 'available' },
    ],
    orders: [
      {
        id: 'ORD-201',
        table: 'طاولة 2',
        items: [{ name: 'كابتشينو إيطالي فاخر', qty: 2, price: 140, category: 'hot_coffee' }, { name: 'تشيز كيك التوت الأزرق', qty: 1, price: 180, category: 'sweets' }],
        total: 460.00,
        status: 'preparing',
        type: 'صالة',
        time: '01:15 م',
        customer: { name: 'ريم حسام', phone: '+905559998877', address: 'الفاتح - الطاولة 2' }
      }
    ]
  },
  'shawarma-alsham': {
    slug: 'shawarma-alsham',
    siteSettings: {
      ...initialSiteSettings,
      brandName: 'شاورما وبرجر الشام',
      brandSubtitle: 'Authentic Shawarma & Burgers • المذاق الأصيل',
      logoEmoji: '🌯',
      phone: '+90 555 777 88 99',
    },
    categories: [
      { id: 'all', name: 'الكل 🌯' },
      { id: 'shawarma', name: 'وجبات الشاورما 🌯' },
      { id: 'burgers', name: 'البرجر والساندوتش 🍔' },
      { id: 'appetizers', name: 'المقبلات والبطاطس 🍟' },
    ],
    menuItems: [
      { id: 301, name: 'وجبة شاورما دجاج عربي إكسترا', category: 'shawarma', price: 190.00, desc: 'شاورما دجاج مقطعة مع بطاطس مقلية وثومية ومخلل', icon: '🌯', imgUrl: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 302, name: 'برجر لحم أنجوس مشوي على الفحم', category: 'burgers', price: 230.00, desc: 'شريحة أنجوس 180غ مع صوص برجر خاص وجبن شيدر', icon: '🍔', imgUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 303, name: 'بطاطس ودجز متبلة بالبهارات', category: 'appetizers', price: 95.00, desc: 'مقرمشة مع صوص الرانش وصوص الجبنة الذائبة', icon: '🍟', imgUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&auto=format&fit=crop&q=80', status: 'available' },
    ],
    orders: [
      {
        id: 'ORD-301',
        table: 'طاولة 4',
        items: [{ name: 'وجبة شاورما دجاج عربي إكسترا', qty: 2, price: 190, category: 'shawarma' }],
        total: 380.00,
        status: 'ready',
        type: 'صالة',
        time: '03:00 م',
        customer: { name: 'عمر الدمشقي', phone: '+905553332211', address: 'طاولة 4' }
      }
    ]
  },
  'sweet-corner': {
    slug: 'sweet-corner',
    siteSettings: {
      ...initialSiteSettings,
      brandName: 'حلويات البيت الدمشقي',
      brandSubtitle: 'Traditional Oriental Sweets & Baklava • حلويات فاخرة',
      logoEmoji: '🍰',
      phone: '+90 555 444 33 22',
    },
    categories: [
      { id: 'all', name: 'الكل 🍰' },
      { id: 'baklava', name: 'البقلاوة المشكلة 🥮' },
      { id: 'kunafa', name: 'الكنافة النابلسية 🧀' },
      { id: 'drinks', name: 'الشاي والعصائر 🫖' },
    ],
    menuItems: [
      { id: 401, name: 'طبق بقلاوة بالفستق الحلبي الملكي', category: 'baklava', price: 260.00, desc: 'رقائق هشة محشوة بالفستق الأخضر والسمن البلدي', icon: '🥮', imgUrl: 'https://images.unsplash.com/photo-1597843797221-cf40c88b7762?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 402, name: 'كنافة خشنة بالجبنة البلدية الساخنة', category: 'kunafa', price: 180.00, desc: 'محضرة فورياً على الفحم مع القطر وماء الورد', icon: '🧀', imgUrl: 'https://images.unsplash.com/photo-1579888944880-d98341245702?w=400&auto=format&fit=crop&q=80', status: 'available' },
      { id: 403, name: 'شاي تركي خمير بالنعناع', category: 'drinks', price: 40.00, desc: 'يقدم في استكانة تقليدية زجاجية', icon: '🫖', imgUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&auto=format&fit=crop&q=80', status: 'available' },
    ],
    orders: [
      {
        id: 'ORD-401',
        table: 'طاولة 1',
        items: [{ name: 'طبق بقلاوة بالفستق الحلبي الملكي', qty: 1, price: 260, category: 'baklava' }],
        total: 260.00,
        status: 'preparing',
        type: 'صالة',
        time: '04:30 م',
        customer: { name: 'طارق عزيز', phone: '+905556667788', address: 'طاولة 1' }
      }
    ]
  }
};

export function getRestaurantByDomain(domain: string, tenantsList?: Array<{ slug?: string; customDomain?: string; name?: string }>): RestaurantStoreData | null {
  if (!domain) return null;
  const cleanDomain = domain.toLowerCase().trim().replace(/^(https?:\/\/)/, '').replace(/\/.*$/, '');

  // 1. Check customDomain in tenantsList
  if (tenantsList && tenantsList.length > 0) {
    const matchedTenant = tenantsList.find(t => 
      t.customDomain && (
        t.customDomain.toLowerCase().trim() === cleanDomain ||
        cleanDomain.includes(t.customDomain.toLowerCase().trim()) ||
        t.customDomain.toLowerCase().trim().includes(cleanDomain)
      )
    );
    if (matchedTenant && matchedTenant.slug) {
      return getRestaurantBySlug(matchedTenant.slug);
    }
  }

  // 2. Check default database entries for matching custom domain or slug
  for (const [key, data] of Object.entries(defaultRestaurantsDatabase)) {
    if (data.siteSettings.customDomain && data.siteSettings.customDomain.toLowerCase().trim() === cleanDomain) {
      return data;
    }
  }

  // 3. Check if cleanDomain starts with a subdomain matching a known slug
  const domainParts = cleanDomain.split('.');
  if (domainParts.length > 0) {
    const sub = domainParts[0];
    if (defaultRestaurantsDatabase[sub]) {
      return defaultRestaurantsDatabase[sub];
    }
  }

  return null;
}

export function getRestaurantBySlug(rawSlug: string): RestaurantStoreData {
  if (!rawSlug) return defaultRestaurantsDatabase['menu-pro'] || defaultRestaurantsDatabase['al-thawq'];
  
  const decoded = decodeURIComponent(rawSlug).toLowerCase().trim().replace(/\s+/g, '-');
  const normalizedSlug = decoded;
  
  if (defaultRestaurantsDatabase[normalizedSlug]) {
    return defaultRestaurantsDatabase[normalizedSlug];
  }

  // Search by matching key
  const matchedKey = Object.keys(defaultRestaurantsDatabase).find(k => 
    k === normalizedSlug || k.includes(normalizedSlug) || normalizedSlug.includes(k)
  );

  if (matchedKey) {
    return defaultRestaurantsDatabase[matchedKey];
  }

  return defaultRestaurantsDatabase['menu-pro'] || defaultRestaurantsDatabase['al-thawq'];
}

