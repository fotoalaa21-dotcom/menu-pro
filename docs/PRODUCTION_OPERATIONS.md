# دليل التشغيل التجاري — Menu Pro (`menu-pro`)

هذا الدليل يوثّق إعدادات الإنتاج والنسخ الاحتياطي وخطة التسمية/النقل الاختيارية لمشروع **Menu Pro**. **لم يتم تفعيل أي خدمة مدفوعة أو نقل بيانات أو نشر تلقائي.**

---

## 1. توحيد الأسماء (`Menu Pro` / `menu-pro`)

| العنصر | الاسم الجديد الموحّد | الحالة |
| --- | --- | --- |
| الاسم التجاري | `Menu Pro` | معتمد |
| Cloud Run Service | `menu-pro` | تم التحديث في `cloudrun.service.yaml` |
| Dedicated Service Account | `menu-pro-prod-sa` | تم التحديث في `cloudrun.service.yaml` |
| Docker Image | `menu-pro` | تم التحديث في `cloudrun.service.yaml` |
| Secret Manager Secrets | `menu-pro-printshop-webhook-secret`, `menu-pro-saas-api-secret`, `menu-pro-gemini-api-key` | تم التحديث في `cloudrun.service.yaml` |
| Emulator Test Project | `demo-menu-pro-test` | تم التحديث في `package.json` و`tests/emulator.integration.test.ts` |
| Firebase / GCP Project ID الحالي | `alaa-reklam` *(المشروع الفعلي حالياً)* | **لم يُغيَّر** (معرّف GCP غير قابل للتعديل بعد الإنشاء) |
| متغيرات بيئة الربط وروابط API | `PRINTSHOP_WEBHOOK_SECRET`, `ALAA_SAAS_API_SECRET`, `ALAA_SYNC_API_KEY`, `ALAA_SUBSITE_RESTAURANT_ID`, `/api/v1/saas/*`, `/api/auth/sso-exchange` | **لم تُغيَّر** لعدم كسر الـ SSO والمواقع المرتبطة |

---

## 2. خطة الانتقال الآمن إلى مشروع Firebase / GCP جديد (`menu-pro`) — اختيارية ولم تُنفّذ

> معرّف Google Cloud Project (`alaa-reklam`) **لا يمكن إعادة تسميته**. إذا أردت أن يكون الـ Project ID نفسه `menu-pro`، نفّذ الخطوات التالية يدوياً بعد التأكد من توفر المعرّف عالمياً:

1. **إنشاء المشروع الجديد (لا تحذف `alaa-reklam`):** أنشئ مشروع Google Cloud / Firebase جديد باسم `Menu Pro` ومعرّف `menu-pro` (أو أقرب معرّف متاح مثل `menu-pro-prod`).
2. **تفعيل الـ APIs المطلوبة:** `firestore.googleapis.com`, `identitytoolkit.googleapis.com`, `iamcredentials.googleapis.com`, `secretmanager.googleapis.com`, `run.googleapis.com`.
3. **إنشاء قاعدة Firestore وحساب الخدمة والأسرار:** أنشئ حساب `menu-pro-prod-sa` بأقل صلاحيات (`roles/datastore.user`, `roles/firebaseauth.admin`, `roles/iam.serviceAccountTokenCreator`, `roles/secretmanager.secretAccessor`) وأسرار `menu-pro-*` بنفس قيم `ALAA_SAAS_API_SECRET` المطابقة للموقع الرئيسي.
4. **نشر القواعد والفهارس:** `firebase deploy --only firestore:rules,firestore:indexes --project <NEW_PROJECT_ID>`.
5. **نقل بيانات Firestore بدون فقدان:**
   - صدّر من `alaa-reklam` إلى Bucket خاص (`scripts/backup-firestore.sh`).
   - استورد إلى قاعدة المشروع الجديد (`gcloud firestore import`).
   - قارن عدد الوثائق في `tenants`, `orders`, `restaurants`, `merchant_configs`, `menu_items`, `drivers`, `webauthn_credentials`.
6. **نقل مستخدمي Firebase Auth مع الحفاظ على كلمات المرور:**
   - `firebase auth:export users.json --project alaa-reklam`
   - ثم `firebase auth:import users.json --project <NEW_PROJECT_ID>` مع معاملات التجزئة (`hash-algo`, `hash-key`, `salt-separator`, `rounds`, `mem-cost`) من لوحة Firebase Auth في المشروع القديم.
   - أضف جميع نطاقات الإنتاج وSSO إلى `Authorized domains` في المشروع الجديد.
7. **حماية الـ SSO والربط:** أبقِ `ALAA_SAAS_API_SECRET` وروابط `/api/auth/sso-exchange` و`/api/webhooks/printshop-payment` متطابقة حتى تختبر الدخول الموحّد كاملاً على النسخة الجديدة قبل تحويل الدومين.
8. **التحويل الآمن ثم الإبقاء على المشروع القديم كنسخة تراجع:** بدّل الدومين إلى خدمة Cloud Run الجديدة فقط بعد نجاح اختبارات POS/KDS/Waiter/Driver/SSO، ولا تحذف `alaa-reklam` إلا بعد فترة استقرار كاملة.

---

## 3. النسخ الاحتياطي والاستعادة (Backup & Restore)

1. تأكد من تفعيل خطة **Blaze** في مشروع الإنتاج قبل جدولة النسخ الاحتياطي المدار.
2. معرّف قاعدة البيانات الحالية: `ai-studio-30776438-8471-42a7-9bad-50d61465027f`.
```bash
gcloud firestore backups schedules create \
  --project=<GCP_PROJECT_ID> \
  --database=ai-studio-30776438-8471-42a7-9bad-50d61465027f \
  --retention=14d \
  --recurrence=daily
```
3. لتصدير يدوي إلى Cloud Storage Bucket خاص: `FIRESTORE_BACKUP_BUCKET=gs://<PRIVATE_BUCKET> ./scripts/backup-firestore.sh`.
4. لاختبار الاستعادة **دون لمس الإنتاج**: `RESTORE_TEST_DATABASE_ID=<TEMP_DB> RESTORE_EXPORT_URI=gs://<PRIVATE_BUCKET>/firestore-backups/<TIMESTAMP> ./scripts/restore-firestore.sh`.
5. بعد كل نسخة ناجحة، حدّث `system_backups/latest` عبر Admin SDK بالحقول `completedAt`, `type`, `status: "completed"`.

---

## 4. التوسّع التلقائي والمراقبة (Cloud Run)

- الإعدادات الافتراضية في `cloudrun.service.yaml`: `minScale: 0`, `maxScale: 10`, `containerConcurrency: 80`, `cpu: 1`, `memory: 512Mi`.
- لمراقبة حاويات Cloud Run الاختيارية عبر Cloud Monitoring API، امنح `menu-pro-prod-sa` دور `roles/monitoring.viewer` وفعّل `GOOGLE_CLOUD_MONITORING_ENABLED=true`.
- فحوص الجاهزية: `/api/readyz` (startupProbe) و`/api/healthz` (livenessProbe).

---

## 5. تشغيل الأسرار بمتغيرات بيئة Cloud Run بدون Secret Manager (مؤقتاً)

- يقرأ `server.ts` جميع المفاتيح من `process.env` مباشرة (`PRINTSHOP_WEBHOOK_SECRET`, `ALAA_SAAS_API_SECRET`, `GEMINI_API_KEY`, `ALAA_SYNC_API_KEY`, `ALAA_SUBSITE_RESTAURANT_ID`)، لذا تم تحديث `cloudrun.service.yaml` لإزالة الارتباط الإلزامي بـ `secretKeyRef`.
- **كيفية التمرير الآمن:** أضف الأسرار يدوياً من لوحة Cloud Run (`Edit & deploy new revision -> Variables & Secrets`) أو بملف محلي مستبعد من Git وDocker (`cloudrun.env.yaml`) عبر `--env-vars-file` ثم احذفه محلياً بعد التحديث.
- **ممنوع:** وضع قيم الأسرار في `cloudrun.service.yaml` أو Git أو أي متغير يبدأ بـ `VITE_`.
- **القيود الأمنية والتشغيلية:**
  1. أي مستخدم يملك صلاحية `roles/viewer` أو `roles/run.viewer` على المشروع يمكنه رؤية قيم متغيرات البيئة في توصيف مراجعة Cloud Run.
  2. لا يوجد تدوير مركزي أو تتبع إصدارات (`Secret Versions` / `Audit Logs`) للوصول لكل سر مثل Secret Manager؛ أي تغيير يتطلب Revision جديد ومزامنته يدوياً مع المتجر الرئيسي.
  3. خدمة Cloud Run نفسها قد تطلب وجود حساب فوترة نشط على Google Cloud عند النشر الفعلي حتى مع بقائها ضمن الحصة المجانية، بينما يزيل هذا البديل الاعتماد على `secretmanager.googleapis.com` وتكلفته الإضافية.

