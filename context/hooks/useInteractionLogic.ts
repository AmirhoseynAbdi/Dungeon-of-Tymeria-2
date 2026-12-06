import React from 'react';
import {
  ActionOutcome,
  Agent,
  AudioEffectDirective,
  CinematicEffectDirective,
  CombatOutcomesPayload,
  WorldNode,
  GameEvent,
  EventOption,
  InlineCinematicPayload,
  NarrativeScene,
  PlayerQuestState,
  QuestDefinition,
  QuestEffectDirective,
  StoryTreeNode,
  StoryTreeState,
  StoryWorldChange,
  VariableValue,
} from '../../types';
import { eventService } from '../../services/eventService';
import { ActionResult, actionService } from '../../services/actionService';
import { statService } from '../../services/statService';
import { modService } from '../../services/modService';
import { audioService, UiSoundKey } from '../../services/audioService';
import { ambientAudioManager, AmbientGameState } from '../../services/AmbientAudioManager';
import { applyQuestPathShift } from '../../services/questService';
import {
  activateStoryNode,
  applyStoryWorldChanges,
  completeStoryNode,
} from '../../services/storyTreeService';
import {
  gatherFromResourceNpc,
  canGatherFromResourceNpc,
  normalizeResourceConfig,
  getEffectiveYieldRange,
} from '../../services/resourceService';
import {
  buildEncounterOutcomeReport,
  EncounterOutcomeReport,
} from '../../services/encounterOutcomeService';
import { applyFactionStandingDelta } from '../../services/realmService';
import { NPC_ORC_GRUNT, BOSS_WARLORD, NPC_KING_ALARIC } from '../../static/agentData';

const KNOWN_UI_SOUNDS = new Set<UiSoundKey>([
  'click',
  'success',
  'error',
  'reset',
  'clash',
  'hurt',
  'equip',
  'miss',
]);

export interface CombatOutcomeContext {
  targetId: string;
  locationId: string;
  outcomes: CombatOutcomesPayload;
}

const buildInlineNarrativeScene = (
  payload: InlineCinematicPayload,
  fallbackBg?: string
): NarrativeScene => {
  const id = `inline_cinematic_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const mediaUrl = payload.mediaUrl?.trim();
  const isVideo =
    payload.mediaKind === 'VIDEO' ||
    Boolean(mediaUrl && (/^data:video\//i.test(mediaUrl) || /\.(mp4|webm|ogg)(\?|$)/i.test(mediaUrl)));

  return {
    id,
    title: payload.title || 'Chronicle Cutscene',
    subtitle: payload.subtitle,
    kind: payload.kind || 'CINEMATIC',
    backgroundImage: payload.backgroundImage || fallbackBg,
    summary: payload.text.slice(0, 140),
    trigger: { type: 'MANUAL', once: false },
    beats: [
      {
        id: `${id}_beat_1`,
        heading: payload.heading || payload.title || 'Scene',
        speaker: payload.speaker,
        backgroundImage: payload.backgroundImage || fallbackBg,
        media: mediaUrl
          ? {
              kind: isVideo ? 'VIDEO' : 'IMAGE',
              url: mediaUrl,
              layout: payload.mediaLayout || 'FRAMED',
              loop: true,
              muted: true,
            }
          : undefined,
        body: payload.text || 'The world shifts in response to your choice.',
      },
    ],
  };
};

interface InteractionLogicProps {
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  playerAgentId: string;
  currentLocation: WorldNode;
  currentTurn: number;
  resourceNpcLastGatheredTurn: Record<string, number>;
  setResourceNpcLastGatheredTurn: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  storyNodes: StoryTreeNode[];
  storyTreeState: StoryTreeState;
  setStoryTreeState: React.Dispatch<React.SetStateAction<StoryTreeState>>;
  quests?: QuestDefinition[];
  questState?: PlayerQuestState;
  setQuestState?: React.Dispatch<React.SetStateAction<PlayerQuestState>>;
  factionStandings?: Record<string, number>;
  setFactionStandings?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  worldVariables?: Record<string, VariableValue>;
  setWorldVariables?: React.Dispatch<React.SetStateAction<Record<string, VariableValue>>>;
  setTurnCount?: React.Dispatch<React.SetStateAction<number>>;
  narratives?: NarrativeScene[];
  onPlayNarrativeScene?: (scene: NarrativeScene) => void;
  setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
  agentsRef?: React.MutableRefObject<Record<string, Agent>>;
  worldNodesRef?: React.MutableRefObject<Record<string, WorldNode>>;
  questStateRef?: React.MutableRefObject<PlayerQuestState>;
  storyTreeStateRef?: React.MutableRefObject<StoryTreeState>;
  factionStandingsRef?: React.MutableRefObject<Record<string, number>>;
  worldVariablesRef?: React.MutableRefObject<Record<string, VariableValue>>;
  turnCountRef?: React.MutableRefObject<number>;
  setWorldNodes: React.Dispatch<React.SetStateAction<Record<string, WorldNode>>>;
  setActiveEvent: (event: any) => void;
  setActiveTradePartnerId: (id: string | null) => void;
  setUiState: React.Dispatch<React.SetStateAction<any>>;
  setDiceRollRequest?: (req: any) => void;
  setActiveEncounterOutcome?: (report: EncounterOutcomeReport | null) => void;
  addLog: (msg: string, type?: any) => void;
  startCombat: (
    opponents: string[],
    allies: string[],
    temps?: Agent[],
    combatOutcomeContext?: CombatOutcomeContext
  ) => void;
  onStoryWorldShift?: (payload: {
    completedNode?: StoryTreeNode;
    worldChanges: StoryWorldChange[];
    outcomeNote?: string;
    locationId?: string;
  }) => string[];
  onSaveProgress?: (
    agents: Record<string, Agent>,
    worldNodes?: Record<string, WorldNode>,
    lastGatheredMap?: Record<string, number>,
    nextStoryTreeState?: StoryTreeState,
    nextFactionStandings?: Record<string, number>,
    nextWorldVariables?: Record<string, VariableValue>,
    nextTurnCount?: number,
    nextQuestState?: PlayerQuestState
  ) => void;
}

export const useInteractionLogic = ({
  agents,
  worldNodes,
  playerAgentId,
  currentLocation,
  currentTurn,
  resourceNpcLastGatheredTurn,
  setResourceNpcLastGatheredTurn,
  storyNodes,
  storyTreeState,
  setStoryTreeState,
  quests = [],
  questState,
  setQuestState,
  factionStandings = {},
  setFactionStandings,
  worldVariables = {},
  setWorldVariables,
  setTurnCount,
  narratives = [],
  onPlayNarrativeScene,
  setAgents,
  agentsRef,
  worldNodesRef,
  questStateRef,
  storyTreeStateRef,
  factionStandingsRef,
  worldVariablesRef,
  turnCountRef,
  setWorldNodes,
  setActiveEvent,
  setActiveTradePartnerId,
  setUiState,
  setDiceRollRequest,
  setActiveEncounterOutcome,
  addLog,
  startCombat,
  onStoryWorldShift,
  onSaveProgress,
}: InteractionLogicProps) => {
  const playerAgent = agents[playerAgentId];

  const spawnTempAgent = (template: Agent, idSuffix: string): Agent => {
    return {
      ...JSON.parse(JSON.stringify(template)),
      id: `${template.id}_${idSuffix}_${Date.now()}`,
    };
  };

  const applyAudioDirectives = (
    directives: AudioEffectDirective[] | undefined,
    resolvedLocation: WorldNode
  ) => {
    if (!directives || directives.length === 0) return;
    const customAssets = [
      ...audioService.getCustomAudioAssets(),
      ...modService.getCustomAudioAssets(),
    ];

    directives.forEach((directive) => {
      switch (directive.kind) {
        case 'PLAY_SFX': {
          const key = String(directive.value || 'click').trim().toLowerCase();
          if (KNOWN_UI_SOUNDS.has(key as UiSoundKey)) {
            audioService.playUiSound(key as UiSoundKey);
          } else {
            audioService.playSpellSound(key);
          }
          break;
        }
        case 'PLAY_CUSTOM_AUDIO': {
          const needle = String(directive.value || '').trim();
          if (!needle) break;
          const lower = needle.toLowerCase();
          const matched = customAssets.find(
            (a) =>
              a.id === needle ||
              a.id.toLowerCase() === lower ||
              a.name.toLowerCase() === lower ||
              (a.slotKey && a.slotKey.toLowerCase() === lower)
          );
          if (matched?.dataUrl) {
            audioService.previewAudioDataUrl(matched.dataUrl, directive.volume ?? 0.85);
          } else if (/^(data:audio\/|https?:\/\/|\/)/i.test(needle)) {
            audioService.previewAudioDataUrl(needle, directive.volume ?? 0.85);
          }
          break;
        }
        case 'SET_AMBIENT_STATE': {
          const stateKey = String(directive.value || 'forest').trim().toLowerCase() as AmbientGameState;
          ambientAudioManager.setGameState(stateKey);
          break;
        }
        case 'SET_AMBIENT_CUE': {
          const cueKey = String(directive.value || 'woodland_breeze').trim();
          audioService.setAmbientPlayback({
            themeId: resolvedLocation.environmentTheme || 'forest',
            cueId: cueKey as any,
            cadence: directive.cadence || 'natural',
            volume: typeof directive.volume === 'number' ? directive.volume : 0.7,
          });
          break;
        }
        case 'STOP_AMBIENT': {
          ambientAudioManager.stopAll();
          audioService.stopAllAmbient();
          audioService.stopPreviewAudio();
          break;
        }
      }
    });
  };

  const resolveCinematicDirective = (
    directives: CinematicEffectDirective[] | undefined,
    fallbackBg?: string
  ): NarrativeScene | null => {
    if (!directives || directives.length === 0) return null;
    const allScenes = narratives.length > 0 ? narratives : modService.getMergedNarratives();

    for (const directive of directives) {
      if (directive.kind === 'PLAY_SCENE_ID' && directive.sceneId) {
        const needle = directive.sceneId.trim();
        const lower = needle.toLowerCase();
        const found =
          allScenes.find((s) => s.id === needle) ||
          allScenes.find((s) => s.id.toLowerCase() === lower || s.title.toLowerCase() === lower) ||
          modService.getMergedNarratives().find((s) => s.id === needle);
        if (found) return found;
      } else if (directive.kind === 'PLAY_INLINE' && directive.inline) {
        return buildInlineNarrativeScene(directive.inline, fallbackBg);
      }
    }
    return null;
  };

  const applyQuestDirectives = (
    directives: QuestEffectDirective[] | undefined,
    baseQuestState: PlayerQuestState | undefined,
    liveTurn: number
  ): {
    nextQuestState?: PlayerQuestState;
    logs: string[];
    effectNotes: string[];
  } => {
    if (!directives || directives.length === 0 || !baseQuestState) {
      return { logs: [], effectNotes: [] };
    }
    const allQuests = quests.length > 0 ? quests : modService.getMergedQuests();
    let working: PlayerQuestState = {
      ...baseQuestState,
      activeQuests: { ...baseQuestState.activeQuests },
      completedQuestIds: [...(baseQuestState.completedQuestIds || [])],
      refusedQuestIdsThisTurn: [...(baseQuestState.refusedQuestIdsThisTurn || [])],
    };
    let changed = false;
    const logs: string[] = [];
    const effectNotes: string[] = [];

    directives.forEach((d) => {
      const questDef = allQuests.find((q) => q.id === d.questId);
      const questTitle = questDef?.title || d.questId;

      if (d.kind === 'START_QUEST') {
        if (!working.activeQuests[d.questId]) {
          const firstStep = questDef?.steps?.[0];
          working.activeQuests[d.questId] = {
            questId: d.questId,
            currentStepIndex: 0,
            currentStepId: firstStep?.id,
            activePathId: firstStep?.pathId,
            activePathLabel: firstStep?.pathLabel,
            visitedStepIds: firstStep?.id ? [firstStep.id] : [],
            completedObjectives: [],
            questFlags: [],
            branchHistory: [],
            startedAt: Date.now(),
            lastOutcomeLog: d.summary || `Quest started: "${questTitle}"`,
            isCompleted: false,
          };
          working.refusedQuestIdsThisTurn = (working.refusedQuestIdsThisTurn || []).filter(
            (id) => id !== d.questId
          );
          changed = true;
          logs.push(`Quest Started: "${questTitle}".`);
          effectNotes.push(`Quest Started · ${questTitle}`);
        }
      } else if (d.kind === 'COMPLETE_QUEST') {
        const prevProg = working.activeQuests[d.questId];
        working.activeQuests[d.questId] = {
          ...(prevProg || {
            questId: d.questId,
            currentStepIndex: Math.max(0, (questDef?.steps?.length || 1) - 1),
            startedAt: Date.now(),
          }),
          endingSummary: d.summary || prevProg?.endingSummary || `Completed "${questTitle}".`,
          lastOutcomeLog: d.summary || `Completed "${questTitle}".`,
          isCompleted: true,
        };
        if (!working.completedQuestIds.includes(d.questId)) {
          working.completedQuestIds.push(d.questId);
        }
        changed = true;
        logs.push(`Quest Completed: "${questTitle}"!`);
        effectNotes.push(`Quest Completed · ${questTitle}`);
      } else if (d.kind === 'FAIL_QUEST') {
        if (working.activeQuests[d.questId]) {
          delete working.activeQuests[d.questId];
          if (working.activeTheaterQuestId === d.questId) {
            working.activeTheaterQuestId = null;
          }
          changed = true;
          logs.push(`Quest Failed: "${questTitle}".`);
          effectNotes.push(`Quest Failed · ${questTitle}`);
        }
      } else if (d.kind === 'ADD_QUEST_FLAG' && d.flag) {
        const prevProg = working.activeQuests[d.questId] || {
          questId: d.questId,
          currentStepIndex: 0,
          startedAt: Date.now(),
          questFlags: [],
        };
        const nextFlags = Array.from(new Set([...(prevProg.questFlags || []), d.flag]));
        working.activeQuests[d.questId] = {
          ...prevProg,
          questFlags: nextFlags,
          lastOutcomeLog: `Turn ${liveTurn}: Flag "${d.flag}" set.`,
        };
        changed = true;
      } else if (d.kind === 'REMOVE_QUEST_FLAG' && d.flag) {
        const prevProg = working.activeQuests[d.questId];
        if (prevProg) {
          working.activeQuests[d.questId] = {
            ...prevProg,
            questFlags: (prevProg.questFlags || []).filter((f) => f !== d.flag),
          };
          changed = true;
        }
      }
    });

    return {
      nextQuestState: changed ? working : undefined,
      logs,
      effectNotes,
    };
  };

  const applyActionResultToWorld = (
    result: ActionResult,
    target: Agent,
    resolvedLocation: WorldNode,
    options?: { deferCinematic?: boolean }
  ) => {
    const liveAgents = agentsRef?.current || agents;
    const liveNodes = worldNodesRef?.current || worldNodes;
    const livePlayer = liveAgents[playerAgentId] || playerAgent;
    const liveStoryState = storyTreeStateRef?.current || storyTreeState;
    const liveStandings = factionStandingsRef?.current || factionStandings;
    const liveQuestState = questStateRef?.current || questState;
    const liveTurn = turnCountRef?.current ?? currentTurn;

    let finalAfterPlayer = livePlayer;
    let finalAfterTarget = target;
    let leveledUpFromAction = false;
    let nextAgentsSnapshot: Record<string, Agent> = { ...liveAgents };
    let nextNodesSnapshot: Record<string, WorldNode> = { ...liveNodes };
    let nextStoryStateSnapshot: StoryTreeState | undefined;
    let nextStandingsSnapshot: Record<string, number> | undefined;
    let nextWorldVarsSnapshot: Record<string, VariableValue> | undefined;
    let nextTurnSnapshot: number | undefined;
    let nextQuestStateSnapshot: PlayerQuestState | undefined;
    const combinedLogs: string[] = [...result.logs];
    const combinedEffectNotes: string[] = [...(result.effectNotes || [])];

    // 1. Dynamically created locations (before other location merges so links apply cleanly)
    if (result.createdLocations && Object.keys(result.createdLocations).length > 0) {
      Object.entries(result.createdLocations).forEach(([locId, newNode]) => {
        nextNodesSnapshot[locId] = newNode;
      });
    }

    // 2. Updated current and other locations
    if (result.updatedLocation) {
      nextNodesSnapshot[resolvedLocation.id] = result.updatedLocation;
    }
    if (result.updatedOtherLocations && Object.keys(result.updatedOtherLocations).length > 0) {
      Object.entries(result.updatedOtherLocations).forEach(([locId, updatedLoc]) => {
        nextNodesSnapshot[locId] = updatedLoc;
      });
    }

    // 3. Player, Target, Other Agents, Spawned Agents, Despawned Agents
    if (result.updatedPlayer) {
      const { updatedAgent, levelsGained, pointsGained } = statService.grantXp(
        result.updatedPlayer,
        0
      );
      if (levelsGained > 0) {
        leveledUpFromAction = true;
        addLog(
          `Level Up! Reached Level ${updatedAgent.level} (+${pointsGained} Stat Points).`,
          'loot'
        );
      }
      finalAfterPlayer = updatedAgent;
      nextAgentsSnapshot[livePlayer.id] = updatedAgent;
    }
    if (result.updatedTarget) {
      finalAfterTarget = result.updatedTarget;
      nextAgentsSnapshot[target.id] = result.updatedTarget;
    }
    if (result.updatedOtherAgents && Object.keys(result.updatedOtherAgents).length > 0) {
      Object.entries(result.updatedOtherAgents).forEach(([agentId, updated]) => {
        nextAgentsSnapshot[agentId] = updated;
      });
    }
    if (result.spawnedAgents && Object.keys(result.spawnedAgents).length > 0) {
      Object.entries(result.spawnedAgents).forEach(([agentId, spawned]) => {
        nextAgentsSnapshot[agentId] = spawned;
      });
    }
    if (result.despawnedAgentIds && result.despawnedAgentIds.length > 0) {
      const despawnSet = new Set(result.despawnedAgentIds.filter((id) => id !== livePlayer.id));
      despawnSet.forEach((id) => {
        delete nextAgentsSnapshot[id];
      });
      Object.keys(nextNodesSnapshot).forEach((locId) => {
        const node = nextNodesSnapshot[locId];
        if ((node.presentAgentIds || []).some((id) => despawnSet.has(id))) {
          nextNodesSnapshot[locId] = {
            ...node,
            presentAgentIds: node.presentAgentIds.filter((id) => !despawnSet.has(id)),
          };
        }
      });
    }

    // 4. Universal Faction standing effects
    if (result.factionChanges && Object.keys(result.factionChanges).length > 0) {
      let runningStandings = { ...liveStandings };
      const allFactions = modService.getMergedFactions();
      Object.entries(result.factionChanges).forEach(([factionId, change]) => {
        if (change.op === 'SET') {
          runningStandings[factionId] = Math.max(-100, Math.min(100, Math.round(change.value)));
        } else {
          const delta = change.op === 'SUB' ? -Math.abs(change.value) : change.value;
          const res = applyFactionStandingDelta(runningStandings, factionId, delta, allFactions, false);
          runningStandings = res.standings;
        }
      });
      nextStandingsSnapshot = runningStandings;
    }

    // 5. Global world variables
    if (result.worldVariablesChanged && result.worldVariables) {
      nextWorldVarsSnapshot = result.worldVariables;
    }

    // 6. Turn adjustments
    if (typeof result.turnSet === 'number') {
      nextTurnSnapshot = result.turnSet;
    } else if (result.turnDelta && result.turnDelta !== 0) {
      nextTurnSnapshot = Math.max(1, liveTurn + result.turnDelta);
    }

    // 7. Story flag removals
    if (result.storyFlagsRemoved && result.storyFlagsRemoved.length > 0) {
      const removedSet = new Set(result.storyFlagsRemoved);
      nextStoryStateSnapshot = {
        ...(nextStoryStateSnapshot || liveStoryState),
        storyFlags: (nextStoryStateSnapshot || liveStoryState).storyFlags.filter(
          (f) => !removedSet.has(f)
        ),
      };
    }

    // 8. Story tree integration
    if (result.completeStoryNodeId) {
      const completion = completeStoryNode(
        result.completeStoryNodeId,
        nextStoryStateSnapshot || liveStoryState,
        storyNodes,
        nextAgentsSnapshot,
        nextNodesSnapshot,
        livePlayer.id,
        liveTurn,
        result.setStoryFlags || [],
        result.worldChanges || [],
        result.logs[0]
      );
      nextStoryStateSnapshot = completion.storyTreeState;
      nextAgentsSnapshot = completion.agents;
      nextNodesSnapshot = completion.worldNodes;

      if (completion.xpGranted > 0 && nextAgentsSnapshot[livePlayer.id]) {
        const { updatedAgent, levelsGained, pointsGained } = statService.grantXp(
          nextAgentsSnapshot[livePlayer.id],
          completion.xpGranted
        );
        nextAgentsSnapshot[livePlayer.id] = updatedAgent;
        if (levelsGained > 0) {
          leveledUpFromAction = true;
          addLog(
            `Level Up! Reached Level ${updatedAgent.level} (+${pointsGained} Stat Points).`,
            'loot'
          );
        }
      }
      if (nextAgentsSnapshot[livePlayer.id]) {
        finalAfterPlayer = nextAgentsSnapshot[livePlayer.id];
      }
      const completedNode = storyNodes.find((n) => n.id === result.completeStoryNodeId);
      const allChanges: StoryWorldChange[] = [
        ...(completedNode?.worldChanges || []),
        ...(result.worldChanges || []),
      ];
      if (onStoryWorldShift) {
        const realmLogs = onStoryWorldShift({
          completedNode,
          worldChanges: allChanges,
          outcomeNote: result.logs[0],
          locationId: completedNode?.locationId || resolvedLocation.id,
        });
        if (realmLogs.length > 0) {
          combinedLogs.push(...realmLogs);
        }
      }
      combinedLogs.push(...completion.logs);
    } else if (result.activateStoryNodeId) {
      const activation = activateStoryNode(
        result.activateStoryNodeId,
        nextStoryStateSnapshot || liveStoryState,
        storyNodes,
        nextAgentsSnapshot[livePlayer.id]
      );
      if (activation.activated) {
        nextStoryStateSnapshot = activation.storyTreeState;
      }
    } else if (
      (result.setStoryFlags && result.setStoryFlags.length > 0) ||
      (result.worldChanges && result.worldChanges.length > 0)
    ) {
      if (result.setStoryFlags && result.setStoryFlags.length > 0) {
        const baseStory = nextStoryStateSnapshot || liveStoryState;
        nextStoryStateSnapshot = {
          ...baseStory,
          storyFlags: Array.from(new Set([...baseStory.storyFlags, ...result.setStoryFlags])),
        };
      }
      if (result.worldChanges && result.worldChanges.length > 0) {
        const mutation = applyStoryWorldChanges(
          result.worldChanges,
          nextAgentsSnapshot,
          nextNodesSnapshot,
          livePlayer.id
        );
        nextAgentsSnapshot = mutation.agents;
        nextNodesSnapshot = mutation.worldNodes;
        if (mutation.xpGranted > 0 && nextAgentsSnapshot[livePlayer.id]) {
          const { updatedAgent, levelsGained, pointsGained } = statService.grantXp(
            nextAgentsSnapshot[livePlayer.id],
            mutation.xpGranted
          );
          nextAgentsSnapshot[livePlayer.id] = updatedAgent;
          if (levelsGained > 0) {
            leveledUpFromAction = true;
            addLog(
              `Level Up! Reached Level ${updatedAgent.level} (+${pointsGained} Stat Points).`,
              'loot'
            );
          }
        }
        if (nextAgentsSnapshot[livePlayer.id]) {
          finalAfterPlayer = nextAgentsSnapshot[livePlayer.id];
        }
        if (onStoryWorldShift) {
          const realmLogs = onStoryWorldShift({
            worldChanges: result.worldChanges,
            outcomeNote: result.logs[0],
            locationId: resolvedLocation.id,
          });
          if (realmLogs.length > 0) {
            combinedLogs.push(...realmLogs);
          }
        }
        combinedLogs.push(...mutation.logs);
      }
    }

    // 9. Nonlinear Quest Path Shift & Universal Quest Directives
    let workingQuestState = liveQuestState;
    if (result.questShift && workingQuestState) {
      const shiftRes = applyQuestPathShift(
        workingQuestState,
        quests,
        result.questShift,
        liveTurn,
        target.name
      );
      if (shiftRes.applied) {
        workingQuestState = shiftRes.questState;
        nextQuestStateSnapshot = shiftRes.questState;
        if (shiftRes.logMessage) {
          combinedLogs.push(shiftRes.logMessage);
        }
        const routeName =
          result.questShift.pathLabel || shiftRes.newStep?.pathLabel || shiftRes.newStep?.title;
        combinedEffectNotes.push(
          routeName
            ? `Quest Path Shifted · ${shiftRes.quest?.title}: ${routeName}`
            : `Quest Objective Updated · ${shiftRes.quest?.title}`
        );
      }
    }
    if (result.questDirectives && result.questDirectives.length > 0 && workingQuestState) {
      const qRes = applyQuestDirectives(result.questDirectives, workingQuestState, liveTurn);
      if (qRes.nextQuestState) {
        nextQuestStateSnapshot = qRes.nextQuestState;
      }
      combinedLogs.push(...qRes.logs);
      combinedEffectNotes.push(...qRes.effectNotes);
    }

    const stateMutated = Boolean(
      result.updatedPlayer ||
        result.updatedTarget ||
        (result.updatedOtherAgents && Object.keys(result.updatedOtherAgents).length > 0) ||
        (result.spawnedAgents && Object.keys(result.spawnedAgents).length > 0) ||
        (result.despawnedAgentIds && result.despawnedAgentIds.length > 0) ||
        result.updatedLocation ||
        (result.updatedOtherLocations && Object.keys(result.updatedOtherLocations).length > 0) ||
        (result.createdLocations && Object.keys(result.createdLocations).length > 0) ||
        nextStoryStateSnapshot ||
        nextStandingsSnapshot ||
        nextWorldVarsSnapshot ||
        nextQuestStateSnapshot ||
        typeof nextTurnSnapshot === 'number' ||
        (result.worldChanges && result.worldChanges.length > 0)
    );

    if (stateMutated) {
      if (agentsRef) {
        agentsRef.current = nextAgentsSnapshot;
      }
      if (worldNodesRef) {
        worldNodesRef.current = nextNodesSnapshot;
      }
      setAgents(nextAgentsSnapshot);
      setWorldNodes(nextNodesSnapshot);
      if (nextStoryStateSnapshot) {
        if (storyTreeStateRef) storyTreeStateRef.current = nextStoryStateSnapshot;
        setStoryTreeState(nextStoryStateSnapshot);
      }
      if (nextStandingsSnapshot && setFactionStandings) {
        if (factionStandingsRef) factionStandingsRef.current = nextStandingsSnapshot;
        setFactionStandings(nextStandingsSnapshot);
      }
      if (nextWorldVarsSnapshot && setWorldVariables) {
        if (worldVariablesRef) worldVariablesRef.current = nextWorldVarsSnapshot;
        setWorldVariables(nextWorldVarsSnapshot);
      }
      if (nextQuestStateSnapshot && setQuestState) {
        if (questStateRef) questStateRef.current = nextQuestStateSnapshot;
        setQuestState(nextQuestStateSnapshot);
      }
      if (typeof nextTurnSnapshot === 'number' && setTurnCount) {
        if (turnCountRef) turnCountRef.current = nextTurnSnapshot;
        setTurnCount(nextTurnSnapshot);
      }
      onSaveProgress?.(
        nextAgentsSnapshot,
        nextNodesSnapshot,
        undefined,
        nextStoryStateSnapshot,
        nextStandingsSnapshot,
        nextWorldVarsSnapshot,
        nextTurnSnapshot,
        nextQuestStateSnapshot
      );
    }

    combinedLogs.forEach((l) =>
      addLog(
        l,
        l.startsWith('Story Focus') ||
          l.startsWith('World Shift') ||
          l.startsWith('Quest ') ||
          l.startsWith('Quest Path Shifted')
          ? 'system'
          : result.success
            ? 'info'
            : 'error'
      )
    );

    // 10. Music & Audio directives
    const activeLocAfter =
      nextNodesSnapshot[finalAfterPlayer.locationId] ||
      nextNodesSnapshot[resolvedLocation.id] ||
      resolvedLocation;
    applyAudioDirectives(result.audioDirectives, activeLocAfter);

    // 11. Cinematic directives
    const resolvedCinematic = resolveCinematicDirective(
      result.cinematicDirectives,
      activeLocAfter.backgroundImage
    );
    if (resolvedCinematic && !options?.deferCinematic) {
      onPlayNarrativeScene?.(resolvedCinematic);
    }

    return {
      finalAfterPlayer,
      finalAfterTarget,
      leveledUpFromAction,
      combinedLogs,
      combinedEffectNotes,
      resolvedCinematic,
      nextAgentsSnapshot,
      nextNodesSnapshot,
    };
  };

  const handleAgentClick = (agentId: string) => {
    if (!playerAgent) return;
    const target = agents[agentId];
    if (!target) return;

    if (target.id === playerAgent.id) {
      const selfEvent = eventService.getEvent(playerAgent, playerAgent, currentLocation, {
        currentTurn,
        resourceNpcLastGatheredTurn,
        storyTreeState,
        factionStandings,
        worldVariables,
        allAgents: agents,
        quests,
        questState,
      });
      setActiveEvent(selfEvent);
      return;
    }

    const event = eventService.getEvent(target, playerAgent, currentLocation, {
      currentTurn,
      resourceNpcLastGatheredTurn,
      storyTreeState,
      factionStandings,
      worldVariables,
      allAgents: agents,
      quests,
      questState,
    });
    setActiveEvent(event);
  };

  const executeResolvedAction = (
    option: EventOption,
    target: Agent,
    dieResult?: { roll: number; total: number },
    rollSummary?: string,
    eventLocationId?: string
  ) => {
    if (!playerAgent) return;
    const beforePlayerSnapshot = JSON.parse(JSON.stringify(playerAgent)) as Agent;
    const beforeTargetSnapshot = JSON.parse(JSON.stringify(target)) as Agent;
    const itemsCatalog = modService.getMergedItems();
    const resolvedLocation =
      (eventLocationId && worldNodes[eventLocationId]) || currentLocation;

    const result = actionService.executeAction(
      option.action,
      playerAgent,
      target,
      resolvedLocation,
      dieResult,
      {
        agents,
        worldNodes,
        factionStandings,
        worldVariables,
        storyFlags: storyTreeState.storyFlags,
        turnCount: currentTurn,
      }
    );

    const applied = applyActionResultToWorld(result, target, resolvedLocation);
    const {
      finalAfterPlayer,
      finalAfterTarget,
      leveledUpFromAction,
      combinedLogs,
      combinedEffectNotes,
      resolvedCinematic,
    } = applied;

    if (
      leveledUpFromAction &&
      result.triggerUi !== 'COMBAT' &&
      result.triggerUi !== 'SIEGE' &&
      result.triggerUi !== 'DEFEND'
    ) {
      setUiState((prev: any) => ({ ...prev, isLevelUpOpen: true }));
    }

    const combatCtx: CombatOutcomeContext | undefined = result.combatOutcomes
      ? {
          targetId: target.id,
          locationId: resolvedLocation.id,
          outcomes: result.combatOutcomes,
        }
      : undefined;

    if (result.triggerUi === 'COMBAT') {
      if (result.outcomeTitle) {
        addLog(`[${result.outcomeTitle}]`, result.success ? 'info' : 'error');
      }
      setActiveEvent(null);
      if (finalAfterPlayer.stats.hp <= 0) {
        setActiveEncounterOutcome?.(null);
        return;
      }
      if (!finalAfterTarget || finalAfterTarget.id === playerAgent.id || finalAfterTarget.stats.hp <= 0) {
        addLog(`${target.name} cannot enter combat.`, 'info');
        setActiveEncounterOutcome?.(null);
        return;
      }
      startCombat([target.id], [], [], combatCtx);
      return;
    } else if (result.triggerUi === 'SIEGE') {
      setActiveEvent(null);
      const goblin1 = spawnTempAgent(NPC_ORC_GRUNT, 's1');
      const goblin2 = spawnTempAgent(NPC_ORC_GRUNT, 's2');

      const existingKingId = currentLocation.presentAgentIds.find(
        (id) => agents[id]?.role === 'LEADER'
      );
      const king = existingKingId
        ? agents[existingKingId]
        : spawnTempAgent(NPC_KING_ALARIC, 'leader');

      const existingWarlordId = currentLocation.presentAgentIds.find(
        (id) => agents[id]?.role === 'BOSS'
      );
      const warlord = existingWarlordId
        ? agents[existingWarlordId]
        : spawnTempAgent(BOSS_WARLORD, 'attacker');

      const cityId = currentLocation.associatedAgentId || target.id;
      const enemies = [cityId, king.id];
      const allies = [warlord.id, goblin1.id, goblin2.id];

      startCombat(enemies, allies, [king, warlord, goblin1, goblin2], combatCtx);
      return;
    } else if (result.triggerUi === 'DEFEND') {
      setActiveEvent(null);
      const goblin1 = spawnTempAgent(NPC_ORC_GRUNT, 's1');
      const goblin2 = spawnTempAgent(NPC_ORC_GRUNT, 's2');
      const goblin3 = spawnTempAgent(NPC_ORC_GRUNT, 's3');

      const existingKingId = currentLocation.presentAgentIds.find(
        (id) => agents[id]?.role === 'LEADER'
      );
      const king = existingKingId
        ? agents[existingKingId]
        : spawnTempAgent(NPC_KING_ALARIC, 'leader');

      const existingWarlordId = currentLocation.presentAgentIds.find(
        (id) => agents[id]?.role === 'BOSS'
      );
      const warlord = existingWarlordId
        ? agents[existingWarlordId]
        : spawnTempAgent(BOSS_WARLORD, 'attacker');

      const cityId = currentLocation.associatedAgentId || target.id;
      const enemies = [warlord.id, goblin1.id, goblin2.id, goblin3.id];
      const allies = [cityId, king.id];

      startCombat(enemies, allies, [king, warlord, goblin1, goblin2, goblin3], combatCtx);
      return;
    } else if (result.triggerUi === 'TRADE') {
      setActiveEvent(null);
      setActiveTradePartnerId(target.id);
      setUiState((prev: any) => ({ ...prev, isTradeOpen: true }));
      return;
    } else if (result.triggerUi === 'ALCHEMY') {
      setActiveEvent(null);
      setUiState((prev: any) => ({ ...prev, isAlchemyOpen: true }));
      return;
    } else if (result.triggerUi === 'MAP') {
      setActiveEvent(null);
      setUiState((prev: any) => ({ ...prev, isMapOpen: true }));
      return;
    } else if (result.triggerUi === 'CUTSCENE') {
      setActiveEvent(null);
      setActiveEncounterOutcome?.(null);
      if (!resolvedCinematic && onPlayNarrativeScene) {
        const allScenes = narratives.length > 0 ? narratives : modService.getMergedNarratives();
        if (allScenes[0]) {
          onPlayNarrativeScene(allScenes[0]);
        }
      }
      return;
    }

    setActiveEvent(null);

    // Stepping away / leaving an encounter advances directly to the next encounter without a blocking outcome screen
    if (option.id === 'opt_resource_leave' || option.action?.id === 'act_leave') {
      setActiveEncounterOutcome?.(null);
      return;
    }

    // If a cinematic was launched directly by this option, let it take center stage without a blocking outcome modal underneath
    if (resolvedCinematic) {
      setActiveEncounterOutcome?.(null);
      return;
    }

    if (setActiveEncounterOutcome) {
      const checkFailed = !result.success || result.logs.some((l) => l.includes('FAILED'));
      const outcomeReport = buildEncounterOutcomeReport({
        beforePlayer: beforePlayerSnapshot,
        afterPlayer: finalAfterPlayer,
        targetAgent: finalAfterTarget,
        beforeTarget: beforeTargetSnapshot,
        afterTarget: finalAfterTarget,
        effectNotes: combinedEffectNotes,
        actionLabel: option.label,
        logs: combinedLogs,
        rollSummary,
        outcomeTitle: result.outcomeTitle,
        outcomeTier: result.outcomeTier,
        outcomeDisplayMode: result.outcomeDisplayMode,
        customOutcomeText: result.customOutcomeText,
        success: !checkFailed,
        itemsCatalog,
      });
      setActiveEncounterOutcome(outcomeReport);
    }
  };

  /**
   * Executes a universal ActionOutcome triggered upon Combat Victory, Defeat, or Flee.
   * Uses live refs so world mutations always apply cleanly against post-combat state.
   */
  const executeCombatOutcome = (
    kind: 'VICTORY' | 'DEFEAT' | 'FLEE',
    outcome: ActionOutcome,
    targetId: string,
    locationId: string
  ): { revivedPlayer: boolean; pendingCinematic: NarrativeScene | null } => {
    const liveAgents = agentsRef?.current || agents;
    const liveNodes = worldNodesRef?.current || worldNodes;
    const livePlayer = liveAgents[playerAgentId];
    if (!livePlayer) return { revivedPlayer: false, pendingCinematic: null };

    const liveTarget = liveAgents[targetId] || livePlayer;
    const liveLocation =
      liveNodes[locationId] || liveNodes[livePlayer.locationId] || currentLocation;
    const liveStoryState = storyTreeStateRef?.current || storyTreeState;
    const liveStandings = factionStandingsRef?.current || factionStandings;
    const liveWorldVars = worldVariablesRef?.current || worldVariables;
    const liveTurn = turnCountRef?.current ?? currentTurn;

    const result = actionService.executeOutcome(
      outcome,
      livePlayer,
      liveTarget,
      liveLocation,
      {
        agents: liveAgents,
        worldNodes: liveNodes,
        factionStandings: liveStandings,
        worldVariables: liveWorldVars,
        storyFlags: liveStoryState.storyFlags,
        turnCount: liveTurn,
      },
      kind === 'VICTORY'
    );

    const applied = applyActionResultToWorld(result, liveTarget, liveLocation, {
      deferCinematic: kind === 'VICTORY',
    });

    return {
      revivedPlayer: applied.finalAfterPlayer.stats.hp > 0,
      pendingCinematic: kind === 'VICTORY' ? applied.resolvedCinematic : null,
    };
  };

  /**
   * Executes a universal ActionOutcome from any card source (including Quest starter & step cards)
   * using live refs so world, NPC, location, audio, cinematic, and quest changes always stay synchronized.
   */
  const executeUniversalOutcome = (
    outcome: ActionOutcome,
    targetId?: string,
    locationId?: string,
    isSuccess = true
  ) => {
    const liveAgents = agentsRef?.current || agents;
    const liveNodes = worldNodesRef?.current || worldNodes;
    const livePlayer = liveAgents[playerAgentId];
    if (!livePlayer) return null;

    const liveTarget = (targetId && liveAgents[targetId]) || livePlayer;
    const liveLocation =
      (locationId && liveNodes[locationId]) ||
      liveNodes[livePlayer.locationId] ||
      currentLocation;
    const liveStoryState = storyTreeStateRef?.current || storyTreeState;
    const liveStandings = factionStandingsRef?.current || factionStandings;
    const liveWorldVars = worldVariablesRef?.current || worldVariables;
    const liveTurn = turnCountRef?.current ?? currentTurn;

    const result = actionService.executeOutcome(
      outcome,
      livePlayer,
      liveTarget,
      liveLocation,
      {
        agents: liveAgents,
        worldNodes: liveNodes,
        factionStandings: liveStandings,
        worldVariables: liveWorldVars,
        storyFlags: liveStoryState.storyFlags,
        turnCount: liveTurn,
      },
      isSuccess
    );

    return applyActionResultToWorld(result, liveTarget, liveLocation);
  };

  const handleEventAction = (option: EventOption, event: GameEvent) => {
    if (!playerAgent) return;
    const target = agents[event.targetAgentId] || playerAgent;

    if (option.action?.type === 'GATHER_RESOURCE_NPC') {
      const itemsCatalog = modService.getMergedItems();
      const config = normalizeResourceConfig(target.resourceConfig);
      const cooldownCheck = canGatherFromResourceNpc(
        target.id,
        config,
        currentTurn,
        resourceNpcLastGatheredTurn
      );

      const gatherResult = gatherFromResourceNpc({
        player: playerAgent,
        resourceAgent: target,
        currentTurn,
        lastGatheredMap: resourceNpcLastGatheredTurn,
        itemsCatalog,
      });

      const commitGatherResult = () => {
        if (gatherResult.success) {
          const nextAgentsSnapshot = {
            ...agents,
            [playerAgent.id]: gatherResult.updatedPlayer,
          };
          setAgents((prev) => ({ ...prev, [playerAgent.id]: gatherResult.updatedPlayer }));
          setResourceNpcLastGatheredTurn(gatherResult.updatedLastGatheredMap);
          gatherResult.logs.forEach((l) => addLog(l, 'loot'));
          onSaveProgress?.(nextAgentsSnapshot, worldNodes, gatherResult.updatedLastGatheredMap);
        } else {
          gatherResult.logs.forEach((l) => addLog(l, 'error'));
        }
        setActiveEvent(null);
        setActiveEncounterOutcome?.(null);
      };

      if (cooldownCheck.allowed && gatherResult.success && setDiceRollRequest) {
        const yieldInfo = getEffectiveYieldRange(config, playerAgent.stats);
        const rangeLabel = `${config.minAmount}-${config.maxAmount}`;
        setActiveEvent(null);
        setActiveEncounterOutcome?.(null);
        setDiceRollRequest({
          id: `gather_${target.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title: `${target.name} · Gather`,
          subtitle: `Base Roll (${rangeLabel}) + ${yieldInfo.scalingStat.toUpperCase()} Bonus`,
          attribute: yieldInfo.scalingStat.toUpperCase(),
          minRoll: config.minAmount,
          maxRoll: config.maxAmount,
          rangeLabel,
          modifier: yieldInfo.statBonus,
          modifierLabel: `${yieldInfo.scalingStat.toUpperCase()} Bonus`,
          predeterminedRoll: gatherResult.baseQuantity,
          subResultText: gatherResult.itemName
            ? `+${gatherResult.totalQuantity}x ${gatherResult.itemName}`
            : undefined,
          dc: undefined,
          onComplete: () => {
            setDiceRollRequest(null);
            commitGatherResult();
          },
        });
        return;
      }

      commitGatherResult();
      return;
    }

    // If this action requires an Attribute Check (isCheck), animate the 3D D20 roll first
    if (option.action?.isCheck && setDiceRollRequest) {
      const hasGoldReq = Boolean(option.action.reqGold && playerAgent.gold < option.action.reqGold);
      const hasItemReq = Boolean(
        option.action.reqItemId &&
          !playerAgent.inventory.some(
            (i) => i.itemId === option.action.reqItemId && i.quantity >= 1
          )
      );

      if (!hasGoldReq && !hasItemReq) {
        const attr = option.action.checkAttribute || 'str';
        const attrVal = playerAgent.stats[attr] || 10;
        const mod = Math.floor((attrVal - 10) / 2);
        const dc = option.action.difficultyClass || 10;
        const modSign = mod >= 0 ? `+${mod}` : `${mod}`;

        setActiveEvent(null);
        setDiceRollRequest({
          id: `check_${option.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title: `${option.label} · ${attr.toUpperCase()} Check`,
          subtitle: target.name,
          attribute: attr.toUpperCase(),
          minRoll: 1,
          maxRoll: 20,
          rangeLabel: '1-20',
          modifier: mod,
          dc,
          targetLabel: 'DC',
          onComplete: (roll: number, total: number) => {
            setDiceRollRequest(null);
            const passed = roll === 20 || (roll !== 1 && total >= dc);
            const summary = `${attr.toUpperCase()} Check (1-20): Rolled ${roll} ${modSign} = ${total} vs DC ${dc} · ${
              passed ? 'SUCCESS' : 'FAILED'
            }`;
            executeResolvedAction(option, target, { roll, total }, summary, event.locationId);
          },
        });
        return;
      }
    }

    executeResolvedAction(option, target, undefined, undefined, event.locationId);
  };

  const updateAgentsAfterTrade = (p: Agent, m: Agent) => {
    const nextAgents = { ...agents, [p.id]: p, [m.id]: m };
    setAgents((prev) => ({ ...prev, [p.id]: p, [m.id]: m }));
    onSaveProgress?.(nextAgents, worldNodes);
  };

  return {
    handleAgentClick,
    handleEventAction,
    updateAgentsAfterTrade,
    executeCombatOutcome,
    executeUniversalOutcome,
  };
};
