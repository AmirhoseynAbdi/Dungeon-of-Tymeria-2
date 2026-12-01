import {
  Agent,
  WorldNode,
  GameLogEntry,
  GameSettings,
  CombatState,
  PlayerQuestState,
  StoryTreeState,
  RealmChronicleEntry,
  VariableValue,
} from '../types';

export type SaveProfileId = 'slot_1' | 'slot_2' | 'slot_3';

export const SAVE_SCHEMA_VERSION = 7 as const;

export const SAVE_PROFILE_IDS: SaveProfileId[] = ['slot_1', 'slot_2', 'slot_3'];

export const SAVE_PROFILE_LABELS: Record<SaveProfileId, string> = {
  slot_1: 'Profile 1',
  slot_2: 'Profile 2',
  slot_3: 'Profile 3',
};

export const PROFILE_SAVE_PREFIX = 'dungeon_agent_save_v7_';
const ACTIVE_PROFILE_KEY = 'dungeon_agent_active_profile_v2';
const GLOBAL_SETTINGS_KEY = 'dungeon_agent_global_settings_v1';

export interface SaveData {
  version: typeof SAVE_SCHEMA_VERSION;
  profileId?: SaveProfileId;
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  logs: GameLogEntry[];
  playerAgentId: string;
  combatState: CombatState;
  gameSettings: GameSettings;
  turnCount: number;
  timestamp: number;
  questState: PlayerQuestState;
  storyTreeState: StoryTreeState;
  factionStandings: Record<string, number>;
  realmChronicle: RealmChronicleEntry[];
  resourceNpcLastGatheredTurn: Record<string, number>;
  worldVariables?: Record<string, VariableValue>;
  seenNarrativeIds?: string[];
  hasSeenIntro?: boolean;
}

export interface SaveProfileSummary {
  profileId: SaveProfileId;
  label: string;
  isEmpty: boolean;
  characterName?: string;
  characterClass?: string;
  characterOrigin?: string;
  characterPortrait?: string;
  level?: number;
  locationName?: string;
  turnCount?: number;
  gold?: number;
  completedStoryNodes?: number;
  chronicleCount?: number;
  timestamp?: number;
}

export interface CloudSyncHooks {
  onSave?: (profileId: SaveProfileId, payload: SaveData) => void;
  onDelete?: (profileId: SaveProfileId) => void;
}

const isValidProfileId = (value: string | null | undefined): value is SaveProfileId =>
  value === 'slot_1' || value === 'slot_2' || value === 'slot_3';

const getStorage = (): Storage | null => {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    return globalThis.localStorage;
  } catch {
    return null;
  }
};

export const isValidSaveDataV7 = (value: unknown): value is SaveData => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SaveData>;
  if (candidate.version !== SAVE_SCHEMA_VERSION) return false;
  if (!candidate.agents || typeof candidate.agents !== 'object') return false;
  if (!candidate.worldNodes || typeof candidate.worldNodes !== 'object') return false;
  if (typeof candidate.playerAgentId !== 'string' || !candidate.agents[candidate.playerAgentId]) {
    return false;
  }
  return true;
};

export const DEFAULT_LEGACY_PACK_ID = 'default_tymeria';

const normalizeStoryPackKey = (packId: string | null | undefined): string | null => {
  if (!packId) return null;
  const trimmed = packId.trim();
  if (!trimmed || trimmed === DEFAULT_LEGACY_PACK_ID) return null;
  const sanitized = trimmed.replace(/[^a-zA-Z0-9_-]/g, '_');
  return sanitized || null;
};

class StorageService {
  private namespace: string | null = null;
  private storyPackId: string | null = null;
  private cloudHooks: CloudSyncHooks = {};

  public setNamespace(namespace: string | null): void {
    this.namespace = namespace && namespace.trim() ? namespace.trim() : null;
  }

  public getNamespace(): string | null {
    return this.namespace;
  }

  public setStoryPackId(packId: string | null): void {
    this.storyPackId = normalizeStoryPackKey(packId);
  }

  public getStoryPackId(): string | null {
    return this.storyPackId;
  }

  public setCloudSyncHooks(hooks: CloudSyncHooks): void {
    this.cloudHooks = hooks;
  }

  public getProfileKey(
    profileId: SaveProfileId,
    overridePackId?: string | null
  ): string {
    const resolvedPack =
      overridePackId === undefined ? this.storyPackId : normalizeStoryPackKey(overridePackId);
    const packSegment = resolvedPack ? `pack_${resolvedPack}_` : '';
    if (this.namespace) {
      return `${PROFILE_SAVE_PREFIX}${this.namespace}_${packSegment}${profileId}`;
    }
    return `${PROFILE_SAVE_PREFIX}${packSegment}${profileId}`;
  }

  private getActiveProfileStorageKey(overridePackId?: string | null): string {
    const resolvedPack =
      overridePackId === undefined ? this.storyPackId : normalizeStoryPackKey(overridePackId);
    const base = this.namespace ? `${ACTIVE_PROFILE_KEY}_${this.namespace}` : ACTIVE_PROFILE_KEY;
    return resolvedPack ? `${base}_pack_${resolvedPack}` : base;
  }

  public getActiveProfileId(): SaveProfileId {
    const storage = getStorage();
    if (!storage) return 'slot_1';
    const raw = storage.getItem(this.getActiveProfileStorageKey());
    return isValidProfileId(raw) ? raw : 'slot_1';
  }

  public setActiveProfileId(profileId: SaveProfileId): void {
    const storage = getStorage();
    if (!storage) return;
    storage.setItem(this.getActiveProfileStorageKey(), profileId);
  }

  public loadGlobalSettings(): Partial<GameSettings> | null {
    const storage = getStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(GLOBAL_SETTINGS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Partial<GameSettings>) : null;
    } catch {
      return null;
    }
  }

  public saveGlobalSettings(settings: GameSettings): void {
    const storage = getStorage();
    if (!storage) return;
    try {
      storage.setItem(GLOBAL_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  public hasSave(profileId?: SaveProfileId): boolean {
    const storage = getStorage();
    if (!storage) return false;
    const targetId = profileId || this.getActiveProfileId();
    const raw = storage.getItem(this.getProfileKey(targetId));
    if (!raw) return false;
    try {
      return isValidSaveDataV7(JSON.parse(raw));
    } catch {
      return false;
    }
  }

  public saveGame(
    data: Omit<SaveData, 'version'> & { version?: number },
    profileId?: SaveProfileId,
    options?: { skipCloudSync?: boolean }
  ): void {
    const storage = getStorage();
    if (!storage) return;
    const targetId = profileId || data.profileId || this.getActiveProfileId();
    try {
      const payload: SaveData = {
        ...data,
        version: SAVE_SCHEMA_VERSION,
        profileId: targetId,
      };
      storage.setItem(this.getProfileKey(targetId), JSON.stringify(payload));
      if (!options?.skipCloudSync && this.storyPackId === null && this.cloudHooks.onSave) {
        this.cloudHooks.onSave(targetId, payload);
      }
    } catch (e) {
      console.error('Failed to save game', e);
    }
  }

  private loadGameForKey(key: string, targetId: SaveProfileId): SaveData | null {
    const storage = getStorage();
    if (!storage) return null;
    try {
      const serialized = storage.getItem(key);
      if (!serialized) return null;
      const parsed = JSON.parse(serialized);
      if (!isValidSaveDataV7(parsed)) return null;
      return {
        ...parsed,
        profileId: targetId,
      };
    } catch (e) {
      console.error('Failed to load game', e);
      return null;
    }
  }

  public loadGame(profileId?: SaveProfileId): SaveData | null {
    const targetId = profileId || this.getActiveProfileId();
    return this.loadGameForKey(this.getProfileKey(targetId), targetId);
  }

  public clearSave(profileId?: SaveProfileId, options?: { skipCloudSync?: boolean }): void {
    const storage = getStorage();
    if (!storage) return;
    const targetId = profileId || this.getActiveProfileId();
    storage.removeItem(this.getProfileKey(targetId));
    if (!options?.skipCloudSync && this.storyPackId === null && this.cloudHooks.onDelete) {
      this.cloudHooks.onDelete(targetId);
    }
  }

  public clearAllSavesForPack(packId: string): void {
    const normalized = normalizeStoryPackKey(packId);
    if (!normalized) return; // Never wipe default pack saves via custom pack deletion
    const storage = getStorage();
    if (!storage) return;
    for (const profileId of SAVE_PROFILE_IDS) {
      storage.removeItem(this.getProfileKey(profileId, normalized));
    }
    storage.removeItem(this.getActiveProfileStorageKey(normalized));
  }

  private buildProfileSummary(profileId: SaveProfileId, data: SaveData | null): SaveProfileSummary {
    if (!data || !data.agents || !data.agents[data.playerAgentId]) {
      return {
        profileId,
        label: SAVE_PROFILE_LABELS[profileId],
        isEmpty: true,
      };
    }

    const player = data.agents[data.playerAgentId];
    const location = player.locationId ? data.worldNodes?.[player.locationId] : undefined;
    const originVal = player.variables?.origin;

    return {
      profileId,
      label: SAVE_PROFILE_LABELS[profileId],
      isEmpty: false,
      characterName: player.name,
      characterClass: player.stats?.class || 'Adventurer',
      characterOrigin: typeof originVal === 'string' ? originVal : undefined,
      characterPortrait: player.icon || 'valerius.png',
      level: player.level || player.stats?.level || 1,
      locationName: location?.name || 'The Crossroads',
      turnCount: data.turnCount || 0,
      gold: player.gold || 0,
      completedStoryNodes: data.storyTreeState?.completedNodeIds?.length || 0,
      chronicleCount: data.realmChronicle?.length || 0,
      timestamp: data.timestamp,
    };
  }

  public getProfileSummary(profileId: SaveProfileId): SaveProfileSummary {
    return this.buildProfileSummary(profileId, this.loadGame(profileId));
  }

  public getAllProfileSummaries(): SaveProfileSummary[] {
    return SAVE_PROFILE_IDS.map((profileId) => this.getProfileSummary(profileId));
  }

  public getAllProfileSummariesForPack(packId: string | null): SaveProfileSummary[] {
    const normalized = normalizeStoryPackKey(packId);
    return SAVE_PROFILE_IDS.map((profileId) => {
      const data = this.loadGameForKey(this.getProfileKey(profileId, normalized), profileId);
      return this.buildProfileSummary(profileId, data);
    });
  }
}

export const storageService = new StorageService();
