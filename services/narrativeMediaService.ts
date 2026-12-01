import {
  CustomBackgroundAsset,
  NarrativeMediaAttachment,
  NarrativeMediaKind,
  NarrativeMediaLayout,
} from '../types';
import { BACKGROUND_TEMPLATE_LIST } from '../static/backgroundData';

export const MAX_UPLOADED_IMAGE_BYTES = 2.5 * 1024 * 1024; // 2.5 MB
export const MAX_UPLOADED_VIDEO_BYTES = 4.5 * 1024 * 1024; // 4.5 MB (fits cleanly in browser storage)

export interface QuickMediaPreset {
  id: string;
  label: string;
  group: 'Realm Art' | 'Biome Scenes' | 'Custom Photos';
  kind: NarrativeMediaKind;
  url: string;
}

const BUILTIN_REALM_PHOTO_PRESETS: QuickMediaPreset[] = [
  {
    id: 'preset_realm_backdrop',
    label: 'Frontier Crossroads',
    group: 'Realm Art',
    kind: 'IMAGE',
    url: '/assets/images/lowres_bg_realm.png',
  },
  {
    id: 'preset_sun_shrine',
    label: 'Shrine of the Sun-Crown',
    group: 'Realm Art',
    kind: 'IMAGE',
    url: '/assets/images/lowres_landmark_shrine.png',
  },
  {
    id: 'preset_merchant_eldric',
    label: 'Merchant Eldric by Lanternlight',
    group: 'Realm Art',
    kind: 'IMAGE',
    url: '/assets/images/lowres_npc_eldric.png',
  },
  {
    id: 'preset_alchemist_elara',
    label: 'Alchemist Elara',
    group: 'Realm Art',
    kind: 'IMAGE',
    url: '/assets/images/lowres_npc_elara.png',
  },
  {
    id: 'preset_hero_valerius',
    label: 'Iron Vanguard Knight',
    group: 'Realm Art',
    kind: 'IMAGE',
    url: '/assets/images/lowres_hero_knight.png',
  },
  {
    id: 'preset_dire_wolf',
    label: 'Dire Wolf in the Woods',
    group: 'Realm Art',
    kind: 'IMAGE',
    url: '/assets/images/lowres_mob_wolf.png',
  },
  {
    id: 'preset_bandit_cutthroat',
    label: 'Bandit Cutthroat Ambush',
    group: 'Realm Art',
    kind: 'IMAGE',
    url: '/assets/images/lowres_mob_bandit.png',
  },
];

const VIDEO_EXT_PATTERN = /\.(mp4|webm|mov|ogv|ogg|m4v)(\?.*|#.*)?$/i;

/**
 * Infers whether a media reference (URL, data URI, or MIME type) represents a VIDEO or IMAGE.
 */
export function inferNarrativeMediaKind(
  urlOrMime?: string | null,
  explicitMime?: string | null
): NarrativeMediaKind {
  const mime = (explicitMime || '').toLowerCase().trim();
  if (mime.startsWith('video/')) return 'VIDEO';
  if (mime.startsWith('image/')) return 'IMAGE';

  const raw = (urlOrMime || '').trim();
  const lower = raw.toLowerCase();
  if (lower.startsWith('data:video/')) return 'VIDEO';
  if (lower.startsWith('data:image/')) return 'IMAGE';
  if (VIDEO_EXT_PATTERN.test(lower)) return 'VIDEO';
  return 'IMAGE';
}

/**
 * Normalizes and validates an optional media attachment for a cinematic beat or director step.
 * Returns undefined when no usable URL is present.
 */
export function normalizeNarrativeMedia(
  raw?: Partial<NarrativeMediaAttachment> | null
): NarrativeMediaAttachment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const url = typeof raw.url === 'string' ? raw.url.trim() : '';
  if (!url) return undefined;

  // Reject unsafe javascript: URIs
  if (/^javascript:/i.test(url)) return undefined;

  const kind: NarrativeMediaKind =
    raw.kind === 'VIDEO' || raw.kind === 'IMAGE'
      ? raw.kind
      : inferNarrativeMediaKind(url);

  const layout: NarrativeMediaLayout =
    raw.layout === 'BACKDROP' ? 'BACKDROP' : 'FRAMED';

  const caption =
    typeof raw.caption === 'string' && raw.caption.trim()
      ? raw.caption.trim()
      : undefined;

  if (kind === 'VIDEO') {
    return {
      kind: 'VIDEO',
      url,
      layout,
      ...(caption ? { caption } : {}),
      loop: raw.loop !== false,
      muted: raw.muted !== false,
    };
  }

  return {
    kind: 'IMAGE',
    url,
    layout,
    ...(caption ? { caption } : {}),
  };
}

/**
 * Validates an uploaded image or video file before reading it into browser storage.
 */
export function validateUploadedMediaFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: boolean; kind?: NarrativeMediaKind; error?: string } {
  const kind = inferNarrativeMediaKind(file.name, file.type);
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);
  const isVideo = file.type.startsWith('video/') || VIDEO_EXT_PATTERN.test(file.name);

  if (!isImage && !isVideo) {
    return {
      ok: false,
      error: 'Please select a photo (JPG, PNG, WebP, GIF) or video (MP4, WebM, MOV).',
    };
  }

  if (kind === 'VIDEO' && file.size > MAX_UPLOADED_VIDEO_BYTES) {
    return {
      ok: false,
      error:
        'Uploaded video files must be under 4.5 MB to save locally. For longer HD videos, paste a direct .mp4 or .webm URL instead.',
    };
  }

  if (kind === 'IMAGE' && file.size > MAX_UPLOADED_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Uploaded photos must be under 2.5 MB.',
    };
  }

  return { ok: true, kind };
}

/**
 * Builds the 1-click quick-pick photo library for Cinematics & Director editors,
 * combining built-in realm illustrations, biome paintings, and custom uploaded photos.
 */
export function getQuickMediaPresets(
  customBackgrounds: CustomBackgroundAsset[] = []
): QuickMediaPreset[] {
  const biomePresets: QuickMediaPreset[] = BACKGROUND_TEMPLATE_LIST.map((tpl) => ({
    id: `preset_biome_${tpl.id}`,
    label: tpl.name,
    group: 'Biome Scenes',
    kind: 'IMAGE',
    url: tpl.imageUrl,
  }));

  const customPresets: QuickMediaPreset[] = (customBackgrounds || [])
    .filter((bg) => bg && bg.dataUrl)
    .map((bg) => ({
      id: `preset_custom_${bg.id}`,
      label: bg.name || 'Custom Photo',
      group: 'Custom Photos',
      kind: 'IMAGE',
      url: bg.dataUrl,
    }));

  return [...BUILTIN_REALM_PHOTO_PRESETS, ...biomePresets, ...customPresets];
}
