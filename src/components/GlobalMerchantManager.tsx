import React, { useState, useEffect } from 'react';
import { MerchantConfig } from '../types';
import { Crown, ShieldCheck, Power, Pencil, ExternalLink, Copy, Check, Search, RefreshCw, AlertCircle, Save, X } from 'lucide-react';
import { SafeImage } from './SafeImage';
import { FALLBACK_LOGO_IMAGE } from '../utils/imageUpload';
import { authorizedFetch } from '../lib/firebase';

interface GlobalMerchantManagerProps {
  onOpenStandaloneLink: (slug: string) => void;
}

export const GlobalMerchantManager: React.FC<GlobalMerchantManagerProps> = ({
  onOpenStandaloneLink,
}) => {
  const [merchants, setMerchants] = useState<MerchantConfig[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Edit Modal State (Override Client Data)
  const [editingMerchant, setEditingMerchant] = useState<MerchantConfig | null>(null);

  const fetchMerchants = async () => {
    try {
      setLoading(true);
      const res = await authorizedFetch('/api/merchants');
      const data = await res.json();
      if (data.success && data.merchants) {
        setMerchants(data.merchants);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMerchants();
  }, []);

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    try {
      const res = await authorizedFetch(`/api/merchants/${id}/toggle-active`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !currentActive }),
      });
      const data = await res.json();
      if (data.success) {
        setMerchants((prev) =>
          prev.map((m) => m.id === id || m.slug === id ? { ...m, active: !currentActive } : m)
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveEditMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMerchant) return;

    try {
      const res = await authorizedFetch('/api/merchants/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingMerchant),
      });
      const data = await res.json();
      if (data.success) {
        setMerchants((prev) =>
          prev.map((m) => m.slug === editingMerchant.slug ? editingMerchant : m)
        );
        setEditingMerchant(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredMerchants = merchants.filter((m) =>
    m.businessName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.slug.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const copyLink = (slug: string) => {
    const link = `${window.location.origin}/#/go/${slug}`;
    navigator.clipboard.writeText(link);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  return (
    <div className="space-y-6 dir-rtl font-cairo">
      {/* Super Admin Control Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white p-6 rounded-3xl border border-amber-500/40 shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase">
              Master Control (Super Admin)
            </span>
            <span className="text-xs text-slate-800">ملاحظة المشرف العام</span>
          </div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-400" />
            <span>مدير المفاتيح والمواقع المولدة (Global Merchant Manager)</span>
          </h2>
          <p className="text-xs text-slate-800 mt-1">
            إدارة وتفعيل وتجاوز جميع المواقع المولدة بالذكاء الاصطناعي للمتاجر والمطاعم.
          </p>
        </div>

        <button
          onClick={fetchMerchants}
          className="bg-white hover:bg-amber-50 text-amber-700 border border-amber-400/60 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث المتاجر</span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-600 absolute right-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث باسم المتجر أو الرابط..."
            className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-900 font-bold outline-none"
          />
        </div>

        <span className="text-xs font-bold text-slate-500">
          إجمالي المواقع والمتاجر المولدة: <strong className="text-slate-900">{filteredMerchants.length}</strong>
        </span>
      </div>

      {/* Merchants Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-white text-slate-800 font-bold border-b">
              <tr>
                <th className="p-4">اسم المتجر واللوجو</th>
                <th className="p-4">رابط المتجر (Slug Link)</th>
                <th className="p-4">النوع والحالة</th>
                <th className="p-4">عدد الأصناف</th>
                <th className="p-4 text-center">حالة التفعيل والاشتراك</th>
                <th className="p-4 text-center">أزرار التحكم الملكية</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMerchants.map((m) => (
                <tr key={m.id} className="hover:bg-white transition">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <SafeImage src={m.logoUrl} fallbackSrc={FALLBACK_LOGO_IMAGE} alt={m.businessName} className="w-10 h-10 rounded-xl object-cover border border-amber-500/40" />
                      <div>
                        <span className="font-extrabold text-slate-900 text-sm block">{m.businessName}</span>
                        <span className="text-[10px] text-slate-600 block">{m.tagline || 'بدون شعار'}</span>
                      </div>
                    </div>
                  </td>

                  <td className="p-4">
                    <div className="flex items-center gap-2 dir-ltr">
                      <code className="text-amber-700 font-mono font-bold bg-amber-50 px-2 py-1 rounded-lg border border-amber-200 text-[11px]">
                        /go/{m.slug}
                      </code>
                      <button
                        onClick={() => copyLink(m.slug)}
                        title="نسخ الرابط"
                        className="text-slate-500 hover:text-amber-600"
                      >
                        {copiedSlug === m.slug ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </td>

                  <td className="p-4">
                    <span className="bg-white text-slate-800 px-2.5 py-1 rounded-lg font-bold text-[11px]">
                      {m.businessType === 'retail' ? 'متجر إلكتروني' : m.businessType === 'clinic' ? 'عيادة وخدمات' : m.businessType === 'company' ? 'شركة ومؤسسة' : 'مطعم / كافيه QR'}
                    </span>
                  </td>

                  <td className="p-4 font-bold text-slate-700">
                    {m.items?.length || 0} صنف
                  </td>

                  <td className="p-4 text-center">
                    <button
                      onClick={() => handleToggleActive(m.id, m.active)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-black border transition flex items-center justify-center gap-1.5 mx-auto ${
                        m.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                          : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{m.active ? 'مفعل وقائم' : 'موقوف (Deactivated)'}</span>
                    </button>
                  </td>

                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => onOpenStandaloneLink(m.slug)}
                        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> معابنة
                      </button>

                      <button
                        onClick={() => setEditingMerchant(m)}
                        className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" /> تعديل (Override)
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Override / Edit Modal */}
      {editingMerchant && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-white text-slate-900 border border-slate-200 shadow-xs rounded-3xl w-full max-w-2xl border-2 border-amber-500 shadow-2xl p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-black text-amber-400 flex items-center gap-2">
                <Pencil className="w-5 h-5" />
                تعديل وتجاوز بيانات متجر العميل (Super Admin Override)
              </h3>
              <button onClick={() => setEditingMerchant(null)} className="text-slate-600 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditMerchant} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-800 mb-1 font-bold">اسم النشاط التجاري</label>
                  <input
                    type="text"
                    value={editingMerchant.businessName}
                    onChange={(e) => setEditingMerchant({ ...editingMerchant, businessName: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 placeholder:text-slate-400 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-800 mb-1 font-bold">الشعار التسويقي (Tagline)</label>
                  <input
                    type="text"
                    value={editingMerchant.tagline || ''}
                    onChange={(e) => setEditingMerchant({ ...editingMerchant, tagline: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-800 mb-1 font-bold">النبذة التسويقية</label>
                <textarea
                  rows={3}
                  value={editingMerchant.bio || ''}
                  onChange={(e) => setEditingMerchant({ ...editingMerchant, bio: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 placeholder:text-slate-400 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-800 mb-1 font-bold">رقم الواتساب للطلبات</label>
                  <input
                    type="text"
                    value={editingMerchant.whatsappNumber || ''}
                    onChange={(e) => setEditingMerchant({ ...editingMerchant, whatsappNumber: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-slate-800 mb-1 font-bold">حالة الاشتراك المالي</label>
                  <select
                    value={editingMerchant.active ? 'active' : 'suspended'}
                    onChange={(e) => setEditingMerchant({ ...editingMerchant, active: e.target.value === 'active' })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-bold"
                  >
                    <option value="active">مفعل وقائم (Active)</option>
                    <option value="suspended">موقوف / تجميد (Suspended)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingMerchant(null)}
                  className="bg-white text-slate-700 px-4 py-2.5 rounded-xl font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-6 py-2.5 rounded-xl flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديلات والتجاوز</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
