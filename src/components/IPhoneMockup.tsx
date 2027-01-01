import React, { useState } from 'react';
import { Wifi, RefreshCw, ExternalLink, Sparkles, ZoomIn, ZoomOut, Check } from 'lucide-react';

export type IPhoneColor = 'deep-purple' | 'space-black' | 'gold' | 'silver' | 'titanium';

interface IPhoneMockupProps {
  children?: React.ReactNode;
  iframeSrc?: string;
  iframeRefreshKey?: number;
  title?: string;
  defaultColor?: IPhoneColor;
  showControls?: boolean;
  onRefresh?: () => void;
  externalUrl?: string;
  scale?: number;
  className?: string;
  badgeText?: string;
}

const COLOR_STYLES: Record<IPhoneColor, {
  name: string;
  arabicName: string;
  dotColor: string;
  outerBorder: string;
  chassisBg: string;
  bezelBorder: string;
  buttonBg: string;
  antennaColor: string;
  glowShadow: string;
}> = {
  'deep-purple': {
    name: 'Deep Purple',
    arabicName: 'الأرجواني الملكي (iPhone 14 Pro Max Signature)',
    dotColor: '#584964',
    outerBorder: 'border-[#3a2c47]',
    chassisBg: 'bg-gradient-to-b from-[#2e203c] via-[#1f152a] to-[#120a1c]',
    bezelBorder: 'border-[#4a3a5b]/80',
    buttonBg: 'bg-[#433355]',
    antennaColor: 'bg-[#5c4970]/50',
    glowShadow: 'shadow-[0_25px_60px_-15px_rgba(46,32,60,0.9),0_0_35px_rgba(168,85,247,0.25)]',
  },
  'space-black': {
    name: 'Space Black',
    arabicName: 'الأسود الفضائي (Space Black)',
    dotColor: '#1d1d1f',
    outerBorder: 'border-[#2d3238]',
    chassisBg: 'bg-gradient-to-b from-[#1c1f24] via-[#121417] to-[#08090a]',
    bezelBorder: 'border-[#303640]/80',
    buttonBg: 'bg-[#2b3039]',
    antennaColor: 'bg-[#404652]/50',
    glowShadow: 'shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95),0_0_35px_rgba(100,116,139,0.25)]',
  },
  'gold': {
    name: 'Gold',
    arabicName: 'الذهب الملكي (Royal Gold)',
    dotColor: '#e0c99b',
    outerBorder: 'border-[#8f7447]',
    chassisBg: 'bg-gradient-to-b from-[#4a391e] via-[#2c2211] to-[#151008]',
    bezelBorder: 'border-[#a38753]/80',
    buttonBg: 'bg-[#6b552d]',
    antennaColor: 'bg-[#bfa268]/50',
    glowShadow: 'shadow-[0_25px_60px_-15px_rgba(74,57,30,0.9),0_0_35px_rgba(245,158,11,0.25)]',
  },
  'silver': {
    name: 'Silver / White',
    arabicName: 'الفضي اللؤلؤي (Silver / White)',
    dotColor: '#d6dade',
    outerBorder: 'border-[#717a86]',
    chassisBg: 'bg-gradient-to-b from-[#474e59] via-[#2a2f38] to-[#14181f]',
    bezelBorder: 'border-[#8e98a5]/80',
    buttonBg: 'bg-[#5c6573]',
    antennaColor: 'bg-[#9aa4b2]/50',
    glowShadow: 'shadow-[0_25px_60px_-15px_rgba(50,56,66,0.9),0_0_35px_rgba(226,232,240,0.25)]',
  },
  'titanium': {
    name: 'Natural Titanium',
    arabicName: 'التيتانيوم الطبيعي (Natural Titanium)',
    dotColor: '#8a8275',
    outerBorder: 'border-[#595246]',
    chassisBg: 'bg-gradient-to-b from-[#3a352c] via-[#24211a] to-[#13110e]',
    bezelBorder: 'border-[#706758]/80',
    buttonBg: 'bg-[#4d463b]',
    antennaColor: 'bg-[#7a7263]/50',
    glowShadow: 'shadow-[0_25px_60px_-15px_rgba(58,53,44,0.9),0_0_35px_rgba(217,119,6,0.2)]',
  },
};

export const IPhoneMockup: React.FC<IPhoneMockupProps> = ({
  children,
  iframeSrc,
  iframeRefreshKey = 0,
  title = 'iPhone 14 Pro Max',
  defaultColor = 'deep-purple',
  showControls = true,
  onRefresh,
  externalUrl,
  scale: customScale,
  className = '',
  badgeText = 'معاينة حية حقيقية 100%',
}) => {
  const [deviceColor, setDeviceColor] = useState<IPhoneColor>(defaultColor);
  const [zoomLevel, setZoomLevel] = useState<number>(customScale || 0.70);
  const [isDynamicIslandExpanded, setIsDynamicIslandExpanded] = useState(false);

  React.useEffect(() => {
    if (customScale && customScale !== zoomLevel) {
      setZoomLevel(customScale);
    }
  }, [customScale]);

  const style = COLOR_STYLES[deviceColor];

  // Base dimensions of the phone chassis
  const baseWidth = 320;
  const baseHeight = 640;

  return (
    <div className={`flex flex-col items-center justify-between w-full select-none ${className}`}>
      {/* Top Header & Color Switcher Toolbar */}
      {showControls && (
        <div className="w-full flex items-center justify-between pb-3 mb-2 border-b border-slate-800/80 flex-wrap gap-2">
          {/* Title & Device Spec */}
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-ping" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-amber-300">
                  {title}
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-purple-950/80 border border-purple-500/40 text-purple-300">
                  Super Retina XDR
                </span>
              </div>
              <p className="text-[10px] text-slate-600 font-bold">
                {style.arabicName}
              </p>
            </div>
          </div>

          {/* Color Switchers & Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Color Palette Dots */}
            <div className="flex items-center gap-1 bg-white/90 p-1 rounded-xl border border-slate-800 shadow-inner">
              {(Object.keys(COLOR_STYLES) as IPhoneColor[]).map((c) => {
                const isSelected = deviceColor === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDeviceColor(c)}
                    title={COLOR_STYLES[c].arabicName}
                    className={`w-5 h-5 rounded-full transition-all duration-200 cursor-pointer flex items-center justify-center relative ${
                      isSelected
                        ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-900 scale-110 shadow-md'
                        : 'hover:scale-105 opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: COLOR_STYLES[c].dotColor }}
                  >
                    {isSelected && (
                      <Check className={`w-3 h-3 ${c === 'silver' || c === 'gold' ? 'text-slate-900' : 'text-white'}`} strokeWidth={3} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Zoom Controls (+ / - and preset percentage chips) */}
            <div className="flex items-center gap-1 bg-white/90 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.max(0.45, parseFloat((prev - 0.05).toFixed(2))))}
                className="w-6 h-6 flex items-center justify-center text-slate-800 hover:text-slate-950 rounded-lg hover:bg-slate-200 font-black text-xs transition cursor-pointer"
                title="تصغير (-)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>

              {/* Fast Preset Zoom Pills */}
              <div className="flex items-center gap-0.5">
                {[0.55, 0.70, 0.85, 1.0].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setZoomLevel(preset)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold transition cursor-pointer ${
                      Math.abs(zoomLevel - preset) < 0.04
                        ? 'bg-amber-400 text-slate-950 font-black shadow-2xs'
                        : 'text-slate-600 hover:text-slate-800 hover:bg-white'
                    }`}
                  >
                    {Math.round(preset * 100)}%
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.min(1.15, parseFloat((prev + 0.05).toFixed(2))))}
                className="w-6 h-6 flex items-center justify-center text-slate-800 hover:text-slate-950 rounded-lg hover:bg-slate-200 font-black text-xs transition cursor-pointer"
                title="تكبير (+)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Refresh Button */}
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="p-1.5 bg-white hover:bg-slate-700 text-amber-300 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 border border-slate-700 shadow-sm"
                title="إعادة تحميل الشاشة 🔄"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="text-[10px]">تحديث</span>
              </button>
            )}

            {/* External Link */}
            {externalUrl && (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-[10px] font-extrabold transition flex items-center gap-1 shadow-sm"
                title="فتح في تبويب جديد ↗️"
              >
                <ExternalLink className="w-3 h-3" />
                <span>شاشة كاملة</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* 📱 ULTRA-REALISTIC IPHONE 14 PRO MAX CHASSIS */}
      <div 
        className="my-auto py-2 flex items-center justify-center w-full overflow-hidden transition-all duration-300"
        style={{ height: `${baseHeight * zoomLevel + 24}px` }}
      >
        <div 
          className="relative transition-transform duration-300 origin-center shrink-0"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {/* Main Outer Phone Body (Titanium / Stainless Steel Shell) */}
          <div 
            className={`w-[305px] sm:w-[320px] h-[610px] sm:h-[640px] rounded-[52px] p-[10px] relative border-[5px] ${style.outerBorder} ${style.chassisBg} ${style.glowShadow} transition-all duration-300`}
          >
            {/* --- ANTENNA BANDS (Apple Precision Markings) --- */}
            {/* Top Left & Right Antenna Cuts */}
            <div className={`absolute -left-[5px] top-16 w-[5px] h-1.5 ${style.antennaColor} rounded-l-xs`} />
            <div className={`absolute -right-[5px] top-16 w-[5px] h-1.5 ${style.antennaColor} rounded-r-xs`} />
            {/* Bottom Left & Right Antenna Cuts */}
            <div className={`absolute -left-[5px] bottom-16 w-[5px] h-1.5 ${style.antennaColor} rounded-l-xs`} />
            <div className={`absolute -right-[5px] bottom-16 w-[5px] h-1.5 ${style.antennaColor} rounded-r-xs`} />

            {/* --- HARDWARE BUTTONS --- */}
            {/* Left Side: Mute Switch / Action Button */}
            <div className={`absolute -left-[10px] top-24 w-[6px] h-7 ${style.buttonBg} rounded-l-md border-y border-l border-white/20 shadow-[-2px_0_4px_rgba(0,0,0,0.6)]`} />
            
            {/* Left Side: Volume Up Button */}
            <div className={`absolute -left-[10px] top-36 w-[6px] h-12 ${style.buttonBg} rounded-l-md border-y border-l border-white/20 shadow-[-2px_0_4px_rgba(0,0,0,0.6)]`} />
            
            {/* Left Side: Volume Down Button */}
            <div className={`absolute -left-[10px] top-52 w-[6px] h-12 ${style.buttonBg} rounded-l-md border-y border-l border-white/20 shadow-[-2px_0_4px_rgba(0,0,0,0.6)]`} />
            
            {/* Right Side: Power / Siri Button */}
            <div className={`absolute -right-[10px] top-32 w-[6px] h-16 ${style.buttonBg} rounded-r-md border-y border-r border-white/20 shadow-[2px_0_4px_rgba(0,0,0,0.6)]`} />

            {/* --- INNER SCREEN BEZEL (Super Retina XDR Display) --- */}
            <div className={`w-full h-full bg-white rounded-[44px] overflow-hidden relative flex flex-col border-[2px] ${style.bezelBorder} shadow-2xl`}>
              
              {/* --- 1. STATUS BAR & DYNAMIC ISLAND --- */}
              <div className="w-full bg-black/95 text-white px-6 pt-3 pb-1.5 flex items-center justify-between text-[10px] font-mono select-none shrink-0 z-40 border-b border-white/5 dir-ltr">
                {/* Time with True Apple Bold Weight */}
                <div className="flex items-center gap-1 font-bold text-white pl-0.5 text-[11px] tracking-tight">
                  <span>9:41</span>
                </div>

                {/* DYNAMIC ISLAND (Interactive Pill Notch) */}
                <div 
                  onClick={() => setIsDynamicIslandExpanded(!isDynamicIslandExpanded)}
                  className={`bg-black rounded-full border border-slate-800/90 flex items-center justify-between transition-all duration-300 cursor-pointer shadow-lg px-2 ${
                    isDynamicIslandExpanded 
                      ? 'w-36 h-7 bg-black ring-2 ring-purple-500/50 -my-1' 
                      : 'w-24 h-5 hover:scale-105'
                  }`}
                  title="Dynamic Island (اضغط للتفاعل)"
                >
                  {/* Left: Selfie Camera Lens with Specular Highlight Ring */}
                  <div className="flex items-center gap-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#0a0e17] border border-slate-700/80 flex items-center justify-center relative shadow-inner">
                      <div className="w-1 h-1 rounded-full bg-indigo-500/60 ring-1 ring-cyan-400/40" />
                    </div>
                    {/* FaceID IR Sensor Dot */}
                    <div className="w-1.5 h-1.5 rounded-full bg-[#121620] border border-slate-800" />
                  </div>

                  {/* Right: Live Connection Pulse Indicator */}
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
                    {isDynamicIslandExpanded && (
                      <span className="text-[8px] font-sans font-black text-purple-300">
                        Live 5G
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Status Icons: 4-Bar Signal + 5G + Wi-Fi + Realistic Battery */}
                <div className="flex items-center gap-1.5 text-white pr-0.5">
                  {/* Cellular 4-Bar Signal */}
                  <div className="flex items-end gap-0.5 h-2.5" title="Full Cellular Signal">
                    <span className="w-0.5 h-1 bg-white rounded-2xs" />
                    <span className="w-0.5 h-1.5 bg-white rounded-2xs" />
                    <span className="w-0.5 h-2 bg-white rounded-2xs" />
                    <span className="w-0.5 h-2.5 bg-white rounded-2xs" />
                  </div>

                  {/* 5G Badge */}
                  <span className="text-[8px] font-black text-slate-200">5G</span>

                  {/* Wi-Fi Icon */}
                  <Wifi className="w-3 h-3 text-slate-200 stroke-[2.5]" />

                  {/* Authentic Apple Battery Pill with Tip */}
                  <div className="flex items-center" title="Battery 100%">
                    <div className="w-5 h-2.5 border border-slate-300 rounded-[3px] p-[1px] flex items-center bg-black/40">
                      <div className="w-full h-full bg-emerald-400 rounded-[1.5px]" />
                    </div>
                    <div className="w-0.5 h-1 bg-slate-300 rounded-r-xs -ml-[0.5px]" />
                  </div>
                </div>
              </div>

              {/* --- 2. SCREEN VIEWPORT (With Scrollbar Killer & Reflection) --- */}
              <div className="w-full flex-1 relative bg-white overflow-hidden flex flex-col">
                
                {/* Subtle Realistic Ambient Screen Glass Sheen */}
                <div 
                  className="absolute inset-0 pointer-events-none z-30 bg-gradient-to-tr from-transparent via-white/[0.02] to-white/[0.06] rounded-none" 
                />

                {/* Content Container (Iframe or React Children) */}
                <div className="w-full h-full flex-1 relative overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  {iframeSrc ? (
                    <iframe
                      key={iframeRefreshKey}
                      src={iframeSrc}
                      title={title}
                      className="w-full h-full border-none bg-white [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
                      loading="eager"
                      style={{
                        scrollbarWidth: 'none',
                        msOverflowStyle: 'none',
                      }}
                    />
                  ) : (
                    children
                  )}
                </div>

              </div>

              {/* --- 3. BOTTOM HOME INDICATOR BAR (iOS Floating Bar) --- */}
              <div className="w-full bg-black/95 py-2 flex items-center justify-center shrink-0 z-40 border-t border-white/5">
                <div className="w-32 h-1 bg-white/80 rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.8)]" />
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* Bottom Status Footer Note */}
      <div className="w-full text-center pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-600 font-bold px-1">
        <span className="flex items-center gap-1 text-purple-300 font-black">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-spin" style={{ animationDuration: '4s' }} />
          <span>{badgeText}</span>
        </span>
        <span className="text-[10px] text-slate-500 font-mono">
          iPhone 14 Pro Max • 430 × 932 px
        </span>
      </div>
    </div>
  );
};
