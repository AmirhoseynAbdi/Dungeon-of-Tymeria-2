import React from 'react';
import {
  Agent,
  WorldNode,
  GameEvent,
  EventOption,
  PlayerQuestState,
  QuestDefinition,
  StoryTreeNode,
  StoryTreeState,
  StoryWorldChange,
  VariableValue,
} from '../../types';
import { eventService } from '../../services/eventService';
import { actionService } from '../../services/actionService';
import { statService } from '../../services/statService';
import { modService } from '../../services/modService';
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
  setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
  setWorldNodes: React.Dispatch<React.SetStateAction<Record<string, WorldNode>>>;
  setActiveEvent: (event: any) => void;
  setActiveTradePartnerId: (id: string | null) => void;
  setUiState: React.Dispatch<React.SetStateAction<any>>;
  setDiceRollRequest?: (req: any) => void;
  setActiveEncounterOutcome?: (report: EncounterOutcomeReport | null) => void;
  addLog: (msg: string, type?: any) => void;
  startCombat: (opponents: string[], allies: string[], temps?: Agent[]) => void;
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
  setAgents,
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

    let finalAfterPlayer = playerAgent;
    let finalAfterTarget = target;
    let leveledUpFromAction = false;
    let nextAgentsSnapshot: Record<string, Agent> = { ...agents };
    let nextNodesSnapshot: Record<string, WorldNode> = { ...worldNodes };
    let nextStoryStateSnapshot: StoryTreeState | undefined;
    let nextStandingsSnapshot: Record<string, number> | undefined;
    let nextWorldVarsSnapshot: Record<string, VariableValue> | undefined;
    let nextTurnSnapshot: number | undefined;
    let nextQuestStateSnapshot: PlayerQuestState | undefined;
    const combinedLogs: string[] = [...result.logs];
    const combinedEffectNotes: string[] = [...(result.effectNotes || [])];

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
      nextAgentsSnapshot[playerAgent.id] = updatedAgent;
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
    if (result.updatedLocation) {
      nextNodesSnapshot[resolvedLocation.id] = result.updatedLocation;
    }
    if (result.updatedOtherLocations && Object.keys(result.updatedOtherLocations).length > 0) {
      Object.entries(result.updatedOtherLocations).forEach(([locId, updatedLoc]) => {
        nextNodesSnapshot[locId] = updatedLoc;
      });
    }

    // Apply universal Faction standing effects
    if (result.factionChanges && Object.keys(result.factionChanges).length > 0) {
      let runningStandings = { ...factionStandings };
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

    // Apply global world variables
    if (result.worldVariablesChanged && result.worldVariables) {
      nextWorldVarsSnapshot = result.worldVariables;
    }

    // Apply turn adjustments if requested
    if (typeof result.turnSet === 'number') {
      nextTurnSnapshot = result.turnSet;
    } else if (result.turnDelta && result.turnDelta !== 0) {
      nextTurnSnapshot = Math.max(1, currentTurn + result.turnDelta);
    }

    // Apply story flag removals
    if (result.storyFlagsRemoved && result.storyFlagsRemoved.length > 0) {
      const removedSet = new Set(result.storyFlagsRemoved);
      nextStoryStateSnapshot = {
        ...(nextStoryStateSnapshot || storyTreeState),
        storyFlags: (nextStoryStateSnapshot || storyTreeState).storyFlags.filter(
          (f) => !removedSet.has(f)
        ),
      };
    }

    // --- STORY TREE INTEGRATION ---
    if (result.completeStoryNodeId) {
      const completion = completeStoryNode(
        result.completeStoryNodeId,
        storyTreeState,
        storyNodes,
        nextAgentsSnapshot,
        nextNodesSnapshot,
        playerAgent.id,
        currentTurn,
        result.setStoryFlags || [],
        result.worldChanges || [],
        result.logs[0]
      );
      nextStoryStateSnapshot = completion.storyTreeState;
      nextAgentsSnapshot = completion.agents;
      nextNodesSnapshot = completion.worldNodes;

      if (completion.xpGranted > 0 && nextAgentsSnapshot[playerAgent.id]) {
        const { updatedAgent, levelsGained, pointsGained } = statService.grantXp(
          nextAgentsSnapshot[playerAgent.id],
          completion.xpGranted
        );
        nextAgentsSnapshot[playerAgent.id] = updatedAgent;
        if (levelsGained > 0) {
          leveledUpFromAction = true;
          addLog(
            `Level Up! Reached Level ${updatedAgent.level} (+${pointsGained} Stat Points).`,
            'loot'
          );
        }
      }
      if (nextAgentsSnapshot[playerAgent.id]) {
        finalAfterPlayer = nextAgentsSnapshot[playerAgent.id];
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
        storyTreeState,
        storyNodes,
        nextAgentsSnapshot[playerAgent.id]
      );
      if (activation.activated) {
        nextStoryStateSnapshot = activation.storyTreeState;
      }
    } else if (
      (result.setStoryFlags && result.setStoryFlags.length > 0) ||
      (result.worldChanges && result.worldChanges.length > 0)
    ) {
      if (result.setStoryFlags && result.setStoryFlags.length > 0) {
        nextStoryStateSnapshot = {
          ...storyTreeState,
          storyFlags: Array.from(new Set([...storyTreeState.storyFlags, ...result.setStoryFlags])),
        };
      }
      if (result.worldChanges && result.worldChanges.length > 0) {
        const mutation = applyStoryWorldChanges(
          result.worldChanges,
          nextAgentsSnapshot,
          nextNodesSnapshot,
          playerAgent.id
        );
        nextAgentsSnapshot = mutation.agents;
        nextNodesSnapshot = mutation.worldNodes;
        if (mutation.xpGranted > 0 && nextAgentsSnapshot[playerAgent.id]) {
          const { updatedAgent, levelsGained, pointsGained } = statService.grantXp(
            nextAgentsSnapshot[playerAgent.id],
            mutation.xpGranted
          );
          nextAgentsSnapshot[playerAgent.id] = updatedAgent;
          if (levelsGained > 0) {
            leveledUpFromAction = true;
            addLog(
              `Level Up! Reached Level ${updatedAgent.level} (+${pointsGained} Stat Points).`,
              'loot'
            );
          }
        }
        if (nextAgentsSnapshot[playerAgent.id]) {
          finalAfterPlayer = nextAgentsSnapshot[playerAgent.id];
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

    // --- NONLINEAR QUEST PATH SHIFT FROM WORLD CARD OPTION ---
    if (result.questShift && questState) {
      const shiftRes = applyQuestPathShift(
        questState,
        quests,
        result.questShift,
        currentTurn,
        target.name
      );
      if (shiftRes.applied) {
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

    const stateMutated = Boolean(
      result.updatedPlayer ||
        result.updatedTarget ||
        (result.updatedOtherAgents && Object.keys(result.updatedOtherAgents).length > 0) ||
        result.updatedLocation ||
        (result.updatedOtherLocations && Object.keys(result.updatedOtherLocations).length > 0) ||
        nextStoryStateSnapshot ||
        nextStandingsSnapshot ||
        nextWorldVarsSnapshot ||
        nextQuestStateSnapshot ||
        typeof nextTurnSnapshot === 'number' ||
        (result.worldChanges && result.worldChanges.length > 0)
    );

    if (stateMutated) {
      setAgents(nextAgentsSnapshot);
      setWorldNodes(nextNodesSnapshot);
      if (nextStoryStateSnapshot) {
        setStoryTreeState(nextStoryStateSnapshot);
      }
      if (nextStandingsSnapshot && setFactionStandings) {
        setFactionStandings(nextStandingsSnapshot);
      }
      if (nextWorldVarsSnapshot && setWorldVariables) {
        setWorldVariables(nextWorldVarsSnapshot);
      }
      if (nextQuestStateSnapshot && setQuestState) {
        setQuestState(nextQuestStateSnapshot);
      }
      if (typeof nextTurnSnapshot === 'number' && setTurnCount) {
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
        l.startsWith('Story Focus') || l.startsWith('World Shift') || l.startsWith('Quest Path Shifted')
          ? 'system'
          : result.success
            ? 'info'
            : 'error'
      )
    );

    if (
      leveledUpFromAction &&
      result.triggerUi !== 'COMBAT' &&
      result.triggerUi !== 'SIEGE' &&
      result.triggerUi !== 'DEFEND'
    ) {
      setUiState((prev: any) => ({ ...prev, isLevelUpOpen: true }));
    }

    if (result.triggerUi === 'COMBAT') {
      setActiveEvent(null);
      startCombat([target.id], []);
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

      startCombat(enemies, allies, [king, warlord, goblin1, goblin2]);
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

      startCombat(enemies, allies, [king, warlord, goblin1, goblin2, goblin3]);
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
    }

    setActiveEvent(null);

    // Stepping away / leaving an encounter advances directly to the next encounter without a blocking outcome screen
    if (option.id === 'opt_resource_leave' || option.action?.id === 'act_leave') {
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
        success: !checkFailed,
        itemsCatalog,
      });
      setActiveEncounterOutcome(outcomeReport);
    }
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
  };
};
