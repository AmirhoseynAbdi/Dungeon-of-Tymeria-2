import { Agent, Attribute, InventoryItem, Spell } from '../types';
import { INITIAL_PLAYER } from '../static/agentData';
import { SPELLS } from '../static/spellData';
import { statService } from './statService';
import { normalizeAgentVariables } from './variableEngine';
import { assetService } from './assetService';
import { getPackRandomNames } from './packContentService';

export type HeroClassId = string;
export type HeroOriginId = string;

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

export interface CharacterCreatorConfig {
  bonusAttributePoints: number;
  minAttribute: number;
  maxAttribute: number;
  defaultName: string;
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

export const DEFAULT_CREATOR_CONFIG: CharacterCreatorConfig = {
  bonusAttributePoints: BONUS_ATTRIBUTE_POINTS,
  minAttribute: MIN_ATTRIBUTE,
  maxAttribute: MAX_ATTRIBUTE,
  defaultName: 'Valerius',
};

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

const RANDOM_NAMES: Record<string, string[]> = {
  spellblade: ['Valerius', 'Caelum', 'Seraphina', 'Alaric', 'Kaelen'],
  vanguard: ['Garrick', 'Brynja', 'Torvald', 'Roland', 'Maren'],
  stalker: ['Vesper', 'Corvus', 'Lyra', 'Kestrel', 'Nyx'],
  scholar: ['Aurelius', 'Isolde', 'Thaddeus', 'Vaelen', 'Soren'],
  warden: ['Rowan', 'Elowen', 'Alder', 'Freya', 'Bram'],
};

const clone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

// Live runtime registries synced by modService so Editor edits immediately drive Character Creator
let activeHeroClasses: HeroClassPreset[] = clone(HERO_CLASSES);
let activeHeroOrigins: HeroOriginPreset[] = clone(HERO_ORIGINS);
let activeCreatorConfig: CharacterCreatorConfig = { ...DEFAULT_CREATOR_CONFIG };

export const normalizeCreatorConfig = (
  raw?: Partial<CharacterCreatorConfig> | null
): CharacterCreatorConfig => {
  const minAttribute = Math.max(
    3,
    Math.min(14, Math.round(Number(raw?.minAttribute ?? DEFAULT_CREATOR_CONFIG.minAttribute) || DEFAULT_CREATOR_CONFIG.minAttribute))
  );
  const maxAttribute = Math.max(
    minAttribute + 2,
    Math.min(30, Math.round(Number(raw?.maxAttribute ?? DEFAULT_CREATOR_CONFIG.maxAttribute) || DEFAULT_CREATOR_CONFIG.maxAttribute))
  );
  const rawBudget = raw?.bonusAttributePoints;
  const bonusAttributePoints =
    typeof rawBudget === 'number' && Number.isFinite(rawBudget)
      ? Math.max(0, Math.min(30, Math.round(rawBudget)))
      : DEFAULT_CREATOR_CONFIG.bonusAttributePoints;
  const defaultName =
    typeof raw?.defaultName === 'string' && raw.defaultName.trim().length >= 2
      ? raw.defaultName.trim().slice(0, 28)
      : DEFAULT_CREATOR_CONFIG.defaultName;

  return {
    bonusAttributePoints,
    minAttribute,
    maxAttribute,
    defaultName,
  };
};

export const mergeHeroClasses = (
  baseClasses: HeroClassPreset[],
  customClasses?: HeroClassPreset[],
  deletedIds: string[] = []
): HeroClassPreset[] => {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, HeroClassPreset>();
  baseClasses.forEach((cls) => {
    if (!deletedSet.has(cls.id)) {
      map.set(cls.id, clone(cls));
    }
  });
  if (Array.isArray(customClasses)) {
    customClasses.forEach((cls) => {
      if (cls && cls.id && !deletedSet.has(cls.id)) {
        map.set(cls.id, clone(cls));
      }
    });
  }
  const merged = Array.from(map.values());
  return merged.length > 0 ? merged : clone(baseClasses);
};

export const mergeHeroOrigins = (
  baseOrigins: HeroOriginPreset[],
  customOrigins?: HeroOriginPreset[],
  deletedIds: string[] = []
): HeroOriginPreset[] => {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, HeroOriginPreset>();
  baseOrigins.forEach((origin) => {
    if (!deletedSet.has(origin.id)) {
      map.set(origin.id, clone(origin));
    }
  });
  if (Array.isArray(customOrigins)) {
    customOrigins.forEach((origin) => {
      if (origin && origin.id && !deletedSet.has(origin.id)) {
        map.set(origin.id, clone(origin));
      }
    });
  }
  const merged = Array.from(map.values());
  return merged.length > 0 ? merged : clone(baseOrigins);
};

export const syncHeroCreatorRegistry = (
  classes?: HeroClassPreset[],
  origins?: HeroOriginPreset[],
  config?: Partial<CharacterCreatorConfig> | null
): void => {
  activeHeroClasses =
    Array.isArray(classes) && classes.length > 0 ? clone(classes) : clone(HERO_CLASSES);
  activeHeroOrigins =
    Array.isArray(origins) && origins.length > 0 ? clone(origins) : clone(HERO_ORIGINS);
  activeCreatorConfig = normalizeCreatorConfig(config);
};

export const resetHeroCreatorRegistry = (): void => {
  activeHeroClasses = clone(HERO_CLASSES);
  activeHeroOrigins = clone(HERO_ORIGINS);
  activeCreatorConfig = { ...DEFAULT_CREATOR_CONFIG };
};

export const getHeroClasses = (): HeroClassPreset[] => activeHeroClasses;
export const getHeroOrigins = (): HeroOriginPreset[] => activeHeroOrigins;
export const getCreatorConfig = (): CharacterCreatorConfig => activeCreatorConfig;

export const getClassPreset = (
  classId: HeroClassId,
  classes: HeroClassPreset[] = activeHeroClasses
): HeroClassPreset => classes.find((c) => c.id === classId) || classes[0] || HERO_CLASSES[0];

export const getOriginPreset = (
  originId: HeroOriginId,
  origins: HeroOriginPreset[] = activeHeroOrigins
): HeroOriginPreset => origins.find((o) => o.id === originId) || origins[0] || HERO_ORIGINS[0];

export const getClassPrimaryAttributes = (cls: HeroClassPreset): Attribute[] => {
  const sorted = [...ATTRIBUTE_LIST].sort(
    (a, b) => (cls.baseAttributes[b] || 10) - (cls.baseAttributes[a] || 10)
  );
  return sorted.slice(0, 2);
};

export const createEmptyAllocation = (): Record<Attribute, number> => ({
  str: 0,
  dex: 0,
  con: 0,
  int: 0,
  wis: 0,
  cha: 0,
});

export const createDefaultCharacterDraft = (
  classId?: HeroClassId,
  classes: HeroClassPreset[] = activeHeroClasses,
  origins: HeroOriginPreset[] = activeHeroOrigins,
  config: CharacterCreatorConfig = activeCreatorConfig
): CharacterDraft => {
  const cls = getClassPreset(classId || classes[0]?.id || 'spellblade', classes);
  const origin = origins[0] || HERO_ORIGINS[0];
  return {
    name: config.defaultName || 'Valerius',
    classId: cls.id,
    originId: origin.id,
    portraitId: cls.defaultPortrait,
    bonusAllocation: createEmptyAllocation(),
  };
};

export const generateRandomHeroName = (classId: HeroClassId, currentName?: string): string => {
  const themedNames = getPackRandomNames(assetService.getPackAssetTheme());
  const sourceMap = themedNames || RANDOM_NAMES;
  const pool = sourceMap[classId] || sourceMap.spellblade || RANDOM_NAMES.spellblade;
  const filtered = pool.filter((n) => n.toLowerCase() !== (currentName || '').trim().toLowerCase());
  const source = filtered.length > 0 ? filtered : pool;
  return source[Math.floor(Math.random() * source.length)];
};

export const getSpentAttributePoints = (draft: CharacterDraft): number =>
  ATTRIBUTE_LIST.reduce((sum, attr) => sum + Math.max(0, draft.bonusAllocation[attr] || 0), 0);

export const getRemainingAttributePoints = (
  draft: CharacterDraft,
  config: CharacterCreatorConfig = activeCreatorConfig
): number => Math.max(0, config.bonusAttributePoints - getSpentAttributePoints(draft));

export const getClassBaseWithOrigin = (
  draft: CharacterDraft,
  classes: HeroClassPreset[] = activeHeroClasses,
  origins: HeroOriginPreset[] = activeHeroOrigins,
  config: CharacterCreatorConfig = activeCreatorConfig
): Record<Attribute, number> => {
  const cls = getClassPreset(draft.classId, classes);
  const origin = getOriginPreset(draft.originId, origins);
  const baseTotals = {} as Record<Attribute, number>;
  for (const attr of ATTRIBUTE_LIST) {
    const base = cls.baseAttributes[attr] ?? 10;
    const originBonus = origin.attributeBonuses[attr] || 0;
    baseTotals[attr] = Math.max(config.minAttribute, Math.min(config.maxAttribute, base + originBonus));
  }
  return baseTotals;
};

export const getTotalAttributes = (
  draft: CharacterDraft,
  classes: HeroClassPreset[] = activeHeroClasses,
  origins: HeroOriginPreset[] = activeHeroOrigins,
  config: CharacterCreatorConfig = activeCreatorConfig
): Record<Attribute, number> => {
  const cls = getClassPreset(draft.classId, classes);
  const origin = getOriginPreset(draft.originId, origins);
  const totals = {} as Record<Attribute, number>;
  for (const attr of ATTRIBUTE_LIST) {
    const base = cls.baseAttributes[attr] ?? 10;
    const originBonus = origin.attributeBonuses[attr] || 0;
    const allocated = Math.max(0, draft.bonusAllocation[attr] || 0);
    totals[attr] = Math.max(
      config.minAttribute,
      Math.min(config.maxAttribute, base + originBonus + allocated)
    );
  }
  return totals;
};

export const adjustAttributeAllocation = (
  draft: CharacterDraft,
  attr: Attribute,
  delta: 1 | -1,
  classes: HeroClassPreset[] = activeHeroClasses,
  origins: HeroOriginPreset[] = activeHeroOrigins,
  config: CharacterCreatorConfig = activeCreatorConfig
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
  const remaining = getRemainingAttributePoints(draft, config);
  const currentTotal = getTotalAttributes(draft, classes, origins, config)[attr];
  if (remaining <= 0 || currentTotal >= config.maxAttribute) return draft;
  return {
    ...draft,
    bonusAllocation: {
      ...draft.bonusAllocation,
      [attr]: currentAlloc + 1,
    },
  };
};

export const validateHeroName = (name: string): { ok: boolean; error?: string } => {
  const trimmed = (name || '').trim();
  if (trimmed.length < 2) {
    return { ok: false, error: 'Hero name must be at least 2 characters.' };
  }
  if (trimmed.length > 28) {
    return { ok: false, error: 'Hero name must be 28 characters or fewer.' };
  }
  if (!/^[a-zA-Z0-9 '\-\.]+$/.test(trimmed)) {
    return { ok: false, error: 'Hero name can only use letters, numbers, spaces, hyphens, or apostrophes.' };
  }
  return { ok: true };
};

export const validateCharacterDraft = (
  draft: CharacterDraft,
  config: CharacterCreatorConfig = activeCreatorConfig
): { ok: boolean; error?: string } => {
  const nameCheck = validateHeroName(draft.name);
  if (!nameCheck.ok) return nameCheck;
  if (getSpentAttributePoints(draft) > config.bonusAttributePoints) {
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

export const buildCustomPlayerAgent = (
  draft: CharacterDraft,
  classes: HeroClassPreset[] = activeHeroClasses,
  origins: HeroOriginPreset[] = activeHeroOrigins,
  config: CharacterCreatorConfig = activeCreatorConfig
): Agent => {
  const cls = getClassPreset(draft.classId, classes);
  const origin = getOriginPreset(draft.originId, origins);
  const attrs = getTotalAttributes(draft, classes, origins, config);
  const cleanName = (draft.name || config.defaultName || 'Valerius').trim().slice(0, 28) || 'Valerius';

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
    icon: cls.defaultPortrait || draft.portraitId,
    gold: Math.max(0, (cls.startingGold || 0) + (origin.bonusGold || 0)),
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
    inventory: mergeInventoryLists([baseItems, cls.bonusInventory || [], origin.bonusInventory || []]),
    knownSpells: (cls.knownSpells || []).map((s) => ({ ...s })),
    knownAbilities: [...(cls.knownAbilities || [])],
    factions: [...(cls.factions || ['ADVENTURERS'])],
    variables: {
      relation: 0,
      trust: 0,
      fear: 0,
      debt: 0,
      mood: 'calm',
      timesMet: 0,
      origin: origin.name,
      originId: origin.originTag || origin.id,
      archetype: cls.name,
      classId: cls.id,
    },
  };

  const recalculated = statService.recalculateDerivedStats(rawPlayer);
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
  factionStandings: Record<string, number>,
  origins: HeroOriginPreset[] = activeHeroOrigins
): { agents: Record<string, Agent>; factionStandings: Record<string, number> } => {
  const origin = getOriginPreset(draft.originId, origins);
  const nextAgents: Record<string, Agent> = { ...agents };
  const nextStandings: Record<string, number> = { ...factionStandings };

  for (const [factionId, delta] of Object.entries(origin.factionStandingDeltas || {})) {
    const current = typeof nextStandings[factionId] === 'number' ? nextStandings[factionId] : 0;
    nextStandings[factionId] = Math.max(-100, Math.min(100, current + delta));
  }

  for (const [agentId, delta] of Object.entries(origin.npcRelationDeltas || {})) {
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
