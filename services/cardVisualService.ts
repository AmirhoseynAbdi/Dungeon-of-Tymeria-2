import { ScreenBackdropId } from '../types';

export interface ScreenBackdropPreset {
  id: ScreenBackdropId;
  name: string;
  subtitle: string;
  baseColor: string;
  backgroundCss: string;
  accentGlowCss: string;
  swatchCss: string;
}

export const SCREEN_BACKDROP_PRESETS: ScreenBackdropPreset[] = [
  {
    id: 'obsidian_sanctuary',
    name: 'Obsidian Sanctuary',
    subtitle: 'Deep charcoal slate & warm torchlight hearth',
    baseColor: '#0b0a0e',
    backgroundCss:
      'radial-gradient(ellipse 75% 60% at 50% 35%, rgba(180, 120, 50, 0.14) 0%, rgba(28, 22, 30, 0.72) 48%, rgba(9, 8, 12, 0.98) 100%), repeating-linear-gradient(135deg, rgba(255,255,255,0.014) 0px, rgba(255,255,255,0.014) 1px, transparent 1px, transparent 14px)',
    accentGlowCss: 'radial-gradient(circle at 50% 42%, rgba(217, 155, 67, 0.16), transparent 62%)',
    swatchCss: 'linear-gradient(135deg, #2d2118 0%, #0d0b10 100%)',
  },
  {
    id: 'crimson_velvet',
    name: 'Crimson Velvet',
    subtitle: 'Royal war-table burgundy & gilded shadow',
    baseColor: '#12080a',
    backgroundCss:
      'radial-gradient(ellipse 75% 65% at 50% 38%, rgba(153, 27, 45, 0.28) 0%, rgba(44, 12, 18, 0.85) 52%, rgba(14, 6, 8, 0.99) 100%)',
    accentGlowCss: 'radial-gradient(circle at 50% 45%, rgba(225, 29, 72, 0.16), transparent 65%)',
    swatchCss: 'linear-gradient(135deg, #6b1523 0%, #16070a 100%)',
  },
  {
    id: 'midnight_astral',
    name: 'Midnight Astral',
    subtitle: 'Celestial indigo observatory & silver starlight',
    baseColor: '#070a14',
    backgroundCss:
      'radial-gradient(ellipse 80% 65% at 50% 30%, rgba(56, 89, 178, 0.25) 0%, rgba(15, 23, 52, 0.88) 55%, rgba(6, 9, 20, 0.99) 100%)',
    accentGlowCss: 'radial-gradient(circle at 50% 40%, rgba(99, 102, 241, 0.18), transparent 64%)',
    swatchCss: 'linear-gradient(135deg, #1e3168 0%, #070a14 100%)',
  },
  {
    id: 'emerald_tavern',
    name: 'Emerald Hearth',
    subtitle: 'Deep pine wood & lantern-lit tavern felt',
    baseColor: '#07110d',
    backgroundCss:
      'radial-gradient(ellipse 78% 62% at 50% 36%, rgba(16, 102, 74, 0.26) 0%, rgba(11, 34, 26, 0.86) 54%, rgba(6, 15, 11, 0.99) 100%)',
    accentGlowCss: 'radial-gradient(circle at 50% 42%, rgba(52, 211, 153, 0.14), transparent 62%)',
    swatchCss: 'linear-gradient(135deg, #11543d 0%, #060f0b 100%)',
  },
  {
    id: 'aged_parchment',
    name: 'Weathered Study',
    subtitle: 'Warm espresso leather & candlelit vellum tones',
    baseColor: '#14100b',
    backgroundCss:
      'radial-gradient(ellipse 78% 65% at 50% 38%, rgba(146, 108, 62, 0.28) 0%, rgba(46, 33, 20, 0.88) 54%, rgba(18, 13, 9, 0.99) 100%)',
    accentGlowCss: 'radial-gradient(circle at 50% 42%, rgba(245, 198, 122, 0.15), transparent 64%)',
    swatchCss: 'linear-gradient(135deg, #6e4e2a 0%, #15100a 100%)',
  },
];

export interface ResolvedScreenBackdrop {
  id: ScreenBackdropId;
  name: string;
  baseColor: string;
  backgroundCss: string;
  accentGlowCss: string;
  customImageUrl?: string;
}

export function resolveScreenBackdrop(
  backdropId?: ScreenBackdropId,
  customImageUrl?: string
): ResolvedScreenBackdrop {
  const trimmedUrl = (customImageUrl || '').trim();
  const fallback = SCREEN_BACKDROP_PRESETS[0];

  if (backdropId === 'custom' && trimmedUrl) {
    return {
      id: 'custom',
      name: 'Custom Backdrop',
      baseColor: '#09090c',
      backgroundCss:
        'radial-gradient(ellipse 90% 80% at 50% 45%, rgba(12, 10, 14, 0.35) 0%, rgba(8, 7, 10, 0.78) 100%)',
      accentGlowCss: 'radial-gradient(circle at 50% 45%, rgba(217, 155, 67, 0.1), transparent 65%)',
      customImageUrl: trimmedUrl,
    };
  }

  const preset = SCREEN_BACKDROP_PRESETS.find((p) => p.id === backdropId) || fallback;
  return {
    id: preset.id,
    name: preset.name,
    baseColor: preset.baseColor,
    backgroundCss: preset.backgroundCss,
    accentGlowCss: preset.accentGlowCss,
  };
}

export interface TypewriterRevealResult {
  visibleText: string;
  revealedCount: number;
  totalLength: number;
  isComplete: boolean;
}

/**
 * Computes how many characters of NPC dialogue should be revealed at elapsedMs,
 * adding subtle natural pauses after sentence-ending punctuation so dialogue
 * feels spoken like a cinematic line.
 */
export function computeTypewriterReveal(
  text: string,
  elapsedMs: number,
  charsPerSec = 38
): TypewriterRevealResult {
  const safeText = text || '';
  const totalLength = safeText.length;
  if (totalLength === 0) {
    return { visibleText: '', revealedCount: 0, totalLength: 0, isComplete: true };
  }
  if (elapsedMs <= 0) {
    return { visibleText: '', revealedCount: 0, totalLength, isComplete: false };
  }

  const safeRate = Math.max(10, charsPerSec);
  const baseMsPerChar = 1000 / safeRate;
  let consumedMs = 0;
  let count = 0;

  for (let i = 0; i < totalLength; i++) {
    const ch = safeText[i];
    let stepMs = baseMsPerChar;
    if (ch === '.' || ch === '!' || ch === '?') {
      stepMs += baseMsPerChar * 4.5;
    } else if (ch === ',' || ch === ';' || ch === ':') {
      stepMs += baseMsPerChar * 2.2;
    } else if (ch === '—' || ch === '…') {
      stepMs += baseMsPerChar * 3;
    }

    consumedMs += stepMs;
    if (consumedMs <= elapsedMs) {
      count = i + 1;
    } else {
      break;
    }
  }

  // Always show at least the first character once elapsedMs >= baseMsPerChar * 0.5
  if (count === 0 && elapsedMs >= baseMsPerChar * 0.5) {
    count = 1;
  }

  const isComplete = count >= totalLength;
  return {
    visibleText: safeText.slice(0, count),
    revealedCount: count,
    totalLength,
    isComplete,
  };
}

export interface CutoutStripResult {
  modified: boolean;
  removedCount: number;
}

/**
 * Strips a solid uniform exterior background (such as the pure #000000 backdrop
 * baked into built-in character PNG portraits) via edge-connected flood fill.
 *
 * - Leaves already-transparent PNGs completely untouched.
 * - Never touches interior pixels (so black outlines, dark armor, or cloaks stay crisp).
 * - Applies a gentle 1-pixel edge anti-alias feather on directly adjacent pixels.
 */
export function stripUniformEdgeBackgroundPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 26
): CutoutStripResult {
  if (width <= 2 || height <= 2 || rgba.length < width * height * 4) {
    return { modified: false, removedCount: 0 };
  }

  const cornerCoords: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];

  // If any corner already has meaningful transparency, trust the PNG's existing alpha channel.
  for (const [cx, cy] of cornerCoords) {
    const alpha = rgba[(cy * width + cx) * 4 + 3];
    if (alpha < 230) {
      return { modified: false, removedCount: 0 };
    }
  }

  // Sample corners to determine whether the portrait sits on a uniform solid background.
  const cornerColors = cornerCoords.map(([cx, cy]) => {
    const idx = (cy * width + cx) * 4;
    return [rgba[idx], rgba[idx + 1], rgba[idx + 2]] as const;
  });

  const colorDist = (r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) =>
    Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);

  // Find the corner color shared by at least 2 corners (top-left/top-right on portraits).
  const maxCornerDist = tolerance * 2;
  let bgR = cornerColors[0][0];
  let bgG = cornerColors[0][1];
  let bgB = cornerColors[0][2];
  let bestMatches = 0;

  for (let i = 0; i < cornerColors.length; i++) {
    const [r, g, b] = cornerColors[i];
    let matches = 0;
    for (let j = 0; j < cornerColors.length; j++) {
      const [r2, g2, b2] = cornerColors[j];
      if (colorDist(r, g, b, r2, g2, b2) <= maxCornerDist) {
        matches++;
      }
    }
    if (matches > bestMatches) {
      bestMatches = matches;
      bgR = r;
      bgG = g;
      bgB = b;
    }
  }

  if (bestMatches < 2) {
    return { modified: false, removedCount: 0 };
  }

  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const removed = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const maxChannelDiff = tolerance;
  const maxSumDiff = tolerance * 2.4;

  const isBgPixel = (pixelIndex: number) => {
    const offset = pixelIndex * 4;
    const dr = Math.abs(rgba[offset] - bgR);
    const dg = Math.abs(rgba[offset + 1] - bgG);
    const db = Math.abs(rgba[offset + 2] - bgB);
    return dr <= maxChannelDiff && dg <= maxChannelDiff && db <= maxChannelDiff && dr + dg + db <= maxSumDiff;
  };

  const enqueueIfBg = (x: number, y: number) => {
    const pIdx = y * width + x;
    if (visited[pIdx]) return;
    visited[pIdx] = 1;
    if (isBgPixel(pIdx)) {
      queue[tail++] = pIdx;
    }
  };

  // Seed flood-fill strictly along the outer border of the image.
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  let removedCount = 0;
  while (head < tail) {
    const pIdx = queue[head++];
    removed[pIdx] = 1;
    rgba[pIdx * 4 + 3] = 0;
    removedCount++;

    const x = pIdx % width;
    const y = (pIdx - x) / width;

    if (x > 0) enqueueIfBg(x - 1, y);
    if (x < width - 1) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y < height - 1) enqueueIfBg(x, y + 1);
  }

  // If almost nothing was removed (< 1.5% of image), treat as non-cutout and leave untouched.
  if (removedCount === 0) {
    return { modified: false, removedCount: 0 };
  }

  // Soft 1-pixel fringe feathering on opaque pixels directly touching removed background
  // that are still close to the background color (eliminates dark jagged halo on black-baked PNGs).
  const featherLimit = tolerance * 4.2;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pIdx = y * width + x;
      if (removed[pIdx]) continue;
      if (
        removed[pIdx - 1] ||
        removed[pIdx + 1] ||
        removed[pIdx - width] ||
        removed[pIdx + width]
      ) {
        const offset = pIdx * 4;
        const dist = colorDist(rgba[offset], rgba[offset + 1], rgba[offset + 2], bgR, bgG, bgB);
        if (dist <= featherLimit) {
          const factor = Math.max(0, Math.min(1, (dist - maxSumDiff * 0.6) / (featherLimit - maxSumDiff * 0.6)));
          rgba[offset + 3] = Math.round(rgba[offset + 3] * factor);
        }
      }
    }
  }

  return { modified: true, removedCount };
}
