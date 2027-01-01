import React, { useRef } from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';

export interface HorizontalScrollContainerProps {
  children: React.ReactNode;
  className?: string; // Classes for the inner scrollable container
  wrapperClassName?: string; // Classes for the outer container
  arrowTheme?: 'light' | 'dark' | 'amber' | 'emerald' | 'purple' | 'slate';
  scrollAmount?: number;
  rightArrowLabel?: string;
  leftArrowLabel?: string;
}

export const HorizontalScrollContainer: React.FC<HorizontalScrollContainerProps> = ({
  children,
  className = '',
  wrapperClassName = '',
  arrowTheme = 'light',
  scrollAmount = 250,
  rightArrowLabel = 'تمرير لليمين ›',
  leftArrowLabel = 'تمرير لليسار ‹',
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const delta = direction === 'right' ? scrollAmount : -scrollAmount;
    scrollRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const themeClasses: Record<string, string> = {
    light:
      'bg-white hover:bg-slate-100 text-slate-800 hover:text-slate-950 border border-slate-300 shadow-xs hover:border-slate-400',
    dark:
      'bg-slate-900/90 hover:bg-slate-800 text-slate-100 hover:text-white border border-slate-700 shadow-md',
    amber:
      'bg-slate-900/95 hover:bg-slate-800 text-amber-400 hover:text-amber-300 border border-amber-500/40 shadow-md',
    emerald:
      'bg-emerald-950/90 hover:bg-emerald-900 text-emerald-300 hover:text-white border border-emerald-500/40 shadow-md',
    purple:
      'bg-[#2d1245]/90 hover:bg-[#3e195e] text-purple-200 hover:text-white border border-purple-400/30 shadow-md',
    slate:
      'bg-white hover:bg-slate-700 text-slate-800 hover:text-white border border-slate-300 shadow-xs',
  };

  const btnStyle = `w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 transition-all active:scale-90 cursor-pointer select-none z-10 ${themeClasses[arrowTheme] || themeClasses.light}`;

  return (
    <div className={`relative flex items-center gap-1.5 w-full min-w-0 ${wrapperClassName}`}>
      {/* Right Scroll Arrow (›) */}
      <button
        type="button"
        onClick={() => handleScroll('right')}
        aria-label={rightArrowLabel}
        title={rightArrowLabel}
        className={btnStyle}
      >
        <ChevronRight className="w-4 h-4 stroke-[2.5]" />
      </button>

      {/* Scrollable Content Container */}
      <div
        ref={scrollRef}
        className={`flex items-center gap-2 overflow-x-auto scroll-smooth no-scrollbar flex-1 min-w-0 py-1 ${className}`}
      >
        {children}
      </div>

      {/* Left Scroll Arrow (‹) */}
      <button
        type="button"
        onClick={() => handleScroll('left')}
        aria-label={leftArrowLabel}
        title={leftArrowLabel}
        className={btnStyle}
      >
        <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
      </button>
    </div>
  );
};
