import React, { useState } from 'react';
import { LucideIcon, PanelLeftClose, PanelLeftOpen, Lock } from 'lucide-react';

export interface IconRailItem {
  id: string;
  label: string;
  icon: LucideIcon | React.ComponentType<{ className?: string }>;
  badge?: string | number;
  badgeColor?: string;
  isLocked?: boolean;
  group?: string;
}

export interface IconRailProps {
  items: IconRailItem[];
  activeId: string;
  onSelect: (id: string) => void;
  topElement?: React.ReactNode;
  bottomElement?: React.ReactNode;
  className?: string;
  theme?: 'purple' | 'dark' | 'light';
  isCompact?: boolean;
  defaultExpanded?: boolean;
  allowToggle?: boolean;
  onToggleExpanded?: (expanded: boolean) => void;
}

export const IconRail: React.FC<IconRailProps> = ({
  items,
  activeId,
  onSelect,
  topElement,
  bottomElement,
  className = '',
  defaultExpanded = false,
  allowToggle = true,
  onToggleExpanded,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('menupro_icon_rail_expanded');
      if (saved !== null) {
        return saved === 'true';
      }
    }
    return defaultExpanded;
  });

  const toggleExpanded = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('menupro_icon_rail_expanded', String(next));
    }
    if (onToggleExpanded) {
      onToggleExpanded(next);
    }
  };

  return (
    <aside
      className={`transition-all duration-300 ease-in-out bg-indigo-950 text-indigo-100 flex flex-col justify-between items-center py-3 select-none shrink-0 z-40 border-l border-indigo-900 shadow-xl ${
        isExpanded ? 'w-56 sm:w-64' : 'w-14 sm:w-16'
      } ${className}`}
      dir="rtl"
    >
      <div className="flex flex-col items-center gap-2.5 w-full">
        {allowToggle && (
          <div className={`w-full px-2.5 flex ${isExpanded ? 'justify-between items-center' : 'justify-center'} pb-2 border-b border-indigo-900`}>
            {isExpanded && (
              <span className="text-[11px] font-bold text-amber-300 pr-1 tracking-wide">
                القائمة الرئيسية
              </span>
            )}
            <button
              type="button"
              onClick={toggleExpanded}
              aria-label={isExpanded ? 'طي القائمة الجانبية' : 'توسيع القائمة الجانبية'}
              title={isExpanded ? 'طي القائمة الجانبية' : 'توسيع القائمة الجانبية'}
              className="p-1.5 rounded-xl bg-indigo-900/80 hover:bg-amber-400 hover:text-slate-950 text-indigo-100 border border-indigo-800 transition-all duration-200 cursor-pointer active:scale-95 group relative flex items-center justify-center"
            >
              {isExpanded ? (
                <PanelLeftClose className="w-4 h-4 transition-colors" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 transition-colors" />
              )}

              {!isExpanded && (
                <div className="absolute right-12 top-1/2 -translate-y-1/2 z-50 pointer-events-none opacity-0 group-hover:opacity-100 transition-all duration-150 transform group-hover:translate-x-0 translate-x-1 whitespace-nowrap">
                  <div className="bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-2xl border border-indigo-800">
                    توسيع القائمة
                  </div>
                </div>
              )}
            </button>
          </div>
        )}

        {topElement && <div className="px-1.5 w-full flex justify-center mb-1">{topElement}</div>}

        <div className="flex flex-col items-stretch gap-1.5 w-full px-2 overflow-y-auto no-scrollbar max-h-[calc(100vh-220px)]">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeId === item.id;

            return (
              <div key={item.id} className="relative group w-full">
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-label={item.label}
                  className={`relative w-full rounded-xl flex items-center transition-all duration-200 cursor-pointer ${
                    isExpanded
                      ? 'px-3 py-2.5 justify-start gap-3'
                      : 'w-11 h-11 mx-auto justify-center'
                  } ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 font-black shadow-md shadow-amber-400/20'
                      : 'text-indigo-200 hover:text-white hover:bg-indigo-900/70'
                  } ${item.isLocked ? 'opacity-75' : ''}`}
                >
                  <div className="relative shrink-0 flex items-center justify-center">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-slate-950 stroke-[2.4]' : 'text-indigo-300 group-hover:text-amber-300'}`} />

                    {!isExpanded && item.badge !== undefined && (
                      <span
                        className={`absolute -top-2 -left-2 text-[9px] font-black px-1.5 py-0.5 rounded-full border border-indigo-950 tabular-nums ${
                          item.badgeColor || (isActive ? 'bg-indigo-950 text-amber-300' : 'bg-amber-400 text-slate-950')
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="flex-1 flex items-center justify-between min-w-0 text-right">
                      <span className={`text-xs font-bold truncate ${isActive ? 'text-slate-950 font-black' : 'text-indigo-100 group-hover:text-white'}`}>
                        {item.label}
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 mr-1 tabular-nums ${
                            item.badgeColor || (isActive ? 'bg-slate-950/15 text-slate-950' : 'bg-indigo-900 text-amber-300')
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                      {item.isLocked && (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-indigo-900 text-amber-300 px-1.5 py-0.5 rounded font-bold shrink-0 mr-1 border border-indigo-800">
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                  )}

                  {isActive && (
                    <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-amber-400 rounded-l-full" />
                  )}
                </button>

                {!isExpanded && (
                  <div className="absolute right-14 top-1/2 -translate-y-1/2 z-50 pointer-events-none opacity-0 group-hover:opacity-100 transition-all duration-150 transform group-hover:translate-x-0 translate-x-1 whitespace-nowrap">
                    <div className="bg-slate-900 text-white border border-indigo-800 text-xs font-bold px-3 py-1.5 rounded-xl shadow-2xl flex items-center gap-2">
                      <span>{item.label}</span>
                      {item.isLocked && (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded font-black">
                          <Lock className="w-2.5 h-2.5" /> مقفل
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {bottomElement && (
        <div className="flex flex-col items-center gap-2 pt-2 border-t border-indigo-900 w-full px-2">
          {bottomElement}
        </div>
      )}
    </aside>
  );
};
