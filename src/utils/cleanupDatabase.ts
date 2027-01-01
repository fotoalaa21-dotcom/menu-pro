import { db, auth, isVerifiedSuperAdminUser, sanitizeForFirestore, handleFirestoreError, isQuotaExceeded, safeSetDoc, safeDeleteDoc } from '../lib/firebase';
import { collection, getDocs, doc } from 'firebase/firestore';
import { initialSiteSettings, initialCategories, initialMenuItems, initialOffers } from '../data/initialData';

export interface CleanupResult {
  success: boolean;
  localStorageCleaned: boolean;
  deletedFirestoreDocsCount: number;
  deletedDocPaths: string[];
  preservedEntities: string[];
  logs: string[];
}

/**
 * دالة شاملة لتنظيف الذاكرة المحلية LocalStorage وقاعدة بيانات Firestore السحابية:
 * 1. حذف أي Tenant أو مطعم لا ينتمي للمعرف الأساسي '1' أو 'al-thawq'.
 * 2. حذف أي وجبة أو قائمة طعام تتبع لمطاعم أخرى غير '1' أو 'al-thawq'.
 * 3. إعادة ضبط البيانات المحلية للمطعم الرئيسي 'Menu Pro'.
 */
export async function cleanUpLocalStorageAndFirestore(): Promise<CleanupResult> {
  const result: CleanupResult = {
    success: true,
    localStorageCleaned: false,
    deletedFirestoreDocsCount: 0,
    deletedDocPaths: [],
    preservedEntities: ['Tenant ID: 1', 'Restaurant Slug: menu-pro', 'Menu Pro'],
    logs: [],
  };

  const addLog = (msg: string) => {
    result.logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
    console.log(`[Data-CleanUp] ${msg}`);
  };

  addLog('بدء عملية تنظيف وتطهير البيانات المحلية والسحابية...');

  // =========================================================================
  // 1. تنظيف LOCALSTORAGE
  // =========================================================================
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      // 1.1 تنظيف قائمة المستأجرين (saas_tenants_v1)
      const rawTenants = localStorage.getItem('saas_tenants_v1');
      if (rawTenants) {
        try {
          const parsed = JSON.parse(rawTenants);
          if (Array.isArray(parsed)) {
            const cleanedTenants = parsed.filter((t: any) => {
              const idStr = String(t.id || '').trim();
              const slugStr = String(t.slug || '').trim().toLowerCase();
              return idStr === '1' || slugStr === 'menu-pro' || slugStr === 'al-thawq';
            });

            // إذا لم يكن المطعم الأساسي موجوداً، نعيد ضبطه
            if (cleanedTenants.length === 0) {
              cleanedTenants.push({
                id: 1,
                name: 'Menu Pro',
                ownerName: 'الإدارة العامة',
                slug: 'menu-pro',
                username: 'menupro',
                email: 'info@menupro.app',
                password: '',
                phone: '',
                customDomain: '',
                plan: 'الباقة الملكية Enterprise VIP 🍽️',
                price: 2500,
                type: 'سنوي',
                status: 'نشط ومفعل',
                isAdminPanelEnabled: true,
                isApprovedByAdmin: true,
                isEmailVerified: true,
                expiry: '2028-09-16',
                businessType: 'restaurant',
                subtitle: 'المنظومة السحابية الذكية لإدارة المطاعم ونقاط البيع 🍽️',
                logoUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=300&auto=format&fit=crop&q=80'
              });
            } else {
              // توحيد بيانات المطعم الأساسي
              cleanedTenants[0].name = 'Menu Pro';
              cleanedTenants[0].slug = 'menu-pro';
              cleanedTenants[0].customDomain = '';
            }

            localStorage.setItem('saas_tenants_v1', JSON.stringify(cleanedTenants));
            addLog(`تم تنظيف قائمة المستأجرين محلياً (${cleanedTenants.length} مطعم فقط: المعرف 1 / menu-pro).`);
          }
        } catch (e) {
          console.warn('Error cleaning tenants in localStorage:', e);
        }
      }

      // 1.2 تنظيف إعدادات الموقع وتوحيدها مع Menu Pro
      try {
        const rawSettings = localStorage.getItem('saas_site_settings_v1');
        if (rawSettings) {
          const parsed = JSON.parse(rawSettings);
          const cleanedSettings = {
            ...initialSiteSettings,
            ...parsed,
            brandName: 'Menu Pro',
            slug: 'menu-pro',
            customDomain: '',
          };
          localStorage.setItem('saas_site_settings_v1', JSON.stringify(cleanedSettings));
          addLog('تم توحيد إعدادات الموقع الأساسية لـ Menu Pro.');
        }
      } catch {}

      // 1.3 تنظيف الإشعارات غير المرتبطة بالمعرف 1
      try {
        const rawNotifs = localStorage.getItem('saas_notifications_v1');
        if (rawNotifs) {
          const parsed = JSON.parse(rawNotifs);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter((n: any) => !n.tenantId || String(n.tenantId) === '1');
            localStorage.setItem('saas_notifications_v1', JSON.stringify(cleaned));
          }
        }
      } catch {}

      // 1.4 تنظيف الطلبات والأصناف القديمة غير المتطابقة
      try {
        const rawOrders = localStorage.getItem('saas_orders_v1');
        if (rawOrders) {
          const parsed = JSON.parse(rawOrders);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter((o: any) => !o.restaurantId || String(o.restaurantId) === '1' || o.restaurantId === 'menu-pro' || o.restaurantId === 'al-thawq');
            localStorage.setItem('saas_orders_v1', JSON.stringify(cleaned));
          }
        }
      } catch {}

      // 1.5 إزالة المفاتيح المؤقتة أو المخلفات القديمة
      const legacyKeysToRemove = [
        'offline_pos_orders_queue_legacy',
        'saas_legacy_tenants',
        'seninevin_catalog_cache',
        'tac_menu_temp'
      ];
      legacyKeysToRemove.forEach(k => localStorage.removeItem(k));

      result.localStorageCleaned = true;
      addLog('اكتمل تنظيف LocalStorage بنجاح.');
    }
  } catch (lsErr: any) {
    addLog(`تنبيه أثناء تنظيف LocalStorage: ${lsErr?.message || lsErr}`);
  }

  // =========================================================================
  // 2. تنظيف قاعدة بيانات FIRESTORE السحابية
  // =========================================================================
  if (db && !isQuotaExceeded() && isVerifiedSuperAdminUser(auth.currentUser)) {
    addLog('بدء فحص وحذف البيانات الغريبة من Firestore...');

    // 2.1 تنظيف كولكشن `restaurants`
    try {
      const restSnapshot = await getDocs(collection(db, 'restaurants'));
      addLog(`تم العثور على ${restSnapshot.size} وثيقة في كولكشن 'restaurants'.`);

      for (const docSnap of restSnapshot.docs) {
        const docId = docSnap.id.trim();
        const docData = docSnap.data();
        const rId = String(docData.restaurantId || docData.id || docId).trim();
        const slug = String(docData.slug || '').trim().toLowerCase();

        const isPrimary = docId === '1' || docId === 'menu-pro' || docId === 'al-thawq' || rId === '1' || slug === 'menu-pro' || slug === 'al-thawq';

        if (!isPrimary) {
          // حذف الوثيقة الغريبة
          await safeDeleteDoc(doc(db, 'restaurants', docId));
          result.deletedFirestoreDocsCount++;
          result.deletedDocPaths.push(`restaurants/${docId} (${docData.name || 'بدون اسم'})`);
          addLog(`🗑️ تم حذف وثيقة مطعم غريبة: restaurants/${docId} (${docData.name || ''})`);
        } else {
          addLog(`✅ الاحتفاظ بوثيقة المطعم الأساسي: restaurants/${docId}`);
        }
      }

      // ضمان وجود المطعم الأساسي 1 في Firestore
      const primaryDocRef = doc(db, 'restaurants', '1');
      await safeSetDoc(primaryDocRef, sanitizeForFirestore({
        id: 1,
        restaurantId: '1',
        name: 'Menu Pro',
        slug: 'menu-pro',
        brandName: 'Menu Pro',
        email: 'info@menupro.app',
        phone: '',
        address: '',
        isSubscriptionActive: true,
        subscriptionPlan: 'yearly',
        plan: 'الباقة الملكية Enterprise VIP 🍽️',
        expiryDate: '2028-09-16',
        storagePath: 'storage/digital_menus/1',
        updatedAt: new Date().toISOString()
      }), { merge: true });
      addLog('تم تحديث وتثبيت وثيقة المطعم الأساسي (restaurants/1) بنجاح.');
    } catch (err: any) {
      addLog(`خطأ/تنبيه أثناء تنظيف restaurants: ${err?.message || err}`);
    }

    // 2.2 تنظيف كولكشن `menus`
    try {
      const menusSnapshot = await getDocs(collection(db, 'menus'));
      addLog(`تم العثور على ${menusSnapshot.size} وثيقة في كولكشن 'menus'.`);

      for (const docSnap of menusSnapshot.docs) {
        const docId = docSnap.id.trim();
        const docData = docSnap.data();
        const rId = String(docData.restaurantId || '').trim();

        // نفحص هل الوثيقة تتبع للمطعم 1 أو menu-pro
        const isMasterDocFor1 = docId === 'restaurant_1' || docId === 'restaurant_menu-pro' || docId === 'restaurant_al-thawq';
        const isItemDocFor1 = docId.startsWith('1_') || docId.startsWith('menu-pro_') || docId.startsWith('al-thawq_');
        const hasRestaurantId1 = rId === '1' || rId === 'menu-pro' || rId === 'al-thawq' || !rId;

        const belongsToPrimary = isMasterDocFor1 || (isItemDocFor1 && hasRestaurantId1);

        if (!belongsToPrimary) {
          await safeDeleteDoc(doc(db, 'menus', docId));
          result.deletedFirestoreDocsCount++;
          result.deletedDocPaths.push(`menus/${docId}`);
          addLog(`🗑️ تم حذف قائمة/صنف لا يتبع للمطعم 1: menus/${docId}`);
        }
      }
    } catch (err: any) {
      addLog(`خطأ/تنبيه أثناء تنظيف menus: ${err?.message || err}`);
    }

    // 2.3 تنظيف كولكشن `tenants` (إن وجدت كولكشن مباشرة في Firestore)
    try {
      const tenantsSnapshot = await getDocs(collection(db, 'tenants'));
      for (const docSnap of tenantsSnapshot.docs) {
        const docId = docSnap.id.trim();
        const data = docSnap.data();
        if (docId !== '1' && docId !== 'menu-pro' && docId !== 'al-thawq' && String(data.id) !== '1' && data.slug !== 'menu-pro' && data.slug !== 'al-thawq') {
          await safeDeleteDoc(doc(db, 'tenants', docId));
          result.deletedFirestoreDocsCount++;
          result.deletedDocPaths.push(`tenants/${docId}`);
          addLog(`🗑️ تم حذف tenant غريب من Firestore: tenants/${docId}`);
        }
      }
    } catch {
      // الكولكشن قد لا تكون موجودة، لا مشكلة
    }

    // 2.4 تنظيف كولكشن `orders` التابعة لمطاعم أخرى
    try {
      const ordersSnapshot = await getDocs(collection(db, 'orders'));
      for (const docSnap of ordersSnapshot.docs) {
        const docId = docSnap.id.trim();
        const data = docSnap.data();
        const rId = String(data.restaurantId || '').trim();
        if (rId && rId !== '1' && rId !== 'menu-pro' && rId !== 'al-thawq') {
          await safeDeleteDoc(doc(db, 'orders', docId));
          result.deletedFirestoreDocsCount++;
          result.deletedDocPaths.push(`orders/${docId}`);
          addLog(`🗑️ تم حذف طلب قديم لمطعم آخر: orders/${docId}`);
        }
      }
    } catch {
      // Ignore if orders collection empty
    }
  } else {
    addLog('تنبيه: لم يتم الاتصال بـ Firestore أو أن بيئة العمل تعمل بوضع Offline.');
  }

  addLog(`✅ اكتملت العملية بنجاح! تم حذف ${result.deletedFirestoreDocsCount} وثيقة سحابية وتطهير الذاكرة المحلية.`);
  return result;
}

// إتاحة الدالة في متصفح window لتشغيلها يدوياً من Console عند الرغبة
if (typeof window !== 'undefined') {
  (window as any).runDatabaseCleanup = cleanUpLocalStorageAndFirestore;
  (window as any).cleanUpLocalStorageAndFirestore = cleanUpLocalStorageAndFirestore;
}
