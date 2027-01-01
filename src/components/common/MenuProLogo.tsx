import React, { useId } from 'react';

export type MenuProMarkVariant = 'brand' | 'light' | 'dark';

interface MenuProMarkProps {
  className?: string;
  size?: number;
  variant?: MenuProMarkVariant;
}

/**
 * Menu Pro — Geometric Vector Icon Mark
 * Combines an architectural "M" monogram with smart QR scan corner brackets
 * and a minimalist hospitality cloche dome in the active Royal Plum (#5A2D82)
 * and Hospitality Amber (#F59E0B) palette.
 */
export const MenuProMark: React.FC<MenuProMarkProps> = ({
  className = '',
  size = 36,
  variant = 'brand',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `mp-grad-${uid}`;

  const isLightContainer = variant === 'light';
  const strokePrimary = isLightContainer ? '#5A2D82' : '#FFFFFF';
  const accentBright = '#F59E0B';
  const accentDeep = '#D97706';
  const borderColor = isLightContainer
    ? '#E2E8F0'
    : variant === 'dark'
    ? '#312E81'
    : '#7E4BB0';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 44 44"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={variant === 'dark' ? '#23103B' : '#5A2D82'} />
          <stop offset="58%" stopColor={variant === 'dark' ? '#0F172A' : '#4A226D'} />
          <stop offset="100%" stopColor={variant === 'dark' ? '#1E1B4B' : '#4F46E5'} />
        </linearGradient>
      </defs>

      {/* Squircle Container */}
      <rect
        width="44"
        height="44"
        rx="11.5"
        fill={isLightContainer ? '#FFFFFF' : `url(#${gradId})`}
      />
      <rect
        x="1.5"
        y="1.5"
        width="41"
        height="41"
        rx="10"
        fill="none"
        stroke={borderColor}
        strokeOpacity={isLightContainer ? 1 : 0.45}
        strokeWidth="1"
      />

      {/* Smart QR Scan Corner Brackets */}
      <path
        d="M7.5 13V9.5C7.5 8.4 8.4 7.5 9.5 7.5H13"
        fill="none"
        stroke={accentBright}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M31 7.5H34.5C35.6 7.5 36.5 8.4 36.5 9.5V13"
        fill="none"
        stroke={accentBright}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M7.5 31V34.5C7.5 35.6 8.4 36.5 9.5 36.5H13"
        fill="none"
        stroke={accentBright}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M31 36.5H34.5C35.6 36.5 36.5 35.6 36.5 34.5V31"
        fill="none"
        stroke={accentBright}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Hospitality Cloche Finial & Subtle Dome Arch */}
      <circle cx="22" cy="10.8" r="1.9" fill={accentBright} />
      <path
        d="M11.5 22.5C11.5 16.9 16.2 12.8 22 12.8C27.8 12.8 32.5 16.9 32.5 22.5"
        fill="none"
        stroke={accentBright}
        strokeOpacity="0.48"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Architectural Geometric "M" Monogram */}
      <path
        d="M13.8 29.2V18.8L22 25.4L30.2 18.8V29.2"
        fill="none"
        stroke={strokePrimary}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Smart QR Data Pixel Node at Center Peak */}
      <rect
        x="20.6"
        y="17.2"
        width="2.8"
        height="2.8"
        rx="0.7"
        fill={accentBright}
      />

      {/* Dining Service Tray Baseline */}
      <line
        x1="11.2"
        y1="33.2"
        x2="32.8"
        y2="33.2"
        stroke={isLightContainer ? accentDeep : accentBright}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
};

interface MenuProLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  brandName?: string;
  showMasterTag?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 32, text: 'text-base', sub: 'text-[10px]' },
  md: { icon: 36, text: 'text-base sm:text-lg', sub: 'text-[11px]' },
  lg: { icon: 44, text: 'text-xl sm:text-2xl', sub: 'text-xs' },
};

/**
 * Menu Pro — Full Horizontal Brand Lockup (Responsive SVG Mark + Wordmark)
 * Supports 'light' surface (slate ink + Royal Plum "Pro") and 'dark' surface
 * (white ink + Amber Gold "Pro").
 */
export const MenuProLogo: React.FC<MenuProLogoProps> = ({
  variant = 'light',
  size = 'md',
  subtitle,
  brandName,
  showMasterTag = false,
  className = '',
}) => {
  const isDarkSurface = variant === 'dark';
  const dims = SIZE_MAP[size];
  const displayName = (brandName || 'Menu Pro').trim();
  const isDefaultBrand = displayName.toLowerCase() === 'menu pro';

  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 select-none ${className}`}>
      <MenuProMark
        size={dims.icon}
        variant={isDarkSurface ? 'light' : 'brand'}
        className="shrink-0 rounded-xl shadow-xs"
      />

      <div className="min-w-0 leading-tight text-start">
        <div className="flex items-center gap-2">
          {isDefaultBrand ? (
            <span
              dir="ltr"
              className={`font-display font-extrabold tracking-tight whitespace-nowrap inline-flex items-baseline gap-1 ${dims.text}`}
            >
              <span className={isDarkSurface ? 'text-white' : 'text-[#0F172A]'}>Menu</span>
              <span
                className={`relative inline-block ${
                  isDarkSurface ? 'text-[#F59E0B]' : 'text-[#5A2D82]'
                }`}
              >
                Pro
                <span
                  aria-hidden="true"
                  className="block h-[2.5px] w-full rounded-full bg-[#F59E0B] mt-0.5"
                />
              </span>
            </span>
          ) : (
            <span
              className={`font-display font-bold tracking-tight truncate ${dims.text} ${
                isDarkSurface ? 'text-white' : 'text-[#0F172A]'
              }`}
            >
              {displayName}
            </span>
          )}

          {showMasterTag && (
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#F59E0B] whitespace-nowrap">
              Master
            </span>
          )}
        </div>

        {subtitle && (
          <p
            className={`${dims.sub} hidden md:block truncate max-w-[220px] mt-0.5 ${
              isDarkSurface ? 'text-indigo-200' : 'text-slate-500'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
