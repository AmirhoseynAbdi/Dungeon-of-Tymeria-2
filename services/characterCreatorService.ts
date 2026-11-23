import { Agent, Attribute, InventoryItem, Spell } from '../types';
import { INITIAL_PLAYER } from '../static/agentData';
import { SPELLS } from '../static/spellData';
import { statService } from './statService';
import { normalizeAgentVariables } from './variableEngine';

export type HeroClassId = 'spellblade' | 'vanguard' | 'stalker' | 'scholar' | 'warden';
export type HeroOriginId = 'wayfarer' | 'citadel' | 'arcane' | 'outlaw';

export interface HeroPortraitOption {
  id: string;
  label: string;
  shortLabel: string;
  archetype: string;
}

export interface HeroClassPreset {
  id: HeroClassId;
  name: string;
  tagline: string;
  summary: string;
  defaultPortrait: string;
  baseAttributes: Record<Attribute, number>;
  startingGold: number;
  equipment: {
    mainHand?: string;
    offHand?: string;
    body?: string;
  };
  bonusInventory: InventoryItem[];
  knownSpells: Spell[];
  knownAbilities: string[];
  factions: string[];
}

export interface HeroOriginPreset {
  id: HeroOriginId;
  name: string;
  tagline: string;
  summary: string;
  attributeBonuses: Partial<Record<Attribute, number>>;
  bonusGold: number;
  bonusInventory: InventoryItem[];
  factionStandingDeltas: Record<string, number>;
  npcRelationDeltas: Record<string, number>;
  originTag: string;
}

export interface CharacterDraft {
  name: string;
  classId: HeroClassId;
  originId: HeroOriginId;
  portraitId: string;
  bonusAllocation: Record<Attribute, number>;
}

export const BONUS_ATTRIBUTE_POINTS = 8;
export const MIN_ATTRIBUTE = 8;
export const MAX_ATTRIBUTE = 18;
export const ATTRIBUTE_LIST: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const ATTRIBUTE_META: Record<Attribute, { label: string; short: string; role: string }> = {
  str: { label: 'Strength', short: 'STR', role: 'Heavy melee damage & Max Stamina' },
  dex: { label: 'Dexterity', short: 'DEX', role: 'Crit chance, finesse weapons & AC' },
  con: { label: 'Constitution', short: 'CON', role: 'Max HP & damage fortitude' },
  int: { label: 'Intelligence', short: 'INT', role: 'Spell power & Max Mana' },
  wis: { label: 'Wisdom', short: 'WIS', role: 'Healing & Mana/Stamina regen' },
  cha: { label: 'Charisma', short: 'CHA', role: 'Persuasion, trade prices & resistance' },
};

export const HERO_PORTRAITS: HeroPortraitOption[] = [
  { id: 'valerius.png', label: 'Spellblade', shortLabel: 'Blade', archetype: 'Armored Duelist' },
  { id: 'hero_vanguard.png', label: 'Iron Vanguard', shortLabel: 'Knight', archetype: 'Seasoned Knight' },
  { id: 'hero_rogue.png', label: 'Shadow Stalker', shortLabel: 'Rogue', archetype: 'Night Scout' },
  { id: 'hero_mage.png', label: 'Arcane Scholar', shortLabel: 'Mage', archetype: 'Astral Mystic' },
  { id: 'hero_warden.png', label: 'Wildland Warden', shortLabel: 'Warden', archetype: 'Frontier Guardian' },
];

export const HERO_CLASSES: HeroClassPreset[] = [
  {
    id: 'spellblade',
    name: 'Spellblade',
    tagline: 'Balanced Steel & Arcana',
    summary: 'Weaves frontline swordplay with fire, frost, and healing magic.',
    defaultPortrait: 'valerius.png',
    baseAttributes: { str: 14, dex: 12, con: 13, int: 14, wis: 12, cha: 11 },
    startingGold: 120,
    equipment: {
      mainHand: 'rusty_sword',
      body: 'leather_armor',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'potion_heal_minor', quantity: 3 },
      { itemId: 'potion_mana_minor', quantity: 2 },
    ],
    knownSpells: [SPELLS.FIRE_BOLT, SPELLS.RAY_OF_FROST, SPELLS.MINOR_HEAL, SPELLS.MAGIC_MISSILE],
    knownAbilities: ['quick_slash', 'shield_bash', 'second_wind'],
    factions: ['ADVENTURERS', 'KINGDOM'],
  },
  {
    id: 'vanguard',
    name: 'Iron Vanguard',
    tagline: 'Unbreakable Frontline Bruiser',
    summary: 'Commands heavy weapons, high health, and crushing shield techniques.',
    defaultPortrait: 'hero_vanguard.png',
    baseAttributes: { str: 16, dex: 10, con: 15, int: 9, wis: 11, cha: 12 },
    startingGold: 110,
    equipment: {
      mainHand: 'warhammer',
      body: 'leather_armor',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'potion_heal_minor', quantity: 4 },
      { itemId: 'potion_mana_minor', quantity: 1 },
    ],
    knownSpells: [SPELLS.MINOR_HEAL],
    knownAbilities: ['quick_slash', 'power_strike', 'shield_bash', 'second_wind'],
    factions: ['ADVENTURERS', 'KINGDOM'],
  },
  {
    id: 'stalker',
    name: 'Shadow Stalker',
    tagline: 'Precision, Crit & Subterfuge',
    summary: 'Strikes first with blinding speed, critical strikes, and silver-tongued guile.',
    defaultPortrait: 'hero_rogue.png',
    baseAttributes: { str: 10, dex: 16, con: 12, int: 11, wis: 11, cha: 14 },
    startingGold: 140,
    equipment: {
      mainHand: 'dagger',
      body: 'leather_armor',
    },
    bonusInventory: [
      { itemId: 'shortbow', quantity: 1 },
      { itemId: 'potion_heal_minor', quantity: 3 },
      { itemId: 'potion_mana_minor', quantity: 1 },
    ],
    knownSpells: [SPELLS.RAY_OF_FROST],
    knownAbilities: ['quick_slash', 'dirty_strike', 'kick', 'focus'],
    factions: ['ADVENTURERS', 'MERCHANTS'],
  },
  {
    id: 'scholar',
    name: 'Arcane Scholar',
    tagline: 'High-Mana Elemental Master',
    summary: 'Commands a deep grimoire of elemental bolts, force missiles, and arcane wards.',
    defaultPortrait: 'hero_mage.png',
    baseAttributes: { str: 9, dex: 12, con: 11, int: 16, wis: 14, cha: 12 },
    startingGold: 115,
    equipment: {
      mainHand: 'dagger',
      body: 'leather_armor',
    },
    bonusInventory: [
      { itemId: 'potion_heal_minor', quantity: 2 },
      { itemId: 'potion_mana_minor', quantity: 4 },
    ],
    knownSpells: [
      SPELLS.FIRE_BOLT,
      SPELLS.RAY_OF_FROST,
      SPELLS.SHOCKING_GRASP,
      SPELLS.MAGIC_MISSILE,
      SPELLS.MAGE_ARMOR,
      SPELLS.MINOR_HEAL,
    ],
    knownAbilities: ['focus'],
    factions: ['ADVENTURERS', 'MAGES'],
  },
  {
    id: 'warden',
    name: 'Oathbound Warden',
    tagline: 'Resilient Guardian & Healer',
    summary: 'Endures long expeditions with protective wards, steady regeneration, and steadfast resolve.',
    defaultPortrait: 'hero_warden.png',
    baseAttributes: { str: 13, dex: 11, con: 14, int: 11, wis: 15, cha: 12 },
    startingGold: 120,
    equipment: {
      mainHand: 'warhammer',
      body: 'leather_armor',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'potion_heal_minor', quantity: 3 },
      { itemId: 'potion_mana_minor', quantity: 3 },
    ],
    knownSpells: [SPELLS.MINOR_HEAL, SPELLS.SHIELD_OF_FAITH, SPELLS.FIRE_BOLT],
    knownAbilities: ['shield_bash', 'second_wind', 'focus'],
    factions: ['ADVENTURERS', 'ELVES'],
  },
];

export const HERO_ORIGINS: HeroOriginPreset[] = [
  {
    id: 'wayfarer',
    name: 'Crossroads Wayfarer',
    tagline: '+25 Gold · +1 CHA · Merchant Favor',
    summary: 'Years escorting trade caravans taught you how to read markets and win quick allies.',
    attributeBonuses: { cha: 1 },
    bonusGold: 25,
    bonusInventory: [],
    factionStandingDeltas: { MERCHANTS: 8 },
    npcRelationDeltas: { npc_merchant_eldric: 8 },
    originTag: 'wayfarer',
  },
  {
    id: 'citadel',
    name: 'Citadel Recruit',
    tagline: '+1 STR · +1 CON · Watch Respect',
    summary: 'Trained on the walls of Alerion; guards and lords recognize your disciplined bearing.',
    attributeBonuses: { str: 1, con: 1 },
    bonusGold: 10,
    bonusInventory: [],
    factionStandingDeltas: { KINGDOM: 10 },
    npcRelationDeltas: { npc_guard_gorim: 10, npc_king_alaric: 6 },
    originTag: 'citadel',
  },
  {
    id: 'arcane',
    name: 'Arcane Initiate',
    tagline: '+1 INT · +1 WIS · +2 Mana Tonics',
    summary: 'Schooled among alchemists and star-readers; arcane circles welcome your curiosity.',
    attributeBonuses: { int: 1, wis: 1 },
    bonusGold: 0,
    bonusInventory: [{ itemId: 'potion_mana_minor', quantity: 2 }],
    factionStandingDeltas: { MAGES: 10 },
    npcRelationDeltas: { npc_alchemist_elara: 10 },
    originTag: 'arcane',
  },
  {
    id: 'outlaw',
    name: 'Frontier Outlaw',
    tagline: '+2 DEX · +40 Gold · Streetwise',
    summary: 'Survived the borderlands on wit and nerve; you arrive flush with coin and sharp reflexes.',
    attributeBonuses: { dex: 2 },
    bonusGold: 40,
    bonusInventory: [],
    factionStandingDeltas: { MERCHANTS: 4, KINGDOM: -4 },
    npcRelationDeltas: { npc_merchant_silas: 12 },
    originTag: 'outlaw',
  },
];

const RANDOM_NAMES: Record<HeroClassId, string[]> = {
  spellblade: ['Valerius', 'Caelum', 'Seraphina', 'Alaric', 'Kaelen'],
  vanguard: ['Garrick', 'Brynja', 'Torvald', 'Roland', 'Maren'],
  stalker: ['Vesper', 'Corvus', 'Lyra', 'Kestrel', 'Nyx'],
  scholar: ['Aurelius', 'Isolde', 'Thaddeus', 'Vaelen', 'Soren'],
  warden: ['Rowan', 'Elowen', 'Alder', 'Freya', 'Bram'],
};

export const getClassPreset = (classId: HeroClassId): HeroClassPreset =>
  HERO_CLASSES.find((c) => c.id === classId) || HERO_CLASSES[0];

export const getOriginPreset = (originId: HeroOriginId): HeroOriginPreset =>
  HERO_ORIGINS.find((o) => o.id === originId) || HERO_ORIGINS[0];

export const createEmptyAllocation = (): Record<Attribute, number> => ({
  str: 0,
  dex: 0,
  con: 0,
  int: 0,
  wis: 0,
  cha: 0,
});

export const createDefaultCharacterDraft = (classId: HeroClassId = 'spellblade'): CharacterDraft => {
  const cls = getClassPreset(classId);
  return {
    name: 'Valerius',
    classId: cls.id,
    originId: 'wayfarer',
    portraitId: cls.defaultPortrait,
    bonusAllocation: createEmptyAllocation(),
  };
};

export const generateRandomHeroName = (classId: HeroClassId, currentName?: string): string => {
  const pool = RANDOM_NAMES[classId] || RANDOM_NAMES.spellblade;
  const filtered = pool.filter((n) => n.toLowerCase() !== (currentName || '').trim().toLowerCase());
  const source = filtered.length > 0 ? filtered : pool;
  return source[Math.floor(Math.random() * source.length)];
};

export const getSpentAttributePoints = (draft: CharacterDraft): number =>
  ATTRIBUTE_LIST.reduce((sum, attr) => sum + Math.max(0, draft.bonusAllocation[attr] || 0), 0);

export const getRemainingAttributePoints = (draft: CharacterDraft): number =>
  Math.max(0, BONUS_ATTRIBUTE_POINTS - getSpentAttributePoints(draft));

export const getTotalAttributes = (draft: CharacterDraft): Record<Attribute, number> => {
  const cls = getClassPreset(draft.classId);
  const origin = getOriginPreset(draft.originId);
  const totals = {} as Record<Attribute, number>;
  for (const attr of ATTRIBUTE_LIST) {
    const base = cls.baseAttributes[attr] || 10;
    const originBonus = origin.attributeBonuses[attr] || 0;
    const allocated = Math.max(0, draft.bonusAllocation[attr] || 0);
    totals[attr] = Math.max(MIN_ATTRIBUTE, Math.min(MAX_ATTRIBUTE, base + originBonus + allocated));
  }
  return totals;
};

export const adjustAttributeAllocation = (
  draft: CharacterDraft,
  attr: Attribute,
  delta: 1 | -1
): CharacterDraft => {
  const currentAlloc = Math.max(0, draft.bonusAllocation[attr] || 0);
  if (delta < 0) {
    if (currentAlloc <= 0) return draft;
    return {
      ...draft,
      bonusAllocation: {
        ...draft.bonusAllocation,
        [attr]: currentAlloc - 1,
      },
    };
  }
  const remaining = getRemainingAttributePoints(draft);
  const currentTotal = getTotalAttributes(draft)[attr];
  if (remaining <= 0 || currentTotal >= MAX_ATTRIBUTE) return draft;
  return {
    ...draft,
    bonusAllocation: {
      ...draft.bonusAllocation,
      [attr]: currentAlloc + 1,
    },
  };
};

export const validateCharacterDraft = (draft: CharacterDraft): { ok: boolean; error?: string } => {
  const trimmed = (draft.name || '').trim();
  if (trimmed.length < 2) {
    return { ok: false, error: 'Hero name must be at least 2 characters.' };
  }
  if (trimmed.length > 28) {
    return { ok: false, error: 'Hero name must be 28 characters or fewer.' };
  }
  if (!/^[a-zA-Z0-9 '\-\.]+$/.test(trimmed)) {
    return { ok: false, error: 'Hero name can only use letters, numbers, spaces, hyphens, or apostrophes.' };
  }
  if (getSpentAttributePoints(draft) > BONUS_ATTRIBUTE_POINTS) {
    return { ok: false, error: 'Allocated attribute points exceed available budget.' };
  }
  return { ok: true };
};

const mergeInventoryLists = (lists: InventoryItem[][]): InventoryItem[] => {
  const map = new Map<string, number>();
  for (const list of lists) {
    for (const item of list) {
      map.set(item.itemId, (map.get(item.itemId) || 0) + item.quantity);
    }
  }
  return Array.from(map.entries()).map(([itemId, quantity]) => ({ itemId, quantity }));
};

export const buildCustomPlayerAgent = (draft: CharacterDraft): Agent => {
  const cls = getClassPreset(draft.classId);
  const origin = getOriginPreset(draft.originId);
  const attrs = getTotalAttributes(draft);
  const cleanName = (draft.name || 'Valerius').trim().slice(0, 28) || 'Valerius';

  const baseItems: InventoryItem[] = [
    { itemId: 'weathered_notebook', quantity: 1 },
    { itemId: 'ancient_chronicle', quantity: 1 },
    { itemId: 'red_herb', quantity: 2 },
    { itemId: 'blue_herb', quantity: 2 },
    { itemId: 'spring_water', quantity: 2 },
  ];

  const rawPlayer: Agent = {
    ...INITIAL_PLAYER,
    name: cleanName,
    icon: draft.portraitId || cls.defaultPortrait,
    gold: cls.startingGold + origin.bonusGold,
    stats: {
      ...INITIAL_PLAYER.stats,
      name: cleanName,
      class: cls.name,
      level: 1,
      xp: 0,
      maxXp: 150,
      str: attrs.str,
      dex: attrs.dex,
      con: attrs.con,
      int: attrs.int,
      wis: attrs.wis,
      cha: attrs.cha,
    },
    equipment: { ...cls.equipment },
    inventory: mergeInventoryLists([baseItems, cls.bonusInventory, origin.bonusInventory]),
    knownSpells: cls.knownSpells.map((s) => ({ ...s })),
    knownAbilities: [...cls.knownAbilities],
    factions: [...cls.factions],
    variables: {
      relation: 0,
      trust: 0,
      fear: 0,
      debt: 0,
      mood: 'calm',
      timesMet: 0,
      origin: origin.name,
      originId: origin.originTag,
      archetype: cls.name,
    },
  };

  const recalculated = statService.recalculateDerivedStats(rawPlayer);
  // Start fresh hero at full derived vitals
  return {
    ...recalculated,
    stats: {
      ...recalculated.stats,
      hp: recalculated.stats.maxHp,
      mana: recalculated.stats.maxMana,
      stamina: recalculated.stats.maxStamina,
    },
  };
};

export const applyOriginWorldImpacts = (
  draft: CharacterDraft,
  agents: Record<string, Agent>,
  factionStandings: Record<string, number>
): { agents: Record<string, Agent>; factionStandings: Record<string, number> } => {
  const origin = getOriginPreset(draft.originId);
  const nextAgents: Record<string, Agent> = { ...agents };
  const nextStandings: Record<string, number> = { ...factionStandings };

  for (const [factionId, delta] of Object.entries(origin.factionStandingDeltas)) {
    const current = typeof nextStandings[factionId] === 'number' ? nextStandings[factionId] : 0;
    nextStandings[factionId] = Math.max(-100, Math.min(100, current + delta));
  }

  for (const [agentId, delta] of Object.entries(origin.npcRelationDeltas)) {
    const target = nextAgents[agentId];
    if (!target) continue;
    const vars = normalizeAgentVariables(target);
    nextAgents[agentId] = {
      ...target,
      variables: {
        ...vars,
        relation: Math.max(-100, Math.min(100, vars.relation + delta)),
        trust: Math.max(0, Math.min(100, vars.trust + Math.max(0, Math.round(delta / 2)))),
      },
    };
  }

  return { agents: nextAgents, factionStandings: nextStandings };
};
