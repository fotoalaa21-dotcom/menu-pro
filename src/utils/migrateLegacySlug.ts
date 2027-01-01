/**
 * Safe Legacy Slug Migration Utility
 * Copies data from 'alaa-menu' or 'alaa-menu-main' to 'menu-pro' in Firestore
 * WITHOUT deleting any old legacy data or backups.
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, sanitizeForFirestore, stripSecretsForFirestore } from '../lib/firebase';

export async function migrateLegacySlugsToMenuPro(): Promise<{ success: boolean; migrated: string[]; message: string }> {
  if (!db) {
    return { success: false, migrated: [], message: 'Firestore غير متصل.' };
  }

  const legacySlugs = ['alaa-menu', 'alaa-menu-main'];
  const targetSlug = 'menu-pro';
  const migrated: string[] = [];

  try {
    // 1. Migrate site_settings
    for (const legacySlug of legacySlugs) {
      const oldSettingsRef = doc(db, 'site_settings', legacySlug);
      const oldSettingsSnap = await getDoc(oldSettingsRef);
      if (oldSettingsSnap.exists()) {
        const data = oldSettingsSnap.data();
        const newSettingsRef = doc(db, 'site_settings', targetSlug);

        const payload = sanitizeForFirestore(stripSecretsForFirestore({
          ...data,
          slug: targetSlug,
          migratedFrom: legacySlug,
          migratedAt: new Date().toISOString()
        }));

        await setDoc(newSettingsRef, payload, { merge: true });
        migrated.push(`site_settings/${legacySlug} -> site_settings/${targetSlug}`);
      }
    }

    // 2. Migrate restaurants collection
    for (const legacySlug of legacySlugs) {
      const oldRestaurantRef = doc(db, 'restaurants', legacySlug);
      const oldRestaurantSnap = await getDoc(oldRestaurantRef);
      if (oldRestaurantSnap.exists()) {
        const data = oldRestaurantSnap.data();
        const newRestaurantRef = doc(db, 'restaurants', targetSlug);

        const payload = sanitizeForFirestore(stripSecretsForFirestore({
          ...data,
          slug: targetSlug,
          restaurantId: targetSlug,
          migratedFrom: legacySlug,
          migratedAt: new Date().toISOString()
        }));

        await setDoc(newRestaurantRef, payload, { merge: true });
        migrated.push(`restaurants/${legacySlug} -> restaurants/${targetSlug}`);
      }
    }

    return {
      success: true,
      migrated,
      message: migrated.length > 0
        ? `تمت ترقية وترحيل البيانات بنجاح من الروابط القديمة إلى (${targetSlug}) مع الاحتفاظ بالبيانات الأصلية كاملة دون حذفها!`
        : `لم يتم العثور على بيانات قديمة للترحيل، البيانات الحالية على (${targetSlug}) حديثة ومنظمة.`
    };
  } catch (error: any) {
    console.error('Migration error:', error);
    return {
      success: false,
      migrated,
      message: `حدث خطأ أثناء ترحيل البيانات: ${error?.message || error}`
    };
  }
}
