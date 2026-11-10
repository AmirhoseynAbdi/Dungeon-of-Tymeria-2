
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  Agent,
  WorldNode,
  GameLogEntry,
  GameSettings,
  CombatState,
  GameEvent,
  EventOption,
  Spell,
  AgentAction,
  QuestDefinition,
  PlayerQuestState,
  QuestStepOption,
} from '../types';
import { INITIAL_PLAYER } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { storageService, SaveData } from '../services/storageService';
import { statService } from '../services/statService';
import { qLearningCombatService } from '../services/qLearningCombatService';
import { modService } from '../services/modService';
import { resolveNextQuestStepIndex } from '../services/questService';

// Logic Hooks
import { useTurnLogic } from './hooks/useTurnLogic';
import { useCombatLogic } from './hooks/useCombatLogic';
import { useInventoryLogic } from './hooks/useInventoryLogic';
import { useInteractionLogic } from './hooks/useInteractionLogic';

interface GameState {
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  quests: QuestDefinition[];
  questState: PlayerQuestState;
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
    isQuestJournalOpen: boolean;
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
    reloadMods: () => void;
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
    acceptQuest: (questId: string) => void;
    refuseQuest: (questId: string) => void;
    openQuestTheater: (questId: string) => void;
    closeQuestTheater: () => void;
    handleQuestStepOption: (questId: string, option: QuestStepOption) => void;
  };
}

const DEFAULT_QUEST_STATE: PlayerQuestState = {
  activeQuests: {},
  completedQuestIds: [],
  activeTheaterQuestId: null,
  refusedQuestIdsThisTurn: [],
};

const GameContext = createContext<GameContextType | undefined>(undefined);

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};

const buildHydratedInitialAgents = (): Record<string, Agent> => {
  modService.syncRuntimeRegistries();
  const merged = modService.getAllAgentsAndMobs();
  const hydrated: Record<string, Agent> = {};
  Object.keys(merged).forEach(key => {
    hydrated[key] = statService.recalculateDerivedStats(merged[key]);
  });
  return hydrated;
};

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // --- STATE ---
  const [agents, setAgents] = useState<Record<string, Agent>>(() => buildHydratedInitialAgents());
  const [worldNodes, setWorldNodes] = useState<Record<string, WorldNode>>(() => modService.getMergedWorldNodes());
  const [quests, setQuests] = useState<QuestDefinition[]>(() => modService.getMergedQuests());
  const [questState, setQuestState] = useState<PlayerQuestState>(() => ({ ...DEFAULT_QUEST_STATE }));
  const [logs, setLogs] = useState<GameLogEntry[]>(() => [
    { id: 'init_welcome', timestamp: Date.now(), message: 'Welcome to Dungeon Agent. Swipe or click cards to explore.', type: 'system' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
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
    isMapOpen: false,
    isInventoryOpen: false,
    isHeroOpen: false,
    isSettingsOpen: false,
    isSpellBookOpen: false,
    isTradeOpen: false,
    isCombatOpen: false,
    isAlchemyOpen: false,
    isQuestJournalOpen: false,
  });
  const [turnCount, setTurnCount] = useState(0);

  // Derived
  const playerAgent = agents[playerAgentId];
  const currentLocation =
    (playerAgent && worldNodes[playerAgent.locationId]) ||
    worldNodes['crossroads'] ||
    (Object.values(worldNodes) as WorldNode[])[0] ||
    INITIAL_WORLD_NODES['crossroads'];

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

  const autoSave = useCallback((currentAgents: Record<string, Agent>, currentNodes: Record<string, WorldNode>, nextQuestState?: PlayerQuestState) => {
    if (!playerAgent) return;
    const saveData: SaveData = {
      agents: currentAgents,
      worldNodes: currentNodes,
      logs: logs.slice(0, 20),
      playerAgentId,
      combatState,
      gameSettings,
      turnCount,
      timestamp: Date.now(),
      questState: nextQuestState || questState,
    };
    storageService.saveGame(saveData);
  }, [logs, playerAgentId, combatState, gameSettings, turnCount, playerAgent, questState]);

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

  // --- QUEST ACTIONS ---

  const acceptQuest = useCallback((questId: string) => {
    const quest = quests.find(q => q.id === questId);
    if (!quest) return;

    setQuestState(prev => {
      const existing = prev.activeQuests[questId];
      const nextState: PlayerQuestState = {
        ...prev,
        activeQuests: {
          ...prev.activeQuests,
          [questId]: existing || {
            questId,
            currentStepIndex: 0,
            startedAt: Date.now(),
            lastOutcomeLog: `Quest started: "${quest.title}"`,
            isCompleted: false,
          },
        },
        activeTheaterQuestId: questId,
        refusedQuestIdsThisTurn: (prev.refusedQuestIdsThisTurn || []).filter(id => id !== questId),
      };
      autoSave(agentsRef.current, worldNodes, nextState);
      return nextState;
    });

    addLog(`Quest Accepted: "${quest.title}" — ${quest.steps[0]?.objective || ''}`, 'system');
  }, [quests, addLog, autoSave, worldNodes]);

  const refuseQuest = useCallback((questId: string) => {
    const quest = quests.find(q => q.id === questId);
    setQuestState(prev => ({
      ...prev,
      refusedQuestIdsThisTurn: Array.from(new Set([...(prev.refusedQuestIdsThisTurn || []), questId])),
    }));
    if (quest) {
      addLog(`You declined "${quest.title}" for now.`, 'info');
    }
  }, [quests, addLog]);

  const openQuestTheater = useCallback((questId: string) => {
    setQuestState(prev => ({
      ...prev,
      activeTheaterQuestId: questId,
    }));
    setUiState(prev => ({ ...prev, isQuestJournalOpen: false }));
  }, []);

  const closeQuestTheater = useCallback(() => {
    setQuestState(prev => ({
      ...prev,
      activeTheaterQuestId: null,
    }));
  }, []);

  const executeQuestStepOutcome = useCallback((
    quest: QuestDefinition,
    currentStepIdx: number,
    option: QuestStepOption,
    checkPassed: boolean,
    rollSummary?: string
  ) => {
    const directive = checkPassed
      ? option.nextStepIndex
      : (option.failureNextStepIndex === 'SAME'
          ? currentStepIdx
          : option.failureNextStepIndex || option.nextStepIndex);

    const resolvedNext = resolveNextQuestStepIndex(currentStepIdx, quest.steps.length, directive);
    const isNowComplete = resolvedNext === 'COMPLETE';

    const logText = checkPassed
      ? (option.resultLog || `Completed Step ${currentStepIdx + 1}: ${quest.steps[currentStepIdx]?.title}`)
      : (option.failureLog || option.resultLog || `Struggled through Step ${currentStepIdx + 1}.`);

    const fullLog = rollSummary ? `${rollSummary} — ${logText}` : logText;
    addLog(fullLog, checkPassed ? 'info' : 'error');

    // Apply player deltas (gold, xp, hp, reward items, plus quest completion rewards)
    setAgents(prev => {
      const player = prev[playerAgentId];
      if (!player) return prev;

      let goldDelta = checkPassed ? (option.goldDelta || 0) : 0;
      let xpDelta = checkPassed ? (option.xpDelta || 0) : Math.floor((option.xpDelta || 0) * 0.5);
      let hpDelta = checkPassed ? (option.hpDelta || 0) : -(option.failureHpLoss || 0);

      const nextInventory = [...(player.inventory || [])];
      const addItemToBag = (itemId: string) => {
        const existingIdx = nextInventory.findIndex(i => i.itemId === itemId);
        if (existingIdx >= 0) {
          nextInventory[existingIdx] = {
            ...nextInventory[existingIdx],
            quantity: nextInventory[existingIdx].quantity + 1,
          };
        } else {
          nextInventory.push({ itemId, quantity: 1 });
        }
      };

      if (checkPassed && option.rewardItemId) {
        addItemToBag(option.rewardItemId);
      }

      if (isNowComplete) {
        goldDelta += quest.rewards?.gold || 0;
        xpDelta += quest.rewards?.xp || 0;
        (quest.rewards?.itemIds || []).forEach(id => addItemToBag(id));
      }

      const nextHp = Math.max(1, Math.min(player.stats.maxHp, player.stats.hp + hpDelta));
      const nextXp = player.stats.xp + xpDelta;

      const updatedPlayer: Agent = {
        ...player,
        gold: Math.max(0, player.gold + goldDelta),
        inventory: nextInventory,
        stats: {
          ...player.stats,
          hp: nextHp,
          xp: nextXp,
        },
      };

      const nextMap = {
        ...prev,
        [playerAgentId]: statService.recalculateDerivedStats(updatedPlayer),
      };
      agentsRef.current = nextMap;
      return nextMap;
    });

    if (isNowComplete) {
      addLog(
        `Quest Completed: "${quest.title}"! Rewards: +${quest.rewards.gold} Gold, +${quest.rewards.xp} XP.`,
        'loot'
      );
    }

    setQuestState(prev => {
      const prevProgress = prev.activeQuests[quest.id];
      const nextActiveQuests = { ...prev.activeQuests };

      if (isNowComplete) {
        nextActiveQuests[quest.id] = {
          ...(prevProgress || { questId: quest.id, startedAt: Date.now() }),
          currentStepIndex: quest.steps.length - 1,
          lastOutcomeLog: fullLog,
          isCompleted: true,
        };
      } else {
        nextActiveQuests[quest.id] = {
          ...(prevProgress || { questId: quest.id, startedAt: Date.now() }),
          currentStepIndex: resolvedNext,
          lastOutcomeLog: fullLog,
          isCompleted: false,
        };
      }

      const nextCompletedIds = isNowComplete
        ? Array.from(new Set([...prev.completedQuestIds, quest.id]))
        : prev.completedQuestIds;

      const nextState: PlayerQuestState = {
        ...prev,
        activeQuests: nextActiveQuests,
        completedQuestIds: nextCompletedIds,
      };
      autoSave(agentsRef.current, worldNodes, nextState);
      return nextState;
    });

    // Trigger inline combat if specified on option
    if (option.combatEnemyId) {
      const enemyTemplateId = option.combatEnemyId;
      const allKnown = modService.getAllAgentsAndMobs();
      const baseEnemy =
        agentsRef.current[enemyTemplateId] ||
        allKnown[enemyTemplateId] ||
        (Object.values(allKnown) as Agent[]).find(a => a.type === 'MONSTER');

      if (baseEnemy) {
        const combatInstanceId = `quest_foe_${enemyTemplateId}`;
        const hydratedEnemy = statService.recalculateDerivedStats({
          ...baseEnemy,
          id: combatInstanceId,
          locationId: currentLocation.id,
          stats: {
            ...baseEnemy.stats,
            hp: baseEnemy.stats.maxHp || 24,
          },
        });
        const nextAgents = {
          ...agentsRef.current,
          [combatInstanceId]: hydratedEnemy,
        };
        agentsRef.current = nextAgents;
        setAgents(nextAgents);
        combatLogic.startCombat([combatInstanceId], []);
      }
    }
  }, [playerAgentId, addLog, autoSave, worldNodes, currentLocation, combatLogic]);

  const handleQuestStepOption = useCallback((questId: string, option: QuestStepOption) => {
    const quest = quests.find(q => q.id === questId);
    if (!quest) return;
    const progress = questState.activeQuests[questId];
    const currentStepIdx = progress ? progress.currentStepIndex : 0;

    if (option.isCheck && option.checkAttribute && option.difficultyClass && playerAgent) {
      const attrKey = option.checkAttribute;
      const attrVal = playerAgent.stats[attrKey] || 10;
      const mod = Math.floor((attrVal - 10) / 2);
      const dc = option.difficultyClass;

      // Roll immediately and log clear D20 check result so narrative flow stays crisp
      const d20 = Math.floor(Math.random() * 20) + 1;
      const total = d20 + mod;
      const passed = d20 === 20 || (d20 !== 1 && total >= dc);
      const sign = mod >= 0 ? `+${mod}` : `${mod}`;
      const summary = `[${attrKey.toUpperCase()} Check: Rolled ${d20}${sign} = ${total} vs DC ${dc} · ${
        passed ? 'SUCCESS' : 'FAILED'
      }]`;

      executeQuestStepOutcome(quest, currentStepIdx, option, passed, summary);
      return;
    }

    executeQuestStepOutcome(quest, currentStepIdx, option, true);
  }, [quests, questState.activeQuests, playerAgent, executeQuestStepOutcome]);

  const handlePassTurnWithQuestRefresh = useCallback((skipEvent?: boolean) => {
    setQuestState(prev => ({
      ...prev,
      refusedQuestIdsThisTurn: [],
    }));
    turnLogic.handlePassTurn(skipEvent);
  }, [turnLogic]);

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

  const initGame = useCallback(() => {
      const hydratedAgents = buildHydratedInitialAgents();
      const mergedNodes = modService.getMergedWorldNodes();
      const mergedQuests = modService.getMergedQuests();
      setAgents(hydratedAgents);
      setWorldNodes(mergedNodes);
      setQuests(mergedQuests);
      setQuestState({ ...DEFAULT_QUEST_STATE });
      setPlayerAgentId(INITIAL_PLAYER.id);
      setLogs([{ id: 'init_welcome', timestamp: Date.now(), message: "Welcome to Dungeon Agent. The world awaits.", type: 'system' }]);
  }, []);

  const reloadMods = useCallback(() => {
      modService.syncRuntimeRegistries();
      const mergedAgents = modService.getAllAgentsAndMobs();
      const hydratedAgents: Record<string, Agent> = {};
      Object.keys(mergedAgents).forEach(key => {
        hydratedAgents[key] = statService.recalculateDerivedStats(mergedAgents[key]);
      });
      const mergedNodes = modService.getMergedWorldNodes();
      const mergedQuests = modService.getMergedQuests();
      setAgents(hydratedAgents);
      setWorldNodes(mergedNodes);
      setQuests(mergedQuests);
  }, []);

  useEffect(() => {
    modService.syncRuntimeRegistries();
    const saved = storageService.loadGame();
    if (saved && saved.agents && Object.keys(saved.agents).length > 0) {
      setAgents(saved.agents);
      setWorldNodes(saved.worldNodes);
      setLogs(saved.logs);
      setPlayerAgentId(saved.playerAgentId);
      setCombatState(saved.combatState);
      setGameSettings(saved.gameSettings);
      setTurnCount(saved.turnCount || 0);
      setQuests(modService.getMergedQuests());
      if (saved.questState) {
        setQuestState({
          ...DEFAULT_QUEST_STATE,
          ...saved.questState,
        });
      }
    } else {
      initGame();
    }
    qLearningCombatService.loadStaticModels(['brain.json'])
        .then(() => console.log('RL Initialized'))
        .catch(err => console.warn('RL Static Load Skipped', err));
    setIsLoading(false);
  }, [initGame]);

  const handleReset = () => {
    storageService.clearSave();
    initGame();
    setCombatState({ isActive: false, opponentIds: [], allyIds: [], thinkingAgentId: undefined, turnCount: 0, combatLog: [], vfxQueue: [], vfxTimestamp: 0, floatingTexts: {}, screenShake: false, turnQueue: [], currentTurnIndex: 0 });
    setTurnCount(0);
    setActiveEvent(null);
    setActiveTradePartnerId(null);
    setQuestState({ ...DEFAULT_QUEST_STATE });
    setUiState(prev => ({
      ...prev,
      isMapOpen: false,
      isInventoryOpen: false,
      isHeroOpen: false,
      isSettingsOpen: false,
      isTradeOpen: false,
      isCombatOpen: false,
      isQuestJournalOpen: false,
    }));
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
        setQuests(modService.getMergedQuests());
        if (saved.questState) {
          setQuestState({
            ...DEFAULT_QUEST_STATE,
            ...saved.questState,
          });
        }
        return true;
    }
    return false;
  };

  const contextValue: GameContextType = {
    state: {
      agents,
      worldNodes,
      quests,
      questState,
      logs,
      isLoading,
      playerAgentId,
      activeEvent,
      activeTradePartnerId,
      combatState,
      currentVfx,
      gameSettings,
      diceRollRequest,
      uiState,
      turnCount,
      playerAgent,
      currentLocation,
    },
    actions: {
      handleReset,
      handleLoadGame,
      reloadMods,
      setCurrentVfx,
      setUiState,
      setGameSettings,
      setActiveTradePartnerId,
      // Hook Actions
      handlePassTurn: handlePassTurnWithQuestRefresh,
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
      handleRevive,
      acceptQuest,
      refuseQuest,
      openQuestTheater,
      closeQuestTheater,
      handleQuestStepOption,
    }
  };

  return <GameContext.Provider value={contextValue}>{children}</GameContext.Provider>;
};

