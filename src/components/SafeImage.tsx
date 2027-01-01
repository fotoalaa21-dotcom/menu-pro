import React, { useState, useEffect } from 'react';
import { isValidImageSrc, optimizeCloudinaryUrl } from '../utils/imageUpload';

interface SafeImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  alt: string;
  fallbackSrc?: string;
  fallbackNode?: React.ReactNode;
}

/**
 * Renders an <img> safely with automatic Cloudinary f_webp,q_auto optimization and fallback
 * to a secondary image URL or custom fallback node (e.g. emoji).
 */
export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  fallbackSrc,
  fallbackNode,
  className = '',
  loading = 'lazy',
  decoding = 'async',
  referrerPolicy = 'no-referrer',
  onError,
  ...rest
}) => {
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setPrimaryFailed(false);
    setFallbackFailed(false);
  }, [src, fallbackSrc]);

  const primaryValid = isValidImageSrc(src);
  const activeSrc =
    primaryValid && !primaryFailed
      ? optimizeCloudinaryUrl(src.trim())
      : isValidImageSrc(fallbackSrc) && !fallbackFailed
      ? optimizeCloudinaryUrl(fallbackSrc.trim())
      : '';

  if (!activeSrc) {
    if (fallbackNode !== undefined) {
      return <>{fallbackNode}</>;
    }
    return (
      <span
        role="img"
        aria-label={alt}
        className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400 text-xl select-none"
      >
        🍽️
      </span>
    );
  }

  return (
    <img
      {...rest}
      src={activeSrc}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy={referrerPolicy}
      className={className}
      onError={(e) => {
        if (primaryValid && !primaryFailed) {
          setPrimaryFailed(true);
        } else {
          setFallbackFailed(true);
        }
        if (onError) {
          onError(e);
        }
      }}
    />
  );
};
