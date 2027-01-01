import React, { useState, useMemo, useEffect } from 'react';
import { MenuItem, Category, SiteSettings } from '../../types';
import { 
  Utensils, Plus, Layers, Pencil, Trash2, Globe, Search, 
  CheckCircle2, XCircle, Sparkles, Filter, Eye, EyeOff, Download,
  CheckSquare, Square, AlertTriangle, ArrowUpDown, ChevronUp, ChevronDown, Check, X, ShieldAlert,
  SlidersHorizontal, Loader2, ShieldCheck, History, FileSpreadsheet
} from 'lucide-react';
import { PresetMenuImporter, isPresetItemInCategory } from '../PresetMenuImporter';
import { HorizontalScrollContainer } from '../common/HorizontalScrollContainer';
import { seninEvinPresetCatalog, PresetMenuItem } from '../../data/seninEvinCatalog';
import { ImageUploader } from '../ImageUploader';
import { BloomSwitch, HoldToConfirmButton } from '../ui/MicroInteractions';
import { MenuReadinessAuditPanel } from './MenuReadinessAuditPanel';
import { DocumentMenuImportPanel } from './DocumentMenuImportPanel';
import { getMenuChangelog, appendMenuChangelog, clearMenuChangelog, MenuChangelogEntry } from '../../utils/menuChangelog';
import { SafeImage } from '../SafeImage';
import { requestConfirmDialog, showAppToast } from '../../utils/uiFeedback';

interface AdminMenuSectionProps {
  menuItems: MenuItem[];
  categories: Category[];
  siteSettings: SiteSettings;
  isSuperAdmin?: boolean;
  isItemModalOpen?: boolean;
  editingItem?: MenuItem | null;
  onCloseItemModal?: () => void;
  onSaveItem?: (itemData: Partial<MenuItem>) => void;
  restaurantId?: string;
  onOpenAddItemModal: (itemId?: number) => void;
  onOpenAddCategoryModal: () => void;
  onDeleteMenuItem: (id: number) => void;
  onBulkDeleteMenuItems?: (ids: number[]) => void;
  onToggleMenuItemStatus?: (id: number) => void;
  onToggleCategoryVisibility?: (categoryId: string) => void;
  onReorderCategory?: (categoryId: string, direction: 'up' | 'down') => void;
  onDeleteCategory?: (categoryId: string) => void;
  onImportMenuItems?: (newItems: Omit<MenuItem, 'id'>[]) => void;
  onOpenQuickMenu60s?: () => void;
}

// Preset Catalog Category Groups for the Smart Import Wizard
interface CatalogCategoryDef {
  id: string;
  nameAr: string;
  nameTr: string;
  icon: string;
  badge: string;
  desc: string;
}

const CATALOG_CATEGORY_DEFS: CatalogCategoryDef[] = [
  {
    id: 'doner_shawarma',
    nameAr: 'الشاورما والدونر التركي',
    nameTr: 'Döner & Şavarma',
    icon: '🌯',
    badge: 'الأكثر طلباً',
    desc: 'شاورما دجاج، دونر لحم، وجبات عربي دبل وسوبر، صوصات ثوم ودبس رمان'
  },
  {
    id: 'burgers',
    nameAr: 'البرجر والسلايدرز',
    nameTr: 'Burgerler & Slider',
    icon: '🍔',
    badge: 'سريع التحضير',
    desc: 'برجر لحم أنغوس، برجر دجاج كرسبي، ميني برجر سلايدرز، صوص المشروم والجبنة'
  },
  {
    id: 'chicken_meals',
    nameAr: 'وجبات الغربي والبروستد والدجاج',
    nameTr: 'Tavuk & Broasted Menüleri',
    icon: '🍗',
    badge: 'وجبات عائلية',
    desc: 'بروستد مقرمش ذهبي، إسكالوب، فاهيتا، كوردون بلو، زنجر ستريبس مع البطاطا'
  },
  {
    id: 'pizza',
    nameAr: 'البيتزا والمعجنات الإيطالية',
    nameTr: 'Pizzalar & Hamur İşleri',
    icon: '🍕',
    badge: 'أصناف متنوعة',
    desc: 'مارغريتا، بيبروني، بيتزا الخضار والدجاج، بيتزا فور تشيز بالجبنة الإيطالية'
  },
  {
    id: 'grills',
    nameAr: 'المشويات والكباب واللحوم',
    nameTr: 'Izgaralar & Kebaplar',
    icon: '🥩',
    badge: 'طعم أصيل',
    desc: 'كباب حلبي وأورفلي، شيش طاووق ع الفحم، كفتة لحم، ريش وكاستاليتا'
  },
  {
    id: 'sandwiches',
    nameAr: 'السندويشات والغربيات',
    nameTr: 'Sandviçler & Dürümler',
    icon: '🥪',
    badge: 'وجبات خفيفة',
    desc: 'فرانسيسكو، فيلادلفيا، شيش طاووق صب، ساندويش سجق وتوشكا ومكسيكي'
  },
  {
    id: 'rice_mansaf',
    nameAr: 'الأرز والمناسف والأطباق الشرقية',
    nameTr: 'Pilav & Menfese Menüleri',
    icon: '🍚',
    badge: 'عزائم ومناسبات',
    desc: 'منسف لحم ودجاج مع المكسرات، أرز كبسة وبسمتي مبهر، فريكة باللحم'
  },
  {
    id: 'appetizers',
    nameAr: 'المقبلات والبطاطا والسلطات',
    nameTr: 'Mezeler & Salatalar & Patates',
    icon: '🥗',
    badge: 'مقبلات جانبية',
    desc: 'بطاطا مقلية ومتبلة، سلطة فتوش وسيزر، حمص ومتبل، كبة مقلية وحلقات بصل'
  },
  {
    id: 'drinks_desserts',
    nameAr: 'المشروبات والحلويات والعصائر',
    nameTr: 'İçecekler & Tatlılar',
    icon: '🥤',
    badge: 'انتعاش وتحلية',
    desc: 'عصائر طبيعية فريش، موهيتو، مشروبات غازية، حلويات وكيك، شاي وقهوة'
  }
];

export const AdminMenuSection: React.FC<AdminMenuSectionProps> = ({
  menuItems = [],
  categories = [],
  siteSettings,
  isSuperAdmin,
  isItemModalOpen = false,
  editingItem = null,
  onCloseItemModal,
  onSaveItem,
  restaurantId,
  onOpenAddItemModal,
  onOpenAddCategoryModal,
  onDeleteMenuItem,
  onBulkDeleteMenuItems,
  onToggleMenuItemStatus,
  onToggleCategoryVisibility,
  onReorderCategory,
  onDeleteCategory,
  onImportMenuItems,
  onOpenQuickMenu60s,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Inline MenuItem Editor State
  const [itemName, setItemName] = useState('');
  const [itemNameTr, setItemNameTr] = useState('');
  const [itemNameEn, setItemNameEn] = useState('');
  const [itemCategory, setItemCategory] = useState('burgers');
  const [itemPrice, setItemPrice] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemDescTr, setItemDescTr] = useState('');
  const [itemDescEn, setItemDescEn] = useState('');
  const [itemImgUrl, setItemImgUrl] = useState('');
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  
  // Modals & Panels
  const [showSmartWizard, setShowSmartWizard] = useState(false);
  const [showDetailedImporter, setShowDetailedImporter] = useState(false);
  const [showDocumentImporter, setShowDocumentImporter] = useState(false);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [showMenuAudit, setShowMenuAudit] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [changelogEntries, setChangelogEntries] = useState<MenuChangelogEntry[]>(() =>
    getMenuChangelog(siteSettings?.slug)
  );
  
  // Bulk Selection State
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set());
  const [showBulkDeleteConfirmModal, setShowBulkDeleteConfirmModal] = useState(false);
  
  // Individual Delete Confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Smart Wizard State: Selected catalog category IDs and selected item preset IDs to import
  const [wizardSelectedCats, setWizardSelectedCats] = useState<Set<string>>(new Set([
    'doner_shawarma',
    'burgers',
    'chicken_meals',
    'sandwiches'
  ]));
  const [wizardSelectedPresetIds, setWizardSelectedPresetIds] = useState<Set<string>>(() => {
    const initialCats = new Set(['doner_shawarma', 'burgers', 'chicken_meals', 'sandwiches']);
    const initialIds = new Set<string>();
    seninEvinPresetCatalog.forEach(item => {
      if (initialCats.has(item.category || '') || (item.category === 'shawarma' && initialCats.has('doner_shawarma'))) {
        initialIds.add(item.presetId);
      }
    });
    return initialIds;
  });
  const [expandedWizardCats, setExpandedWizardCats] = useState<Set<string>>(new Set());
  const [wizardSearchQuery, setWizardSearchQuery] = useState('');

  // 1. Sanitize categories to strictly avoid any duplicate 'all' / 'الكل' buttons
  const sanitizedCategories = useMemo(() => {
    return (categories || []).filter(c => 
      c && 
      c.id !== 'all' && 
      c.name !== 'الكل' && 
      c.name !== 'الكل 🍽️' && 
      !c.name?.trim().startsWith('الكل')
    );
  }, [categories]);

  // Sync Inline Editor fields when editingItem or isItemModalOpen changes
  useEffect(() => {
    if (editingItem) {
      setItemName(editingItem.name || '');
      setItemNameTr(editingItem.nameTr || '');
      setItemNameEn(editingItem.nameEn || '');
      setItemCategory(editingItem.category || (sanitizedCategories[0]?.id || 'burgers'));
      setItemPrice(editingItem.price ? editingItem.price.toString() : '');
      setItemDesc(editingItem.desc || '');
      setItemDescTr(editingItem.descTr || '');
      setItemDescEn(editingItem.descEn || '');
      setItemImgUrl(editingItem.imgUrl || '');
    } else {
      setItemName('');
      setItemNameTr('');
      setItemNameEn('');
      setItemCategory(sanitizedCategories[0]?.id || 'burgers');
      setItemPrice('');
      setItemDesc('');
      setItemDescTr('');
      setItemDescEn('');
      setItemImgUrl('');
    }
  }, [editingItem, isItemModalOpen, sanitizedCategories]);

  const handleGenerateAIImage = () => {
    if (!itemName) return;
    setIsGeneratingAI(true);
    setTimeout(() => {
      const lower = itemName.toLowerCase();
      let photoUrl = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600';
      if (lower.includes('برجر') || lower.includes('burger')) {
        photoUrl = 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600';
      } else if (lower.includes('بيتزا') || lower.includes('pizza')) {
        photoUrl = 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600';
      } else if (lower.includes('شاورما') || lower.includes('دجاج') || lower.includes('لحم') || lower.includes('مشاوي') || lower.includes('كباب')) {
        photoUrl = 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600';
      } else if (lower.includes('حلى') || lower.includes('كيك') || lower.includes('وافل') || lower.includes('كريب') || lower.includes('بقلاوة')) {
        photoUrl = 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600';
      } else if (lower.includes('عصير') || lower.includes('مشروب') || lower.includes('قهوة') || lower.includes('موهيتو')) {
        photoUrl = 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600';
      } else if (lower.includes('بطاطس') || lower.includes('مقبلات') || lower.includes('سلطة')) {
        photoUrl = 'https://images.unsplash.com/photo-1576107232684-1279f390859f?w=600';
      }
      setItemImgUrl(photoUrl);
      setIsGeneratingAI(false);
    }, 1000);
  };

  // 2. Filtered menu items according to search and category selection
  const filteredItems = useMemo(() => {
    return menuItems.filter(item => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        item.name.toLowerCase().includes(q) || 
        (item.desc && item.desc.toLowerCase().includes(q)) ||
        (item.nameTr && item.nameTr.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q));

      const matchesCategory = selectedCategory === 'all' || 
        item.category === selectedCategory ||
        sanitizedCategories.find(c => c.name === selectedCategory)?.id === item.category ||
        sanitizedCategories.find(c => c.id === selectedCategory)?.name === item.category;

      return matchesSearch && matchesCategory;
    });
  }, [menuItems, searchQuery, selectedCategory, sanitizedCategories]);

  // Bulk Selection Helpers
  const isAllFilteredSelected = filteredItems.length > 0 && filteredItems.every(i => selectedItemIds.has(i.id));
  const isSomeFilteredSelected = filteredItems.some(i => selectedItemIds.has(i.id)) && !isAllFilteredSelected;

  const handleToggleSelectAll = () => {
    if (isAllFilteredSelected) {
      // Unselect filtered
      const next = new Set(selectedItemIds);
      filteredItems.forEach(i => next.delete(i.id));
      setSelectedItemIds(next);
    } else {
      // Select all filtered
      const next = new Set(selectedItemIds);
      filteredItems.forEach(i => next.add(i.id));
      setSelectedItemIds(next);
    }
  };

  const handleToggleSelectItem = (id: number) => {
    const next = new Set(selectedItemIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedItemIds(next);
  };

  const handleClearSelection = () => {
    setSelectedItemIds(new Set());
  };

  const handleExecuteBulkDelete = () => {
    const idsToDelete = Array.from(selectedItemIds);
    if (idsToDelete.length === 0) return;

    if (onBulkDeleteMenuItems) {
      onBulkDeleteMenuItems(idsToDelete);
    } else {
      idsToDelete.forEach(id => onDeleteMenuItem(id));
    }

    setChangelogEntries(
      appendMenuChangelog(
        {
          action: 'bulk_delete',
          label: `حذف جماعي (${idsToDelete.length} صنف)`,
          detail: 'تمت إزالة الأصناف المحددة من المنيو',
        },
        siteSettings?.slug
      )
    );

    setSelectedItemIds(new Set());
    setShowBulkDeleteConfirmModal(false);
  };

  // Smart Wizard: Calculate items count per catalog category group
  const catalogCategoryStats = useMemo(() => {
    const stats: Record<string, { count: number; items: PresetMenuItem[]; minPrice: number; maxPrice: number }> = {};
    
    CATALOG_CATEGORY_DEFS.forEach(catDef => {
      const items = seninEvinPresetCatalog.filter(item => isPresetItemInCategory(item, catDef.id));
      const prices = items.map(i => i.price).filter(p => p > 0);
      stats[catDef.id] = {
        count: items.length,
        items,
        minPrice: prices.length > 0 ? Math.min(...prices) : 0,
        maxPrice: prices.length > 0 ? Math.max(...prices) : 0
      };
    });

    return stats;
  }, []);

  // Items to import according to wizardSelectedPresetIds
  const wizardItemsToImport = useMemo(() => {
    return seninEvinPresetCatalog.filter(item => wizardSelectedPresetIds.has(item.presetId));
  }, [wizardSelectedPresetIds]);

  // Toggle Category Checkbox Header (Select All / Unselect All in Cat)
  const toggleWizardCategoryHeader = (catId: string) => {
    const catItems = catalogCategoryStats[catId]?.items || [];
    const isCatFullySelected = catItems.length > 0 && catItems.every(i => wizardSelectedPresetIds.has(i.presetId));

    const nextPresetIds = new Set(wizardSelectedPresetIds);
    const nextCats = new Set(wizardSelectedCats);

    if (isCatFullySelected) {
      catItems.forEach(i => nextPresetIds.delete(i.presetId));
      nextCats.delete(catId);
    } else {
      catItems.forEach(i => nextPresetIds.add(i.presetId));
      nextCats.add(catId);
    }

    setWizardSelectedPresetIds(nextPresetIds);
    setWizardSelectedCats(nextCats);
  };

  // Toggle Single Individual Item Checkbox inside a Category
  const toggleWizardIndividualItem = (presetId: string, catId: string) => {
    const nextPresetIds = new Set(wizardSelectedPresetIds);
    if (nextPresetIds.has(presetId)) {
      nextPresetIds.delete(presetId);
    } else {
      nextPresetIds.add(presetId);
    }

    const catItems = catalogCategoryStats[catId]?.items || [];
    const selectedCountInCat = catItems.filter(i => nextPresetIds.has(i.presetId)).length;

    const nextCats = new Set(wizardSelectedCats);
    if (selectedCountInCat > 0) {
      nextCats.add(catId);
    } else {
      nextCats.delete(catId);
    }

    setWizardSelectedPresetIds(nextPresetIds);
    setWizardSelectedCats(nextCats);
  };

  // Toggle Expand / Collapse Category Dishes Accordion
  const toggleExpandCategoryDishes = (catId: string) => {
    setExpandedWizardCats(prev => {
      const next = new Set(prev);
      if (next.has(catId)) {
        next.delete(catId);
      } else {
        next.add(catId);
      }
      return next;
    });
  };

  // Select / Unselect All in Wizard
  const handleWizardSelectAll = () => {
    setWizardSelectedCats(new Set(CATALOG_CATEGORY_DEFS.map(c => c.id)));
    setWizardSelectedPresetIds(new Set(seninEvinPresetCatalog.map(i => i.presetId)));
  };

  const handleWizardUnselectAll = () => {
    setWizardSelectedCats(new Set());
    setWizardSelectedPresetIds(new Set());
  };

  const handleExecuteSmartCategoryImport = () => {
    if (wizardItemsToImport.length === 0) {
      showAppToast('يرجى تحديد صنف واحد على الأقل للاستيراد!', 'warning');
      return;
    }

    if (onImportMenuItems) {
      onImportMenuItems(wizardItemsToImport);
      setChangelogEntries(
        appendMenuChangelog(
          {
            action: 'import',
            label: `استيراد ${wizardItemsToImport.length} صنف`,
            detail: 'تم استيراد أصناف من الكتالوج الجاهز',
          },
          siteSettings?.slug
        )
      );
    }

    setShowSmartWizard(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-cairo">
      {/* Hallmark Menu Readiness & WCAG Contrast Audit */}
      {showMenuAudit && (
        <MenuReadinessAuditPanel
          menuItems={menuItems}
          categories={categories}
          siteSettings={siteSettings}
          onEditItem={(itemId) => {
            setShowMenuAudit(false);
            onOpenAddItemModal(itemId);
          }}
          onClose={() => setShowMenuAudit(false)}
        />
      )}

      {/* Document-to-Markdown Menu Importer (PDF / Word / Excel / CSV via @firecrawl/anydoc) */}
      {showDocumentImporter && (
        <DocumentMenuImportPanel
          categories={categories}
          currency={siteSettings.currency}
          tenantSlug={siteSettings.slug}
          onImportMenuItems={(newItems) => {
            if (onImportMenuItems) {
              onImportMenuItems(newItems);
              setChangelogEntries(
                appendMenuChangelog(
                  {
                    action: 'import',
                    label: `استيراد ${newItems.length} صنف من ملف`,
                    detail: 'تم تحويل الملف واستيراد الأصناف بعد المراجعة',
                  },
                  siteSettings?.slug
                )
              );
            }
          }}
          onClose={() => setShowDocumentImporter(false)}
        />
      )}

      {/* Claude-Mem Local Menu Changelog Drawer */}
      {showChangelog && (
        <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-slate-700" />
              <div>
                <h3 className="font-black text-sm text-slate-900">سجل التعديلات الأخيرة على المنيو</h3>
                <p className="text-[11px] text-slate-500">ذاكرة محلية لأحدث الإضافات وتغييرات الأسعار والحذف (بدون استهلاك حصة)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {changelogEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearMenuChangelog(siteSettings?.slug);
                    setChangelogEntries([]);
                  }}
                  className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl cursor-pointer"
                >
                  مسح السجل
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowChangelog(false)}
                className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>

          {changelogEntries.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
              لم يتم تسجيل تعديلات بعد في هذه الجلسة — أي إضافة أو تعديل أو تغيير توفر سيُحفظ هنا تلقائياً.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl max-h-64 overflow-y-auto">
              {changelogEntries.map((entry) => (
                <div key={entry.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-black text-slate-900">{entry.label}</span>
                    <span className="text-slate-400 mx-2" aria-hidden="true">·</span>
                    <span className="text-slate-600">{entry.detail}</span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">{entry.timestamp}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      
      {/* 1. Category Manager Panel (إدارة وتفعيل وإخفاء أقسام المنيو بنقرة واحدة 👁️) */}
      {showCategoryManager && (
        <div className="bg-white text-slate-900 p-6 rounded-3xl border border-slate-200 shadow-xl space-y-4 animate-fadeIn">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-600" />
                <span>إدارة وتفعيل وإخفاء أقسام المنيو الرقمي 👁️</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                بضغطة زر واحدة يمكنك إخفاء أو تفعيل أي قسم بالكامل عن زبائن المنيو الرقمي دون الحاجة لحذفه من النظام.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenAddCategoryModal}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة قسم جديد</span>
              </button>
              <button
                onClick={() => setShowCategoryManager(false)}
                className="text-xs bg-white hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl font-bold transition cursor-pointer"
              >
                إغلاق ✕
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
            {sanitizedCategories.map((cat, idx) => {
              const count = menuItems.filter(i => 
                i.category === cat.name || 
                i.category === cat.id || 
                i.category?.toLowerCase() === cat.id?.toLowerCase()
              ).length;
              const isHidden = !!cat.hidden;

              return (
                <div 
                  key={cat.id} 
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    isHidden 
                      ? 'bg-white/80 border-slate-200 shadow-2xs opacity-90' 
                      : 'bg-white border-slate-200 hover:border-indigo-300 shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-2xl p-2 bg-white rounded-xl border border-slate-200 shrink-0">
                        {cat.icon || '🏷️'}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-black text-slate-900 truncate">{cat.name}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] text-slate-500 font-bold">
                            {count} أصناف
                          </span>
                          {isHidden ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                              <EyeOff className="w-3 h-3 text-amber-600" />
                              <span>مخفي عن الزبائن</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Eye className="w-3 h-3 text-emerald-600" />
                              <span>مفعّل ومعروض</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {onDeleteCategory && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await requestConfirmDialog({
                            message: `هل أنت متأكد من رغبتك في حذف قسم (${cat.name})؟`,
                            danger: true,
                          });
                          if (ok) {
                            onDeleteCategory(cat.id);
                          }
                        }}
                        className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                        title="حذف القسم"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Action Controls & Big Eye Toggle Button */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    {/* Reorder Buttons */}
                    {onReorderCategory && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onReorderCategory(cat.id, 'up')}
                          className={`p-1.5 rounded-xl border transition text-xs font-black ${
                            idx === 0 
                              ? 'opacity-30 bg-white border-slate-200 text-slate-600 cursor-not-allowed' 
                              : 'bg-white hover:bg-slate-200 border-slate-200 text-slate-700 cursor-pointer'
                          }`}
                          title="رفع الترتيب للأعلى ⬆️"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sanitizedCategories.length - 1}
                          onClick={() => onReorderCategory(cat.id, 'down')}
                          className={`p-1.5 rounded-xl border transition text-xs font-black ${
                            idx === sanitizedCategories.length - 1 
                              ? 'opacity-30 bg-white border-slate-200 text-slate-600 cursor-not-allowed' 
                              : 'bg-white hover:bg-slate-200 border-slate-200 text-slate-700 cursor-pointer'
                          }`}
                          title="تنزيل الترتيب لأسفل ⬇️"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Prominent Eye Visibility Toggle */}
                    {onToggleCategoryVisibility && (
                      <button
                        type="button"
                        onClick={() => onToggleCategoryVisibility(cat.id)}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-black border transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 ${
                          isHidden
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 shadow-sm shadow-emerald-900/20'
                            : 'bg-white hover:bg-amber-50 hover:text-amber-800 text-slate-700 border-slate-200 hover:border-amber-300'
                        }`}
                        title={isHidden ? 'إظهار وتفعيل القسم بالمنيو' : 'إخفاء القسم من المنيو الرقمي'}
                      >
                        {isHidden ? (
                          <>
                            <Eye className="w-4 h-4 text-emerald-100" />
                            <span>تفعيل وإظهار القسم بالمنيو 👁️</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-4 h-4 text-slate-500" />
                            <span>إخفاء القسم من المنيو 🚫</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500 font-bold">
            <span>
              إجمالي الأقسام: {sanitizedCategories.length} | المفعّلة: {sanitizedCategories.filter(c => !c.hidden).length} | المخفية مؤقتاً: {sanitizedCategories.filter(c => c.hidden).length}
            </span>
            <span className="text-[11px] text-indigo-600">
              💡 الأقسام المخفية لن تظهر في تطبيق الزبائن ولكن تبقى محفوظة هنا مع كافة أطباقها.
            </span>
          </div>
        </div>
      )}

      {/* 2. Smart Category Import Wizard Inline Card */}
      {showSmartWizard && (
        <div className="bg-white text-slate-900 rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 mb-6 space-y-5 animate-fadeIn w-full max-w-full">
          {/* Wizard Header */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-4 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#5A2D82]/10 text-[#5A2D82] flex items-center justify-center shrink-0">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    معالج استيراد الأقسام والمنيو الجاهز
                  </h3>
                  <span className="text-[11px] font-bold bg-[#5A2D82]/10 text-[#5A2D82] border border-[#5A2D82]/20 px-2.5 py-0.5 rounded-full font-mono tabular-nums">
                    196 صنف
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  حدد الأقسام التي ترغب بها، أو افتح أي قسم لمشاهدة وتحديد أصناف فردية بعينها دون استيراد كامل الكتالوج.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSmartWizard(false)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer border border-slate-200"
            >
              <X className="w-4 h-4" />
              <span>إغلاق المعالج</span>
            </button>
          </div>

          {/* Quick Actions Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleWizardSelectAll}
                className="px-3.5 py-2 bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تحديد الكل (196 صنف)</span>
              </button>
              <button
                type="button"
                onClick={handleWizardUnselectAll}
                className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>إلغاء التحديد</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowSmartWizard(false);
                  setShowDetailedImporter(true);
                }}
                className="text-xs font-bold text-amber-800 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>الكتالوج التفصيلي (تخصيص الأسعار صنفاً بصنف)</span>
              </button>
            </div>
          </div>

          {/* Category Cards Grid with Expandable Dishes Accordion */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CATALOG_CATEGORY_DEFS.map(catDef => {
              const stat = catalogCategoryStats[catDef.id] || { count: 0, items: [], minPrice: 0, maxPrice: 0 };
              const selectedInCat = stat.items.filter(i => wizardSelectedPresetIds.has(i.presetId));
              const isFullySelected = stat.items.length > 0 && selectedInCat.length === stat.items.length;
              const isPartiallySelected = selectedInCat.length > 0 && selectedInCat.length < stat.items.length;
              const isExpanded = expandedWizardCats.has(catDef.id);

              return (
                <div
                  key={catDef.id}
                  className={`rounded-2xl border transition-colors flex flex-col justify-between overflow-hidden ${
                    selectedInCat.length > 0 
                      ? 'bg-[#5A2D82]/[0.03] border-[#5A2D82]/40' 
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Category Header Bar */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div 
                        onClick={() => toggleWizardCategoryHeader(catDef.id)}
                        className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
                      >
                        <span className="text-xl p-2 bg-slate-50 rounded-xl border border-slate-200 shrink-0">
                          {catDef.icon}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-slate-900 truncate">{catDef.nameAr}</h4>
                          <span className="text-[11px] text-slate-500 font-medium block truncate">{catDef.nameTr}</span>
                        </div>
                      </div>

                      {/* Header Checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleWizardCategoryHeader(catDef.id)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer shrink-0 ${
                          isFullySelected 
                            ? 'bg-[#5A2D82] text-white' 
                            : isPartiallySelected
                            ? 'bg-amber-500 text-slate-950 font-black'
                            : 'border border-slate-300 bg-white text-transparent hover:border-[#5A2D82]'
                        }`}
                        title={isFullySelected ? 'إلغاء تحديد هذا القسم' : 'تحديد كافة أطباق هذا القسم'}
                      >
                        {isFullySelected ? <Check className="w-4 h-4" /> : isPartiallySelected ? '—' : null}
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {catDef.desc}
                    </p>

                    <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs gap-2">
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-mono tabular-nums font-bold ${
                        selectedInCat.length > 0
                          ? 'bg-[#5A2D82]/10 text-[#5A2D82] border border-[#5A2D82]/20'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        محدد: {selectedInCat.length} من {stat.count}
                      </span>
                      <bdi dir="ltr" className="text-[11px] text-slate-600 font-mono tabular-nums font-semibold">
                        {stat.minPrice}–{stat.maxPrice} {siteSettings.currency || 'TL'}
                      </bdi>
                    </div>

                    {/* Expand/Collapse Dishes Accordion Toggle Button */}
                    <button
                      type="button"
                      onClick={() => toggleExpandCategoryDishes(catDef.id)}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer border ${
                        isExpanded
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white hover:bg-slate-50 text-indigo-700 border-indigo-200'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {isExpanded
                          ? 'إخفاء أصناف القسم'
                          : `معاينة وتحديد الأصناف (${stat.count})`}
                      </span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* Expanded Individual Item Selection List */}
                  {isExpanded && (
                    <div className="bg-slate-50 p-3 border-t border-slate-200 space-y-2 max-h-72 overflow-y-auto">
                      <div className="text-[11px] text-slate-600 font-bold pb-1.5 border-b border-slate-200 flex justify-between items-center">
                        <span>أصناف {catDef.nameAr}</span>
                        <span className="text-[#5A2D82] font-mono tabular-nums">{selectedInCat.length} محدد</span>
                      </div>

                      <div className="space-y-1.5">
                        {stat.items.map(item => {
                          const isItemChecked = wizardSelectedPresetIds.has(item.presetId);
                          return (
                            <div
                              key={item.presetId}
                              onClick={() => toggleWizardIndividualItem(item.presetId, catDef.id)}
                              className={`p-2 rounded-xl border text-xs flex items-center justify-between gap-2.5 transition cursor-pointer select-none ${
                                isItemChecked
                                  ? 'bg-[#5A2D82]/5 border-[#5A2D82]/40 text-slate-900 font-bold'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isItemChecked}
                                  onChange={() => toggleWizardIndividualItem(item.presetId, catDef.id)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-4 h-4 accent-[#5A2D82] rounded border-slate-300 cursor-pointer shrink-0"
                                />
                                <div className="w-8 h-8 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200 flex items-center justify-center text-sm">
                                  {item.imgUrl ? (
                                    <SafeImage
                                      src={item.imgUrl}
                                      alt={item.name}
                                      className="w-full h-full object-cover"
                                      fallbackNode={<span>{item.icon || '🍽️'}</span>}
                                    />
                                  ) : (
                                    <span>{item.icon || '🍽️'}</span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <h5 className="font-bold text-xs text-slate-900 truncate">{item.name}</h5>
                                  <p className="text-[11px] text-slate-500 font-normal line-clamp-1">{item.desc || item.nameTr}</p>
                                </div>
                              </div>

                              <bdi dir="ltr" className="font-bold font-mono tabular-nums text-slate-800 text-[11px] shrink-0 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                                {item.price} {siteSettings.currency || 'TL'}
                              </bdi>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Action Footer */}
          <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-slate-700 font-semibold text-center sm:text-start">
              <span>الأقسام المحددة: <strong className="text-[#5A2D82] font-mono tabular-nums">{wizardSelectedCats.size}</strong> من {CATALOG_CATEGORY_DEFS.length}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">|</span>
              <span>الأطباق المحددة للاستيراد: <strong className="text-slate-900 font-mono tabular-nums">{wizardItemsToImport.length}</strong> صنف</span>
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setShowSmartWizard(false)}
                className="w-1/2 sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={wizardItemsToImport.length === 0}
                onClick={handleExecuteSmartCategoryImport}
                className={`w-1/2 sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                  wizardItemsToImport.length > 0
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>استيراد المحدد ({wizardItemsToImport.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Detailed Item-by-Item Importer Inline Card */}
      {showDetailedImporter && (
        <div className="bg-white text-slate-900 rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 mb-6 space-y-4 animate-fadeIn w-full max-w-full">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between gap-4">
            <h3 className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#5A2D82]" />
              <span>الكتالوج المركزي التفصيلي (تخصيص الأسعار صنفاً بصنف)</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowDetailedImporter(false)}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>إغلاق</span>
            </button>
          </div>
          <div>
            <PresetMenuImporter 
              currentMenuItems={menuItems}
              currency={siteSettings.currency}
              isSuperAdmin={isSuperAdmin}
              onImportMenuItems={(newItems) => {
                if (onImportMenuItems) {
                  onImportMenuItems(newItems);
                }
                setShowDetailedImporter(false);
              }}
            />
          </div>
        </div>
      )}

      {/* 4. Bulk Delete Confirmation Modal */}
      {showBulkDeleteConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 text-right space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center mx-auto text-2xl shadow-sm">
              🗑️
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-lg font-black text-slate-900">
                تأكيد حذف الأصناف المحددة ({selectedItemIds.size} صنف)
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                هل أنت متأكد من رغبتك في حذف <strong>({selectedItemIds.size})</strong> صنف محدد نهائياً من قائمة الطعام وقاعدة البيانات؟ هذا الإجراء لا يمكن التراجع عنه.
              </p>
            </div>

            <div className="bg-white p-3 rounded-2xl border border-slate-200 max-h-36 overflow-y-auto text-xs space-y-1 font-bold text-slate-700">
              {menuItems.filter(i => selectedItemIds.has(i.id)).slice(0, 8).map(item => (
                <div key={item.id} className="flex items-center justify-between text-[11px] py-0.5">
                  <span className="truncate">{item.name}</span>
                  <span className="text-slate-600 shrink-0 font-mono">{item.price} {siteSettings.currency}</span>
                </div>
              ))}
              {selectedItemIds.size > 8 && (
                <div className="text-center text-[10px] text-slate-600 font-bold pt-1">
                  ... و {selectedItemIds.size - 8} أصناف أخرى محددة
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirmModal(false)}
                className="w-1/2 py-2.5 bg-white hover:bg-slate-200 text-slate-700 text-xs font-black rounded-2xl transition cursor-pointer"
              >
                إلغاء التراجع
              </button>
              <button
                type="button"
                onClick={handleExecuteBulkDelete}
                className="w-1/2 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-2xl transition shadow-lg shadow-indigo-200 cursor-pointer"
              >
                نعم، احذف الأصناف المحددة 🗑️
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✏️ INLINE ITEM EDITOR CARD (Direct In-Page, Full Container Width, Responsive - No Popups) */}
      {isItemModalOpen && (
        <div className="bg-white rounded-3xl p-5 sm:p-7 border-2 border-amber-300/80 shadow-xl mb-6 space-y-6 animate-fadeIn w-full max-w-full">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-500 text-white flex items-center justify-center font-black shadow-md shrink-0">
                <Pencil className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-slate-900">
                    {editingItem ? `تعديل طبق بالمنيو: ${editingItem.name}` : 'إضافة طبق جديد بالمنيو'} ({siteSettings?.currency})
                  </h2>
                  <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-200">
                    مباشر في الصفحة 📄
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  تعديل وإضافة أصناف المنيو مباشرة داخل الصفحة وبحجم شاشة واسع ومريح دون أي نوافذ منبثقة.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseItemModal}
              className="bg-white hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>إغلاق المحرر</span>
            </button>
          </div>

          {/* Fields Grid */}
          <div className="space-y-5 text-xs">
            {/* Row 1: Dish Name (Arabic - Main) */}
            <div className="bg-white/80 p-4 sm:p-5 rounded-2xl border border-slate-200/80 space-y-3">
              <label className="block font-black text-slate-800 text-xs">
                اسم الصنف (بالعربية): <span className="text-indigo-500">*</span>
              </label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="مثال: ساندويش فرانسيسكو دجاج"
                className="w-full p-3 bg-white border border-slate-300 rounded-xl font-bold text-sm text-slate-900 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition"
              />

              {/* Multilingual Names (Turkish & English side-by-side) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    الاسم بالتركي (Türkçe):
                  </label>
                  <input
                    type="text"
                    value={itemNameTr}
                    onChange={(e) => setItemNameTr(e.target.value)}
                    placeholder="Örn: Francisco Tavuk Sandviç"
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    الاسم بالإنجليزي (English):
                  </label>
                  <input
                    type="text"
                    value={itemNameEn}
                    onChange={(e) => setItemNameEn(e.target.value)}
                    placeholder="e.g. Francisco Chicken Sandwich"
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Category & Price */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white/80 p-4 sm:p-5 rounded-2xl border border-slate-200/80">
                <label className="block font-black text-slate-800 mb-1.5">
                  القسم بالمنيو:
                </label>
                <select
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  className="w-full p-3 bg-white border border-slate-300 rounded-xl font-bold text-xs text-slate-900 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition"
                >
                  {sanitizedCategories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="bg-white/80 p-4 sm:p-5 rounded-2xl border border-slate-200/80">
                <label className="block font-black text-slate-800 mb-1.5">
                  السعر ({siteSettings?.currency}): <span className="text-indigo-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="مثال: 224"
                    className="w-full p-3 bg-white border border-slate-300 rounded-xl font-black text-sm text-slate-900 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition pl-12"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-600 bg-white px-2.5 py-1 rounded-lg">
                    {siteSettings?.currency || '₺'}
                  </span>
                </div>
              </div>
            </div>

            {/* Row 3: Descriptions */}
            <div className="bg-white/80 p-4 sm:p-5 rounded-2xl border border-slate-200/80 space-y-3">
              <div>
                <label className="block font-black text-slate-800 mb-1">
                  الوصف (بالعربية):
                </label>
                <input
                  type="text"
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="شرائح صدر دجاج مع جبنة قشقوان وصوص الفطر والمايونيز والذرة الذهبية..."
                  className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    الوصف بالتركي (Türkçe):
                  </label>
                  <input
                    type="text"
                    value={itemDescTr}
                    onChange={(e) => setItemDescTr(e.target.value)}
                    placeholder="Kaşar peyniri, mantar sosu, mayonez..."
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    الوصف بالإنجليزي (English):
                  </label>
                  <input
                    type="text"
                    value={itemDescEn}
                    onChange={(e) => setItemDescEn(e.target.value)}
                    placeholder="Tender chicken breast slices with cheese..."
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>

            {/* Row 4: Dish Image & AI Generation */}
            <div className="bg-indigo-50/60 p-4 sm:p-5 rounded-2xl border border-indigo-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span className="font-black text-slate-800 text-xs">صورة الوجبة / الطبق:</span>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAIImage}
                  disabled={!itemName || isGeneratingAI}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-xl text-xs transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {isGeneratingAI ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>توليد صورة بالذكاء الاصطناعي ✨</span>
                </button>
              </div>

              <ImageUploader
                type="dish"
                value={itemImgUrl}
                onChange={(url) => setItemImgUrl(url)}
                restaurantId={restaurantId}
                placeholder="https://... أو اختر ملفاً من جهازك"
                hint="يدعم الرفع المباشر من الجهاز، أو رابط صورة مباشر، أو الاختيار من الصور الجاهزة."
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onCloseItemModal}
              className="px-5 py-3 bg-white hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-black transition cursor-pointer"
            >
              إلغاء وتراجع
            </button>
            <button
              type="button"
              onClick={() => {
                if (!itemName || !itemPrice) return;
                if (onSaveItem) {
                  const numericPrice = parseFloat(itemPrice) || 0;
                  onSaveItem({
                    id: editingItem ? editingItem.id : undefined,
                    name: itemName,
                    nameTr: itemNameTr || undefined,
                    nameEn: itemNameEn || undefined,
                    category: itemCategory,
                    price: numericPrice,
                    desc: itemDesc,
                    descTr: itemDescTr || undefined,
                    descEn: itemDescEn || undefined,
                    imgUrl: itemImgUrl,
                    icon: '🍽️',
                    status: 'available'
                  });
                  setChangelogEntries(
                    appendMenuChangelog(
                      {
                        action: editingItem ? 'edit' : 'add',
                        label: editingItem ? `تعديل: ${itemName}` : `إضافة: ${itemName}`,
                        detail: `السعر: ${numericPrice.toFixed(2)} ${siteSettings?.currency || 'TL'}`,
                      },
                      siteSettings?.slug
                    )
                  );
                }
                if (onCloseItemModal) onCloseItemModal();
              }}
              className="px-8 py-3 bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 text-white rounded-2xl text-xs font-black shadow-lg shadow-amber-200 hover:shadow-amber-300 transition transform active:scale-95 cursor-pointer flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-white" />
              <span>حفظ الطبق بالمنيو</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Container: Header, Filters, Bulk Banner, and Menu Items Table */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
        
        {/* Header Controls */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Utensils className="w-6 h-6 text-amber-500" />
              <span>إدارة قائمة الطعام والأصناف ({menuItems.length} صنف)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تحكم بأسعار الأطباق، الصور، الأقسام، الإتاحة، وتفعيل/إخفاء الأقسام أونلاين.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Smart Category Import Wizard Button */}
            <button 
              type="button"
              onClick={() => setShowSmartWizard(true)}
              className="bg-gradient-to-r from-emerald-600 via-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-500 text-white font-black text-xs px-4 py-2.5 rounded-2xl transition-all shadow-md shadow-emerald-600/20 flex items-center gap-2 cursor-pointer border border-emerald-400/40 active:scale-95 group"
              title="معالج استيراد الأصناف بحسب الأقسام الجاهزة (شاورما، برجر، مشاوي، بيتزا...)"
            >
              <span className="text-base group-hover:scale-110 transition-transform">📥</span>
              <span>استيراد الأقسام والمنيو الجاهز</span>
              <span className="bg-emerald-950/40 text-emerald-200 border border-emerald-400/30 text-[10px] px-2 py-0.5 rounded-full font-mono font-black">
                196 صنف
              </span>
            </button>

            {/* Document Import (PDF / Word / Excel / CSV via @firecrawl/anydoc) */}
            <button
              type="button"
              onClick={() => setShowDocumentImporter((prev) => !prev)}
              className={`font-bold text-xs px-3.5 py-2.5 rounded-2xl transition flex items-center gap-1.5 cursor-pointer border ${
                showDocumentImporter
                  ? 'bg-[#5A2D82] text-white border-[#5A2D82]'
                  : 'bg-[#5A2D82]/5 text-[#5A2D82] hover:bg-[#5A2D82]/10 border-[#5A2D82]/25'
              }`}
              title="استيراد المنيو من ملف PDF أو Word أو Excel أو CSV"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>استيراد من ملف (PDF / Excel)</span>
            </button>

            {/* Category Manager Toggle Button with Eye Icon */}
            <button 
              onClick={() => setShowCategoryManager(!showCategoryManager)}
              className={`font-bold text-xs px-3.5 py-2.5 rounded-2xl transition shadow flex items-center gap-1.5 cursor-pointer ${
                showCategoryManager ? 'bg-indigo-700 text-white' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
              }`}
              title="إدارة أقسام المنيو وتفعيلها أو إخفاؤها بنقرة واحدة"
            >
              <Eye className="w-4 h-4 text-indigo-500" />
              <span>إدارة وتفعيل الأقسام ({sanitizedCategories.length})</span>
            </button>

            {/* Hallmark Menu Readiness Audit Toggle */}
            <button
              type="button"
              onClick={() => setShowMenuAudit(!showMenuAudit)}
              className={`font-bold text-xs px-3.5 py-2.5 rounded-2xl transition flex items-center gap-1.5 cursor-pointer border ${
                showMenuAudit ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-800 hover:bg-slate-50 border-slate-200'
              }`}
              title="فحص جودة المنيو وتباين الألوان والصور بدون استهلاك حصة"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>فحص جاهزية المنيو</span>
            </button>

            {/* Menu Changelog Toggle */}
            <button
              type="button"
              onClick={() => setShowChangelog(!showChangelog)}
              className={`font-bold text-xs px-3.5 py-2.5 rounded-2xl transition flex items-center gap-1.5 cursor-pointer border ${
                showChangelog ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-800 hover:bg-slate-50 border-slate-200'
              }`}
              title="عرض سجل التعديلات الأخيرة على المنيو"
            >
              <History className="w-4 h-4" />
              <span>سجل التعديلات ({changelogEntries.length})</span>
            </button>

            {/* Add New Category Button */}
            <button 
              onClick={onOpenAddCategoryModal}
              className="bg-white hover:bg-slate-200 text-slate-800 text-xs font-black px-3.5 py-2.5 rounded-2xl transition flex items-center gap-1.5 cursor-pointer border border-slate-200"
            >
              <Layers className="w-4 h-4 text-slate-600" />
              <span>إضافة قسم جديد</span>
            </button>

            {/* 60-Second AI Menu Wizard Trigger */}
            {onOpenQuickMenu60s && (
              <button
                type="button"
                onClick={onOpenQuickMenu60s}
                className="bg-gradient-to-r from-indigo-600 to-amber-500 hover:from-indigo-500 hover:to-amber-400 text-white text-xs font-black px-3.5 py-2.5 rounded-2xl transition shadow-md flex items-center gap-1.5 cursor-pointer"
                title="جهّز منيوك بالكامل خلال 60 ثانية من صورة منيو ورقي أو وصف مطعمك"
              >
                <Sparkles className="w-4 h-4" />
                <span>تجهيز بـ 60 ثانية ⚡</span>
              </button>
            )}

            {/* Add New Dish Button */}
            <button 
              onClick={() => onOpenAddItemModal()}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-black px-4 py-2.5 rounded-2xl transition shadow-md shadow-amber-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة صنف جديد 🍽️</span>
            </button>
          </div>
        </div>

        {/* Filter Bar: Search Box & Category Tabs */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          
          {/* Search Box */}
          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-600 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input 
              type="text"
              placeholder="ابحث بالاسم أو الوصف (مثال: برغر، مشاوي، شاورما)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-2xl pr-10 pl-4 py-2 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-amber-500 outline-none"
            />
          </div>

          {/* Category Filter Chips (Single 'All' tab + sanitized category tabs) */}
          <div className="flex-1 min-w-0">
            <HorizontalScrollContainer arrowTheme="light" className="py-1">
              
              {/* Main single 'الكل' button */}
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition cursor-pointer shrink-0 ${
                  selectedCategory === 'all' 
                    ? 'bg-white text-slate-900 border border-slate-200 shadow-xs shadow-xs' 
                    : 'bg-white text-slate-600 hover:bg-slate-200'
                }`}
              >
                الكل ({menuItems.length})
              </button>

              {/* Sanitized Category Tabs without duplicate 'all' */}
              {sanitizedCategories.map(cat => {
                const count = menuItems.filter(i => 
                  i.category === cat.name || 
                  i.category === cat.id || 
                  i.category?.toLowerCase() === cat.id?.toLowerCase()
                ).length;
                const isSelected = selectedCategory === cat.name || selectedCategory === cat.id;
                const isHidden = !!cat.hidden;

                return (
                  <div key={cat.id} className="relative group/chip flex items-center shrink-0">
                    <button
                      onClick={() => setSelectedCategory(cat.name)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                        isSelected 
                          ? 'bg-amber-600 text-white shadow-xs' 
                          : isHidden
                            ? 'bg-white/60 text-slate-600 border border-dashed border-slate-300'
                            : 'bg-white text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <span>{cat.name} ({count})</span>
                      {isHidden && (
                        <span className="text-[9px] bg-indigo-100 text-indigo-600 px-1 py-0.2 rounded font-bold">
                          مخفي 🚫
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </HorizontalScrollContainer>
          </div>

        </div>

        {/* Bulk Actions Sticky / Prominent Bar (appears when items are selected) */}
        {selectedItemIds.size > 0 && (
          <div className="bg-gradient-to-r from-amber-500 via-amber-500 to-indigo-600 text-white p-3.5 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="bg-white/20 backdrop-blur-xs px-3 py-1 rounded-xl text-xs font-black">
                ✓ تم تحديد ({selectedItemIds.size}) صنف
              </span>
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="text-xs font-bold text-white underline hover:opacity-80 cursor-pointer"
              >
                {isAllFilteredSelected ? 'إلغاء تحديد المعروض' : `تحديد كافة المعروض (${filteredItems.length})`}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearSelection}
                className="px-3 py-1.5 bg-black/20 hover:bg-black/30 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                إلغاء التحديد ✕
              </button>

              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirmModal(true)}
                className="px-4 py-1.5 bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-black rounded-xl transition shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
                <span>حذف الأصناف المحددة 🗑️ ({selectedItemIds.size})</span>
              </button>
            </div>
          </div>
        )}

        {/* Table of Menu Items with Bulk Selection Checkboxes */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-right text-xs">
            <thead className="bg-white text-slate-700 font-black border-b border-slate-200">
              <tr>
                {/* Checkbox Header */}
                <th className="p-3 w-12 text-center">
                  <div className="flex items-center justify-center">
                    <input
                      type="checkbox"
                      checked={isAllFilteredSelected}
                      ref={input => {
                        if (input) {
                          input.indeterminate = isSomeFilteredSelected;
                        }
                      }}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                      title="تحديد أو إلغاء تحديد كافة الأصناف المعروضة"
                    />
                  </div>
                </th>
                <th className="p-3">الصورة والصنف</th>
                <th className="p-3">القسم</th>
                <th className="p-3">السعر ({siteSettings.currency})</th>
                <th className="p-3">الوصف والمكونات</th>
                <th className="p-3">حالة التوفر</th>
                <th className="p-3 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-bold">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-600 font-bold">
                    لا توجد أصناف مطابقة للبحث أو القسم المحدد.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = selectedItemIds.has(item.id);

                  return (
                    <tr 
                      key={item.id} 
                      className={`transition ${
                        isSelected 
                          ? 'bg-amber-50/80 ring-1 ring-amber-300' 
                          : 'hover:bg-white/80'
                      }`}
                    >
                      {/* Checkbox Cell */}
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectItem(item.id)}
                          className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                        />
                      </td>
                      
                      {/* Item Image & Name */}
                      <td className="p-3 font-extrabold flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 text-xl shadow-xs">
                          {item.imgUrl ? (
                            <SafeImage
                              src={item.imgUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                              fallbackNode={<span>{item.icon || '🍽️'}</span>}
                            />
                          ) : (
                            <span>{item.icon || '🍽️'}</span>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-900 block font-black">{item.name}</span>
                          {item.nameTr && (
                            <span className="text-[10px] text-slate-600 font-medium block">{item.nameTr}</span>
                          )}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="p-3 text-slate-600">
                        <span className="px-2.5 py-1 bg-white rounded-lg text-[11px] font-bold">
                          {item.category}
                        </span>
                      </td>

                      {/* Price */}
                      <td className="p-3 font-black text-amber-600 text-sm">
                        {item.price.toFixed(2)} {siteSettings.currency}
                      </td>

                      {/* Description */}
                      <td className="p-3 text-slate-500 max-w-xs truncate text-[11px]">
                        {item.desc || '—'}
                      </td>

                      {/* Stock Status Toggle */}
                      <td className="p-3">
                        <BloomSwitch
                          checked={item.status !== 'out_of_stock'}
                          onChange={() => {
                            if (onToggleMenuItemStatus) {
                              onToggleMenuItemStatus(item.id);
                              setChangelogEntries(
                                appendMenuChangelog(
                                  {
                                    action: 'status',
                                    label: `تغيير التوفر: ${item.name}`,
                                    detail: item.status === 'out_of_stock' ? 'تم تفعيل الصنف للطلب' : 'تم تحويله إلى نفذت الكمية',
                                  },
                                  siteSettings?.slug
                                )
                              );
                            }
                          }}
                          activeLabel="متوفر للطلب"
                          inactiveLabel="نفذت الكمية"
                          compact
                        />
                      </td>

                      {/* Actions */}
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button 
                            onClick={() => onOpenAddItemModal(item.id)}
                            className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold px-3 py-1.5 rounded-xl text-xs transition flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          
                          {confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 p-1 rounded-xl animate-fadeIn">
                              <HoldToConfirmButton
                                onConfirm={() => {
                                  onDeleteMenuItem(item.id);
                                  setChangelogEntries(
                                    appendMenuChangelog(
                                      {
                                        action: 'delete',
                                        label: `حذف: ${item.name}`,
                                        detail: `القسم: ${item.category}`,
                                      },
                                      siteSettings?.slug
                                    )
                                  );
                                  setConfirmDeleteId(null);
                                }}
                                label="اضغط مطولاً للحذف"
                                holdingLabel="جاري التأكيد..."
                                durationMs={550}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black transition"
                              />
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-[10px] font-black transition cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button 
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="text-indigo-500 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 p-1.5 rounded-xl transition cursor-pointer"
                              title="حذف الصنف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>

    </div>
  );
};
