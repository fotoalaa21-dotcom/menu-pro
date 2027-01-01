import React from 'react';
import { uploadMealImageToStorage, StorageUploadResult } from '../lib/firebase';
import { RESTAURANT_COVER_IMG, HERO_ECOSYSTEM_IMG } from '../data/projectAssets';

export const FALLBACK_RESTAURANT_COVER = RESTAURANT_COVER_IMG;

export const FALLBACK_DISH_IMAGE = RESTAURANT_COVER_IMG;

export const FALLBACK_LOGO_IMAGE = HERO_ECOSYSTEM_IMG;

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  maxDataUrlBytes?: number;
  preserveAlpha?: boolean;
}

export interface ProcessUploadImageOptions extends CompressImageOptions {
  restaurantId?: string | number;
  customName?: string;
}

/**
 * Checks whether an image source string is structurally valid for rendering & persistence.
 * Rejects empty strings and ephemeral `blob:` object URLs that break across reloads.
 */
export function isValidImageSrc(raw?: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:')) return false;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Automatically injects Cloudinary delivery optimization (f_webp,q_auto)
 * on any res.cloudinary.com/image/upload/ URL for ultra-fast loading.
 */
export function optimizeCloudinaryUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (!trimmed.includes('res.cloudinary.com') || !trimmed.includes('/image/upload/')) {
    return trimmed;
  }
  if (/\/image\/upload\/[^/]*f_webp/.test(trimmed)) {
    return trimmed;
  }
  return trimmed.replace('/image/upload/', '/image/upload/f_webp,q_auto/');
}

/**
 * Reads a File/Blob into a Data URL string.
 */
export function readFileAsDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as data URL'));
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses & resizes an image client-side so it never overflows localStorage or Firestore (1MB limit).
 */
export async function compressImageFile(
  file: File | Blob,
  options: CompressImageOptions = {}
): Promise<string> {
  const {
    maxWidth = 1000,
    maxHeight = 1000,
    quality = 0.82,
    maxDataUrlBytes = 240 * 1024,
    preserveAlpha = false,
  } = options;

  const rawDataUrl = await readFileAsDataUrl(file);

  // Skip canvas re-encoding for tiny SVGs
  if (file.type === 'image/svg+xml' && rawDataUrl.length <= maxDataUrlBytes) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (!width || !height) {
        resolve(rawDataUrl);
        return;
      }

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const drawAndEncode = (w: number, h: number, mime: string, q: number): string => {
        canvas.width = Math.max(1, Math.round(w));
        canvas.height = Math.max(1, Math.round(h));
        const ctx = canvas.getContext('2d');
        if (!ctx) return rawDataUrl;
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL(mime, q);
      };

      // Prefer WebP for smaller payloads and faster LCP; fall back to JPEG only if WebP encoding is unsupported
      let targetMime: 'image/webp' | 'image/jpeg' = 'image/webp';
      let currentQuality = quality;
      let currentWidth = width;
      let currentHeight = height;
      let output = drawAndEncode(currentWidth, currentHeight, targetMime, currentQuality);

      if (!output.startsWith('data:image/webp') && !preserveAlpha) {
        targetMime = 'image/jpeg';
        output = drawAndEncode(currentWidth, currentHeight, targetMime, currentQuality);
      }

      // Step down quality and scale if the encoded data URL is still too large
      let attempts = 0;
      while (output.length > maxDataUrlBytes && attempts < 4) {
        attempts += 1;
        currentQuality = Math.max(0.5, currentQuality - 0.12);
        if (attempts >= 2) {
          currentWidth = Math.round(currentWidth * 0.8);
          currentHeight = Math.round(currentHeight * 0.8);
        }
        output = drawAndEncode(currentWidth, currentHeight, targetMime, currentQuality);
      }

      resolve(output);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

/**
 * Compresses an image client-side and uploads it to Cloudinary via server endpoint (/api/media/upload)
 * inside menu_pro/... Never persists base64 strings into Firestore.
 */
export async function processAndUploadImage(
  file: File,
  options: ProcessUploadImageOptions = {}
): Promise<StorageUploadResult> {
  const {
    restaurantId = '1',
    customName,
    maxWidth = 1200,
    maxHeight = 1200,
    quality = 0.85,
    maxDataUrlBytes = 900 * 1024,
    preserveAlpha = false,
  } = options;

  const compressedDataUrl = await compressImageFile(file, {
    maxWidth,
    maxHeight,
    quality,
    maxDataUrlBytes,
    preserveAlpha,
  });

  const cleanBaseName = customName || (file.name ? file.name.split('.')[0] : 'image');

  const result = await uploadMealImageToStorage(restaurantId, compressedDataUrl, cleanBaseName);
  if (result.url) {
    return {
      ...result,
      url: optimizeCloudinaryUrl(result.url),
    };
  }
  return result;
}

/**
 * Safe one-shot onError handler for standard <img> tags without local React state.
 * Prevents infinite error loops via `dataset.fallbackApplied`.
 */
export function applyImageFallback(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallbackSrc?: string
): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === '1') {
    img.style.display = 'none';
    return;
  }
  img.dataset.fallbackApplied = '1';
  if (fallbackSrc && img.src !== fallbackSrc) {
    img.src = fallbackSrc;
  } else {
    img.style.display = 'none';
  }
}
