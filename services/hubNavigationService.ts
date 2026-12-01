import { EventOption, QuestStepOption } from '../types';

export type CharacterHubTab = 'stats' | 'inventory' | 'magic';
export type JournalHubTab = 'objectives' | 'story' | 'chronicle' | 'narratives';
export type CardActionDirection = 'LEFT' | 'RIGHT' | 'UP' | 'DOWN';
export type CardActionTone = 'quest' | 'story' | 'combat' | 'leave' | 'default';

export interface CardActionBarItem {
  option: EventOption;
  direction: CardActionDirection;
  arrow: string;
  tone: CardActionTone;
}

export interface QuestActionBarItem {
  option: QuestStepOption;
  direction: CardActionDirection;
  arrow: string;
  tone: CardActionTone;
}

export interface LegacyModalUiFlags {
  isHeroOpen?: boolean;
  isInventoryOpen?: boolean;
  isSpellBookOpen?: boolean;
  isQuestJournalOpen?: boolean;
  isChronicleOpen?: boolean;
}

export function isCharacterHubOpen(ui: LegacyModalUiFlags): boolean {
  return Boolean(ui.isHeroOpen || ui.isInventoryOpen || ui.isSpellBookOpen);
}

export function resolveCharacterHubTab(
  ui: LegacyModalUiFlags,
  fallback: CharacterHubTab = 'stats'
): CharacterHubTab {
  if (ui.isInventoryOpen) return 'inventory';
  if (ui.isSpellBookOpen) return 'magic';
  if (ui.isHeroOpen) return 'stats';
  return fallback;
}

export function isJournalHubOpen(ui: LegacyModalUiFlags): boolean {
  return Boolean(ui.isQuestJournalOpen || ui.isChronicleOpen);
}

export function resolveJournalHubTab(
  ui: LegacyModalUiFlags,
  fallback: JournalHubTab = 'objectives'
): JournalHubTab {
  if (ui.isChronicleOpen) return 'chronicle';
  if (ui.isQuestJournalOpen) return fallback === 'chronicle' ? 'objectives' : fallback;
  return fallback;
}

export function classifyCardOptionTone(option: EventOption): CardActionTone {
  const actionType = option.action?.type;
  const trigger = option.action?.success?.trigger;
  const label = (option.label || '').toLowerCase();

  if (
    option.action?.success?.questShift ||
    actionType === 'ACCEPT_QUEST' ||
    label.startsWith('quest:')
  ) {
    return 'quest';
  }
  if (
    actionType === 'STORY_ACTION' ||
    Boolean(option.action?.params?.storyNodeId) ||
    label.startsWith('story:')
  ) {
    return 'story';
  }
  if (trigger === 'COMBAT' || label.includes('attack') || label.includes('ambush')) {
    return 'combat';
  }
  if (
    actionType === 'REFUSE_QUEST' ||
    option.id === 'opt_fallback_leave' ||
    label === 'leave' ||
    label === 'step away' ||
    label === 'move on' ||
    label === 'refuse'
  ) {
    return 'leave';
  }
  return 'default';
}

export function classifyQuestStepOptionTone(option: QuestStepOption): CardActionTone {
  const label = (option.label || '').toLowerCase();
  if (option.combatEnemyId || label.includes('attack') || label.includes('ambush') || label.includes('fight')) {
    return 'combat';
  }
  if (option.branchTag || option.pathLabel) {
    return 'quest';
  }
  if (option.isCheck) {
    return 'story';
  }
  if (label.includes('leave') || label.includes('retreat') || label.includes('walk away')) {
    return 'leave';
  }
  return 'default';
}

const DIRECTION_MAP: Array<{ direction: CardActionDirection; arrow: string }> = [
  { direction: 'LEFT', arrow: '←' },
  { direction: 'RIGHT', arrow: '→' },
  { direction: 'UP', arrow: '↑' },
  { direction: 'DOWN', arrow: '↓' },
];

export function buildVisibleCardActionItems(options: EventOption[]): CardActionBarItem[] {
  return (options || []).slice(0, 4).map((option, idx) => {
    const slot = DIRECTION_MAP[idx] || DIRECTION_MAP[0];
    return {
      option,
      direction: slot.direction,
      arrow: slot.arrow,
      tone: classifyCardOptionTone(option),
    };
  });
}

export function buildVisibleQuestActionItems(options: QuestStepOption[]): QuestActionBarItem[] {
  return (options || []).slice(0, 4).map((option, idx) => {
    const slot = DIRECTION_MAP[idx] || DIRECTION_MAP[0];
    return {
      option,
      direction: slot.direction,
      arrow: slot.arrow,
      tone: classifyQuestStepOptionTone(option),
    };
  });
}
