
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Agent, WorldNode, GameLogEntry, GameSettings, CombatState, GameEvent, EventOption, Spell, AgentAction } from '../types';
import { INITIAL_AGENTS, INITIAL_PLAYER } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { storageService, SaveData } from '../services/storageService';
import { statService } from '../services/statService';
import { qLearningCombatService } from '../services/qLearningCombatService';

// Logic Hooks
import { useTurnLogic } from './hooks/useTurnLogic';
import { useCombatLogic } from './hooks/useCombatLogic';
import { useInventoryLogic } from './hooks/useInventoryLogic';
import { useInteractionLogic } from './hooks/useInteractionLogic';

interface GameState {
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  logs: GameLogEntry[];
  isLoading: boolean;
  playerAgentId: string;
  activeEvent: GameEvent | null;
  activeTradePartnerId: string | null;
  combatState: CombatState;
  currentVfx: any | null;
  gameSettings: GameSettings;
  diceRollRequest: any | null;
  uiState: {
    isMapOpen: boolean;
    isInventoryOpen: boolean;
    isHeroOpen: boolean;
    isSettingsOpen: boolean;
    isSpellBookOpen: boolean;
    isTradeOpen: boolean;
    isCombatOpen: boolean;
    isAlchemyOpen: boolean;
  };
  turnCount: number;
  playerAgent: Agent | undefined;
  currentLocation: WorldNode;
}

interface GameContextType {
  state: GameState;
  actions: {
    handleReset: () => void;
    handleLoadGame: () => boolean;
    setCurrentVfx: (vfx: any) => void;
    handleAgentClick: (agentId: string) => void;
    handlePassTurn: (skipEvent?: boolean) => void;
    setUiState: React.Dispatch<React.SetStateAction<GameState['uiState']>>;
    handleEquipItem: (itemId: string, slot?: any) => void;
    handleUnequipItem: (slot: any) => void;
    handleCombatEquip: (itemId: string) => void;
    handleUseItem: (itemId: string) => void;
    handleCastSpell: (spell: Spell) => void;
    setGameSettings: React.Dispatch<React.SetStateAction<GameSettings>>;
    handleEventAction: (option: EventOption, event: GameEvent) => void;
    handleAlchemyBrew: (ingredients: string[]) => void;
    setActiveTradePartnerId: (id: string | null) => void;
    updateAgentsAfterTrade: (p: Agent, m: Agent) => void;
    handleCombatAction: (action: AgentAction) => void;
    handleCombatFlee: () => void;
    handleCombatClose: () => void;
    handleTravel: (toNodeId: string) => void;
    clearCombatVfx: () => void;
    handleRevive: () => void;
  };
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // --- STATE ---
  const [agents, setAgents] = useState<Record<string, Agent>>({});
  const [worldNodes, setWorldNodes] = useState<Record<string, WorldNode>>({});
  const [logs, setLogs] = useState<GameLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [playerAgentId, setPlayerAgentId] = useState<string>(INITIAL_PLAYER.id);
  const [activeEvent, setActiveEvent] = useState<GameEvent | null>(null);
  const [activeTradePartnerId, setActiveTradePartnerId] = useState<string | null>(null);
  const [combatState, setCombatState] = useState<CombatState>({
    isActive: false, opponentIds: [], allyIds: [], thinkingAgentId: undefined, turnCount: 0,
    combatLog: [], vfxQueue: [], vfxTimestamp: 0, floatingTexts: {}, screenShake: false, turnQueue: [], currentTurnIndex: 0
  });
  const [currentVfx, setCurrentVfx] = useState<any | null>(null);
  const [diceRollRequest, setDiceRollRequest] = useState<any | null>(null);
  const [gameSettings, setGameSettings] = useState<GameSettings>({
    controlMode: 'swipe', eventMode: 'manual', aiSpeed: 'normal', isMuted: false, isVibrationEnabled: true, fontSize: 'normal', useRLCombat: false
  });
  const [uiState, setUiState] = useState({
    isMapOpen: false, isInventoryOpen: false, isHeroOpen: false, isSettingsOpen: false, isSpellBookOpen: false, isTradeOpen: false, isCombatOpen: false, isAlchemyOpen: false
  });
  const [turnCount, setTurnCount] = useState(0);

  // Derived
  const playerAgent = agents[playerAgentId];
  const currentLocation = playerAgent ? worldNodes[playerAgent.locationId] : INITIAL_WORLD_NODES['crossroads'];

  // Refs for Hooks
  const agentsRef = useRef(agents);
  const gameSettingsRef = useRef(gameSettings);
  useEffect(() => { agentsRef.current = agents; }, [agents]);
  useEffect(() => { gameSettingsRef.current = gameSettings; }, [gameSettings]);

  // Helpers
  const addLog = useCallback((message: string, type: GameLogEntry['type'] = 'info') => {
    setLogs(prev => [
      { id: Date.now().toString() + Math.random(), timestamp: Date.now(), message, type },
      ...prev
    ].slice(0, 50));
  }, []);

  const autoSave = useCallback((currentAgents: Record<string, Agent>, currentNodes: Record<string, WorldNode>) => {
    if (!playerAgent) return;
    const saveData: SaveData = {
      agents: currentAgents, worldNodes: currentNodes, logs: logs.slice(0, 20), playerAgentId, combatState, gameSettings, turnCount, timestamp: Date.now()
    };
    storageService.saveGame(saveData);
  }, [logs, playerAgentId, combatState, gameSettings, turnCount, playerAgent]);

  // --- MODULAR HOOKS ---

  const turnLogic = useTurnLogic({
      agents, worldNodes, playerAgentId, gameSettings, 
      setAgents, setWorldNodes, setTurnCount, setActiveEvent, addLog, autoSave
  });

  const inventoryLogic = useInventoryLogic({
      agents, playerAgentId, combatState,
      setAgents, setCombatState, setCurrentVfx, addLog
  });

  const combatLogic = useCombatLogic({
      agents, playerAgentId, combatState, gameSettings,
      setAgents, setCombatState, setUiState, setCurrentVfx, addLog,
      agentsRef, gameSettingsRef, setWorldNodes, currentLocationId: currentLocation?.id
  });

  const interactionLogic = useInteractionLogic({
      agents, worldNodes, playerAgentId, currentLocation,
      setAgents, setWorldNodes, setActiveEvent, setActiveTradePartnerId, setUiState, addLog,
      startCombat: combatLogic.startCombat
  });

  const handleRevive = () => {
    if (playerAgent && playerAgent.gold >= 10) {
      setAgents(prev => {
        const next = { ...prev };
        next[playerAgentId] = {
          ...next[playerAgentId],
          gold: Math.max(0, next[playerAgentId].gold - 10),
          stats: { ...next[playerAgentId].stats, hp: next[playerAgentId].stats.maxHp }
        };
        return next;
      });
      addLog("The divinity accepts your tribute. You are revived.", 'system');
      autoSave(agents, worldNodes);
    }
  };

  // --- INIT & CORE ---

  const initGame = () => {
      const hydratedAgents = { ...INITIAL_AGENTS };
      Object.keys(hydratedAgents).forEach(key => {
          hydratedAgents[key] = statService.recalculateDerivedStats(hydratedAgents[key]);
      });
      setAgents(hydratedAgents);
      setWorldNodes(INITIAL_WORLD_NODES);
      setPlayerAgentId(INITIAL_PLAYER.id);
      setLogs([{ id: 'init_welcome', timestamp: Date.now(), message: "Welcome to Dungeon Agent. The world awaits.", type: 'system' }]);
  };

  useEffect(() => {
    const saved = storageService.loadGame();
    if (saved && saved.agents && Object.keys(saved.agents).length > 0) {
      setAgents(saved.agents);
      setWorldNodes(saved.worldNodes);
      setLogs(saved.logs);
      setPlayerAgentId(saved.playerAgentId);
      setCombatState(saved.combatState);
      setGameSettings(saved.gameSettings);
      setTurnCount(saved.turnCount || 0);
    } else {
      initGame();
    }
    qLearningCombatService.loadStaticModels(['brain.json'])
        .then(() => console.log('RL Initialized'))
        .catch(err => console.warn('RL Static Load Skipped', err));
    setIsLoading(false);
  }, []);

  const handleReset = () => {
    storageService.clearSave();
    initGame();
    setCombatState({ isActive: false, opponentIds: [], allyIds: [], thinkingAgentId: undefined, turnCount: 0, combatLog: [], vfxQueue: [], vfxTimestamp: 0, floatingTexts: {}, screenShake: false, turnQueue: [], currentTurnIndex: 0 });
    setTurnCount(0);
    setActiveEvent(null);
    setActiveTradePartnerId(null);
    setUiState(prev => ({ ...prev, isMapOpen: false, isInventoryOpen: false, isHeroOpen: false, isSettingsOpen: false, isTradeOpen: false, isCombatOpen: false }));
  };

  const handleLoadGame = () => {
    const saved = storageService.loadGame();
    if (saved && saved.agents) {
        setAgents(saved.agents);
        setWorldNodes(saved.worldNodes);
        setLogs(saved.logs);
        setPlayerAgentId(saved.playerAgentId);
        setCombatState(saved.combatState);
        setGameSettings(saved.gameSettings);
        setTurnCount(saved.turnCount || 0);
        return true;
    }
    return false;
  };

  const contextValue: GameContextType = {
    state: {
      agents, worldNodes, logs, isLoading, playerAgentId, activeEvent, activeTradePartnerId,
      combatState, currentVfx, gameSettings, diceRollRequest, uiState, turnCount, playerAgent, currentLocation
    },
    actions: {
      handleReset,
      handleLoadGame,
      setCurrentVfx,
      setUiState,
      setGameSettings,
      setActiveTradePartnerId,
      // Hook Actions
      handlePassTurn: turnLogic.handlePassTurn,
      handleTravel: turnLogic.handleTravel,
      handleEquipItem: inventoryLogic.handleEquipItem,
      handleUnequipItem: inventoryLogic.handleUnequipItem,
      handleCombatEquip: inventoryLogic.handleCombatEquip,
      handleUseItem: inventoryLogic.handleUseItem,
      handleCastSpell: inventoryLogic.handleCastSpell,
      handleAlchemyBrew: inventoryLogic.handleAlchemyBrew,
      handleCombatAction: combatLogic.handleCombatAction,
      handleCombatFlee: combatLogic.handleCombatFlee,
      handleCombatClose: combatLogic.handleCombatClose,
      clearCombatVfx: combatLogic.clearCombatVfx,
      handleAgentClick: interactionLogic.handleAgentClick,
      handleEventAction: interactionLogic.handleEventAction,
      updateAgentsAfterTrade: interactionLogic.updateAgentsAfterTrade,
      handleRevive
    }
  };

  return <GameContext.Provider value={contextValue}>{children}</GameContext.Provider>;
};
