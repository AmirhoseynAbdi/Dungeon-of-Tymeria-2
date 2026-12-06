import {
  Agent,
  StoryPackManifest,
  WorldNode,
} from '../types';
import { ModStorageData, modService } from './modService';
import { assetService } from './assetService';
import { resolvePackAssetTheme } from './gothamAssetPack';
import { DEFAULT_LEGACY_PACK_ID, storageService } from './storageService';
import {
  StoryPackEntityCounts,
  StoryPackInspectionResult,
  countDesignedEntities,
  sanitizeDesignedData,
  slugifyPackName,
} from './storyPackService';
import { INITIAL_STATS } from '../static/characterData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { INITIAL_AGENTS } from '../static/agentData';
import { MOB_TEMPLATES } from '../static/mobData';
import { INITIAL_QUESTS } from '../static/questData';
import { STORY_TREE_NODES } from '../static/storyTreeData';
import { INITIAL_FACTIONS } from '../static/factionData';
import { INITIAL_NARRATIVES } from '../static/narrativeData';
import { EVENT_DEFINITIONS } from '../static/eventData';

export const DEFAULT_STORY_PACK_ID = DEFAULT_LEGACY_PACK_ID;

const LIBRARY_INDEX_KEY = 'dungeon_agent_story_library_index_v1';
const PAYLOAD_LOCAL_PREFIX = 'dungeon_agent_pack_payload_v1_';
const IDB_NAME = 'dungeon_agent_story_library_db';
const IDB_STORE = 'pack_payloads';
const MAX_LOCAL_PAYLOAD_CHARS = 550_000;

export interface StoryPackLibraryEntry {
  id: string;
  manifest: StoryPackManifest;
  isBuiltIn?: boolean;
  createdAt: number;
  updatedAt: number;
  counts: StoryPackEntityCounts;
}

interface LibraryIndexStorage {
  version: 1;
  activePackId: string;
  entries: StoryPackLibraryEntry[];
}

export type NewPackTemplate = 'DEFAULT_COPY' | 'BLANK' | string;

export interface CreateStoryPackOptions {
  name: string;
  author?: string;
  version?: string;
  description?: string;
  template?: NewPackTemplate;
  activate?: boolean;
}

export interface UpdateStoryPackMetaPatch {
  name?: string;
  author?: string;
  version?: string;
  description?: string;
}

const clone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

export function buildDefaultStoryPackManifest(): StoryPackManifest {
  return {
    id: DEFAULT_STORY_PACK_ID,
    name: 'Chronicles of Tymeria',
    author: 'Dungeon Agent',
    version: '1.0.0',
    description:
      'Chart your fate across the borderlands of Tymeria — rival factions, branching quests, and hidden realms.',
    exportedAt: '2026-01-01T00:00:00.000Z',
    mode: 'COMPLETE_STORY',
    tags: ['Built-in', 'Complete World'],
  };
}

/**
 * Pure helper: builds a clean, immediately-playable minimal starter realm
 * isolated from Tymeria's quests, NPCs, events, factions, and map nodes.
 */
export function buildBlankStoryPackData(manifest: StoryPackManifest): ModStorageData {
  const starterLocation: WorldNode = {
    id: 'crossroads',
    name: `${manifest.name} — Crossroads`,
    type: 'LANDMARK',
    description:
      manifest.description ||
      'A quiet starting square waiting for its streets, characters, and quests to be shaped in Dungeon Agent.',
    x: 50,
    y: 50,
    neighbors: [],
    environmentTheme: 'forest',
    backgroundImage: '',
    presentAgentIds: ['player', 'npc_pack_guide'],
    stability: 85,
    controllingFaction: 'NEUTRAL',
    resources: [],
  };

  const starterGuide: Agent = {
    id: 'npc_pack_guide',
    name: 'Chronicle Keeper',
    role: 'VILLAGER',
    type: 'NPC',
    icon: 'valerius.png',
    locationId: 'crossroads',
    gold: 50,
    level: 1,
    power: 12,
    stats: {
      ...INITIAL_STATS,
      name: 'Chronicle Keeper',
      class: 'Archivist',
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: [],
    relationships: [],
    questIds: [],
    dialogues: [
      `Welcome to ${manifest.name}. Open Dungeon Agent Studio to craft locations, characters, quests, and branching story cards for this world.`,
    ],
  };

  const deletedWorldNodes = Object.keys(INITIAL_WORLD_NODES).filter((id) => id !== 'crossroads');
  const deletedAgents = Object.keys(INITIAL_AGENTS).filter((id) => id !== 'player');
  const deletedMobs = Object.keys(MOB_TEMPLATES);
  const deletedQuests = INITIAL_QUESTS.map((q) => q.id);
  const deletedStoryNodes = STORY_TREE_NODES.map((n) => n.id);
  const deletedFactions = INITIAL_FACTIONS.map((f) => f.id);
  const deletedNarratives = INITIAL_NARRATIVES.map((n) => n.id);
  const deletedEvents = EVENT_DEFINITIONS.map((e) => e.id);

  return {
    activeStoryPack: clone(manifest),
    worldNodes: {
      crossroads: starterLocation,
    },
    agents: [starterGuide],
    mobs: {},
    spawnTable: {},
    quests: [],
    storyNodes: [],
    factions: [],
    narratives: [],
    events: [],
    deletedIds: {
      worldNodes: deletedWorldNodes,
      agents: deletedAgents,
      mobs: deletedMobs,
      quests: deletedQuests,
      storyNodes: deletedStoryNodes,
      factions: deletedFactions,
      narratives: deletedNarratives,
      events: deletedEvents,
    },
  };
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function openPayloadDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetPayload(packId: string): Promise<ModStorageData | null> {
  const db = await openPayloadDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(packId);
      req.onsuccess = () => {
        const val = req.result;
        resolve(val && typeof val === 'object' ? (val as ModStorageData) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutPayload(packId: string, payload: ModStorageData): Promise<boolean> {
  const db = await openPayloadDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(payload, packId);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDeletePayload(packId: string): Promise<void> {
  const db = await openPayloadDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.delete(packId);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function computeMergedCounts(payload: ModStorageData): StoryPackEntityCounts {
  return countDesignedEntities(modService.getCompleteDesignedData(payload));
}

function generateUniquePackId(name: string, existingIds: Set<string>, preferredId?: string): string {
  if (
    preferredId &&
    preferredId.trim() &&
    preferredId !== DEFAULT_STORY_PACK_ID &&
    !existingIds.has(preferredId)
  ) {
    return preferredId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  }
  const slug = slugifyPackName(name);
  let candidate = `pack_${slug}_${Date.now().toString(36)}`;
  let suffix = 2;
  while (existingIds.has(candidate) || candidate === DEFAULT_STORY_PACK_ID) {
    candidate = `pack_${slug}_${Date.now().toString(36)}_${suffix++}`;
  }
  return candidate;
}

class StoryPackLibraryService {
  private payloadCache = new Map<string, ModStorageData>();
  private listeners = new Set<() => void>();
  private isBootstrapped = false;
  private isSwitchingPack = false;
  private unsubscribeMods: (() => void) | null = null;

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('StoryPackLibrary listener error:', err);
      }
    });
  }

  private readIndexRaw(): LibraryIndexStorage | null {
    const storage = getLocalStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(LIBRARY_INDEX_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<LibraryIndexStorage>;
      if (!parsed || !Array.isArray(parsed.entries)) return null;
      return {
        version: 1,
        activePackId:
          typeof parsed.activePackId === 'string' && parsed.activePackId
            ? parsed.activePackId
            : DEFAULT_STORY_PACK_ID,
        entries: parsed.entries,
      };
    } catch {
      return null;
    }
  }

  private writeIndex(index: LibraryIndexStorage): void {
    const storage = getLocalStorage();
    if (!storage) return;
    try {
      storage.setItem(LIBRARY_INDEX_KEY, JSON.stringify(index));
    } catch (err) {
      console.error('Failed to persist story pack library index:', err);
    }
  }

  private writePayloadLocalSync(packId: string, payload: ModStorageData): void {
    this.payloadCache.set(packId, clone(payload));
    const storage = getLocalStorage();
    if (!storage) return;
    try {
      const serialized = JSON.stringify(payload);
      if (serialized.length <= MAX_LOCAL_PAYLOAD_CHARS) {
        storage.setItem(`${PAYLOAD_LOCAL_PREFIX}${packId}`, serialized);
      } else {
        storage.removeItem(`${PAYLOAD_LOCAL_PREFIX}${packId}`);
      }
    } catch {
      // Quota exceeded for local mirror; IndexedDB + in-memory cache still hold the payload
      try {
        storage.removeItem(`${PAYLOAD_LOCAL_PREFIX}${packId}`);
      } catch {
        // ignore
      }
    }
  }

  private async persistPayload(packId: string, payload: ModStorageData): Promise<void> {
    const copy = clone(payload);
    this.writePayloadLocalSync(packId, copy);
    await idbPutPayload(packId, copy);
  }

  private readPayloadLocalSync(packId: string): ModStorageData | null {
    if (this.payloadCache.has(packId)) {
      return clone(this.payloadCache.get(packId)!);
    }
    const storage = getLocalStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(`${PAYLOAD_LOCAL_PREFIX}${packId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ModStorageData;
      this.payloadCache.set(packId, clone(parsed));
      return parsed;
    } catch {
      return null;
    }
  }

  private async loadPayload(packId: string): Promise<ModStorageData> {
    const local = this.readPayloadLocalSync(packId);
    if (local) return local;

    const fromIdb = await idbGetPayload(packId);
    if (fromIdb) {
      this.payloadCache.set(packId, clone(fromIdb));
      return clone(fromIdb);
    }

    const index = this.ensureIndexSync();
    if (index.activePackId === packId) {
      const current = modService.loadMods();
      this.payloadCache.set(packId, clone(current));
      return current;
    }

    return {};
  }

  private ensureIndexSync(): LibraryIndexStorage {
    const existing = this.readIndexRaw();
    const now = Date.now();

    if (existing && existing.entries.length > 0) {
      let mutated = false;
      if (!existing.entries.some((e) => e.id === DEFAULT_STORY_PACK_ID)) {
        const defaultManifest = buildDefaultStoryPackManifest();
        existing.entries.unshift({
          id: DEFAULT_STORY_PACK_ID,
          manifest: defaultManifest,
          isBuiltIn: true,
          createdAt: now,
          updatedAt: now,
          counts: computeMergedCounts({}),
        });
        mutated = true;
      }
      if (!existing.entries.some((e) => e.id === existing.activePackId)) {
        existing.activePackId = DEFAULT_STORY_PACK_ID;
        mutated = true;
      }
      if (mutated) {
        this.writeIndex(existing);
      }
      return existing;
    }

    // First-time library bootstrap: preserve any pre-existing mods or activeStoryPack
    const currentMods = modService.loadMods();
    const defaultManifest = buildDefaultStoryPackManifest();
    const entries: StoryPackLibraryEntry[] = [];
    let activePackId = DEFAULT_STORY_PACK_ID;

    const existingCustomManifest = currentMods.activeStoryPack;
    const isCustomExistingPack =
      Boolean(existingCustomManifest) &&
      existingCustomManifest!.id !== DEFAULT_STORY_PACK_ID &&
      existingCustomManifest!.name?.trim() &&
      existingCustomManifest!.name.trim().toLowerCase() !== defaultManifest.name.toLowerCase();

    if (isCustomExistingPack && existingCustomManifest) {
      // Built-in default pack starts clean
      entries.push({
        id: DEFAULT_STORY_PACK_ID,
        manifest: defaultManifest,
        isBuiltIn: true,
        createdAt: now,
        updatedAt: now,
        counts: computeMergedCounts({}),
      });
      this.writePayloadLocalSync(DEFAULT_STORY_PACK_ID, { activeStoryPack: defaultManifest });

      // Migrate the previously installed custom story pack as a separate library entry
      const migratedId = generateUniquePackId(
        existingCustomManifest.name,
        new Set([DEFAULT_STORY_PACK_ID]),
        existingCustomManifest.id
      );
      const migratedManifest: StoryPackManifest = {
        ...clone(existingCustomManifest),
        id: migratedId,
      };
      const migratedPayload: ModStorageData = {
        ...clone(currentMods),
        activeStoryPack: migratedManifest,
      };
      entries.push({
        id: migratedId,
        manifest: migratedManifest,
        isBuiltIn: false,
        createdAt: now,
        updatedAt: now,
        counts: computeMergedCounts(migratedPayload),
      });
      this.writePayloadLocalSync(migratedId, migratedPayload);
      activePackId = migratedId;
    } else {
      const defaultPayload: ModStorageData = {
        ...clone(currentMods),
        activeStoryPack: defaultManifest,
      };
      entries.push({
        id: DEFAULT_STORY_PACK_ID,
        manifest: defaultManifest,
        isBuiltIn: true,
        createdAt: now,
        updatedAt: now,
        counts: computeMergedCounts(defaultPayload),
      });
      this.writePayloadLocalSync(DEFAULT_STORY_PACK_ID, defaultPayload);
      activePackId = DEFAULT_STORY_PACK_ID;
    }

    const index: LibraryIndexStorage = {
      version: 1,
      activePackId,
      entries,
    };
    this.writeIndex(index);
    return index;
  }

  /**
   * Synchronous bootstrap safe to call at app startup before React renders.
   * Aligns storageService pack namespace and subscribes to Editor Studio saves.
   */
  public bootstrapSync(): StoryPackLibraryEntry {
    const index = this.ensureIndexSync();
    const activeEntry =
      index.entries.find((e) => e.id === index.activePackId) || index.entries[0];

    storageService.setStoryPackId(activeEntry.id);

    // Ensure modService carries activeStoryPack manifest so UI always knows active pack name
    const currentMods = modService.loadMods();
    if (!currentMods.activeStoryPack || currentMods.activeStoryPack.id !== activeEntry.id) {
      const hydrated = {
        ...currentMods,
        activeStoryPack: clone(activeEntry.manifest),
      };
      this.isSwitchingPack = true;
      try {
        modService.saveMods(hydrated, { silent: true });
      } finally {
        this.isSwitchingPack = false;
      }
      this.writePayloadLocalSync(activeEntry.id, hydrated);
    } else {
      assetService.setPackAssetTheme(resolvePackAssetTheme(activeEntry.manifest));
    }

    if (!this.isBootstrapped) {
      this.isBootstrapped = true;
      this.unsubscribeMods = modService.subscribeModsSaved((savedMods) => {
        if (this.isSwitchingPack) return;
        this.captureActivePackModsSync(savedMods);
      });
    }

    return clone(activeEntry);
  }

  private captureActivePackModsSync(savedMods: ModStorageData): void {
    const index = this.ensureIndexSync();
    const entry = index.entries.find((e) => e.id === index.activePackId);
    if (!entry) return;

    const mergedManifest: StoryPackManifest = savedMods.activeStoryPack
      ? {
          ...entry.manifest,
          ...savedMods.activeStoryPack,
          id: entry.id,
        }
      : entry.manifest;

    const payloadToStore: ModStorageData = {
      ...clone(savedMods),
      activeStoryPack: clone(mergedManifest),
    };

    entry.manifest = mergedManifest;
    entry.updatedAt = Date.now();
    entry.counts = computeMergedCounts(payloadToStore);
    this.writeIndex(index);
    this.writePayloadLocalSync(entry.id, payloadToStore);
    void idbPutPayload(entry.id, payloadToStore);
    this.notify();
  }

  public listPacks(): StoryPackLibraryEntry[] {
    const index = this.ensureIndexSync();
    return index.entries.map((e) => clone(e));
  }

  public getActivePackId(): string {
    return this.ensureIndexSync().activePackId;
  }

  public getActivePack(): StoryPackLibraryEntry {
    const index = this.ensureIndexSync();
    const found = index.entries.find((e) => e.id === index.activePackId) || index.entries[0];
    return clone(found);
  }

  public async selectPack(packId: string): Promise<StoryPackLibraryEntry> {
    this.bootstrapSync();
    const index = this.ensureIndexSync();
    const target = index.entries.find((e) => e.id === packId);
    if (!target) {
      throw new Error(`Story pack "${packId}" not found in library.`);
    }

    // 1. Flush current active pack's latest edits before switching away
    if (index.activePackId && index.activePackId !== target.id) {
      const prevEntry = index.entries.find((e) => e.id === index.activePackId);
      if (prevEntry) {
        const currentMods = modService.loadMods();
        const prevPayload: ModStorageData = {
          ...clone(currentMods),
          activeStoryPack: clone(prevEntry.manifest),
        };
        prevEntry.counts = computeMergedCounts(prevPayload);
        await this.persistPayload(prevEntry.id, prevPayload);
      }
    }

    // 2. Load target pack payload and activate it in modService + storageService
    const targetPayload = await this.loadPayload(target.id);
    const hydratedTarget: ModStorageData = {
      ...clone(targetPayload),
      activeStoryPack: clone(target.manifest),
    };

    this.isSwitchingPack = true;
    try {
      modService.saveMods(hydratedTarget, { silent: true });
    } finally {
      this.isSwitchingPack = false;
    }

    storageService.setStoryPackId(target.id);
    index.activePackId = target.id;
    target.counts = computeMergedCounts(hydratedTarget);
    this.writeIndex(index);
    this.notify();

    return clone(target);
  }

  public async createPack(options: CreateStoryPackOptions): Promise<StoryPackLibraryEntry> {
    this.bootstrapSync();
    const index = this.ensureIndexSync();
    const existingIds = new Set(index.entries.map((e) => e.id));
    const name = options.name.trim() || 'Untitled Story Pack';
    const id = generateUniquePackId(name, existingIds);
    const now = Date.now();

    const manifest: StoryPackManifest = {
      id,
      name,
      author: options.author?.trim() || 'Realm Creator',
      version: options.version?.trim() || '1.0.0',
      description:
        options.description?.trim() ||
        'A custom story world crafted with Dungeon Agent.',
      exportedAt: new Date(now).toISOString(),
      mode: 'COMPLETE_STORY',
      tags: ['Custom Story'],
    };

    let payload: ModStorageData;
    const template = options.template || 'DEFAULT_COPY';
    if (template === 'BLANK') {
      payload = buildBlankStoryPackData(manifest);
    } else if (template === 'DEFAULT_COPY') {
      payload = {
        ...clone(modService.getCompleteDesignedData({ activeStoryPack: clone(manifest) })),
        activeStoryPack: clone(manifest),
      };
    } else {
      const sourceEntry = index.entries.find((e) => e.id === template);
      if (sourceEntry) {
        const sourcePayload = await this.loadPayload(sourceEntry.id);
        payload = {
          ...clone(sourcePayload),
          activeStoryPack: clone(manifest),
        };
      } else {
        payload = {
          ...clone(modService.getCompleteDesignedData({ activeStoryPack: clone(manifest) })),
          activeStoryPack: clone(manifest),
        };
      }
    }

    await this.persistPayload(id, payload);

    const entry: StoryPackLibraryEntry = {
      id,
      manifest,
      isBuiltIn: false,
      createdAt: now,
      updatedAt: now,
      counts: computeMergedCounts(payload),
    };

    index.entries.push(entry);
    this.writeIndex(index);
    this.notify();

    if (options.activate) {
      return this.selectPack(id);
    }

    return clone(entry);
  }

  public async importPackFromInspection(
    inspection: StoryPackInspectionResult,
    options?: { activate?: boolean }
  ): Promise<{ ok: boolean; entry?: StoryPackLibraryEntry; error?: string }> {
    this.bootstrapSync();
    if (!inspection.ok || !inspection.data) {
      return { ok: false, error: inspection.error || 'Invalid story pack payload.' };
    }

    const index = this.ensureIndexSync();
    const existingIds = new Set(index.entries.map((e) => e.id));
    const now = Date.now();

    const incomingManifest = inspection.manifest;
    const name = incomingManifest?.name?.trim() || 'Imported Story Pack';
    const id = generateUniquePackId(name, existingIds, incomingManifest?.id);

    const manifest: StoryPackManifest = {
      id,
      name,
      author: incomingManifest?.author?.trim() || 'Realm Creator',
      version: incomingManifest?.version?.trim() || '1.0.0',
      description:
        incomingManifest?.description?.trim() ||
        'Imported custom story pack ready to play or edit.',
      exportedAt: incomingManifest?.exportedAt || new Date(now).toISOString(),
      mode: incomingManifest?.mode === 'PATCH' ? 'PATCH' : 'COMPLETE_STORY',
      tags:
        Array.isArray(incomingManifest?.tags) && incomingManifest!.tags!.length > 0
          ? [...incomingManifest!.tags!]
          : ['Imported'],
      ...(inspection.assetSummary ? { assetSummary: clone(inspection.assetSummary) } : {}),
    };

    const sanitized = sanitizeDesignedData(inspection.data);
    const payload: ModStorageData = {
      ...sanitized,
      activeStoryPack: clone(manifest),
    };

    await this.persistPayload(id, payload);

    const entry: StoryPackLibraryEntry = {
      id,
      manifest,
      isBuiltIn: false,
      createdAt: now,
      updatedAt: now,
      counts: computeMergedCounts(payload),
    };

    index.entries.push(entry);
    this.writeIndex(index);
    this.notify();

    if (options?.activate) {
      const selected = await this.selectPack(id);
      return { ok: true, entry: selected };
    }

    return { ok: true, entry: clone(entry) };
  }

  public async updatePackMetadata(
    packId: string,
    patch: UpdateStoryPackMetaPatch
  ): Promise<StoryPackLibraryEntry> {
    this.bootstrapSync();
    const index = this.ensureIndexSync();
    const entry = index.entries.find((e) => e.id === packId);
    if (!entry) {
      throw new Error(`Story pack "${packId}" not found.`);
    }

    entry.manifest = {
      ...entry.manifest,
      ...(patch.name !== undefined && patch.name.trim() ? { name: patch.name.trim() } : {}),
      ...(patch.author !== undefined ? { author: patch.author.trim() || 'Realm Creator' } : {}),
      ...(patch.version !== undefined ? { version: patch.version.trim() || '1.0.0' } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
    };
    entry.updatedAt = Date.now();

    const payload = await this.loadPayload(packId);
    const updatedPayload: ModStorageData = {
      ...payload,
      activeStoryPack: clone(entry.manifest),
    };
    await this.persistPayload(packId, updatedPayload);

    if (index.activePackId === packId) {
      this.isSwitchingPack = true;
      try {
        modService.saveMods(updatedPayload, { silent: true });
      } finally {
        this.isSwitchingPack = false;
      }
    }

    this.writeIndex(index);
    this.notify();
    return clone(entry);
  }

  public async duplicatePack(
    packId: string,
    newName?: string
  ): Promise<StoryPackLibraryEntry> {
    this.bootstrapSync();
    const index = this.ensureIndexSync();
    const source = index.entries.find((e) => e.id === packId);
    if (!source) {
      throw new Error(`Story pack "${packId}" not found.`);
    }
    return this.createPack({
      name: newName?.trim() || `${source.manifest.name} (Copy)`,
      author: source.manifest.author,
      version: source.manifest.version,
      description: source.manifest.description,
      template: source.id,
      activate: false,
    });
  }

  public async deletePack(packId: string): Promise<{ switchedToId?: string }> {
    this.bootstrapSync();
    if (packId === DEFAULT_STORY_PACK_ID) {
      throw new Error('The built-in default story pack cannot be deleted.');
    }

    const index = this.ensureIndexSync();
    const idx = index.entries.findIndex((e) => e.id === packId);
    if (idx === -1) return {};

    const wasActive = index.activePackId === packId;
    index.entries.splice(idx, 1);

    // Clear isolated saves & stored payload for this custom pack
    storageService.clearAllSavesForPack(packId);
    this.payloadCache.delete(packId);
    const storage = getLocalStorage();
    if (storage) {
      storage.removeItem(`${PAYLOAD_LOCAL_PREFIX}${packId}`);
    }
    await idbDeletePayload(packId);

    this.writeIndex(index);

    if (wasActive) {
      await this.selectPack(DEFAULT_STORY_PACK_ID);
      return { switchedToId: DEFAULT_STORY_PACK_ID };
    }

    this.notify();
    return {};
  }

  public async resetBuiltInDefaultPack(): Promise<StoryPackLibraryEntry> {
    this.bootstrapSync();
    const index = this.ensureIndexSync();
    const defaultEntry = index.entries.find((e) => e.id === DEFAULT_STORY_PACK_ID);
    const defaultManifest = buildDefaultStoryPackManifest();
    const cleanPayload: ModStorageData = { activeStoryPack: defaultManifest };

    await this.persistPayload(DEFAULT_STORY_PACK_ID, cleanPayload);

    if (defaultEntry) {
      defaultEntry.manifest = defaultManifest;
      defaultEntry.updatedAt = Date.now();
      defaultEntry.counts = computeMergedCounts(cleanPayload);
    }

    if (index.activePackId === DEFAULT_STORY_PACK_ID) {
      this.isSwitchingPack = true;
      try {
        modService.saveMods(cleanPayload, { silent: true });
      } finally {
        this.isSwitchingPack = false;
      }
    }

    this.writeIndex(index);
    this.notify();
    return clone(defaultEntry || this.getActivePack());
  }

  /**
   * Returns complete designed data for ANY pack in the library (active or inactive),
   * ready for export to .dungeonstory.zip or .dungeonstory.json.
   */
  public async getPackCompleteData(packId: string): Promise<ModStorageData> {
    this.bootstrapSync();
    const index = this.ensureIndexSync();
    const payload =
      index.activePackId === packId
        ? modService.loadMods()
        : await this.loadPayload(packId);
    return modService.getCompleteDesignedData(payload);
  }

  public resetForTests(): void {
    this.payloadCache.clear();
    this.listeners.clear();
    if (this.unsubscribeMods) {
      this.unsubscribeMods();
      this.unsubscribeMods = null;
    }
    this.isBootstrapped = false;
    this.isSwitchingPack = false;
    storageService.setStoryPackId(null);
  }
}

export const storyPackLibraryService = new StoryPackLibraryService();
