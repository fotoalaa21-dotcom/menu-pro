export type SubscriptionTier = 'basic' | 'plus' | 'pro';

export interface PlanFeatureLimits {
  tier: SubscriptionTier;
  tierNameAr: string;
  badge: string;
  // Allowed operational screens
  allowedScreens: ('qr-menu' | 'pos' | 'kds' | 'waiter' | 'delivery' | 'driver' | 'queue' | 'admin')[];
  // Specific feature toggles
  canUsePos: boolean;
  canUseKds: boolean;
  canUseWaiter: boolean;
  canUseDelivery: boolean;
  canUseQueue: boolean;
  canUseCustomDomain: boolean;
  canUseCustomHtml: boolean;
  canUseSocialStudio: boolean;
  canUseAiConsultant: boolean;
  canUseGoogleReviewsBooster: boolean;
  canOnlineOrdering: boolean;
}

/**
 * Normalizes any plan string or undefined into standard 'basic' | 'plus' | 'pro'
 * Strict priority:
 * 1. If it explicitly contains 'منيو + كاشير' or 'كاشير' or 'pos' or 'plus' or 'متوسط' without 'شامل' -> 'plus'
 * 2. If it contains 'lite' or 'basic' or 'اساس' or 'منيو فقط' -> 'basic'
 * 3. If it contains 'pro' or 'شامل' or 'احتراف' or 'enterprise' or 'vip' -> 'pro'
 */
export const normalizePlanTier = (planNameOrId?: string): SubscriptionTier => {
  if (!planNameOrId) return 'plus'; // Default fallback

  const lower = String(planNameOrId).toLowerCase().trim();

  // Basic / Lite (منيو لايت)
  if (
    lower.includes('lite') || 
    lower.includes('لايت') || 
    lower.includes('basic') || 
    lower.includes('اساس') || 
    lower.includes('أساس') || 
    lower.includes('منيو فقط') || 
    lower.includes('واتس') || 
    lower.includes('تجريب') || 
    lower.includes('trial')
  ) {
    return 'basic';
  }

  // Plus (منيو بلس +)
  if (
    lower.includes('plus') ||
    lower.includes('بلس') ||
    lower.includes('منيو +') ||
    lower.includes('منيو بلس') ||
    lower.includes('متوسط') ||
    lower.includes('كاشير') ||
    lower.includes('pos')
  ) {
    return 'plus';
  }

  // Pro (منيو برو)
  if (
    lower.includes('pro') || 
    lower.includes('برو') || 
    lower.includes('منيو برو') || 
    lower.includes('شامل') || 
    lower.includes('احتراف') || 
    lower.includes('vip') || 
    lower.includes('enterprise') || 
    lower.includes('مؤسسات') || 
    lower.includes('كامل')
  ) {
    return 'pro';
  }

  return 'plus';
};

/**
 * Get detailed feature limits for each tier
 */
export const getPlanFeatureLimits = (tierOrPlanName?: string): PlanFeatureLimits => {
  const tier = normalizePlanTier(tierOrPlanName);

  switch (tier) {
    case 'basic': // Lite (منيو لايت - الطلب من المنيو الى واتس أب)
      return {
        tier: 'basic',
        tierNameAr: 'منيو لايت (الطلب من المنيو الى واتس أب)',
        badge: 'منيو لايت 📱',
        allowedScreens: ['qr-menu', 'admin'],
        canUsePos: false,
        canUseKds: false,
        canUseWaiter: false,
        canUseDelivery: false,
        canUseQueue: false,
        canUseCustomDomain: false,
        canUseCustomHtml: false,
        canUseSocialStudio: true,
        canUseAiConsultant: true,
        canUseGoogleReviewsBooster: true,
        canOnlineOrdering: true, // WhatsApp Cart allowed
      };

    case 'plus': // Plus (منيو بلس + - إدارة الطلبات من لوحة التحكم)
      return {
        tier: 'plus',
        tierNameAr: 'منيو بلس + (كاشير POS + منيو)',
        badge: 'منيو بلس + 🖥️',
        allowedScreens: ['qr-menu', 'pos', 'admin'],
        canUsePos: true,
        canUseKds: false,
        canUseWaiter: false,
        canUseDelivery: false,
        canUseQueue: false,
        canUseCustomDomain: false,
        canUseCustomHtml: false,
        canUseSocialStudio: true,
        canUseAiConsultant: true,
        canUseGoogleReviewsBooster: true,
        canOnlineOrdering: true,
      };

    case 'pro': // Pro (منيو برو - إدارة الطلبات بجميع الميزات)
    default:
      return {
        tier: 'pro',
        tierNameAr: 'منيو برو (بجميع الميزات والأنظمة)',
        badge: 'منيو برو 🚀⭐',
        allowedScreens: ['qr-menu', 'pos', 'kds', 'waiter', 'delivery', 'driver', 'queue', 'admin'],
        canUsePos: true,
        canUseKds: true,
        canUseWaiter: true,
        canUseDelivery: true,
        canUseQueue: true,
        canUseCustomDomain: true,
        canUseCustomHtml: true,
        canUseSocialStudio: true,
        canUseAiConsultant: true,
        canUseGoogleReviewsBooster: true,
        canOnlineOrdering: true,
      };
  }
};

/**
 * Check if a specific feature is permitted for a given plan
 */
export const isPlanFeatureAllowed = (
  feature: keyof Omit<PlanFeatureLimits, 'tier' | 'tierNameAr' | 'badge' | 'allowedScreens'>,
  planNameOrTier?: string
): boolean => {
  const limits = getPlanFeatureLimits(planNameOrTier);
  return Boolean(limits[feature]);
};

/**
 * Creates a pre-filled direct WhatsApp upgrade message URL for Menu Pro Support
 */
export const getWhatsAppUpgradeUrl = (
  restaurantName: string = 'مطعمي',
  currentTierName: string = 'منيو + كاشير',
  requestedFeature: string = 'ترقية الباقة الشاملة Pro'
) => {
  const phone = '905527944208'; // Official Menu Pro WhatsApp
  const text = `مرحباً فريق الدعم الفني لـ Menu Pro 👋\nأنا صاحب مطعم: [${restaurantName}].\nباقتي الحالية: [${currentTierName}].\nأرغب في ترقية الباقة لفتح وتفعيل ميزة: [${requestedFeature}].\nيرجى تزويدي بفرق السداد وتفعيل الميزة فوراً. شكراً! 🚀`;
  return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
};
