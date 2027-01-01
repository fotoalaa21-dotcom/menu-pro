import React, { useState, useEffect, useMemo } from 'react';
import { 
  seninEvinPresetCatalog, 
  PresetMenuItem 
} from '../data/seninEvinCatalog';
import { MenuItem } from '../types';
import { 
  Sparkles, Plus, CheckCircle2, Search, SlidersHorizontal, 
  Store, ShoppingBag, ArrowRight, RefreshCw, Check, Edit3, Globe,
  Image, Layers, Tag, X, FolderSync, Trash2, ShieldCheck, Lock, AlertCircle
} from 'lucide-react';
import { HorizontalScrollContainer } from './common/HorizontalScrollContainer';
import { SafeImage } from './SafeImage';
import { auth, isVerifiedSuperAdminUser } from '../lib/firebase';

interface PresetMenuImporterProps {
  currentMenuItems: MenuItem[];
  currency: string;
  isSuperAdmin?: boolean;
  onImportMenuItems: (itemsToImport: Omit<MenuItem, 'id'>[]) => void;
  onCloseModal?: () => void;
  onCatalogChanged?: (count: number) => void;
}

const EXTENDED_CATEGORIES = [
  { id: 'all', name: 'الكل 🍽️' },
  { id: 'custom_added', name: '🌟 أصناف المشتركين والماستر المضافة' },
  { id: 'doner_shawarma', name: 'الشاورما والدونر التركي 🌯' },
  { id: 'chicken_meals', name: 'وجبات الدجاج والمقرمش والبروستد 🍗' },
  { id: 'burgers', name: 'البرجر والسلايدرز 🍔' },
  { id: 'pizza', name: 'البيتزا والمعجنات الإيطالية 🍕' },
  { id: 'grills', name: 'المشاوي والكباب 🥩' },
  { id: 'sandwiches', name: 'السندويشات والغربيات 🥪' },
  { id: 'appetizers', name: 'المقبلات والبطاطا والسلطات 🥗' },
  { id: 'drinks_desserts', name: 'المشروبات والحلويات 🥤' },
];

export const isPresetItemInCategory = (item: PresetMenuItem, catId: string): boolean => {
  if (catId === 'all') return true;
  if (catId === 'custom_added') {
    return (
      item.presetId.startsWith('custom-') ||
      item.presetId.startsWith('client-') ||
      item.presetId.startsWith('user-')
    );
  }
  const cat = (item.category || '').toLowerCase();
  if (catId === 'doner_shawarma') {
    return cat === 'doner_shawarma' || cat === 'shawarma';
  }
  if (catId === 'chicken_meals') {
    return cat === 'chicken_meals' || cat === 'broasted' || cat === 'chicken' || cat === 'western_meals';
  }
  if (catId === 'burgers') {
    return cat === 'burgers' || cat === 'burger';
  }
  if (catId === 'pizza') {
    return cat === 'pizza' || cat === 'pastries';
  }
  if (catId === 'grills') {
    return cat === 'grills' || cat === 'meat' || cat === 'rice_mansaf';
  }
  if (catId === 'sandwiches') {
    return cat === 'sandwiches' || cat === 'sandwich' || cat === 'western_sandwiches';
  }
  if (catId === 'appetizers') {
    return cat === 'appetizers' || cat === 'fries' || cat === 'salads' || cat === 'pasta';
  }
  if (catId === 'drinks_desserts') {
    return cat === 'drinks_desserts' || cat === 'drinks' || cat === 'desserts';
  }
  return cat === catId.toLowerCase();
};

export const PresetMenuImporter: React.FC<PresetMenuImporterProps> = ({
  currentMenuItems,
  currency,
  isSuperAdmin,
  onImportMenuItems,
  onCloseModal,
  onCatalogChanged
}) => {
  const isMaster = Boolean(isSuperAdmin && isVerifiedSuperAdminUser(auth.currentUser));
  const [confirmDeletePresetId, setConfirmDeletePresetId] = useState<string | null>(null);
  const [activeModalItem, setActiveModalItem] = useState<PresetMenuItem | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    nameTr: string;
    nameEn: string;
    category: string;
    price: string;
    originalPrice: string;
    desc: string;
    descTr: string;
    descEn: string;
    imgUrl: string;
    icon: string;
    status: 'available' | 'out_of_stock';
  } | null>(null);

  // 1. Central Catalog Items State: combines preset catalog + user-added master catalog
  const [catalogItems, setCatalogItems] = useState<PresetMenuItem[]>(() => {
    let customItems: PresetMenuItem[] = [];
    try {
      let slug = 'global';
      const storedSettings = localStorage.getItem('saas_site_settings_v1');
      if (storedSettings) {
        const parsed = JSON.parse(storedSettings);
        if (parsed && parsed.slug) slug = parsed.slug;
      }
      const stored = localStorage.getItem(`saas_master_catalog_items_${slug}`);
      if (stored) {
        customItems = JSON.parse(stored);
      } else {
        const fallbackStored = localStorage.getItem('saas_master_catalog_items');
        if (fallbackStored) {
          customItems = JSON.parse(fallbackStored);
        }
      }
    } catch {}

    // Combine base presets with user custom items (preventing duplicate presetIds or identical names)
    const combined = [...customItems];
    seninEvinPresetCatalog.forEach(baseItem => {
      const exists = combined.some(c => c.presetId === baseItem.presetId || c.name.trim() === baseItem.name.trim());
      if (!exists) {
        combined.push(baseItem);
      }
    });

    return combined;
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Custom price overrides dictionary: { [presetId]: customPriceNumber }
  const [customPrices, setCustomPrices] = useState<Record<string, number>>({});
  
  // Checked items set for bulk import
  const [selectedPresetIds, setSelectedPresetIds] = useState<Set<string>>(new Set());

  const [importedCountToast, setImportedCountToast] = useState<string | null>(null);
  const [showAddMealModal, setShowAddMealModal] = useState<boolean>(false);

  // New Meal Form State
  const [newMealName, setNewMealName] = useState<string>('');
  const [newMealNameTr, setNewMealNameTr] = useState<string>('');
  const [newMealNameEn, setNewMealNameEn] = useState<string>('');
  const [newMealCategory, setNewMealCategory] = useState<string>('doner_shawarma');
  const [newMealPrice, setNewMealPrice] = useState<string>('150');
  const [newMealDesc, setNewMealDesc] = useState<string>('');
  const [newMealImgUrl, setNewMealImgUrl] = useState<string>('');
  const [newMealIcon, setNewMealIcon] = useState<string>('🍽️');

  // Close product detail/edit modal or add-meal modal with ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeModalItem) {
          setActiveModalItem(null);
          setEditDraft(null);
          setConfirmDeletePresetId(null);
        } else if (showAddMealModal) {
          setShowAddMealModal(false);
        } else if (confirmDeletePresetId) {
          setConfirmDeletePresetId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModalItem, showAddMealModal, confirmDeletePresetId]);

  const persistCatalogOverrides = (updatedList: PresetMenuItem[]) => {
    try {
      let slug = 'global';
      const storedSettings = localStorage.getItem('saas_site_settings_v1');
      if (storedSettings) {
        const parsed = JSON.parse(storedSettings);
        if (parsed && parsed.slug) slug = parsed.slug;
      }
      const baseById = new Map(seninEvinPresetCatalog.map(b => [b.presetId, b]));
      const customOrModified = updatedList.filter(i => {
        if (i.presetId.startsWith('custom-') || i.presetId.startsWith('client-') || i.presetId.startsWith('user-')) return true;
        const base = baseById.get(i.presetId);
        if (!base) return true;
        return JSON.stringify(base) !== JSON.stringify(i);
      });
      localStorage.setItem(`saas_master_catalog_items_${slug}`, JSON.stringify(customOrModified));
      localStorage.setItem('saas_master_catalog_items', JSON.stringify(customOrModified));
    } catch {}
    onCatalogChanged?.(updatedList.length);
  };

  const openProductModal = (item: PresetMenuItem) => {
    setActiveModalItem(item);
    setConfirmDeletePresetId(null);
    setEditDraft({
      name: item.name || '',
      nameTr: item.nameTr || '',
      nameEn: item.nameEn || '',
      category: item.category || 'doner_shawarma',
      price: String(getItemEffectivePrice(item)),
      originalPrice: String(item.originalPrice ?? item.price ?? 0),
      desc: item.desc || '',
      descTr: item.descTr || '',
      descEn: item.descEn || '',
      imgUrl: item.imgUrl || '',
      icon: item.icon || '🍽️',
      status: item.status === 'out_of_stock' ? 'out_of_stock' : 'available',
    });
  };

  const closeProductModal = () => {
    setActiveModalItem(null);
    setEditDraft(null);
    setConfirmDeletePresetId(null);
  };

  const handleSaveModalEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModalItem || !editDraft || !editDraft.name.trim()) return;
    const parsedPrice = parseFloat(editDraft.price);
    const parsedOrig = parseFloat(editDraft.originalPrice);
    const finalPrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : activeModalItem.price;
    const finalOrig = Number.isFinite(parsedOrig) && parsedOrig >= 0 ? parsedOrig : (activeModalItem.originalPrice || finalPrice);

    const updatedItem: PresetMenuItem = {
      ...activeModalItem,
      name: editDraft.name.trim(),
      nameTr: editDraft.nameTr.trim() || undefined,
      nameEn: editDraft.nameEn.trim() || undefined,
      category: editDraft.category,
      price: finalPrice,
      originalPrice: finalOrig,
      desc: editDraft.desc.trim(),
      descTr: editDraft.descTr.trim() || undefined,
      descEn: editDraft.descEn.trim() || undefined,
      imgUrl: editDraft.imgUrl.trim() || activeModalItem.imgUrl,
      icon: editDraft.icon.trim() || '🍽️',
      status: editDraft.status,
    };

    const updatedList = catalogItems.map(i => (i.presetId === activeModalItem.presetId ? updatedItem : i));
    setCatalogItems(updatedList);
    setCustomPrices(prev => ({ ...prev, [activeModalItem.presetId]: finalPrice }));
    persistCatalogOverrides(updatedList);

    setImportedCountToast(`✅ تم حفظ تعديلات "${updatedItem.name}" في الكتالوج المركزي بنجاح!`);
    setTimeout(() => setImportedCountToast(null), 3000);
    closeProductModal();
  };

  const handleImportSingleFromModal = () => {
    if (!activeModalItem || !editDraft) return;
    const parsedPrice = parseFloat(editDraft.price);
    onImportMenuItems([{
      name: editDraft.name.trim() || activeModalItem.name,
      nameTr: editDraft.nameTr.trim() || activeModalItem.nameTr,
      nameEn: editDraft.nameEn.trim() || activeModalItem.nameEn,
      category: editDraft.category || activeModalItem.category,
      price: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : getItemEffectivePrice(activeModalItem),
      desc: editDraft.desc.trim() || activeModalItem.desc,
      descTr: editDraft.descTr.trim() || activeModalItem.descTr,
      descEn: editDraft.descEn.trim() || activeModalItem.descEn,
      icon: editDraft.icon.trim() || activeModalItem.icon,
      imgUrl: editDraft.imgUrl.trim() || activeModalItem.imgUrl,
      status: 'available',
    }]);
    setImportedCountToast(`🎉 تم استيراد "${editDraft.name.trim() || activeModalItem.name}" إلى منيو المطعم!`);
    setTimeout(() => setImportedCountToast(null), 2500);
    closeProductModal();
  };

  // Sync any items from currentMenuItems into catalog if not already present
  useEffect(() => {
    if (!currentMenuItems || currentMenuItems.length === 0) return;

    let modified = false;
    const updated = [...catalogItems];

    currentMenuItems.forEach((item, index) => {
      if (!item || !item.name) return;
      const alreadyInCatalog = updated.some(c => c.name.trim() === item.name.trim());
      if (!alreadyInCatalog) {
        const newPreset: PresetMenuItem = {
          presetId: `client-${item.id || index}-${Date.now()}`,
          name: item.name,
          nameTr: item.nameTr,
          nameEn: item.nameEn,
          category: item.category || 'burgers',
          price: item.price || 100,
          originalPrice: Math.round((item.price || 100) * 1.2),
          desc: item.desc || 'صنف مضاف من منيو المطاعم الشريكة',
          descTr: item.descTr,
          descEn: item.descEn,
          icon: item.icon || '🍽️',
          imgUrl: item.imgUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80',
          status: 'available'
        };
        updated.unshift(newPreset);
        modified = true;
      }
    });

    if (modified) {
      setCatalogItems(updated);
      try {
        let slug = 'global';
        const storedSettings = localStorage.getItem('saas_site_settings_v1');
        if (storedSettings) {
          const parsed = JSON.parse(storedSettings);
          if (parsed && parsed.slug) slug = parsed.slug;
        }
        const customOnly = updated.filter(i => i.presetId.startsWith('custom-') || i.presetId.startsWith('client-') || i.presetId.startsWith('user-'));
        localStorage.setItem(`saas_master_catalog_items_${slug}`, JSON.stringify(customOnly));
        localStorage.setItem('saas_master_catalog_items', JSON.stringify(customOnly));
      } catch {}
    }
  }, [currentMenuItems]);

  // Filter items based on category and search query
  const filteredPresets = useMemo(() => {
    return catalogItems.filter(item => {
      const matchesCategory = isPresetItemInCategory(item, selectedCategory);

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = q === '' || 
        item.name.toLowerCase().includes(q) || 
        (item.nameTr && item.nameTr.toLowerCase().includes(q)) ||
        (item.nameEn && item.nameEn.toLowerCase().includes(q)) ||
        (item.desc && item.desc.toLowerCase().includes(q));

      return matchesCategory && matchesSearch;
    });
  }, [catalogItems, selectedCategory, searchQuery]);

  const handlePriceChange = (presetId: string, value: string) => {
    const num = parseFloat(value);
    setCustomPrices(prev => ({
      ...prev,
      [presetId]: isNaN(num) ? 0 : num
    }));
  };

  const toggleSelectPreset = (presetId: string) => {
    setSelectedPresetIds(prev => {
      const next = new Set(prev);
      if (next.has(presetId)) {
        next.delete(presetId);
      } else {
        next.add(presetId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedPresetIds.size === filteredPresets.length) {
      setSelectedPresetIds(new Set());
    } else {
      setSelectedPresetIds(new Set(filteredPresets.map(item => item.presetId)));
    }
  };

  const getItemEffectivePrice = (item: PresetMenuItem): number => {
    return customPrices[item.presetId] !== undefined ? customPrices[item.presetId] : item.price;
  };

  const isAlreadyInActiveMenu = (itemName: string): boolean => {
    return (currentMenuItems || []).some(m => m?.name?.trim() === itemName?.trim());
  };

  // Add new item directly to Master Catalog
  const handleAddNewMealToCatalog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMealName.trim()) return;

    const parsedPrice = parseFloat(newMealPrice) || 100;
    const newEntry: PresetMenuItem = {
      presetId: `custom-${Date.now()}`,
      name: newMealName.trim(),
      nameTr: newMealNameTr.trim() || undefined,
      nameEn: newMealNameEn.trim() || undefined,
      category: newMealCategory,
      price: parsedPrice,
      originalPrice: Math.round(parsedPrice * 1.25),
      desc: newMealDesc.trim() || 'طبق شهي ومميز من تشكيلة الماستر المركزية',
      icon: newMealIcon || '🍽️',
      imgUrl: newMealImgUrl.trim() || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80',
      status: 'available'
    };

    const updated = [newEntry, ...catalogItems];
    setCatalogItems(updated);
    persistCatalogOverrides(updated);

    // Auto select this newly added meal
    setSelectedPresetIds(prev => new Set(prev).add(newEntry.presetId));

    // Reset Form
    setNewMealName('');
    setNewMealNameTr('');
    setNewMealNameEn('');
    setNewMealDesc('');
    setNewMealImgUrl('');
    setShowAddMealModal(false);

    setImportedCountToast(`✅ تم إضافة صنف (${newEntry.name}) بنجاح إلى الكتالوج المركزي للماستر!`);
    setTimeout(() => setImportedCountToast(null), 3000);
  };


  // Synchronize all restaurant menu items into master catalog pool
  const handleForceSyncAllMeals = () => {
    let countAdded = 0;
    const updated = [...catalogItems];

    if (currentMenuItems && currentMenuItems.length > 0) {
      currentMenuItems.forEach((item, index) => {
        if (!item || !item.name) return;
        const exists = updated.some(c => c.name.trim() === item.name.trim());
        if (!exists) {
          updated.unshift({
            presetId: `client-${item.id || index}-${Date.now()}`,
            name: item.name,
            nameTr: item.nameTr,
            nameEn: item.nameEn,
            category: item.category || 'burgers',
            price: item.price || 100,
            originalPrice: Math.round((item.price || 100) * 1.2),
            desc: item.desc || 'صنف مجمع من منيو المطعم',
            descTr: item.descTr,
            descEn: item.descEn,
            icon: item.icon || '🍽️',
            imgUrl: item.imgUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80',
            status: 'available'
          });
          countAdded++;
        }
      });
    }

    setCatalogItems(updated);
    try {
      let slug = 'global';
      const storedSettings = localStorage.getItem('saas_site_settings_v1');
      if (storedSettings) {
        const parsed = JSON.parse(storedSettings);
        if (parsed && parsed.slug) slug = parsed.slug;
      }
      const customOnly = updated.filter(i => i.presetId.startsWith('custom-') || i.presetId.startsWith('client-') || i.presetId.startsWith('user-'));
      localStorage.setItem(`saas_master_catalog_items_${slug}`, JSON.stringify(customOnly));
      localStorage.setItem('saas_master_catalog_items', JSON.stringify(customOnly));
    } catch {}

    setImportedCountToast(`📥 تم تجميع وحفظ كافة وجبات المطاعم بالكتالوج المركزي (إجمالي: ${updated.length} وجبة)!`);
    setTimeout(() => setImportedCountToast(null), 3000);
  };

  // Import Selected to Restaurant Menu
  const handleImportSelected = () => {
    const itemsToImport: Omit<MenuItem, 'id'>[] = [];

    catalogItems.forEach(item => {
      if (selectedPresetIds.has(item.presetId)) {
        itemsToImport.push({
          name: item.name,
          nameTr: item.nameTr,
          nameEn: item.nameEn,
          category: item.category,
          price: getItemEffectivePrice(item),
          desc: item.desc,
          descTr: item.descTr,
          descEn: item.descEn,
          icon: item.icon,
          imgUrl: item.imgUrl,
          status: 'available'
        });
      }
    });

    if (itemsToImport.length > 0) {
      onImportMenuItems(itemsToImport);
      setImportedCountToast(`🎉 تم استيراد (${itemsToImport.length}) صنف بنجاح لمنيو المطعم!`);
      setTimeout(() => {
        setImportedCountToast(null);
        if (onCloseModal) onCloseModal();
      }, 1500);
    }
  };

  // Delete from Master Catalog (Master Super Admin only)
  const handleDeleteFromCatalog = (presetId: string, itemName: string) => {
    const updated = catalogItems.filter(i => i.presetId !== presetId);
    setCatalogItems(updated);
    persistCatalogOverrides(updated);
    setConfirmDeletePresetId(null);
    if (activeModalItem?.presetId === presetId) {
      closeProductModal();
    }
    setImportedCountToast(`🗑️ تم حذف "${itemName}" من الكتالوج المركزي بنجاح!`);
    setTimeout(() => setImportedCountToast(null), 3000);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden dir-rtl text-right">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-900 text-white p-6 space-y-3 relative">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Globe className="w-3 h-3" /> الكتالوج المركزي الموحد للماستر
              </span>
              <span className="bg-indigo-500/40 text-indigo-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                {catalogItems.length} وجبة جاهزة ومجمّعة
              </span>
              <span className="bg-emerald-500/30 text-emerald-300 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                ⚡ تجميع وتزامن تلقائي مع كافة المشتركين
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <Store className="w-6 h-6 text-amber-400" />
              كتالوج الوجبات والمنيو المركزي المعتمد
            </h2>
            <p className="text-xs text-indigo-200 max-w-2xl mt-1 leading-relaxed">
              هنا يتم تجميع كافة الأصناف الأساسية للمنظومة؛ أي صنف يضيفه الزبائن أو يضيفه الماستر يُحفظ مركزياً هنا ليتمكن أي مطعم من استيراده بضغطة زر واحدة مع تعديل الأسعار!
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {/* Add New Meal to Master Catalog Button */}
            <button
              type="button"
              onClick={() => setShowAddMealModal(true)}
              className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-2xl text-xs font-black transition shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 text-slate-950" />
              <span>إضافة وجبة جديدة للكتالوج ➕</span>
            </button>

            {/* Force Sync Meals */}
            <button
              type="button"
              onClick={handleForceSyncAllMeals}
              className="px-3.5 py-2.5 bg-indigo-800/80 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-indigo-600/50"
              title="مزامنة وتجميع كافة وجبات المطاعم الحالية في الكتالوج المركزي"
            >
              <FolderSync className="w-4 h-4 text-indigo-300" />
              <span>تجميع كافة الوجبات</span>
            </button>
          </div>
        </div>

        {/* System Protection Info Banner */}
        <div className="bg-indigo-900/60 border border-indigo-400/30 rounded-2xl p-3 text-xs flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-white flex items-center gap-1.5">
              <span>🛡️ حماية المنظومة والكتالوج المركزي:</span>
              <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-2 py-0.5 rounded-full">نظام أساسي مشترك</span>
            </p>
            <p className="text-indigo-200 text-[11px] leading-relaxed">
              أصناف الكتالوج المركزي محمية وغير قابلة للحذف العشوائي من قِبل مدراء المطاعم لضمان بقاء الأطباق متاحة لجميع المشتركين. يمتلك كل مدير مطعم (زبون) الصلاحية الكاملة لحذف أو إخفاء وتعديل أي وجبة في منيو مطعمه الخاص من صفحة <strong className="text-amber-300">"إدارة المنيو والأصناف"</strong> عبر زر سلة المهملات 🗑️.
            </p>
          </div>
        </div>

        {/* Import Selected Button */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={handleImportSelected}
            disabled={selectedPresetIds.size === 0}
            className={`px-5 py-2.5 rounded-2xl text-xs font-black transition shadow-lg shrink-0 flex items-center gap-2 ${
              selectedPresetIds.size > 0
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-900/40 cursor-pointer animate-pulse'
                : 'bg-white text-slate-500 cursor-not-allowed'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>استيراد ({selectedPresetIds.size}) صنف للمنيو</span>
          </button>
        </div>

        {importedCountToast && (
          <div className="bg-emerald-500 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl flex items-center justify-between shadow-lg animate-fadeIn">
            <span>{importedCountToast}</span>
            <CheckCircle2 className="w-5 h-5 text-slate-950" />
          </div>
        )}
      </div>

      {/* Controls: Search and Category Filter */}
      <div className="p-4 bg-white border-b border-slate-200 space-y-3">
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-600 absolute right-3.5 top-3" />
            <input
              type="text"
              placeholder="ابحث في الكتالوج المركزي (فرانسيسكو، شاورما، برجر، دجاج، كباب، بيتزا...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl pr-10 pl-4 py-2 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900"
            />
          </div>

          {/* Bulk Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="bg-white hover:bg-white text-slate-700 text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Check className="w-3.5 h-3.5 text-indigo-600" />
              <span>{selectedPresetIds.size === filteredPresets.length && filteredPresets.length > 0 ? 'إلغاء تحديد الكل' : `تحديد الكل (${filteredPresets.length})`}</span>
            </button>
          </div>
        </div>

        {/* Categories Bar with Horizontal Scroll Arrows */}
        <HorizontalScrollContainer arrowTheme="light" className="pb-1" scrollAmount={250}>
          {EXTENDED_CATEGORIES.map(cat => {
            const isSelected = selectedCategory === cat.id;
            const countInCat = catalogItems.filter(i => isPresetItemInCategory(i, cat.id)).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-sm font-black'
                    : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                }`}
              >
                <span>{cat.name}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-white/20 text-white font-black' : 'bg-white text-slate-600 border border-slate-200 font-bold'
                }`}>
                  {countInCat}
                </span>
              </button>
            );
          })}
        </HorizontalScrollContainer>
      </div>

      {/* Item List Grid */}
      <div className="p-4 max-h-[520px] overflow-y-auto space-y-3">
        {filteredPresets.length === 0 ? (
          <div className="text-center py-12 text-slate-600 font-bold text-xs space-y-2">
            <div>لا توجد أطباق تطابق البحث أو التصنيف المحدد.</div>
            <button
              type="button"
              onClick={() => setShowAddMealModal(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
            >
              ➕ أضف هذا الصنف الآن للكتالوج المركزي
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredPresets.map(item => {
              const isChecked = selectedPresetIds.has(item.presetId);
              const existsInMenu = isAlreadyInActiveMenu(item.name);
              const effectivePrice = getItemEffectivePrice(item);
              const isCustom = item.presetId.startsWith('custom-') || item.presetId.startsWith('client-') || item.presetId.startsWith('user-');

              return (
                <div
                  key={item.presetId}
                  onClick={() => openProductModal(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openProductModal(item);
                    }
                  }}
                  title="اضغط لعرض تفاصيل المنتج أو تعديله (ESC للإغلاق)"
                  className={`p-3 rounded-2xl border transition relative flex flex-col justify-between space-y-2 cursor-pointer group ${
                    isChecked
                      ? 'bg-indigo-50/60 border-indigo-400 ring-2 ring-indigo-400/50 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md shadow-2xs'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Checkbox (bulk select without opening modal) */}
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelectPreset(item.presetId)}
                      onClick={(e) => e.stopPropagation()}
                      title="تحديد للاستيراد الجماعي"
                      className="mt-1 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                    />

                    {/* Image / Icon */}
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-50 shrink-0 border border-slate-200 flex items-center justify-center text-xl group-hover:scale-105 transition">
                      <SafeImage
                        src={item.imgUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        fallbackNode={<span>{item.icon || '🍽️'}</span>}
                      />
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="font-black text-slate-900 text-xs truncate">{item.name}</h4>
                        <div className="flex items-center gap-1 shrink-0">
                          {isCustom && (
                            <span className="bg-purple-100 text-purple-900 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                              مضاف حديثاً 🌟
                            </span>
                          )}
                          {existsInMenu && (
                            <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                              بالمنيو ✅
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">{item.desc}</p>
                    </div>
                  </div>

                  {/* Price Customizer Bar & Master Delete / Client Protected Badge */}
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-1.5">
                      {isMaster ? (
                        confirmDeletePresetId === item.presetId ? (
                          <div className="flex items-center gap-1 bg-rose-50 p-1 rounded-xl border border-rose-200">
                            <button
                              type="button"
                              onClick={() => handleDeleteFromCatalog(item.presetId, item.name)}
                              className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black transition cursor-pointer"
                            >
                              حذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePresetId(null)}
                              className="px-1.5 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-[10px] font-bold transition cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePresetId(item.presetId)}
                            className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="حذف هذا الصنف من الكتالوج المركزي (متاح لحساب الماستر فقط)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      ) : (
                        <div 
                          title="🛡️ صنف أساسي محمي من الحذف المركزي للحفاظ على المنظومة لكافة المشتركين. يمكنك حذف الوجبة من منيو مطعمك الخاص بحرية عبر صفحة 'إدارة المنيو'." 
                          className="flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-white px-1.5 py-0.5 rounded-lg cursor-help"
                        >
                          <ShieldCheck className="w-3 h-3 text-slate-600" />
                          <span>أساسي</span>
                        </div>
                      )}

                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-600 font-bold">الأصلي:</span>
                        <span className="text-[10px] text-slate-600 line-through font-bold">{item.originalPrice} {currency}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openProductModal(item);
                        }}
                        className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black transition cursor-pointer inline-flex items-center gap-1"
                        title="فتح بطاقة المنتج للمعاينة والتعديل"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{isMaster ? 'عرض / تعديل' : 'معاينة'}</span>
                      </button>

                      <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-2 py-0.5 shadow-2xs">
                        <span className="text-[10px] text-slate-600 font-bold">السعر:</span>
                        <input
                          type="number"
                          value={effectivePrice}
                          onChange={(e) => handlePriceChange(item.presetId, e.target.value)}
                          className="w-14 bg-white border border-slate-200 rounded px-1 text-center font-black text-xs text-indigo-950 focus:bg-white outline-none"
                        />
                        <span className="text-[10px] font-bold text-slate-500">{currency}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Status & Import Button */}
      <div className="p-4 bg-white text-slate-900 border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-center gap-3 border-t border-slate-800">
        <div className="text-xs text-slate-800 font-medium text-center sm:text-right">
          💡 يتم استيراد الأصناف المحددة مباشرة إلى قائمة طعام المطعم مع الاحتفاظ بأسعار البيع المخصصة وتصنيفاتها.
        </div>

        <div className="flex items-center gap-2">
          {onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="bg-white hover:bg-slate-700 text-slate-800 font-bold px-4 py-2.5 rounded-xl text-xs transition cursor-pointer"
            >
              إغلاق
            </button>
          )}

          <button
            type="button"
            onClick={handleImportSelected}
            disabled={selectedPresetIds.size === 0}
            className={`px-5 py-2.5 rounded-xl text-xs font-black transition shadow flex items-center gap-2 cursor-pointer ${
              selectedPresetIds.size > 0
                ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950'
                : 'bg-white text-slate-500 cursor-not-allowed'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة الأطباق المحددة ({selectedPresetIds.size}) إلى منيو المطعم</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: PRODUCT DETAIL & EDIT (CLICK ANY CARD / ESC TO CLOSE)              */}
      {/* ========================================================================= */}
      {activeModalItem && editDraft && (
        <div
          onClick={closeProductModal}
          className="fixed inset-0 z-[99999] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fadeIn text-right dir-rtl"
          role="dialog"
          aria-modal="true"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveModalEdit}
            className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto"
          >
            {/* Hero Preview Header */}
            <div className="relative h-48 sm:h-56 bg-slate-900 overflow-hidden">
              <SafeImage
                src={editDraft.imgUrl || activeModalItem.imgUrl}
                alt={editDraft.name || activeModalItem.name}
                className="w-full h-full object-cover"
                fallbackNode={
                  <div className="w-full h-full flex items-center justify-center text-6xl bg-gradient-to-br from-slate-800 to-indigo-950">
                    {editDraft.icon || '🍽️'}
                  </div>
                }
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center px-2 py-1 rounded-lg bg-slate-950/60 text-white/90 border border-white/20 text-[10px] font-mono font-bold">
                  ESC للإغلاق
                </span>
                <button
                  type="button"
                  onClick={closeProductModal}
                  className="p-2 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white border border-white/25 transition cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="absolute bottom-3 right-4 left-4 flex items-end justify-between gap-3 text-white">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                      {EXTENDED_CATEGORIES.find(c => c.id === editDraft.category)?.name || editDraft.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      editDraft.status === 'available' ? 'bg-emerald-500 text-slate-950' : 'bg-rose-500 text-white'
                    }`}>
                      {editDraft.status === 'available' ? 'متاح' : 'غير متوفر'}
                    </span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black truncate">{editDraft.name || activeModalItem.name}</h3>
                </div>
                <div className="shrink-0 bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-3 py-1.5 text-center">
                  <div className="text-[10px] text-white/80 font-bold">سعر البيع</div>
                  <div className="text-base font-black font-mono text-amber-300">
                    {editDraft.price || activeModalItem.price} {currency}
                  </div>
                </div>
              </div>
            </div>

            {/* Form Body */}
            <div className="p-5 space-y-3.5 text-xs max-h-[60vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">اسم الصنف بالعربية:</label>
                  <input
                    type="text"
                    required
                    readOnly={!isMaster}
                    value={editDraft.name}
                    onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الاسم بالتركي (TR):</label>
                  <input
                    type="text"
                    readOnly={!isMaster}
                    value={editDraft.nameTr}
                    onChange={(e) => setEditDraft({ ...editDraft, nameTr: e.target.value })}
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الاسم بالإنجليزية (EN):</label>
                  <input
                    type="text"
                    readOnly={!isMaster}
                    value={editDraft.nameEn}
                    onChange={(e) => setEditDraft({ ...editDraft, nameEn: e.target.value })}
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">القسم:</label>
                  <select
                    disabled={!isMaster}
                    value={editDraft.category}
                    onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {EXTENDED_CATEGORIES.filter(c => c.id !== 'all' && c.id !== 'custom_added').map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">سعر البيع ({currency}):</label>
                  <input
                    type="number"
                    step="any"
                    readOnly={!isMaster}
                    value={editDraft.price}
                    onChange={(e) => setEditDraft({ ...editDraft, price: e.target.value })}
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-black text-indigo-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">السعر الأصلي ({currency}):</label>
                  <input
                    type="number"
                    step="any"
                    readOnly={!isMaster}
                    value={editDraft.originalPrice}
                    onChange={(e) => setEditDraft({ ...editDraft, originalPrice: e.target.value })}
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">الوصف والمكونات:</label>
                <textarea
                  rows={2}
                  readOnly={!isMaster}
                  value={editDraft.desc}
                  onChange={(e) => setEditDraft({ ...editDraft, desc: e.target.value })}
                  className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">رابط الصورة (URL):</label>
                  <input
                    type="url"
                    readOnly={!isMaster}
                    value={editDraft.imgUrl}
                    onChange={(e) => setEditDraft({ ...editDraft, imgUrl: e.target.value })}
                    dir="ltr"
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-[11px] text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">حالة التوفر:</label>
                  <select
                    disabled={!isMaster}
                    value={editDraft.status}
                    onChange={(e) => setEditDraft({ ...editDraft, status: e.target.value === 'out_of_stock' ? 'out_of_stock' : 'available' })}
                    className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="available">متاح بالكتالوج</option>
                    <option value="out_of_stock">غير متوفر حالياً</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Footer Action Bar */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isMaster && (
                  confirmDeletePresetId === activeModalItem.presetId ? (
                    <div className="flex items-center gap-1.5 bg-rose-50 px-2 py-1 rounded-xl border border-rose-200">
                      <button
                        type="button"
                        onClick={() => handleDeleteFromCatalog(activeModalItem.presetId, activeModalItem.name)}
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-black cursor-pointer"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePresetId(null)}
                        className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        تراجع
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePresetId(activeModalItem.presetId)}
                      className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={closeProductModal}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  إغلاق
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleImportSingleFromModal}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>استيراد للمنيو</span>
                </button>
                {isMaster && (
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>حفظ التعديلات</span>
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ADD NEW MEAL TO MASTER CATALOG                                     */}
      {/* ========================================================================= */}
      {showAddMealModal && (
        <div
          onClick={() => setShowAddMealModal(false)}
          className="fixed inset-0 z-[99999] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn text-right dir-rtl"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 my-auto animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center text-xl font-bold shadow-sm">
                  🍽️
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    إضافة صنف جديد للكتالوج المركزي للماستر ➕
                  </h3>
                  <p className="text-[11px] text-slate-500 font-bold">
                    سيتم حفظ هذا الصنف مركزياً ليصبح متاحاً للاستيراد لكافة المشتركين والمطاعم
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddMealModal(false)}
                className="p-1.5 text-slate-600 hover:text-slate-800 rounded-xl hover:bg-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewMealToCatalog} className="space-y-3.5 text-xs">
              {/* Name (Arabic) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">اسم الطبق بالعربية (إلزامي):</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: ساندويتش شاورما دبل عربي مع جبنة"
                  value={newMealName}
                  onChange={(e) => setNewMealName(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Names (Turkish & English) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الاسم بالتركي (İsim):</label>
                  <input
                    type="text"
                    placeholder="Örnek: Duble Döner Dürüm"
                    value={newMealNameTr}
                    onChange={(e) => setNewMealNameTr(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الاسم بالإنجليزية (Name En):</label>
                  <input
                    type="text"
                    placeholder="e.g. Double Shawarma Wrap"
                    value={newMealNameEn}
                    onChange={(e) => setNewMealNameEn(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Category & Price */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">القسم / التصنيف:</label>
                  <select
                    value={newMealCategory}
                    onChange={(e) => setNewMealCategory(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="doner_shawarma">الشاورما والدونر التركي 🌯</option>
                    <option value="chicken_meals">وجبات الدجاج والمقرمش والبروستد 🍗</option>
                    <option value="burgers">البرجر والسلايدرز 🍔</option>
                    <option value="pizza">البيتزا والمعجنات الإيطالية 🍕</option>
                    <option value="grills">المشاوي والكباب 🥩</option>
                    <option value="sandwiches">السندويشات والغربيات 🥪</option>
                    <option value="appetizers">المقبلات والبطاطا والسلطات 🥗</option>
                    <option value="drinks_desserts">المشروبات والحلويات 🥤</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">سعر البيع المقترح ({currency}):</label>
                  <input
                    type="number"
                    step="any"
                    value={newMealPrice}
                    onChange={(e) => setNewMealPrice(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-black text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">وصف المكونات والوجبة:</label>
                <textarea
                  rows={2}
                  placeholder="شرائح لحم/دجاج مع صلصة الثوم، مخلل خيار، جبنة، وبطاطا مقلية..."
                  value={newMealDesc}
                  onChange={(e) => setNewMealDesc(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Image URL & Fast Presets */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">رابط صورة الطبق (URL):</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={newMealImgUrl}
                    onChange={(e) => setNewMealImgUrl(e.target.value)}
                    className="flex-1 bg-white border border-slate-300 rounded-xl p-2 text-xs font-mono text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 text-left dir-ltr"
                  />
                </div>

                {/* Fast Preset Images */}
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  <span className="text-[10px] text-slate-500 font-bold">صور جاهزة:</span>
                  <button
                    type="button"
                    onClick={() => setNewMealImgUrl('https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=400&auto=format&fit=crop&q=80')}
                    className="px-2 py-0.5 bg-white hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold"
                  >
                    🌯 شاورما
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMealImgUrl('https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&auto=format&fit=crop&q=80')}
                    className="px-2 py-0.5 bg-white hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold"
                  >
                    🍔 برجر
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMealImgUrl('https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&auto=format&fit=crop&q=80')}
                    className="px-2 py-0.5 bg-white hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold"
                  >
                    🍕 بيتزا
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMealImgUrl('https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=400&auto=format&fit=crop&q=80')}
                    className="px-2 py-0.5 bg-white hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold"
                  >
                    🍗 كريسبي ودجاج
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMealImgUrl('https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&auto=format&fit=crop&q=80')}
                    className="px-2 py-0.5 bg-white hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold"
                  >
                    🥩 مشاوي
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddMealModal(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black rounded-xl shadow-md transition active:scale-95"
                >
                  حفظ الصنف في الكتالوج المركزي 💾
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
