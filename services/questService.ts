import {
  Agent,
  GameEvent,
  PlayerQuestState,
  QuestCondition,
  QuestDefinition,
  WorldNode,
} from '../types';

export const QUEST_STARTER_ID_PREFIX = 'quest_starter__';

export function isQuestStarterCardId(cardId: string): boolean {
  return cardId.startsWith(QUEST_STARTER_ID_PREFIX);
}

export function getQuestIdFromStarterCardId(cardId: string): string | null {
  if (!isQuestStarterCardId(cardId)) return null;
  return cardId.slice(QUEST_STARTER_ID_PREFIX.length);
}

export function evaluateSingleCondition(
  condition: QuestCondition,
  player: Agent | null | undefined,
  location: WorldNode | null | undefined,
  agentsMap: Record<string, Agent>,
  questState: PlayerQuestState
): boolean {
  switch (condition.type) {
    case 'LOCATION_ID': {
      if (!location) return false;
      const targetLoc = String(condition.value).trim();
      if (!targetLoc || targetLoc === 'ANY') return true;
      return location.id === targetLoc;
    }
    case 'COMPLETED_QUEST_ID': {
      const reqQuestId = String(condition.value).trim();
      if (!reqQuestId) return true;
      return questState.completedQuestIds.includes(reqQuestId);
    }
    case 'MIN_LEVEL': {
      if (!player) return false;
      return player.level >= Number(condition.value || 1);
    }
    case 'MIN_POWER': {
      if (!player) return false;
      return player.power >= Number(condition.value || 0);
    }
    case 'MIN_LOCATION_STABILITY': {
      if (!location) return false;
      return (location.stability ?? 50) >= Number(condition.value || 0);
    }
    case 'MAX_LOCATION_BLIGHT': {
      if (!location) return false;
      return (location.blightLevel ?? 0) <= Number(condition.value ?? 100);
    }
    case 'HAS_ITEM': {
      if (!player) return false;
      const itemId = String(condition.value).trim();
      if (!itemId) return true;
      const inBag = (player.inventory || []).some(
        (item) => item && item.itemId === itemId && item.quantity > 0
      );
      const inEquip = (Object.values(player.equipment || {}) as (string | undefined)[]).some(
        (eqId) => eqId === itemId
      );
      return inBag || inEquip;
    }
    case 'HAS_FACTION': {
      if (!player) return false;
      const targetFaction = String(condition.value).trim();
      if (!targetFaction) return true;
      return (player.factions || []).includes(targetFaction);
    }
    case 'PRESENT_AGENT_ID': {
      if (!location) return false;
      const targetAgentId = String(condition.value).trim();
      if (!targetAgentId) return true;
      if ((location.presentAgentIds || []).includes(targetAgentId)) return true;
      return (Object.values(agentsMap) as Agent[]).some(
        (agent) =>
          agent.stats.hp > 0 &&
          agent.locationId === location.id &&
          (agent.id === targetAgentId || agent.id.startsWith(`${targetAgentId}_`))
      );
    }
    default:
      return true;
  }
}

export function evaluateQuestConditions(
  quest: QuestDefinition,
  player: Agent | null | undefined,
  location: WorldNode | null | undefined,
  agentsMap: Record<string, Agent>,
  questState: PlayerQuestState
): boolean {
  const conditions = quest.conditions || [];
  for (const cond of conditions) {
    if (!evaluateSingleCondition(cond, player, location, agentsMap, questState)) {
      return false;
    }
  }
  return true;
}

export function getEligibleQuestStarters(
  quests: QuestDefinition[],
  player: Agent | null | undefined,
  location: WorldNode | null | undefined,
  agentsMap: Record<string, Agent>,
  questState: PlayerQuestState
): QuestDefinition[] {
  if (!player || !location) return [];
  return quests.filter((quest) => {
    if (questState.completedQuestIds.includes(quest.id)) return false;
    if (questState.activeQuests[quest.id]) return false;
    if ((questState.refusedQuestIdsThisTurn || []).includes(quest.id)) return false;
    return evaluateQuestConditions(quest, player, location, agentsMap, questState);
  });
}

export function buildQuestStarterCardAgentAndEvent(
  quest: QuestDefinition,
  locationId: string
): {
  cardId: string;
  agent: Agent;
  event: GameEvent;
} {
  const cardId = `${QUEST_STARTER_ID_PREFIX}${quest.id}`;
  const starter = quest.starterCard;

  const agent: Agent = {
    id: cardId,
    name: starter.title,
    type: 'NPC',
    role: 'LEADER',
    level: 1,
    icon: starter.icon || 'npc_villager_male',
    locationId,
    gold: quest.rewards?.gold || 100,
    power: Math.max(12, (quest.steps?.length || 1) * 3),
    stats: {
      str: 10,
      dex: 10,
      con: 10,
      int: 12,
      wis: 12,
      cha: 12,
      hp: 30,
      maxHp: 30,
      mana: 10,
      maxMana: 10,
      stamina: 20,
      maxStamina: 20,
      concentration: 10,
      maxConcentration: 10,
      ac: 11,
      xp: 0,
      maxXp: 100,
      level: 1,
      name: starter.npcName || starter.title,
      class: `Quest · ${quest.steps.length} Steps`,
    },
    inventory: [],
    equipment: {},
    activeBuffs: [],
    knownSpells: [],
    knownAbilities: [],
    resistances: [],
    weaknesses: [],
    factions: ['villagers'],
    relationships: [],
    questIds: [quest.id],
  };

  const event: GameEvent = {
    id: `event_${cardId}`,
    definitionId: `quest_starter_def_${quest.id}`,
    targetAgentId: cardId,
    locationId,
    description: starter.description,
    options: [
      {
        id: `accept_${quest.id}`,
        label: starter.acceptLabel || 'Accept Quest',
        action: {
          id: `act_accept_quest_${quest.id}`,
          type: 'ACCEPT_QUEST',
          params: { questId: quest.id },
          success: {
            log: `You accepted the quest: "${quest.title}".`,
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: `refuse_${quest.id}`,
        label: starter.refuseLabel || 'Refuse',
        action: {
          id: `act_refuse_quest_${quest.id}`,
          type: 'REFUSE_QUEST',
          params: { questId: quest.id },
          success: {
            log: `You declined "${quest.title}" for now.`,
            trigger: 'CLOSE',
          },
        },
      },
      {
        id: `accept_inquire_${quest.id}`,
        label: 'Ask Details & Accept',
        action: {
          id: `act_accept_inquire_${quest.id}`,
          type: 'ACCEPT_QUEST',
          params: { questId: quest.id },
          success: {
            log: `After questioning ${starter.npcName || 'the messenger'}, you accepted "${quest.title}".`,
            trigger: 'CLOSE',
          },
        },
      },
    ],
  };

  return { cardId, agent, event };
}

export function resolveNextQuestStepIndex(
  currentIndex: number,
  totalSteps: number,
  directive?: number | 'NEXT' | 'COMPLETE'
): number | 'COMPLETE' {
  if (directive === 'COMPLETE') return 'COMPLETE';
  if (typeof directive === 'number') {
    if (directive < 0) return 0;
    if (directive >= totalSteps) return 'COMPLETE';
    return directive;
  }
  const next = currentIndex + 1;
  if (next >= totalSteps) return 'COMPLETE';
  return next;
}
