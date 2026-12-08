
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  ActionOutcome,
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
  StoryTreeNode,
  StoryTreeState,
  StoryWorldChange,
  FactionDefinition,
  RealmChronicleEntry,
  EnvironmentTheme,
  EnvironmentThemeId,
  CustomBackgroundAsset,
  AmbientSoundCueId,
  VariableValue,
  NarrativeScene,
  NarrativeTriggerType,
  StoryPackManifest,
} from '../types';
import { normalizeAgentVariables } from '../services/variableEngine';
import { hasConfiguredOutcome } from '../services/actionService';
import { INITIAL_PLAYER } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { ENVIRONMENT_THEMES } from '../static/backgroundData';
import {
  storageService,
  SaveData,
  SaveProfileId,
  SAVE_SCHEMA_VERSION,
} from '../services/storageService';
import { statService } from '../services/statService';
import { audioService } from '../services/audioService';
import { AmbientGameState } from '../services/AmbientAudioManager';
import { modService } from '../services/modService';
import { assetService } from '../services/assetService';
import { applyPackWorldNodeOverlay } from '../services/packContentService';
import { storyPackLibraryService } from '../services/storyPackLibraryService';
import { ITEM_DEFINITIONS } from '../static/itemData';
import {
  IntroConsumableGrant,
  IntroGearGrant,
  IntroMode,
  IntroSequenceConfig,
  applyIntroGearGrantsToAgent,
  collectAllIntroGearGrants,
} from '../services/introSequenceService';
import type { IntroCompletionPayload } from '../components/IntroSequenceModal';
import { populateAgentInventoryWithChance } from '../services/spawnService';
import {
  resolveCurrentQuestStep,
  resolveNextQuestStep,
} from '../services/questService';
import {
  activateStoryNode,
  buildEventForStoryNode,
  createInitialStoryTreeState,
  normalizeStoryTreeState,
} from '../services/storyTreeService';
import {
  appendChronicleEntry,
  applyFactionChangesFromWorldChanges,
  applyFactionStandingDelta,
  applyQuestWorldImpact,
  createInitialFactionStandings,
  createInitialRealmChronicle,
  normalizeFactionStandings,
} from '../services/realmService';
import { findTriggeredNarrative } from '../services/narrativeService';
import {
  EncounterOutcomeReport,
  buildEncounterOutcomeReport,
} from '../services/encounterOutcomeService';
import {
  CharacterDraft,
  applyOriginWorldImpacts,
  buildCustomPlayerAgent,
  getClassPreset,
  getOriginPreset,
} from '../services/characterCreatorService';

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
  storyNodes: StoryTreeNode[];
  storyTreeState: StoryTreeState;
  factions: FactionDefinition[];
  factionStandings: Record<string, number>;
  worldVariables: Record<string, VariableValue>;
  realmChronicle: RealmChronicleEntry[];
  narratives: NarrativeScene[];
  seenNarrativeIds: string[];
  activeNarrative: NarrativeScene | null;
  focusedMapLocationId: string | null;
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
    isChronicleOpen: boolean;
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
  activeAmbientState: AmbientGameState;
  activeAmbientLoopLabel: string;
  activeProfileId: SaveProfileId;
  activeStoryPack: StoryPackManifest;
  packVersion: number;
  introConfig: IntroSequenceConfig;
  introMode: IntroMode;
}

interface GameContextType {
  state: GameState;
  actions: {
    handleReset: (profileId?: SaveProfileId) => void;
    handleLoadGame: (profileId?: SaveProfileId) => boolean;
    selectProfileAndStartNew: (profileId: SaveProfileId, characterDraft?: CharacterDraft) => void;
    selectProfileAndLoad: (profileId: SaveProfileId) => boolean;
    deleteProfileSave: (profileId: SaveProfileId) => void;
    reloadMods: () => void;
    switchStoryPack: (packId: string) => Promise<void>;
    syncActiveStoryPackState: () => void;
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
    dismissActiveEvent: () => void;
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
    chooseStoryNode: (nodeId: string) => void;
    openMapAtLocation: (locationId: string) => void;
    clearFocusedMapLocation: () => void;
    handleUpgradeStat: (attribute: Attribute) => void;
    claimIntroGear: (gear: IntroGearGrant, bonusConsumables?: IntroConsumableGrant[]) => void;
    openIntroReplay: () => void;
    completeIntro: (payload?: IntroCompletionPayload) => void;
    openNarrative: (sceneOrId: NarrativeScene | string) => void;
    closeNarrative: () => void;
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
  storyPackLibraryService.bootstrapSync();
  modService.syncRuntimeRegistries();
  const merged = modService.getAllAgentsAndMobs();
  const itemsCatalog = modService.getMergedItems();
  const hydrated: Record<string, Agent> = {};
  Object.keys(merged).forEach(key => {
    const withChanceLoot = populateAgentInventoryWithChance(merged[key], itemsCatalog, 2);
    const recalculated = statService.recalculateDerivedStats(withChanceLoot);
    hydrated[key] = {
      ...recalculated,
      variables: normalizeAgentVariables(recalculated),
    };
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
  const [storyNodes, setStoryNodes] = useState<StoryTreeNode[]>(() => modService.getMergedStoryNodes());
  const [storyTreeState, setStoryTreeState] = useState<StoryTreeState>(() => createInitialStoryTreeState());
  const [factions, setFactions] = useState<FactionDefinition[]>(() => modService.getMergedFactions());
  const [factionStandings, setFactionStandings] = useState<Record<string, number>>(() =>
    createInitialFactionStandings(modService.getMergedFactions())
  );
  const [worldVariables, setWorldVariables] = useState<Record<string, VariableValue>>({});
  const [realmChronicle, setRealmChronicle] = useState<RealmChronicleEntry[]>(() =>
    createInitialRealmChronicle()
  );
  const [narratives, setNarratives] = useState<NarrativeScene[]>(() => modService.getMergedNarratives());
  const [seenNarrativeIds, setSeenNarrativeIds] = useState<string[]>([]);
  const [activeNarrative, setActiveNarrative] = useState<NarrativeScene | null>(null);
  const [focusedMapLocationId, setFocusedMapLocationId] = useState<string | null>(null);
  const [logs, setLogs] = useState<GameLogEntry[]>(() => [
    { id: 'init_welcome', timestamp: Date.now(), message: 'Welcome to Side Story. Swipe or click cards to explore.', type: 'system' }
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
  const [gameSettings, setGameSettings] = useState<GameSettings>(() => ({
    controlMode: 'swipe',
    eventMode: 'manual',
    diceSpeed: 'normal',
    isMuted: false,
    masterVolume: 85,
    sfxVolume: 80,
    ambientVolume: 70,
    isSfxMuted: false,
    isAmbientMuted: false,
    ambientEnvironmentsEnabled: true,
    ambientCadence: 'auto',
    combatDucking: true,
    isVibrationEnabled: true,
    fontSize: 'normal',
    fontFamily: 'pixel',
    ...(storageService.loadGlobalSettings() || {}),
  }));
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
      isChronicleOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: false,
    };
  });
  const [turnCount, setTurnCount] = useState(0);
  const [resourceNpcLastGatheredTurn, setResourceNpcLastGatheredTurn] = useState<Record<string, number>>({});
  const [activeProfileId, setActiveProfileId] = useState<SaveProfileId>(() => {
    storyPackLibraryService.bootstrapSync();
    return storageService.getActiveProfileId();
  });
  const [activeStoryPack, setActiveStoryPack] = useState<StoryPackManifest>(() =>
    storyPackLibraryService.bootstrapSync().manifest
  );
  const [packVersion, setPackVersion] = useState(0);
  const [introConfig, setIntroConfig] = useState<IntroSequenceConfig>(() =>
    modService.getIntroSequenceConfig()
  );
  const [introMode, setIntroMode] = useState<IntroMode>('NEW_GAME');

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
  const storyTreeStateRef = useRef(storyTreeState);
  const factionsRef = useRef(factions);
  const factionStandingsRef = useRef(factionStandings);
  const worldVariablesRef = useRef(worldVariables);
  const realmChronicleRef = useRef(realmChronicle);
  const narrativesRef = useRef(narratives);
  const seenNarrativeIdsRef = useRef(seenNarrativeIds);
  const logsRef = useRef(logs);
  const hasSeenIntroRef = useRef<boolean>(true);
  useEffect(() => { agentsRef.current = agents; }, [agents]);
  useEffect(() => { worldNodesRef.current = worldNodes; }, [worldNodes]);
  useEffect(() => {
    gameSettingsRef.current = gameSettings;
    storageService.saveGlobalSettings(gameSettings);
  }, [gameSettings]);
  useEffect(() => { activeProfileIdRef.current = activeProfileId; }, [activeProfileId]);
  useEffect(() => { turnCountRef.current = turnCount; }, [turnCount]);
  useEffect(() => { resourceNpcLastGatheredTurnRef.current = resourceNpcLastGatheredTurn; }, [resourceNpcLastGatheredTurn]);
  useEffect(() => { questStateRef.current = questState; }, [questState]);
  useEffect(() => { storyTreeStateRef.current = storyTreeState; }, [storyTreeState]);
  useEffect(() => { factionsRef.current = factions; }, [factions]);
  useEffect(() => { factionStandingsRef.current = factionStandings; }, [factionStandings]);
  useEffect(() => { worldVariablesRef.current = worldVariables; }, [worldVariables]);
  useEffect(() => { realmChronicleRef.current = realmChronicle; }, [realmChronicle]);
  useEffect(() => { narrativesRef.current = narratives; }, [narratives]);
  useEffect(() => { seenNarrativeIdsRef.current = seenNarrativeIds; }, [seenNarrativeIds]);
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
    nextLastGatheredMap?: Record<string, number>,
    nextStoryTreeState?: StoryTreeState,
    nextFactionStandings?: Record<string, number>,
    nextChronicle?: RealmChronicleEntry[],
    nextWorldVariables?: Record<string, VariableValue>,
    nextSeenNarratives?: string[]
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
    const resolvedStoryTreeState = nextStoryTreeState || storyTreeStateRef.current;
    if (nextStoryTreeState) {
      storyTreeStateRef.current = nextStoryTreeState;
    }
    const resolvedStandings = nextFactionStandings || factionStandingsRef.current;
    if (nextFactionStandings) {
      factionStandingsRef.current = nextFactionStandings;
    }
    const resolvedChronicle = nextChronicle || realmChronicleRef.current;
    if (nextChronicle) {
      realmChronicleRef.current = nextChronicle;
    }
    const resolvedWorldVariables = nextWorldVariables || worldVariablesRef.current;
    if (nextWorldVariables) {
      worldVariablesRef.current = nextWorldVariables;
    }
    const resolvedSeenNarratives = nextSeenNarratives || seenNarrativeIdsRef.current;
    if (nextSeenNarratives) {
      seenNarrativeIdsRef.current = nextSeenNarratives;
    }
    const saveData: SaveData = {
      version: SAVE_SCHEMA_VERSION,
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
      storyTreeState: resolvedStoryTreeState,
      factionStandings: resolvedStandings,
      worldVariables: resolvedWorldVariables,
      seenNarrativeIds: resolvedSeenNarratives,
      realmChronicle: resolvedChronicle,
      resourceNpcLastGatheredTurn: resolvedLastGathered,
      hasSeenIntro: hasSeenIntroRef.current,
    };
    storageService.saveGame(saveData, targetProfileId);
  }, [playerAgentId, combatState, playerAgent]);

  const markNarrativeSeenAndOpen = useCallback((scene: NarrativeScene) => {
    setActiveNarrative(scene);
    const alreadySeen = seenNarrativeIdsRef.current.includes(scene.id);
    if (!alreadySeen) {
      const nextSeen = [...seenNarrativeIdsRef.current, scene.id];
      seenNarrativeIdsRef.current = nextSeen;
      setSeenNarrativeIds(nextSeen);
      autoSave(
        agentsRef.current,
        worldNodesRef.current,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        nextSeen
      );
    }
  }, [autoSave]);

  const openNarrative = useCallback((sceneOrId: NarrativeScene | string) => {
    const scene =
      typeof sceneOrId === 'string'
        ? narrativesRef.current.find((n) => n.id === sceneOrId) || null
        : sceneOrId;
    if (!scene) return;
    markNarrativeSeenAndOpen(scene);
  }, [markNarrativeSeenAndOpen]);

  const closeNarrative = useCallback(() => {
    setActiveNarrative(null);
  }, []);

  const triggerNarrativeIfMatching = useCallback(
    (triggerType: NarrativeTriggerType, targetId?: string) => {
      const match = findTriggeredNarrative(
        narrativesRef.current,
        triggerType,
        targetId,
        seenNarrativeIdsRef.current
      );
      if (match) {
        markNarrativeSeenAndOpen(match);
        addLog(
          `${
            match.kind === 'DIRECTOR'
              ? 'Director sequence'
              : match.kind === 'CINEMATIC'
                ? 'Cinematic'
                : 'Writing'
          } unlocked: "${match.title}".`,
          'system'
        );
      }
      return match;
    },
    [markNarrativeSeenAndOpen, addLog]
  );

  const handleWorldChronicleEntries = useCallback((entries: RealmChronicleEntry[]) => {
    if (!entries.length) return;
    setRealmChronicle((prev) => {
      let next = prev;
      entries.forEach((entry) => {
        next = appendChronicleEntry(next, entry);
      });
      realmChronicleRef.current = next;
      return next;
    });
  }, []);

  const handleCombatVictory = useCallback((defeatedEnemies: Agent[], locationId?: string) => {
    if (!defeatedEnemies.length) return;
    const loc = locationId ? worldNodesRef.current[locationId] : undefined;
    const controllingFaction = loc?.controllingFaction?.toUpperCase();
    const isMajorFoe = defeatedEnemies.some(
      (e) =>
        e.role === 'BOSS' ||
        (e.factions || []).some((f) => f.toUpperCase() === 'HORDE')
    );

    const impactNotes: string[] = defeatedEnemies.map((e) => `Defeated ${e.name}`);
    let nextStandings = factionStandingsRef.current;

    if (controllingFaction && controllingFaction !== 'HORDE') {
      const bonus = isMajorFoe ? 10 : 5;
      const deltaRes = applyFactionStandingDelta(
        nextStandings,
        controllingFaction,
        bonus,
        factionsRef.current,
        false
      );
      nextStandings = deltaRes.standings;
      factionStandingsRef.current = nextStandings;
      setFactionStandings(nextStandings);
      impactNotes.push(...deltaRes.impactNotes);
      deltaRes.logs.forEach((l) => addLog(l, 'system'));
    }

    const foeNames = defeatedEnemies.map((e) => e.name).join(', ');
    const nextChronicle = appendChronicleEntry(realmChronicleRef.current, {
      turn: turnCountRef.current,
      category: 'COMBAT',
      title: isMajorFoe ? `Major Victory at ${loc?.name || 'the Realm'}` : `Skirmish Won at ${loc?.name || 'the Realm'}`,
      summary: `Prevailed in tactical combat against ${foeNames}.`,
      locationId: loc?.id,
      factionId: controllingFaction !== 'HORDE' ? controllingFaction : undefined,
      impactNotes,
    });
    realmChronicleRef.current = nextChronicle;
    setRealmChronicle(nextChronicle);
  }, [addLog]);

  const handleStoryWorldShift = useCallback((payload: {
    completedNode?: StoryTreeNode;
    worldChanges: StoryWorldChange[];
    outcomeNote?: string;
    locationId?: string;
  }): string[] => {
    const factionRes = applyFactionChangesFromWorldChanges(
      payload.worldChanges,
      factionStandingsRef.current,
      factionsRef.current
    );

    if (factionRes.impactNotes.length > 0) {
      factionStandingsRef.current = factionRes.standings;
      setFactionStandings(factionRes.standings);
    }

    const impactNotes = Array.from(
      new Set([
        ...payload.worldChanges.map((c) => c.summary),
        ...factionRes.impactNotes,
      ])
    );

    if (payload.completedNode || impactNotes.length > 0) {
      const nextChronicle = appendChronicleEntry(realmChronicleRef.current, {
        turn: turnCountRef.current,
        category: payload.completedNode ? 'STORY' : 'FACTION',
        title: payload.completedNode
          ? `Focus Completed: ${payload.completedNode.title}`
          : 'Realm Alignment Shift',
        summary:
          payload.outcomeNote ||
          payload.completedNode?.summary ||
          'Decisions across the realm altered local stability and faction loyalties.',
        locationId: payload.locationId || payload.completedNode?.locationId,
        impactNotes: impactNotes.length > 0 ? impactNotes : ['Realm chronicle updated'],
      });
      realmChronicleRef.current = nextChronicle;
      setRealmChronicle(nextChronicle);
    }

    if (payload.completedNode) {
      triggerNarrativeIfMatching('ON_STORY_NODE_COMPLETE', payload.completedNode.id);
    }

    return factionRes.logs;
  }, [triggerNarrativeIfMatching]);

  // --- MODULAR HOOKS ---

  const turnLogic = useTurnLogic({
      agents, worldNodes, playerAgentId, gameSettings, 
      setAgents, setWorldNodes, advanceTurn, setActiveEvent, addLog,
      onWorldChronicleEntries: handleWorldChronicleEntries,
      autoSave
  });

  const inventoryLogic = useInventoryLogic({
      agents, playerAgentId, combatState,
      setAgents, setCombatState, setCurrentVfx, addLog
  });

  const executeCombatOutcomeRef = useRef<
    | ((
        kind: 'VICTORY' | 'DEFEAT' | 'FLEE',
        outcome: ActionOutcome,
        targetId: string,
        locationId: string
      ) => { revivedPlayer?: boolean; pendingCinematic?: NarrativeScene | null } | void)
    | null
  >(null);

  const combatLogic = useCombatLogic({
      agents, playerAgentId, combatState, gameSettings,
      setAgents, setCombatState, setUiState, setCurrentVfx, setDiceRollRequest, addLog,
      agentsRef, gameSettingsRef, setWorldNodes, currentLocationId: currentLocation?.id,
      onCombatVictory: handleCombatVictory,
      onResolveCombatOutcome: (kind, outcome, targetId, locationId) =>
        executeCombatOutcomeRef.current?.(kind, outcome, targetId, locationId),
      onPlayNarrativeScene: markNarrativeSeenAndOpen,
      onSaveProgress: (nextAgents, nextNodes) => autoSave(nextAgents, nextNodes)
  });

  const interactionLogic = useInteractionLogic({
      agents, worldNodes, playerAgentId, currentLocation,
      currentTurn: turnCount,
      resourceNpcLastGatheredTurn,
      setResourceNpcLastGatheredTurn,
      storyNodes,
      storyTreeState,
      setStoryTreeState,
      quests,
      questState,
      setQuestState,
      factionStandings,
      setFactionStandings,
      worldVariables,
      setWorldVariables,
      setTurnCount,
      narratives,
      onPlayNarrativeScene: markNarrativeSeenAndOpen,
      setAgents,
      agentsRef,
      worldNodesRef,
      questStateRef,
      storyTreeStateRef,
      factionStandingsRef,
      worldVariablesRef,
      turnCountRef,
      setWorldNodes, setActiveEvent, setActiveTradePartnerId, setUiState,
      setDiceRollRequest,
      setActiveEncounterOutcome,
      addLog,
      startCombat: combatLogic.startCombat,
      onStoryWorldShift: handleStoryWorldShift,
      onSaveProgress: (
        nextAgents,
        nextNodes,
        nextLastGathered,
        nextStoryState,
        nextStandings,
        nextWorldVars,
        nextTurn,
        nextQuestState
      ) =>
        autoSave(
          nextAgents,
          nextNodes,
          nextQuestState,
          nextTurn,
          nextLastGathered,
          nextStoryState,
          nextStandings,
          undefined,
          nextWorldVars
        )
  });

  executeCombatOutcomeRef.current = interactionLogic.executeCombatOutcome;

  const {
    activeAmbientTheme,
    activeAmbientCue,
    activeAmbientProfile,
    activeAmbientState,
    activeAmbientLoop,
  } = useEnvironmentAmbientAudio({
    currentLocation,
    environmentThemes,
    isMuted: gameSettings.isMuted,
    masterVolume: gameSettings.masterVolume,
    sfxVolume: gameSettings.sfxVolume,
    ambientVolume: gameSettings.ambientVolume,
    isSfxMuted: gameSettings.isSfxMuted,
    isAmbientMuted: gameSettings.isAmbientMuted,
    ambientEnvironmentsEnabled: gameSettings.ambientEnvironmentsEnabled ?? true,
    ambientCadence: gameSettings.ambientCadence,
    combatDucking: gameSettings.combatDucking,
    isCombatOpen: uiState.isCombatOpen,
  });

  // --- QUEST ACTIONS ---

  const resolveQuestNpcTargetId = useCallback(
    (explicitId?: string, nameHint?: string): string => {
      if (explicitId && agentsRef.current[explicitId]) return explicitId;
      const trimmed = (nameHint || '').trim().toLowerCase();
      if (trimmed) {
        const matched = (Object.values(agentsRef.current) as Agent[]).find(
          (a) => a.id !== playerAgentId && a.name.trim().toLowerCase() === trimmed
        );
        if (matched) return matched.id;
      }
      return playerAgentId;
    },
    [playerAgentId]
  );

  const acceptQuest = useCallback((questId: string) => {
    const quest = quests.find(q => q.id === questId);
    if (!quest) return;
    const firstStep = quest.steps[0];

    const prevQuestState = questStateRef.current;
    const existing = prevQuestState.activeQuests[questId];
    const nextState: PlayerQuestState = {
      ...prevQuestState,
      activeQuests: {
        ...prevQuestState.activeQuests,
        [questId]: existing || {
          questId,
          currentStepIndex: 0,
          currentStepId: firstStep?.id,
          activePathId: firstStep?.pathId,
          activePathLabel: firstStep?.pathLabel,
          visitedStepIds: firstStep?.id ? [firstStep.id] : [],
          completedObjectives: [],
          questFlags: [],
          branchHistory: [],
          startedAt: Date.now(),
          lastOutcomeLog: `Quest started: "${quest.title}"`,
          isCompleted: false,
        },
      },
      activeTheaterQuestId: questId,
      refusedQuestIdsThisTurn: (prevQuestState.refusedQuestIdsThisTurn || []).filter(id => id !== questId),
    };
    questStateRef.current = nextState;
    setQuestState(nextState);
    autoSave(agentsRef.current, worldNodesRef.current, nextState);

    addLog(`Quest Accepted: "${quest.title}" — ${firstStep?.objective || ''}`, 'system');
    if (quest.starterCard.acceptEffects && quest.starterCard.acceptEffects.length > 0) {
      const targetId = resolveQuestNpcTargetId(
        quest.starterCard.targetAgentId,
        quest.starterCard.npcName
      );
      interactionLogic.executeUniversalOutcome(
        { effects: quest.starterCard.acceptEffects },
        targetId,
        quest.starterCard.locationId || currentLocation.id,
        true
      );
    }
    triggerNarrativeIfMatching('ON_QUEST_ACCEPT', quest.id);
  }, [quests, addLog, autoSave, currentLocation.id, resolveQuestNpcTargetId, interactionLogic, triggerNarrativeIfMatching]);

  const refuseQuest = useCallback((questId: string) => {
    const quest = quests.find(q => q.id === questId);
    const prevQuestState = questStateRef.current;
    const nextState: PlayerQuestState = {
      ...prevQuestState,
      refusedQuestIdsThisTurn: Array.from(new Set([...(prevQuestState.refusedQuestIdsThisTurn || []), questId])),
    };
    questStateRef.current = nextState;
    setQuestState(nextState);
    if (quest) {
      addLog(`You declined "${quest.title}" for now.`, 'info');
      if (quest.starterCard.refuseEffects && quest.starterCard.refuseEffects.length > 0) {
        const targetId = resolveQuestNpcTargetId(
          quest.starterCard.targetAgentId,
          quest.starterCard.npcName
        );
        interactionLogic.executeUniversalOutcome(
          { effects: quest.starterCard.refuseEffects },
          targetId,
          quest.starterCard.locationId || currentLocation.id,
          false
        );
      }
    }
  }, [quests, addLog, currentLocation.id, resolveQuestNpcTargetId, interactionLogic]);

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
    const currentStep = quest.steps[currentStepIdx];
    const resolution = resolveNextQuestStep(quest, currentStepIdx, option, checkPassed);
    const isNowComplete = resolution.isCompleted;
    const nextStep = !isNowComplete ? quest.steps[resolution.nextStepIndex] : null;

    const logText = checkPassed
      ? (option.resultLog || `Resolved: ${currentStep?.title || quest.title}`)
      : (option.failureLog || option.resultLog || `Struggled through ${currentStep?.title || quest.title}.`);

    const fullLog = rollSummary ? `${rollSummary} — ${logText}` : logText;
    addLog(fullLog, checkPassed ? 'info' : 'error');

    const bonusGold = isNowComplete && checkPassed ? (option.rewardBonusGold || 0) : 0;
    const bonusXp = isNowComplete && checkPassed ? (option.rewardBonusXp || 0) : 0;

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
        goldDelta += (quest.rewards?.gold || 0) + bonusGold;
        xpDelta += (quest.rewards?.xp || 0) + bonusXp;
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

      const shouldTriggerCombat =
        Boolean(option.combatEnemyId) &&
        (option.combatTriggerOn === 'FAILURE'
          ? !checkPassed
          : option.combatTriggerOn === 'SUCCESS'
            ? checkPassed
            : true);

      if (levelsGained > 0) {
        addLog(
          `Level Up! Reached Level ${leveledPlayer.level} (+${pointsGained} Stat Points).`,
          'loot'
        );
        if (!shouldTriggerCombat) {
          setUiState((prevUi) => ({ ...prevUi, isLevelUpOpen: true }));
        }
      }
    }

    let nextWorldNodesSnapshot = worldNodesRef.current;
    let nextStoryStateAfterQuest = storyTreeStateRef.current;
    let nextStandingsAfterQuest = factionStandingsRef.current;
    let nextChronicleAfterQuest = realmChronicleRef.current;

    if (isNowComplete) {
      const totalGoldReward = (quest.rewards?.gold || 0) + bonusGold;
      const totalXpReward = (quest.rewards?.xp || 0) + bonusXp;
      addLog(
        `Quest Completed: "${quest.title}"! Rewards: +${totalGoldReward} Gold, +${totalXpReward} XP.`,
        'loot'
      );

      const questWithResolvedImpact: QuestDefinition =
        checkPassed && option.worldImpactOverride
          ? { ...quest, worldImpact: option.worldImpactOverride }
          : quest;

      // Bridge Side Quest completion directly into live World State, Factions, Story Flags, & Realm Chronicle
      const impactRes = applyQuestWorldImpact(
        questWithResolvedImpact,
        worldNodesRef.current,
        agentsRef.current,
        playerAgentId,
        storyTreeStateRef.current,
        factionStandingsRef.current,
        factionsRef.current,
        turnCountRef.current
      );
      nextWorldNodesSnapshot = impactRes.worldNodes;
      nextStoryStateAfterQuest = impactRes.storyTreeState;
      nextStandingsAfterQuest = impactRes.factionStandings;
      nextChronicleAfterQuest = appendChronicleEntry(
        realmChronicleRef.current,
        impactRes.chronicleEntry
      );

      agentsRef.current = impactRes.agents;
      worldNodesRef.current = nextWorldNodesSnapshot;
      storyTreeStateRef.current = nextStoryStateAfterQuest;
      factionStandingsRef.current = nextStandingsAfterQuest;
      realmChronicleRef.current = nextChronicleAfterQuest;

      setAgents(impactRes.agents);
      setWorldNodes(nextWorldNodesSnapshot);
      setStoryTreeState(nextStoryStateAfterQuest);
      setFactionStandings(nextStandingsAfterQuest);
      setRealmChronicle(nextChronicleAfterQuest);
      impactRes.logs.forEach((l) => addLog(l, 'system'));
      triggerNarrativeIfMatching('ON_QUEST_COMPLETE', quest.id);
    }

    const prevQuestSnapshot = questStateRef.current;
    const prevProgress = prevQuestSnapshot.activeQuests[quest.id];
    const nextActiveQuests = { ...prevQuestSnapshot.activeQuests };
    const completedObjectives = [...(prevProgress?.completedObjectives || [])];
    if (currentStep?.objective && !completedObjectives.includes(currentStep.objective)) {
      completedObjectives.push(currentStep.objective);
    }

    const visitedStepIds = [...(prevProgress?.visitedStepIds || [])];
    if (currentStep?.id && !visitedStepIds.includes(currentStep.id)) {
      visitedStepIds.push(currentStep.id);
    }
    if (nextStep?.id && !visitedStepIds.includes(nextStep.id)) {
      visitedStepIds.push(nextStep.id);
    }

    const nextFlags = Array.from(
      new Set([
        ...(prevProgress?.questFlags || []),
        ...(checkPassed && option.setsQuestFlags ? option.setsQuestFlags : []),
      ])
    );

    const resolvedPathId =
      (checkPassed ? option.pathId : undefined) ||
      nextStep?.pathId ||
      prevProgress?.activePathId;
    const resolvedPathLabel =
      (checkPassed ? option.pathLabel : undefined) ||
      nextStep?.pathLabel ||
      prevProgress?.activePathLabel;

    const branchHistory = [...(prevProgress?.branchHistory || [])];
    const didBranchShift =
      Boolean(checkPassed && (option.branchTag || option.pathLabel)) &&
      (option.pathLabel !== prevProgress?.activePathLabel || Boolean(option.branchTag));
    if (didBranchShift) {
      branchHistory.push({
        turn: turnCountRef.current,
        source: currentStep?.title || quest.title,
        summary: logText,
        pathLabel: resolvedPathLabel || option.branchTag,
      });
    }

    if (isNowComplete) {
      nextActiveQuests[quest.id] = {
        ...(prevProgress || { questId: quest.id, startedAt: Date.now() }),
        currentStepIndex: currentStepIdx,
        currentStepId: currentStep?.id,
        activePathId: resolvedPathId,
        activePathLabel: resolvedPathLabel,
        visitedStepIds,
        completedObjectives,
        questFlags: nextFlags,
        branchHistory,
        endingTitle: (checkPassed ? option.endingTitle : undefined) || prevProgress?.endingTitle,
        endingSummary:
          (checkPassed ? option.endingSummary : undefined) || logText,
        lastOutcomeLog: fullLog,
        isCompleted: true,
      };
    } else {
      nextActiveQuests[quest.id] = {
        ...(prevProgress || { questId: quest.id, startedAt: Date.now() }),
        currentStepIndex: resolution.nextStepIndex,
        currentStepId: resolution.nextStepId || undefined,
        activePathId: resolvedPathId,
        activePathLabel: resolvedPathLabel,
        visitedStepIds,
        completedObjectives,
        questFlags: nextFlags,
        branchHistory,
        lastOutcomeLog: fullLog,
        isCompleted: false,
      };
    }

    const nextCompletedIds = isNowComplete
      ? Array.from(new Set([...prevQuestSnapshot.completedQuestIds, quest.id]))
      : prevQuestSnapshot.completedQuestIds;

    const nextQuestState: PlayerQuestState = {
      ...prevQuestSnapshot,
      activeQuests: nextActiveQuests,
      completedQuestIds: nextCompletedIds,
    };
    questStateRef.current = nextQuestState;
    setQuestState(nextQuestState);
    autoSave(
      agentsRef.current,
      nextWorldNodesSnapshot,
      nextQuestState,
      undefined,
      undefined,
      nextStoryStateAfterQuest,
      nextStandingsAfterQuest,
      nextChronicleAfterQuest
    );

    // Execute universal world/NPC/location/audio/cinematic/quest effects for this quest choice branch (success or failure)
    const stepTargetId = resolveQuestNpcTargetId(
      currentStep?.targetAgentId,
      currentStep?.interactionType === 'NPC' ? currentStep?.targetName : undefined
    );
    const stepLocId = currentStep?.locationId || currentLocation.id;
    const branchEffects = checkPassed ? option.effects : option.failureEffects;
    if (branchEffects && branchEffects.length > 0) {
      interactionLogic.executeUniversalOutcome(
        { effects: branchEffects },
        stepTargetId,
        stepLocId,
        checkPassed
      );
    }

    // Trigger inline combat if specified on option (respecting combatTriggerOn)
    const shouldTriggerCombat =
      Boolean(option.combatEnemyId) &&
      (option.combatTriggerOn === 'FAILURE'
        ? !checkPassed
        : option.combatTriggerOn === 'SUCCESS'
          ? checkPassed
          : true);

    if (shouldTriggerCombat && option.combatEnemyId) {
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

        const hasCombatOutcomes =
          hasConfiguredOutcome(option.combatVictoryOutcome) ||
          hasConfiguredOutcome(option.combatDefeatOutcome) ||
          hasConfiguredOutcome(option.combatFleeOutcome);
        const combatOutcomeTargetId =
          stepTargetId !== playerAgentId
            ? stepTargetId
            : agentsRef.current[enemyTemplateId]
              ? enemyTemplateId
              : combatInstanceId;

        combatLogic.startCombat(
          [combatInstanceId],
          [],
          undefined,
          hasCombatOutcomes
            ? {
                targetId: combatOutcomeTargetId,
                locationId: stepLocId,
                outcomes: {
                  victoryOutcome: option.combatVictoryOutcome,
                  defeatOutcome: option.combatDefeatOutcome,
                  fleeOutcome: option.combatFleeOutcome,
                },
              }
            : undefined
        );
      }
    }
  }, [playerAgentId, addLog, autoSave, currentLocation, combatLogic, interactionLogic, resolveQuestNpcTargetId, triggerNarrativeIfMatching]);

  const handleQuestStepOption = useCallback((questId: string, option: QuestStepOption) => {
    const quest = quests.find(q => q.id === questId);
    if (!quest) return;
    const progress = questState.activeQuests[questId];
    const { stepIndex: currentStepIdx } = resolveCurrentQuestStep(quest, progress);

    if (option.isCheck && option.checkAttribute && option.difficultyClass && playerAgent) {
      const attrKey = option.checkAttribute;
      const attrVal = playerAgent.stats[attrKey] || 10;
      const mod = Math.floor((attrVal - 10) / 2);
      const dc = option.difficultyClass;
      const sign = mod >= 0 ? `+${mod}` : `${mod}`;

      setDiceRollRequest({
        id: `quest_${questId}_${option.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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

  // --- STORY TREE ACTIONS ---

  const chooseStoryNode = useCallback((nodeId: string) => {
    const node = storyNodes.find((n) => n.id === nodeId);
    if (!node) return;
    const currentPlayer = agentsRef.current[playerAgentId];
    const activation = activateStoryNode(nodeId, storyTreeStateRef.current, storyNodes, currentPlayer);
    if (!activation.activated) {
      addLog(activation.reason || 'This story focus is currently locked.', 'error');
      return;
    }

    storyTreeStateRef.current = activation.storyTreeState;
    setStoryTreeState(activation.storyTreeState);
    setActiveEncounterOutcome(null);
    setUiState((prev) => ({ ...prev, isQuestJournalOpen: false }));

    const triggeredEvent = buildEventForStoryNode(
      node,
      currentLocation.id,
      agentsRef.current,
      worldNodesRef.current,
      playerAgentId
    );
    setActiveEvent(triggeredEvent);
    addLog(`Story Focus Selected: "${node.title}" — ${node.eventTitle}`, 'system');
    autoSave(
      agentsRef.current,
      worldNodesRef.current,
      undefined,
      undefined,
      undefined,
      activation.storyTreeState
    );
  }, [storyNodes, playerAgentId, currentLocation.id, addLog, autoSave]);

  const openMapAtLocation = useCallback((locationId: string) => {
    setFocusedMapLocationId(locationId);
    setUiState((prev) => ({
      ...prev,
      isQuestJournalOpen: false,
      isChronicleOpen: false,
      isMapOpen: true,
    }));
  }, []);

  const clearFocusedMapLocation = useCallback(() => {
    setFocusedMapLocationId(null);
  }, []);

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

  const claimIntroGear = useCallback(
    (gear: IntroGearGrant, bonusConsumables?: IntroConsumableGrant[]) => {
      const currentPlayer = agentsRef.current[playerAgentId];
      if (!currentPlayer) return;

      const updatedHero = applyIntroGearGrantsToAgent(
        currentPlayer,
        { gear: [gear], consumables: bonusConsumables },
        ITEM_DEFINITIONS
      );

      const nextAgents = {
        ...agentsRef.current,
        [playerAgentId]: updatedHero,
      };
      agentsRef.current = nextAgents;
      setAgents(nextAgents);
      autoSave(nextAgents, worldNodesRef.current);
      addLog(`Claimed & equipped ${gear.displayName}.`, 'loot');
    },
    [playerAgentId, autoSave, addLog]
  );

  const openIntroReplay = useCallback(() => {
    setIntroConfig(modService.getIntroSequenceConfig());
    setIntroMode('REPLAY_SANDBOX');
    setUiState((prev) => ({
      ...prev,
      isTutorialsOpen: false,
      isSettingsOpen: false,
      isIntroOpen: true,
    }));
  }, []);

  const completeIntro = useCallback(
    (payload?: IntroCompletionPayload) => {
      const resolvedMode = payload?.mode || introMode;
      hasSeenIntroRef.current = true;

      if (resolvedMode === 'NEW_GAME') {
        const currentCfg = modService.getIntroSequenceConfig();
        const currentPlayer = agentsRef.current[playerAgentId];
        let nextAgents = agentsRef.current;

        if (currentPlayer) {
          const allGrants = collectAllIntroGearGrants(currentCfg);
          const reconciledHero = applyIntroGearGrantsToAgent(
            currentPlayer,
            allGrants,
            ITEM_DEFINITIONS,
            payload?.claimedGearIds || [],
            Boolean(payload?.consumablesClaimed)
          );
          nextAgents = {
            ...agentsRef.current,
            [playerAgentId]: reconciledHero,
          };
          agentsRef.current = nextAgents;
          setAgents(nextAgents);
        }

        const entryText = (payload?.chronicleEntry || currentCfg.stages.signalClimax.chronicleEntry || '').trim();
        if (entryText) {
          const updatedChronicle = appendChronicleEntry(realmChronicleRef.current, {
            id: `intro_prologue_${Date.now()}`,
            turn: turnCountRef.current,
            title: currentCfg.stages.signalClimax.signalIgnitedTitle || 'Prologue Completed',
            summary: entryText,
            category: 'WORLD',
          });
          realmChronicleRef.current = updatedChronicle;
          setRealmChronicle(updatedChronicle);
          addLog(entryText, 'system');
        }

        setUiState((prev) => ({ ...prev, isIntroOpen: false }));
        autoSave(nextAgents, worldNodesRef.current);
        triggerNarrativeIfMatching('ON_NEW_GAME');
      } else {
        setUiState((prev) => ({ ...prev, isIntroOpen: false }));
      }
    },
    [introMode, playerAgentId, autoSave, addLog, triggerNarrativeIfMatching]
  );

  // --- INIT & CORE ---

  const initGame = useCallback((characterDraft?: CharacterDraft) => {
      let hydratedAgents = buildHydratedInitialAgents();
      const mergedNodes = modService.getMergedWorldNodes();
      const mergedQuests = modService.getMergedQuests();
      const mergedStoryNodes = modService.getMergedStoryNodes();
      const mergedFactions = modService.getMergedFactions();
      const mergedNarratives = modService.getMergedNarratives();
      let initialStandings = createInitialFactionStandings(mergedFactions);

      if (characterDraft) {
        const customPlayer = buildCustomPlayerAgent(characterDraft);
        hydratedAgents = {
          ...hydratedAgents,
          [INITIAL_PLAYER.id]: customPlayer,
        };
        const impacted = applyOriginWorldImpacts(characterDraft, hydratedAgents, initialStandings);
        hydratedAgents = impacted.agents;
        initialStandings = impacted.factionStandings;
      }

      const initialChronicle = createInitialRealmChronicle();
      const activeHero = hydratedAgents[INITIAL_PLAYER.id];
      const welcomeMessage = characterDraft
        ? `Welcome to Side Story, ${activeHero.name} the ${getClassPreset(characterDraft.classId).name} (${getOriginPreset(characterDraft.originId).name}). The story begins.`
        : "Welcome to Side Story. The world awaits.";
      const welcomeLogs: GameLogEntry[] = [
        { id: 'init_welcome', timestamp: Date.now(), message: welcomeMessage, type: 'system' },
      ];
      agentsRef.current = hydratedAgents;
      worldNodesRef.current = mergedNodes;
      factionsRef.current = mergedFactions;
      factionStandingsRef.current = initialStandings;
      worldVariablesRef.current = {};
      realmChronicleRef.current = initialChronicle;
      narrativesRef.current = mergedNarratives;
      seenNarrativeIdsRef.current = [];
      setAgents(hydratedAgents);
      setWorldNodes(mergedNodes);
      setQuests(mergedQuests);
      setStoryNodes(mergedStoryNodes);
      setFactions(mergedFactions);
      setFactionStandings(initialStandings);
      setWorldVariables({});
      setRealmChronicle(initialChronicle);
      setNarratives(mergedNarratives);
      setSeenNarrativeIds([]);
      setActiveNarrative(null);
      setQuestState({ ...DEFAULT_QUEST_STATE });
      const freshStory = createInitialStoryTreeState();
      storyTreeStateRef.current = freshStory;
      setStoryTreeState(freshStory);
      setFocusedMapLocationId(null);
      setPlayerAgentId(INITIAL_PLAYER.id);
      setLogs(welcomeLogs);
      setActiveEncounterOutcome(null);
      return { hydratedAgents, mergedNodes, welcomeLogs, initialStandings, initialChronicle };
  }, []);

  const reloadMods = useCallback(() => {
      modService.syncRuntimeRegistries();
      const mergedAgents = modService.getAllAgentsAndMobs();
      const hydratedAgents: Record<string, Agent> = {};
      Object.keys(mergedAgents).forEach(key => {
        const recalculated = statService.recalculateDerivedStats(mergedAgents[key]);
        hydratedAgents[key] = {
          ...recalculated,
          variables: normalizeAgentVariables(recalculated),
        };
      });
      const mergedNodes = modService.getMergedWorldNodes();
      const mergedQuests = modService.getMergedQuests();
      const mergedStoryNodes = modService.getMergedStoryNodes();
      const mergedFactions = modService.getMergedFactions();
      const mergedNarratives = modService.getMergedNarratives();
      const syncedStandings = normalizeFactionStandings(factionStandingsRef.current, mergedFactions);

      factionsRef.current = mergedFactions;
      factionStandingsRef.current = syncedStandings;
      narrativesRef.current = mergedNarratives;
      setAgents(hydratedAgents);
      setWorldNodes(mergedNodes);
      setCustomBackgrounds(modService.getCustomBackgrounds());
      setQuests(mergedQuests);
      setStoryNodes(mergedStoryNodes);
      setFactions(mergedFactions);
      setFactionStandings(syncedStandings);
      setNarratives(mergedNarratives);
      setIntroConfig(modService.getIntroSequenceConfig());
  }, []);

  const applyLoadedSave = useCallback((saved: SaveData, targetProfileId: SaveProfileId) => {
    const baselineAgents = modService.getAllAgentsAndMobs();
    const mergedStoryNodes = modService.getMergedStoryNodes();
    const mergedFactions = modService.getMergedFactions();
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
      if (id === saved.playerAgentId && Array.isArray(mergedAgent.inventory)) {
        const hasNotebook = mergedAgent.inventory.some((i) => i.itemId === 'weathered_notebook');
        if (!hasNotebook) {
          mergedAgent.inventory = [
            { itemId: 'weathered_notebook', quantity: 1 },
            ...mergedAgent.inventory,
          ];
        }
      }
      const recalc = statService.recalculateDerivedStats(mergedAgent);
      normalizedAgents[id] = {
        ...recalc,
        variables: normalizeAgentVariables({
          ...recalc,
          variables: {
            ...(base?.variables || {}),
            ...(recalc.variables || {}),
          },
        }),
      };
    });
    const nextQuestState: PlayerQuestState = {
      ...DEFAULT_QUEST_STATE,
      ...(saved.questState || {}),
    };
    const nextStoryTreeState = normalizeStoryTreeState(saved.storyTreeState);
    const nextStandings = normalizeFactionStandings(saved.factionStandings, mergedFactions);
    const nextWorldVars = { ...(saved.worldVariables || {}) };
    const nextChronicle =
      Array.isArray(saved.realmChronicle) && saved.realmChronicle.length > 0
        ? saved.realmChronicle
        : createInitialRealmChronicle();
    const mergedNarratives = modService.getMergedNarratives();
    const nextSeenNarratives = Array.isArray(saved.seenNarrativeIds) ? [...saved.seenNarrativeIds] : [];
    const nextTurnCount = saved.turnCount || 0;
    const nextLastGathered = { ...(saved.resourceNpcLastGatheredTurn || {}) };
    const hydratedWorldNodes = applyPackWorldNodeOverlay(
      saved.worldNodes,
      assetService.getPackAssetTheme()
    );
    agentsRef.current = normalizedAgents;
    worldNodesRef.current = hydratedWorldNodes;
    questStateRef.current = nextQuestState;
    storyTreeStateRef.current = nextStoryTreeState;
    factionsRef.current = mergedFactions;
    factionStandingsRef.current = nextStandings;
    worldVariablesRef.current = nextWorldVars;
    realmChronicleRef.current = nextChronicle;
    narrativesRef.current = mergedNarratives;
    seenNarrativeIdsRef.current = nextSeenNarratives;
    logsRef.current = saved.logs;
    turnCountRef.current = nextTurnCount;
    resourceNpcLastGatheredTurnRef.current = nextLastGathered;
    setActiveProfileId(targetProfileId);
    activeProfileIdRef.current = targetProfileId;
    storageService.setActiveProfileId(targetProfileId);
    setAgents(normalizedAgents);
    setWorldNodes(hydratedWorldNodes);
    setLogs(saved.logs);
    setPlayerAgentId(saved.playerAgentId);
    setCombatState(saved.combatState);
    const persistedGlobal = storageService.loadGlobalSettings();
    setGameSettings((prev) => ({
      ...prev,
      diceSpeed: 'normal',
      masterVolume: 85,
      sfxVolume: 80,
      ambientVolume: 70,
      isSfxMuted: false,
      isAmbientMuted: false,
      ambientEnvironmentsEnabled: true,
      ambientCadence: 'auto',
      combatDucking: true,
      fontFamily: 'pixel',
      ...(saved.gameSettings || {}),
      ...(persistedGlobal || {}),
    }));
    setTurnCount(nextTurnCount);
    setResourceNpcLastGatheredTurn(nextLastGathered);
    setActiveEvent(null);
    setActiveEncounterOutcome(null);
    setActiveNarrative(null);
    setActiveTradePartnerId(null);
    setQuests(modService.getMergedQuests());
    setStoryNodes(mergedStoryNodes);
    setFactions(mergedFactions);
    setFactionStandings(nextStandings);
    setWorldVariables(nextWorldVars);
    setRealmChronicle(nextChronicle);
    setNarratives(mergedNarratives);
    setSeenNarrativeIds(nextSeenNarratives);
    const hasSeenIntro = saved.hasSeenIntro !== false;
    hasSeenIntroRef.current = hasSeenIntro;
    setQuestState(nextQuestState);
    setStoryTreeState(nextStoryTreeState);
    setFocusedMapLocationId(null);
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
      isChronicleOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: false,
    });
  }, []);

  useEffect(() => {
    const activeEntry = storyPackLibraryService.bootstrapSync();
    setActiveStoryPack(activeEntry.manifest);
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
    return storyPackLibraryService.subscribe(() => {
      setActiveStoryPack(storyPackLibraryService.getActivePack().manifest);
      setPackVersion((v) => v + 1);
    });
  }, [initGame, applyLoadedSave]);

  const hydrateCurrentPackState = useCallback(() => {
    modService.syncRuntimeRegistries();
    const nextEntry = storyPackLibraryService.getActivePack();
    setActiveStoryPack(nextEntry.manifest);
    const nextProfileId = storageService.getActiveProfileId();
    setActiveProfileId(nextProfileId);
    activeProfileIdRef.current = nextProfileId;

    const saved = storageService.loadGame(nextProfileId);
    if (saved && saved.agents && Object.keys(saved.agents).length > 0) {
      applyLoadedSave(saved, nextProfileId);
    } else {
      initGame();
      const emptyCombat: CombatState = {
        isActive: false,
        opponentIds: [],
        allyIds: [],
        thinkingAgentId: undefined,
        turnCount: 0,
        combatLog: [],
        vfxQueue: [],
        vfxTimestamp: 0,
        floatingTexts: {},
        screenShake: false,
        turnQueue: [],
        currentTurnIndex: 0,
      };
      turnCountRef.current = 0;
      resourceNpcLastGatheredTurnRef.current = {};
      questStateRef.current = { ...DEFAULT_QUEST_STATE };
      setCombatState(emptyCombat);
      setTurnCount(0);
      setResourceNpcLastGatheredTurn({});
      setActiveEvent(null);
      setActiveEncounterOutcome(null);
      setActiveTradePartnerId(null);
      setActiveNarrative(null);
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
        isChronicleOpen: false,
        isLevelUpOpen: false,
        isTutorialsOpen: false,
        isIntroOpen: false,
      });
    }
    setPackVersion((v) => v + 1);
  }, [applyLoadedSave, initGame]);

  const switchStoryPack = useCallback(async (packId: string) => {
    await storyPackLibraryService.selectPack(packId);
    hydrateCurrentPackState();
  }, [hydrateCurrentPackState]);

  const syncActiveStoryPackState = useCallback(() => {
    reloadMods();
    hydrateCurrentPackState();
  }, [reloadMods, hydrateCurrentPackState]);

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
      isChronicleOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: false,
    });
  }, [initGame]);

  const selectProfileAndStartNew = useCallback((profileId: SaveProfileId, characterDraft?: CharacterDraft) => {
    storageService.setActiveProfileId(profileId);
    setActiveProfileId(profileId);
    activeProfileIdRef.current = profileId;
    storageService.clearSave(profileId, { skipCloudSync: true });
    const {
      hydratedAgents,
      mergedNodes,
      welcomeLogs,
      initialStandings,
      initialChronicle,
    } = initGame(characterDraft);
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
    const freshIntroConfig = modService.getIntroSequenceConfig();
    const shouldAutoLaunchIntro = Boolean(freshIntroConfig.enabled);
    setIntroConfig(freshIntroConfig);
    setIntroMode('NEW_GAME');
    hasSeenIntroRef.current = !shouldAutoLaunchIntro;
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
      isChronicleOpen: false,
      isLevelUpOpen: false,
      isTutorialsOpen: false,
      isIntroOpen: shouldAutoLaunchIntro,
    });
    storageService.saveGame({
      version: SAVE_SCHEMA_VERSION,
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
      storyTreeState: createInitialStoryTreeState(),
      factionStandings: initialStandings,
      realmChronicle: initialChronicle,
      seenNarrativeIds: [],
      resourceNpcLastGatheredTurn: {},
      hasSeenIntro: !shouldAutoLaunchIntro,
    }, profileId);
    if (!shouldAutoLaunchIntro) {
      triggerNarrativeIfMatching('ON_NEW_GAME');
    }
  }, [initGame, triggerNarrativeIfMatching]);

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
    triggerNarrativeIfMatching('ON_LOCATION_ENTER', toNodeId);
  }, [turnLogic, triggerNarrativeIfMatching]);

  const contextValue: GameContextType = {
    state: {
      agents,
      worldNodes,
      environmentThemes,
      customBackgrounds,
      quests,
      questState,
      storyNodes,
      storyTreeState,
      factions,
      factionStandings,
      worldVariables,
      realmChronicle,
      narratives,
      seenNarrativeIds,
      activeNarrative,
      focusedMapLocationId,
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
      activeAmbientState,
      activeAmbientLoopLabel: activeAmbientLoop.label,
      activeProfileId,
      activeStoryPack,
      packVersion,
      introConfig,
      introMode,
    },
    actions: {
      handleReset,
      handleLoadGame,
      selectProfileAndStartNew,
      selectProfileAndLoad,
      deleteProfileSave,
      reloadMods,
      switchStoryPack,
      syncActiveStoryPackState,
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
      dismissActiveEvent: () => setActiveEvent(null),
      clearEncounterOutcome,
      updateAgentsAfterTrade: interactionLogic.updateAgentsAfterTrade,
      handleRevive,
      acceptQuest,
      refuseQuest,
      openQuestTheater,
      closeQuestTheater,
      handleQuestStepOption,
      chooseStoryNode,
      openMapAtLocation,
      clearFocusedMapLocation,
      handleUpgradeStat,
      claimIntroGear,
      openIntroReplay,
      completeIntro,
      openNarrative,
      closeNarrative,
    }
  };

  return <GameContext.Provider value={contextValue}>{children}</GameContext.Provider>;
};

