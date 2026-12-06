import JSZip from 'jszip';
import {
  CustomAudioAsset,
  CustomAudioCategory,
  CustomBackgroundAsset,
  StoryPackAssetEntry,
  StoryPackAssetKind,
  StoryPackAssetSummary,
  StoryPackManifest,
} from '../types';
import { ModStorageData, modService } from './modService';
import { assetService } from './assetService';
import { resolvePackAssetTheme } from './gothamAssetPack';
import {
  ALL_BUILTIN_SOUND_DESCRIPTORS,
  bytesToDataUrl,
  dataUrlToBytes,
  synthesizeBuiltInSoundWav,
} from './wavSynthService';
import {
  BuildStoryPackOptions,
  STORY_PACK_FORMAT,
  STORY_PACK_SCHEMA_VERSION,
  StoryPackFileV3,
  StoryPackInspectionResult,
  buildStoryBundleZipFilename,
  buildStoryPackFile,
  countDesignedEntities,
  inspectStoryPackJson,
  sanitizeDesignedData,
  slugifyPackName,
  summarizeAssetEntries,
} from './storyPackService';

export interface AssetCollectionOptions {
  includeBuiltinPhotos?: boolean;
  includeBuiltinSounds?: boolean;
  manifest?: StoryPackManifest | null;
}

export interface CollectedAssetsResult {
  entries: StoryPackAssetEntry[];
  summary: StoryPackAssetSummary;
}

export type AssetBinaryFetcher = (
  url: string
) => Promise<{ bytes: Uint8Array; mimeType: string } | null>;

export interface BuildStoryBundleZipOptions extends BuildStoryPackOptions {
  includeBuiltinPhotos?: boolean;
  includeBuiltinSounds?: boolean;
  fetchAssetBinary?: AssetBinaryFetcher;
}

export interface BuiltStoryBundleZip {
  zipBytes: Uint8Array;
  filename: string;
  manifest: StoryPackManifest;
  assetSummary: StoryPackAssetSummary;
  entries: StoryPackAssetEntry[];
  fileCount: number;
}

const clone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

function extensionForMime(mimeType: string, fallback = 'bin'): string {
  const clean = (mimeType || '').toLowerCase().split(';')[0].trim();
  if (clean === 'image/jpeg' || clean === 'image/jpg') return 'jpg';
  if (clean === 'image/png') return 'png';
  if (clean === 'image/webp') return 'webp';
  if (clean === 'image/gif') return 'gif';
  if (clean === 'image/svg+xml') return 'svg';
  if (clean === 'audio/wav' || clean === 'audio/x-wav') return 'wav';
  if (clean === 'audio/mpeg' || clean === 'audio/mp3') return 'mp3';
  if (clean === 'audio/ogg') return 'ogg';
  if (clean === 'audio/webm') return 'webm';
  if (clean === 'audio/mp4' || clean === 'audio/m4a' || clean === 'audio/aac') return 'm4a';
  if (clean === 'video/mp4') return 'mp4';
  if (clean === 'video/webm') return 'webm';
  if (clean === 'video/quicktime') return 'mov';
  if (clean === 'video/ogg') return 'ogv';
  return fallback;
}

function mimeForExtension(path: string): string {
  const ext = (path.split('.').pop() || '').toLowerCase();
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'svg':
      return 'image/svg+xml';
    case 'wav':
      return 'audio/wav';
    case 'mp3':
      return 'audio/mpeg';
    case 'ogg':
      return 'audio/ogg';
    case 'webm':
      return path.toLowerCase().includes('/videos/') ? 'video/webm' : 'audio/webm';
    case 'mp4':
    case 'm4v':
      return 'video/mp4';
    case 'mov':
      return 'video/quicktime';
    case 'ogv':
      return 'video/ogg';
    case 'm4a':
    case 'aac':
      return 'audio/mp4';
    default:
      return 'application/octet-stream';
  }
}

function folderForKind(kind: StoryPackAssetKind): string {
  switch (kind) {
    case 'portrait':
      return 'assets/images/portraits';
    case 'background':
      return 'assets/images/backgrounds';
    case 'map':
      return 'assets/images/maps';
    case 'illustration':
      return 'assets/images/illustrations';
    case 'video':
      return 'assets/videos';
    case 'sfx':
      return 'assets/sounds/sfx';
    case 'ambient':
      return 'assets/sounds/ambient';
    case 'music':
      return 'assets/sounds/music';
    case 'voice':
      return 'assets/sounds/voice';
  }
}

function inferImageMime(ref: string): string {
  if (ref.startsWith('data:')) {
    const semi = ref.indexOf(';');
    const comma = ref.indexOf(',');
    const end = semi >= 0 && semi < comma ? semi : comma;
    return end > 5 ? ref.slice(5, end) : 'image/png';
  }
  return mimeForExtension(ref);
}

function estimateDataUrlBytes(dataUrl?: string): number | undefined {
  if (!dataUrl || !dataUrl.startsWith('data:')) return undefined;
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return undefined;
  const body = dataUrl.slice(comma + 1);
  if (dataUrl.slice(0, comma).includes(';base64')) {
    return Math.floor((body.length * 3) / 4);
  }
  return body.length;
}

/**
 * Scans designed world data and catalogs every photo (portraits, backgrounds, map, illustrations)
 * and sound (custom audio uploads + built-in synthesized SFX/ambient cues) for extraction.
 */
export function collectStoryAssets(
  data: ModStorageData,
  options: AssetCollectionOptions = {}
): CollectedAssetsResult {
  const effectiveManifest = options.manifest ?? data.activeStoryPack ?? null;
  const previousPackTheme = assetService.getPackAssetTheme();
  const targetPackTheme = resolvePackAssetTheme(effectiveManifest);
  assetService.setPackAssetTheme(targetPackTheme);
  try {
  const includeBuiltinPhotos = options.includeBuiltinPhotos ?? true;
  const includeBuiltinSounds = options.includeBuiltinSounds ?? true;

  const entries: StoryPackAssetEntry[] = [];
  const usedPaths = new Set<string>();
  const sourceKeyToEntry = new Map<string, StoryPackAssetEntry>();

  const allocatePath = (kind: StoryPackAssetKind, baseSlug: string, mimeType: string): string => {
    const folder = folderForKind(kind);
    const ext = extensionForMime(mimeType, kind === 'sfx' || kind === 'ambient' ? 'wav' : 'jpg');
    const cleanBase = slugifyPackName(baseSlug);
    let candidate = `${folder}/${cleanBase}.${ext}`;
    let suffix = 2;
    while (usedPaths.has(candidate)) {
      candidate = `${folder}/${cleanBase}-${suffix}.${ext}`;
      suffix++;
    }
    usedPaths.add(candidate);
    return candidate;
  };

  const registerImage = (params: {
    idHint: string;
    label: string;
    kind: 'portrait' | 'background' | 'map' | 'illustration';
    sourceUrl: string;
    origin: 'builtin' | 'custom';
    slotKey?: string;
  }): StoryPackAssetEntry | null => {
    const url = (params.sourceUrl || '').trim();
    if (!url) return null;
    if (params.origin === 'builtin' && !includeBuiltinPhotos) return null;

    const dedupeKey = `${params.kind}:${url}`;
    const existing = sourceKeyToEntry.get(dedupeKey);
    if (existing) return existing;

    const mimeType = inferImageMime(url);
    const path = allocatePath(params.kind, params.idHint || params.label, mimeType);
    const entry: StoryPackAssetEntry = {
      id: `asset_${slugifyPackName(params.idHint || params.label)}_${entries.length + 1}`,
      path,
      kind: params.kind,
      mimeType,
      label: params.label,
      origin: params.origin,
      ...(params.slotKey ? { slotKey: params.slotKey } : {}),
      sourceUrl: url,
      ...(url.startsWith('data:') ? { sizeBytes: estimateDataUrlBytes(url) } : {}),
    };
    entries.push(entry);
    sourceKeyToEntry.set(dedupeKey, entry);
    return entry;
  };

  const registerVideo = (params: {
    idHint: string;
    label: string;
    sourceUrl: string;
    origin: 'builtin' | 'custom';
  }): StoryPackAssetEntry | null => {
    const url = (params.sourceUrl || '').trim();
    if (!url) return null;
    // Only extract data:video/ or local /assets/ videos; leave remote external URLs intact
    if (!url.startsWith('data:') && !url.startsWith('/')) return null;

    const dedupeKey = `video:${url}`;
    const existing = sourceKeyToEntry.get(dedupeKey);
    if (existing) return existing;

    const mimeType = url.startsWith('data:') ? inferImageMime(url) : mimeForExtension(url);
    const resolvedMime = mimeType.startsWith('video/') ? mimeType : 'video/mp4';
    const path = allocatePath('video', params.idHint || params.label, resolvedMime);
    const entry: StoryPackAssetEntry = {
      id: `asset_video_${slugifyPackName(params.idHint || params.label)}_${entries.length + 1}`,
      path,
      kind: 'video',
      mimeType: resolvedMime,
      label: params.label,
      origin: params.origin,
      sourceUrl: url,
      ...(url.startsWith('data:') ? { sizeBytes: estimateDataUrlBytes(url) } : {}),
    };
    entries.push(entry);
    sourceKeyToEntry.set(dedupeKey, entry);
    return entry;
  };

  // 1. Custom Backgrounds (always included as custom photos)
  const customBgById = new Map<string, CustomBackgroundAsset>();
  if (Array.isArray(data.customBackgrounds)) {
    data.customBackgrounds.forEach((bg) => {
      if (!bg?.dataUrl) return;
      customBgById.set(bg.id, bg);
      registerImage({
        idHint: bg.name || bg.id,
        label: bg.name || 'Custom Background',
        kind: 'background',
        sourceUrl: bg.dataUrl,
        origin: 'custom',
        slotKey: bg.id,
      });
    });
  }

  // 2. World Map Image (custom or default realm backdrop)
  if (data.customMapImage) {
    registerImage({
      idHint: 'world-map-custom',
      label: 'Custom World Map',
      kind: 'map',
      sourceUrl: data.customMapImage,
      origin: 'custom',
      slotKey: 'world_map',
    });
  } else if (includeBuiltinPhotos) {
    registerImage({
      idHint:
        targetPackTheme === 'gotham'
          ? 'gotham-world-map'
          : targetPackTheme === 'mario'
            ? 'mario-world-map'
            : 'realm-world-map',
      label:
        targetPackTheme === 'gotham'
          ? 'Gotham City Skyline Map'
          : targetPackTheme === 'mario'
            ? 'Mushroom Kingdom World Map'
            : 'Realm World Map',
      kind: 'map',
      sourceUrl: assetService.getWorldMapUrlForPack(effectiveManifest),
      origin: 'builtin',
      slotKey: 'world_map',
    });
  }

  // 3. Location Backgrounds
  if (data.worldNodes) {
    Object.values(data.worldNodes).forEach((node) => {
      const ref = (node.backgroundImage || '').trim();
      if (ref.startsWith('data:')) {
        registerImage({
          idHint: `loc-${node.id}`,
          label: `${node.name} Backdrop`,
          kind: 'background',
          sourceUrl: ref,
          origin: 'custom',
          slotKey: node.id,
        });
      } else if ((!ref || !customBgById.has(ref)) && includeBuiltinPhotos) {
        const resolved = assetService.resolveStageBackground(
          ref,
          `${node.name} ${node.type}`,
          data.customBackgrounds || [],
          node.environmentTheme
        );
        if (resolved.imageUrl) {
          registerImage({
            idHint: `biome-${resolved.themeId || node.id}`,
            label: `${resolved.label || node.name} Backdrop`,
            kind: 'background',
            sourceUrl: resolved.imageUrl,
            origin: resolved.mode === 'custom' ? 'custom' : 'builtin',
            slotKey: resolved.themeId,
          });
        }
      }
    });
  }

  // 4. Portraits (NPCs, Heroes & Mobs)
  const inspectAgentPortrait = (agent: { id: string; name: string; icon?: string }) => {
    const rawAvatar = (agent.icon || '').trim();
    if (!rawAvatar) return;
    if (rawAvatar.startsWith('data:')) {
      registerImage({
        idHint: `portrait-${agent.id}`,
        label: `${agent.name} Portrait`,
        kind: 'portrait',
        sourceUrl: rawAvatar,
        origin: 'custom',
        slotKey: agent.id,
      });
    } else if (includeBuiltinPhotos) {
      const resolvedUrl = assetService.getAvatarUrl(rawAvatar, agent.name);
      if (resolvedUrl && !resolvedUrl.startsWith('data:image/svg+xml')) {
        const fileBase = resolvedUrl.split('/').pop()?.replace(/\.[^.]+$/, '') || agent.id;
        registerImage({
          idHint: fileBase,
          label: `${agent.name} Portrait`,
          kind: 'portrait',
          sourceUrl: resolvedUrl,
          origin: 'builtin',
          slotKey: rawAvatar,
        });
      }
    }
  };

  if (Array.isArray(data.agents)) {
    data.agents.forEach((a) => {
      if (a && a.id !== 'player') inspectAgentPortrait(a);
    });
  }
  if (data.mobs) {
    Object.values(data.mobs).forEach((m) => {
      if (m) inspectAgentPortrait(m);
    });
  }

  // 5. Narrative Backgrounds, Beat Portraits & Director Step Media
  if (Array.isArray(data.narratives)) {
    data.narratives.forEach((scene) => {
      if (scene.backgroundImage) {
        if (scene.backgroundImage.startsWith('data:')) {
          registerImage({
            idHint: `narrative-${scene.id}`,
            label: `${scene.title} Backdrop`,
            kind: 'background',
            sourceUrl: scene.backgroundImage,
            origin: 'custom',
          });
        } else if (includeBuiltinPhotos && !customBgById.has(scene.backgroundImage)) {
          const resolved = assetService.resolveStageBackground(
            scene.backgroundImage,
            scene.title,
            data.customBackgrounds || []
          );
          if (resolved.imageUrl) {
            registerImage({
              idHint: `biome-${resolved.themeId}`,
              label: `${resolved.label} Backdrop`,
              kind: 'background',
              sourceUrl: resolved.imageUrl,
              origin: resolved.mode === 'custom' ? 'custom' : 'builtin',
            });
          }
        }
      }
      if (Array.isArray(scene.beats)) {
        scene.beats.forEach((beat, bIdx) => {
          if (beat.backgroundImage?.startsWith('data:')) {
            registerImage({
              idHint: `narrative-${scene.id}-beat-${bIdx + 1}`,
              label: `${scene.title} Frame ${bIdx + 1}`,
              kind: 'background',
              sourceUrl: beat.backgroundImage,
              origin: 'custom',
            });
          }
          if (beat.portrait) {
            const isCustom = beat.portrait.startsWith('data:');
            const resolved = isCustom ? beat.portrait : assetService.getAvatarUrl(beat.portrait);
            if (resolved && !resolved.startsWith('data:image/svg+xml')) {
              registerImage({
                idHint: `portrait-${scene.id}-${bIdx + 1}`,
                label: `${beat.speaker || beat.heading || scene.title} Portrait`,
                kind: 'portrait',
                sourceUrl: resolved,
                origin: isCustom ? 'custom' : 'builtin',
                slotKey: isCustom ? undefined : beat.portrait,
              });
            }
          }
          if (beat.media?.url) {
            const isCustom = beat.media.url.startsWith('data:');
            if (beat.media.kind === 'VIDEO') {
              registerVideo({
                idHint: `cinematic-video-${scene.id}-${bIdx + 1}`,
                label: `${scene.title} · Beat ${bIdx + 1} Video`,
                sourceUrl: beat.media.url,
                origin: isCustom ? 'custom' : 'builtin',
              });
            } else if (isCustom || (includeBuiltinPhotos && beat.media.url.startsWith('/'))) {
              registerImage({
                idHint: `cinematic-photo-${scene.id}-${bIdx + 1}`,
                label: `${scene.title} · Beat ${bIdx + 1} Photo`,
                kind: 'illustration',
                sourceUrl: beat.media.url,
                origin: isCustom ? 'custom' : 'builtin',
              });
            }
          }
        });
      }
      if (Array.isArray(scene.directorSteps)) {
        scene.directorSteps.forEach((st, sIdx) => {
          if (st.backgroundImage?.startsWith('data:')) {
            registerImage({
              idHint: `director-${scene.id}-step-${sIdx + 1}`,
              label: `${scene.title} Cue ${sIdx + 1}`,
              kind: 'background',
              sourceUrl: st.backgroundImage,
              origin: 'custom',
            });
          }
          if (st.portrait?.startsWith('data:')) {
            registerImage({
              idHint: `director-portrait-${scene.id}-${sIdx + 1}`,
              label: `${st.speaker || scene.title} Portrait`,
              kind: 'portrait',
              sourceUrl: st.portrait,
              origin: 'custom',
            });
          }
          if (st.media?.url) {
            const isCustom = st.media.url.startsWith('data:');
            if (st.media.kind === 'VIDEO') {
              registerVideo({
                idHint: `director-video-${scene.id}-${sIdx + 1}`,
                label: `${scene.title} · Cue ${sIdx + 1} Video`,
                sourceUrl: st.media.url,
                origin: isCustom ? 'custom' : 'builtin',
              });
            } else if (isCustom || (includeBuiltinPhotos && st.media.url.startsWith('/'))) {
              registerImage({
                idHint: `director-photo-${scene.id}-${sIdx + 1}`,
                label: `${scene.title} · Cue ${sIdx + 1} Photo`,
                kind: 'illustration',
                sourceUrl: st.media.url,
                origin: isCustom ? 'custom' : 'builtin',
              });
            }
          }
        });
      }
    });
  }

  // 6. Custom Item Icons & Lore Drawings
  if (Array.isArray(data.items)) {
    data.items.forEach((item) => {
      if (item.icon?.startsWith('data:')) {
        registerImage({
          idHint: `item-${item.id}`,
          label: `${item.name} Icon`,
          kind: 'illustration',
          sourceUrl: item.icon,
          origin: 'custom',
          slotKey: item.id,
        });
      }
      if (item.loreImage) {
        const isCustom = item.loreImage.startsWith('data:');
        const resolved = isCustom
          ? item.loreImage
          : assetService.getLoreImageUrl(item.loreImage);
        if (resolved) {
          registerImage({
            idHint: `lore-${item.id}`,
            label: `${item.name} Drawing`,
            kind: 'illustration',
            sourceUrl: resolved,
            origin: isCustom ? 'custom' : 'builtin',
            slotKey: isCustom ? undefined : item.loreImage,
          });
        }
      }
    });
  }

  // 7. Custom Audio Assets (always included)
  const overriddenSoundSlots = new Set<string>();
  if (Array.isArray(data.customAudioAssets)) {
    data.customAudioAssets.forEach((audio) => {
      if (!audio?.dataUrl) return;
      const kind: StoryPackAssetKind =
        audio.category === 'AMBIENT'
          ? 'ambient'
          : audio.category === 'MUSIC'
          ? 'music'
          : audio.category === 'VOICE'
          ? 'voice'
          : 'sfx';
      const mimeType = audio.mimeType || 'audio/mpeg';
      const path = allocatePath(kind, audio.name || audio.id, mimeType);
      if (audio.slotKey) {
        overriddenSoundSlots.add(audio.slotKey.toLowerCase().trim());
      }
      entries.push({
        id: audio.id,
        path,
        kind,
        mimeType,
        label: audio.name || 'Custom Sound',
        origin: 'custom',
        ...(audio.slotKey ? { slotKey: audio.slotKey } : {}),
        sourceUrl: audio.dataUrl,
        sizeBytes: audio.sizeBytes ?? estimateDataUrlBytes(audio.dataUrl),
      });
    });
  }

  // 8. Built-in Synthesized Sounds (extracted as real .wav files)
  if (includeBuiltinSounds) {
    ALL_BUILTIN_SOUND_DESCRIPTORS.forEach((desc) => {
      const path = allocatePath(desc.kind, desc.key, 'audio/wav');
      entries.push({
        id: `sound_builtin_${desc.key}`,
        path,
        kind: desc.kind,
        mimeType: 'audio/wav',
        label: overriddenSoundSlots.has(desc.key)
          ? `${desc.label} (Default Backup)`
          : desc.label,
        origin: 'builtin',
        slotKey: desc.key,
        sourceUrl: `synth://${desc.key}`,
      });
    });
  }

  return {
    entries,
    summary: summarizeAssetEntries(entries),
  };
  } finally {
    assetService.setPackAssetTheme(previousPackTheme);
  }
}

async function defaultBrowserFetchBinary(
  url: string
): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const contentType = res.headers.get('content-type') || mimeForExtension(url);
    return {
      bytes: new Uint8Array(buf),
      mimeType: contentType.split(';')[0].trim(),
    };
  } catch {
    return null;
  }
}

async function resolveAssetEntryBinary(
  entry: StoryPackAssetEntry,
  fetcher: AssetBinaryFetcher
): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  const src = entry.sourceUrl || entry.dataUrl || '';
  if (!src) return null;

  if (src.startsWith('synth://')) {
    const key = src.slice('synth://'.length);
    const wav = synthesizeBuiltInSoundWav(key);
    return { bytes: wav.bytes, mimeType: wav.mimeType };
  }

  if (src.startsWith('data:')) {
    return dataUrlToBytes(src);
  }

  return fetcher(src);
}

/**
 * Rewrites inline data: URIs inside a StoryPack's designed data to portable relative bundle paths
 * (`assets/images/...`, `assets/sounds/...`) so story.json remains clean and inspectable.
 */
function rewriteInlineDataRefsToBundlePaths(
  data: ModStorageData,
  entries: StoryPackAssetEntry[]
): ModStorageData {
  const dataUrlToPath = new Map<string, string>();
  entries.forEach((e) => {
    if (e.origin === 'custom' && e.sourceUrl && e.sourceUrl.startsWith('data:')) {
      dataUrlToPath.set(e.sourceUrl, e.path);
    }
  });
  if (dataUrlToPath.size === 0) return clone(data);

  const rewrite = (val?: string): string | undefined => {
    if (!val) return val;
    return dataUrlToPath.get(val) ?? val;
  };

  const out = clone(data);
  if (out.customMapImage) out.customMapImage = rewrite(out.customMapImage);
  if (Array.isArray(out.customBackgrounds)) {
    out.customBackgrounds = out.customBackgrounds.map((bg) => ({
      ...bg,
      dataUrl: rewrite(bg.dataUrl) || bg.dataUrl,
    }));
  }
  if (Array.isArray(out.customAudioAssets)) {
    out.customAudioAssets = out.customAudioAssets.map((a) => ({
      ...a,
      dataUrl: rewrite(a.dataUrl) || a.dataUrl,
    }));
  }
  if (Array.isArray(out.agents)) {
    out.agents = out.agents.map((a) => ({
      ...a,
      icon: rewrite(a.icon) || a.icon,
    }));
  }
  if (out.mobs) {
    Object.values(out.mobs).forEach((m) => {
      if (m?.icon) m.icon = rewrite(m.icon) || m.icon;
    });
  }
  if (out.worldNodes) {
    Object.values(out.worldNodes).forEach((n) => {
      if (n?.backgroundImage) n.backgroundImage = rewrite(n.backgroundImage) || n.backgroundImage;
    });
  }
  if (Array.isArray(out.narratives)) {
    out.narratives = out.narratives.map((s) => ({
      ...s,
      backgroundImage: rewrite(s.backgroundImage),
      beats: Array.isArray(s.beats)
        ? s.beats.map((b) => ({
            ...b,
            backgroundImage: rewrite(b.backgroundImage),
            portrait: rewrite(b.portrait),
            ...(b.media
              ? {
                  media: {
                    ...b.media,
                    url: rewrite(b.media.url) || b.media.url,
                  },
                }
              : {}),
          }))
        : s.beats,
      directorSteps: Array.isArray(s.directorSteps)
        ? s.directorSteps.map((st) => ({
            ...st,
            backgroundImage: rewrite(st.backgroundImage),
            portrait: rewrite(st.portrait),
            ...(st.media
              ? {
                  media: {
                    ...st.media,
                    url: rewrite(st.media.url) || st.media.url,
                  },
                }
              : {}),
          }))
        : s.directorSteps,
    }));
  }
  if (Array.isArray(out.items)) {
    out.items = out.items.map((item) => ({
      ...item,
      icon: rewrite(item.icon) || item.icon,
      loreImage: rewrite(item.loreImage),
    }));
  }

  return out;
}

/**
 * Extracts and packages the Story Pack JSON alongside real photo and sound files into a portable .zip bundle.
 */
export async function buildStoryBundleZip(
  options: BuildStoryBundleZipOptions
): Promise<BuiltStoryBundleZip> {
  const fetcher = options.fetchAssetBinary ?? defaultBrowserFetchBinary;
  const basePack = buildStoryPackFile(options);
  const collected = collectStoryAssets(basePack.data, {
    includeBuiltinPhotos: options.includeBuiltinPhotos ?? true,
    includeBuiltinSounds: options.includeBuiltinSounds ?? true,
    manifest: basePack.manifest,
  });

  const zip = new JSZip();
  const bundledEntries: StoryPackAssetEntry[] = [];

  for (const entry of collected.entries) {
    const resolved = await resolveAssetEntryBinary(entry, fetcher);
    if (!resolved) continue;

    zip.file(entry.path, resolved.bytes, { binary: true });
    bundledEntries.push({
      id: entry.id,
      path: entry.path,
      kind: entry.kind,
      mimeType: resolved.mimeType || entry.mimeType,
      label: entry.label,
      origin: entry.origin,
      ...(entry.slotKey ? { slotKey: entry.slotKey } : {}),
      sizeBytes: resolved.bytes.byteLength,
    });
  }

  const assetSummary = summarizeAssetEntries(bundledEntries);
  const cleanData = rewriteInlineDataRefsToBundlePaths(basePack.data, collected.entries);
  const manifest: StoryPackManifest = {
    ...basePack.manifest,
    includesAssets: bundledEntries.length > 0,
    photosCount: assetSummary.photos,
    soundsCount: assetSummary.sounds,
    ...(assetSummary.videos ? { videosCount: assetSummary.videos } : {}),
    assetsCount: assetSummary.totalAssets,
  };

  const storyFile: StoryPackFileV3 = {
    format: STORY_PACK_FORMAT,
    schemaVersion: STORY_PACK_SCHEMA_VERSION,
    manifest,
    data: cleanData,
    assets: bundledEntries,
  };

  const entityCounts = countDesignedEntities(basePack.data);
  const hubManifest = {
    format: STORY_PACK_FORMAT,
    schemaVersion: STORY_PACK_SCHEMA_VERSION,
    manifest,
    counts: entityCounts,
    assets: assetSummary,
    entryFile: 'story.json',
  };

  const readmeLines = [
    `${manifest.name} (v${manifest.version})`,
    `Author: ${manifest.author}`,
    `Mode: ${manifest.mode === 'COMPLETE_STORY' ? 'Complete Story World' : 'Editor Patch'}`,
    `Exported: ${manifest.exportedAt}`,
    '',
    manifest.description,
    '',
    `Designed Entities: ${entityCounts.total} (${entityCounts.locations} locations, ${entityCounts.quests} quests, ${entityCounts.narratives} narratives, ${entityCounts.agents} NPCs/cards, ${entityCounts.items} items)`,
    `Extracted Assets: ${assetSummary.totalAssets} (${assetSummary.photos} photos & art, ${assetSummary.sounds} sounds & audio)`,
    '',
    'How to Import:',
    'Open Story Packs -> Import Story inside Dungeon Agent and select this .zip file directly.',
    '',
    'Bundled Asset Files:',
    ...bundledEntries.map((a) => `  - ${a.path} (${a.label})`),
  ];

  zip.file('story.json', JSON.stringify(storyFile, null, 2));
  zip.file('manifest.json', JSON.stringify(hubManifest, null, 2));
  zip.file('README.txt', readmeLines.join('\n'));

  const zipBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    zipBytes,
    filename: buildStoryBundleZipFilename(manifest.name),
    manifest,
    assetSummary,
    entries: bundledEntries,
    fileCount: bundledEntries.length + 3,
  };
}

/**
 * Builds a single self-contained Story Pack JSON with extracted photos & sounds embedded as data URIs.
 */
export async function buildStoryPackJsonWithEmbeddedAssets(
  options: BuildStoryBundleZipOptions
): Promise<{
  pack: StoryPackFileV3;
  json: string;
  assetSummary: StoryPackAssetSummary;
}> {
  const fetcher = options.fetchAssetBinary ?? defaultBrowserFetchBinary;
  const basePack = buildStoryPackFile(options);
  const collected = collectStoryAssets(basePack.data, {
    includeBuiltinPhotos: options.includeBuiltinPhotos ?? false,
    includeBuiltinSounds: options.includeBuiltinSounds ?? false,
    manifest: basePack.manifest,
  });

  const embeddedEntries: StoryPackAssetEntry[] = [];
  for (const entry of collected.entries) {
    const resolved = await resolveAssetEntryBinary(entry, fetcher);
    if (!resolved) continue;
    const mime = resolved.mimeType || entry.mimeType;
    embeddedEntries.push({
      id: entry.id,
      path: entry.path,
      kind: entry.kind,
      mimeType: mime,
      label: entry.label,
      origin: entry.origin,
      ...(entry.slotKey ? { slotKey: entry.slotKey } : {}),
      sizeBytes: resolved.bytes.byteLength,
      dataUrl: bytesToDataUrl(resolved.bytes, mime),
    });
  }

  const assetSummary = summarizeAssetEntries(embeddedEntries);
  const manifest: StoryPackManifest = {
    ...basePack.manifest,
    includesAssets: embeddedEntries.length > 0,
    photosCount: assetSummary.photos,
    soundsCount: assetSummary.sounds,
    ...(assetSummary.videos ? { videosCount: assetSummary.videos } : {}),
    assetsCount: assetSummary.totalAssets,
  };

  const pack: StoryPackFileV3 = {
    format: STORY_PACK_FORMAT,
    schemaVersion: STORY_PACK_SCHEMA_VERSION,
    manifest,
    data: rewriteInlineDataRefsToBundlePaths(basePack.data, collected.entries),
    ...(embeddedEntries.length > 0 ? { assets: embeddedEntries } : {}),
  };

  return {
    pack,
    json: JSON.stringify(pack, null, 2),
    assetSummary,
  };
}

function categoryForSoundKind(kind: StoryPackAssetKind): CustomAudioCategory {
  if (kind === 'ambient') return 'AMBIENT';
  if (kind === 'music') return 'MUSIC';
  if (kind === 'voice') return 'VOICE';
  return 'SFX';
}

/**
 * Unpacks and validates a published .zip Story Bundle (`story.json` + `assets/**`),
 * rehydrating custom photos & sounds back into playable data URLs for preview and installation.
 */
export async function inspectStoryBundleZip(
  zipInput: ArrayBuffer | Uint8Array
): Promise<StoryPackInspectionResult> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(zipInput);
  } catch {
    return {
      ok: false,
      error: 'Unable to open archive — make sure this is a valid .zip Story Bundle.',
    };
  }

  // Locate story.json (either at root or inside a single top-level directory)
  const allFilePaths = Object.keys(zip.files).filter((p) => !zip.files[p].dir);
  const storyJsonPath =
    allFilePaths.find((p) => p === 'story.json' || p.endsWith('/story.json')) ||
    allFilePaths.find((p) => p.endsWith('.dungeonstory.json')) ||
    allFilePaths.find((p) => p.endsWith('.json') && !p.endsWith('manifest.json'));

  if (!storyJsonPath) {
    return {
      ok: false,
      error: 'This .zip archive does not contain a story.json file.',
    };
  }

  const rootPrefix = storyJsonPath.includes('/')
    ? storyJsonPath.slice(0, storyJsonPath.lastIndexOf('/') + 1)
    : '';

  const rawStoryJson = await zip.files[storyJsonPath].async('string');
  const baseInspect = inspectStoryPackJson(rawStoryJson);
  if (!baseInspect.ok || !baseInspect.data || !baseInspect.manifest) {
    return baseInspect;
  }

  // Read referenced assets from zip
  const declaredAssets = Array.isArray(baseInspect.assets) ? baseInspect.assets : [];
  const assetByRelPath = new Map<string, StoryPackAssetEntry>();
  declaredAssets.forEach((a) => {
    if (a?.path) assetByRelPath.set(a.path, { ...a });
  });

  // Also discover any standalone files placed in assets/images/** or assets/sounds/**
  for (const fullPath of allFilePaths) {
    if (!fullPath.startsWith(rootPrefix)) continue;
    const relPath = fullPath.slice(rootPrefix.length);
    if (!relPath.startsWith('assets/')) continue;
    if (assetByRelPath.has(relPath)) continue;

    const lower = relPath.toLowerCase();
    const kind: StoryPackAssetKind = lower.includes('/videos/')
      ? 'video'
      : lower.includes('/portraits/')
      ? 'portrait'
      : lower.includes('/maps/')
      ? 'map'
      : lower.includes('/illustrations/')
      ? 'illustration'
      : lower.includes('/ambient/')
      ? 'ambient'
      : lower.includes('/music/')
      ? 'music'
      : lower.includes('/voice/')
      ? 'voice'
      : lower.includes('/sounds/')
      ? 'sfx'
      : 'background';
    const fileName = relPath.split('/').pop() || relPath;
    assetByRelPath.set(relPath, {
      id: `imported_${slugifyPackName(fileName)}`,
      path: relPath,
      kind,
      mimeType: mimeForExtension(relPath),
      label: fileName.replace(/\.[^.]+$/, ''),
      origin: 'custom',
    });
  }

  const hydratedEntries: StoryPackAssetEntry[] = [];
  const relPathToDataUrl = new Map<string, string>();

  for (const [relPath, entry] of assetByRelPath.entries()) {
    const zipEntry = zip.files[`${rootPrefix}${relPath}`] || zip.files[relPath];
    if (!zipEntry || zipEntry.dir) {
      hydratedEntries.push(entry);
      continue;
    }

    const bytes = await zipEntry.async('uint8array');
    const mime = entry.mimeType || mimeForExtension(relPath);
    const dataUrl = bytesToDataUrl(bytes, mime);

    // Keep preview dataUrl on entry, and map relative path for custom asset rehydration
    hydratedEntries.push({
      ...entry,
      mimeType: mime,
      sizeBytes: bytes.byteLength,
      dataUrl,
    });
    if (entry.origin === 'custom') {
      relPathToDataUrl.set(relPath, dataUrl);
    }
  }

  // Rehydrate relative paths inside designed data back to live playable dataUrls
  const rehydratedData = sanitizeDesignedData(baseInspect.data);
  const replaceRef = (ref?: string): string | undefined => {
    if (!ref) return ref;
    return relPathToDataUrl.get(ref) ?? ref;
  };

  if (rehydratedData.customMapImage) {
    rehydratedData.customMapImage = replaceRef(rehydratedData.customMapImage);
  }
  if (Array.isArray(rehydratedData.customBackgrounds)) {
    rehydratedData.customBackgrounds = rehydratedData.customBackgrounds.map((bg) => ({
      ...bg,
      dataUrl: replaceRef(bg.dataUrl) || bg.dataUrl,
    }));
  }
  if (Array.isArray(rehydratedData.customAudioAssets)) {
    rehydratedData.customAudioAssets = rehydratedData.customAudioAssets.map((a) => ({
      ...a,
      dataUrl: replaceRef(a.dataUrl) || a.dataUrl,
    }));
  }
  if (Array.isArray(rehydratedData.agents)) {
    rehydratedData.agents = rehydratedData.agents.map((a) => ({
      ...a,
      icon: replaceRef(a.icon) || a.icon,
    }));
  }
  if (rehydratedData.mobs) {
    Object.values(rehydratedData.mobs).forEach((m) => {
      if (m?.icon) m.icon = replaceRef(m.icon) || m.icon;
    });
  }
  if (rehydratedData.worldNodes) {
    Object.values(rehydratedData.worldNodes).forEach((n) => {
      if (n?.backgroundImage) n.backgroundImage = replaceRef(n.backgroundImage) || n.backgroundImage;
    });
  }
  if (Array.isArray(rehydratedData.narratives)) {
    rehydratedData.narratives = rehydratedData.narratives.map((s) => ({
      ...s,
      backgroundImage: replaceRef(s.backgroundImage),
      beats: Array.isArray(s.beats)
        ? s.beats.map((b) => ({
            ...b,
            backgroundImage: replaceRef(b.backgroundImage),
            portrait: replaceRef(b.portrait),
            ...(b.media
              ? {
                  media: {
                    ...b.media,
                    url: replaceRef(b.media.url) || b.media.url,
                  },
                }
              : {}),
          }))
        : s.beats,
      directorSteps: Array.isArray(s.directorSteps)
        ? s.directorSteps.map((st) => ({
            ...st,
            backgroundImage: replaceRef(st.backgroundImage),
            portrait: replaceRef(st.portrait),
            ...(st.media
              ? {
                  media: {
                    ...st.media,
                    url: replaceRef(st.media.url) || st.media.url,
                  },
                }
              : {}),
          }))
        : s.directorSteps,
    }));
  }
  if (Array.isArray(rehydratedData.items)) {
    rehydratedData.items = rehydratedData.items.map((item) => ({
      ...item,
      icon: replaceRef(item.icon) || item.icon,
      loreImage: replaceRef(item.loreImage),
    }));
  }

  // Register any unreferenced custom sounds dropped into assets/sounds/ so they appear in the Audio Library
  const existingAudioIds = new Set((rehydratedData.customAudioAssets || []).map((a) => a.id));
  const extraAudio: CustomAudioAsset[] = [];
  for (const entry of hydratedEntries) {
    const isAudio =
      entry.kind === 'sfx' ||
      entry.kind === 'ambient' ||
      entry.kind === 'music' ||
      entry.kind === 'voice';
    if (isAudio && entry.origin === 'custom' && entry.dataUrl && !existingAudioIds.has(entry.id)) {
      extraAudio.push({
        id: entry.id,
        name: entry.label,
        category: categoryForSoundKind(entry.kind),
        ...(entry.slotKey ? { slotKey: entry.slotKey } : {}),
        mimeType: entry.mimeType,
        dataUrl: entry.dataUrl,
        sizeBytes: entry.sizeBytes,
        createdAt: new Date().toISOString(),
      });
    }
  }
  if (extraAudio.length > 0) {
    rehydratedData.customAudioAssets = [
      ...(rehydratedData.customAudioAssets || []),
      ...extraAudio,
    ];
  }

  const assetSummary = summarizeAssetEntries(hydratedEntries);
  const manifest: StoryPackManifest = {
    ...baseInspect.manifest,
    includesAssets: hydratedEntries.length > 0,
    photosCount: assetSummary.photos,
    soundsCount: assetSummary.sounds,
    ...(assetSummary.videos ? { videosCount: assetSummary.videos } : {}),
    assetsCount: assetSummary.totalAssets,
  };

  return {
    ok: true,
    format: 'story-bundle-zip',
    manifest,
    counts: countDesignedEntities(rehydratedData),
    data: rehydratedData,
    assets: hydratedEntries,
    assetSummary,
  };
}

export function previewActiveRealmAssets(
  mode: 'COMPLETE_STORY' | 'PATCH',
  options: AssetCollectionOptions = {}
): CollectedAssetsResult {
  const data =
    mode === 'COMPLETE_STORY' ? modService.getCompleteDesignedData() : modService.loadMods();
  return collectStoryAssets(data, options);
}
