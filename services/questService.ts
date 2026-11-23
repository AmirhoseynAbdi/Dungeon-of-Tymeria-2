import {
  ActiveQuestProgress,
  Agent,
  EventOption,
  GameEvent,
  PlayerQuestState,
  QuestCondition,
  QuestDefinition,
  QuestPathShift,
  QuestStepCard,
  QuestStepOption,
  QuestWorldCardOption,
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
    power: 15,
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
      class: 'Quest',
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

export function resolveCurrentQuestStep(
  quest: QuestDefinition,
  progress?: ActiveQuestProgress | null
): { step: QuestStepCard | null; stepIndex: number } {
  if (!quest.steps || quest.steps.length === 0) {
    return { step: null, stepIndex: 0 };
  }
  if (progress?.currentStepId) {
    const byId = quest.steps.findIndex((s) => s.id === progress.currentStepId);
    if (byId >= 0) {
      return { step: quest.steps[byId], stepIndex: byId };
    }
  }
  const safeIdx = Math.min(
    Math.max(0, progress?.currentStepIndex ?? 0),
    quest.steps.length - 1
  );
  return { step: quest.steps[safeIdx], stepIndex: safeIdx };
}

export function resolveNextQuestStep(
  quest: QuestDefinition,
  currentStepIndex: number,
  option: QuestStepOption,
  checkPassed: boolean
): { nextStepIndex: number; nextStepId: string | null; isCompleted: boolean } {
  const totalSteps = quest.steps.length;

  const targetStepId = checkPassed
    ? option.nextStepId
    : option.failureNextStepId || (option.failureNextStepIndex ? undefined : option.nextStepId);

  if (targetStepId === 'COMPLETE') {
    return { nextStepIndex: Math.max(0, totalSteps - 1), nextStepId: null, isCompleted: true };
  }

  if (targetStepId) {
    const foundIdx = quest.steps.findIndex((s) => s.id === targetStepId);
    if (foundIdx >= 0) {
      return {
        nextStepIndex: foundIdx,
        nextStepId: quest.steps[foundIdx].id,
        isCompleted: false,
      };
    }
  }

  const directive = checkPassed
    ? option.nextStepIndex
    : option.failureNextStepIndex === 'SAME'
      ? currentStepIndex
      : option.failureNextStepIndex || option.nextStepIndex;

  const resolvedIdx = resolveNextQuestStepIndex(currentStepIndex, totalSteps, directive);
  if (resolvedIdx === 'COMPLETE') {
    return { nextStepIndex: Math.max(0, totalSteps - 1), nextStepId: null, isCompleted: true };
  }

  return {
    nextStepIndex: resolvedIdx,
    nextStepId: quest.steps[resolvedIdx]?.id || null,
    isCompleted: false,
  };
}

export function getVisibleStepOptions(
  step: QuestStepCard,
  progress?: ActiveQuestProgress | null
): QuestStepOption[] {
  const flags = new Set(progress?.questFlags || []);
  const filtered = (step.options || []).filter((opt) => {
    if (opt.reqQuestFlags && opt.reqQuestFlags.some((f) => !flags.has(f))) {
      return false;
    }
    if (opt.reqNotQuestFlags && opt.reqNotQuestFlags.some((f) => flags.has(f))) {
      return false;
    }
    return true;
  });
  return filtered.length > 0 ? filtered : step.options || [];
}

export function getQuestCardOptionsForAgent(
  target: Agent,
  quests: QuestDefinition[],
  questState?: PlayerQuestState
): Array<{ quest: QuestDefinition; override: QuestWorldCardOption; option: EventOption }> {
  if (!questState || !quests || quests.length === 0) return [];
  const matches: Array<{ quest: QuestDefinition; override: QuestWorldCardOption; option: EventOption }> = [];

  for (const quest of quests) {
    const prog = questState.activeQuests?.[quest.id];
    if (!prog || prog.isCompleted) continue;
    if (!quest.worldCardOverrides || quest.worldCardOverrides.length === 0) continue;

    const { step } = resolveCurrentQuestStep(quest, prog);
    const currentStepId = step?.id;
    const flags = new Set(prog.questFlags || []);

    for (const override of quest.worldCardOverrides) {
      if (override.activeOnStepIds && override.activeOnStepIds.length > 0) {
        if (!currentStepId || !override.activeOnStepIds.includes(currentStepId)) {
          continue;
        }
      }
      if (override.reqQuestFlags && override.reqQuestFlags.some((f) => !flags.has(f))) {
        continue;
      }
      if (override.reqNotQuestFlags && override.reqNotQuestFlags.some((f) => flags.has(f))) {
        continue;
      }

      const idMatches = override.targetAgentId
        ? target.id === override.targetAgentId || target.id.startsWith(`${override.targetAgentId}_`)
        : true;
      const roleMatches = override.targetAgentRole ? target.role === override.targetAgentRole : true;
      const factionMatches = override.targetFaction
        ? (target.factions || []).some(
            (f) => f.toUpperCase() === override.targetFaction!.toUpperCase()
          )
        : true;

      if (!override.targetAgentId && !override.targetAgentRole && !override.targetFaction) {
        continue;
      }

      if (idMatches && roleMatches && factionMatches) {
        matches.push({ quest, override, option: override.option });
      }
    }
  }

  return matches;
}

export function getActiveQuestWorldLeads(
  quest: QuestDefinition,
  progress?: ActiveQuestProgress | null
): string[] {
  if (!progress || progress.isCompleted || !quest.worldCardOverrides?.length) return [];
  const { step } = resolveCurrentQuestStep(quest, progress);
  const currentStepId = step?.id;
  const flags = new Set(progress.questFlags || []);
  const hints: string[] = [];

  for (const override of quest.worldCardOverrides) {
    if (!override.hintText) continue;
    if (override.activeOnStepIds && override.activeOnStepIds.length > 0) {
      if (!currentStepId || !override.activeOnStepIds.includes(currentStepId)) continue;
    }
    if (override.reqQuestFlags && override.reqQuestFlags.some((f) => !flags.has(f))) continue;
    if (override.reqNotQuestFlags && override.reqNotQuestFlags.some((f) => flags.has(f))) continue;
    if (!hints.includes(override.hintText)) {
      hints.push(override.hintText);
    }
  }

  return hints;
}

export interface QuestPathShiftResult {
  applied: boolean;
  questState: PlayerQuestState;
  quest?: QuestDefinition;
  newStep?: QuestStepCard | null;
  completedNow: boolean;
  logMessage?: string;
}

export function applyQuestPathShift(
  questState: PlayerQuestState,
  quests: QuestDefinition[],
  shift: QuestPathShift,
  turnCount: number,
  sourceLabel: string
): QuestPathShiftResult {
  const quest = quests.find((q) => q.id === shift.questId);
  if (!quest) {
    return { applied: false, questState, completedNow: false };
  }

  const prevProgress = questState.activeQuests?.[quest.id];
  if (!prevProgress || prevProgress.isCompleted) {
    return { applied: false, questState, quest, completedNow: false };
  }

  const { step: prevStep } = resolveCurrentQuestStep(quest, prevProgress);
  const completedObjectives = [...(prevProgress.completedObjectives || [])];
  const objectiveToRecord = shift.objectiveCompleted || prevStep?.objective;
  if (objectiveToRecord && !completedObjectives.includes(objectiveToRecord)) {
    completedObjectives.push(objectiveToRecord);
  }

  const nextFlags = Array.from(
    new Set([...(prevProgress.questFlags || []), ...(shift.addQuestFlags || [])])
  );

  const visitedStepIds = [...(prevProgress.visitedStepIds || [])];
  if (prevStep?.id && !visitedStepIds.includes(prevStep.id)) {
    visitedStepIds.push(prevStep.id);
  }

  const branchHistory = [
    ...(prevProgress.branchHistory || []),
    {
      turn: turnCount,
      source: sourceLabel,
      summary: shift.logNote,
      pathLabel: shift.pathLabel,
    },
  ];

  if (shift.completeQuest) {
    const nextProgress: ActiveQuestProgress = {
      ...prevProgress,
      currentStepIndex: Math.max(0, quest.steps.length - 1),
      currentStepId: prevStep?.id,
      activePathId: shift.pathId || prevProgress.activePathId,
      activePathLabel: shift.pathLabel || prevProgress.activePathLabel,
      visitedStepIds,
      completedObjectives,
      questFlags: nextFlags,
      branchHistory,
      endingTitle: shift.endingTitle || prevProgress.endingTitle,
      endingSummary: shift.endingSummary || shift.logNote,
      lastOutcomeLog: shift.logNote,
      isCompleted: true,
    };
    return {
      applied: true,
      quest,
      newStep: null,
      completedNow: true,
      logMessage: `Quest Path Shifted (${quest.title}): ${shift.logNote}`,
      questState: {
        ...questState,
        activeQuests: {
          ...questState.activeQuests,
          [quest.id]: nextProgress,
        },
        completedQuestIds: Array.from(new Set([...questState.completedQuestIds, quest.id])),
      },
    };
  }

  const targetIndex = quest.steps.findIndex((s) => s.id === shift.targetStepId);
  if (targetIndex < 0) {
    return { applied: false, questState, quest, completedNow: false };
  }
  const targetStep = quest.steps[targetIndex];
  if (!visitedStepIds.includes(targetStep.id)) {
    visitedStepIds.push(targetStep.id);
  }

  const nextProgress: ActiveQuestProgress = {
    ...prevProgress,
    currentStepIndex: targetIndex,
    currentStepId: targetStep.id,
    activePathId: shift.pathId || targetStep.pathId || prevProgress.activePathId,
    activePathLabel: shift.pathLabel || targetStep.pathLabel || prevProgress.activePathLabel,
    visitedStepIds,
    completedObjectives,
    questFlags: nextFlags,
    branchHistory,
    lastOutcomeLog: shift.logNote,
    isCompleted: false,
  };

  return {
    applied: true,
    quest,
    newStep: targetStep,
    completedNow: false,
    logMessage: `Quest Path Shifted (${quest.title}): ${shift.logNote}`,
    questState: {
      ...questState,
      activeQuests: {
        ...questState.activeQuests,
        [quest.id]: nextProgress,
      },
    },
  };
}
