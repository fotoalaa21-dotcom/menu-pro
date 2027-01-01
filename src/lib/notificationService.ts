import { doc, collection, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, isQuotaExceeded, sanitizeForFirestore, safeSetDoc, safeUpdateDoc, safeDeleteDoc, handleFirestoreError } from './firebase';
import { SystemNotification } from '../types';

export const NOTIFICATIONS_COLLECTION = 'system_notifications';

/**
 * 📤 إرسال إشعار فوري من صاحب المطعم إلى المشرف العام (السوبر أدمن)
 * مثل: طلب ترقية باقة، تفعيل دومين، طلب خدمة مأجورة، أو مواد طباعة
 */
export async function sendNotificationToMaster(data: {
  title: string;
  message: string;
  type: SystemNotification['type'];
  tenantId?: number;
  tenantSlug?: string;
  tenantName?: string;
  tenantEmail?: string;
  tenantPhone?: string;
  requestedPlan?: 'basic' | 'plus' | 'pro' | 'enterprise';
  requestedDomain?: string;
  requestedService?: string;
  actionType?: SystemNotification['actionType'];
  actionPayload?: any;
}): Promise<SystemNotification> {
  const notifId = 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const nowStr = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });

  const newNotif: SystemNotification = {
    id: notifId,
    title: data.title,
    message: data.message,
    type: data.type,
    tenantId: data.tenantId,
    tenantSlug: data.tenantSlug,
    tenantName: data.tenantName,
    tenantEmail: data.tenantEmail,
    tenantPhone: data.tenantPhone,
    targetRole: 'super_admin',
    requestedPlan: data.requestedPlan,
    requestedDomain: data.requestedDomain,
    requestedService: data.requestedService,
    actionType: data.actionType || 'none',
    actionPayload: data.actionPayload,
    read: false,
    timestamp: nowStr,
  };

  if (db && !isQuotaExceeded()) {
    try {
      const docRef = doc(db, NOTIFICATIONS_COLLECTION, notifId);
      await safeSetDoc(docRef, sanitizeForFirestore(newNotif));
    } catch (err) {
      handleFirestoreError(err, 'sendNotificationToMaster');
    }
  }

  return newNotif;
}

/**
 * 📥 إرسال إشعار فوري من المشرف العام إلى صاحب مطعم محدد
 * مثل: تم تفعيل الدومين، تم تمديد الاشتراك، أو الموافقة على الطلب
 */
export async function sendNotificationToOwner(
  tenantId: number,
  data: {
    title: string;
    message: string;
    type?: SystemNotification['type'];
    tenantSlug?: string;
    tenantName?: string;
    actionType?: SystemNotification['actionType'];
    actionPayload?: any;
  }
): Promise<SystemNotification> {
  const notifId = 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const nowStr = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });

  const newNotif: SystemNotification = {
    id: notifId,
    title: data.title,
    message: data.message,
    type: data.type || 'system',
    tenantId: tenantId,
    targetTenantId: tenantId,
    tenantSlug: data.tenantSlug,
    targetTenantSlug: data.tenantSlug,
    tenantName: data.tenantName,
    targetRole: 'owner',
    actionType: data.actionType || 'none',
    actionPayload: data.actionPayload,
    read: false,
    timestamp: nowStr,
  };

  if (db && !isQuotaExceeded()) {
    try {
      const docRef = doc(db, NOTIFICATIONS_COLLECTION, notifId);
      await safeSetDoc(docRef, sanitizeForFirestore(newNotif));
    } catch (err) {
      handleFirestoreError(err, 'sendNotificationToOwner');
    }
  }

  return newNotif;
}

/**
 * 📢 إرسال بث / تنبيه عام لجميع أصحاب المطاعم من المشرف العام
 */
export async function sendBroadcastNotification(data: {
  title: string;
  message: string;
}): Promise<SystemNotification> {
  const notifId = 'broadcast_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const nowStr = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });

  const newNotif: SystemNotification = {
    id: notifId,
    title: data.title,
    message: data.message,
    type: 'broadcast',
    targetRole: 'all',
    read: false,
    timestamp: nowStr,
  };

  if (db && !isQuotaExceeded()) {
    try {
      const docRef = doc(db, NOTIFICATIONS_COLLECTION, notifId);
      await safeSetDoc(docRef, sanitizeForFirestore(newNotif));
    } catch (err) {
      handleFirestoreError(err, 'sendBroadcastNotification');
    }
  }

  return newNotif;
}

/**
 * تحديث حالة الإشعار إلى مقروء
 */
export async function markNotificationAsReadInDb(id: string): Promise<void> {
  if (db && !isQuotaExceeded()) {
    try {
      const docRef = doc(db, NOTIFICATIONS_COLLECTION, id);
      await safeUpdateDoc(docRef, { read: true });
    } catch (err) {
      handleFirestoreError(err, 'markNotificationAsReadInDb');
    }
  }
}

/**
 * حذف إشعار من قاعدة البيانات
 */
export async function deleteNotificationFromDb(id: string): Promise<void> {
  if (db && !isQuotaExceeded()) {
    try {
      const docRef = doc(db, NOTIFICATIONS_COLLECTION, id);
      await safeDeleteDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, 'deleteNotificationFromDb');
    }
  }
}
