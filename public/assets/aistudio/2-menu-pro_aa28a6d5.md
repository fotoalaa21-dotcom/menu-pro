# menu-pro

قواعد قبل أي تعديل:
- افحص الكود الحالي أولاً وتأكد أن المشكلة موجودة فعلاً، ولا تكرر دوالاً أو مكونات موجودة.
- مسموح لك تعديل المصادقة وSSO وقواعد Firestore فقط بالقدر المذكور في هذا البرومنت. لا تغيّر منطق الدفع أو أي ميزة أخرى، ولا تنشر للإنتاج بدون إذني.
- الأسرار تُقرأ من متغيرات البيئة على الخادم فقط. لا تضعها في الواجهة ولا في متغيرات VITE_ ولا في الكود.
- بعد التنفيذ: اعرض الملفات المعدلة فعلاً، وشغّل lint والبناء، وأبلغ بالنتيجة بصدق.

## عاجل (أمان)

1) firestore.rules: أي حساب بريده موثق يستطيع إنشاء عنصر في menu_items و categories و menus و addons ويكتب restaurantId لمطعم غيره (isValidMenuEntityWriteByOwner يفحص ownerUid فقط).
- أضف دالة:
  function ownsRestaurant(rid) {
    return rid is string && exists(/databases/$(database)/documents/restaurants/$(rid))
      && get(/databases/$(database)/documents/restaurants/$(rid)).data.ownerUid == request.auth.uid;
  }
- في create و update لغير المدير العام اشترط: ownsRestaurant(request.resource.data.restaurantId).
- قبلها تأكد أن كل مستند حالي فيه restaurantId و restaurants.ownerUid صحيحين، واعمل سكربت ترحيل إن لزم.

2) src/App.tsx: قراءة menu_items تتم بـ limit(200) بدون فلترة بالمطعم. أضف where('restaurantId','==', المطعم الحالي) في onSnapshot و getDocs، واجعل مفتاح الكاش خاصاً بكل مطعم.

3) دخول الموظفين: كلمات مرور ورموز افتراضية مكتوبة في src/App.tsx و src/data/initialData.ts، والمطابقة تتم داخل المتصفح (QuickAccessLogin.tsx).
- احذف كل القيم الافتراضية من الكود.
- انقل التحقق إلى الخادم: POST /api/staff/login، مع تخزين كلمات المرور مجزّأة (scrypt) عبر firebase-admin، و rate limit، وإرجاع custom token فيه claims: { role, restaurantId }، وقواعد Firestore تعتمد عليها.
- لا يسمح أي موظف بكلمة مرور فارغة.

4) TenantAdminAuthGate.tsx: قيمة sessionStorage وحدها تفتح لوحة المطعم. اشترط دائماً وجود مستخدم Firebase حالي يطابق مالك المطعم أو المدير العام (onAuthStateChanged)، وامسح القيمة عند تسجيل الخروج.

5) مسارات الذكاء الاصطناعي (/api/gemini/*، /api/design-studio/visual-edit، /api/ai/quick-menu-setup): اشترط verifyFirebaseBearerToken أينما لا يوجد تحقق، وأرسل التوكن من الواجهة.

## وظيفي

6) طلبات الزبون الضيف: ownerUid يؤخذ من المستخدم الحالي (getActiveOwnerUid)، وهو الزبون لا صاحب المطعم، ولوحة المطعم تقرأ where ownerUid == صاحب المطعم. اختبر: اطلب من هاتف بدون تسجيل دخول وشوف هل يظهر عند المطعم. إذا لا: أنشئ الطلبات و waiter_calls و bookings عبر مسار خادم يحدد ownerUid من restaurantId، ويحسب المجموع من أسعار قاعدة البيانات، مع rate limit.

## الربط مع المتجر الأساسي

7) استخدم مفتاح الموقع فقط: ترويسة x-sync-api-key = ALAA_SYNC_API_KEY في كل اتصال (sso/verify, subsites/event, renew-subscription) بدل Authorization: Bearer ALAA_SAAS_API_SECRET. المتجر يقرأ مفتاح الموقع من x-sync-api-key فقط.
8) SSO: اقرأ sso_code و slug من جذر الموقع /?sso_code= وليس فقط داخل لوحة المطعم، ثم استدعِ /api/auth/sso-exchange الموجود، ووجّه المستخدم للوحته، وامسح الرمز من الرابط. لا توجّه إلى صفحة الدخول إذا كان الرمز قيد التحقق (منع حلقة التوجيه).
9) التجديد: POST {MAIN_SITE_URL}/api/v1/saas/renew-subscription بالجسم:
  { restaurantId: ALAA_SUBSITE_RESTAURANT_ID, tenantId, ownerUid, email, plan: "monthly"|"yearly", amount, paymentReference }
  الرد 202 يعني قيد المراجعة، لا تفعّل محلياً.
10) التفعيل: مسار خادم يستدعي GET {MAIN_SITE_URL}/api/subsites/subscription-status?tenantId=... بنفس الترويسة، وعند approved يحدّث الاشتراك بـ firebase-admin. استدعه عند فتح لوحة المشترك وبزر "تحديث الحالة"، مع كاش 5 دقائق.
11) MAIN_SITE_URL: احذف الرابط الافتراضي ais-dev من server.ts (DEFAULT_MAIN_SITE_ORIGIN)، وأظهر خطأ واضحاً إذا المتغير غير مضبوط.
