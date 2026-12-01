import {
  StoryPackAssetEntry,
  StoryPackAssetSummary,
  StoryPackManifest,
  StoryPackMode,
} from '../types';
import { ModStorageData, modService } from './modService';

export const STORY_PACK_FORMAT = 'dungeon-agent-story-pack' as const;
export const STORY_PACK_SCHEMA_VERSION = 3 as const;

export const DESIGNED_DATA_KEYS: ReadonlyArray<keyof ModStorageData> = [
  'worldNodes',
  'agents',
  'mobs',
  'spawnTable',
  'quests',
  'storyNodes',
  'factions',
  'narratives',
  'events',
  'actionTemplates',
  'items',
  'spells',
  'abilities',
  'heroClasses',
  'heroOrigins',
  'characterCreatorConfig',
  'customBackgrounds',
  'customAudioAssets',
  'customMapImage',
  'deletedIds',
];

export interface StoryPackEntityCounts {
  locations: number;
  quests: number;
  narratives: number;
  storyNodes: number;
  factions: number;
  agents: number;
  mobs: number;
  events: number;
  actionTemplates: number;
  items: number;
  spells: number;
  abilities: number;
  customBackgrounds: number;
  customAudioAssets: number;
  total: number;
}

export interface StoryPackFileV3 {
  format: typeof STORY_PACK_FORMAT;
  schemaVersion: typeof STORY_PACK_SCHEMA_VERSION;
  manifest: StoryPackManifest;
  data: ModStorageData;
  /** Optional extracted asset index (and embedded dataUrls when exported as self-contained JSON) */
  assets?: StoryPackAssetEntry[];
}

export interface BuildStoryPackOptions {
  name: string;
  author: string;
  version?: string;
  description?: string;
  mode?: StoryPackMode;
  tags?: string[];
  sourceData?: ModStorageData;
}

export interface StoryPackInspectionResult {
  ok: boolean;
  error?: string;
  format?: 'story-bundle-zip' | 'story-pack-v3' | 'mod-pack-v2' | 'raw-mods';
  manifest?: StoryPackManifest;
  counts?: StoryPackEntityCounts;
  data?: ModStorageData;
  assets?: StoryPackAssetEntry[];
  assetSummary?: StoryPackAssetSummary;
}

export interface StoryPackInstallResult {
  ok: boolean;
  error?: string;
  summary?: string;
  manifest?: StoryPackManifest;
  counts?: StoryPackEntityCounts;
  assetSummary?: StoryPackAssetSummary;
}

const clone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

export function slugifyPackName(name: string): string {
  const clean = (name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'untitled-story';
}

export function buildStoryPackFilename(name: string): string {
  return `${slugifyPackName(name)}.dungeonstory.json`;
}

export function buildStoryBundleZipFilename(name: string): string {
  return `${slugifyPackName(name)}.dungeonstory.zip`;
}

/**
 * Strips any runtime save/engine state and keeps strictly editor-designed data keys.
 */
export function sanitizeDesignedData(raw: unknown): ModStorageData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const source = raw as Record<string, unknown>;
  const clean: ModStorageData = {};

  for (const key of DESIGNED_DATA_KEYS) {
    const val = source[key];
    if (val === undefined || val === null) continue;

    if (key === 'agents' && Array.isArray(val)) {
      const filtered = val.filter(
        (a) => a && typeof a === 'object' && (a as { id?: string }).id !== 'player'
      );
      clean.agents = clone(filtered) as ModStorageData['agents'];
    } else if (key === 'customMapImage') {
      if (typeof val === 'string' && val.trim()) {
        clean.customMapImage = val;
      }
    } else if (typeof val === 'object') {
      (clean as Record<string, unknown>)[key] = clone(val);
    }
  }

  return clean;
}

export function summarizeAssetEntries(
  entries: StoryPackAssetEntry[] | undefined | null
): StoryPackAssetSummary {
  const list = Array.isArray(entries) ? entries : [];
  let photos = 0;
  let sounds = 0;
  let videos = 0;
  let customPhotos = 0;
  let customSounds = 0;
  let customVideos = 0;

  for (const entry of list) {
    const isPhoto =
      entry.kind === 'portrait' ||
      entry.kind === 'background' ||
      entry.kind === 'map' ||
      entry.kind === 'illustration';
    if (isPhoto) {
      photos++;
      if (entry.origin === 'custom') customPhotos++;
    } else if (entry.kind === 'video') {
      videos++;
      if (entry.origin === 'custom') customVideos++;
    } else {
      sounds++;
      if (entry.origin === 'custom') customSounds++;
    }
  }

  return {
    photos,
    sounds,
    ...(videos > 0 ? { videos } : {}),
    customPhotos,
    customSounds,
    ...(customVideos > 0 ? { customVideos } : {}),
    totalAssets: photos + sounds + videos,
  };
}

export function countDesignedEntities(
  data: ModStorageData | undefined | null
): StoryPackEntityCounts {
  const safe = data || {};
  const locations =
    safe.worldNodes && typeof safe.worldNodes === 'object'
      ? Object.keys(safe.worldNodes).length
      : 0;
  const quests = Array.isArray(safe.quests) ? safe.quests.length : 0;
  const narratives = Array.isArray(safe.narratives) ? safe.narratives.length : 0;
  const storyNodes = Array.isArray(safe.storyNodes) ? safe.storyNodes.length : 0;
  const factions = Array.isArray(safe.factions) ? safe.factions.length : 0;
  const agents = Array.isArray(safe.agents)
    ? safe.agents.filter((a) => a && a.id !== 'player').length
    : 0;
  const mobs = safe.mobs && typeof safe.mobs === 'object' ? Object.keys(safe.mobs).length : 0;
  const events = Array.isArray(safe.events) ? safe.events.length : 0;
  const actionTemplates =
    safe.actionTemplates && typeof safe.actionTemplates === 'object'
      ? Object.keys(safe.actionTemplates).length
      : 0;
  const items = Array.isArray(safe.items) ? safe.items.length : 0;
  const spells = Array.isArray(safe.spells) ? safe.spells.length : 0;
  const abilities = Array.isArray(safe.abilities) ? safe.abilities.length : 0;
  const customBackgrounds = Array.isArray(safe.customBackgrounds)
    ? safe.customBackgrounds.length
    : 0;
  const customAudioAssets = Array.isArray(safe.customAudioAssets)
    ? safe.customAudioAssets.length
    : 0;

  const total =
    locations +
    quests +
    narratives +
    storyNodes +
    factions +
    agents +
    mobs +
    events +
    actionTemplates +
    items +
    spells +
    abilities +
    customBackgrounds +
    customAudioAssets;

  return {
    locations,
    quests,
    narratives,
    storyNodes,
    factions,
    agents,
    mobs,
    events,
    actionTemplates,
    items,
    spells,
    abilities,
    customBackgrounds,
    customAudioAssets,
    total,
  };
}

export function buildStoryPackFile(options: BuildStoryPackOptions): StoryPackFileV3 {
  const mode: StoryPackMode = options.mode === 'PATCH' ? 'PATCH' : 'COMPLETE_STORY';
  const name = options.name?.trim() || 'Untitled Realm Story';
  const author = options.author?.trim() || 'Realm Creator';
  const version = options.version?.trim() || '1.0.0';
  const description =
    options.description?.trim() ||
    'A custom Dungeon Agent story pack containing designed world data.';
  const tags =
    Array.isArray(options.tags) && options.tags.length > 0
      ? options.tags.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim())
      : [mode === 'COMPLETE_STORY' ? 'Complete World' : 'Patch'];

  const rawData =
    options.sourceData ??
    (mode === 'COMPLETE_STORY' ? modService.getCompleteDesignedData() : modService.loadMods());
  const sanitized = sanitizeDesignedData(rawData);

  const exportedAt = new Date().toISOString();
  const manifest: StoryPackManifest = {
    id: `pack_${slugifyPackName(name)}_${Date.now().toString(36)}`,
    name,
    author,
    description,
    version,
    tags,
    mode,
    exportedAt,
  };

  return {
    format: STORY_PACK_FORMAT,
    schemaVersion: STORY_PACK_SCHEMA_VERSION,
    manifest,
    data: sanitized,
  };
}

function normalizeManifest(
  raw: unknown,
  fallbackMode: StoryPackMode,
  fallbackName: string
): StoryPackManifest {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const name =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : fallbackName;
  const author =
    typeof obj.author === 'string' && obj.author.trim() ? obj.author.trim() : 'Realm Creator';
  const description =
    typeof obj.description === 'string' && obj.description.trim()
      ? obj.description.trim()
      : 'Imported custom story pack.';
  const version =
    typeof obj.version === 'string' && obj.version.trim() ? obj.version.trim() : '1.0.0';
  const mode: StoryPackMode =
    obj.mode === 'PATCH' || obj.mode === 'COMPLETE_STORY' ? obj.mode : fallbackMode;
  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];
  const exportedAt =
    typeof obj.exportedAt === 'string' && obj.exportedAt.trim()
      ? obj.exportedAt
      : new Date().toISOString();
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : `pack_${slugifyPackName(name)}`;

  return {
    id,
    name,
    author,
    description,
    version,
    tags,
    mode,
    exportedAt,
    ...(typeof obj.includesAssets === 'boolean' ? { includesAssets: obj.includesAssets } : {}),
    ...(typeof obj.photosCount === 'number' ? { photosCount: obj.photosCount } : {}),
    ...(typeof obj.soundsCount === 'number' ? { soundsCount: obj.soundsCount } : {}),
    ...(typeof obj.videosCount === 'number' ? { videosCount: obj.videosCount } : {}),
    ...(typeof obj.assetsCount === 'number' ? { assetsCount: obj.assetsCount } : {}),
  };
}

function hydrateEmbeddedAssetsIntoData(
  data: ModStorageData,
  assets: StoryPackAssetEntry[]
): ModStorageData {
  if (!assets.length) return data;
  const pathToDataUrl = new Map<string, string>();
  const pathToEntry = new Map<string, StoryPackAssetEntry>();
  for (const entry of assets) {
    if (entry.path) {
      pathToEntry.set(entry.path, entry);
      if (entry.dataUrl) {
        pathToDataUrl.set(entry.path, entry.dataUrl);
      }
    }
  }
  if (pathToDataUrl.size === 0) return data;

  const replaceRef = (ref?: string): string | undefined => {
    if (!ref) return ref;
    const hit = pathToDataUrl.get(ref);
    if (hit) return hit;
    return ref;
  };

  const hydrated = clone(data);

  if (hydrated.customMapImage) {
    hydrated.customMapImage = replaceRef(hydrated.customMapImage);
  }
  if (Array.isArray(hydrated.customBackgrounds)) {
    hydrated.customBackgrounds = hydrated.customBackgrounds.map((bg) => ({
      ...bg,
      dataUrl: replaceRef(bg.dataUrl) || bg.dataUrl,
    }));
  }
  if (Array.isArray(hydrated.customAudioAssets)) {
    hydrated.customAudioAssets = hydrated.customAudioAssets.map((audio) => ({
      ...audio,
      dataUrl: replaceRef(audio.dataUrl) || audio.dataUrl,
    }));
  }
  if (Array.isArray(hydrated.agents)) {
    hydrated.agents = hydrated.agents.map((a) => ({
      ...a,
      icon: replaceRef(a.icon) || a.icon,
    }));
  }
  if (hydrated.mobs) {
    Object.keys(hydrated.mobs).forEach((k) => {
      const m = hydrated.mobs![k];
      if (m?.icon) m.icon = replaceRef(m.icon) || m.icon;
    });
  }
  if (hydrated.worldNodes) {
    Object.values(hydrated.worldNodes).forEach((node) => {
      if (node.backgroundImage) {
        node.backgroundImage = replaceRef(node.backgroundImage) || node.backgroundImage;
      }
    });
  }
  if (Array.isArray(hydrated.narratives)) {
    hydrated.narratives = hydrated.narratives.map((scene) => ({
      ...scene,
      backgroundImage: replaceRef(scene.backgroundImage),
      beats: Array.isArray(scene.beats)
        ? scene.beats.map((b) => ({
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
        : scene.beats,
      directorSteps: Array.isArray(scene.directorSteps)
        ? scene.directorSteps.map((st) => ({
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
        : scene.directorSteps,
    }));
  }
  if (Array.isArray(hydrated.items)) {
    hydrated.items = hydrated.items.map((item) => ({
      ...item,
      icon: replaceRef(item.icon) || item.icon,
      loreImage: replaceRef(item.loreImage),
    }));
  }
  if (Array.isArray(hydrated.heroClasses)) {
    hydrated.heroClasses = hydrated.heroClasses.map((cls) => ({
      ...cls,
      defaultPortrait: replaceRef(cls.defaultPortrait) || cls.defaultPortrait,
    }));
  }

  return hydrated;
}

export function inspectStoryPackJson(rawJson: string): StoryPackInspectionResult {
  if (!rawJson || typeof rawJson !== 'string' || !rawJson.trim()) {
    return { ok: false, error: 'Story Pack JSON is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax — unable to parse Story Pack file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Story Pack file must contain a JSON object.' };
  }

  const record = parsed as Record<string, unknown>;

  // 1. Native Story Pack v3 format (with optional embedded assets)
  if (record.format === STORY_PACK_FORMAT) {
    if (!record.data || typeof record.data !== 'object' || Array.isArray(record.data)) {
      return { ok: false, error: 'Story Pack is missing its designed "data" section.' };
    }
    const rawAssets = Array.isArray(record.assets)
      ? (record.assets as StoryPackAssetEntry[])
      : [];
    const sanitized = sanitizeDesignedData(record.data);
    const data = hydrateEmbeddedAssetsIntoData(sanitized, rawAssets);
    const manifest = normalizeManifest(record.manifest, 'COMPLETE_STORY', 'Imported Story Pack');
    const counts = countDesignedEntities(data);
    const assetSummary = rawAssets.length > 0 ? summarizeAssetEntries(rawAssets) : undefined;
    return {
      ok: true,
      format: 'story-pack-v3',
      manifest,
      counts,
      data,
      assets: rawAssets.length > 0 ? rawAssets : undefined,
      assetSummary,
    };
  }

  // 2. Legacy Mod Pack v2 format
  if (record.format === 'dungeon-agent-mod-pack') {
    if (!record.mods || typeof record.mods !== 'object' || Array.isArray(record.mods)) {
      return { ok: false, error: 'Legacy Mod Pack is missing its "mods" section.' };
    }
    const data = sanitizeDesignedData(record.mods);
    const manifest = normalizeManifest(
      {
        name: typeof record.name === 'string' ? record.name : 'Legacy Mod Pack',
        version: '2.0.0',
        exportedAt: record.exportedAt,
        mode: 'PATCH',
      },
      'PATCH',
      'Legacy Mod Pack'
    );
    const counts = countDesignedEntities(data);
    return {
      ok: true,
      format: 'mod-pack-v2',
      manifest,
      counts,
      data,
    };
  }

  // 3. Raw designed data object (backwards-compatible)
  const hasAnyDesignedKey = DESIGNED_DATA_KEYS.some(
    (k) => k !== 'deletedIds' && k in record && record[k] !== undefined
  );
  if (hasAnyDesignedKey) {
    const data = sanitizeDesignedData(record);
    const manifest = normalizeManifest(undefined, 'PATCH', 'Custom Designed Data');
    const counts = countDesignedEntities(data);
    return {
      ok: true,
      format: 'raw-mods',
      manifest,
      counts,
      data,
    };
  }

  return {
    ok: false,
    error:
      'Unrecognized file format. Expected a Dungeon Agent Story Bundle (.zip), Story Pack (.dungeonstory.json), or Mod Pack JSON.',
  };
}

export function installStoryPackInspection(
  inspected: StoryPackInspectionResult
): StoryPackInstallResult {
  if (!inspected.ok || !inspected.data || !inspected.manifest || !inspected.counts) {
    return {
      ok: false,
      error: inspected.error || 'Could not validate Story Pack.',
    };
  }

  const nextMods: ModStorageData = {
    ...inspected.data,
    activeStoryPack: clone(inspected.manifest),
  };
  modService.saveMods(nextMods);

  const videoSegment =
    inspected.assetSummary?.videos && inspected.assetSummary.videos > 0
      ? `, ${inspected.assetSummary.videos} videos`
      : '';
  const assetNote =
    inspected.assetSummary && inspected.assetSummary.totalAssets > 0
      ? ` + ${inspected.assetSummary.photos} photos, ${inspected.assetSummary.sounds} sounds${videoSegment}`
      : '';

  return {
    ok: true,
    manifest: inspected.manifest,
    counts: inspected.counts,
    assetSummary: inspected.assetSummary,
    summary: `Installed "${inspected.manifest.name}" (${inspected.counts.total} designed entities${assetNote}).`,
  };
}

export function installStoryPackFromJson(rawJson: string): StoryPackInstallResult {
  const inspected = inspectStoryPackJson(rawJson);
  return installStoryPackInspection(inspected);
}

export function restoreDefaultRealmPack(): void {
  modService.resetAllMods();
}
