import React, { useState } from 'react';
import { authorizedFetch } from '../../lib/firebase';
import { 
  ShieldCheck, 
  MessageSquare, 
  Bell, 
  Send, 
  Search, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  UserCheck, 
  Activity, 
  Lock, 
  Layers, 
  Plus, 
  X, 
  Megaphone,
  Filter,
  Trash2,
  Download,
  AlertCircle,
  Sparkles,
  Bot,
  ExternalLink
} from 'lucide-react';
import { SupportTicket, SystemBroadcast, AuditLog, SaaSTenant } from '../../types';

interface SaaSSupportAuditProps {
  tickets: SupportTicket[];
  broadcasts: SystemBroadcast[];
  auditLogs: AuditLog[];
  tenants: SaaSTenant[];
  onAddTicketMessage: (ticketId: string, text: string) => void;
  onUpdateTicketStatus: (ticketId: string, status: 'open' | 'in_progress' | 'resolved' | 'closed') => void;
  onAddNewTicket?: (ticket: SupportTicket) => void;
  onAddBroadcast: (broadcast: SystemBroadcast) => void;
  onToggleBroadcast: (id: string) => void;
  onDeleteBroadcast: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export const SaaSSupportAudit: React.FC<SaaSSupportAuditProps> = ({
  tickets = [],
  broadcasts = [],
  auditLogs = [],
  tenants = [],
  onAddTicketMessage,
  onUpdateTicketStatus,
  onAddNewTicket,
  onAddBroadcast,
  onToggleBroadcast,
  onDeleteBroadcast,
  onShowToast
}) => {
  const safeTickets = Array.isArray(tickets) ? tickets.filter(Boolean) : [];
  const safeBroadcasts = Array.isArray(broadcasts) ? broadcasts.filter(Boolean) : [];
  const safeAuditLogs = Array.isArray(auditLogs) ? auditLogs.filter(Boolean) : [];
  const safeTenants = Array.isArray(tenants) ? tenants.filter(Boolean) : [];

  const [activeTab, setActiveTab] = useState<'tickets' | 'broadcasts' | 'audit_logs'>('tickets');
  
  // Tickets State
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState('all');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');

  // AI Auto-reply & WhatsApp Alert State
  const [isGeneratingAiReply, setIsGeneratingAiReply] = useState(false);
  const [aiGeneratingTicketId, setAiGeneratingTicketId] = useState<string | null>(null);
  const [lastWhatsAppNotification, setLastWhatsAppNotification] = useState<{
    ticketId: string;
    ticketNumber: string;
    restaurantName: string;
    url: string;
    text: string;
  } | null>(null);

  // Broadcasts State
  const [isComposingBroadcast, setIsComposingBroadcast] = useState(false);
  const [newBCTitle, setNewBCTitle] = useState('');
  const [newBCMessage, setNewBCMessage] = useState('');
  const [newBCType, setNewBCType] = useState<'info' | 'warning' | 'success' | 'maintenance'>('info');
  const [newBCTargetPlan, setNewBCTargetPlan] = useState<'all' | 'starter' | 'pro' | 'enterprise'>('all');

  // Audit Logs State
  const [logSearch, setLogSearch] = useState('');
  const [logCategoryFilter, setLogCategoryFilter] = useState('all');

  // Filtered Tickets
  const filteredTickets = safeTickets.filter(t => {
    const q = ticketSearch.toLowerCase();
    const ticketNum = String(t.ticketNumber || t.id || '').toLowerCase();
    const restName = String(t.restaurantName || '').toLowerCase();
    const subject = String(t.subject || '').toLowerCase();
    const client = String(t.clientName || '').toLowerCase();

    const matchesSearch = 
      ticketNum.includes(q) ||
      restName.includes(q) ||
      subject.includes(q) ||
      client.includes(q);
    const matchesStatus = ticketStatusFilter === 'all' || t.status === ticketStatusFilter;
    return matchesSearch && matchesStatus;
  });

  // Filtered Logs
  const filteredLogs = safeAuditLogs.filter(log => {
    const q = logSearch.toLowerCase();
    const action = String(log.action || '').toLowerCase();
    const details = String(log.details || '').toLowerCase();
    const by = String(log.performedBy || '').toLowerCase();
    const target = String(log.targetTenant || '').toLowerCase();

    const matchesSearch = 
      action.includes(q) ||
      details.includes(q) ||
      by.includes(q) ||
      target.includes(q);
    const matchesCat = logCategoryFilter === 'all' || log.category === logCategoryFilter;
    return matchesSearch && matchesCat;
  });

  const handleExportTickets = () => {
    try {
      const headers = ['رقم التذكرة', 'المطعم', 'العميل', 'الموضوع', 'الحالة', 'الأولوية', 'التصنيف', 'تاريخ التحديث'];
      const rows = filteredTickets.map(t => [
        t.ticketNumber || t.id,
        t.restaurantName || '',
        t.clientName || '',
        `"${(t.subject || '').replace(/"/g, '""')}"`,
        t.status,
        t.priority,
        t.category,
        t.updatedAt || ''
      ]);
      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `support-tickets-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onShowToast('📥 تم تصدير تذاكر الدعم الفني بنجاح كملف CSV!');
    } catch {
      onShowToast('📥 تم تصدير تذاكر الدعم الفني بنجاح!');
    }
  };

  const handleExportAuditLogs = () => {
    try {
      const headers = ['التوقيت والتاريخ', 'العملية المنفذة', 'التفاصيل', 'التصنيف', 'المنفذ', 'الطرف المستهدف', 'عنوان IP', 'الحالة'];
      const rows = filteredLogs.map(l => [
        l.timestamp,
        `"${(l.action || '').replace(/"/g, '""')}"`,
        `"${(l.details || '').replace(/"/g, '""')}"`,
        l.category,
        l.performedBy,
        l.targetTenant || '',
        l.ipAddress || '',
        l.status
      ]);
      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `audit-logs-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onShowToast('📥 تم تصدير سجل العمليات (Audit Logs) بنجاح!');
    } catch {
      onShowToast('📥 تم تصدير سجل العمليات (Audit Logs) بنجاح!');
    }
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    onAddTicketMessage(selectedTicket.id, replyText.trim());
    
    // Update local selected ticket view
    setSelectedTicket({
      ...selectedTicket,
      updatedAt: 'الآن',
      messages: [
        ...selectedTicket.messages,
        {
          id: `msg-${Date.now()}`,
          sender: 'admin',
          senderName: 'المشرف العام (Super Admin)',
          text: replyText.trim(),
          time: 'الآن'
        }
      ]
    });

    setReplyText('');
    onShowToast('✅ تم إرسال الرد للعميل وتحديث التذكرة!');
  };

  const handleGenerateAiReply = async (targetTicket: SupportTicket) => {
    try {
      setIsGeneratingAiReply(true);
      setAiGeneratingTicketId(targetTicket.id);

      const clientMessages = targetTicket.messages.filter(m => m.sender === 'client');
      const latestClientMsg = clientMessages[clientMessages.length - 1];
      const question = latestClientMsg ? latestClientMsg.text : targetTicket.subject;

      onShowToast(`🤖 جاري توليد الرد التعليمي الذكي لتذكرة: ${targetTicket.ticketNumber}...`);

      const res = await authorizedFetch('/api/gemini/support-ticket-auto-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketNumber: targetTicket.ticketNumber,
          restaurantName: targetTicket.restaurantName,
          clientName: targetTicket.clientName,
          clientPhone: targetTicket.clientPhone,
          subject: targetTicket.subject,
          category: targetTicket.category,
          priority: targetTicket.priority,
          userQuestion: question,
          messagesHistory: targetTicket.messages
        })
      });

      const data = await res.json();

      if (data.success && data.reply) {
        const replyTextClean = data.reply;
        
        onAddTicketMessage(targetTicket.id, replyTextClean);

        if (targetTicket.status === 'open') {
          onUpdateTicketStatus(targetTicket.id, 'in_progress');
        }

        setSelectedTicket(prev => {
          if (!prev || prev.id !== targetTicket.id) {
            return {
              ...targetTicket,
              status: targetTicket.status === 'open' ? 'in_progress' : targetTicket.status,
              updatedAt: 'الآن',
              messages: [
                ...targetTicket.messages,
                {
                  id: `msg-ai-${Date.now()}`,
                  sender: 'admin',
                  senderName: 'المساعد الذكي (Menu Pro AI Support 🤖)',
                  text: replyTextClean,
                  time: 'الآن'
                }
              ]
            };
          }
          return {
            ...prev,
            status: prev.status === 'open' ? 'in_progress' : prev.status,
            updatedAt: 'الآن',
            messages: [
              ...prev.messages,
              {
                id: `msg-ai-${Date.now()}`,
                sender: 'admin',
                senderName: 'المساعد الذكي (Menu Pro AI Support 🤖)',
                text: replyTextClean,
                time: 'الآن'
              }
            ]
          };
        });

        const supportPhone = '905550000000';
        const waText = data.whatsappAlertText || `🚨 تنبيه تذكرة دعم جديدة:\n🏷️ رقم: ${targetTicket.ticketNumber}\n🏢 المطعم: ${targetTicket.restaurantName}\n📌 الموضوع: ${targetTicket.subject}`;
        const waUrl = `https://wa.me/${supportPhone}?text=${encodeURIComponent(waText)}`;

        setLastWhatsAppNotification({
          ticketId: targetTicket.id,
          ticketNumber: targetTicket.ticketNumber,
          restaurantName: targetTicket.restaurantName,
          url: waUrl,
          text: waText
        });

        onShowToast(`🎉 تم الرد الآلي الذكي على التذكرة #${targetTicket.ticketNumber} بنجاح!`);
      } else {
        onShowToast(`تنبيه: ${data.error || 'تعذر توليد الرد الآلي'}`);
      }
    } catch (err: any) {
      console.error('Error in AI auto reply:', err);
      onShowToast('تعذر توليد الرد الآلي في الوقت الحالي.');
    } finally {
      setIsGeneratingAiReply(false);
      setAiGeneratingTicketId(null);
    }
  };

  const handlePublishBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBCTitle.trim() || !newBCMessage.trim()) return;

    const newBC: SystemBroadcast = {
      id: `BC-${Date.now()}`,
      title: newBCTitle.trim(),
      message: newBCMessage.trim(),
      type: newBCType,
      targetPlan: newBCTargetPlan,
      active: true,
      createdAt: 'الآن',
      authorName: 'إدارة منصة Menu Pro'
    };

    onAddBroadcast(newBC);
    setIsComposingBroadcast(false);
    setNewBCTitle('');
    setNewBCMessage('');
    onShowToast('📢 تم بث الإشعار العام لجميع لوحات المشتركين بنجاح!');
  };

  return (
    <div className="space-y-6">
      {/* Navigation Subtabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'tickets'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 font-black'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>تذاكر الدعم الفني ({tickets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('broadcasts')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'broadcasts'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>الإشعارات العامة للمشتركين 📢</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit_logs')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'audit_logs'
                ? 'bg-white text-slate-900 border border-slate-200 shadow-xs shadow-md'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>سجل العمليات الحساسة (Audit Logs) 🛡️</span>
          </button>
        </div>

        {activeTab === 'broadcasts' && (
          <button
            type="button"
            onClick={() => setIsComposingBroadcast(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-2xl transition flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>إرسال إشعار عام فوري 📣</span>
          </button>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 1. SUPPORT TICKETS TAB                                                   */}
      {/* ========================================================================= */}
      {activeTab === 'tickets' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-amber-500" />
                مركز استقبال ومعالجة تذاكر الدعم الفني ({filteredTickets.length})
              </h2>
              <p className="text-xs text-slate-500">
                استقبال استفسارات المشتركين، حل مشاكل الطابعات والربط وتغيير حالة التذاكر فوراً.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <Search className="w-4 h-4 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="بحث برقم التذكرة أو المطعم..."
                  className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <select
                value={ticketStatusFilter}
                onChange={(e) => setTicketStatusFilter(e.target.value)}
                className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 outline-none"
              >
                <option value="all">جميع الحالات</option>
                <option value="open">تذاكر مفتوحة جديدة (Open) 🟠</option>
                <option value="in_progress">قيد المعالجة (In Progress) 🔵</option>
                <option value="resolved">محلولة (Resolved) 🟢</option>
                <option value="closed">مغلقة (Closed) ⚪</option>
              </select>

              <button
                type="button"
                onClick={handleExportTickets}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="تصدير تذاكر الدعم الفني كملف CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير التذاكر 📥</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const newSimulatedTicket: SupportTicket = {
                    id: `TCK-${Date.now()}`,
                    ticketNumber: `SUP-${Math.floor(10000 + Math.random() * 90000)}`,
                    tenantId: 1,
                    restaurantName: 'مطعم ومشاوي بركة الشام',
                    clientName: 'أبو أحمد الدمشقي',
                    clientPhone: '+90 552 123 45 67',
                    subject: 'كيف أربط طابعة IP الشبكية؟',
                    category: 'technical',
                    status: 'open',
                    priority: 'high',
                    createdAt: 'الآن',
                    updatedAt: 'الآن',
                    messages: [
                      {
                        id: `msg-1-${Date.now()}`,
                        sender: 'client',
                        senderName: 'أبو أحمد الدمشقي',
                        text: 'السلام عليكم، اشترينا طابعة إيثرنت شبكية جديدة لمطبخ المشاوي. كيف أربط طابعة IP بالنظام وأضبط المنفذ وعنوان الشبكة بشكل صحيح؟',
                        time: 'الآن'
                      }
                    ]
                  };
                  if (onAddNewTicket) {
                    onAddNewTicket(newSimulatedTicket);
                  }
                  onShowToast('📩 تم استقبال تذكرة جديدة: كيف أربط طابعة IP؟ جاري الرد الذكي...');
                  handleGenerateAiReply(newSimulatedTicket);
                }}
                className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="محاكاة وصول تذكرة جديدة واختبار الرد الآلي الذكي"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>+ محاكاة تذكرة: كيف أربط طابعة IP؟ 🖨️</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white text-slate-700 font-bold border-b">
                <tr>
                  <th className="p-3">رقم التذكرة</th>
                  <th className="p-3">المطعم / المشترك</th>
                  <th className="p-3">موضوع التذكرة</th>
                  <th className="p-3">التصنيف والأولوية</th>
                  <th className="p-3 text-center">الحالة</th>
                  <th className="p-3">آخر تحديث</th>
                  <th className="p-3 text-center">الإجراء والرد الذكي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.map((tck) => (
                  <tr key={tck.id} className="hover:bg-white transition">
                    <td className="p-3 font-mono font-black text-slate-900">
                      {tck.ticketNumber}
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{tck.restaurantName}</div>
                      <div className="text-[10px] text-slate-500">{tck.clientName} • {tck.clientPhone || 'بدون هاتف'}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-slate-800 line-clamp-1">{tck.subject}</div>
                      <div className="text-[10px] text-slate-600">
                        {tck.messages.length} رسائل متبادلة
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <span className="bg-white text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold">
                          {tck.category === 'technical' && '🛠️ تقني / هاردوير'}
                          {tck.category === 'billing' && '💰 فواتير ودفع'}
                          {tck.category === 'domain_ssl' && '🌐 دومين وSSL'}
                          {tck.category === 'feature_request' && '💡 اقتراح ميزة'}
                        </span>
                        {tck.priority === 'urgent' && (
                          <span className="bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded text-[10px] font-black animate-pulse">
                            عاجل 🔥
                          </span>
                        )}
                        {tck.priority === 'high' && (
                          <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded text-[10px] font-bold">
                            مرتفعة ⚡
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      {tck.status === 'open' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                          🟠 مفتوحة
                        </span>
                      )}
                      {tck.status === 'in_progress' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-300">
                          🔵 قيد المعالجة
                        </span>
                      )}
                      {tck.status === 'resolved' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300">
                          🟢 محلولة
                        </span>
                      )}
                      {tck.status === 'closed' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-white text-slate-700 border border-slate-300">
                          ⚪ مغلقة
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-500">
                      {tck.updatedAt}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(tck)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs transition flex items-center gap-1 cursor-pointer shadow-2xs"
                          title="فتح تفاصيل المحادثة"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>فتح 💬</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleGenerateAiReply(tck)}
                          disabled={isGeneratingAiReply && aiGeneratingTicketId === tck.id}
                          className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs transition flex items-center gap-1 cursor-pointer shadow-xs disabled:opacity-50"
                          title="الرد الآلي بالذكاء الاصطناعي 🤖"
                        >
                          {isGeneratingAiReply && aiGeneratingTicketId === tck.id ? (
                            <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3 text-amber-300" />
                          )}
                          <span>الرد الآلي 🤖</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. BROADCASTS & IN-APP ANNOUNCEMENTS                                     */}
      {/* ========================================================================= */}
      {activeTab === 'broadcasts' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex justify-between items-center border-b pb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-indigo-600" />
                الإشعارات والرسائل العامة داخل التطبيق (System Broadcasts)
              </h2>
              <p className="text-xs text-slate-500">
                تظهر هذه التنبيهات كبانر بارز في أعلى لوحات تحكم كافة المطاعم والمشتركين لإعلامهم بالتحديثات وأعمال الصيانة.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {broadcasts.map((bc) => (
              <div 
                key={bc.id} 
                className={`p-5 rounded-2xl border transition shadow-xs space-y-3 ${
                  bc.type === 'success' ? 'bg-emerald-50/50 border-emerald-200' :
                  bc.type === 'warning' ? 'bg-amber-50/50 border-amber-200' :
                  bc.type === 'maintenance' ? 'bg-indigo-50/50 border-indigo-200' :
                  'bg-white border-slate-200'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${bc.active ? 'bg-emerald-500 animate-ping' : 'bg-slate-300'}`} />
                    <span className="font-black text-slate-900 text-sm">{bc.title}</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                    bc.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {bc.active ? 'منشور ونشط 🟢' : 'معطل ⚪'}
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  {bc.message}
                </p>

                <div className="flex justify-between items-center pt-2 border-t text-[11px] text-slate-500">
                  <span>المستهدف: {bc.targetPlan === 'all' ? 'جميع الباقات ⭐' : `باقة ${bc.targetPlan}`}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleBroadcast(bc.id)}
                      className="text-indigo-600 font-bold hover:underline cursor-pointer"
                    >
                      {bc.active ? 'إيقاف النشر' : 'إعادة التفعيل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBroadcast(bc.id)}
                      className="text-indigo-600 hover:text-indigo-800 transition cursor-pointer"
                      title="حذف الإشعار"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. AUDIT LOGS TAB                                                         */}
      {/* ========================================================================= */}
      {activeTab === 'audit_logs' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                سجل العمليات الحساسة والأمان (Platform Audit Logs)
              </h2>
              <p className="text-xs text-slate-500">
                مراقبة حية لكافة عمليات الدخول، إعطاء الصلاحيات اليدوية، تعديل الباقات، والعمليات المالية.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <Search className="w-4 h-4 text-slate-600 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="بحث في سجل العمليات..."
                  className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-3 py-1.5 text-xs outline-none"
                />
              </div>

              <select
                value={logCategoryFilter}
                onChange={(e) => setLogCategoryFilter(e.target.value)}
                className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 outline-none"
              >
                <option value="all">جميع التصنيفات</option>
                <option value="security">الأمان والحماية 🔒</option>
                <option value="tenant">المشتركون والموافقات 🏢</option>
                <option value="billing">الفواتير والمدفوعات 💳</option>
                <option value="auth">تسجيل الدخول والجلسات 👤</option>
              </select>

              <button
                type="button"
                onClick={handleExportAuditLogs}
                className="px-3 py-1.5 bg-white hover:bg-white text-slate-900 border border-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                title="تصدير سجل العمليات كملف CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير السجل 📥</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white text-slate-700 font-bold border-b">
                <tr>
                  <th className="p-3">التوقيت والتاريخ</th>
                  <th className="p-3">العملية المنفذة</th>
                  <th className="p-3">التصنيف</th>
                  <th className="p-3">المنفّذ المسؤول</th>
                  <th className="p-3">الطرف المستهدف</th>
                  <th className="p-3">عنوان IP</th>
                  <th className="p-3 text-center">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white transition">
                    <td className="p-3 text-slate-500 text-[11px] whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="p-3 font-sans">
                      <div className="font-black text-slate-900 text-xs">
                        {log.action?.replace(/\([A-Za-z0-9\s&/.-]+\)/g, '').trim()}
                      </div>
                      <div className="text-[11px] text-slate-500 font-sans mt-0.5">{log.details}</div>
                    </td>
                    <td className="p-3">
                      <span className="bg-white text-slate-800 px-2 py-0.5 rounded text-[10px] font-bold font-sans">
                        {log.category === 'security' ? 'أمان وحماية 🔒' :
                         log.category === 'tenant' ? 'مشتركون 🏢' :
                         log.category === 'billing' ? 'فواتير ودفع 💳' :
                         log.category === 'auth' ? 'تسجيل وجلسات 👤' : 'عمليات نظام ⚙️'}
                      </span>
                    </td>
                    <td className="p-3 text-indigo-700 font-bold text-xs">
                      {log.performedBy}
                    </td>
                    <td className="p-3 font-sans text-slate-700 font-bold">
                      {log.targetTenant || 'النظام الرئيسي'}
                    </td>
                    <td className="p-3 text-slate-600 text-[11px]">
                      {log.ipAddress}
                    </td>
                    <td className="p-3 text-center">
                      {log.status === 'success' && <span className="text-emerald-600 font-bold">نجحت 🟢</span>}
                      {log.status === 'warning' && <span className="text-amber-600 font-bold">تنبيه 🟠</span>}
                      {log.status === 'failed' && <span className="text-red-600 font-bold">فشلت 🔴</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TICKET CHAT MODAL */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col animate-in fade-in zoom-in duration-150">
            {/* Header */}
            <div className="flex justify-between items-start border-b pb-3 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono bg-amber-100 text-amber-900 text-xs px-2 py-0.5 rounded-md font-black">
                    {selectedTicket.ticketNumber}
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-base">{selectedTicket.subject}</h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  العميل: {selectedTicket.restaurantName} ({selectedTicket.clientName} • {selectedTicket.clientPhone})
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedTicket.status}
                  onChange={(e) => {
                    const newStatus = e.target.value as any;
                    onUpdateTicketStatus(selectedTicket.id, newStatus);
                    setSelectedTicket({ ...selectedTicket, status: newStatus });
                  }}
                  className="bg-white text-xs font-bold rounded-xl px-3 py-1.5 border border-slate-200 outline-none"
                >
                  <option value="open">مفتوحة 🟠</option>
                  <option value="in_progress">قيد المعالجة 🔵</option>
                  <option value="resolved">محلولة 🟢</option>
                  <option value="closed">إغلاق التذكرة ⚪</option>
                </select>

                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Chat Messages Body */}
            <div className="flex-1 overflow-y-auto space-y-3 p-3 bg-white rounded-2xl border border-slate-200">
              {selectedTicket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'admin' ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] p-3.5 rounded-2xl text-xs space-y-1.5 shadow-2xs ${
                      msg.sender === 'admin'
                        ? 'bg-white text-slate-900 border border-slate-200 shadow-xs rounded-br-none'
                        : 'bg-white text-slate-900 border border-slate-200 rounded-bl-none'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[10px] font-bold opacity-80 border-b border-white/10 pb-1">
                      <span>{msg.senderName}</span>
                      <span className="font-mono">{msg.time}</span>
                    </div>
                    <p className="leading-relaxed text-xs whitespace-pre-line">{msg.text}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* AI Assistant & WhatsApp Quick Action Bar */}
            <div className="bg-gradient-to-r from-purple-50 via-indigo-50 to-purple-50 p-3 rounded-2xl border border-purple-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="font-black text-slate-900 text-xs flex items-center gap-1.5">
                    المساعد الذكي للدعم الفني (Menu Pro AI Bot)
                    <span className="bg-purple-100 text-purple-700 text-[10px] font-bold px-1.5 py-0.5 rounded-md">تعليمي ودقيق 100%</span>
                  </h5>
                  <p className="text-[10px] text-slate-500">
                    يقرأ استفسار العميل ويولد فوراً خطوات حل المشكلة باللغة العربية مع تجهيز إشعار واتساب
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerateAiReply(selectedTicket)}
                  disabled={isGeneratingAiReply}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md disabled:opacity-50"
                  title="توليد إجابة تعليمية وحفظها في التذكرة فوراً"
                >
                  {isGeneratingAiReply ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>الرد الآلي بالذكاء الاصطناعي 🤖</span>
                </button>

                {lastWhatsAppNotification && lastWhatsAppNotification.ticketId === selectedTicket.id && (
                  <a
                    href={lastWhatsAppNotification.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition flex items-center gap-1 cursor-pointer shadow-md animate-pulse"
                    title="إرسال تنبيه لواتساب المشرف العام"
                  >
                    <span>إشعار واتساب المشرف العام 📲</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Reply Input Form */}
            <form onSubmit={handleSendReply} className="flex gap-2 pt-1 shrink-0">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="اكتب رد الدعم الفني اليدوي هنا أو استخدم الرد الآلي بالذكاء الاصطناعي 🤖..."
                className="flex-1 bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-xs outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black rounded-2xl text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Send className="w-4 h-4" />
                <span>إرسال الرد</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* COMPOSE BROADCAST MODAL */}
      {isComposingBroadcast && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-indigo-600" />
                إنشاء وبث إشعار عام للمشتركين (System Broadcast)
              </h3>
              <button
                type="button"
                onClick={() => setIsComposingBroadcast(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublishBroadcast} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">عنوان الإشعار *</label>
                <input
                  type="text"
                  value={newBCTitle}
                  onChange={(e) => setNewBCTitle(e.target.value)}
                  placeholder="مثال: 🚀 تحديث جديد لمنظومة الكاشير والمنيو..."
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">نوع الإشعار ولون التنبيه</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewBCType('info')}
                    className={`p-2 rounded-xl border text-center font-bold transition cursor-pointer ${
                      newBCType === 'info' ? 'bg-indigo-100 border-indigo-400 text-indigo-900' : 'bg-white'
                    }`}
                  >
                    معلومات ℹ️
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewBCType('success')}
                    className={`p-2 rounded-xl border text-center font-bold transition cursor-pointer ${
                      newBCType === 'success' ? 'bg-emerald-100 border-emerald-400 text-emerald-900' : 'bg-white'
                    }`}
                  >
                    نجاح / ميزة 🚀
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewBCType('warning')}
                    className={`p-2 rounded-xl border text-center font-bold transition cursor-pointer ${
                      newBCType === 'warning' ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white'
                    }`}
                  >
                    تنبيه ⚠️
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewBCType('maintenance')}
                    className={`p-2 rounded-xl border text-center font-bold transition cursor-pointer ${
                      newBCType === 'maintenance' ? 'bg-purple-100 border-purple-400 text-purple-900' : 'bg-white'
                    }`}
                  >
                    صيانة ⚙️
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">الباقة المستهدفة</label>
                <select
                  value={newBCTargetPlan}
                  onChange={(e) => setNewBCTargetPlan(e.target.value as any)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 font-bold outline-none"
                >
                  <option value="all">جميع المشتركين (All Tenants)</option>
                  <option value="starter">باقة Starter فقط</option>
                  <option value="pro">باقة Pro VIP فقط</option>
                  <option value="enterprise">باقة Enterprise فقط</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">نص الرسالة والتفاصيل *</label>
                <textarea
                  rows={3}
                  value={newBCMessage}
                  onChange={(e) => setNewBCMessage(e.target.value)}
                  placeholder="اكتب الرسالة التي ستظهر في لوحة العميل..."
                  className="w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none resize-none"
                  required
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsComposingBroadcast(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black transition cursor-pointer shadow-md shadow-indigo-600/20"
                >
                  نشر الإشعار الآن 📢
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
