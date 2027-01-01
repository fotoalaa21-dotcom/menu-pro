import React from 'react';
import { MenuProMark } from './MenuProLogo';

interface MenuProBrandMarkProps {
  className?: string;
  size?: number;
  inverted?: boolean;
}

/**
 * Brand mark wrapper rendering the Menu Pro geometric M + QR Cloche emblem.
 */
export const MenuProBrandMark: React.FC<MenuProBrandMarkProps> = ({
  className = '',
  size = 36,
  inverted = false,
}) => {
  return (
    <MenuProMark
      size={size}
      variant={inverted ? 'light' : 'brand'}
      className={className}
    />
  );
};
