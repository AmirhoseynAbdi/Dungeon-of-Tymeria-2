import { Agent, WorldNode, GameLogEntry, GameSettings, CombatState, PlayerQuestState } from '../types';

const SAVE_KEY = 'dungeon_agent_save_v6'; // Bumped version to force fresh start

export interface SaveData {
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  logs: GameLogEntry[];
  playerAgentId: string;
  combatState: CombatState;
  gameSettings: GameSettings;
  turnCount: number; // For meta-tracking
  timestamp: number;
  questState?: PlayerQuestState;
}

class StorageService {
  
  public hasSave(): boolean {
    return !!localStorage.getItem(SAVE_KEY);
  }

  public saveGame(data: SaveData) {
    try {
      const serialized = JSON.stringify(data);
      localStorage.setItem(SAVE_KEY, serialized);
      // console.log('Game Saved'); // Removed log spam
    } catch (e) {
      console.error('Failed to save game', e);
    }
  }

  public loadGame(): SaveData | null {
    try {
      const serialized = localStorage.getItem(SAVE_KEY);
      if (!serialized) return null;
      return JSON.parse(serialized) as SaveData;
    } catch (e) {
      console.error('Failed to load game', e);
      return null;
    }
  }

  public clearSave() {
    localStorage.removeItem(SAVE_KEY);
  }
}

export const storageService = new StorageService();
