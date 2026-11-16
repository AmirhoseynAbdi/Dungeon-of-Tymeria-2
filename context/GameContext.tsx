
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  Agent,
  Attribute,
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
  EnvironmentTheme,
  EnvironmentThemeId,
  CustomBackgroundAsset,
  AmbientSoundCueId,
} from '../types';
import { INITIAL_PLAYER } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { ENVIRONMENT_THEMES } from '../static/backgroundData';
import { storageService, SaveData, SaveProfileId } from '../services/storageService';
import { statService } from '../services/statService';
import { audioService } from '../services/audioService';
import { modService } from '../services/modService';
import { populateAgentInventoryWithChance } from '../services/spawnService';
import { resolveNextQuestStepIndex } from '../services/questService';
import {
  EncounterOutcomeReport,
  buildEncounterOutcomeReport,
} from '../services/encounterOutcomeService';

// Logic Hooks
import { useTurnLogic } from './hooks/useTurnLogic';
import { useCombatLogic } from './hooks/useCombatLogic';
import { useInventoryLogic } from './hooks/useInventoryLogic';
import { useInteractionLogic } from './hooks/useInteractionLogic';
import { useEnvironmentAmbientAudio } from './hooks/useEnvironmentAmbientAudio';

interface GameState {
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  environmentThemes: Record<EnvironmentThemeId, EnvironmentTheme>;
  customBackgrounds: CustomBackgroundAsset[];
  quests: QuestDefinition[];
  questState: PlayerQuestState;
  logs: GameLogEntry[];
  isLoading: boolean;
  playerAgentId: string;
  activeEvent: GameEvent | null;
  activeEncounterOutcome: EncounterOutcomeReport | null;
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
    isLevelUpOpen: boolean;
    isTutorialsOpen: boolean;
    isIntroOpen: boolean;
  };
  turnCount: number;
  resourceNpcLastGatheredTurn: Record<string, number>;
  playerAgent: Agent | undefined;
  currentLocation: WorldNode;
  activeAmbientTheme: EnvironmentThemeId;
  activeAmbientCue: Exclude<AmbientSoundCueId, 'auto'>;
  activeAmbientLabel: string;
  activeProfileId: SaveProfileId;
}

interface GameContextType {
  state: GameState;
  actions: {
    handleReset: (profileId?: SaveProfileId) => void;
    handleLoadGame: (profileId?: SaveProfileId) => boolean;
    selectProfileAndStartNew: (profileId: SaveProfileId) => void;
    selectProfileAndLoad: (profileId: SaveProfileId) => boolean;
    deleteProfileSave: (profileId: SaveProfileId) => void;
    reloadMods: () => void;
    setCurrentVfx: (vfx: any) => void;
    handleAgentClick: (agentId: string) => void;
    handlePassTurn: (skipEvent?: boolean) => void;
    handleCampRest: () => void;
    setUiState: React.Dispatch<React.SetStateAction<GameState['uiState']>>;
    handleEquipItem: (itemId: string, slot?: any) => void;
    handleUnequipItem: (slot: any) => void;
    handleCombatEquip: (itemId: string) => void;
    handleUseItem: (itemId: string) => void;
    handleQuickEquipBest: () => { upgradedCount: number; names: string[] };
    handleCastSpell: (spell: Spell) => void;
    setGameSettings: React.Dispatch<React.SetStateAction<GameSettings>>;
    handleEventAction: (option: EventOption, event: GameEvent) => void;
    clearEncounterOutcome: () => void;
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
    handleUpgradeStat: (attribute: Attribute) => void;
    completeIntro: () => void;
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
  const itemsCatalog = modService.getMergedItems();
  const hydrated: Record<string, Agent> = {};
  Object.keys(merged).forEach(key => {
    const withChanceLoot = populateAgentInventoryWithChance(merged[key], itemsCatalog, 2);
    hydrated[key] = statService.recalculateDerivedStats(withChanceLoot);
  });
  return hydrated;
};

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // --- STATE ---
  const [agents, setAgents] = useState<Record<string, Agent>>(() => buildHydratedInitialAgents());
  const [worldNodes, setWorldNodes] = useState<Record<string, WorldNode>>(() => modService.getMergedWorldNodes());
  const [environmentThemes] = useState<Record<EnvironmentThemeId, EnvironmentTheme>>(() => ({ ...ENVIRONMENT_THEMES }));
  const [customBackgrounds, setCustomBackgrounds] = useState<CustomBackgroundAsset[]>(() => modService.getCustomBackgrounds());
  const [quests, setQuests] = useState<QuestDefinition[]>(() => modService.getMergedQuests());
  const [questState, setQuestState] = useState<PlayerQuestState>(() => ({ ...DEFAULT_QUEST_STATE }));
  const [logs, setLogs] = useState<GameLogEntry[]>(() => [
    { id: 'init_welcome', timestamp: Date.now(), message: 'Welcome to Dungeon Agent. Swipe or click cards to explore.', type: 'system' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [playerAgentId, setPlayerAgentId] = useState<string>(INITIAL_PLAYER.id);
  const [activeEvent, setActiveEvent] = useState<GameEvent | null>(null);
  const [activeEncounterOutcome, setActiveEncounterOutcome] = useState<EncounterOutcomeReport | null>(null);
  const [activeTradePartnerId, setActiveTradePartnerId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('trade');
      if (p) return p === '1' ? 'npc_merchant_eldric' : p;
    }
    return null;
  });
  const [combatState, setCombatState] = useState<CombatState>({
    isActive: false, opponentIds: [], allyIds: [], thinkingAgentId: undefined, turnCount: 0,
    combatLog: [], vfxQueue: [], vfxTimestamp: 0, floatingTexts: {}, screenShake: false, turnQueue: [], currentTurnIndex: 0
  });
  const [currentVfx, setCurrentVfx] = useState<any | null>(null);
  const [diceRollRequest, setDiceRollRequest] = useState<any | null>(null);
  const [gameSettings, setGameSettings] = useState<GameSettings>({
    controlMode: 'swipe',
    eventMode: 'manual',
    diceSpeed: 'normal',
    isMuted: false,
    masterVolume: 85,
    sfxVolume: 80,
    ambientVolume: 70,
    isSfxMuted: false,
    isAmbientMuted: false,
    ambientCadence: 'auto',
    combatDucking: true,
    isVibrationEnabled: true,
    fontSize: 'normal',
  });
  const [uiState, setUiState] = useState(() => {
    const hasTradeParam = typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('trade'));
    return {
      isMapOpen: false,
      isInventoryOpen: false,
      isHeroOpen: false,
      isSettingsOpen: false,
      isSpellBookOpen: false,
      isTradeOpen: hasTradeParam,
      isCombatOpen: false,
      isAlchemyOpen: false,
      isQuestJournalOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: false,
    };
  });
  const [turnCount, setTurnCount] = useState(0);
  const [resourceNpcLastGatheredTurn, setResourceNpcLastGatheredTurn] = useState<Record<string, number>>({});
  const [activeProfileId, setActiveProfileId] = useState<SaveProfileId>(() => storageService.getActiveProfileId());

  // Derived
  const playerAgent = agents[playerAgentId];
  const currentLocation =
    (playerAgent && worldNodes[playerAgent.locationId]) ||
    worldNodes['crossroads'] ||
    (Object.values(worldNodes) as WorldNode[])[0] ||
    INITIAL_WORLD_NODES['crossroads'];

  // Refs for Hooks
  const agentsRef = useRef(agents);
  const worldNodesRef = useRef(worldNodes);
  const gameSettingsRef = useRef(gameSettings);
  const activeProfileIdRef = useRef(activeProfileId);
  const turnCountRef = useRef(turnCount);
  const resourceNpcLastGatheredTurnRef = useRef(resourceNpcLastGatheredTurn);
  const questStateRef = useRef(questState);
  const logsRef = useRef(logs);
  const hasSeenIntroRef = useRef<boolean>(true);
  useEffect(() => { agentsRef.current = agents; }, [agents]);
  useEffect(() => { worldNodesRef.current = worldNodes; }, [worldNodes]);
  useEffect(() => { gameSettingsRef.current = gameSettings; }, [gameSettings]);
  useEffect(() => { activeProfileIdRef.current = activeProfileId; }, [activeProfileId]);
  useEffect(() => { turnCountRef.current = turnCount; }, [turnCount]);
  useEffect(() => { resourceNpcLastGatheredTurnRef.current = resourceNpcLastGatheredTurn; }, [resourceNpcLastGatheredTurn]);
  useEffect(() => { questStateRef.current = questState; }, [questState]);
  useEffect(() => { logsRef.current = logs; }, [logs]);

  // Helpers
  const addLog = useCallback((message: string, type: GameLogEntry['type'] = 'info') => {
    setLogs(prev => {
      const nextLogs = [
        { id: Date.now().toString() + Math.random(), timestamp: Date.now(), message, type },
        ...prev
      ].slice(0, 50);
      logsRef.current = nextLogs;
      return nextLogs;
    });
  }, []);

  const advanceTurn = useCallback(() => {
    const nextTurn = turnCountRef.current + 1;
    turnCountRef.current = nextTurn;
    setTurnCount(nextTurn);
    return nextTurn;
  }, []);

  const autoSave = useCallback((
    currentAgents: Record<string, Agent>,
    currentNodes?: Record<string, WorldNode>,
    nextQuestState?: PlayerQuestState,
    nextTurnCount?: number,
    nextLastGatheredMap?: Record<string, number>
  ) => {
    const resolvedPlayer = currentAgents[playerAgentId] || playerAgent;
    if (!resolvedPlayer) return;
    const targetProfileId = activeProfileIdRef.current;
    const resolvedTurnCount = typeof nextTurnCount === 'number' ? nextTurnCount : turnCountRef.current;
    const resolvedLastGathered = nextLastGatheredMap || resourceNpcLastGatheredTurnRef.current;
    if (nextLastGatheredMap) {
      resourceNpcLastGatheredTurnRef.current = nextLastGatheredMap;
    }
    const resolvedQuestState = nextQuestState || questStateRef.current;
    if (nextQuestState) {
      questStateRef.current = nextQuestState;
    }
    const saveData: SaveData = {
      profileId: targetProfileId,
      agents: currentAgents,
      worldNodes: currentNodes || worldNodesRef.current,
      logs: logsRef.current.slice(0, 20),
      playerAgentId,
      combatState,
      gameSettings: gameSettingsRef.current,
      turnCount: resolvedTurnCount,
      timestamp: Date.now(),
      questState: resolvedQuestState,
      resourceNpcLastGatheredTurn: resolvedLastGathered,
      hasSeenIntro: hasSeenIntroRef.current,
    };
    storageService.saveGame(saveData, targetProfileId);
  }, [playerAgentId, combatState, playerAgent]);

  // --- MODULAR HOOKS ---

  const turnLogic = useTurnLogic({
      agents, worldNodes, playerAgentId, gameSettings, 
      setAgents, setWorldNodes, advanceTurn, setActiveEvent, addLog, autoSave
  });

  const inventoryLogic = useInventoryLogic({
      agents, playerAgentId, combatState,
      setAgents, setCombatState, setCurrentVfx, addLog
  });

  const combatLogic = useCombatLogic({
      agents, playerAgentId, combatState, gameSettings,
      setAgents, setCombatState, setUiState, setCurrentVfx, setDiceRollRequest, addLog,
      agentsRef, gameSettingsRef, setWorldNodes, currentLocationId: currentLocation?.id,
      onSaveProgress: (nextAgents, nextNodes) => autoSave(nextAgents, nextNodes)
  });

  const interactionLogic = useInteractionLogic({
      agents, worldNodes, playerAgentId, currentLocation,
      currentTurn: turnCount,
      resourceNpcLastGatheredTurn,
      setResourceNpcLastGatheredTurn,
      setAgents, setWorldNodes, setActiveEvent, setActiveTradePartnerId, setUiState,
      setDiceRollRequest,
      setActiveEncounterOutcome,
      addLog,
      startCombat: combatLogic.startCombat,
      onSaveProgress: (nextAgents, nextNodes, nextLastGathered) =>
        autoSave(nextAgents, nextNodes, undefined, undefined, nextLastGathered)
  });

  const { activeAmbientTheme, activeAmbientCue, activeAmbientProfile } = useEnvironmentAmbientAudio({
    currentLocation,
    environmentThemes,
    isMuted: gameSettings.isMuted,
    masterVolume: gameSettings.masterVolume,
    sfxVolume: gameSettings.sfxVolume,
    ambientVolume: gameSettings.ambientVolume,
    isSfxMuted: gameSettings.isSfxMuted,
    isAmbientMuted: gameSettings.isAmbientMuted,
    ambientCadence: gameSettings.ambientCadence,
    combatDucking: gameSettings.combatDucking,
    isCombatOpen: uiState.isCombatOpen,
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
    const currentPlayer = agentsRef.current[playerAgentId];
    if (currentPlayer) {
      let goldDelta = checkPassed ? (option.goldDelta || 0) : 0;
      let xpDelta = checkPassed ? (option.xpDelta || 0) : Math.floor((option.xpDelta || 0) * 0.5);
      let hpDelta = checkPassed ? (option.hpDelta || 0) : -(option.failureHpLoss || 0);

      const nextInventory = [...(currentPlayer.inventory || [])];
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

      const nextHp = Math.max(1, Math.min(currentPlayer.stats.maxHp, currentPlayer.stats.hp + hpDelta));
      const updatedBeforeXp: Agent = {
        ...currentPlayer,
        gold: Math.max(0, currentPlayer.gold + goldDelta),
        inventory: nextInventory,
        stats: {
          ...currentPlayer.stats,
          hp: nextHp,
        },
      };

      const { updatedAgent: leveledPlayer, levelsGained, pointsGained } = statService.grantXp(
        updatedBeforeXp,
        xpDelta
      );

      const nextMap = {
        ...agentsRef.current,
        [playerAgentId]: leveledPlayer,
      };
      agentsRef.current = nextMap;
      setAgents(nextMap);

      if (levelsGained > 0) {
        addLog(
          `Level Up! Reached Level ${leveledPlayer.level} (+${pointsGained} Stat Points).`,
          'loot'
        );
        if (!option.combatEnemyId) {
          setUiState((prevUi) => ({ ...prevUi, isLevelUpOpen: true }));
        }
      }
    }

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
      const sign = mod >= 0 ? `+${mod}` : `${mod}`;

      setDiceRollRequest({
        title: `${option.label} · ${attrKey.toUpperCase()} Check`,
        subtitle: quest.title,
        attribute: attrKey.toUpperCase(),
        minRoll: 1,
        maxRoll: 20,
        rangeLabel: '1-20',
        modifier: mod,
        dc,
        targetLabel: 'DC',
        onComplete: (d20: number, total: number) => {
          setDiceRollRequest(null);
          const passed = d20 === 20 || (d20 !== 1 && total >= dc);
          const summary = `[${attrKey.toUpperCase()} Check (1-20): Rolled ${d20}${sign} = ${total} vs DC ${dc} · ${
            passed ? 'SUCCESS' : 'FAILED'
          }]`;
          executeQuestStepOutcome(quest, currentStepIdx, option, passed, summary);
        },
      });
      return;
    }

    executeQuestStepOutcome(quest, currentStepIdx, option, true);
  }, [quests, questState.activeQuests, playerAgent, executeQuestStepOutcome]);

  const handlePassTurnWithQuestRefresh = useCallback((_skipEvent?: boolean) => {
    setActiveEncounterOutcome(null);
    setQuestState(prev => ({
      ...prev,
      refusedQuestIdsThisTurn: [],
    }));
    turnLogic.handlePassTurn();
  }, [turnLogic]);

  const handleCampRest = useCallback(() => {
    const restResult = turnLogic.handleCampRest();
    if (!restResult) return;
    setQuestState(prev => ({
      ...prev,
      refusedQuestIdsThisTurn: [],
    }));
    setActiveEncounterOutcome(
      buildEncounterOutcomeReport({
        beforePlayer: restResult.beforePlayer,
        afterPlayer: restResult.afterPlayer,
        targetAgent: {
          ...restResult.beforePlayer,
          id: `camp_${restResult.location?.id || 'realm'}`,
          name: `${restResult.location?.name || 'Wilderness'} Camp`,
          icon: restResult.beforePlayer.icon,
        },
        actionLabel: 'Rest & Make Camp',
        logs: restResult.logs,
        success: true,
      })
    );
  }, [turnLogic]);

  const clearEncounterOutcome = useCallback(() => {
    setActiveEncounterOutcome(null);
  }, []);

  const handleRevive = () => {
    const currentPlayer = agentsRef.current[playerAgentId];
    if (currentPlayer && currentPlayer.gold >= 10) {
      const nextAgents = {
        ...agentsRef.current,
        [playerAgentId]: {
          ...currentPlayer,
          gold: Math.max(0, currentPlayer.gold - 10),
          stats: { ...currentPlayer.stats, hp: currentPlayer.stats.maxHp }
        }
      };
      agentsRef.current = nextAgents;
      setAgents(nextAgents);
      addLog("The divinity accepts your tribute. You are revived.", 'system');
      autoSave(nextAgents, worldNodesRef.current);
    }
  };

  const handleUpgradeStat = useCallback((attribute: Attribute) => {
    const currentPlayer = agentsRef.current[playerAgentId];
    if (!currentPlayer) return;

    const { updatedAgent, applied } = statService.upgradeAttribute(currentPlayer, attribute);
    if (!applied) return;

    const nextAgents = {
      ...agentsRef.current,
      [playerAgentId]: updatedAgent,
    };
    agentsRef.current = nextAgents;
    setAgents(nextAgents);
    autoSave(nextAgents, worldNodes);
    audioService.playUiSound('success');
    addLog(`Upgraded ${attribute.toUpperCase()} to ${updatedAgent.stats[attribute]}.`, 'loot');
  }, [playerAgentId, worldNodes, autoSave, addLog]);

  const completeIntro = useCallback(() => {
    hasSeenIntroRef.current = true;
    setUiState((prev) => ({ ...prev, isIntroOpen: false }));
    autoSave(agentsRef.current, worldNodesRef.current);
  }, [autoSave]);

  // --- INIT & CORE ---

  const initGame = useCallback(() => {
      const hydratedAgents = buildHydratedInitialAgents();
      const mergedNodes = modService.getMergedWorldNodes();
      const mergedQuests = modService.getMergedQuests();
      const welcomeLogs: GameLogEntry[] = [{ id: 'init_welcome', timestamp: Date.now(), message: "Welcome to Dungeon Agent. The world awaits.", type: 'system' }];
      agentsRef.current = hydratedAgents;
      worldNodesRef.current = mergedNodes;
      setAgents(hydratedAgents);
      setWorldNodes(mergedNodes);
      setQuests(mergedQuests);
      setQuestState({ ...DEFAULT_QUEST_STATE });
      setPlayerAgentId(INITIAL_PLAYER.id);
      setLogs(welcomeLogs);
      setActiveEncounterOutcome(null);
      return { hydratedAgents, mergedNodes, welcomeLogs };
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
      setCustomBackgrounds(modService.getCustomBackgrounds());
      setQuests(mergedQuests);
  }, []);

  const applyLoadedSave = useCallback((saved: SaveData, targetProfileId: SaveProfileId) => {
    const baselineAgents = modService.getAllAgentsAndMobs();
    const normalizedAgents: Record<string, Agent> = {};
    Object.entries(saved.agents).forEach(([id, ag]) => {
      const base = baselineAgents[id];
      const mergedAgent: Agent = base
        ? {
            ...ag,
            type: base.type === 'RESOURCE_NPC' ? 'RESOURCE_NPC' : ag.type,
            resourceConfig: ag.resourceConfig || base.resourceConfig,
            dialogues: Array.isArray(ag.dialogues) && ag.dialogues.length > 0 ? ag.dialogues : base.dialogues,
          }
        : ag;
      normalizedAgents[id] = statService.recalculateDerivedStats(mergedAgent);
    });
    const nextQuestState: PlayerQuestState = {
      ...DEFAULT_QUEST_STATE,
      ...(saved.questState || {}),
    };
    const nextTurnCount = saved.turnCount || 0;
    const nextLastGathered = { ...(saved.resourceNpcLastGatheredTurn || {}) };
    agentsRef.current = normalizedAgents;
    worldNodesRef.current = saved.worldNodes;
    questStateRef.current = nextQuestState;
    logsRef.current = saved.logs;
    turnCountRef.current = nextTurnCount;
    resourceNpcLastGatheredTurnRef.current = nextLastGathered;
    setActiveProfileId(targetProfileId);
    activeProfileIdRef.current = targetProfileId;
    storageService.setActiveProfileId(targetProfileId);
    setAgents(normalizedAgents);
    setWorldNodes(saved.worldNodes);
    setLogs(saved.logs);
    setPlayerAgentId(saved.playerAgentId);
    setCombatState(saved.combatState);
    setGameSettings((prev) => ({
      ...prev,
      diceSpeed: 'normal',
      masterVolume: 85,
      sfxVolume: 80,
      ambientVolume: 70,
      isSfxMuted: false,
      isAmbientMuted: false,
      ambientCadence: 'auto',
      combatDucking: true,
      ...(saved.gameSettings || {}),
    }));
    setTurnCount(nextTurnCount);
    setResourceNpcLastGatheredTurn(nextLastGathered);
    setActiveEvent(null);
    setActiveEncounterOutcome(null);
    setActiveTradePartnerId(null);
    setQuests(modService.getMergedQuests());
    const isAutostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    const hasSeenIntro = saved.hasSeenIntro !== false;
    hasSeenIntroRef.current = hasSeenIntro;
    setQuestState(nextQuestState);
    setUiState({
      isMapOpen: false,
      isInventoryOpen: false,
      isHeroOpen: false,
      isSettingsOpen: false,
      isSpellBookOpen: false,
      isTradeOpen: false,
      isCombatOpen: Boolean(saved.combatState?.isActive),
      isAlchemyOpen: false,
      isQuestJournalOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: !hasSeenIntro && !isAutostart,
    });
  }, []);

  useEffect(() => {
    modService.syncRuntimeRegistries();
    const initialProfileId = storageService.getActiveProfileId();
    setActiveProfileId(initialProfileId);
    activeProfileIdRef.current = initialProfileId;
    const saved = storageService.loadGame(initialProfileId);
    if (saved && saved.agents && Object.keys(saved.agents).length > 0) {
      applyLoadedSave(saved, initialProfileId);
    } else {
      initGame();
    }
    if (typeof window !== 'undefined') {
      const tradeParam = new URLSearchParams(window.location.search).get('trade');
      if (tradeParam) {
        const partnerId = tradeParam === '1' ? 'npc_merchant_eldric' : tradeParam;
        setActiveTradePartnerId(partnerId);
        setUiState((prev) => ({ ...prev, isTradeOpen: true, isIntroOpen: false }));
      }
    }
    setIsLoading(false);
  }, [initGame, applyLoadedSave]);

  const handleReset = useCallback((profileId?: SaveProfileId) => {
    const targetId = profileId || activeProfileIdRef.current;
    storageService.setActiveProfileId(targetId);
    setActiveProfileId(targetId);
    activeProfileIdRef.current = targetId;
    storageService.clearSave(targetId);
    initGame();
    const emptyCombat: CombatState = { isActive: false, opponentIds: [], allyIds: [], thinkingAgentId: undefined, turnCount: 0, combatLog: [], vfxQueue: [], vfxTimestamp: 0, floatingTexts: {}, screenShake: false, turnQueue: [], currentTurnIndex: 0 };
    turnCountRef.current = 0;
    resourceNpcLastGatheredTurnRef.current = {};
    questStateRef.current = { ...DEFAULT_QUEST_STATE };
    setCombatState(emptyCombat);
    setTurnCount(0);
    setResourceNpcLastGatheredTurn({});
    setActiveEvent(null);
    setActiveEncounterOutcome(null);
    setActiveTradePartnerId(null);
    hasSeenIntroRef.current = true;
    setQuestState({ ...DEFAULT_QUEST_STATE });
    setUiState({
      isMapOpen: false,
      isInventoryOpen: false,
      isHeroOpen: false,
      isSettingsOpen: false,
      isSpellBookOpen: false,
      isTradeOpen: false,
      isCombatOpen: false,
      isAlchemyOpen: false,
      isQuestJournalOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: false,
    });
  }, [initGame]);

  const selectProfileAndStartNew = useCallback((profileId: SaveProfileId) => {
    storageService.setActiveProfileId(profileId);
    setActiveProfileId(profileId);
    activeProfileIdRef.current = profileId;
    storageService.clearSave(profileId);
    const { hydratedAgents, mergedNodes, welcomeLogs } = initGame();
    const emptyCombat: CombatState = { isActive: false, opponentIds: [], allyIds: [], thinkingAgentId: undefined, turnCount: 0, combatLog: [], vfxQueue: [], vfxTimestamp: 0, floatingTexts: {}, screenShake: false, turnQueue: [], currentTurnIndex: 0 };
    turnCountRef.current = 0;
    resourceNpcLastGatheredTurnRef.current = {};
    questStateRef.current = { ...DEFAULT_QUEST_STATE };
    logsRef.current = welcomeLogs;
    setCombatState(emptyCombat);
    setTurnCount(0);
    setResourceNpcLastGatheredTurn({});
    setActiveEvent(null);
    setActiveEncounterOutcome(null);
    setActiveTradePartnerId(null);
    hasSeenIntroRef.current = false;
    setQuestState({ ...DEFAULT_QUEST_STATE });
    setUiState({
      isMapOpen: false,
      isInventoryOpen: false,
      isHeroOpen: false,
      isSettingsOpen: false,
      isSpellBookOpen: false,
      isTradeOpen: false,
      isCombatOpen: false,
      isAlchemyOpen: false,
      isQuestJournalOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: true,
    });
    storageService.saveGame({
      profileId,
      agents: hydratedAgents,
      worldNodes: mergedNodes,
      logs: welcomeLogs,
      playerAgentId: INITIAL_PLAYER.id,
      combatState: emptyCombat,
      gameSettings: gameSettingsRef.current,
      turnCount: 0,
      timestamp: Date.now(),
      questState: { ...DEFAULT_QUEST_STATE },
      resourceNpcLastGatheredTurn: {},
      hasSeenIntro: false,
    }, profileId);
  }, [initGame]);

  const handleLoadGame = useCallback((profileId?: SaveProfileId) => {
    const targetId = profileId || activeProfileIdRef.current;
    const saved = storageService.loadGame(targetId);
    if (saved && saved.agents) {
        applyLoadedSave(saved, targetId);
        return true;
    }
    return false;
  }, [applyLoadedSave]);

  const selectProfileAndLoad = useCallback((profileId: SaveProfileId) => {
    storageService.setActiveProfileId(profileId);
    setActiveProfileId(profileId);
    activeProfileIdRef.current = profileId;
    const saved = storageService.loadGame(profileId);
    if (saved && saved.agents && Object.keys(saved.agents).length > 0) {
      applyLoadedSave(saved, profileId);
      return true;
    }
    selectProfileAndStartNew(profileId);
    return false;
  }, [applyLoadedSave, selectProfileAndStartNew]);

  const deleteProfileSave = useCallback((profileId: SaveProfileId) => {
    storageService.clearSave(profileId);
    if (activeProfileIdRef.current === profileId) {
      initGame();
      turnCountRef.current = 0;
      resourceNpcLastGatheredTurnRef.current = {};
      questStateRef.current = { ...DEFAULT_QUEST_STATE };
      setTurnCount(0);
      setResourceNpcLastGatheredTurn({});
      setActiveEvent(null);
      setActiveEncounterOutcome(null);
      setActiveTradePartnerId(null);
      setCombatState({ isActive: false, opponentIds: [], allyIds: [], thinkingAgentId: undefined, turnCount: 0, combatLog: [], vfxQueue: [], vfxTimestamp: 0, floatingTexts: {}, screenShake: false, turnQueue: [], currentTurnIndex: 0 });
    }
  }, [initGame]);

  const handleTravelWithClear = useCallback((toNodeId: string) => {
    setActiveEncounterOutcome(null);
    turnLogic.handleTravel(toNodeId);
  }, [turnLogic]);

  const contextValue: GameContextType = {
    state: {
      agents,
      worldNodes,
      environmentThemes,
      customBackgrounds,
      quests,
      questState,
      logs,
      isLoading,
      playerAgentId,
      activeEvent,
      activeEncounterOutcome,
      activeTradePartnerId,
      combatState,
      currentVfx,
      gameSettings,
      diceRollRequest,
      uiState,
      turnCount,
      resourceNpcLastGatheredTurn,
      playerAgent,
      currentLocation,
      activeAmbientTheme,
      activeAmbientCue,
      activeAmbientLabel: activeAmbientProfile.label,
      activeProfileId,
    },
    actions: {
      handleReset,
      handleLoadGame,
      selectProfileAndStartNew,
      selectProfileAndLoad,
      deleteProfileSave,
      reloadMods,
      setCurrentVfx,
      setUiState,
      setGameSettings,
      setActiveTradePartnerId,
      // Hook Actions
      handlePassTurn: handlePassTurnWithQuestRefresh,
      handleCampRest,
      handleTravel: handleTravelWithClear,
      handleEquipItem: inventoryLogic.handleEquipItem,
      handleUnequipItem: inventoryLogic.handleUnequipItem,
      handleCombatEquip: inventoryLogic.handleCombatEquip,
      handleUseItem: inventoryLogic.handleUseItem,
      handleQuickEquipBest: inventoryLogic.handleQuickEquipBest,
      handleCastSpell: inventoryLogic.handleCastSpell,
      handleAlchemyBrew: inventoryLogic.handleAlchemyBrew,
      handleCombatAction: combatLogic.handleCombatAction,
      handleCombatFlee: combatLogic.handleCombatFlee,
      handleCombatClose: combatLogic.handleCombatClose,
      clearCombatVfx: combatLogic.clearCombatVfx,
      handleAgentClick: interactionLogic.handleAgentClick,
      handleEventAction: interactionLogic.handleEventAction,
      clearEncounterOutcome,
      updateAgentsAfterTrade: interactionLogic.updateAgentsAfterTrade,
      handleRevive,
      acceptQuest,
      refuseQuest,
      openQuestTheater,
      closeQuestTheater,
      handleQuestStepOption,
      handleUpgradeStat,
      completeIntro,
    }
  };

  return <GameContext.Provider value={contextValue}>{children}</GameContext.Provider>;
};

