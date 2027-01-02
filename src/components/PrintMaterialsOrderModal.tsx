import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Sparkles, ShoppingBag, Package, Truck, RefreshCw } from 'lucide-react';
import { SiteSettings, SaaSTenant } from '../types';
import { SafeImage } from './SafeImage';
import { FALLBACK_DISH_IMAGE, optimizeCloudinaryUrl } from '../utils/imageUpload';
import { openSafeExternalUrl, showAppToast } from '../utils/uiFeedback';
import {
  formatNumber,
  sanitizeCustomerProductName,
  splitTextWithMeasurements,
} from '../utils/formatters';
import { authorizedFetch } from '../lib/firebase';
import {
  ExchangeRatesData,
  convertCurrency,
  getLiveExchangeRates,
} from '../lib/currencyService';

interface PrintMaterialsOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  tenant?: SaaSTenant | null;
}

interface PrintProduct {
  id: string;
  sku?: string;
  name: string;
  nameEn?: string;
  description: string;
  badge: string;
  pricePerUnit: number;
  pricePerUnitUsd?: number;
  minQty: number;
  icon: string;
  imgUrl: string;
  material: string;
}

const FALLBACK_PRINT_PRODUCTS: PrintProduct[] = [
  {
    id: 'acrylic_a5_stand',
    sku: 'ACRYLIC-A5-3MM',
    name: 'ستاند طاولة أكريليك شفاف فاخر (A5)',
    nameEn: 'Luxury Acrylic Table Stand A5',
    description: 'ستاند أكريليك متين مزدوج الوجهين مع قاعدة خشبية أو أكريليك، يحمل باركود المنيو وشعار المطعم بجودة ليزر عالية.',
    badge: 'الأكثر طلباً ⭐',
    pricePerUnit: 65,
    minQty: 5,
    icon: '🪧',
    imgUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
    material: 'أكريليك نقي مقاوم للخدش سماكة 3 mm'
  },
  {
    id: 'waterproof_stickers',
    sku: 'VINYL-TBL-STICKER',
    name: 'ستيكرات طاولات فينيل ضد الماء والزيوت',
    nameEn: 'Waterproof Vinyl Table Stickers',
    description: 'لاصق فاخر مقاوم للغسيل والمنظفات مخصص للطاولات المباشرة، يشمل رقم الطاولة والباركود واسم المطعم.',
    badge: 'مقاوم 100% للزيوت 💧',
    pricePerUnit: 15,
    minQty: 20,
    icon: '🏷️',
    imgUrl: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=600&q=80',
    material: 'فينيل أوروبي لامع مع حماية حرارية Lamination'
  },
  {
    id: 'wooden_engraved_stand',
    sku: 'WOOD-LASER-STAND',
    name: 'ستاند خشبي كلاسيكي محفور بالليزر',
    nameEn: 'Laser Engraved Wooden Stand',
    description: 'قاعدة خشبية صلبة راقية مع لوح ألومنيوم مذهب ومحفور بالليزر لمطاعم الـ Fine Dining والكافيهات الفاخرة.',
    badge: 'فخامة خشب طبيعي 🪵',
    pricePerUnit: 95,
    minQty: 5,
    icon: '🪵',
    imgUrl: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=600&q=80',
    material: 'خشب زان طبيعي معالج سماكة 4 mm'
  },
  {
    id: 'entrance_poster_a3',
    sku: 'POSTER-50X70-350GR',
    name: 'بوستر حائطي للمدخل والكاشير (50x70 cm)',
    nameEn: 'Entrance & Cashier Wall Poster',
    description: 'بوستر كبير ملفت للنظر يوضع عند واجهة المطعم أو الكاشير لتوجيه الزبائن لتصفح المنيو عبر هواتفهم قبل الجلوس.',
    badge: 'جذب الزبائن 🎯',
    pricePerUnit: 45,
    minQty: 2,
    icon: '🖼️',
    imgUrl: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=600&q=80',
    material: 'ورق كوشيه 350gr مقاس 50x70 cm مع سيلوفان مطفي'
  }
];

function renderWithLtrMeasurements(text: string): React.ReactNode {
  const parts = splitTextWithMeasurements(text);
  return parts.map((part, idx) =>
    part.isMeasurement ? (
      <bdi key={idx} dir="ltr" className="inline-block font-mono font-bold mx-0.5">
        {part.text}
      </bdi>
    ) : (
      <React.Fragment key={idx}>{part.text}</React.Fragment>
    )
  );
}

function mapCatalogProduct(raw: any, index: number): PrintProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawName = String(raw.nameAr || raw.name || raw.title || raw.nameTr || '').trim();
  if (!rawName) return null;
  const price = Number(raw.priceTry ?? raw.price ?? raw.unitPrice ?? raw.basePrice ?? 0);
  const priceUsdRaw = Number(raw.priceUsd ?? raw.usdPrice ?? 0);
  const directImg =
    raw.imageUrl ||
    raw.image ||
    raw.thumbnail ||
    (Array.isArray(raw.images) ? raw.images[0] : '') ||
    FALLBACK_DISH_IMAGE;

  return {
    id: String(raw.id || raw.sku || `catalog_${index}`),
    sku: raw.sku ? String(raw.sku) : undefined,
    name: sanitizeCustomerProductName(rawName),
    nameEn: raw.nameEn ? sanitizeCustomerProductName(String(raw.nameEn)) : undefined,
    description: String(raw.descriptionAr || raw.description || raw.summary || 'منتج رسمي من كتالوج المتجر الرئيسي').trim(),
    badge: String(raw.badge || raw.category || 'كتالوج Menu Pro'),
    pricePerUnit: Number.isFinite(price) && price > 0 ? price : 50,
    pricePerUnitUsd: Number.isFinite(priceUsdRaw) && priceUsdRaw > 0 ? priceUsdRaw : undefined,
    minQty: Number(raw.minQty || raw.minOrderQty || 1) || 1,
    icon: '🖨️',
    imgUrl: optimizeCloudinaryUrl(String(directImg)),
    material: String(raw.specs || raw.material || raw.dimensions || 'مواصفات طباعة رسمية').trim(),
  };
}

export const PrintMaterialsOrderModal: React.FC<PrintMaterialsOrderModalProps> = ({
  isOpen,
  onClose,
  siteSettings,
  tenant,
}) => {
  const [products, setProducts] = useState<PrintProduct[]>(FALLBACK_PRINT_PRODUCTS);
  const [isCatalogLoading, setIsCatalogLoading] = useState(false);
  const [catalogSource, setCatalogSource] = useState<'main-site' | 'fallback'>('fallback');
  const [ratesData, setRatesData] = useState<ExchangeRatesData | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({
    acrylic_a5_stand: 10,
    waterproof_stickers: 30,
    wooden_engraved_stand: 0,
    entrance_poster_a3: 2
  });

  const [deliveryCity, setDeliveryCity] = useState<string>('إسطنبول (تسليم سريع)');
  const [notes, setNotes] = useState<string>('');
  const [isSubmittedSuccessfully, setIsSubmittedSuccessfully] = useState<boolean>(false);

  // Pull official catalog & live market USD rates from main site
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    getLiveExchangeRates().then((r) => {
      if (active) setRatesData(r);
    });
    const loadOfficialCatalog = async () => {
      setIsCatalogLoading(true);
      try {
        const res = await fetch('/api/main-site/catalog');
        if (!res.ok) return;
        const data = await res.json();
        const rawList = Array.isArray(data?.products)
          ? data.products
          : Array.isArray(data?.items)
          ? data.items
          : [];
        const mapped = rawList
          .map((item: any, idx: number) => mapCatalogProduct(item, idx))
          .filter(Boolean) as PrintProduct[];

        if (active && mapped.length > 0) {
          setProducts(mapped);
          setCatalogSource('main-site');
        }
      } catch {
        // Keep fallback catalog silently
      } finally {
        if (active) setIsCatalogLoading(false);
      }
    };
    loadOfficialCatalog();
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const getProductUnitUsd = (item: PrintProduct): number => {
    if (item.pricePerUnitUsd && item.pricePerUnitUsd > 0) {
      return Number(item.pricePerUnitUsd.toFixed(2));
    }
    return convertCurrency(item.pricePerUnit, 'TRY', 'USD', ratesData || undefined);
  };

  const totalAmount = products.reduce((sum, item) => {
    const qty = quantities[item.id] || 0;
    return sum + qty * item.pricePerUnit;
  }, 0);

  const totalAmountUsd = Number(
    products
      .reduce((sum, item) => {
        const qty = quantities[item.id] || 0;
        return sum + qty * getProductUnitUsd(item);
      }, 0)
      .toFixed(2)
  );

  const selectedCount = products.reduce((count, p) => count + ((quantities[p.id] || 0) > 0 ? 1 : 0), 0);

  const updateQuantity = (productId: string, delta: number, minQty: number) => {
    setQuantities((prev) => {
      const current = prev[productId] || 0;
      let next = current + delta;
      if (next < 0) next = 0;
      if (next > 0 && next < minQty && delta > 0) {
        next = minQty;
      }
      return { ...prev, [productId]: next };
    });
  };

  const handleProceedToPrintShop = async () => {
    const selectedProductObjects = products.filter((p) => (quantities[p.id] || 0) > 0);
    const selectedItems = selectedProductObjects
      .map((p) => {
        const qty = quantities[p.id] || 0;
        const lineUsd = Number((getProductUnitUsd(p) * qty).toFixed(2));
        return `• *${sanitizeCustomerProductName(p.name)}*: كمية (${formatNumber(qty)}) - بسعر $${formatNumber(lineUsd)} USD (${formatNumber(p.pricePerUnit * qty)} TRY)`;
      })
      .join('\n');

    const cleanWhatsapp = (siteSettings.whatsappNumber || siteSettings.phone || '905527944208').replace(/\D/g, '');
    const restaurantName = siteSettings.brandName || tenant?.name || 'مطعمنا';

    // Optional server-side sync to main site print shop (uses server x-sync-api-key if configured)
    try {
      await authorizedFetch('/api/main-site/sync-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant?.id ? String(tenant.id) : undefined,
          restaurantId: tenant?.id ? String(tenant.id) : undefined,
          customerName: restaurantName,
          customerPhone: siteSettings.phone || '',
          deliveryCity,
          notes,
          currency: 'USD',
          totalAmount: totalAmountUsd,
          totalAmountUsd,
          totalAmountTry: totalAmount,
          items: selectedProductObjects.map((p) => ({
            id: p.id,
            sku: p.sku || p.id,
            name: sanitizeCustomerProductName(p.name),
            quantity: quantities[p.id] || 0,
            unitPriceUsd: getProductUnitUsd(p),
            unitPriceTry: p.pricePerUnit,
          })),
        }),
      });
    } catch {
      // Non-blocking optional sync
    }

    const msgText = [
      `🖨️ *طلب طباعة وتجهيز ستاندات أكرليك وملصقات رسمية*`,
      `--------------------------------`,
      `🏪 *اسم المطعم:* ${restaurantName}`,
      `📍 *مدينة وعنوان التسليم:* ${deliveryCity || 'غير محدد'}`,
      `📞 *هاتف للتواصل والاستلام:* ${siteSettings.phone || 'غير محدد'}`,
      `--------------------------------`,
      `📦 *قائمة المطبوعات والكميات المحددة:*`,
      selectedItems || '• لم يتم تحديد كميات',
      `--------------------------------`,
      `💰 *الإجمالي المستحق:* $${formatNumber(totalAmountUsd)} USD (${formatNumber(totalAmount)} TRY)`,
      notes ? `📝 *ملاحظات المطبعة:* ${notes}` : '',
      `--------------------------------`,
      `يرجى تزويدنا ببيانات الدفع الإلكتروني وتأكيد موعد الشحن والتسليم. شكراً لكم! ✨`
    ].filter(Boolean).join('\n');

    const whatsappUrl = `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(msgText)}`;
    openSafeExternalUrl(whatsappUrl);
    showAppToast('تم تجهيز طلب المطبوعات وفتح واتساب بنجاح', 'success');

    setIsSubmittedSuccessfully(true);
    setTimeout(() => {
      setIsSubmittedSuccessfully(false);
      onClose();
    }, 2400);
  };

  return (
    <div className="fixed inset-0 z-[200] bg-white/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn font-cairo">
      <div className="bg-white text-slate-900 rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="bg-white p-5 sm:p-6 text-slate-900 relative border-b border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center text-2xl font-black shadow-xs shrink-0">
                🖨️
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2 flex-wrap">
                  <span>طلب طباعة ستاندات الأكرليك والملصقات الرسمية 🖨️</span>
                  <span className="text-[10px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-black">
                    {catalogSource === 'main-site' ? 'كتالوج المتجر الرسمي' : 'جودة طباعة فائقة 🌟'}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  شحن مباشر لمطعمك <span className="text-indigo-600 font-bold">({siteSettings.brandName || tenant?.name})</span> بأعلى مواصفات مقاومة للحرارة والزيوت.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600 bg-white border border-slate-200 p-3 rounded-2xl shadow-2xs font-semibold">
            <div className="flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-emerald-600" />
              <span>توصيل سريع لجميع المحافظات</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>مطابقة 100% لألوان وهوية مطعمك</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>الأسعار الرسمية بالليرة التركية (TRY)</span>
            </div>
          </div>
        </div>

        {/* Products List */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-xs font-black text-slate-800 flex items-center gap-2">
              <span>اختر المواد والكميات المطلوبة لمطعمك:</span>
              {isCatalogLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />}
            </h3>
            <span className="text-xs text-slate-500 font-bold font-mono">
              الأسعار بالليرة التركية (TRY)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {products.map((prod) => {
              const qty = quantities[prod.id] || 0;
              const isSelected = qty > 0;
              const cleanName = sanitizeCustomerProductName(prod.name);

              return (
                <div
                  key={prod.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${
                    isSelected
                      ? 'bg-amber-50/60 border-amber-400 shadow-2xs ring-1 ring-amber-400/30'
                      : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <SafeImage
                      src={prod.imgUrl}
                      fallbackSrc={FALLBACK_DISH_IMAGE}
                      alt={cleanName}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 shadow-xs"
                    />
                    <div className="flex-1 min-w-0 text-start">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full font-bold truncate">
                          {prod.badge}
                        </span>
                        <span className="text-xs font-black text-slate-900 font-mono shrink-0">
                          <bdi dir="ltr">${formatNumber(getProductUnitUsd(prod))}</bdi> / قطعة
                          <span className="text-[10px] text-slate-500 font-semibold ms-1">
                            (<bdi dir="ltr">{formatNumber(prod.pricePerUnit)} ₺</bdi>)
                          </span>
                        </span>
                      </div>
                      <h4 className="font-black text-xs text-slate-900 mt-1 leading-snug truncate">
                        {renderWithLtrMeasurements(cleanName)}
                      </h4>
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed font-medium">
                        {renderWithLtrMeasurements(prod.description)}
                      </p>
                      <span className="text-[10px] text-slate-600 block mt-1 font-semibold">
                        المادة: {renderWithLtrMeasurements(prod.material)}
                      </span>
                    </div>
                  </div>

                  {/* Quantity selector */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                    <span className="text-xs font-bold text-slate-600">
                      الكمية المطلوبة:
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQuantity(prod.id, -5, prod.minQty)}
                        className="w-8 h-8 rounded-lg bg-white border border-slate-300 hover:bg-slate-200 text-slate-800 font-bold flex items-center justify-center transition cursor-pointer"
                        title="إنقاص"
                      >
                        -
                      </button>
                      <span className="w-10 text-center font-mono font-black text-xs text-slate-900">
                        {formatNumber(qty)}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(prod.id, 5, prod.minQty)}
                        className="w-8 h-8 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center justify-center transition cursor-pointer shadow-2xs"
                        title="زيادة"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Delivery & Address notes */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 text-start">
            <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-indigo-600" />
              <span>بيانات التوصيل والشحن:</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  مدينة أو منطقة التوصيل:
                </label>
                <input
                  type="text"
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="مثلاً: إسطنبول، الفاتح، شارع فوزي باشا"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:border-indigo-500 shadow-2xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  ملاحظات إضافية للمطبعة:
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: وضع شعار المطعم بلون ذهبي مع كلمة Wi-Fi"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500 shadow-2xs"
                />
              </div>
            </div>
          </div>

        </div>

        {/* Footer & Order Summary */}
        <div className="p-4 sm:p-5 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-start">
            <div className="text-start">
              <span className="text-[11px] text-slate-500 block font-medium">إجمالي قيمة المطبوعات:</span>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-xl font-black text-slate-900 font-mono" dir="ltr">
                  ${formatNumber(totalAmountUsd)}
                </span>
                <span className="text-xs font-bold text-indigo-700">دولار (USD)</span>
                <span className="text-[11px] font-mono font-semibold text-slate-500">
                  (<bdi dir="ltr">{formatNumber(totalAmount)} ₺</bdi>)
                </span>
              </div>
            </div>

            <span className="hidden sm:inline text-slate-300">|</span>

            <div className="text-start">
              <span className="text-[11px] text-slate-500 block font-medium">المنتجات المختارة:</span>
              <span className="text-xs font-bold text-emerald-700">
                {selectedCount > 0 ? `${formatNumber(selectedCount)} أنواع مطبوعات` : 'لم يتم اختيار أي عنصر'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer border border-slate-200 shadow-2xs"
            >
              إلغاء
            </button>

            <button
              type="button"
              disabled={totalAmount <= 0}
              onClick={handleProceedToPrintShop}
              className={`w-full sm:w-auto px-6 py-2.5 rounded-xl font-black text-xs transition shadow-sm flex items-center justify-center gap-2 cursor-pointer ${
                totalAmount > 0
                  ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-200 text-slate-950 border border-amber-300 transform active:scale-95'
                  : 'bg-slate-200 text-slate-600 cursor-not-allowed border border-slate-200'
              }`}
            >
              <ShoppingBag className="w-4 h-4 text-slate-950" />
              <span>{isSubmittedSuccessfully ? 'تم فتح واتساب لإرسال الطلب ✅' : 'إرسال تفاصيل الطلب عبر الواتساب 💬'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
