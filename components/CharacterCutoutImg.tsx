import React, { useEffect, useState } from 'react';
import { stripUniformEdgeBackgroundPixels } from '../services/cardVisualService';

interface CharacterCutoutImgProps {
  src: string;
  alt: string;
  className?: string;
  'data-testid'?: string;
}

const cutoutCache = new Map<string, string>();

/**
 * Renders a character portrait PNG cleanly without a solid exterior backdrop:
 * - Already-transparent PNGs pass through untouched.
 * - Built-in pixel portraits baked on solid #000000 automatically have their
 *   exterior background stripped via edge-connected flood fill (cached once per URL)
 *   so the character stands directly in front of the card's location background.
 */
export const CharacterCutoutImg: React.FC<CharacterCutoutImgProps> = ({
  src,
  alt,
  className = '',
  'data-testid': dataTestId,
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => cutoutCache.get(src) || src);

  useEffect(() => {
    if (!src) {
      setResolvedSrc('');
      return;
    }

    const cached = cutoutCache.get(src);
    if (cached) {
      setResolvedSrc(cached);
      return;
    }

    // Inline SVGs and non-raster data URIs pass through directly
    if (src.startsWith('data:image/svg+xml')) {
      cutoutCache.set(src, src);
      setResolvedSrc(src);
      return;
    }

    let cancelled = false;
    setResolvedSrc(src);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const result = stripUniformEdgeBackgroundPixels(imageData.data, w, h, 26);

        if (result.modified) {
          ctx.putImageData(imageData, 0, 0);
          const dataUrl = canvas.toDataURL('image/png');
          cutoutCache.set(src, dataUrl);
          if (!cancelled) setResolvedSrc(dataUrl);
        } else {
          cutoutCache.set(src, src);
        }
      } catch {
        // Cross-origin image without CORS headers: keep original image gracefully
        cutoutCache.set(src, src);
      }
    };
    img.onerror = () => {
      if (!cancelled) setResolvedSrc(src);
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      data-testid={dataTestId}
      draggable={false}
      referrerPolicy="no-referrer"
      className={className}
      style={{
        filter: 'drop-shadow(0 12px 18px rgba(0, 0, 0, 0.72)) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.65))',
      }}
    />
  );
};
