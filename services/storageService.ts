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
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return null;
  }
  return globalThis.localStorage;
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

class StorageService {
  private namespace: string | null = null;
  private cloudHooks: CloudSyncHooks = {};

  public setNamespace(namespace: string | null): void {
    this.namespace = namespace && namespace.trim() ? namespace.trim() : null;
  }

  public getNamespace(): string | null {
    return this.namespace;
  }

  public setCloudSyncHooks(hooks: CloudSyncHooks): void {
    this.cloudHooks = hooks;
  }

  public getProfileKey(profileId: SaveProfileId): string {
    if (this.namespace) {
      return `${PROFILE_SAVE_PREFIX}${this.namespace}_${profileId}`;
    }
    return `${PROFILE_SAVE_PREFIX}${profileId}`;
  }

  private getActiveProfileStorageKey(): string {
    if (this.namespace) {
      return `${ACTIVE_PROFILE_KEY}_${this.namespace}`;
    }
    return ACTIVE_PROFILE_KEY;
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
      if (!options?.skipCloudSync && this.cloudHooks.onSave) {
        this.cloudHooks.onSave(targetId, payload);
      }
    } catch (e) {
      console.error('Failed to save game', e);
    }
  }

  public loadGame(profileId?: SaveProfileId): SaveData | null {
    const storage = getStorage();
    if (!storage) return null;
    const targetId = profileId || this.getActiveProfileId();
    try {
      const serialized = storage.getItem(this.getProfileKey(targetId));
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

  public clearSave(profileId?: SaveProfileId, options?: { skipCloudSync?: boolean }): void {
    const storage = getStorage();
    if (!storage) return;
    const targetId = profileId || this.getActiveProfileId();
    storage.removeItem(this.getProfileKey(targetId));
    if (!options?.skipCloudSync && this.cloudHooks.onDelete) {
      this.cloudHooks.onDelete(targetId);
    }
  }

  public getProfileSummary(profileId: SaveProfileId): SaveProfileSummary {
    const data = this.loadGame(profileId);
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

  public getAllProfileSummaries(): SaveProfileSummary[] {
    return SAVE_PROFILE_IDS.map((profileId) => this.getProfileSummary(profileId));
  }
}

export const storageService = new StorageService();
