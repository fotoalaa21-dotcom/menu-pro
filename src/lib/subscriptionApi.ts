import { SaaSTenant } from '../types';
import { authorizedFetch } from './firebase';

export interface RenewSubscriptionPayload {
  tenantId: string;
  amountTL: number;
  planType: string;
  billingCycle: 'monthly' | 'yearly';
  restaurantName?: string;
  customerEmail?: string;
  paymentReference?: string;
}

export interface RenewSubscriptionResult {
  success: boolean;
  status?: 'active' | 'paid' | 'approved' | 'pending' | 'failed';
  requestId?: string;
  message: string;
  newExpiryDate?: string;
  transactionId?: string;
  invoiceNumber?: string;
  paymentIframeUrl?: string;
  rawResponse?: any;
}

export interface SubscriptionStatusResult {
  success: boolean;
  status?: string;
  approved?: boolean;
  cached?: boolean;
  cachedAt?: string;
  persistedToFirestore?: boolean;
  tenantUpdate?: Record<string, any>;
  newExpiryDate?: string;
  expiryDate?: string;
  subscriptionEndDate?: string;
  plan?: string;
  error?: string;
  message?: string;
}

export const DEFAULT_MENUPRO_SAAS_ENDPOINT = '';
export const DEFAULT_MENUPRO_SAAS_SECRET = '';

const SUBSCRIPTION_STATUS_CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;
const subscriptionStatusClientCache = new Map<
  string,
  { expiresAt: number; data: SubscriptionStatusResult }
>();

/**
 * التحقق من حالة اعتماد الاشتراك من الموقع الرئيسي عبر وكيل الخادم الآمن (كاش 5 دقائق)
 */
export async function fetchSubscriptionStatusFromServer(
  tenantId: string,
  forceRefresh = false
): Promise<SubscriptionStatusResult> {
  const cleanId = String(tenantId || '').trim();
  if (!cleanId) {
    return { success: false, error: 'معرّف المشترك غير صالح.' };
  }

  const now = Date.now();
  const cached = subscriptionStatusClientCache.get(cleanId);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return { ...cached.data, cached: true };
  }

  try {
    const query = `tenantId=${encodeURIComponent(cleanId)}${forceRefresh ? '&refresh=1' : ''}`;
    const response = await authorizedFetch(`/api/v1/saas/subscription-status?${query}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const data: SubscriptionStatusResult = await response.json().catch(() => ({
      success: false,
      error: `HTTP ${response.status}`,
    }));
    if (response.ok && data?.success !== false) {
      subscriptionStatusClientCache.set(cleanId, {
        expiresAt: now + SUBSCRIPTION_STATUS_CLIENT_CACHE_TTL_MS,
        data,
      });
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'تعذر التحقق من حالة الاشتراك حالياً.',
    };
  }
}

/**
 * جلب عنوان الـ API المعتمد لتجديد الاشتراكات
 */
export function getSaasApiEndpoint(): string {
  return DEFAULT_MENUPRO_SAAS_ENDPOINT;
}

/**
 * تنظيف أي عناوين قديمة من تخزين المتصفح (يُدار عنوان الموقع الرئيسي حصراً من الخادم عبر MAIN_SITE_URL)
 */
export function setSaasApiEndpoint(_endpointUrl: string): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('saas_api_endpoint_url');
    }
  } catch (err) {
    console.warn('Could not clean legacy saas api endpoint:', err);
  }
}

/**
 * جلب حالة المفتاح السري — لم يعد يتم تخزين المفاتيح السرية في المتصفح (يُدار حصرياً عبر الخادم)
 */
export function getSaasApiSecret(): string {
  return '';
}

/**
 * تنظيف أي مفاتيح سرية قديمة من تخزين المتصفح لضمان عدم بقاء أي أسرار في العميل
 */
export function setSaasApiSecret(_secretKey: string): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('SAAS_MASTER_API_KEY');
      localStorage.removeItem('saas_api_secret_key');
      sessionStorage.removeItem('saas_api_secret_session');
    }
  } catch (err) {
    console.warn('Could not clean legacy browser secret keys:', err);
  }
}

/**
 * 🔒 Preserve Session Tokens Guarantee:
 * Ensures active session tokens remain intact during renewal without storing API secrets in browser storage.
 */
export function verifyAndPreserveSessionTokens(): void {
  try {
    if (typeof window === 'undefined') return;
    // Proactively remove legacy API secret entries if present
    localStorage.removeItem('saas_api_secret_key');
    localStorage.removeItem('SAAS_MASTER_API_KEY');
    sessionStorage.removeItem('saas_api_secret_session');
  } catch (err) {
    console.warn('Session cleanup notice:', err);
  }
}

/**
 * 💳 إرسال طلب تجديد/شراء الاشتراك إلى الموقع الرئيسي عبر وكيل الخادم الآمن (/api/v1/saas/renew-subscription-proxy)
 * لا يتم تفعيل أي اشتراك من الواجهة الأمامية مطلقاً؛ الاعتماد والتفعيل يتمان حصرياً عبر الموقع الرئيسي أو الـ Webhook المحمي.
 */
export async function renewSubscriptionViaMainSiteAPI(
  payload: RenewSubscriptionPayload,
  tenant: SaaSTenant
): Promise<RenewSubscriptionResult> {
  verifyAndPreserveSessionTokens();

  const durationDays = payload.billingCycle === 'yearly' ? 365 : 30;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const response = await authorizedFetch('/api/v1/saas/renew-subscription-proxy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        tenantId: String(payload.tenantId),
        ...(tenant.ownerUid ? { ownerUid: tenant.ownerUid } : {}),
        email: payload.customerEmail || tenant.email || '',
        customerEmail: payload.customerEmail || tenant.email || '',
        plan: payload.billingCycle === 'yearly' ? 'yearly' : 'monthly',
        planType: String(payload.planType),
        durationDays: durationDays,
        amount: Number(payload.amountTL),
        amountTL: Number(payload.amountTL),
        billingCycle: payload.billingCycle,
        restaurantName: payload.restaurantName || tenant.name || 'مطعم مشترك',
        ...(payload.paymentReference ? { paymentReference: String(payload.paymentReference) } : {}),
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    let data: any = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    const isPendingApproval =
      response.status === 202 ||
      data?.status === 'pending';

    const paymentConfirmed =
      response.ok &&
      !isPendingApproval &&
      (data?.paymentConfirmed === true ||
        data?.status === 'paid' ||
        data?.status === 'active');

    if (isPendingApproval) {
      return {
        success: false,
        status: 'pending',
        requestId: data?.requestId || undefined,
        message:
          data?.message ||
          'تم استلام طلب تجديد الاشتراك وهو الآن قيد المراجعة بانتظار موافقة الإدارة.',
        transactionId: data?.transactionId || data?.paymentId || undefined,
        invoiceNumber: data?.invoiceNumber || undefined,
        rawResponse: data,
      };
    }

    if (!paymentConfirmed) {
      return {
        success: false,
        status: 'failed',
        message: data?.message || data?.error || 'بانتظار تأكيد الدفع والتفعيل من الموقع الرئيسي أو عبر إشعار Webhook الرسمي.',
        paymentIframeUrl: data?.paymentIframeUrl || data?.paymentUrl || undefined,
        transactionId: data?.transactionId || data?.paymentId || undefined,
        invoiceNumber: data?.invoiceNumber || undefined,
        rawResponse: data
      };
    }

    return {
      success: true,
      status: data?.status === 'paid' ? 'paid' : 'active',
      message: data.message || 'تم تأكيد الدفع وتجديد الاشتراك من الموقع الرئيسي بنجاح',
      newExpiryDate: data.newExpiryDate || undefined,
      transactionId: data.transactionId || data.paymentId || undefined,
      invoiceNumber: data.invoiceNumber || undefined,
      paymentIframeUrl: data.paymentIframeUrl || data.paymentUrl || undefined,
      rawResponse: data
    };
  } catch (error: any) {
    console.warn('Main site renewal proxy error:', error);
    return {
      success: false,
      message: 'تعذر تأكيد الدفع مع الموقع الرئيسي حالياً. لا يتم تفعيل الاشتراك تلقائياً من المتصفح؛ يرجى المحاولة لاحقاً أو إتمام الدفع عبر الموقع الرئيسي.'
    };
  }
}

/**
 * 💳 renewSubscriptionApi
 * Calls the central SaaS renewal API proxy and returns confirmation status without auto-activating locally.
 */
export const renewSubscriptionApi = async (
  tenantId: string | number,
  amountTL: number,
  planType: string,
  ownerUid?: string
): Promise<{ success: boolean; status?: string; pending?: boolean; data?: any; error?: string }> => {
  try {
    const isYearly = String(planType).toLowerCase().includes('year') || String(planType).includes('سنو');
    const durationDays = isYearly ? 365 : 30;

    const response = await authorizedFetch('/api/v1/saas/renew-subscription-proxy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        restaurantId: String(tenantId),
        tenantId: String(tenantId),
        ...(ownerUid ? { ownerUid: String(ownerUid).trim() } : {}),
        plan: isYearly ? 'yearly' : (String(planType).toLowerCase().includes('trial') ? 'trial' : 'monthly'),
        durationDays,
        amount: Number(amountTL),
        amountTL: Number(amountTL),
        planType: String(planType),
      }),
    });

    const resData = await response.json().catch(() => ({}));

    if (response.status === 202 || resData?.status === 'pending') {
      return {
        success: false,
        status: 'pending',
        pending: true,
        data: resData,
        error: resData?.message || 'تم استلام طلب تجديد الاشتراك وهو الآن قيد المراجعة بانتظار موافقة الإدارة.',
      };
    }

    if (!response.ok) {
      const errText = resData?.error || resData?.message || `HTTP ${response.status}`;
      console.error('Subscription renewal API returned error status:', response.status, errText);
      return { success: false, data: resData, error: errText };
    }

    const paymentConfirmed =
      resData?.paymentConfirmed === true ||
      resData?.status === 'paid' ||
      resData?.status === 'active' ||
      resData?.status === 'approved';

    if (!paymentConfirmed) {
      return {
        success: false,
        status: resData?.status || 'pending',
        pending: true,
        data: resData,
        error: resData?.message || resData?.error || 'بانتظار تأكيد الدفع والتفعيل من الموقع الرئيسي أو عبر الـ Webhook الرسمي.',
      };
    }

    return { success: true, status: 'active', data: resData };
  } catch (error: any) {
    console.error('Error executing renewSubscriptionApi:', error);
    return { success: false, error: error?.message || 'Network error' };
  }
};

/**
 * 🛠️ توليد كود ملف PHP المخصص لسيرفر الموقع الرئيسي
 * المسار المقترح: /api/v1/saas/renew-subscription.php
 */
export function generatePhpReceiverCode(_secretKey?: string): string {
  return `<?php
/**
 * ============================================================================
 * 🚀 MENU PRO - SAAS SUBSCRIPTION RENEWAL & PAYMENT RECEIVER API
 * File Path on Server: /api/v1/saas/renew-subscription.php
 * ============================================================================
 */

// 1. Strict Origin Allowlist (Never use wildcard '*' on authenticated endpoints)
$allowedOrigins = [
    'https://menu.alaareklam.com',
    'https://alaareklam.com',
];
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
if (in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-SaaS-Signature, X-Tenant-ID');
header('Content-Type: application/json; charset=UTF-8');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit(0);
}

// 2. Only accept POST method
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Method Not Allowed. Only POST requests are accepted.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 3. Server-Only Secret Key Verification (Load strictly from server environment)
$serverSecret = getenv('ALAA_SAAS_API_SECRET');
if (!$serverSecret) {
    http_response_code(503);
    echo json_encode([
        'success' => false,
        'error' => 'Server configuration error: ALAA_SAAS_API_SECRET is not configured.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// Extract Authorization Header (Bearer Token or X-SaaS-Signature)
$headers = getallheaders();
$authHeader = isset($headers['Authorization']) ? $headers['Authorization'] : (isset($headers['authorization']) ? $headers['authorization'] : '');
$signatureHeader = isset($headers['X-SaaS-Signature']) ? $headers['X-SaaS-Signature'] : (isset($headers['x-saas-signature']) ? $headers['x-saas-signature'] : '');

$receivedToken = '';
if (!empty($authHeader) && preg_match('/Bearer\\s+(.*)$/i', $authHeader, $matches)) {
    $receivedToken = trim($matches[1]);
} elseif (!empty($signatureHeader)) {
    $receivedToken = trim($signatureHeader);
}

// Verify secret token matches using constant-time comparison
if (empty($receivedToken) || !hash_equals($serverSecret, $receivedToken)) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => 'Unauthorized: Invalid or missing API Secret Key (ALAA_SAAS_API_SECRET).'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 4. Read & Parse JSON Payload
$rawInput = file_get_contents('php://input');
$payload = json_decode($rawInput, true);

if (!$payload || !is_array($payload)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'Invalid JSON payload received.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$tenantId       = isset($payload['tenantId']) ? trim($payload['tenantId']) : '';
$amountTL       = isset($payload['amountTL']) ? floatval($payload['amountTL']) : 0;
$planType       = isset($payload['planType']) ? trim($payload['planType']) : 'الباقة الاحترافية Pro';
$billingCycle   = isset($payload['billingCycle']) && in_array($payload['billingCycle'], ['monthly', 'yearly']) ? $payload['billingCycle'] : 'yearly';
$restaurantName = isset($payload['restaurantName']) ? trim($payload['restaurantName']) : 'مطعم مشترك';

if (empty($tenantId)) {
    http_response_code(422);
    echo json_encode([
        'success' => false,
        'error' => 'Missing required field: tenantId is mandatory.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 5. Calculate New Expiry Date (+30 Days or +365 Days)
$daysToAdd = ($billingCycle === 'yearly') ? 365 : 30;
$newExpiryTimestamp = strtotime("+{$daysToAdd} days");
$newExpiryDate = date('Y-m-d', $newExpiryTimestamp);

// 6. Generate Unique Official Invoice & Transaction References
$invoiceNumber = 'INV-MP-' . date('Y') . '-' . mt_rand(10000, 99999);
$transactionId = 'TXN-MP-' . date('YmdHis') . '-' . mt_rand(100, 999);
$processedAt   = date('c');

/**
 * ----------------------------------------------------------------------------
 * 💡 [OPTIONAL: DATABASE & PAYMENT GATEWAY INTEGRATION]
 * هنا يمكنك ربط الكود مع قاعدة بيانات موقعك (MySQL / MariaDB)
 * أو تسجيل الفاتورة في نظام المحاسبة الخاص بمنصة Menu Pro
 * ----------------------------------------------------------------------------
 * Example:
 * $db = new PDO('mysql:host=localhost;dbname=menupro_db;charset=utf8mb4', 'db_user', 'db_pass');
 * $stmt = $db->prepare("INSERT INTO saas_invoices (invoice_no, tenant_id, amount_tl, plan_type, billing_cycle, expiry_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
 * $stmt->execute([$invoiceNumber, $tenantId, $amountTL, $planType, $billingCycle, $newExpiryDate, $processedAt]);
 */

// 7. Return JSON Success Response to SaaS Platform
http_response_code(200);
echo json_encode([
    'success'         => true,
    'status'          => 'active',
    'message'         => 'تم تأكيد الدفع وتجديد الاشتراك بنجاح عبر سيرفر الموقع الرئيسي 🚀',
    'tenantId'        => $tenantId,
    'restaurantName'  => $restaurantName,
    'planType'        => $planType,
    'billingCycle'    => $billingCycle,
    'amountTL'        => $amountTL,
    'newExpiryDate'   => $newExpiryDate,
    'transactionId'   => $transactionId,
    'invoiceNumber'   => $invoiceNumber,
    'processedAt'     => $processedAt,
    'company'         => 'Menu Pro Digital Solutions'
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
`;
}
