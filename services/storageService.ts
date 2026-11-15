import { Agent, WorldNode, GameLogEntry, GameSettings, CombatState, PlayerQuestState } from '../types';

export type SaveProfileId = 'slot_1' | 'slot_2' | 'slot_3';

export const SAVE_PROFILE_IDS: SaveProfileId[] = ['slot_1', 'slot_2', 'slot_3'];

export const SAVE_PROFILE_LABELS: Record<SaveProfileId, string> = {
  slot_1: 'Profile 1',
  slot_2: 'Profile 2',
  slot_3: 'Profile 3',
};

const LEGACY_SAVE_KEY = 'dungeon_agent_save_v6';
const PROFILE_SAVE_PREFIX = 'dungeon_agent_save_v6_';
const ACTIVE_PROFILE_KEY = 'dungeon_agent_active_profile_v1';

export interface SaveData {
  profileId?: SaveProfileId;
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  logs: GameLogEntry[];
  playerAgentId: string;
  combatState: CombatState;
  gameSettings: GameSettings;
  turnCount: number; // For meta-tracking
  timestamp: number;
  questState?: PlayerQuestState;
  resourceNpcLastGatheredTurn?: Record<string, number>;
  hasSeenIntro?: boolean;
}

export interface SaveProfileSummary {
  profileId: SaveProfileId;
  label: string;
  isEmpty: boolean;
  characterName?: string;
  characterClass?: string;
  level?: number;
  locationName?: string;
  turnCount?: number;
  gold?: number;
  timestamp?: number;
}

const isValidProfileId = (value: string | null | undefined): value is SaveProfileId =>
  value === 'slot_1' || value === 'slot_2' || value === 'slot_3';

const getStorage = (): Storage | null => {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return null;
  }
  return globalThis.localStorage;
};

class StorageService {
  private getProfileKey(profileId: SaveProfileId): string {
    return `${PROFILE_SAVE_PREFIX}${profileId}`;
  }

  private migrateLegacySaveIfNeeded(storage: Storage): void {
    const legacyRaw = storage.getItem(LEGACY_SAVE_KEY);
    if (!legacyRaw) return;

    const slot1Key = this.getProfileKey('slot_1');
    if (!storage.getItem(slot1Key)) {
      storage.setItem(slot1Key, legacyRaw);
    }
    storage.removeItem(LEGACY_SAVE_KEY);
  }

  public getActiveProfileId(): SaveProfileId {
    const storage = getStorage();
    if (!storage) return 'slot_1';
    const raw = storage.getItem(ACTIVE_PROFILE_KEY);
    return isValidProfileId(raw) ? raw : 'slot_1';
  }

  public setActiveProfileId(profileId: SaveProfileId): void {
    const storage = getStorage();
    if (!storage) return;
    storage.setItem(ACTIVE_PROFILE_KEY, profileId);
  }

  public hasSave(profileId?: SaveProfileId): boolean {
    const storage = getStorage();
    if (!storage) return false;
    this.migrateLegacySaveIfNeeded(storage);
    const targetId = profileId || this.getActiveProfileId();
    return !!storage.getItem(this.getProfileKey(targetId));
  }

  public saveGame(data: SaveData, profileId?: SaveProfileId): void {
    const storage = getStorage();
    if (!storage) return;
    const targetId = profileId || data.profileId || this.getActiveProfileId();
    try {
      const payload: SaveData = {
        ...data,
        profileId: targetId,
      };
      storage.setItem(this.getProfileKey(targetId), JSON.stringify(payload));
    } catch (e) {
      console.error('Failed to save game', e);
    }
  }

  public loadGame(profileId?: SaveProfileId): SaveData | null {
    const storage = getStorage();
    if (!storage) return null;
    this.migrateLegacySaveIfNeeded(storage);
    const targetId = profileId || this.getActiveProfileId();
    try {
      const serialized = storage.getItem(this.getProfileKey(targetId));
      if (!serialized) return null;
      const parsed = JSON.parse(serialized) as SaveData;
      return {
        ...parsed,
        profileId: targetId,
      };
    } catch (e) {
      console.error('Failed to load game', e);
      return null;
    }
  }

  public clearSave(profileId?: SaveProfileId): void {
    const storage = getStorage();
    if (!storage) return;
    const targetId = profileId || this.getActiveProfileId();
    storage.removeItem(this.getProfileKey(targetId));
    if (targetId === 'slot_1') {
      storage.removeItem(LEGACY_SAVE_KEY);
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

    return {
      profileId,
      label: SAVE_PROFILE_LABELS[profileId],
      isEmpty: false,
      characterName: player.name,
      characterClass: player.stats?.class || 'Adventurer',
      level: player.level || player.stats?.level || 1,
      locationName: location?.name || 'The Crossroads',
      turnCount: data.turnCount || 0,
      gold: player.gold || 0,
      timestamp: data.timestamp,
    };
  }

  public getAllProfileSummaries(): SaveProfileSummary[] {
    return SAVE_PROFILE_IDS.map((profileId) => this.getProfileSummary(profileId));
  }
}

export const storageService = new StorageService();
