import React, { useEffect, useState } from 'react';
import {
  Monitor,
  Smartphone,
  Printer,
  CreditCard,
  ChefHat,
} from 'lucide-react';
import { POS_HARDWARE_CUTOUT_IMG } from '../../data/projectAssets';

interface HeroSystemHardwareMockupProps {
  brandName?: string;
  currency?: string;
  customImageUrl?: string;
  imageFit?: 'contain' | 'cover';
  showOverlayBadges?: boolean;
}

export const HeroSystemHardwareMockup: React.FC<HeroSystemHardwareMockupProps> = ({
  brandName = 'Menu Pro',
  customImageUrl,
  imageFit = 'contain',
  showOverlayBadges = true,
}) => {
  const safeBrandName =
    !brandName || brandName.includes('شهباء') || brandName.includes('shahba') || brandName.includes('التاج')
      ? 'Menu Pro'
      : brandName;

  const [customImgFailed, setCustomImgFailed] = useState(false);

  useEffect(() => {
    setCustomImgFailed(false);
  }, [customImageUrl]);

  const hasCustomUpload =
    !customImgFailed &&
    customImageUrl &&
    customImageUrl.trim() !== '' &&
    !customImageUrl.startsWith('blob:') &&
    !customImageUrl.includes('photo-1568901346375') &&
    !customImageUrl.includes('shahba') &&
    !customImageUrl.includes('rose');

  const displaySrc = hasCustomUpload ? customImageUrl! : POS_HARDWARE_CUTOUT_IMG;
  const isCutoutDefault = !hasCustomUpload;

  return (
    <div className="relative w-full max-w-2xl mx-auto flex flex-col items-center justify-center p-2 select-none">
      {/* Seamless Background-Free Studio Hardware Photo on Pure White Surface */}
      <div
        className={`relative w-full rounded-3xl overflow-hidden flex items-center justify-center group ${
          isCutoutDefault
            ? 'bg-white'
            : 'bg-white border border-slate-200 shadow-xl'
        }`}
      >
        <img
          src={displaySrc}
          alt={safeBrandName}
          width={1200}
          height={896}
          fetchPriority="high"
          decoding="async"
          className={`w-full h-auto max-h-[460px] transition-transform duration-500 group-hover:scale-[1.02] ${
            isCutoutDefault
              ? 'object-contain mix-blend-multiply'
              : imageFit === 'contain'
              ? 'object-contain'
              : 'object-cover'
          }`}
          referrerPolicy="no-referrer"
          onError={() => {
            if (hasCustomUpload) setCustomImgFailed(true);
          }}
        />
      </div>

      {showOverlayBadges && (
        <div className="mt-3 w-full bg-white/95 backdrop-blur-md text-slate-800 text-[10px] sm:text-xs font-bold py-2.5 px-3 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-around flex-wrap gap-2">
          <span className="flex items-center gap-1.5 text-[#5A2D82]">
            <Monitor className="w-3.5 h-3.5" /> كاشير POS
          </span>
          <span className="flex items-center gap-1.5 text-emerald-700">
            <ChefHat className="w-3.5 h-3.5" /> شاشة المطبخ KDS
          </span>
          <span className="flex items-center gap-1.5 text-indigo-700">
            <Smartphone className="w-3.5 h-3.5" /> منيو QR
          </span>
          <span className="flex items-center gap-1.5 text-amber-600">
            <Printer className="w-3.5 h-3.5" /> طابعة فواتير
          </span>
          <span className="flex items-center gap-1.5 text-slate-700">
            <CreditCard className="w-3.5 h-3.5" /> دفع إلكتروني
          </span>
        </div>
      )}
    </div>
  );
};
