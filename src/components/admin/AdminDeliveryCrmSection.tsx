import React, { useState, useMemo } from 'react';
import { Order, SiteSettings } from '../../types';
import { 
  Users, Search, Phone, MapPin, ShoppingBag, Star, 
  MessageSquare, Plus, Edit2, Trash2, Calendar, 
  TrendingUp, Award, Clock, ArrowUpDown, ChevronRight, X,
  CheckCircle2, Download, ExternalLink, Bike, Banknote
} from 'lucide-react';
import { getSavedCustomers, saveOrUpdateCustomerCRM, CrmCustomer } from '../../utils/customerCrm';

interface AdminDeliveryCrmSectionProps {
  orders: Order[];
  siteSettings: SiteSettings;
  onNavigateToPOSWithCustomer?: (customer: { name: string; phone: string; address: string }) => void;
}

export const AdminDeliveryCrmSection: React.FC<AdminDeliveryCrmSectionProps> = ({
  orders = [],
  siteSettings,
  onNavigateToPOSWithCustomer,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'loyal' | 'high_spenders' | 'recent'>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CrmCustomer | null>(null);

  // New / Edit Customer Form
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Extract / Aggregate customer data from both CRM storage and Orders history
  const customersList = useMemo(() => {
    const saved = getSavedCustomers();
    const map: Record<string, {
      name: string;
      phone: string;
      address: string;
      totalOrders: number;
      totalSpent: number;
      lastOrderDate: string;
      favoriteItems: Record<string, number>;
      notes?: string;
    }> = {};

    // 1. Seed from saved CRM
    Object.values(saved).forEach(c => {
      const cleanPhone = c.phone.trim();
      if (!cleanPhone) return;
      map[cleanPhone] = {
        name: c.name || 'عميل دليفري',
        phone: cleanPhone,
        address: c.address || '',
        totalOrders: c.totalOrders || 0,
        totalSpent: 0,
        lastOrderDate: c.lastOrderDate || '',
        favoriteItems: {},
      };
    });

    // 2. Aggregate from delivery orders
    orders.forEach(o => {
      if (o.type === 'توصيل' && o.customer && o.customer.phone) {
        const phone = o.customer.phone.trim();
        if (!phone) return;

        if (!map[phone]) {
          map[phone] = {
            name: o.customer.name || 'عميل دليفري',
            phone: phone,
            address: o.customer.address || '',
            totalOrders: 0,
            totalSpent: 0,
            lastOrderDate: o.time || '',
            favoriteItems: {},
          };
        }

        map[phone].totalOrders += 1;
        map[phone].totalSpent += (o.total || 0);
        if (o.customer.name && (!map[phone].name || map[phone].name === 'عميل دليفري')) {
          map[phone].name = o.customer.name;
        }
        if (o.customer.address && !map[phone].address) {
          map[phone].address = o.customer.address;
        }

        // Count items
        (o.items || []).forEach(i => {
          if (i.name) {
            map[phone].favoriteItems[i.name] = (map[phone].favoriteItems[i.name] || 0) + (i.qty || 1);
          }
        });
      }
    });

    return Object.values(map);
  }, [orders]);

  // Filter & Search
  const filteredCustomers = useMemo(() => {
    return customersList.filter(c => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q || 
        c.name.toLowerCase().includes(q) || 
        c.phone.includes(q) || 
        c.address.toLowerCase().includes(q);

      if (!matchSearch) return false;

      if (filterType === 'loyal') return c.totalOrders >= 3;
      if (filterType === 'high_spenders') return c.totalSpent >= 500;
      return true;
    }).sort((a, b) => {
      if (filterType === 'high_spenders') return b.totalSpent - a.totalSpent;
      return b.totalOrders - a.totalOrders;
    });
  }, [customersList, searchQuery, filterType]);

  // Stats
  const totalCustomers = customersList.length;
  const loyalCustomers = customersList.filter(c => c.totalOrders >= 3).length;
  const totalDeliveryRevenue = customersList.reduce((sum, c) => sum + c.totalSpent, 0);
  const totalDeliveryOrders = customersList.reduce((sum, c) => sum + c.totalOrders, 0);

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPhone.trim()) return;

    saveOrUpdateCustomerCRM({
      name: formName.trim() || 'عميل دليفري',
      phone: formPhone.trim(),
      address: formAddress.trim(),
    });

    setIsAddModalOpen(false);
    setEditingCustomer(null);
    setFormName('');
    setFormPhone('');
    setFormAddress('');
    setFormNotes('');
  };

  const openEditModal = (c: any) => {
    setEditingCustomer(c);
    setFormName(c.name);
    setFormPhone(c.phone);
    setFormAddress(c.address);
    setIsAddModalOpen(true);
  };

  const getCleanPhoneForWhatsApp = (phone: string) => {
    let clean = phone.replace(/[^\d+]/g, '');
    if (clean.startsWith('0')) clean = '90' + clean.slice(1);
    if (!clean.startsWith('+') && !clean.startsWith('90')) clean = '90' + clean;
    return clean.replace('+', '');
  };

  return (
    <div className="space-y-6 dir-rtl font-cairo">
      
      {/* Header Banner */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-cyan-50 text-cyan-700 border border-cyan-200 flex items-center justify-center font-black shadow-2xs">
              <Bike className="w-5 h-5 text-cyan-600" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                سجل زبائن التوصيل الدائمين وقاعدة بيانات العملاء
              </h2>
              <p className="text-xs text-slate-500">
                قاعدة بيانات مركزية لعناوين، أرقام، وتكرار طلبات زبائن التوصيل لتعزيز الولاء وسرعة إدخال الطلب
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingCustomer(null);
              setFormName('');
              setFormPhone('');
              setFormAddress('');
              setIsAddModalOpen(true);
            }}
            className="px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة زبون توصيل ➕</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center font-black shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-bold">إجمالي زبائن التوصيل</div>
            <div className="text-lg sm:text-xl font-black text-slate-900">{totalCustomers} عميل</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-black shrink-0">
            <Star className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-bold">عملاء دائمون (VIP)</div>
            <div className="text-lg sm:text-xl font-black text-amber-600">{loyalCustomers} عميل</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-bold">طلبات التوصيل المنفذة</div>
            <div className="text-lg sm:text-xl font-black text-emerald-700">{totalDeliveryOrders} طلب</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-bold">إجمالي مشتريات التوصيل</div>
            <div className="text-lg sm:text-xl font-black text-indigo-900">
              {totalDeliveryRevenue.toFixed(0)} {siteSettings.currency}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، رقم الهاتف، الحي، أو العنوان..."
            className="w-full bg-white text-slate-900 text-xs rounded-xl pr-9 pl-4 py-2.5 border border-slate-200 focus:outline-none focus:border-cyan-500 focus:bg-white transition font-bold"
          />
          <Search className="w-4 h-4 text-slate-600 absolute right-3 top-3 pointer-events-none" />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
              filterType === 'all'
                ? 'bg-white text-slate-900 border border-slate-200 shadow-xs font-black'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            الكل ({customersList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('loyal')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 shrink-0 ${
              filterType === 'loyal'
                ? 'bg-amber-500 text-slate-950 font-black'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <span>⭐ عملاء دائمون (VIP)</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterType('high_spenders')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 shrink-0 ${
              filterType === 'high_spenders'
                ? 'bg-emerald-600 text-white font-black'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <span>💰 الأكثر إنفاقاً</span>
          </button>
        </div>
      </div>

      {/* Customer Directory Cards / Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {filteredCustomers.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <div className="w-16 h-16 rounded-full bg-white text-slate-600 flex items-center justify-center mx-auto text-2xl">
              🛵
            </div>
            <h3 className="font-black text-sm text-slate-700">لا يوجد زبائن توصيل مطابقين للبحث</h3>
            <p className="text-xs text-slate-600">سيتم حفظ الزبائن تلقائياً بمجرد إدخال أي طلب توصيل بالكاشير أو بالواتساب</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3.5">العميل / الحالة</th>
                  <th className="p-3.5">رقم الهاتف والتواصل</th>
                  <th className="p-3.5">عنوان التوصيل المسجل</th>
                  <th className="p-3.5 text-center">الطلبات</th>
                  <th className="p-3.5 text-center">إجمالي الإنفاق</th>
                  <th className="p-3.5">الأطباق المفضلة</th>
                  <th className="p-3.5 text-center">الإجراءات السريعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((c) => {
                  const isVip = c.totalOrders >= 3;
                  const topItems = Object.entries(c.favoriteItems || {})
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 2)
                    .map(([name, qty]) => `${name} (×${qty})`)
                    .join('، ');

                  return (
                    <tr key={c.phone} className="hover:bg-white/80 transition-colors">
                      {/* Name & Badge */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                            isVip ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-white text-slate-700'
                          }`}>
                            {isVip ? '⭐' : '👤'}
                          </div>
                          <div>
                            <span className="font-black text-slate-900 block text-xs sm:text-sm">{c.name}</span>
                            {isVip ? (
                              <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded-md inline-block">
                                عميل VIP دائم
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-600 font-mono">عميل مسجل</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Phone & WhatsApp */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-800 dir-ltr">{c.phone}</span>
                          <a
                            href={`https://wa.me/${getCleanPhoneForWhatsApp(c.phone)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition"
                            title="محادثة واتساب سريعة"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={`tel:${c.phone}`}
                            className="p-1 rounded-lg bg-white text-slate-600 hover:bg-slate-200 transition"
                            title="اتصال هاتفي"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>

                      {/* Address */}
                      <td className="p-3.5 max-w-xs">
                        <div className="flex items-start gap-1 text-slate-700 text-xs">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{c.address || 'العنوان غير مسجل'}</span>
                        </div>
                      </td>

                      {/* Total Orders */}
                      <td className="p-3.5 text-center">
                        <span className="font-mono font-black text-xs bg-white text-slate-800 px-2 py-1 rounded-lg">
                          {c.totalOrders}
                        </span>
                      </td>

                      {/* Total Spent */}
                      <td className="p-3.5 text-center font-mono font-black text-xs text-emerald-700">
                        {c.totalSpent > 0 ? `${c.totalSpent.toFixed(0)} ${siteSettings.currency}` : '-'}
                      </td>

                      {/* Favorite Items */}
                      <td className="p-3.5 text-slate-500 text-[11px] max-w-xs">
                        <span className="line-clamp-1">{topItems || 'لا توجد بيانات كافية'}</span>
                      </td>

                      {/* Actions */}
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="p-1.5 rounded-lg bg-white hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                            title="تعديل بيانات العنوان والاسم"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {onNavigateToPOSWithCustomer && (
                            <button
                              type="button"
                              onClick={() => onNavigateToPOSWithCustomer(c)}
                              className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
                              title="فتح طلب توصيل جديد للعميل بالكاشير"
                            >
                              <span>طلب 🛵</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ADD / EDIT CUSTOMER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div className="flex items-center gap-2">
                <Bike className="w-5 h-5 text-cyan-600" />
                <h3 className="font-black text-base text-slate-900">
                  {editingCustomer ? 'تعديل بيانات زبون التوصيل' : 'إضافة زبون توصيل دائم جديد'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-3.5 text-xs font-bold">
              <div>
                <label className="block text-slate-700 mb-1">اسم العميل:</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="مثال: أحمد مصطفى"
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-slate-900 font-bold focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1">رقم الهاتف / الواتساب:</label>
                <input
                  type="text"
                  required
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="مثال: +90 555 123 45 67"
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-slate-900 font-mono font-bold focus:outline-none focus:border-cyan-500 dir-ltr text-right"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1">عنوان التوصيل والتفاصيل:</label>
                <textarea
                  rows={3}
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="الحي، اسم الشارع، رقم البناء، رقم الشقة، علامة مميزة..."
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-slate-900 font-bold focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-black shadow-sm cursor-pointer"
                >
                  حفظ وتأكيد العميل ✓
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
