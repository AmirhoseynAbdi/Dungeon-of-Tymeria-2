import React from 'react';
import { Agent, WorldNode, GameEvent, EventOption } from '../../types';
import { eventService } from '../../services/eventService';
import { actionService } from '../../services/actionService';
import { statService } from '../../services/statService';
import { modService } from '../../services/modService';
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
import { NPC_ORC_GRUNT, BOSS_WARLORD, NPC_KING_ALARIC } from '../../static/agentData';

interface InteractionLogicProps {
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  playerAgentId: string;
  currentLocation: WorldNode;
  currentTurn: number;
  resourceNpcLastGatheredTurn: Record<string, number>;
  setResourceNpcLastGatheredTurn: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  setAgents: React.Dispatch<React.SetStateAction<Record<string, Agent>>>;
  setWorldNodes: React.Dispatch<React.SetStateAction<Record<string, WorldNode>>>;
  setActiveEvent: (event: any) => void;
  setActiveTradePartnerId: (id: string | null) => void;
  setUiState: React.Dispatch<React.SetStateAction<any>>;
  setDiceRollRequest?: (req: any) => void;
  setActiveEncounterOutcome?: (report: EncounterOutcomeReport | null) => void;
  addLog: (msg: string, type?: any) => void;
  startCombat: (opponents: string[], allies: string[], temps?: Agent[]) => void;
  onSaveProgress?: (
    agents: Record<string, Agent>,
    worldNodes?: Record<string, WorldNode>,
    lastGatheredMap?: Record<string, number>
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
  setAgents,
  setWorldNodes,
  setActiveEvent,
  setActiveTradePartnerId,
  setUiState,
  setDiceRollRequest,
  setActiveEncounterOutcome,
  addLog,
  startCombat,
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
      });
      setActiveEvent(selfEvent);
      return;
    }

    const event = eventService.getEvent(target, playerAgent, currentLocation, {
      currentTurn,
      resourceNpcLastGatheredTurn,
    });
    setActiveEvent(event);
  };

  const executeResolvedAction = (
    option: EventOption,
    target: Agent,
    dieResult?: { roll: number; total: number },
    rollSummary?: string
  ) => {
    if (!playerAgent) return;
    const beforePlayerSnapshot = JSON.parse(JSON.stringify(playerAgent)) as Agent;
    const itemsCatalog = modService.getMergedItems();

    const result = actionService.executeAction(
      option.action,
      playerAgent,
      target,
      currentLocation,
      dieResult
    );

    let finalAfterPlayer = playerAgent;
    let leveledUpFromAction = false;
    const nextAgentsSnapshot: Record<string, Agent> = { ...agents };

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
      setAgents((prev) => ({ ...prev, [playerAgent.id]: updatedAgent }));
    }
    if (result.updatedTarget) {
      nextAgentsSnapshot[target.id] = result.updatedTarget;
      setAgents((prev) => ({ ...prev, [target.id]: result.updatedTarget! }));
    }
    const nextNodesSnapshot: Record<string, WorldNode> = { ...worldNodes };
    if (result.updatedLocation) {
      nextNodesSnapshot[currentLocation.id] = result.updatedLocation;
      setWorldNodes((prev) => ({ ...prev, [currentLocation.id]: result.updatedLocation! }));
    }
    if (result.updatedPlayer || result.updatedTarget || result.updatedLocation) {
      onSaveProgress?.(nextAgentsSnapshot, nextNodesSnapshot);
    }

    result.logs.forEach((l) => addLog(l, result.success ? 'info' : 'error'));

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

    if (setActiveEncounterOutcome) {
      const checkFailed = !result.success || result.logs.some((l) => l.includes('FAILED'));
      const outcomeReport = buildEncounterOutcomeReport({
        beforePlayer: beforePlayerSnapshot,
        afterPlayer: finalAfterPlayer,
        targetAgent: target,
        actionLabel: option.label,
        logs: result.logs,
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
      const beforePlayerSnapshot = JSON.parse(JSON.stringify(playerAgent)) as Agent;
      const config = normalizeResourceConfig(target.resourceConfig);
      const cooldownCheck = canGatherFromResourceNpc(
        target.id,
        config,
        currentTurn,
        resourceNpcLastGatheredTurn
      );

      const applyGatherWithRoll = (predeterminedBaseRoll?: number) => {
        const gatherResult = gatherFromResourceNpc({
          player: playerAgent,
          resourceAgent: target,
          currentTurn,
          lastGatheredMap: resourceNpcLastGatheredTurn,
          itemsCatalog,
          predeterminedBaseRoll,
        });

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

        if (setActiveEncounterOutcome) {
          const rangeStr = `${config.minAmount}-${config.maxAmount}`;
          const rollSummary = gatherResult.success
            ? `D20 Gather Roll (${rangeStr}): Rolled ${gatherResult.baseQuantity} + ${gatherResult.statBonus} ${gatherResult.scalingStat.toUpperCase()} = ${gatherResult.totalQuantity}`
            : undefined;
          const report = buildEncounterOutcomeReport({
            beforePlayer: beforePlayerSnapshot,
            afterPlayer: gatherResult.updatedPlayer,
            targetAgent: target,
            actionLabel: option.label,
            logs: gatherResult.logs,
            rollSummary,
            success: gatherResult.success,
            itemsCatalog,
          });
          setActiveEncounterOutcome(report);
        }
      };

      if (cooldownCheck.allowed && setDiceRollRequest) {
        const yieldInfo = getEffectiveYieldRange(config, playerAgent.stats);
        const rangeLabel = `${config.minAmount}-${config.maxAmount}`;
        setActiveEvent(null);
        setDiceRollRequest({
          title: `${target.name} · Gather`,
          subtitle: `Base Roll (${rangeLabel}) + ${yieldInfo.scalingStat.toUpperCase()} Bonus`,
          attribute: yieldInfo.scalingStat.toUpperCase(),
          minRoll: config.minAmount,
          maxRoll: config.maxAmount,
          rangeLabel,
          modifier: yieldInfo.statBonus,
          modifierLabel: `${yieldInfo.scalingStat.toUpperCase()} Bonus`,
          dc: undefined,
          onComplete: (roll: number) => {
            setDiceRollRequest(null);
            applyGatherWithRoll(roll);
          },
        });
        return;
      }

      applyGatherWithRoll();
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
            executeResolvedAction(option, target, { roll, total }, summary);
          },
        });
        return;
      }
    }

    executeResolvedAction(option, target);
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
