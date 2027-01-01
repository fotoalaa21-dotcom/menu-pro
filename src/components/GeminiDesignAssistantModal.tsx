import React, { useState } from 'react';
import { Sparkles, Bot, Palette, Layout, Wand2, Send, Check, RefreshCw, X, Sliders, Moon, Sun, Layers, Eye } from 'lucide-react';
import { SiteSettings } from '../types';

interface GeminiDesignAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  onUpdateSiteSettings: (newSettings: Partial<SiteSettings>) => void;
  onShowToast?: (message: string) => void;
}

export const GeminiDesignAssistantModal: React.FC<GeminiDesignAssistantModalProps> = ({
  isOpen,
  onClose,
  siteSettings,
  onUpdateSiteSettings,
  onShowToast,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [appliedPreset, setAppliedPreset] = useState<string | null>(null);

  if (!isOpen) return null;

  const presets = [
    {
      id: 'luxury_gold',
      name: '👑 الملكي الفاخر (Gold & Dark Navy)',
      desc: 'خلفية كحلية داكنة، أزرار ذهبية بلمعان راقٍ، زوايا 18px',
      settings: {
        primaryColor: '#f59e0b',
        secondaryColor: '#d97706',
        cardBgColor: '#1a1815',
        textColor: '#f8fafc',
        borderRadius: '18px',
        cardStyle: 'luxury' as const,
        layoutTemplate: 'luxury' as const,
      }
    },
    {
      id: 'modern_emerald',
      name: '🌿 الزمردي الطبيعي (Emerald & Cream)',
      desc: 'ألوان خضراء زمردية، طابع هادئ، زوايا انسيابية 24px',
      settings: {
        primaryColor: '#10b981',
        secondaryColor: '#059669',
        cardBgColor: '#064e3b',
        textColor: '#ecfdf5',
        borderRadius: '24px',
        cardStyle: 'elevated' as const,
        layoutTemplate: 'grid' as const,
      }
    },
    {
      id: 'fast_food_bold',
      name: '🔥 وجبات سريعة جريء (Flame Amber & Red)',
      desc: 'ألوان وجبات سريعة مشهية برتقالية وحمراء، بطاقات بارزة',
      settings: {
        primaryColor: '#f97316',
        secondaryColor: '#ef4444',
        cardBgColor: '#1c1917',
        textColor: '#fff7ed',
        borderRadius: '16px',
        cardStyle: 'bento' as const,
        layoutTemplate: 'visual' as const,
      }
    },
    {
      id: 'cafe_warm',
      name: '☕ كافيه وقهوة مختصة (Warm Espresso)',
      desc: 'درجات القهوة والبني الدافئ، تصميم بسيط ومريح',
      settings: {
        primaryColor: '#eab308',
        secondaryColor: '#ca8a04',
        cardBgColor: '#291e18',
        textColor: '#fefce8',
        borderRadius: '14px',
        cardStyle: 'minimal' as const,
        layoutTemplate: 'list' as const,
      }
    }
  ];

  const handleApplyPreset = (preset: typeof presets[0]) => {
    onUpdateSiteSettings(preset.settings);
    setAppliedPreset(preset.id);
    if (onShowToast) {
      onShowToast(`✨ قام مساعد جميناي بتطبيق ثيم "${preset.name}" المباشر بنجاح!`);
    }
    setTimeout(() => setAppliedPreset(null), 3000);
  };

  const handleAIProcessCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    setIsProcessing(true);
    const cmd = chatInput.toLowerCase();

    setTimeout(() => {
      let changes: Partial<SiteSettings> = {};
      let responseMsg = 'تم تطبيق تعديلات التصميم بواسطة مساعد جميناي الذكي!';

      if (cmd.includes('أحمر') || cmd.includes('احمر') || cmd.includes('red')) {
        changes.primaryColor = '#ef4444';
      } else if (cmd.includes('أزرق') || cmd.includes('ازرق') || cmd.includes('blue')) {
        changes.primaryColor = '#3b82f6';
      } else if (cmd.includes('أخضر') || cmd.includes('اخضر') || cmd.includes('green')) {
        changes.primaryColor = '#10b981';
      } else if (cmd.includes('وردي') || cmd.includes('pink')) {
        changes.primaryColor = '#ec4899';
      } else if (cmd.includes('بنفسجي') || cmd.includes('purple')) {
        changes.primaryColor = '#8b5cf6';
      } else if (cmd.includes('ذهبي') || cmd.includes('gold')) {
        changes.primaryColor = '#f59e0b';
      }

      if (cmd.includes('دائري') || cmd.includes('مدور') || cmd.includes('rounded')) {
        changes.borderRadius = '24px';
      } else if (cmd.includes('حاد') || cmd.includes('مربع') || cmd.includes('sharp')) {
        changes.borderRadius = '4px';
      }

      if (cmd.includes('شبكي') || cmd.includes('قسمين')) {
        changes.layoutTemplate = 'grid';
      } else if (cmd.includes('قائمة') || cmd.includes('بسيط')) {
        changes.layoutTemplate = 'list';
      } else if (cmd.includes('فاخر')) {
        changes.layoutTemplate = 'luxury';
      }

      onUpdateSiteSettings(changes);
      setIsProcessing(false);
      setChatInput('');

      if (onShowToast) {
        onShowToast(`🤖 جميناي: ${responseMsg}`);
      }
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-white/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 dir-rtl font-cairo animate-fadeIn">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl text-slate-900 space-y-5 overflow-hidden relative">
        {/* Glowing Top Decor */}
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-cyan-500 p-0.5 flex items-center justify-center shadow-sm">
              <div className="w-full h-full bg-indigo-50 rounded-[14px] flex items-center justify-center text-indigo-600">
                <Bot className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base sm:text-lg text-slate-900">مساعد جميناي لتصميم المنيو والموقع المباشر</h3>
                <span className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs">
                  Gemini Live Control 🤖
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                تأثير فوري ومباشر على ألوان القالب، زوايا الكروت، ونمط العرض من داخل المنظومة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Command AI Input Box */}
        <form onSubmit={handleAIProcessCommand} className="space-y-2">
          <label className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" /> اكتب طلبك لمساعد جميناي (مثال: "غير الألوان للذهبي واجعل العرض فاخر زوايا دائرية"):
          </label>
          <div className="relative">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="اكتب هنا ما تريد تغييره في التصميم فوراً..."
              className="w-full bg-white border border-slate-300 rounded-2xl pr-4 pl-28 py-3 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-400"
            />
            <button
              type="submit"
              disabled={isProcessing || !chatInput.trim()}
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs px-3.5 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>معالجة...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>تنفيذ ⚡</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Quick Presets Grid */}
        <div className="space-y-2.5 pt-2">
          <h4 className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-indigo-600" /> القوالب الجاهزة المجهزة بذكاء جميناي الاصطناعي:
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {presets.map((p) => {
              const isSelected = appliedPreset === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => handleApplyPreset(p)}
                  className={`p-3.5 rounded-2xl border transition cursor-pointer flex flex-col justify-between group relative overflow-hidden ${
                    isSelected
                      ? 'bg-indigo-50/80 border-indigo-400 shadow-sm scale-[1.01]'
                      : 'bg-white hover:bg-white border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-extrabold text-xs text-slate-900 group-hover:text-indigo-600 transition">
                        {p.name}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] bg-indigo-100 text-indigo-700 font-bold px-2 py-0.5 rounded-full border border-indigo-300 flex items-center gap-1">
                          <Check className="w-3 h-3" /> مفعّل الآن
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {p.desc}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-slate-200">
                    <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: p.settings.primaryColor }} />
                    <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: p.settings.cardBgColor }} />
                    <span className="text-[10px] text-slate-500 font-mono ml-auto">
                      زوايا {p.settings.borderRadius}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Settings Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 font-bold">اللون الرئيسي الحالي:</span>
            <input
              type="color"
              value={siteSettings.primaryColor || '#f59e0b'}
              onChange={(e) => onUpdateSiteSettings({ primaryColor: e.target.value })}
              className="w-7 h-7 rounded-lg border border-slate-300 bg-transparent cursor-pointer"
              title="اختر لوناً مخصصاً"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-5 py-2 rounded-xl transition shadow-md cursor-pointer"
          >
            حفظ وإغلاق 🚀
          </button>
        </div>
      </div>
    </div>
  );
};
