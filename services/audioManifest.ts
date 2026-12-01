import { bytesToDataUrl, synthesizeBuiltInSoundWav } from './wavSynthService';

export type AudioAssetCategory = 'music' | 'sfx' | 'ambient';

export type AudioAssetLoadStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'fallback'
  | 'error';

export type AudioManifestOverallStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'degraded';

export interface AudioManifestEntry {
  id: string;
  url: string;
  category: AudioAssetCategory;
  loop?: boolean;
  preload: 'eager' | 'lazy';
  fallbackSynthKey?: string;
  defaultVolume?: number;
}

export interface PreloadedAudioAsset {
  entry: AudioManifestEntry;
  status: AudioAssetLoadStatus;
  resolvedUrl: string;
  arrayBuffer: ArrayBuffer | null;
  byteLength: number;
  error?: string;
}

export interface AudioPreloadReport {
  status: AudioManifestOverallStatus;
  totalCount: number;
  loadedCount: number;
  fallbackCount: number;
  errorCount: number;
  missingIds: string[];
  assets: Record<string, PreloadedAudioAsset>;
}

export interface AudioPreloadOptions {
  categories?: AudioAssetCategory[];
  includeLazy?: boolean;
}

export type FallbackWavGenerator = () => {
  bytes: Uint8Array;
  mimeType: string;
};

export interface AudioAssetPreloaderDeps {
  fetchFn?: typeof fetch;
  createObjectUrl?: (blob: Blob) => string;
  revokeObjectUrl?: (url: string) => void;
  fallbackGenerators?: Record<string, FallbackWavGenerator>;
}

/**
 * Central manifest of built-in runtime audio assets (menu music + core UI/combat SFX).
 * Every entry maps to a static file under public/assets/audio/ and includes an optional
 * deterministic fallback key so runtime playback never hits silence or missing-file errors.
 */
export const AUDIO_ASSET_MANIFEST: ReadonlyArray<AudioManifestEntry> = [
  {
    id: 'menu_sneaky_tavern',
    url: '/assets/audio/sneaky_tavern.wav',
    category: 'music',
    loop: true,
    preload: 'eager',
    fallbackSynthKey: 'menu_sneaky_tavern',
    defaultVolume: 0.78,
  },
  {
    id: 'sfx_click',
    url: '/assets/audio/sfx_click.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'click',
    defaultVolume: 0.55,
  },
  {
    id: 'sfx_success',
    url: '/assets/audio/sfx_success.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'success',
    defaultVolume: 0.55,
  },
  {
    id: 'sfx_error',
    url: '/assets/audio/sfx_error.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'error',
    defaultVolume: 0.45,
  },
  {
    id: 'sfx_reset',
    url: '/assets/audio/sfx_reset.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'reset',
    defaultVolume: 0.55,
  },
  {
    id: 'sfx_equip',
    url: '/assets/audio/sfx_equip.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'equip',
    defaultVolume: 0.55,
  },
  {
    id: 'sfx_clash',
    url: '/assets/audio/sfx_clash.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'clash',
    defaultVolume: 0.72,
  },
  {
    id: 'sfx_hurt',
    url: '/assets/audio/sfx_hurt.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'hurt',
    defaultVolume: 0.75,
  },
  {
    id: 'sfx_miss',
    url: '/assets/audio/sfx_miss.wav',
    category: 'sfx',
    preload: 'eager',
    fallbackSynthKey: 'miss',
    defaultVolume: 0.5,
  },
];

function bytesToOwnedArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export class AudioAssetPreloader {
  private readonly entries: Map<string, AudioManifestEntry> = new Map();
  private readonly cache: Map<string, PreloadedAudioAsset> = new Map();
  private readonly inFlight: Map<string, Promise<PreloadedAudioAsset>> = new Map();
  private readonly fallbackGenerators: Map<string, FallbackWavGenerator> = new Map();
  private readonly listeners: Set<(report: AudioPreloadReport) => void> = new Set();
  private readonly ownedBlobUrls: Set<string> = new Set();

  private readonly fetchFn: typeof fetch | null;
  private readonly createObjectUrlFn: ((blob: Blob) => string) | null;
  private readonly revokeObjectUrlFn: ((url: string) => void) | null;
  private readonly hasCustomObjectUrlFn: boolean;

  constructor(
    initialEntries: ReadonlyArray<AudioManifestEntry> = AUDIO_ASSET_MANIFEST,
    deps: AudioAssetPreloaderDeps = {}
  ) {
    this.hasCustomObjectUrlFn = typeof deps.createObjectUrl === 'function';
    this.fetchFn =
      deps.fetchFn !== undefined
        ? deps.fetchFn
        : typeof fetch === 'function'
        ? fetch.bind(globalThis)
        : null;
    this.createObjectUrlFn =
      deps.createObjectUrl !== undefined
        ? deps.createObjectUrl
        : typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? (blob: Blob) => URL.createObjectURL(blob)
        : null;
    this.revokeObjectUrlFn =
      deps.revokeObjectUrl !== undefined
        ? deps.revokeObjectUrl
        : typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function'
        ? (url: string) => URL.revokeObjectURL(url)
        : null;

    if (deps.fallbackGenerators) {
      Object.entries(deps.fallbackGenerators).forEach(([key, gen]) => {
        this.fallbackGenerators.set(key, gen);
      });
    }

    initialEntries.forEach((entry) => this.registerEntry(entry));
  }

  public registerFallbackGenerator(key: string, generator: FallbackWavGenerator): void {
    this.fallbackGenerators.set(key, generator);
  }

  public registerEntry(entry: AudioManifestEntry): void {
    const existing = this.entries.get(entry.id);
    this.entries.set(entry.id, { ...entry });
    if (!existing || existing.url !== entry.url) {
      this.cache.set(entry.id, {
        entry: { ...entry },
        status: 'idle',
        resolvedUrl: entry.url,
        arrayBuffer: null,
        byteLength: 0,
      });
    }
  }

  public getManifestEntries(): AudioManifestEntry[] {
    return Array.from(this.entries.values());
  }

  private buildUrlFromBytes(bytes: Uint8Array, mimeType: string): string {
    if (this.hasCustomObjectUrlFn && this.createObjectUrlFn && typeof Blob !== 'undefined') {
      try {
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        const blobUrl = this.createObjectUrlFn(new Blob([copy], { type: mimeType }));
        this.ownedBlobUrls.add(blobUrl);
        return blobUrl;
      } catch {
        // Fall through to data URL
      }
    }
    return bytesToDataUrl(bytes, mimeType);
  }

  private buildFallbackAsset(entry: AudioManifestEntry, reason: string): PreloadedAudioAsset {
    const key = entry.fallbackSynthKey;
    if (key) {
      try {
        const customGen = this.fallbackGenerators.get(key);
        const synthesized = customGen ? customGen() : synthesizeBuiltInSoundWav(key, 22050);
        const arrayBuffer = bytesToOwnedArrayBuffer(synthesized.bytes);
        const resolvedUrl = this.buildUrlFromBytes(synthesized.bytes, synthesized.mimeType);
        return {
          entry,
          status: 'fallback',
          resolvedUrl,
          arrayBuffer,
          byteLength: synthesized.bytes.byteLength,
          error: reason,
        };
      } catch {
        // Fall through to error record
      }
    }
    return {
      entry,
      status: 'error',
      resolvedUrl: entry.url,
      arrayBuffer: null,
      byteLength: 0,
      error: reason,
    };
  }

  public async preloadAsset(id: string): Promise<PreloadedAudioAsset | null> {
    const entry = this.entries.get(id);
    if (!entry) return null;

    const cached = this.cache.get(id);
    if (cached && (cached.status === 'ready' || cached.status === 'fallback')) {
      return cached;
    }

    const existingPromise = this.inFlight.get(id);
    if (existingPromise) {
      return existingPromise;
    }

    const loadingState: PreloadedAudioAsset = {
      entry,
      status: 'loading',
      resolvedUrl: entry.url,
      arrayBuffer: null,
      byteLength: 0,
    };
    this.cache.set(id, loadingState);
    this.notify();

    const task = (async (): Promise<PreloadedAudioAsset> => {
      try {
        // Data URLs are already self-contained in memory
        if (entry.url.startsWith('data:')) {
          const readyRecord: PreloadedAudioAsset = {
            entry,
            status: 'ready',
            resolvedUrl: entry.url,
            arrayBuffer: null,
            byteLength: entry.url.length,
          };
          this.cache.set(id, readyRecord);
          return readyRecord;
        }

        if (!this.fetchFn) {
          const fallback = this.buildFallbackAsset(entry, 'fetch unavailable in environment');
          this.cache.set(id, fallback);
          return fallback;
        }

        const response = await this.fetchFn(entry.url);
        if (!response.ok) {
          const fallback = this.buildFallbackAsset(
            entry,
            `HTTP ${response.status} while preloading ${entry.url}`
          );
          this.cache.set(id, fallback);
          return fallback;
        }

        const arrayBuffer = await response.arrayBuffer();
        if (!arrayBuffer || arrayBuffer.byteLength < 44) {
          const fallback = this.buildFallbackAsset(
            entry,
            `Empty or truncated audio payload for ${entry.url}`
          );
          this.cache.set(id, fallback);
          return fallback;
        }

        const contentType = response.headers?.get?.('content-type') || 'audio/wav';
        // Preserve static /assets/audio/* URL in browser runtime so HTML5 Audio never breaks on blob: CSP/iframe rules,
        // while keeping the fetched ArrayBuffer in memory for instant Web Audio decoding.
        const resolvedUrl = this.hasCustomObjectUrlFn
          ? this.buildUrlFromBytes(new Uint8Array(arrayBuffer), contentType)
          : entry.url;

        const readyRecord: PreloadedAudioAsset = {
          entry,
          status: 'ready',
          resolvedUrl,
          arrayBuffer,
          byteLength: arrayBuffer.byteLength,
        };
        this.cache.set(id, readyRecord);
        return readyRecord;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Network error during audio preload';
        const fallback = this.buildFallbackAsset(entry, message);
        this.cache.set(id, fallback);
        return fallback;
      } finally {
        this.inFlight.delete(id);
        this.notify();
      }
    })();

    this.inFlight.set(id, task);
    return task;
  }

  public async preloadAll(options: AudioPreloadOptions = {}): Promise<AudioPreloadReport> {
    const includeLazy = Boolean(options.includeLazy);
    const allowedCategories = options.categories ? new Set(options.categories) : null;

    const targets = Array.from(this.entries.values()).filter((entry) => {
      if (!includeLazy && entry.preload !== 'eager') return false;
      if (allowedCategories && !allowedCategories.has(entry.category)) return false;
      return true;
    });

    await Promise.all(targets.map((entry) => this.preloadAsset(entry.id)));
    return this.getReport();
  }

  public getAsset(id: string): PreloadedAudioAsset | null {
    return this.cache.get(id) || null;
  }

  public getResolvedUrl(id: string): string | null {
    const cached = this.cache.get(id);
    if (cached && (cached.status === 'ready' || cached.status === 'fallback')) {
      return cached.resolvedUrl;
    }
    const entry = this.entries.get(id);
    return entry ? entry.url : null;
  }

  public getRawArrayBuffer(id: string): ArrayBuffer | null {
    const cached = this.cache.get(id);
    return cached?.arrayBuffer || null;
  }

  public getReport(): AudioPreloadReport {
    const assets: Record<string, PreloadedAudioAsset> = {};
    let totalCount = 0;
    let loadedCount = 0;
    let fallbackCount = 0;
    let errorCount = 0;
    let loadingCount = 0;
    const missingIds: string[] = [];

    this.entries.forEach((entry, id) => {
      totalCount++;
      const record = this.cache.get(id) || {
        entry,
        status: 'idle' as AudioAssetLoadStatus,
        resolvedUrl: entry.url,
        arrayBuffer: null,
        byteLength: 0,
      };
      assets[id] = record;

      if (record.status === 'ready') {
        loadedCount++;
      } else if (record.status === 'fallback') {
        loadedCount++;
        fallbackCount++;
      } else if (record.status === 'loading') {
        loadingCount++;
      } else if (record.status === 'error') {
        errorCount++;
        missingIds.push(id);
      }
    });

    let status: AudioManifestOverallStatus = 'idle';
    if (loadingCount > 0) {
      status = 'loading';
    } else if (totalCount > 0 && loadedCount === totalCount && errorCount === 0) {
      status = fallbackCount > 0 ? 'degraded' : 'ready';
    } else if (errorCount > 0) {
      status = 'degraded';
    } else if (loadedCount > 0) {
      status = 'ready';
    }

    return {
      status,
      totalCount,
      loadedCount,
      fallbackCount,
      errorCount,
      missingIds,
      assets,
    };
  }

  private syncDocumentAttributes(report: AudioPreloadReport): void {
    if (typeof document === 'undefined' || !document.documentElement) return;
    document.documentElement.dataset.audioManifestStatus = report.status;
    document.documentElement.dataset.audioManifestLoaded = `${report.loadedCount}/${report.totalCount}`;
  }

  private notify(): void {
    const report = this.getReport();
    this.syncDocumentAttributes(report);
    this.listeners.forEach((cb) => {
      try {
        cb(report);
      } catch {
        // Ignore subscriber errors
      }
    });
  }

  public subscribe(listener: (report: AudioPreloadReport) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public dispose(): void {
    this.ownedBlobUrls.forEach((url) => {
      try {
        this.revokeObjectUrlFn?.(url);
      } catch {
        // Ignore
      }
    });
    this.ownedBlobUrls.clear();
  }
}

export const audioAssetPreloader = new AudioAssetPreloader(AUDIO_ASSET_MANIFEST);
