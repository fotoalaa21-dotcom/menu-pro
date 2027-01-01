import React, { useState } from 'react';
import { 
  ShieldCheck, Lock, FileText, Globe, ArrowRight, CheckCircle2, 
  HelpCircle, ChevronRight, Scale, AlertCircle, Building2, Mail, Phone, ExternalLink
} from 'lucide-react';
import { SiteSettings, AppLanguage } from '../types';

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'privacy' | 'terms' | 'kvkk';
  siteSettings: SiteSettings;
  language?: AppLanguage;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'privacy',
  siteSettings,
  language = 'ar'
}) => {
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms' | 'kvkk'>(defaultTab);

  if (!isOpen) return null;

  const isAr = language === 'ar';
  const isTr = language === 'tr';

  return (
    <div className="fixed inset-0 z-[120] bg-white/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fadeIn font-cairo dir-rtl">
      <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] my-auto">
        
        {/* Header Bar */}
        <div className="p-5 bg-gradient-to-l from-slate-900 via-slate-800 to-slate-950 text-white flex items-center justify-between border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>الاتفاقيات القانونية والخصوصية</span>
                <span className="text-[10px] bg-amber-400/20 text-amber-300 border border-amber-400/40 px-2 py-0.5 rounded-full font-bold">
                  KVKK & GDPR Compliant
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                منظومة Menu Pro وحلول الدفع والطباعة عبر شركة Alaa Reklam
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-700 text-slate-800 hover:text-white transition cursor-pointer"
            aria-label="إغلاق"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-white px-4 pt-3 gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('privacy')}
            className={`px-5 py-2.5 rounded-t-2xl font-black text-xs transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'privacy'
                ? 'bg-white text-orange-600 border-t-2 border-r border-l border-slate-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isAr ? 'سياسة الخصوصية (Privacy Policy)' : isTr ? 'Gizlilik Politikası' : 'Privacy Policy'}</span>
          </button>

          <button
            onClick={() => setActiveTab('terms')}
            className={`px-5 py-2.5 rounded-t-2xl font-black text-xs transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'terms'
                ? 'bg-white text-orange-600 border-t-2 border-r border-l border-slate-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{isAr ? 'شروط الخدمة والاستخدام (Terms of Service)' : isTr ? 'Kullanım Koşulları' : 'Terms of Service'}</span>
          </button>

          <button
            onClick={() => setActiveTab('kvkk')}
            className={`px-5 py-2.5 rounded-t-2xl font-black text-xs transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'kvkk'
                ? 'bg-white text-orange-600 border-t-2 border-r border-l border-slate-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>{isAr ? 'بيان حماية البيانات الشخصية (KVKK Aydınlatma)' : isTr ? 'KVKK Metni' : 'KVKK Compliance'}</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto flex-1 text-slate-700 text-xs sm:text-sm space-y-6 leading-relaxed">
          
          {activeTab === 'privacy' && (
            siteSettings.landingContent?.legalPrivacyText?.trim() ? (
              <div className="whitespace-pre-wrap text-xs sm:text-sm text-slate-700 leading-relaxed">
                {siteSettings.landingContent.legalPrivacyText}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-orange-50 border border-orange-200 p-4 rounded-2xl">
                  <h3 className="text-sm font-black text-orange-900 mb-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-orange-600" />
                    <span>التزامنا بحماية سرية وبيانات المشتركين والزبائن</span>
                  </h3>
                  <p className="text-xs text-orange-800 leading-relaxed">
                    تلتزم منصة <strong>Menu Pro</strong> التابعة لمؤسسة <strong>Alaa Reklam</strong> بحماية خصوصية جميع أصحاب المطاعم وزبائنهم. نحن لا نبيع ولا نشارك أي بيانات تجارية أو تفاصيل مبيعات مع أي أطراف ثالثة.
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-black text-slate-900 text-sm">1. البيانات التي يتم جمعها:</h4>
                  <ul className="list-disc pr-5 space-y-1.5 text-xs text-slate-600">
                    <li><strong>بيانات المطعم والمشترك:</strong> الاسم التجاري، رقم الهاتف، البريد الإلكتروني، وقائمة الوجبات والأسعار.</li>
                    <li><strong>بيانات الطلبات:</strong> عناصر الطلب، رقم الطاولة، الملاحظات الخاصة بالوجبة، وعنوان التوصيل (للطلبات الخارجية فقط).</li>
                    <li><strong>بيانات الدفع:</strong> تتم معالجة المدفوعات عبر بوابات مشفرة وآمنة بالكامل ومتوافقة مع معايير PCI-DSS (مثل Iyzico / Stripe / PayTR)، ولا يتم تخزين أرقام البطاقات في خوادمنا.</li>
                  </ul>

                  <h4 className="font-black text-slate-900 text-sm mt-4">2. كيف نستخدم بياناتك:</h4>
                  <ul className="list-disc pr-5 space-y-1.5 text-xs text-slate-600">
                    <li>تمكين إدارة المنيو الرقمي وطباعة الفواتير والستاندات في المطعم.</li>
                    <li>إرسال تنبيهات الطلبات الفورية عبر الـ POS وشاشة المطبخ KDS والواتساب.</li>
                    <li>إصدار الفواتير الضريبية وتجديد اشتراك الباقات السحابية تلقائياً.</li>
                  </ul>

                  <h4 className="font-black text-slate-900 text-sm mt-4">3. أمان وتشفير السيرفرات:</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    تستخدم المنصة خوادم سحابية مشفرة ببروتوكولات SSL/TLS 256-bit وقواعد بيانات Firestore الموزعة عالمياً مع نسخ احتياطي يومي مستمر.
                  </p>
                </div>
              </div>
            )
          )}

          {activeTab === 'terms' && (
            siteSettings.landingContent?.legalTermsText?.trim() ? (
              <div className="whitespace-pre-wrap text-xs sm:text-sm text-slate-700 leading-relaxed">
                {siteSettings.landingContent.legalTermsText}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 p-4 rounded-2xl">
                  <h3 className="text-sm font-black text-slate-900 mb-1 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-slate-700" />
                    <span>شروط استخدام منصة Menu Pro والخدمات المرتبطة</span>
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    باستخدامك للمنصة أو تسجيلك في أي من الباقات السحابية أو خدمات الطباعة عبر Alaa Reklam، فإنك توافق على الالتزام بالشروط والأحكام التالية:
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-black text-slate-900 text-sm">1. تراخيص الاستخدام:</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    تمنح المنصة كل مشترك ترخيصاً سحابياً لاستخدام شاشات المنيو، الكاشير POS، وشاشات المطبخ والويتر طوال فترة الاشتراك الفعالة دون انقطاع.
                  </p>

                  <h4 className="font-black text-slate-900 text-sm mt-4">2. الدفع والاشتراكات عبر alaareklam.com:</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    تتم كافة عمليات الدفع والاشتراكات بالليرة التركية (TL) أو العملات المعتمدة عبر رابط الدفع الرسمي التابع لموقعنا الأساسي <a href="https://www.alaareklam.com" target="_blank" rel="noreferrer" className="text-orange-600 font-bold underline inline-flex items-center gap-1">alaareklam.com <ExternalLink className="w-3 h-3" /></a>. يتم تفعيل وترقية حساب المطعم فور إتمام العملية.
                  </p>

                  <h4 className="font-black text-slate-900 text-sm mt-4">3. خدمات التصميم والطباعة:</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    الملفات المصدّرة عبر خيار "طباعة ستاند A5 بدقة 300DPI" مجهزة وفق معايير المطابع المعتمدة لضمان جودة الألوان والباركود.
                  </p>

                  <h4 className="font-black text-slate-900 text-sm mt-4">4. سياسة الإلغاء والاسترداد:</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    يحق للعميل إلغاء تجديد الاشتراك في أي وقت قبل حلول موعد الفاتورة القادمة دون أي رسوم إضافية.
                  </p>
                </div>
              </div>
            )
          )}

          {activeTab === 'kvkk' && (
            siteSettings.landingContent?.legalKvkkText?.trim() ? (
              <div className="whitespace-pre-wrap text-xs sm:text-sm text-slate-700 leading-relaxed">
                {siteSettings.landingContent.legalKvkkText}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-2xl">
                  <h3 className="text-sm font-black text-indigo-950 mb-1 flex items-center gap-1.5">
                    <Lock className="w-4 h-4 text-indigo-600" />
                    <span>6698 Sayılı Kişisel Verilerin Korunması Kanunu (KVKK) Aydınlatma Metni</span>
                  </h3>
                  <p className="text-xs text-indigo-900 leading-relaxed">
                    Bu aydınlatma metni, <strong>Alaa Reklam & Menu Pro</strong> tarafından işletilen dijital menü ve restoran yönetim platformunun kullanıcılarına kişisel verilerinin işlenmesi ve korunması hakkında bilgi vermek amacıyla hazırlanmıştır.
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-black text-slate-900 text-sm">Veri Sorumlusu ve Güvenlik:</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    İşletme sahiplerinin ve müşterilerin paylaştığı sipariş, iletişim ve kurumsal bilgiler yalnızca hizmetin ifası, sipariş takibi ve yasal faturalandırma amacıyla işlenmekte olup üçüncü taraflarla ticari amaçla paylaşılmaz.
                  </p>

                  <h4 className="font-black text-slate-900 text-sm mt-4">İletişim ve Haklarınız:</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    KVKK’nın 11. maddesi kapsamındaki haklarınızı kullanmak için <strong>info@alaareklam.com</strong> adresi üzerinden bizimle iletişime geçebilirsiniz.
                  </p>
                </div>
              </div>
            )
          )}

          {/* Contact Details Card */}
          <div className="mt-6 p-4 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-orange-600" />
                <span>الجهة المسؤولة: Alaa Reklam Dijital Çözümler</span>
              </div>
              <div className="text-[11px] text-slate-500">
                إسطنبول - تركيا • هاتف الدعم والمبيعات: +90 555 000 00 00
              </div>
            </div>

            <a
              href="https://www.alaareklam.com"
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 bg-white hover:bg-white text-slate-900 border border-slate-200 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>زيارة موقع Alaa Reklam الرئيسي</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-slate-950 font-black rounded-xl text-xs shadow-md transition cursor-pointer"
          >
            فهمت وموافق على الشروط والخصوصية ✓
          </button>
        </div>

      </div>
    </div>
  );
};
