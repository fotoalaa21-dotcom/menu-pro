import React, { useState } from 'react';
import { requestConfirmDialog } from '../../utils/uiFeedback';
import { 
  DollarSign, 
  FileText, 
  CreditCard, 
  Printer, 
  Download, 
  Plus, 
  Search, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ShieldCheck, 
  Building2, 
  ArrowUpRight, 
  QrCode, 
  Layers, 
  Settings2,
  X,
  ExternalLink,
  Trash2,
  Check
} from 'lucide-react';
import { Invoice, SaaSTenant, SiteSettings } from '../../types';
import { processAndUploadImage, applyImageFallback, FALLBACK_LOGO_IMAGE } from '../../utils/imageUpload';

interface SaaSBillingInvoicesProps {
  invoices: Invoice[];
  tenants: SaaSTenant[];
  siteSettings?: SiteSettings;
  onUpdateSiteSettings?: (settings: SiteSettings) => void;
  onAddInvoice: (invoice: Invoice) => void;
  onUpdateInvoiceStatus: (id: string, status: 'paid' | 'pending' | 'failed' | 'refunded') => void;
  onDeleteInvoice?: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export const SaaSBillingInvoices: React.FC<SaaSBillingInvoicesProps> = ({
  invoices = [],
  tenants = [],
  siteSettings,
  onUpdateSiteSettings,
  onAddInvoice,
  onUpdateInvoiceStatus,
  onDeleteInvoice,
  onShowToast
}) => {
  const safeInvoices = Array.isArray(invoices) ? invoices.filter(Boolean) : [];
  const safeTenants = Array.isArray(tenants) ? tenants.filter(Boolean) : [];

  const [activeSubTab, setActiveSubTab] = useState<'invoices' | 'customizer' | 'gateways' | 'reports'>('invoices');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedInvoiceForModal, setSelectedInvoiceForModal] = useState<Invoice | null>(null);
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);

  // E-Invoice Customizer Form State
  const [customizerSettings, setCustomizerSettings] = useState<{
    invoiceLogoUrl: string;
    commercialRegisterNo: string;
    taxNumber: string;
    taxPercentage: number;
    deliveryFeeAmount: number;
    invoiceTitle: string;
    invoiceFooterNote: string;
    showInvoiceQr: boolean;
    showLogoOnInvoice: boolean;
    showTaxOnInvoice: boolean;
    showDeliveryFeeOnInvoice: boolean;
    showVatNumberOnInvoice: boolean;
    showCommercialRegOnInvoice: boolean;
    enableEInvoice: boolean;
    supportedLanguages: string[];
  }>({
    invoiceLogoUrl: siteSettings?.invoiceLogoUrl || siteSettings?.logoUrl || '',
    commercialRegisterNo: siteSettings?.commercialRegisterNo || '34-9876543-MERSIS',
    taxNumber: siteSettings?.taxNumber || 'VKN-9876543210',
    taxPercentage: siteSettings?.taxPercentage ?? 18,
    deliveryFeeAmount: siteSettings?.deliveryFee ?? 0,
    invoiceTitle: siteSettings?.invoiceTitle || 'FATURA / TAX INVOICE',
    invoiceFooterNote: siteSettings?.invoiceFooterNote || 'شكراً لتعاملكم مع منظومتنا السحابية! نسعد بخدمتكم دائماً ✨',
    showInvoiceQr: siteSettings?.showInvoiceQr === true,
    showLogoOnInvoice: siteSettings?.showLogoOnInvoice !== false,
    showTaxOnInvoice: siteSettings?.showTaxOnInvoice === true,
    showDeliveryFeeOnInvoice: siteSettings?.showDeliveryFeeOnInvoice === true,
    showVatNumberOnInvoice: siteSettings?.showVatNumberOnInvoice === true,
    showCommercialRegOnInvoice: siteSettings?.showCommercialRegOnInvoice === true,
    enableEInvoice: siteSettings?.enableEInvoice !== false,
    supportedLanguages: siteSettings?.supportedLanguages || ['ar', 'en', 'tr'],
  });

  // New Invoice Form State
  const [newTenantId, setNewTenantId] = useState<number>(safeTenants[0]?.id || 1);
  const [newAmount, setNewAmount] = useState<number>(1250);
  const [newDescription, setNewDescription] = useState('تجديد اشتراك باقة البرمجيات السحابية');
  const [newPlanName, setNewPlanName] = useState('الباقة الاحترافية Pro');
  const [newPaymentMethod, setNewPaymentMethod] = useState<'stripe' | 'iyzico' | 'paypal' | 'bank_transfer' | 'cash'>('stripe');
  const [newTaxRate, setNewTaxRate] = useState<number>(18);

  // Gateway Settings State
  const [gateways, setGateways] = useState({
    stripe: { enabled: true, mode: 'live', publishableKey: 'pk_live_********************', secretKey: 'sk_live_********************' },
    iyzico: { enabled: true, mode: 'live', apiKey: 'iyzi_api_********************', secretKey: 'iyzi_sec_********************' },
    paypal: { enabled: false, mode: 'sandbox', clientId: 'client_id_sandbox_******' },
    bankTransfer: { enabled: true, bankName: 'Ziraat Bankası / Kuveyt Türk', iban: 'TR88 0001 0000 1234 5678 9012 34', accountHolder: 'حساب المنظومة السحابية المعتمد' }
  });

  // Calculate statistics
  const totalPaid = safeInvoices
    .filter(i => i?.status === 'paid')
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  const totalPending = safeInvoices
    .filter(i => i?.status === 'pending')
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  const totalTaxCollected = safeInvoices
    .filter(i => i?.status === 'paid')
    .reduce((sum, i) => sum + (Number(i.taxAmount) || ((Number(i.amount) || 0) * 0.18)), 0);

  const filteredInvoices = safeInvoices.filter(inv => {
    const q = searchQuery.toLowerCase();
    const invoiceNumOrId = String(inv.invoiceNumber || inv.id || '').toLowerCase();
    const restName = String(inv.restaurantName || '').toLowerCase();
    const desc = String(inv.description || '').toLowerCase();
    
    const matchesSearch = 
      invoiceNumOrId.includes(q) ||
      restName.includes(q) ||
      desc.includes(q);

    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const tenant = safeTenants.find(t => t.id === Number(newTenantId));
    const subtotal = newAmount / (1 + (newTaxRate / 100));
    const taxAmount = newAmount - subtotal;

    const newInv: Invoice = {
      id: `INV-${Date.now()}`,
      invoiceNumber: `TR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      tenantId: Number(newTenantId),
      restaurantName: tenant?.name || 'مشترك عام',
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      amount: Number(newAmount),
      subtotal: Number(subtotal.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      currency: '₺',
      description: newDescription,
      planName: newPlanName,
      paymentMethod: newPaymentMethod,
      status: 'pending',
      clientTaxId: `TR${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      clientAddress: tenant?.customDomain ? `دومين: ${tenant.customDomain}` : 'إسطنبول - تركيا'
    };

    onAddInvoice(newInv);
    setIsCreatingInvoice(false);
    onShowToast('✅ تم إصدار الفاتورة الضريبية الجديدة بنجاح!');
  };

  const handlePrintInvoice = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Sub Tabs Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('invoices')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'invoices'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>سجل الفواتير الضريبية ({invoices.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('customizer')}
            className={`px-4 py-2 rounded-2xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'customizer'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200/80'
            }`}
          >
            <Settings2 className="w-4 h-4 text-purple-500" />
            <span>الفواتير والضرائب والعملة واللغات الرسمية 🧾</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('gateways')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'gateways'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>بوابات الدفع الإلكتروني 💳</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('reports')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'reports'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>التقارير المالية والضرائب</span>
          </button>
        </div>

        {activeSubTab === 'invoices' && (
          <button
            type="button"
            onClick={() => setIsCreatingInvoice(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-2xl transition flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>إصدار فاتورة جديدة 📄</span>
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500">إجمالي المقبوضات (Paid Revenue)</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">
              {totalPaid.toLocaleString()} ₺
            </div>
            <span className="text-[11px] text-slate-600 font-bold">فواتير مسددة بنجاح</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500">مستحقات معلقة (Pending Dues)</span>
            <div className="text-2xl font-black text-amber-600 mt-1">
              {totalPending.toLocaleString()} ₺
            </div>
            <span className="text-[11px] text-slate-600 font-bold">بانتظار التحصيل أو التجديد</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500">الضريبة المقتطعة (KDV / VAT)</span>
            <div className="text-2xl font-black text-indigo-600 mt-1">
              {Math.round(totalTaxCollected).toLocaleString()} ₺
            </div>
            <span className="text-[11px] text-slate-600 font-bold">معدل الضريبة 18% - 20%</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Subtab 1: Invoices Table */}
      {activeSubTab === 'invoices' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" />
                سجل الفواتير والمعاملات المالية ({filteredInvoices.length})
              </h2>
              <p className="text-xs text-slate-500">
                متابعة الفواتير الضريبية الصادرة، تحميل الإيصالات الرسمية وتحديث حالة الدفع.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {/* Delete Selected Button In Header */}
              {selectedInvoiceIds.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await requestConfirmDialog({
                      message: `هل أنت متأكد من حذف (${selectedInvoiceIds.length}) فاتورة محددة نهائياً؟`,
                      danger: true,
                    });
                    if (ok) {
                      selectedInvoiceIds.forEach(id => onDeleteInvoice?.(id));
                      onShowToast?.(`تم حذف (${selectedInvoiceIds.length}) فاتورة بنجاح 🗑️`);
                      setSelectedInvoiceIds([]);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs transition flex items-center gap-1.5 shadow-sm cursor-pointer animate-fadeIn"
                >
                  <Trash2 className="w-4 h-4 text-white" />
                  <span>حذف الفواتير المحددة ({selectedInvoiceIds.length}) 🗑️</span>
                </button>
              )}

              {/* Search */}
              <div className="relative flex-1 sm:w-60">
                <Search className="w-4 h-4 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث برقم الفاتورة أو المطعم..."
                  className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 outline-none"
              >
                <option value="all">جميع الحالات</option>
                <option value="paid">مسددة بالكامل (Paid) 🟢</option>
                <option value="pending">معلقة بانتظار الدفع (Pending) 🟠</option>
                <option value="failed">فشلت / مرفوضة (Failed) 🔴</option>
                <option value="refunded">مستردة (Refunded) ⚪</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white text-slate-700 font-bold border-b">
                <tr>
                  <th className="p-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={filteredInvoices.length > 0 && selectedInvoiceIds.length === filteredInvoices.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedInvoiceIds(filteredInvoices.map(i => i.id));
                        } else {
                          setSelectedInvoiceIds([]);
                        }
                      }}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      title="تحديد الكل"
                    />
                  </th>
                  <th className="p-3">رقم الفاتورة والتاريخ</th>
                  <th className="p-3">العميل / المنشأة</th>
                  <th className="p-3">تفاصيل الاشتراك</th>
                  <th className="p-3">المبلغ الإجمالي</th>
                  <th className="p-3">بوابة الدفع</th>
                  <th className="p-3 text-center">حالة السداد</th>
                  <th className="p-3 text-center">الإجراءات والطباعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className={`hover:bg-white transition ${selectedInvoiceIds.includes(inv.id) ? 'bg-indigo-50/40' : ''}`}>
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedInvoiceIds.includes(inv.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedInvoiceIds(prev => [...prev, inv.id]);
                          } else {
                            setSelectedInvoiceIds(prev => prev.filter(id => id !== inv.id));
                          }
                        }}
                        className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                    </td>
                    <td className="p-3">
                      <div className="font-mono font-black text-slate-900">{inv.invoiceNumber || inv.id}</div>
                      <div className="text-[10px] text-slate-600 font-mono mt-0.5">📅 {inv.date}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-slate-800">{inv.restaurantName || `مشترك #${inv.tenantId}`}</div>
                      <div className="text-[10px] text-slate-500 font-mono">الرقم الضريبي: {inv.clientTaxId || 'TR-N/A'}</div>
                    </td>
                    <td className="p-3">
                      <div className="text-slate-700 font-bold">{inv.planName || 'باقة SaaS'}</div>
                      <div className="text-[10px] text-slate-600 truncate max-w-[180px]">{inv.description}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-black text-slate-900 text-sm">
                        {inv.amount.toLocaleString()} {inv.currency}
                      </div>
                      <div className="text-[10px] text-slate-600 font-mono">
                        (شامل الضريبة {inv.taxAmount ? `${inv.taxAmount} ₺` : '18%'})
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-white px-2 py-0.5 rounded-md text-slate-700 font-bold">
                        {inv.paymentMethod === 'stripe' && '💳 Stripe'}
                        {inv.paymentMethod === 'iyzico' && '🇹🇷 Iyzico'}
                        {inv.paymentMethod === 'paypal' && '🅿️ PayPal'}
                        {inv.paymentMethod === 'bank_transfer' && '🏦 تحويل بنكي'}
                        {(!inv.paymentMethod || inv.paymentMethod === 'cash') && '💵 دفع مباشر'}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      {inv.status === 'paid' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300">
                          🟢 مسددة
                        </span>
                      )}
                      {inv.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                          🟠 معلقة
                        </span>
                      )}
                      {inv.status === 'failed' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-300">
                          🔴 فشلت
                        </span>
                      )}
                      {inv.status === 'refunded' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-white text-slate-700 border border-slate-300">
                          ⚪ مستردة
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {/* Elegant Capsule Button for View Invoice */}
                        <button
                          type="button"
                          onClick={() => setSelectedInvoiceForModal(inv)}
                          className="px-3 py-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 text-indigo-700 border border-indigo-200/90 font-black text-xs transition-all shadow-2xs hover:shadow-xs flex items-center gap-1.5 cursor-pointer"
                          title="عرض الفاتورة الضريبية والطباعة"
                        >
                          <Printer className="w-3.5 h-3.5 text-indigo-600" />
                          <span>عرض الفاتورة 🖨️</span>
                        </button>

                        <select
                          value={inv.status}
                          onChange={(e) => onUpdateInvoiceStatus(inv.id, e.target.value as any)}
                          className="bg-white hover:bg-slate-200 border border-slate-300 rounded-lg text-[10px] font-bold py-1 px-1.5 outline-none cursor-pointer"
                        >
                          <option value="paid">مسددة 🟢</option>
                          <option value="pending">معلقة 🟠</option>
                          <option value="failed">فشلت 🔴</option>
                          <option value="refunded">مستردة ⚪</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Subtab: E-Invoice Customizer (تصميم وإعدادات الفاتورة الضريبية) */}
      {activeSubTab === 'customizer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fadeIn">
          {/* Form Controls Column */}
          <div className="lg:col-span-6 bg-white p-6 sm:p-7 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-black">
                  <Settings2 className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">محرر وتصميم الفاتورة الضريبية الإلكترونية</h2>
                  <p className="text-xs text-slate-500 font-medium">تخصيص اللوجو، الهوية، السجل التجاري، الرقم الضريبي، وعنوان الفاتورة.</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {/* Logo Upload & URL & Toggle */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black text-slate-800 flex items-center gap-2">
                    <span>🖼️ شعار ولوجو الفاتورة الضريبية (Tax Invoice Logo)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                    <input
                      type="checkbox"
                      checked={customizerSettings.showLogoOnInvoice}
                      onChange={(e) => setCustomizerSettings(prev => ({ ...prev, showLogoOnInvoice: e.target.checked }))}
                      className="w-4 h-4 accent-purple-600 cursor-pointer"
                    />
                    <span className="text-[11px] font-bold text-slate-700">إظهار اللوجو بالفاتورة</span>
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                    {customizerSettings.invoiceLogoUrl ? (
                      <img
                        src={customizerSettings.invoiceLogoUrl}
                        alt="Logo"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain rounded-xl"
                        onError={(e) => applyImageFallback(e, FALLBACK_LOGO_IMAGE)}
                      />
                    ) : (
                      <Building2 className="w-6 h-6 text-slate-600" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      type="text"
                      value={customizerSettings.invoiceLogoUrl}
                      onChange={(e) => setCustomizerSettings(prev => ({ ...prev, invoiceLogoUrl: e.target.value }))}
                      placeholder="https://domain.com/logo.png أو رفع صورة من جهازك"
                      className="w-full px-3 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500 font-mono"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold rounded-xl border border-purple-200 cursor-pointer transition active:scale-95">
                      <Download className="w-3.5 h-3.5" />
                      <span>رفع صورة الشعار من الحاسوب / المكتب 📁</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !file.type.startsWith('image/')) return;
                          try {
                            const res = await processAndUploadImage(file, {
                              restaurantId: 'saas_billing',
                              customName: 'invoice_logo',
                              maxWidth: 512,
                              maxHeight: 512,
                              quality: 0.85,
                              maxDataUrlBytes: 160 * 1024,
                              preserveAlpha: true,
                            });
                            if (res.url) {
                              setCustomizerSettings(prev => ({ ...prev, invoiceLogoUrl: res.url }));
                            }
                          } catch {
                            onShowToast('⚠️ تعذر معالجة صورة الشعار');
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Tax Credentials: Tax Number & Commercial Register */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5 bg-white p-3 rounded-2xl border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>الرقم الضريبي (VKN):</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizerSettings.showVatNumberOnInvoice}
                        onChange={(e) => setCustomizerSettings(prev => ({ ...prev, showVatNumberOnInvoice: e.target.checked }))}
                        className="w-3.5 h-3.5 accent-purple-600 cursor-pointer"
                      />
                      <span className="text-[10px] font-bold text-slate-600">إظهار</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={customizerSettings.taxNumber}
                    onChange={(e) => setCustomizerSettings(prev => ({ ...prev, taxNumber: e.target.value }))}
                    placeholder="مثال: VKN-9876543210"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 font-mono font-bold"
                  />
                </div>

                <div className="space-y-1.5 bg-white p-3 rounded-2xl border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-indigo-600" />
                      <span>السجل التجاري (MERSİS):</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizerSettings.showCommercialRegOnInvoice}
                        onChange={(e) => setCustomizerSettings(prev => ({ ...prev, showCommercialRegOnInvoice: e.target.checked }))}
                        className="w-3.5 h-3.5 accent-purple-600 cursor-pointer"
                      />
                      <span className="text-[10px] font-bold text-slate-600">إظهار</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={customizerSettings.commercialRegisterNo}
                    onChange={(e) => setCustomizerSettings(prev => ({ ...prev, commercialRegisterNo: e.target.value }))}
                    placeholder="مثال: 34-9876543-MERSIS"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 font-mono font-bold"
                  />
                </div>
              </div>

              {/* Invoice Title Header */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-purple-600" />
                  <span>عنوان وترويسة الفاتورة (Invoice Title Header):</span>
                </label>
                <input
                  type="text"
                  value={customizerSettings.invoiceTitle}
                  onChange={(e) => setCustomizerSettings(prev => ({ ...prev, invoiceTitle: e.target.value }))}
                  placeholder="مثال: FATURA / TAX INVOICE / فاتورة ضريبية مبسطة"
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-2xl focus:outline-none focus:bg-white focus:border-purple-500 font-bold"
                />
              </div>

              {/* Financial Toggles: Tax & Delivery Fee Rows */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-purple-50/40 p-3.5 rounded-2xl border border-purple-100">
                {/* Tax Toggle & Value */}
                <div className="space-y-2 bg-white p-3 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-purple-950">نسبة الضريبة (% VAT)</span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizerSettings.showTaxOnInvoice}
                        onChange={(e) => setCustomizerSettings(prev => ({ ...prev, showTaxOnInvoice: e.target.checked }))}
                        className="w-4 h-4 accent-purple-600 cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-slate-700">إظهار الخانة</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    value={customizerSettings.taxPercentage}
                    onChange={(e) => setCustomizerSettings(prev => ({ ...prev, taxPercentage: Number(e.target.value) }))}
                    disabled={!customizerSettings.showTaxOnInvoice}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 font-bold disabled:opacity-50"
                  />
                </div>

                {/* Delivery Fee Toggle & Value */}
                <div className="space-y-2 bg-white p-3 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-purple-950">رسوم التوصيل للدليفري</span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizerSettings.showDeliveryFeeOnInvoice}
                        onChange={(e) => setCustomizerSettings(prev => ({ ...prev, showDeliveryFeeOnInvoice: e.target.checked }))}
                        className="w-4 h-4 accent-purple-600 cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-slate-700">إظهار الخانة</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    value={customizerSettings.deliveryFeeAmount}
                    onChange={(e) => setCustomizerSettings(prev => ({ ...prev, deliveryFeeAmount: Number(e.target.value) }))}
                    disabled={!customizerSettings.showDeliveryFeeOnInvoice}
                    placeholder="أدخل رسم التوصيل"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 font-bold disabled:opacity-50"
                  />
                </div>
              </div>

              {/* QR & E-Invoice Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between p-3 bg-purple-50/60 rounded-2xl border border-purple-200/80">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-purple-600 shrink-0" />
                    <div>
                      <span className="text-xs font-extrabold text-purple-900 block">باركود الـ QR</span>
                      <span className="text-[9px] text-purple-700">رمز استجابة التحقق</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={customizerSettings.showInvoiceQr}
                    onChange={(e) => setCustomizerSettings(prev => ({ ...prev, showInvoiceQr: e.target.checked }))}
                    className="w-4 h-4 accent-purple-600 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 bg-white rounded-2xl border border-slate-200/80">
                  <span className="text-xs font-bold text-slate-800">تفعيل الفاتورة الإلكترونية:</span>
                  <input
                    type="checkbox"
                    checked={customizerSettings.enableEInvoice}
                    onChange={(e) => setCustomizerSettings(prev => ({ ...prev, enableEInvoice: e.target.checked }))}
                    className="w-4 h-4 accent-purple-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* Footer Note */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">نص وتذييل الفوتر السفلي (Footer Notes):</label>
                <textarea
                  rows={2}
                  value={customizerSettings.invoiceFooterNote}
                  onChange={(e) => setCustomizerSettings(prev => ({ ...prev, invoiceFooterNote: e.target.value }))}
                  placeholder="مثال: شكراً لزيارتكم! نسعد بخدمتكم دائماً..."
                  className="w-full p-3 text-xs bg-white border border-slate-200 rounded-2xl focus:outline-none focus:bg-white focus:border-purple-500 font-medium leading-relaxed"
                />
              </div>

              {/* Supported Languages for Digital Menu & Invoices */}
              <div className="p-4 bg-purple-50/70 rounded-2xl border border-purple-200/80 space-y-3">
                <div className="flex items-center justify-between border-b border-purple-200/60 pb-2">
                  <div>
                    <h4 className="font-extrabold text-xs text-purple-950 flex items-center gap-1.5">
                      <span>🌐 اللغات المفعلة بالمنيو الرقمي والفواتير الرسمية</span>
                    </h4>
                    <p className="text-[10px] text-purple-700">اختر اللغات التي تود إتاحتها لزبائنك بالمنيو والفواتير الإلكترونية</p>
                  </div>
                  <span className="text-[10px] bg-purple-200/80 text-purple-900 font-black px-2 py-0.5 rounded-full">
                    {(customizerSettings.supportedLanguages || ['ar']).length} لغات
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'ar', name: 'العربية 🇸🇦' },
                    { id: 'en', name: 'English 🇬🇧' },
                    { id: 'tr', name: 'Türkçe 🇹🇷' },
                    { id: 'fr', name: 'Français 🇫🇷' },
                    { id: 'de', name: 'Deutsch 🇩🇪' },
                    { id: 'ru', name: 'Русский 🇷🇺' },
                  ].map(lang => {
                    const activeLangs = customizerSettings.supportedLanguages || ['ar'];
                    const isChecked = activeLangs.includes(lang.id);
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => {
                          let updated: string[];
                          if (isChecked) {
                            updated = activeLangs.length > 1 ? activeLangs.filter(l => l !== lang.id) : activeLangs;
                          } else {
                            updated = [...activeLangs, lang.id];
                          }
                          setCustomizerSettings(prev => ({ ...prev, supportedLanguages: updated }));
                        }}
                        className={`p-2.5 rounded-xl text-xs font-bold transition flex items-center justify-between cursor-pointer border ${
                          isChecked 
                            ? 'bg-purple-600 text-white border-purple-600 shadow-xs' 
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <span>{lang.name}</span>
                        {isChecked && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (siteSettings && onUpdateSiteSettings) {
                      onUpdateSiteSettings({
                        ...siteSettings,
                        invoiceLogoUrl: customizerSettings.invoiceLogoUrl,
                        commercialRegisterNo: customizerSettings.commercialRegisterNo,
                        taxNumber: customizerSettings.taxNumber,
                        taxPercentage: customizerSettings.taxPercentage,
                        deliveryFee: customizerSettings.deliveryFeeAmount,
                        invoiceTitle: customizerSettings.invoiceTitle,
                        invoiceFooterNote: customizerSettings.invoiceFooterNote,
                        showInvoiceQr: customizerSettings.showInvoiceQr,
                        showLogoOnInvoice: customizerSettings.showLogoOnInvoice,
                        showTaxOnInvoice: customizerSettings.showTaxOnInvoice,
                        showDeliveryFeeOnInvoice: customizerSettings.showDeliveryFeeOnInvoice,
                        showVatNumberOnInvoice: customizerSettings.showVatNumberOnInvoice,
                        showCommercialRegOnInvoice: customizerSettings.showCommercialRegOnInvoice,
                        enableEInvoice: customizerSettings.enableEInvoice,
                        supportedLanguages: customizerSettings.supportedLanguages,
                      });
                    }
                    onShowToast('✅ تم حفظ كافة إعدادات خيارات الفاتورة وتنسيق الهوية بنجاح!');
                  }}
                  className="flex-1 py-3 px-5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-purple-600/20 active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>حفظ وإعتماد التصميم والخيارات 💾</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-3 px-4 rounded-2xl bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer border border-slate-200"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة تجريبية 🖨️</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Invoice Preview Column */}
          <div className="lg:col-span-6 bg-white p-6 sm:p-7 rounded-3xl border border-slate-200 shadow-inner flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping inline-block" />
                  <span className="text-xs font-black text-slate-900">معاينة مباشرة حية للفاتورة (Live Invoice Card)</span>
                </div>
                <span className="text-[10px] bg-purple-100 text-purple-700 font-bold px-2.5 py-0.5 rounded-full border border-purple-200">
                  E-Invoice Standard
                </span>
              </div>

              {/* Printable Invoice Card */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xl space-y-5 text-slate-800 font-cairo dir-rtl">
                {/* Header */}
                <div className="flex justify-between items-start border-b border-slate-100 pb-4 gap-3">
                  <div className="flex items-center gap-3">
                    {customizerSettings.showLogoOnInvoice && (
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                        {customizerSettings.invoiceLogoUrl ? (
                          <img src={customizerSettings.invoiceLogoUrl} alt="Logo" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                        ) : (
                          <Building2 className="w-6 h-6 text-purple-600" />
                        )}
                      </div>
                    )}
                    <div>
                      <h3 className="font-black text-sm text-slate-900">
                        {siteSettings?.brandName || siteSettings?.restaurantName || 'مطعم الشواية الممتازة'}
                      </h3>
                      <p className="text-[10px] text-slate-500 font-bold mt-0.5">
                        {customizerSettings.invoiceTitle || 'FATURA / TAX INVOICE'}
                      </p>
                    </div>
                  </div>

                  {customizerSettings.showInvoiceQr && (
                    <div className="p-1.5 bg-white rounded-2xl border border-slate-200 flex flex-col items-center shrink-0 text-center">
                      <QrCode className="w-9 h-9 text-slate-800" />
                      <span className="text-[8px] font-bold text-slate-500 mt-0.5">VERIFIED QR</span>
                    </div>
                  )}
                </div>

                {/* Info Bar */}
                <div className="bg-white p-3 rounded-2xl border border-slate-200/80 text-[11px] grid grid-cols-2 gap-2">
                  {customizerSettings.showCommercialRegOnInvoice && (
                    <div>
                      <span className="text-slate-600 font-bold block">رقم السجل التجاري:</span>
                      <span className="font-mono font-bold text-slate-800">{customizerSettings.commercialRegisterNo}</span>
                    </div>
                  )}
                  {customizerSettings.showVatNumberOnInvoice && (
                    <div>
                      <span className="text-slate-600 font-bold block">الرقم الضريبي VKN:</span>
                      <span className="font-mono font-bold text-slate-800">{customizerSettings.taxNumber}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-600 font-bold block">رقم الفاتورة:</span>
                    <span className="font-mono font-bold text-indigo-600">#INV-2026-9081</span>
                  </div>
                  <div>
                    <span className="text-slate-600 font-bold block">تاريخ الإصدار:</span>
                    <span className="font-mono font-bold text-slate-800">2026/9/22</span>
                  </div>
                </div>

                {/* Items Table */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
                  <table className="w-full text-right">
                    <thead className="bg-white text-slate-700 font-extrabold text-[10px]">
                      <tr>
                        <th className="p-2">الصنف</th>
                        <th className="p-2 text-center">العدد</th>
                        <th className="p-2 text-left">السعر</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[11px]">
                      <tr>
                        <td className="p-2 font-bold text-slate-800">وجبة كباب عثماني مشوي</td>
                        <td className="p-2 text-center font-mono font-bold">2</td>
                        <td className="p-2 text-left font-mono font-bold">₺ 360</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-slate-800">بيتزا ببروني إيطالية حطب</td>
                        <td className="p-2 text-center font-mono font-bold">1</td>
                        <td className="p-2 text-left font-mono font-bold">₺ 190</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-slate-800">مشروب غازي بارد</td>
                        <td className="p-2 text-center font-mono font-bold">2</td>
                        <td className="p-2 text-left font-mono font-bold">₺ 50</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Financial Summary */}
                <div className="space-y-1.5 text-xs pt-1 border-t border-slate-100">
                  <div className="flex justify-between text-slate-500 font-medium">
                    <span>المجموع الفرعي:</span>
                    <span className="font-mono font-bold">₺ 600.00</span>
                  </div>
                  {customizerSettings.showTaxOnInvoice && (
                    <div className="flex justify-between text-slate-600 font-bold">
                      <span>ضريبة القيمة المضافة ({customizerSettings.taxPercentage}%):</span>
                      <span className="font-mono font-bold text-purple-700">
                        ₺ {((600 * (customizerSettings.taxPercentage || 0)) / 100).toFixed(2)}
                      </span>
                    </div>
                  )}
                  {customizerSettings.showDeliveryFeeOnInvoice && (
                    <div className="flex justify-between text-slate-600 font-bold">
                      <span>رسوم وأجور التوصيل:</span>
                      <span className="font-mono font-bold text-indigo-700">
                        ₺ {(customizerSettings.deliveryFeeAmount || 0).toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-900 font-black text-sm pt-2 border-t border-slate-200">
                    <span>الإجمالي النهائي المستحق:</span>
                    <span className="font-mono text-purple-900 font-black text-base">
                      ₺ {(600 + (customizerSettings.showTaxOnInvoice ? (600 * (customizerSettings.taxPercentage || 0)) / 100 : 0) + (customizerSettings.showDeliveryFeeOnInvoice ? (customizerSettings.deliveryFeeAmount || 0) : 0)).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Footer Message */}
                <div className="pt-3 border-t border-dashed border-slate-200 text-center text-[11px] text-slate-500 font-medium leading-relaxed bg-white/80 p-3 rounded-2xl">
                  {customizerSettings.invoiceFooterNote}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-600 text-center font-bold mt-4">
              ✨ جميع التعديلات تظهر فوراً للعملاء والزبائن عند استلام وطباعة الفاتورة الضريبية.
            </p>
          </div>
        </div>
      )}

      {/* Subtab 2: Payment Gateways Settings */}
      {activeSubTab === 'gateways' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Stripe Gateway */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-lg">
                  💳
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">بوابة Stripe العالمية (Cards & Apple Pay)</h3>
                  <p className="text-[11px] text-slate-500">قبول البطاقات الدولية والفيزا والماستركارد</p>
                </div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                gateways.stripe.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600'
              }`}>
                {gateways.stripe.enabled ? 'مفعلة 🟢' : 'معطلة ⚪'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-bold mb-1">Stripe Publishable Key</label>
                <input
                  type="text"
                  value={gateways.stripe.publishableKey}
                  onChange={(e) => setGateways({ ...gateways, stripe: { ...gateways.stripe, publishableKey: e.target.value } })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-bold mb-1">Stripe Secret Key</label>
                <input
                  type="password"
                  value={gateways.stripe.secretKey}
                  onChange={(e) => setGateways({ ...gateways, stripe: { ...gateways.stripe, secretKey: e.target.value } })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  setGateways({ ...gateways, stripe: { ...gateways.stripe, enabled: !gateways.stripe.enabled } });
                  onShowToast(gateways.stripe.enabled ? 'تم تعطيل Stripe' : 'تم تفعيل Stripe بنجاح');
                }}
                className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
              >
                {gateways.stripe.enabled ? 'تعطيل البوابة' : 'تفعيل البوابة الآن'}
              </button>
              <button
                type="button"
                onClick={() => onShowToast('✅ تم حفظ إعدادات Stripe بنجاح!')}
                className="px-4 py-1.5 bg-white hover:bg-white text-slate-900 border border-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                حفظ الإعدادات
              </button>
            </div>
          </div>

          {/* Iyzico Gateway */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-lg">
                  🇹🇷
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">بوابة Iyzico (تركيا والدفع بالليرة)</h3>
                  <p className="text-[11px] text-slate-500">الدفع المحلي عبر بطاقات Troy وبطاقات البنوك التركية</p>
                </div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                gateways.iyzico.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600'
              }`}>
                {gateways.iyzico.enabled ? 'مفعلة 🟢' : 'معطلة ⚪'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-bold mb-1">Iyzico API Key</label>
                <input
                  type="text"
                  value={gateways.iyzico.apiKey}
                  onChange={(e) => setGateways({ ...gateways, iyzico: { ...gateways.iyzico, apiKey: e.target.value } })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-bold mb-1">Iyzico Secret Key</label>
                <input
                  type="password"
                  value={gateways.iyzico.secretKey}
                  onChange={(e) => setGateways({ ...gateways, iyzico: { ...gateways.iyzico, secretKey: e.target.value } })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  setGateways({ ...gateways, iyzico: { ...gateways.iyzico, enabled: !gateways.iyzico.enabled } });
                  onShowToast(gateways.iyzico.enabled ? 'تم تعطيل Iyzico' : 'تم تفعيل Iyzico بنجاح');
                }}
                className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
              >
                {gateways.iyzico.enabled ? 'تعطيل البوابة' : 'تفعيل البوابة الآن'}
              </button>
              <button
                type="button"
                onClick={() => onShowToast('✅ تم حفظ إعدادات Iyzico بنجاح!')}
                className="px-4 py-1.5 bg-white hover:bg-white text-slate-900 border border-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                حفظ الإعدادات
              </button>
            </div>
          </div>

          {/* Bank Wire Details */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 md:col-span-2">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-lg">
                  🏦
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">بيانات التحويل البنكي المباشر (Havale / EFT / IBAN)</h3>
                  <p className="text-[11px] text-slate-500">تظهر للعميل في فاتورته لتحويل قيمة الاشتراك عبر الحساب البنكي الرسمي</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 font-bold mb-1">اسم البنك</label>
                <input
                  type="text"
                  value={gateways.bankTransfer.bankName}
                  onChange={(e) => setGateways({ ...gateways, bankTransfer: { ...gateways.bankTransfer, bankName: e.target.value } })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-bold mb-1">اسم صاحب الحساب (Company / Name)</label>
                <input
                  type="text"
                  value={gateways.bankTransfer.accountHolder}
                  onChange={(e) => setGateways({ ...gateways, bankTransfer: { ...gateways.bankTransfer, accountHolder: e.target.value } })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-bold mb-1">رقم الآيبان (IBAN)</label>
                <input
                  type="text"
                  value={gateways.bankTransfer.iban}
                  onChange={(e) => setGateways({ ...gateways, bankTransfer: { ...gateways.bankTransfer, iban: e.target.value } })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-emerald-700"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => onShowToast('✅ تم حفظ بيانات الحساب البنكي بنجاح!')}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                تحديث بيانات الحساب البنكي
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtab 3: Financial Summary Reports */}
      {activeSubTab === 'reports' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b pb-4 flex justify-between items-center">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">التقرير المالي الفصلي والسنوي (Financial Statement)</h2>
              <p className="text-xs text-slate-500">ملخص العمليات المحصلة، الخصومات الضريبية ونسب التحويل الناجحة.</p>
            </div>
            <button
              type="button"
              onClick={() => onShowToast('📥 جاري تصدير التقرير المالي بصيغة Excel / PDF...')}
              className="px-4 py-2 bg-white hover:bg-white text-slate-900 border border-slate-200 text-xs font-bold rounded-2xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تصدير التقرير المالي</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <span className="text-xs text-slate-500 block font-bold">معدل التحويل الناجح</span>
              <span className="text-2xl font-black text-emerald-600 font-mono mt-1 block">99.4%</span>
              <span className="text-[10px] text-slate-600">بوابات الدفع الإلكترونية</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <span className="text-xs text-slate-500 block font-bold">متوسط الإيراد لكل مشترك (ARPU)</span>
              <span className="text-2xl font-black text-indigo-600 font-mono mt-1 block">
                {tenants.length > 0 ? Math.round(totalPaid / tenants.length) : 0} ₺
              </span>
              <span className="text-[10px] text-slate-600">عبر جميع الباقات</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <span className="text-xs text-slate-500 block font-bold">معدل الإلغاء (Churn Rate)</span>
              <span className="text-2xl font-black text-indigo-600 font-mono mt-1 block">1.8%</span>
              <span className="text-[10px] text-slate-600">نسبة ممتازة جداً</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200">
              <span className="text-xs text-slate-500 block font-bold">صافي الأرباح المقدرة</span>
              <span className="text-2xl font-black text-purple-600 font-mono mt-1 block">
                {Math.round(totalPaid - totalTaxCollected).toLocaleString()} ₺
              </span>
              <span className="text-[10px] text-slate-600">بعد خصم الضرائب</span>
            </div>
          </div>
        </div>
      )}

      {/* CREATE INVOICE MODAL */}
      {isCreatingInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-150">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-600" />
                إصدار فاتورة ضريبية جديدة (Tax Invoice)
              </h3>
              <button 
                type="button" 
                onClick={() => setIsCreatingInvoice(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">اختر المشترك / المطعم *</label>
                <select
                  value={newTenantId}
                  onChange={(e) => setNewTenantId(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold outline-none"
                  required
                >
                  {tenants.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.plan} - {t.phone || 'بدون هاتف'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">المبلغ الإجمالي (₺) *</label>
                  <input
                    type="number"
                    value={newAmount}
                    onChange={(e) => setNewAmount(Number(e.target.value))}
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">نسبة الضريبة (KDV %) *</label>
                  <select
                    value={newTaxRate}
                    onChange={(e) => setNewTaxRate(Number(e.target.value))}
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold outline-none"
                  >
                    <option value={18}>18% ضريبة القيمة المضافة</option>
                    <option value={20}>20% ضريبة تركية قياسية</option>
                    <option value={0}>0% معفاة من الضريبة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">الباقة المرتبطة</label>
                <select
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold outline-none"
                >
                  <option value="الباقة الأساسية Lite">الباقة الأساسية Lite</option>
                  <option value="الباقة الاحترافية Pro">الباقة الاحترافية Pro</option>
                  <option value="الباقة الذهبية Enterprise">الباقة الذهبية Enterprise</option>
                  <option value="خدمة برمجية مخصصة">خدمة برمجية مخصصة</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">طريقة الدفع المحددة</label>
                <select
                  value={newPaymentMethod}
                  onChange={(e) => setNewPaymentMethod(e.target.value as any)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold outline-none"
                >
                  <option value="stripe">بطاقة ائتمان Stripe 💳</option>
                  <option value="iyzico">بوابة Iyzico 🇹🇷</option>
                  <option value="bank_transfer">تحويل بنكي IBAN 🏦</option>
                  <option value="cash">دفع نقدي مباشر 💵</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">وصف الفاتورة والخدمات</label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingInvoice(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black transition cursor-pointer shadow-md shadow-emerald-600/20"
                >
                  حفظ وإصدار الفاتورة 📄
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE TAX INVOICE MODAL (E-FATURA) */}
      {selectedInvoiceForModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-6 max-h-[95vh] overflow-y-auto">
            {/* Modal Controls (Hidden in Print) */}
            <div className="flex justify-between items-center border-b pb-3 print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" />
                <span className="font-bold text-slate-900 text-sm">معاينة الفاتورة الضريبية الرسمية (E-Fatura)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintInvoice}
                  className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة الفاتورة 🖨️</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceForModal(null)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* THE PRINTABLE INVOICE DOCUMENT */}
            <div className="border border-slate-200 p-6 rounded-2xl space-y-6 bg-white/50 print:border-none print:p-0">
              {/* Header */}
              <div className="flex justify-between items-start border-b pb-4">
                <div>
                  <div className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <span>👑 MENU PRO DİJİTAL ÇÖZÜMLER A.Ş.</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 font-mono">
                    حلول التحول الرقمي ومنظومة البرمجيات السحابية SaaS
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    إسطنبول - تركيا • الرقم الضريبي: 9876543210 • سجل تجاري: 458921
                  </p>
                </div>
                <div className="text-left font-mono">
                  <div className="text-xs bg-indigo-100 text-indigo-900 px-3 py-1 rounded-lg font-black inline-block">
                    TAX INVOICE / FATURA
                  </div>
                  <div className="text-xs font-bold text-slate-900 mt-2">
                    {selectedInvoiceForModal.invoiceNumber || selectedInvoiceForModal.id}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    تاريخ الإصدار: {selectedInvoiceForModal.date}
                  </div>
                </div>
              </div>

              {/* Bill To Info */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-600 block font-bold">فاتورة موجهة إلى (Bill To):</span>
                  <div className="font-extrabold text-slate-900 text-sm">{selectedInvoiceForModal.restaurantName}</div>
                  <div className="text-slate-600 font-mono">{selectedInvoiceForModal.clientAddress || 'إسطنبول - تركيا'}</div>
                  <div className="text-slate-600 font-mono">الرقم الضريبي / VKN: {selectedInvoiceForModal.clientTaxId || 'TR-N/A'}</div>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-600 block font-bold">بيانات السداد والتحصيل:</span>
                  <div className="flex justify-between">
                    <span className="text-slate-500">حالة الفاتورة:</span>
                    <span className={`font-black ${selectedInvoiceForModal.status === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {selectedInvoiceForModal.status === 'paid' ? 'مسددة بنجاح 🟢' : 'بانتظار السداد 🟠'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">طريقة الدفع:</span>
                    <span className="font-mono font-bold text-slate-800">{selectedInvoiceForModal.paymentMethod || 'Online'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">تاريخ الاستحقاق:</span>
                    <span className="font-mono text-slate-800">{selectedInvoiceForModal.dueDate || selectedInvoiceForModal.date}</span>
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden text-xs">
                <table className="w-full text-right">
                  <thead className="bg-white text-slate-700 font-bold border-b">
                    <tr>
                      <th className="p-2.5">الوصف والخدمة</th>
                      <th className="p-2.5 text-center">الكمية</th>
                      <th className="p-2.5 text-left">السعر الإفرادي</th>
                      <th className="p-2.5 text-left">المجموع</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-2.5">
                        <span className="font-bold text-slate-900 block">{selectedInvoiceForModal.planName || 'باقة SaaS'}</span>
                        <span className="text-[11px] text-slate-500">{selectedInvoiceForModal.description}</span>
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold">1</td>
                      <td className="p-2.5 text-left font-mono font-bold">
                        {(selectedInvoiceForModal.subtotal || selectedInvoiceForModal.amount * 0.82).toFixed(2)} {selectedInvoiceForModal.currency}
                      </td>
                      <td className="p-2.5 text-left font-mono font-black text-slate-900">
                        {(selectedInvoiceForModal.subtotal || selectedInvoiceForModal.amount * 0.82).toFixed(2)} {selectedInvoiceForModal.currency}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Totals Calculation */}
              <div className="flex justify-between items-end pt-2 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 bg-white text-slate-900 border border-slate-200 shadow-xs rounded-xl flex items-center justify-center p-1">
                    <QrCode className="w-12 h-12" />
                  </div>
                  <div className="text-[10px] text-slate-600 font-mono">
                    فاتورة رقمية موثقة إلكترونياً
                    <br />
                    E-Fatura Doğrulama Kodu: {selectedInvoiceForModal.id}
                  </div>
                </div>

                <div className="w-64 space-y-1.5 font-mono">
                  <div className="flex justify-between text-slate-600">
                    <span>المبلغ الصافي (Subtotal):</span>
                    <span>{(selectedInvoiceForModal.subtotal || selectedInvoiceForModal.amount * 0.82).toFixed(2)} {selectedInvoiceForModal.currency}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>ضريبة القيمة المضافة (KDV 18%):</span>
                    <span>{(selectedInvoiceForModal.taxAmount || selectedInvoiceForModal.amount * 0.18).toFixed(2)} {selectedInvoiceForModal.currency}</span>
                  </div>
                  <div className="flex justify-between text-base font-black text-slate-900 border-t pt-1.5">
                    <span>الإجمالي الكلي (Total):</span>
                    <span className="text-indigo-600">{selectedInvoiceForModal.amount.toLocaleString()} {selectedInvoiceForModal.currency}</span>
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-center text-slate-600 border-t pt-3 font-mono">
                شكراً لثقتكم بمنصة Menu Pro السحابية • الدعم الفني: support@menupro.app • هاتف: +90 555 123 45 67
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
