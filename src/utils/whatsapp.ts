import { Order, SiteSettings } from '../types';

/**
 * Sends a WhatsApp notification using the WhatsApp Business API key / UltraMsg / Meta API / Webhook endpoint.
 * Fallbacks to logging and simulated dispatch if no API key or endpoint fails.
 */
export async function sendWhatsAppNotification(
  apiKey: string | undefined,
  targetPhone: string,
  message: string
): Promise<{ success: boolean; method: string }> {
  if (!targetPhone) {
    return { success: false, method: 'none' };
  }

  // Sanitize phone number (digits only)
  const cleanPhone = targetPhone.replace(/\D/g, '');

  if (apiKey && apiKey.trim().length > 0) {
    try {
      // Try posting to WhatsApp Business / UltraMsg API endpoint
      const response = await fetch('https://api.ultramsg.com/send/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          token: apiKey.trim(),
          to: cleanPhone,
          body: message,
        }),
      });
      if (response.ok) {
        return { success: true, method: 'whatsapp_api' };
      }
    } catch (err) {
      console.warn('WhatsApp API call failed, using fallback dispatch.');
    }
  }

  return { success: true, method: 'simulated' };
}

/**
 * Sends automatic WhatsApp notification to restaurant owner/manager when a new order arrives.
 */
export async function notifyNewOrderToOwner(order: Order, siteSettings: SiteSettings) {
  const apiKey = siteSettings.whatsappBusinessApiKey;
  const ownerPhone = siteSettings.whatsappNumber || siteSettings.phone || siteSettings.deliveryPhone;

  if (!ownerPhone) return;

  const itemsList = (order.items || []).map(i => `• ${i.name} (x${i.qty}) - ${i.price * i.qty} ${siteSettings.currency || 'SAR'}`).join('\n');
  const message = `🔔 *طلب جديد ورد إلى المطعم!* 🔔\n\n` +
    `📌 *رقم الطلب:* #${order.id}\n` +
    `🍽️ *الطاولة / النوع:* ${order.table}\n` +
    `👤 *العميل:* ${order.customer?.name || order.customerName || 'عميل محلي'}\n` +
    `📞 *رقم العميل:* ${order.customer?.phone || order.customerPhone || 'غير محدد'}\n` +
    `💰 *الإجمالي:* ${order.total.toFixed(2)} ${siteSettings.currency || 'SAR'}\n\n` +
    `🛒 *الأصناف:*\n${itemsList}\n\n` +
    `⏰ *الوقت:* ${order.time}`;

  return sendWhatsAppNotification(apiKey, ownerPhone, message);
}

/**
 * Sends automatic WhatsApp notification to customer when their order status changes.
 */
export async function notifyOrderStatusToCustomer(order: Order, siteSettings: SiteSettings, newStatus: string) {
  const apiKey = siteSettings.whatsappBusinessApiKey;
  const customerPhone = order.customer?.phone || order.customerPhone || (order.table && (order.table.startsWith('05') || order.table.startsWith('+')) ? order.table : undefined);

  if (!customerPhone) return;

  const statusTranslations: Record<string, string> = {
    pending: 'قيد الانتظار ⏳',
    preparing: 'قيد التجهيز في المطبخ 🍳',
    ready: 'جاهز للاستلام / التقديم 🎉',
    served: 'تم التقديم على الطاولة 🍽️',
    delivered: 'تم التسليم بنجاح 🛵✅'
  };

  const statusName = statusTranslations[newStatus] || newStatus;

  const message = `👋 *مرحباً بك من ${siteSettings.brandName || siteSettings.restaurantName || 'مطعمنا'}!*\n\n` +
    `تم تحديث حالة طلبك رقم *#${order.id}* إلى:\n` +
    `👉 *${statusName}*\n\n` +
    `شكراً لاختيارك ${siteSettings.brandName || 'مطعمنا'}! ❤️`;

  return sendWhatsAppNotification(apiKey, customerPhone, message);
}
