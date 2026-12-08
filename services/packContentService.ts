import {
  ActionDefinition,
  Agent,
  DamageType,
  EventDefinition,
  FactionDefinition,
  ItemDefinition,
  NarrativeScene,
  QuestDefinition,
  StoryTreeNode,
  WorldNode,
} from '../types';
import { PackAssetThemeId } from './gothamAssetPack';
import {
  GOTHAM_ACTIONS,
  GOTHAM_ACTIVE_LOCATION_IDS,
  GOTHAM_AGENTS,
  GOTHAM_COMPACT_NODE_LABELS_V2,
  GOTHAM_CONSEQUENCE_EVENTS,
  GOTHAM_FACTIONS,
  GOTHAM_NARRATIVES_EXTENDED,
  GOTHAM_QUESTS,
  GOTHAM_SPAWN_TABLE_V2,
  GOTHAM_STORY_NODES,
  GOTHAM_WORLD_NODE_OVERRIDES_V2,
} from './gothamStoryData';
import { SPELLS } from '../static/spellData';
import {
  ACT_ALCHEMY,
  ACT_BANDIT_SHAKEDOWN,
  ACT_BRIBE_GUARD,
  ACT_FIGHT,
  ACT_FORAGE_SUPPLIES,
  ACT_GUARD_BACKUP,
  ACT_GUARD_DEFUSE,
  ACT_HARVEST,
  ACT_INTIMIDATE_BANDIT,
  ACT_LEAVE,
  ACT_LISTEN_SECRETS,
  ACT_MEDITATE,
  ACT_MERCHANT_AMENDS,
  ACT_MERCHANT_PATRON_GIFT,
  ACT_MINE,
  ACT_PAY_BANDIT_TRIBUTE,
  ACT_PERSUADE_GUARD,
  ACT_PICKPOCKET,
  ACT_PRAY,
  ACT_PURIFY_SANCTUM,
  ACT_ROYAL_STIPEND,
  ACT_SCOUT_WEAKNESS,
  ACT_START_MERCHANT_QUEST,
  ACT_STEALTH_AMBUSH,
  ACT_STUDY,
  ACT_TRADE,
} from '../static/actionData';
import type {
  CharacterCreatorConfig,
  HeroClassPreset,
  HeroOriginPreset,
} from './characterCreatorService';

const clone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

// Stock Tymeria baseline titles/names used strictly to distinguish untouched template boilerplate
// from genuinely user-authored edits in an imported Gotham or Super Mario story pack.
const STOCK_TYMERIA_CLASS_NAMES: Record<string, string> = {
  spellblade: 'Spellblade',
  vanguard: 'Iron Vanguard',
  stalker: 'Shadow Stalker',
  scholar: 'Arcane Scholar',
  warden: 'Oathbound Warden',
};

const STOCK_TYMERIA_ORIGIN_NAMES: Record<string, string> = {
  wayfarer: 'Crossroads Wayfarer',
  citadel: 'Citadel Recruit',
  arcane: 'Arcane Initiate',
  outlaw: 'Frontier Outlaw',
};

const STOCK_TYMERIA_MOB_NAMES: Record<string, string> = {
  mob_goblin_scavenger: 'Goblin Raider',
  mob_wolf: 'Dire Timber Wolf',
  mob_bandit_cutthroat: 'Highway Cutthroat',
  mob_orc_raider: 'Iron-Tusk Raider',
  mob_specter: 'Restless Specter',
  mob_cavern_crawler: 'Cavern Crawler',
};

const STOCK_TYMERIA_EVENT_TITLES: Record<string, string> = {
  evt_boss_warlord: 'Warlord of the Iron Horde',
  evt_bandit_ambush: 'Highway Ambush',
  evt_monster_encounter: 'Hostile Encounter',
  evt_alchemist_shop: 'Apothecary Lab',
  evt_merchant_shop: 'Traveling Quartermaster',
  evt_city_market: 'Stronghold Quartermaster',
  evt_leader_audience: 'Royal Audience',
  evt_guard_patrol: 'Citadel Sentinel',
  evt_facility_temple: 'Wayfarer Sun Shrine',
  evt_facility_mine: 'Glittering Ore Vein',
  evt_facility_farm: 'Herb & Harvest Glade',
  evt_facility_tower: 'Arcane Starlight Spire',
  evt_default_greeting: 'Roadside Encounter',
};

// ============================================================================
// 1. HERO NAME PRESETS & CREATOR CONFIG
// ============================================================================

export const GOTHAM_QUICK_NAME_PRESETS = ['Kieran', 'Elena', 'Marcus', 'Sloane', 'Dante', 'Cole'];
export const MARIO_QUICK_NAME_PRESETS = ['Mario', 'Luigi', 'Peach', 'Yoshi', 'Toad', 'Rosalina'];
export const DEFAULT_QUICK_NAME_PRESETS = ['Valerius', 'Seraphina', 'Garrick', 'Vesper', 'Aurelius', 'Rowan'];

export const GOTHAM_RANDOM_NAMES: Record<string, string[]> = {
  spellblade: ['Kieran', 'Cole', 'Vance', 'Rowan', 'Terry'],
  vanguard: ['Marcus', 'Reyes', 'Dante', 'Gideon', 'Knox'],
  stalker: ['Elena', 'Sloane', 'Nadia', 'Kira', 'Zane'],
  scholar: ['Devon', 'Maya', 'Toby', 'Lin', 'Harper'],
  warden: ['Caleb', 'Mina', 'Sutton', 'Grant', 'Tess'],
};

export const MARIO_RANDOM_NAMES: Record<string, string[]> = {
  spellblade: ['Mario', 'Jumpman', 'Red', 'Star-Mario', 'Plumber'],
  vanguard: ['Hammer-Bro', 'DK', 'Wario', 'Bowser-Jr', 'Buzzy'],
  stalker: ['Luigi', 'Yoshi', 'Diddy', 'Green-Thunder', 'Toadette'],
  scholar: ['Peach', 'Rosalina', 'Daisy', 'Toadsworth', 'Geno'],
  warden: ['Yoshi', 'Toad', 'Captain-Toad', 'Birdo', 'Mallow'],
};

export function getPackQuickNamePresets(theme: PackAssetThemeId): string[] {
  if (theme === 'gotham') return GOTHAM_QUICK_NAME_PRESETS;
  if (theme === 'mario') return MARIO_QUICK_NAME_PRESETS;
  return DEFAULT_QUICK_NAME_PRESETS;
}

export function getPackRandomNames(theme: PackAssetThemeId): Record<string, string[]> | null {
  if (theme === 'gotham') return GOTHAM_RANDOM_NAMES;
  if (theme === 'mario') return MARIO_RANDOM_NAMES;
  return null;
}

export function getPackDefaultHeroName(theme: PackAssetThemeId): string {
  if (theme === 'gotham') return 'Kieran';
  if (theme === 'mario') return 'Mario';
  return 'Valerius';
}

// ============================================================================
// 2. REFINED HERO CLASSES & ORIGINS (GOTHAM + SUPER MARIO)
// ============================================================================

export const GOTHAM_HERO_CLASSES: HeroClassPreset[] = [
  {
    id: 'spellblade',
    name: 'Successor Vigilante',
    tagline: 'Balanced Detective & Tactical Brawler',
    summary: 'An ordinary Gothamite who stumbles into the Batcave and adapts swiftly to forensic optics, batarangs, and martial arts.',
    defaultPortrait: 'batman.png',
    baseAttributes: { str: 14, dex: 13, con: 13, int: 14, wis: 12, cha: 10 },
    startingGold: 130,
    equipment: {
      mainHand: 'rusty_sword',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'potion_heal_minor', quantity: 2 },
    ],
    knownSpells: [SPELLS.FIRE_BOLT, SPELLS.RAY_OF_FROST, SPELLS.MINOR_HEAL, SPELLS.MAGIC_MISSILE],
    knownAbilities: ['quick_slash', 'shield_bash', 'second_wind'],
    factions: ['ADVENTURERS', 'KINGDOM'],
  },
  {
    id: 'vanguard',
    name: 'Underground Bruiser',
    tagline: 'Heavy Street Brawler Turning Dark Knight',
    summary: 'Hardened in Narrows fight clubs; once clad in the Kevlar Batsuit, you wade straight through armed syndicate squads.',
    defaultPortrait: 'batman.png',
    baseAttributes: { str: 16, dex: 10, con: 15, int: 10, wis: 11, cha: 11 },
    startingGold: 115,
    equipment: {
      mainHand: 'warhammer',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'potion_heal_minor', quantity: 3 },
      { itemId: 'gotham_fear_antidote', quantity: 1 },
    ],
    knownSpells: [SPELLS.MINOR_HEAL],
    knownAbilities: ['quick_slash', 'power_strike', 'shield_bash', 'second_wind'],
    factions: ['ADVENTURERS', 'KINGDOM'],
  },
  {
    id: 'stalker',
    name: 'Rooftop Courier',
    tagline: 'Agile Parkour Runner & Infiltrator',
    summary: 'You survived Gotham’s blackouts by running rooftops; with the Cowl and Grapnel, you strike from above without a sound.',
    defaultPortrait: 'oracle.png',
    baseAttributes: { str: 10, dex: 16, con: 12, int: 11, wis: 11, cha: 14 },
    startingGold: 145,
    equipment: {
      mainHand: 'dagger',
    },
    bonusInventory: [
      { itemId: 'shortbow', quantity: 1 },
      { itemId: 'potion_heal_minor', quantity: 2 },
    ],
    knownSpells: [SPELLS.RAY_OF_FROST],
    knownAbilities: ['quick_slash', 'dirty_strike', 'kick', 'focus'],
    factions: ['ADVENTURERS', 'MERCHANTS'],
  },
  {
    id: 'scholar',
    name: 'WayneTech Night-Shift Tech',
    tagline: 'Systems Engineer & Gadget Specialist',
    summary: 'You built components for WayneTech without knowing their true buyer—until the Batcomputer opened its arsenal to you.',
    defaultPortrait: 'oracle.png',
    baseAttributes: { str: 9, dex: 12, con: 11, int: 16, wis: 14, cha: 12 },
    startingGold: 125,
    equipment: {
      mainHand: 'dagger',
    },
    bonusInventory: [
      { itemId: 'potion_mana_minor', quantity: 3 },
      { itemId: 'gotham_bat_emp', quantity: 1 },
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
    name: 'Disgraced Beat Cop',
    tagline: 'Former GCPD Investigator & Field Medic',
    summary: 'Kicked off the force for refusing Syndicate bribes; now you take up the fallen Batman’s gear to finish what the badge couldn’t.',
    defaultPortrait: 'gordon.png',
    baseAttributes: { str: 13, dex: 11, con: 14, int: 11, wis: 15, cha: 12 },
    startingGold: 120,
    equipment: {
      mainHand: 'warhammer',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'potion_heal_minor', quantity: 2 },
      { itemId: 'potion_mana_minor', quantity: 2 },
    ],
    knownSpells: [SPELLS.MINOR_HEAL, SPELLS.SHIELD_OF_FAITH, SPELLS.FIRE_BOLT],
    knownAbilities: ['shield_bash', 'second_wind', 'focus'],
    factions: ['ADVENTURERS', 'KINGDOM'],
  },
];

export const GOTHAM_HERO_ORIGINS: HeroOriginPreset[] = [
  {
    id: 'wayfarer',
    name: 'Crime Alley Survivor',
    tagline: '+35 Credits · +1 CHA · Street Contacts',
    summary: 'You grew up dodging syndicate shakedowns in Park Row. When Batman died, you swore someone had to fight back.',
    attributeBonuses: { cha: 1 },
    bonusGold: 35,
    bonusInventory: [{ itemId: 'gotham_smoke_pellet', quantity: 1 }],
    factionStandingDeltas: { MERCHANTS: 8 },
    npcRelationDeltas: { npc_merchant_eldric: 8 },
    originTag: 'crime_alley_survivor',
  },
  {
    id: 'citadel',
    name: 'Precinct Whistleblower',
    tagline: '+1 STR · +1 CON · GCPD Respect',
    summary: 'Years patrolling the Narrows forged your nerve and earned quiet loyalty from honest cops who miss the Bat.',
    attributeBonuses: { str: 1, con: 1 },
    bonusGold: 15,
    bonusInventory: [],
    factionStandingDeltas: { KINGDOM: 10 },
    npcRelationDeltas: { npc_guard_gorim: 10, npc_king_alaric: 6 },
    originTag: 'gcpd_veteran',
  },
  {
    id: 'arcane',
    name: 'WayneTech Systems Analyst',
    tagline: '+1 INT · +1 WIS · +2 Battery Cells',
    summary: 'You repaired encrypted Wayne relays after hours—making the Batcomputer’s failsafe protocol feel eerily familiar.',
    attributeBonuses: { int: 1, wis: 1 },
    bonusGold: 0,
    bonusInventory: [{ itemId: 'potion_mana_minor', quantity: 2 }],
    factionStandingDeltas: { MAGES: 10 },
    npcRelationDeltas: { npc_alchemist_elara: 10 },
    originTag: 'waynetech_analyst',
  },
  {
    id: 'outlaw',
    name: 'Narrows Cage Fighter',
    tagline: '+2 DEX · +40 Credits · Alley Instincts',
    summary: 'Fleeing a fixed bout led you straight into the collapsed sinkhole beneath Wayne Manor—and into legend.',
    attributeBonuses: { dex: 2 },
    bonusGold: 40,
    bonusInventory: [{ itemId: 'gotham_cryo_batarang', quantity: 1 }],
    factionStandingDeltas: { MERCHANTS: 4, KINGDOM: -4 },
    npcRelationDeltas: { npc_merchant_silas: 12 },
    originTag: 'narrows_fighter',
  },
];

export const MARIO_HERO_CLASSES: HeroClassPreset[] = [
  {
    id: 'spellblade',
    name: 'Super Plumber',
    tagline: 'Fire-Flower Hero & Agile Stomper',
    summary: 'Master of scorching Fire Flower blasts, Koopa shell blocks, and heroic jumps across every kingdom.',
    defaultPortrait: 'mario.png',
    baseAttributes: { str: 14, dex: 13, con: 13, int: 14, wis: 12, cha: 11 },
    startingGold: 125,
    equipment: {
      mainHand: 'rusty_sword',
      body: 'leather_armor',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'mario_super_mushroom', quantity: 2 },
      { itemId: 'mario_fire_flower', quantity: 2 },
      { itemId: 'potion_mana_minor', quantity: 2 },
    ],
    knownSpells: [SPELLS.FIRE_BOLT, SPELLS.RAY_OF_FROST, SPELLS.MINOR_HEAL, SPELLS.MAGIC_MISSILE],
    knownAbilities: ['quick_slash', 'shield_bash', 'second_wind'],
    factions: ['ADVENTURERS', 'KINGDOM'],
  },
  {
    id: 'vanguard',
    name: 'Hammer Bro Champion',
    tagline: 'Heavy Mallet & Shell-Crusher',
    summary: 'Swings a colossal iron hammer that flattens armored Spinies, Thwomps, and Koopa fortifications.',
    defaultPortrait: 'mario.png',
    baseAttributes: { str: 16, dex: 10, con: 15, int: 9, wis: 11, cha: 12 },
    startingGold: 115,
    equipment: {
      mainHand: 'warhammer',
      body: 'leather_armor',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'mario_super_mushroom', quantity: 3 },
      { itemId: 'mario_pow_block', quantity: 1 },
    ],
    knownSpells: [SPELLS.MINOR_HEAL],
    knownAbilities: ['quick_slash', 'power_strike', 'shield_bash', 'second_wind'],
    factions: ['ADVENTURERS', 'KINGDOM'],
  },
  {
    id: 'stalker',
    name: 'Emerald Jumper',
    tagline: 'High-Leap Scout & Shell Striker',
    summary: 'Soars higher than anyone in Toad Town, chaining acrobatic kicks, shell ricochets, and lucky crits.',
    defaultPortrait: 'yoshi.png',
    baseAttributes: { str: 10, dex: 16, con: 12, int: 11, wis: 11, cha: 14 },
    startingGold: 140,
    equipment: {
      mainHand: 'dagger',
      body: 'leather_armor',
    },
    bonusInventory: [
      { itemId: 'shortbow', quantity: 1 },
      { itemId: 'mario_super_leaf', quantity: 2 },
      { itemId: 'mario_super_mushroom', quantity: 2 },
    ],
    knownSpells: [SPELLS.RAY_OF_FROST],
    knownAbilities: ['quick_slash', 'dirty_strike', 'kick', 'focus'],
    factions: ['ADVENTURERS', 'MERCHANTS'],
  },
  {
    id: 'scholar',
    name: 'Royal Star Mage',
    tagline: 'Wish-Magic & Elemental Caster',
    summary: 'Channels Star Road radiance, freezing Ice Flowers, and royal healing blessings from Peach’s Castle.',
    defaultPortrait: 'peach.png',
    baseAttributes: { str: 9, dex: 12, con: 11, int: 16, wis: 14, cha: 12 },
    startingGold: 120,
    equipment: {
      mainHand: 'dagger',
      body: 'leather_armor',
    },
    bonusInventory: [
      { itemId: 'potion_mana_minor', quantity: 4 },
      { itemId: 'mario_ice_flower', quantity: 2 },
      { itemId: 'mario_star_bit', quantity: 2 },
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
    name: 'Yoshi Island Ranger',
    tagline: 'Flutter-Jump Guardian & Fruit Healer',
    summary: 'Protects allies with resilient shell wards, Super Melon tonics, and boundless Yoshi Island stamina.',
    defaultPortrait: 'yoshi.png',
    baseAttributes: { str: 13, dex: 11, con: 14, int: 11, wis: 15, cha: 12 },
    startingGold: 120,
    equipment: {
      mainHand: 'warhammer',
      body: 'leather_armor',
      offHand: 'wooden_shield',
    },
    bonusInventory: [
      { itemId: 'mario_1up_mushroom', quantity: 1 },
      { itemId: 'mario_super_mushroom', quantity: 2 },
      { itemId: 'potion_mana_minor', quantity: 3 },
    ],
    knownSpells: [SPELLS.MINOR_HEAL, SPELLS.SHIELD_OF_FAITH, SPELLS.FIRE_BOLT],
    knownAbilities: ['shield_bash', 'second_wind', 'focus'],
    factions: ['ADVENTURERS', 'ELVES'],
  },
];

export const MARIO_HERO_ORIGINS: HeroOriginPreset[] = [
  {
    id: 'wayfarer',
    name: 'Toad Town Local',
    tagline: '+30 Coins · +1 CHA · Toad Favor',
    summary: 'Everyone in the Mushroom Plaza knows your smile; Toad shopkeepers always cut you a friendly deal.',
    attributeBonuses: { cha: 1 },
    bonusGold: 30,
    bonusInventory: [{ itemId: 'mario_super_mushroom', quantity: 1 }],
    factionStandingDeltas: { MERCHANTS: 8 },
    npcRelationDeltas: { npc_merchant_eldric: 8 },
    originTag: 'toad_town',
  },
  {
    id: 'citadel',
    name: "Peach's Castle Guard",
    tagline: '+1 STR · +1 CON · Royal Respect',
    summary: 'Sworn to defend the stained-glass keep; castle sentries and royal stewards trust your banner.',
    attributeBonuses: { str: 1, con: 1 },
    bonusGold: 15,
    bonusInventory: [],
    factionStandingDeltas: { KINGDOM: 10 },
    npcRelationDeltas: { npc_guard_gorim: 10, npc_king_alaric: 6 },
    originTag: 'royal_guard',
  },
  {
    id: 'arcane',
    name: 'Star Road Dreamer',
    tagline: '+1 INT · +1 WIS · +2 Star Syrups',
    summary: 'Touched by falling Star Bits; your wishes resonate strongly with elemental power-ups and astral magic.',
    attributeBonuses: { int: 1, wis: 1 },
    bonusGold: 0,
    bonusInventory: [{ itemId: 'potion_mana_minor', quantity: 2 }],
    factionStandingDeltas: { MAGES: 10 },
    npcRelationDeltas: { npc_alchemist_elara: 10 },
    originTag: 'star_dreamer',
  },
  {
    id: 'outlaw',
    name: "Yoshi's Island Native",
    tagline: '+2 DEX · +40 Coins · Island Agility',
    summary: 'Grew up vaulting waterfalls and dodging Shy Guys; you arrive fleet-footed with pockets of gold coins.',
    attributeBonuses: { dex: 2 },
    bonusGold: 40,
    bonusInventory: [{ itemId: 'mario_super_leaf', quantity: 1 }],
    factionStandingDeltas: { MERCHANTS: 4, KINGDOM: -2 },
    npcRelationDeltas: { npc_merchant_silas: 12 },
    originTag: 'yoshi_island',
  },
];

// ============================================================================
// 3. REFINED ITEMS & BESPOKE SIGNATURE GEAR (GOTHAM + SUPER MARIO)
// ============================================================================

const GOTHAM_ITEM_OVERRIDES: Record<string, Partial<ItemDefinition>> = {
  gold: { name: 'Gotham Credits', description: 'Untraceable bearer bills used across Gotham.' },
  rusty_sword: {
    name: 'Carbon Batarang',
    description: '1d6+1 Slashing. Balanced WayneTech steel-carbon throwing blade.',
    icon: 'sword',
  },
  iron_greatsword: {
    name: 'Electrified Bat-Blade',
    description: '2d6 Slashing. Heavy composite tactical blade with stun edge.',
    icon: 'sword_great',
  },
  warhammer: {
    name: 'High-Voltage Shock Baton',
    description: '1d8 Bludgeoning. Riot-grade stun tonfa built for armored takedowns.',
    icon: 'hammer',
  },
  shortbow: {
    name: 'WayneTech Grapnel Launcher',
    description: '1d6 Piercing. Ranged pneumatic cable launcher & tactical harpoon.',
    icon: 'bow',
  },
  dagger: {
    name: 'Escrima Shock Stick',
    description: '1d4 Piercing. Lightning-fast acrobatic combat baton.',
    icon: 'dagger',
  },
  leather_armor: {
    name: 'Kevlar Nomex Batsuit',
    description: '+1 AC. Lightweight ballistic weave tailored for rooftop movement.',
    icon: 'armor_leather',
  },
  wooden_shield: {
    name: 'Scalloped Gauntlet Shield',
    description: '+2 AC. Forearm-mounted ballistic blade-breaker.',
    icon: 'shield',
  },
  potion_heal_minor: {
    name: 'Field Stim-Patch',
    description: 'Restores 15 HP. Quick WayneTech clotting gel.',
    icon: 'potion_red_small',
  },
  potion_heal: {
    name: 'WayneTech Med-Injector',
    description: 'Restores 40 HP. High-grade battlefield trauma stabilizer.',
    icon: 'potion_red',
  },
  potion_heal_greater: {
    name: 'Lazarus Nano-Stim',
    description: 'Restores 100 HP. Experimental cellular repair ampoule.',
    icon: 'potion_red_large',
  },
  potion_heal_superior: {
    name: 'Pure Lazarus Vial',
    description: 'Restores 999 HP (Full Heal). Forbidden restorative essence.',
    icon: 'potion_red_epic',
  },
  potion_mana_minor: {
    name: 'Micro Battery Cell',
    description: 'Restores 10 MP. Recharges suit electronics and gadgets.',
    icon: 'potion_blue_small',
  },
  potion_mana: {
    name: 'WayneTech Power Cell',
    description: 'Restores 30 MP. High-capacity utility belt energy core.',
    icon: 'potion_blue',
  },
  potion_mana_greater: {
    name: 'Overclocked Fusion Cell',
    description: 'Restores 80 MP. Prototype Clocktower capacitor.',
    icon: 'potion_blue_large',
  },
  potion_stoneskin: {
    name: 'Liquid Titanium Spray',
    description: 'Grants +4 AC for 5 turns. Hardens kevlar weave on impact.',
    icon: 'potion_blue',
  },
  potion_strength: {
    name: 'Controlled Venom Booster',
    description: 'Grants +4 STR for 5 turns. Stabilized tactical adrenaline.',
    icon: 'potion_red_epic',
  },
  potion_speed: {
    name: 'Reflex Adrenaline Shot',
    description: 'Grants +4 DEX for 5 turns. Sharpens rooftop reaction speed.',
    icon: 'potion_blue_small',
  },
  potion_invisibility: {
    name: 'Optical Stealth Shroud',
    description: 'Vanish into Gotham shadows for 3 turns. High enemy miss chance.',
    icon: 'armor_leather',
  },
  alchemist_fire: {
    name: 'Thermite Charge',
    description: 'Throw at enemy. Deals 2d6 Fire damage.',
    icon: 'potion_red',
  },
  acid_vial: {
    name: 'Joker Acid Canister',
    description: 'Throw at enemy. Deals 2d4 Poison damage.',
    icon: 'herb_red',
  },
  holy_water: {
    name: 'UV Flashbang Grenade',
    description: 'Blinding flash. Deals 3d6 Radiant damage.',
    icon: 'potion_blue_large',
  },
  void_flask: {
    name: 'Concentrated Fear Gas',
    description: 'Unleashes terror toxin. Deals 4d8 Necrotic damage.',
    icon: 'book_evil',
  },
  thunderstone: {
    name: 'Sonic Disruptor Mine',
    description: 'Deals 1d8 Lightning damage and Stuns target for 1 turn.',
    icon: 'potion_blue',
  },
  red_herb: { name: 'Botanical Antidote Sample', description: 'Used to neutralize street toxins and brew stim-patches.' },
  blue_herb: { name: 'Conductive Copper Wire', description: 'Salvaged electronics for crafting power cells and EMPs.' },
  iron_ingot: { name: 'Titanium Alloy Bar', description: 'Reinforced WayneTech alloy for forging armor and batarangs.' },
  dwarven_ale: { name: 'Iceberg Lounge Reserve', description: 'Rare black-market spirits favored by Gotham informants.' },
  grain: { name: 'Precinct Ration Pack', description: 'Emergency supplies kept on long midnight stakeouts.' },
  timber_log: { name: 'Reinforced Dock Crate', description: 'Sturdy contraband timber salvaged from Gotham Harbor.' },
  fresh_fish: { name: 'Harbor Smuggler Catch', description: 'Fresh provisions traded quietly along the pier.' },
  goblin_ear: { name: 'Joker Playing Card', description: 'Calling card left by street clowns in the Narrows.' },
  bandit_insignia: { name: 'Red Hood Gang Tag', description: 'Crimson emblem confiscated from Gotham armed crews.' },
  wolf_pelt: { name: 'Iceberg Club Token', description: 'Silver token carried by Penguin syndicate enforcers.' },
  orc_tusk: { name: 'Venom Tank Valve', description: 'Heavy brass regulator from a Venom-enhanced bruiser.' },
  ectoplasm_residue: { name: 'Fear Toxin Residue', description: 'Amber chemical trace from Scarecrow cultists.' },
  boss_trophy: { name: 'Owl Court Gold Medallion', description: 'Proof of defeating a master Gotham syndicate boss.' },
  weathered_notebook: {
    name: 'GCPD Detective Casefile',
    description: 'A rain-stained leather dossier packed with crime-scene sketches, toxin formulas, and patrol routes.',
    icon: 'notebook',
    loreText: `Casefile I — Midnight Over the Narrows
Commissioner Gordon lit the Bat-Signal above Precinct HQ an hour before midnight. Armed crews bearing Joker cards and Penguin tokens have seized the shipping piers while Arkham's perimeter alarms flickered offline.

Casefile II — Field Countermeasures
Lucius Fox enclosed emergency synthesis formulas in the margin:
• Botanical Antidote + Distilled Solvent = Field Stim-Patch.
• Conductive Wire + Micro Cell = WayneTech Power Cell.
• Keep Cryo Batarangs ready for Venom-juiced brutes and Smoke Pellets for rooftop escapes.

Casefile III — The Arkham Signal
Encrypted dispatches traced back to Clocktower warn that Scarecrow's cult and Court of Owls Talons are converging on Old Gotham. Patrol the streets, disarm syndicate traps, and break the conspiracy before dawn.`,
  },
  ancient_chronicle: {
    name: 'Gotham Nocturne Dossier',
    description: 'An encrypted WayneTech archive documenting the five families, Arkham inmates, and the hidden Court of Owls.',
    icon: 'chronicle',
    loreText: `Archive I: Foundations of Gotham
Built upon gothic bridges and shadowed spires, Gotham City has always walked a razor's edge between civic order and theatrical madness. From Wayne Tower to the rain-slick stones of Crime Alley, every block hides a secret.

Archive II: The Rogues Gallery
When the lights fail across the harbor, the city's most dangerous minds emerge—Joker street crews, Penguin smugglers, Mr. Freeze cryo-squads, and Riddler drone networks testing the Dark Knight at every turn.

Archive III: The Vow
Fear is a weapon that cuts both ways. Gather intelligence, upgrade your gear, and remind Gotham's underworld why they dread the signal in the clouds.`,
  },
};

export const GOTHAM_SIGNATURE_ITEMS: ItemDefinition[] = [
  {
    id: 'gotham_bat_cowl',
    name: 'Tactical Bat-Cowl',
    description: '+2 AC, +1 INT, +1 WIS. Armored cowl recovered from the Batcave with forensic optics, voice scrambler, and Clocktower uplink.',
    icon: 'armor_leather',
    type: 'ARMOR',
    rarity: 'rare',
    value: 220,
    stackable: false,
    equipSlot: 'head',
    bonuses: { ac: 2, int: 1, wis: 1 },
    spawnable: false,
  },
  {
    id: 'gotham_utility_belt',
    name: 'WayneTech Utility Belt',
    description: '+1 DEX, +10 Max MP, +10 Max STA. Quick-draw brass rig housing batarang clips, grapple winch, and backup power cells.',
    icon: 'potion_blue',
    type: 'ACCESSORY',
    rarity: 'rare',
    value: 240,
    stackable: false,
    equipSlot: 'amulet',
    bonuses: { dex: 1, maxMana: 10, maxStamina: 10 },
    spawnable: false,
  },
  {
    id: 'gotham_kevlar_batsuit',
    name: 'Kevlar Nomex Batsuit',
    description: '+4 AC, +12 Max HP, +1 CON. Tri-weave ballistic armor claimed from the Batcave central vault by Batman’s successor.',
    icon: 'armor_leather',
    type: 'ARMOR',
    rarity: 'epic',
    value: 320,
    stackable: false,
    equipSlot: 'body',
    bonuses: { ac: 4, maxHp: 12, con: 1 },
    spawnable: false,
  },
  {
    id: 'gotham_batarang_swarm',
    name: 'Triple Batarang Fan',
    description: 'Throw three razor batarangs in one arc. Deals 2d8 Slashing damage.',
    icon: 'sword',
    type: 'CONSUMABLE',
    rarity: 'uncommon',
    value: 55,
    stackable: true,
    consumeOnUse: true,
    damageDice: '2d8',
    damageType: 'slashing',
    vfx: 'slash',
    attackAttribute: 'dex',
    spawnable: true,
    spawnChance: 30,
  },
  {
    id: 'gotham_cryo_batarang',
    name: 'Cryo Batarang',
    description: 'Chills target on impact. Deals 2d6 Cold damage.',
    icon: 'dagger',
    type: 'CONSUMABLE',
    rarity: 'uncommon',
    value: 60,
    stackable: true,
    consumeOnUse: true,
    damageDice: '2d6',
    damageType: 'cold',
    vfx: 'ice',
    attackAttribute: 'dex',
    spawnable: true,
    spawnChance: 28,
  },
  {
    id: 'gotham_smoke_pellet',
    name: 'WayneTech Smoke Pellet',
    description: 'Shroud yourself in tactical smoke (+4 DEX for 4 turns).',
    icon: 'potion_blue_small',
    type: 'CONSUMABLE',
    rarity: 'common',
    value: 35,
    stackable: true,
    consumeOnUse: true,
    buff: { attribute: 'dex', amount: 4, duration: 4 },
    vfx: 'invisibility',
    spawnable: true,
    spawnChance: 40,
  },
  {
    id: 'gotham_bat_emp',
    name: 'Clocktower EMP Pulse',
    description: 'Fries drones and stuns foes. Deals 2d6 Lightning damage and Stuns for 1 turn.',
    icon: 'potion_blue_large',
    type: 'CONSUMABLE',
    rarity: 'rare',
    value: 140,
    stackable: true,
    consumeOnUse: true,
    damageDice: '2d6',
    damageType: 'lightning',
    vfx: 'chain_lightning',
    attackAttribute: 'int',
    buff: { specialEffect: 'stun', duration: 1 },
    spawnable: true,
    spawnChance: 18,
  },
  {
    id: 'gotham_trauma_kit',
    name: 'GCPD Trauma Kit',
    description: 'Emergency combat med-pack. Restores 60 HP and 15 MP.',
    icon: 'potion_red_large',
    type: 'CONSUMABLE',
    rarity: 'uncommon',
    value: 95,
    stackable: true,
    consumeOnUse: true,
    effect: { hp: 60, mana: 15 },
    vfx: 'heal',
    spawnable: true,
    spawnChance: 24,
  },
  {
    id: 'gotham_fear_antidote',
    name: 'Scarecrow Toxin Antidote',
    description: 'Clears hallucinations, restores 30 HP, and grants +3 AC for 4 turns.',
    icon: 'herb_blue',
    type: 'CONSUMABLE',
    rarity: 'rare',
    value: 110,
    stackable: true,
    consumeOnUse: true,
    effect: { hp: 30 },
    buff: { attribute: 'ac', amount: 3, duration: 4 },
    vfx: 'buff',
    spawnable: true,
    spawnChance: 20,
  },
  {
    id: 'gotham_kevlar_cape',
    name: 'Memory-Cloth Bat-Armor',
    description: '+3 AC, +1 DEX. Glides off gothic spires and shrugs off gunfire.',
    icon: 'armor_leather',
    type: 'ARMOR',
    rarity: 'rare',
    value: 180,
    stackable: false,
    bonuses: { ac: 3, dex: 1 },
    equipSlot: 'body',
    tags: ['light_armor'],
    spawnable: true,
    spawnChance: 14,
  },
  {
    id: 'gotham_shock_gauntlets',
    name: 'WayneTech Shock Gauntlets',
    description: '2d6+1 Lightning. High-impact armored fists that crack Venom plating.',
    icon: 'hammer',
    type: 'WEAPON',
    rarity: 'rare',
    value: 165,
    stackable: false,
    damageDice: '2d6+1',
    damageType: 'lightning',
    equipSlot: 'mainHand',
    vfx: 'hammer_smash',
    tags: ['melee', 'mace', 'heavy'],
    spawnable: true,
    spawnChance: 15,
  },
  {
    id: 'gotham_riddler_trophy',
    name: 'Emerald Riddler Trophy',
    description: 'Glowing question-mark cipher trophy prized by collectors and Clocktower analysts.',
    icon: 'chronicle',
    type: 'LUXURY',
    rarity: 'rare',
    value: 220,
    stackable: true,
    spawnable: true,
    spawnChance: 12,
  },
];

const MARIO_ITEM_OVERRIDES: Record<string, Partial<ItemDefinition>> = {
  gold: { name: 'Gold Coin', description: 'Shiny Mushroom Kingdom gold coin.' },
  rusty_sword: {
    name: 'Fire Flower Flame',
    description: '1d6+1 Fire. Launches bouncing fireballs at Koopa foes.',
    icon: 'sword',
  },
  iron_greatsword: {
    name: 'Golden Super Star Blade',
    description: '2d6 Radiant. Dazzling star-forged weapon glowing with Star Road power.',
    icon: 'sword_great',
  },
  warhammer: {
    name: 'Super Koopa Hammer',
    description: '1d8 Bludgeoning. Heavy iron mallet capable of cracking hard shells.',
    icon: 'hammer',
  },
  shortbow: {
    name: 'Koopa Shell Launcher',
    description: '1d6 Piercing. Fires spinning green shells across the battlefield.',
    icon: 'bow',
  },
  dagger: {
    name: 'Ice Flower Shard',
    description: '1d4 Cold. Fast crystalline frost bolt.',
    icon: 'dagger',
  },
  leather_armor: {
    name: 'Hero Plumber Overalls',
    description: '+1 AC. Sturdy denim overalls stitched for high jumps and hard landings.',
    icon: 'armor_leather',
  },
  wooden_shield: {
    name: 'Green Koopa Shell',
    description: '+2 AC. Durable ridged shell used to deflect fireballs and hammers.',
    icon: 'shield',
  },
  potion_heal_minor: {
    name: 'Mini Red Mushroom',
    description: 'Restores 15 HP. Classic Mushroom Kingdom pick-me-up.',
    icon: 'potion_red_small',
  },
  potion_heal: {
    name: 'Super Mushroom',
    description: 'Restores 40 HP. Powers you up with hearty vitality!',
    icon: 'potion_red',
  },
  potion_heal_greater: {
    name: 'Ultra Shroom',
    description: 'Restores 100 HP. Prized Toad Town chef delicacy.',
    icon: 'potion_red_large',
  },
  potion_heal_superior: {
    name: 'Golden 1-Up Mushroom',
    description: 'Restores 999 HP (Full Heal). Legendary green-spotted life shroom!',
    icon: 'potion_red_epic',
  },
  potion_mana_minor: {
    name: 'Honey Syrup',
    description: 'Restores 10 MP. Sweet Flower Point nectar.',
    icon: 'potion_blue_small',
  },
  potion_mana: {
    name: 'Maple Syrup',
    description: 'Restores 30 MP. Rich golden syrup for casting power-up magic.',
    icon: 'potion_blue',
  },
  potion_mana_greater: {
    name: 'Jammin’ Jelly',
    description: 'Restores 80 MP. Royal kitchen confection overflowing with star energy.',
    icon: 'potion_blue_large',
  },
  potion_stoneskin: {
    name: 'Metal Cap Tonic',
    description: 'Grants +4 AC for 5 turns. Turns your guard into gleaming silver steel!',
    icon: 'shield',
  },
  potion_strength: {
    name: 'Mega Mushroom Brew',
    description: 'Grants +4 STR for 5 turns. Unleash colossal stomp power!',
    icon: 'potion_red_epic',
  },
  potion_speed: {
    name: 'Dash Pepper Elixir',
    description: 'Grants +4 DEX for 5 turns. Blazing Yoshi speed boost!',
    icon: 'potion_blue_small',
  },
  potion_invisibility: {
    name: 'Vanish Cap Cloak',
    description: 'Phase through enemy attacks like a Boo for 3 turns.',
    icon: 'armor_leather',
  },
  alchemist_fire: {
    name: 'Blazing Fireball',
    description: 'Throw at enemy. Deals 2d6 Fire damage.',
    icon: 'sword',
  },
  acid_vial: {
    name: 'Piranha Poison Spore',
    description: 'Throw at enemy. Deals 2d4 Poison damage.',
    icon: 'herb_red',
  },
  holy_water: {
    name: 'Shooting Star Piece',
    description: 'Calls starlight down on Boos & foes. Deals 3d6 Radiant damage.',
    icon: 'sword_great',
  },
  void_flask: {
    name: 'Kamek Cursed Vial',
    description: 'Dark Magikoopa hex. Deals 4d8 Necrotic damage.',
    icon: 'book_evil',
  },
  thunderstone: {
    name: 'Thunder Rage Cloud',
    description: 'Zaps target for 1d8 Lightning damage and Stuns for 1 turn.',
    icon: 'potion_blue_large',
  },
  red_herb: { name: 'Toadstool Cap', description: 'Bright red-spotted mushroom harvested for hearty tonics.' },
  blue_herb: { name: 'Starlight Dewdrop', description: 'Glowing blue berry brimming with Flower Point magic.' },
  iron_ingot: { name: 'Golden ? Block Brick', description: 'Gleaming kingdom alloy forged into hammers and shields.' },
  dwarven_ale: { name: 'Royal Honey Nectar', description: 'Sparkling Mushroom Kingdom beverage served at Peach’s Castle.' },
  grain: { name: 'Toad Town Coin Pouch', description: 'Trade bundle exchanged along the warp-pipe roads.' },
  timber_log: { name: 'Yoshi Tropical Melon', description: 'Juicy striped fruit prized by Yoshi Island rangers.' },
  fresh_fish: { name: 'Fresh Cheep-Cheep', description: 'Leaping red river fish prized by kingdom chefs.' },
  goblin_ear: { name: 'Goomba Cap', description: 'Trophy from a defeated Goomba scout.' },
  bandit_insignia: { name: 'Shy Guy Mask', description: 'White porcelain mask dropped by roving Shy Guy bandits.' },
  wolf_pelt: { name: 'Koopa Shell Fragment', description: 'Sturdy green shell plating from a Koopa Troopa.' },
  orc_tusk: { name: 'Hammer Bro Iron Head', description: 'Heavy mallet head taken from Bowser’s elite troops.' },
  ectoplasm_residue: { name: 'Boo Spectral Lantern', description: 'Chilly glowing mist left behind by a mansion Boo.' },
  boss_trophy: { name: 'Grand Power Star', description: 'Radiant golden star won from Bowser’s fiercest champions.' },
  weathered_notebook: {
    name: "Princess Peach's Royal Letter",
    description: 'A pink-sealed royal letter inviting Mario & friends to defend the Mushroom Kingdom.',
    icon: 'notebook',
    loreText: `Royal Letter I — Trouble Beyond Toad Town
Dear Mario,
Bowser's airships were sighted beyond the Mushroom Hills at sunset! Koopa patrols and Shy Guy raiders have blocked the warp-pipe bridges, and Kamek's Magikoopas are hexing the Star Shrines.

Royal Letter II — Toad's Power-Up Recipes
Toadsworth tucked helpful crafting notes inside the envelope:
• Two Toadstool Caps + Spring Water = Mini Red Mushroom.
• Starlight Dewdrops steeped with water brew fresh Honey Syrup for Fire & Ice magic.
• Keep POW Blocks and Super Stars handy when storming Bowser's Lava Fortress!

Royal Letter III — To Bowser's Keep
Rally the heroes of Toad Town and Yoshi's Island, recover the stolen Grand Stars, and save the Mushroom Kingdom!
— Princess Peach`,
  },
  ancient_chronicle: {
    name: 'Chronicle of the Star Road',
    description: 'An illustrated golden storybook telling of the Seven Power Stars, Peach’s Castle, and Bowser’s Dark Land.',
    icon: 'chronicle',
    loreText: `Chapter I: The Seven Stars of Peace
High above the clouds of the Mushroom Kingdom gleams the Star Road, where every wish takes shape as a golden Power Star. Beneath its warm light, Toad Town and Yoshi's Island flourished in harmony.

Chapter II: Shadow of the Koopa King
Beyond the volcanic ridges of Dark Land rises Bowser's Lava Fortress. Whenever the Koopa Troop marches forth with airships, Hammer Bros, and Chain Chomps, only heroes bearing courage and power-ups can push them back.

Chapter III: Jump Into Adventure
Gather Gold Coins, master Fire Flowers and Super Hammers, and leap across every world to bring peace back to the kingdom!`,
  },
};

export const MARIO_SIGNATURE_ITEMS: ItemDefinition[] = [
  {
    id: 'mario_fire_flower',
    name: 'Super Fire Flower',
    description: 'Hurls twin bouncing fireballs! Deals 2d8 Fire damage.',
    icon: 'sword',
    type: 'CONSUMABLE',
    rarity: 'uncommon',
    value: 55,
    stackable: true,
    consumeOnUse: true,
    damageDice: '2d8',
    damageType: 'fire',
    vfx: 'fire',
    attackAttribute: 'int',
    spawnable: true,
    spawnChance: 32,
  },
  {
    id: 'mario_ice_flower',
    name: 'Super Ice Flower',
    description: 'Freezes foes in a sparkling ice block! Deals 2d6 Cold damage.',
    icon: 'dagger',
    type: 'CONSUMABLE',
    rarity: 'uncommon',
    value: 60,
    stackable: true,
    consumeOnUse: true,
    damageDice: '2d6',
    damageType: 'cold',
    vfx: 'ice',
    attackAttribute: 'int',
    spawnable: true,
    spawnChance: 28,
  },
  {
    id: 'mario_super_mushroom',
    name: 'Fresh Super Mushroom',
    description: 'Classic red-spotted power-up! Restores 45 HP.',
    icon: 'potion_red',
    type: 'CONSUMABLE',
    rarity: 'common',
    value: 45,
    stackable: true,
    consumeOnUse: true,
    effect: { hp: 45 },
    vfx: 'heal',
    spawnable: true,
    spawnChance: 42,
  },
  {
    id: 'mario_1up_mushroom',
    name: '1-Up Green Mushroom',
    description: 'Miraculous green life shroom! Restores 120 HP and 30 MP.',
    icon: 'potion_red_large',
    type: 'CONSUMABLE',
    rarity: 'rare',
    value: 160,
    stackable: true,
    consumeOnUse: true,
    effect: { hp: 120, mana: 30 },
    vfx: 'heal',
    spawnable: true,
    spawnChance: 16,
  },
  {
    id: 'mario_super_star',
    name: 'Invincible Super Star',
    description: 'Dazzling rainbow invincibility! Grants +4 STR and +4 AC for 4 turns.',
    icon: 'sword_great',
    type: 'CONSUMABLE',
    rarity: 'epic',
    value: 260,
    stackable: true,
    consumeOnUse: true,
    effect: { hp: 35, mana: 20 },
    buff: { attribute: 'ac', amount: 4, duration: 4 },
    vfx: 'divine_fire',
    spawnable: true,
    spawnChance: 10,
  },
  {
    id: 'mario_pow_block',
    name: 'Blue POW Block',
    description: 'Slam the ground to quake foes! Deals 2d6 Lightning damage and Stuns for 1 turn.',
    icon: 'potion_blue_large',
    type: 'CONSUMABLE',
    rarity: 'rare',
    value: 135,
    stackable: true,
    consumeOnUse: true,
    damageDice: '2d6',
    damageType: 'lightning',
    vfx: 'chain_lightning',
    attackAttribute: 'str',
    buff: { specialEffect: 'stun', duration: 1 },
    spawnable: true,
    spawnChance: 20,
  },
  {
    id: 'mario_super_leaf',
    name: 'Tanooki Super Leaf',
    description: 'Sprout a swift tail spin! Grants +4 DEX for 5 turns.',
    icon: 'herb_blue',
    type: 'CONSUMABLE',
    rarity: 'uncommon',
    value: 75,
    stackable: true,
    consumeOnUse: true,
    buff: { attribute: 'dex', amount: 4, duration: 5 },
    vfx: 'speed',
    spawnable: true,
    spawnChance: 26,
  },
  {
    id: 'mario_blue_shell',
    name: 'Spiny Blue Shell',
    description: '+3 AC, +1 STR. Legendary winged shell armor forged in Koopa keeps.',
    icon: 'shield',
    type: 'ARMOR',
    rarity: 'rare',
    value: 190,
    stackable: false,
    bonuses: { ac: 3, str: 1 },
    equipSlot: 'offHand',
    tags: ['shield'],
    spawnable: true,
    spawnChance: 14,
  },
  {
    id: 'mario_star_bit',
    name: 'Glowing Star Bit',
    description: 'Crystallized comet candy. Restores 25 MP or sells for hefty Gold Coins.',
    icon: 'chronicle',
    type: 'CONSUMABLE',
    rarity: 'uncommon',
    value: 65,
    stackable: true,
    consumeOnUse: true,
    effect: { mana: 25 },
    vfx: 'buff',
    spawnable: true,
    spawnChance: 28,
  },
];

// ============================================================================
// 4. EXPANDED BESTIARY (12 MOBS PER PACK) & SPAWN TABLES
// ============================================================================

const makeMob = (spec: {
  id: string;
  name: string;
  classLabel: string;
  level: number;
  icon: string;
  locationId: string;
  gold: number;
  power: number;
  hp: number;
  mana: number;
  stamina: number;
  ac: number;
  xp: number;
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
  inventory: Array<{ itemId: string; quantity: number }>;
  lootTable: Array<{ itemId: string; dropChance: number; minQuantity: number; maxQuantity: number }>;
  aggression: 'AMBUSH' | 'TERRITORIAL' | 'BERSERK' | 'AGGRESSIVE';
  combatTactic: 'EXECUTIONER' | 'MELEE_RUSH' | 'DEBUFFER' | 'SPELLCASTER';
  fleeThresholdPct: number;
  preferWeakestTarget: boolean;
  preferSpellcasting: boolean;
  loreNotes: string;
  equipment?: { mainHand?: string; body?: string; offHand?: string };
  knownSpells?: any[];
  knownAbilities?: string[];
  resistances?: DamageType[];
  weaknesses?: DamageType[];
  factions: string[];
}): Agent => ({
  id: spec.id,
  name: spec.name,
  type: 'MONSTER',
  role: 'NONE',
  level: spec.level,
  icon: spec.icon,
  locationId: spec.locationId,
  gold: spec.gold,
  power: spec.power,
  stats: {
    name: spec.name,
    class: spec.classLabel,
    level: spec.level,
    hp: spec.hp,
    maxHp: spec.hp,
    mana: spec.mana,
    maxMana: spec.mana,
    stamina: spec.stamina,
    maxStamina: spec.stamina,
    concentration: 1,
    maxConcentration: 1,
    ac: spec.ac,
    xp: spec.xp,
    maxXp: 100,
    str: spec.str,
    dex: spec.dex,
    con: spec.con,
    int: spec.int,
    wis: spec.wis,
    cha: spec.cha,
  },
  inventory: spec.inventory,
  lootTable: spec.lootTable,
  behaviorProfile: {
    aggression: spec.aggression,
    combatTactic: spec.combatTactic,
    fleeThresholdPct: spec.fleeThresholdPct,
    preferWeakestTarget: spec.preferWeakestTarget,
    preferSpellcasting: spec.preferSpellcasting,
    loreNotes: spec.loreNotes,
  },
  equipment: spec.equipment || {},
  activeBuffs: [],
  knownSpells: spec.knownSpells || [],
  knownAbilities: spec.knownAbilities || [],
  resistances: spec.resistances || [],
  weaknesses: spec.weaknesses || [],
  factions: spec.factions,
  relationships: [],
  questIds: [],
});

export const GOTHAM_MOBS: Record<string, Agent> = {
  mob_goblin_scavenger: makeMob({
    id: 'mob_goblin_scavenger',
    name: 'Joker Street Goon',
    classLabel: 'Clown Thug',
    level: 1,
    icon: 'joker.png',
    locationId: 'crossroads',
    gold: 18,
    power: 11,
    hp: 15,
    mana: 0,
    stamina: 8,
    ac: 11,
    xp: 48,
    str: 9,
    dex: 12,
    con: 10,
    int: 8,
    wis: 8,
    cha: 7,
    inventory: [{ itemId: 'goblin_ear', quantity: 1 }],
    lootTable: [
      { itemId: 'goblin_ear', dropChance: 95, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'potion_heal_minor', dropChance: 40, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'gotham_smoke_pellet', dropChance: 25, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AMBUSH',
    combatTactic: 'EXECUTIONER',
    fleeThresholdPct: 25,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Painted-grin street punks who ambush lone pedestrians in the Narrows with switchblades and gag traps.',
    equipment: { mainHand: 'dagger' },
    knownAbilities: ['quick_slash'],
    weaknesses: ['fire'],
    factions: ['JOKER_GANG', 'HORDE'],
  }),
  mob_wolf: makeMob({
    id: 'mob_wolf',
    name: 'Penguin Iceberg Enforcer',
    classLabel: 'Syndicate Bruiser',
    level: 1,
    icon: 'penguin.png',
    locationId: 'whispering_woods',
    gold: 20,
    power: 13,
    hp: 17,
    mana: 0,
    stamina: 10,
    ac: 12,
    xp: 52,
    str: 12,
    dex: 11,
    con: 12,
    int: 8,
    wis: 9,
    cha: 8,
    inventory: [{ itemId: 'wolf_pelt', quantity: 1 }],
    lootTable: [
      { itemId: 'wolf_pelt', dropChance: 90, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'dwarven_ale', dropChance: 35, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'TERRITORIAL',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 15,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Tuxedo-clad harbor thugs loyal to Oswald Cobblepot who guard smuggler docks with weighted brass knuckles.',
    knownAbilities: ['lunge', 'kick'],
    resistances: ['cold'],
    weaknesses: ['lightning'],
    factions: ['BANDITS'],
  }),
  mob_bandit_cutthroat: makeMob({
    id: 'mob_bandit_cutthroat',
    name: 'Red Hood Gang Gunner',
    classLabel: 'Alley Raider',
    level: 2,
    icon: 'rogue.png',
    locationId: 'crossroads',
    gold: 28,
    power: 17,
    hp: 21,
    mana: 0,
    stamina: 10,
    ac: 12,
    xp: 68,
    str: 11,
    dex: 14,
    con: 12,
    int: 10,
    wis: 10,
    cha: 10,
    inventory: [{ itemId: 'bandit_insignia', quantity: 1 }],
    lootTable: [
      { itemId: 'bandit_insignia', dropChance: 85, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'gotham_batarang_swarm', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'potion_heal_minor', dropChance: 50, minQuantity: 1, maxQuantity: 2 },
    ],
    aggression: 'AMBUSH',
    combatTactic: 'DEBUFFER',
    fleeThresholdPct: 20,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Crimson-masked street raiders shaking down Crime Alley commuters with flashbangs and cheap tricks.',
    equipment: { mainHand: 'dagger', body: 'leather_armor' },
    knownAbilities: ['quick_slash', 'dirty_strike'],
    factions: ['BANDITS'],
  }),
  mob_orc_raider: makeMob({
    id: 'mob_orc_raider',
    name: 'Venom-Juiced Bruiser',
    classLabel: 'Titan Heavy',
    level: 3,
    icon: 'bane.png',
    locationId: 'highpass',
    gold: 40,
    power: 25,
    hp: 30,
    mana: 0,
    stamina: 13,
    ac: 13,
    xp: 90,
    str: 15,
    dex: 10,
    con: 14,
    int: 7,
    wis: 9,
    cha: 8,
    inventory: [{ itemId: 'orc_tusk', quantity: 1 }],
    lootTable: [
      { itemId: 'orc_tusk', dropChance: 95, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'potion_strength', dropChance: 25, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'potion_heal', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'BERSERK',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'Bane syndicate mercenaries pumped full of glowing green Venom tubes that shatter concrete walls.',
    equipment: { mainHand: 'warhammer', body: 'leather_armor' },
    knownAbilities: ['heavy_blow'],
    resistances: ['bludgeoning'],
    weaknesses: ['cold', 'psychic'],
    factions: ['HORDE'],
  }),
  mob_specter: makeMob({
    id: 'mob_specter',
    name: 'Scarecrow Fear-Cultist',
    classLabel: 'Toxin Chemist',
    level: 3,
    icon: 'scarecrow.png',
    locationId: 'silverlake',
    gold: 26,
    power: 23,
    hp: 23,
    mana: 22,
    stamina: 8,
    ac: 13,
    xp: 85,
    str: 8,
    dex: 13,
    con: 10,
    int: 13,
    wis: 12,
    cha: 12,
    inventory: [{ itemId: 'ectoplasm_residue', quantity: 1 }],
    lootTable: [
      { itemId: 'ectoplasm_residue', dropChance: 90, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'gotham_fear_antidote', dropChance: 40, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'potion_mana', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AGGRESSIVE',
    combatTactic: 'SPELLCASTER',
    fleeThresholdPct: 10,
    preferWeakestTarget: false,
    preferSpellcasting: true,
    loreNotes: 'Burlap-masked disciples of Dr. Jonathan Crane who flood misty alleys with hallucinogenic fear gas.',
    knownSpells: [SPELLS.RAY_OF_FROST, SPELLS.MAGIC_MISSILE],
    resistances: ['poison', 'necrotic'],
    weaknesses: ['fire', 'radiant'],
    factions: ['FEAR_CULT', 'UNDEAD'],
  }),
  mob_cavern_crawler: makeMob({
    id: 'mob_cavern_crawler',
    name: 'Killer Croc Sewer Stalker',
    classLabel: 'Subterranean Brute',
    level: 3,
    icon: 'rogue.png',
    locationId: 'obsidian_gate',
    gold: 24,
    power: 26,
    hp: 28,
    mana: 8,
    stamina: 12,
    ac: 13,
    xp: 92,
    str: 13,
    dex: 12,
    con: 14,
    int: 6,
    wis: 10,
    cha: 5,
    inventory: [{ itemId: 'viper_gland', quantity: 1 }],
    lootTable: [
      { itemId: 'viper_gland', dropChance: 85, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'gotham_trauma_kit', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AGGRESSIVE',
    combatTactic: 'DEBUFFER',
    fleeThresholdPct: 0,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Scaled sewer ambushers lurking beneath Arkham drainage tunnels with bone-crushing jaws.',
    knownAbilities: ['venom_bite', 'bite'],
    resistances: ['poison'],
    weaknesses: ['fire', 'lightning'],
    factions: ['HORDE'],
  }),
  mob_gotham_riddler_bot: makeMob({
    id: 'mob_gotham_riddler_bot',
    name: 'Riddler Recon Drone',
    classLabel: 'Cipher Construct',
    level: 2,
    icon: 'riddler.png',
    locationId: 'alerion',
    gold: 30,
    power: 18,
    hp: 19,
    mana: 20,
    stamina: 8,
    ac: 13,
    xp: 72,
    str: 8,
    dex: 14,
    con: 10,
    int: 15,
    wis: 11,
    cha: 9,
    inventory: [{ itemId: 'gotham_riddler_trophy', quantity: 1 }],
    lootTable: [
      { itemId: 'gotham_riddler_trophy', dropChance: 35, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'gotham_bat_emp', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'blue_herb', dropChance: 75, minQuantity: 1, maxQuantity: 2 },
    ],
    aggression: 'AGGRESSIVE',
    combatTactic: 'SPELLCASTER',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: true,
    loreNotes: 'Emerald-lit hovering sentry programmed by Edward Nygma to shock intruders who fail his street ciphers.',
    knownSpells: [SPELLS.SHOCKING_GRASP, SPELLS.MAGIC_MISSILE],
    resistances: ['poison'],
    weaknesses: ['lightning', 'bludgeoning'],
    factions: ['RIDDLER_TECH'],
  }),
  mob_gotham_freeze_trooper: makeMob({
    id: 'mob_gotham_freeze_trooper',
    name: 'Mr. Freeze Cryo-Trooper',
    classLabel: 'Cryo Specialist',
    level: 3,
    icon: 'freeze.png',
    locationId: 'highpass',
    gold: 36,
    power: 24,
    hp: 26,
    mana: 24,
    stamina: 10,
    ac: 14,
    xp: 88,
    str: 11,
    dex: 11,
    con: 13,
    int: 14,
    wis: 11,
    cha: 8,
    inventory: [{ itemId: 'gotham_cryo_batarang', quantity: 1 }],
    lootTable: [
      { itemId: 'gotham_cryo_batarang', dropChance: 65, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'potion_mana', dropChance: 45, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'TERRITORIAL',
    combatTactic: 'SPELLCASTER',
    fleeThresholdPct: 10,
    preferWeakestTarget: false,
    preferSpellcasting: true,
    loreNotes: 'Pressurized sub-zero heist troopers raiding Gotham cryogenics vaults with liquid-nitrogen emitters.',
    knownSpells: [SPELLS.RAY_OF_FROST],
    knownAbilities: ['heavy_blow'],
    resistances: ['cold'],
    weaknesses: ['fire'],
    factions: ['CRYO_CREW'],
  }),
  mob_gotham_talon_assassin: makeMob({
    id: 'mob_gotham_talon_assassin',
    name: 'Court of Owls Talon',
    classLabel: 'Undying Assassin',
    level: 4,
    icon: 'rogue.png',
    locationId: 'obsidian_gate',
    gold: 55,
    power: 32,
    hp: 34,
    mana: 10,
    stamina: 14,
    ac: 15,
    xp: 120,
    str: 14,
    dex: 16,
    con: 14,
    int: 12,
    wis: 12,
    cha: 10,
    inventory: [{ itemId: 'gotham_batarang_swarm', quantity: 1 }],
    lootTable: [
      { itemId: 'gotham_kevlar_cape', dropChance: 22, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'gotham_batarang_swarm', dropChance: 55, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'potion_heal_greater', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AMBUSH',
    combatTactic: 'EXECUTIONER',
    fleeThresholdPct: 0,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Silent, owl-masked blade masters preserved by Electrum who stalk Gotham rooftops from the shadows.',
    equipment: { mainHand: 'dagger', body: 'leather_armor' },
    knownAbilities: ['quick_slash', 'dirty_strike', 'focus'],
    resistances: ['piercing'],
    weaknesses: ['cold'],
    factions: ['COURT_OF_OWLS'],
  }),
  mob_gotham_ivy_thrall: makeMob({
    id: 'mob_gotham_ivy_thrall',
    name: 'Poison Ivy Vine-Thrall',
    classLabel: 'Botanical Stalker',
    level: 3,
    icon: 'ivy.png',
    locationId: 'farm_fields',
    gold: 25,
    power: 22,
    hp: 25,
    mana: 16,
    stamina: 10,
    ac: 12,
    xp: 82,
    str: 12,
    dex: 12,
    con: 13,
    int: 10,
    wis: 12,
    cha: 11,
    inventory: [{ itemId: 'red_herb', quantity: 2 }],
    lootTable: [
      { itemId: 'red_herb', dropChance: 90, minQuantity: 2, maxQuantity: 3 },
      { itemId: 'gotham_fear_antidote', dropChance: 35, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'TERRITORIAL',
    combatTactic: 'DEBUFFER',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'Thorn-wrapped botanical guardians defending overgrown greenhouses across Robinson Park.',
    knownAbilities: ['venom_bite', 'lunge'],
    resistances: ['poison'],
    weaknesses: ['fire'],
    factions: ['WILD'],
  }),
  mob_gotham_league_shadow: makeMob({
    id: 'mob_gotham_league_shadow',
    name: 'League of Shadows Ninja',
    classLabel: 'Shadow Duelist',
    level: 4,
    icon: 'rogue.png',
    locationId: 'miners_path',
    gold: 48,
    power: 30,
    hp: 31,
    mana: 12,
    stamina: 14,
    ac: 14,
    xp: 110,
    str: 13,
    dex: 16,
    con: 12,
    int: 12,
    wis: 13,
    cha: 10,
    inventory: [{ itemId: 'gotham_smoke_pellet', quantity: 2 }],
    lootTable: [
      { itemId: 'gotham_smoke_pellet', dropChance: 70, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'iron_greatsword', dropChance: 20, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'potion_speed', dropChance: 35, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AMBUSH',
    combatTactic: 'EXECUTIONER',
    fleeThresholdPct: 15,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Elite martial assassins sent by Ra’s al Ghul to test Gotham’s protector under cover of midnight fog.',
    equipment: { mainHand: 'rusty_sword', body: 'leather_armor' },
    knownAbilities: ['quick_slash', 'dirty_strike', 'kick'],
    factions: ['COURT_OF_OWLS'],
  }),
  mob_gotham_arkham_titan: makeMob({
    id: 'mob_gotham_arkham_titan',
    name: 'Arkham Titan Mutant',
    classLabel: 'Apex Enforcer',
    level: 5,
    icon: 'bane.png',
    locationId: 'obsidian_gate',
    gold: 85,
    power: 42,
    hp: 46,
    mana: 0,
    stamina: 16,
    ac: 14,
    xp: 165,
    str: 17,
    dex: 10,
    con: 16,
    int: 6,
    wis: 9,
    cha: 7,
    inventory: [{ itemId: 'boss_trophy', quantity: 1 }],
    lootTable: [
      { itemId: 'gotham_shock_gauntlets', dropChance: 35, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'gotham_trauma_kit', dropChance: 65, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'potion_strength', dropChance: 50, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'BERSERK',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'A hulking Arkham Intensive Treatment escapee surging with unstable Titan serum.',
    equipment: { mainHand: 'warhammer' },
    knownAbilities: ['heavy_blow', 'power_strike'],
    resistances: ['bludgeoning', 'poison'],
    weaknesses: ['lightning', 'cold'],
    factions: ['ARKHAM_TITAN', 'HORDE'],
  }),
};

export const MARIO_MOBS: Record<string, Agent> = {
  mob_goblin_scavenger: makeMob({
    id: 'mob_goblin_scavenger',
    name: 'Goomba Scout',
    classLabel: 'Foot Soldier',
    level: 1,
    icon: 'goomba.png',
    locationId: 'crossroads',
    gold: 15,
    power: 10,
    hp: 14,
    mana: 0,
    stamina: 8,
    ac: 11,
    xp: 45,
    str: 9,
    dex: 11,
    con: 10,
    int: 7,
    wis: 8,
    cha: 7,
    inventory: [{ itemId: 'goblin_ear', quantity: 1 }],
    lootTable: [
      { itemId: 'goblin_ear', dropChance: 95, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'mario_super_mushroom', dropChance: 40, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AMBUSH',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 25,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Grumpy mushroom scouts marching single-file along Toad Town roads to headbonk unwary travelers.',
    knownAbilities: ['lunge'],
    weaknesses: ['fire'],
    factions: ['KOOPA_TROOP', 'HORDE'],
  }),
  mob_wolf: makeMob({
    id: 'mob_wolf',
    name: 'Green Koopa Troopa',
    classLabel: 'Shell Trooper',
    level: 1,
    icon: 'koopa.png',
    locationId: 'whispering_woods',
    gold: 18,
    power: 13,
    hp: 17,
    mana: 0,
    stamina: 10,
    ac: 13,
    xp: 54,
    str: 11,
    dex: 12,
    con: 12,
    int: 8,
    wis: 9,
    cha: 8,
    inventory: [{ itemId: 'wolf_pelt', quantity: 1 }],
    lootTable: [
      { itemId: 'wolf_pelt', dropChance: 90, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'wooden_shield', dropChance: 25, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'TERRITORIAL',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 15,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'Armored turtle soldiers who tuck into their green shells and ricochet down narrow forest paths.',
    equipment: { offHand: 'wooden_shield' },
    knownAbilities: ['lunge', 'shield_bash'],
    resistances: ['slashing'],
    weaknesses: ['fire', 'bludgeoning'],
    factions: ['KOOPA_TROOP'],
  }),
  mob_bandit_cutthroat: makeMob({
    id: 'mob_bandit_cutthroat',
    name: 'Shy Guy Bandit',
    classLabel: 'Masked Raider',
    level: 2,
    icon: 'bowser.png',
    locationId: 'crossroads',
    gold: 26,
    power: 16,
    hp: 20,
    mana: 0,
    stamina: 10,
    ac: 12,
    xp: 66,
    str: 10,
    dex: 14,
    con: 11,
    int: 10,
    wis: 10,
    cha: 10,
    inventory: [{ itemId: 'bandit_insignia', quantity: 1 }],
    lootTable: [
      { itemId: 'bandit_insignia', dropChance: 85, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'mario_super_leaf', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'potion_heal_minor', dropChance: 50, minQuantity: 1, maxQuantity: 2 },
    ],
    aggression: 'AMBUSH',
    combatTactic: 'DEBUFFER',
    fleeThresholdPct: 20,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Mischievous red-robed bandits snatching coin pouches and Yoshi fruit crates across the kingdom.',
    equipment: { mainHand: 'dagger', body: 'leather_armor' },
    knownAbilities: ['quick_slash', 'dirty_strike'],
    factions: ['BANDITS'],
  }),
  mob_orc_raider: makeMob({
    id: 'mob_orc_raider',
    name: 'Hammer Bro Veteran',
    classLabel: 'Mallet Elite',
    level: 3,
    icon: 'koopa.png',
    locationId: 'highpass',
    gold: 38,
    power: 25,
    hp: 29,
    mana: 0,
    stamina: 13,
    ac: 14,
    xp: 90,
    str: 15,
    dex: 12,
    con: 13,
    int: 9,
    wis: 10,
    cha: 8,
    inventory: [{ itemId: 'orc_tusk', quantity: 1 }],
    lootTable: [
      { itemId: 'orc_tusk', dropChance: 95, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'warhammer', dropChance: 28, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'mario_super_mushroom', dropChance: 40, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'BERSERK',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'Helmeted Koopa champions who leap onto brick bridges and hurl arcs of heavy iron hammers.',
    equipment: { mainHand: 'warhammer', body: 'leather_armor' },
    knownAbilities: ['heavy_blow', 'power_strike'],
    resistances: ['bludgeoning'],
    weaknesses: ['fire'],
    factions: ['HAMMER_BROS', 'HORDE'],
  }),
  mob_specter: makeMob({
    id: 'mob_specter',
    name: 'Haunted Mansion Boo',
    classLabel: 'Shy Phantom',
    level: 3,
    icon: 'boo.png',
    locationId: 'silverlake',
    gold: 24,
    power: 23,
    hp: 23,
    mana: 22,
    stamina: 8,
    ac: 13,
    xp: 84,
    str: 8,
    dex: 14,
    con: 10,
    int: 13,
    wis: 12,
    cha: 13,
    inventory: [{ itemId: 'ectoplasm_residue', quantity: 1 }],
    lootTable: [
      { itemId: 'ectoplasm_residue', dropChance: 90, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'mario_star_bit', dropChance: 50, minQuantity: 1, maxQuantity: 2 },
    ],
    aggression: 'AGGRESSIVE',
    combatTactic: 'SPELLCASTER',
    fleeThresholdPct: 10,
    preferWeakestTarget: false,
    preferSpellcasting: true,
    loreNotes: 'Cackling round ghosts that hide their faces when stared down, then pounce the instant you turn away!',
    knownSpells: [SPELLS.RAY_OF_FROST, SPELLS.MAGIC_MISSILE],
    resistances: ['cold', 'necrotic'],
    weaknesses: ['radiant', 'fire'],
    factions: ['BOO_MANSION', 'UNDEAD'],
  }),
  mob_cavern_crawler: makeMob({
    id: 'mob_cavern_crawler',
    name: 'Fire Piranha Plant',
    classLabel: 'Warp-Pipe Flora',
    level: 3,
    icon: 'bowser.png',
    locationId: 'obsidian_gate',
    gold: 22,
    power: 25,
    hp: 27,
    mana: 18,
    stamina: 10,
    ac: 13,
    xp: 88,
    str: 12,
    dex: 11,
    con: 13,
    int: 11,
    wis: 10,
    cha: 6,
    inventory: [{ itemId: 'mario_fire_flower', quantity: 1 }],
    lootTable: [
      { itemId: 'mario_fire_flower', dropChance: 55, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'red_herb', dropChance: 80, minQuantity: 1, maxQuantity: 2 },
    ],
    aggression: 'TERRITORIAL',
    combatTactic: 'SPELLCASTER',
    fleeThresholdPct: 0,
    preferWeakestTarget: true,
    preferSpellcasting: true,
    loreNotes: 'Snap-jawed spotted plants springing from emerald warp pipes to spit blazing fireballs!',
    knownSpells: [SPELLS.FIRE_BOLT],
    knownAbilities: ['bite'],
    resistances: ['fire'],
    weaknesses: ['cold'],
    factions: ['KOOPA_TROOP'],
  }),
  mob_mario_bobomb: makeMob({
    id: 'mob_mario_bobomb',
    name: 'Rogue Bob-omb',
    classLabel: 'Wind-Up Sapper',
    level: 2,
    icon: 'bowser.png',
    locationId: 'miners_path',
    gold: 24,
    power: 19,
    hp: 18,
    mana: 0,
    stamina: 11,
    ac: 12,
    xp: 70,
    str: 12,
    dex: 13,
    con: 11,
    int: 7,
    wis: 8,
    cha: 8,
    inventory: [{ itemId: 'mario_pow_block', quantity: 1 }],
    lootTable: [
      { itemId: 'mario_pow_block', dropChance: 32, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'alchemist_fire', dropChance: 55, minQuantity: 1, maxQuantity: 2 },
    ],
    aggression: 'BERSERK',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 0,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Sizzling brass-keyed walking bombs that sprint straight at heroes once their spark ignites!',
    knownAbilities: ['lunge', 'heavy_blow'],
    resistances: ['fire'],
    weaknesses: ['cold', 'lightning'],
    factions: ['BOBOMB_SQUAD', 'HORDE'],
  }),
  mob_mario_spiny: makeMob({
    id: 'mob_mario_spiny',
    name: 'Spiny Shell Charger',
    classLabel: 'Spiked Beetle',
    level: 2,
    icon: 'koopa.png',
    locationId: 'farm_fields',
    gold: 22,
    power: 18,
    hp: 22,
    mana: 0,
    stamina: 10,
    ac: 14,
    xp: 72,
    str: 12,
    dex: 11,
    con: 13,
    int: 6,
    wis: 9,
    cha: 6,
    inventory: [{ itemId: 'iron_ingot', quantity: 1 }],
    lootTable: [
      { itemId: 'iron_ingot', dropChance: 65, minQuantity: 1, maxQuantity: 2 },
      { itemId: 'mario_blue_shell', dropChance: 15, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'TERRITORIAL',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'Crimson-spiked beetles dropped by Lakitu clouds—never stomp them barefoot; blast them with Fire Flowers!',
    knownAbilities: ['lunge', 'bite'],
    resistances: ['piercing', 'bludgeoning'],
    weaknesses: ['fire', 'cold'],
    factions: ['KOOPA_TROOP'],
  }),
  mob_mario_dry_bones: makeMob({
    id: 'mob_mario_dry_bones',
    name: 'Fortress Dry Bones',
    classLabel: 'Skeletal Koopa',
    level: 3,
    icon: 'koopa.png',
    locationId: 'obsidian_gate',
    gold: 30,
    power: 24,
    hp: 26,
    mana: 8,
    stamina: 12,
    ac: 14,
    xp: 88,
    str: 13,
    dex: 13,
    con: 12,
    int: 9,
    wis: 10,
    cha: 7,
    inventory: [{ itemId: 'mario_pow_block', quantity: 1 }],
    lootTable: [
      { itemId: 'mario_pow_block', dropChance: 35, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'mario_1up_mushroom', dropChance: 18, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AGGRESSIVE',
    combatTactic: 'EXECUTIONER',
    fleeThresholdPct: 0,
    preferWeakestTarget: true,
    preferSpellcasting: false,
    loreNotes: 'Rattling undead Koopa guards patrolling lava castles that snap back together unless crushed by heavy blows.',
    knownAbilities: ['quick_slash', 'dirty_strike'],
    resistances: ['fire', 'poison'],
    weaknesses: ['bludgeoning', 'radiant'],
    factions: ['BOO_MANSION', 'HORDE'],
  }),
  mob_mario_magikoopa: makeMob({
    id: 'mob_mario_magikoopa',
    name: "Kamek's Magikoopa",
    classLabel: 'Koopa Sorcerer',
    level: 4,
    icon: 'kamek.png',
    locationId: 'obsidian_gate',
    gold: 50,
    power: 32,
    hp: 30,
    mana: 32,
    stamina: 10,
    ac: 14,
    xp: 120,
    str: 9,
    dex: 13,
    con: 11,
    int: 16,
    wis: 14,
    cha: 12,
    inventory: [{ itemId: 'mario_star_bit', quantity: 2 }],
    lootTable: [
      { itemId: 'mario_star_bit', dropChance: 80, minQuantity: 1, maxQuantity: 3 },
      { itemId: 'mario_ice_flower', dropChance: 45, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'potion_mana_greater', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'AGGRESSIVE',
    combatTactic: 'SPELLCASTER',
    fleeThresholdPct: 10,
    preferWeakestTarget: false,
    preferSpellcasting: true,
    loreNotes: 'Broom-riding blue-robed wizards who fire geometric spell bolts that transform bricks into monsters!',
    knownSpells: [SPELLS.MAGIC_MISSILE, SPELLS.RAY_OF_FROST, SPELLS.FIRE_BOLT],
    resistances: ['cold'],
    weaknesses: ['slashing', 'radiant'],
    factions: ['MAGIKOOPA_COVEN'],
  }),
  mob_mario_chain_chomp: makeMob({
    id: 'mob_mario_chain_chomp',
    name: 'Unchained Chain Chomp',
    classLabel: 'Iron Hound',
    level: 4,
    icon: 'bowser.png',
    locationId: 'highpass',
    gold: 46,
    power: 34,
    hp: 36,
    mana: 0,
    stamina: 15,
    ac: 15,
    xp: 125,
    str: 16,
    dex: 12,
    con: 15,
    int: 5,
    wis: 9,
    cha: 6,
    inventory: [{ itemId: 'iron_ingot', quantity: 2 }],
    lootTable: [
      { itemId: 'iron_ingot', dropChance: 85, minQuantity: 2, maxQuantity: 3 },
      { itemId: 'mario_blue_shell', dropChance: 28, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'mario_super_mushroom', dropChance: 55, minQuantity: 1, maxQuantity: 2 },
    ],
    aggression: 'BERSERK',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'A ferocious snapping iron sphere that snapped free from its post and lunges with thunderous jaws!',
    knownAbilities: ['bite', 'heavy_blow', 'lunge'],
    resistances: ['slashing', 'fire'],
    weaknesses: ['lightning', 'bludgeoning'],
    factions: ['KOOPA_TROOP', 'HORDE'],
  }),
  mob_mario_boom_boom: makeMob({
    id: 'mob_mario_boom_boom',
    name: 'Airship Boom Boom',
    classLabel: 'Fortress Mini-Boss',
    level: 5,
    icon: 'bowser.png',
    locationId: 'obsidian_gate',
    gold: 90,
    power: 43,
    hp: 48,
    mana: 0,
    stamina: 16,
    ac: 14,
    xp: 170,
    str: 17,
    dex: 11,
    con: 16,
    int: 7,
    wis: 9,
    cha: 8,
    inventory: [{ itemId: 'boss_trophy', quantity: 1 }],
    lootTable: [
      { itemId: 'mario_super_star', dropChance: 45, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'mario_1up_mushroom', dropChance: 60, minQuantity: 1, maxQuantity: 1 },
      { itemId: 'iron_greatsword', dropChance: 30, minQuantity: 1, maxQuantity: 1 },
    ],
    aggression: 'BERSERK',
    combatTactic: 'MELEE_RUSH',
    fleeThresholdPct: 0,
    preferWeakestTarget: false,
    preferSpellcasting: false,
    loreNotes: 'Bowser’s spinning fortress bruiser who charges across airship decks swinging massive spiked arms!',
    equipment: { mainHand: 'warhammer' },
    knownAbilities: ['heavy_blow', 'power_strike'],
    resistances: ['bludgeoning'],
    weaknesses: ['fire', 'cold'],
    factions: ['AIRSHIP_BOSS', 'HORDE'],
  }),
};

export const GOTHAM_SPAWN_TABLE: Record<string, string[]> = GOTHAM_SPAWN_TABLE_V2;

export const MARIO_SPAWN_TABLE: Record<string, string[]> = {
  crossroads: ['mob_goblin_scavenger', 'mob_wolf', 'mob_bandit_cutthroat'],
  miners_path: ['mob_mario_bobomb', 'mob_mario_spiny', 'mob_goblin_scavenger'],
  farm_fields: ['mob_mario_spiny', 'mob_bandit_cutthroat', 'mob_goblin_scavenger'],
  whispering_woods: ['mob_wolf', 'mob_cavern_crawler', 'mob_bandit_cutthroat'],
  silverlake: ['mob_specter', 'mob_mario_dry_bones', 'mob_bandit_cutthroat'],
  highpass: ['mob_orc_raider', 'mob_mario_chain_chomp', 'mob_mario_bobomb'],
  obsidian_gate: ['mob_mario_boom_boom', 'mob_mario_magikoopa', 'mob_mario_dry_bones', 'mob_cavern_crawler'],
  ironhold: ['mob_orc_raider', 'mob_mario_bobomb'],
  alerion: ['mob_goblin_scavenger', 'mob_bandit_cutthroat'],
  eldoria: ['mob_wolf', 'mob_mario_spiny'],
};

/**
 * Smart location-keyword fallback for custom imported story pack nodes that aren't in the
 * default node IDs — ensures custom Gotham & Mario locations spawn thematic biome-fit mobs!
 */
export function selectThemedSpawnPoolForNode(
  node: Pick<WorldNode, 'id' | 'name' | 'type' | 'description'>,
  allMobs: Record<string, Agent>
): string[] {
  const mobIds = Object.keys(allMobs);
  if (mobIds.length === 0) return [];

  const text = `${node.id || ''} ${node.name || ''} ${node.description || ''}`.toLowerCase();
  const has = (id: string) => Boolean(allMobs[id]);
  const pickExisting = (candidates: string[]) => candidates.filter(has);

  // Gotham location hints
  if (/arkham|asylum|prison|blackgate|titan|cell/.test(text)) {
    const matched = pickExisting(['mob_gotham_arkham_titan', 'mob_specter', 'mob_cavern_crawler', 'mob_orc_raider']);
    if (matched.length > 0) return matched;
  }
  if (/sewer|tunnel|drain|under|subway|croc/.test(text)) {
    const matched = pickExisting(['mob_cavern_crawler', 'mob_goblin_scavenger', 'mob_orc_raider']);
    if (matched.length > 0) return matched;
  }
  if (/ice|cryo|freeze|dock|harbor|pier|iceberg|lounge/.test(text)) {
    const matched = pickExisting(['mob_gotham_freeze_trooper', 'mob_wolf', 'mob_bandit_cutthroat']);
    if (matched.length > 0) return matched;
  }
  if (/park|garden|botan|greenhouse|ivy/.test(text)) {
    const matched = pickExisting(['mob_gotham_ivy_thrall', 'mob_specter', 'mob_bandit_cutthroat']);
    if (matched.length > 0) return matched;
  }
  if (/roof|tower|clock|owl|cathedral|spire|alley|narrows|gotham/.test(text)) {
    const matched = pickExisting([
      'mob_gotham_talon_assassin',
      'mob_gotham_riddler_bot',
      'mob_gotham_league_shadow',
      'mob_goblin_scavenger',
      'mob_bandit_cutthroat',
    ]);
    if (matched.length > 0) return matched;
  }

  // Super Mario location hints
  if (/bowser|lava|volcan|dark land|fortress|airship|keep/.test(text)) {
    const matched = pickExisting([
      'mob_mario_boom_boom',
      'mob_mario_magikoopa',
      'mob_mario_dry_bones',
      'mob_mario_chain_chomp',
      'mob_orc_raider',
    ]);
    if (matched.length > 0) return matched;
  }
  if (/boo|ghost|haunt|mansion|spook|grave/.test(text)) {
    const matched = pickExisting(['mob_specter', 'mob_mario_dry_bones', 'mob_mario_magikoopa']);
    if (matched.length > 0) return matched;
  }
  if (/pipe|underground|cave|mine|bomb|bob-omb/.test(text)) {
    const matched = pickExisting(['mob_mario_bobomb', 'mob_cavern_crawler', 'mob_mario_spiny']);
    if (matched.length > 0) return matched;
  }
  if (/toad|peach|castle|yoshi|mushroom|hill|meadow|island|plain|grass/.test(text)) {
    const matched = pickExisting([
      'mob_goblin_scavenger',
      'mob_wolf',
      'mob_bandit_cutthroat',
      'mob_mario_spiny',
      'mob_orc_raider',
    ]);
    if (matched.length > 0) return matched;
  }

  // General tier-aware fallback across active pack's full bestiary
  if (node.type === 'CITY' || node.type === 'VILLAGE') {
    const lowTier = mobIds.filter((id) => (allMobs[id]?.level || 1) <= 2);
    if (lowTier.length > 0) return lowTier;
  }
  return mobIds;
}

// ============================================================================
// 5. RANDOM ENCOUNTERS & EVENT DEFINITIONS (GOTHAM + SUPER MARIO)
// ============================================================================

export const GOTHAM_EVENTS: EventDefinition[] = [
  // Bespoke Gotham faction / rogue random encounters (high priority so they fire cleanly!)
  {
    id: 'evt_gotham_arkham_breakout',
    priority: 96,
    title: 'Arkham Titan Rampage',
    description:
      '{{target.name}} bursts through rusted iron gates with a deafening roar, green Venom surging across armored shoulders!',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'ARKHAM_TITAN' },
    ],
    options: [
      { id: 'opt_titan_fight', label: 'Engage Titan', action: ACT_FIGHT },
      { id: 'opt_titan_evade', label: 'Grapnel Away', action: ACT_LEAVE },
      { id: 'opt_titan_scout', label: 'Target Venom Valve (WIS)', action: ACT_SCOUT_WEAKNESS },
      { id: 'opt_titan_ambush', label: 'Drop From Gargoyle (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  {
    id: 'evt_gotham_owls_stalker',
    priority: 94,
    title: 'Court of Owls Ambush',
    description:
      'Twin curved blades glint in the rain as {{target.name}} descends silently from a gothic spire. "The Court has sentenced you."',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'COURT_OF_OWLS' },
    ],
    options: [
      { id: 'opt_owl_fight', label: 'Counter-Strike', action: ACT_FIGHT },
      { id: 'opt_owl_evade', label: 'Vanish Into Fog', action: ACT_LEAVE },
      { id: 'opt_owl_ambush', label: 'Outflank Assassin (DEX)', action: ACT_STEALTH_AMBUSH },
      { id: 'opt_owl_scout', label: 'Read Blade Stance (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_gotham_scarecrow_fog',
    priority: 93,
    title: 'Fear Toxin Ambush',
    description:
      'Amber gas pours out of storm grates as {{target.name}} steps from the haze, whispering nightmares into the dark.',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'FEAR_CULT' },
    ],
    options: [
      { id: 'opt_fear_fight', label: 'Break Through Fog', action: ACT_FIGHT },
      { id: 'opt_fear_evade', label: 'Clear Perimeter', action: ACT_LEAVE },
      { id: 'opt_fear_resist', label: 'Steel Mind (WIS)', action: ACT_SCOUT_WEAKNESS },
      { id: 'opt_fear_intimidate', label: 'Turn Fear Back (STR)', action: ACT_INTIMIDATE_BANDIT },
    ],
  },
  {
    id: 'evt_gotham_riddler_trap',
    priority: 92,
    title: 'Riddler Cipher Terminal',
    description:
      'Neon green question marks flicker across brick walls as {{target.name}} locks onto your transponder. "Riddle me this, detective!"',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'RIDDLER_TECH' },
    ],
    options: [
      { id: 'opt_rid_fight', label: 'Smash Drone', action: ACT_FIGHT },
      { id: 'opt_rid_leave', label: 'Bypass Signal', action: ACT_LEAVE },
      { id: 'opt_rid_hack', label: 'Decode Cipher (+XP)', action: ACT_STUDY },
      { id: 'opt_rid_ambush', label: 'Jam Thrusters (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  {
    id: 'evt_gotham_freeze_heist',
    priority: 91,
    title: 'Cryo Vault Heist',
    description:
      'Frost creeps across the asphalt as {{target.name}} primes a pressurized cryo-cannon outside the vault.',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'CRYO_CREW' },
    ],
    options: [
      { id: 'opt_freeze_fight', label: 'Confront Trooper', action: ACT_FIGHT },
      { id: 'opt_freeze_leave', label: 'Fallback to Cover', action: ACT_LEAVE },
      { id: 'opt_freeze_shatter', label: 'Crack Cryo-Tank (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_freeze_ambush', label: 'Flank Behind Steam (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  {
    id: 'evt_gotham_joker_ambush',
    priority: 90,
    title: 'Joker Street Chaos',
    description:
      'Manic laughter echoes off wet brick as {{target.name}} flips a razor-edged playing card. "Smile! Gotham is ours tonight!"',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'JOKER_GANG' },
    ],
    options: [
      { id: 'opt_joker_fight', label: 'Take Down Goon', action: ACT_FIGHT },
      { id: 'opt_joker_leave', label: 'Slip Up Rooftop', action: ACT_LEAVE },
      { id: 'opt_joker_interrogate', label: 'Interrogate Thug (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_joker_ambush', label: 'Silent Takedown (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  // Refined stock event IDs for Gotham noir tone
  {
    id: 'evt_boss_warlord',
    priority: 100,
    title: 'Gotham Syndicate Mastermind',
    description:
      'Lightning flashes across the rain-drenched rooftop as {{target.name}} turns to face you. "The city belongs to the shadows tonight!"',
    conditions: [{ type: 'AGENT_ROLE', value: 'BOSS' }],
    options: [
      { id: 'opt_boss_fight', label: 'Confront Mastermind', action: ACT_FIGHT },
      { id: 'opt_boss_leave', label: 'Tactical Retreat', action: ACT_LEAVE },
      { id: 'opt_boss_intimidate', label: 'Strike Fear (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_boss_scout', label: 'Detective Scan (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_bandit_ambush',
    priority: 85,
    title: 'Crime Alley Shakedown',
    description:
      '{{target.name}} steps out from beneath a buzzing streetlamp. "Wrong block after midnight—drop the credits!"',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'BANDITS' },
    ],
    options: [
      { id: 'opt_bandit_fight', label: 'Neutralize Thug', action: ACT_FIGHT },
      { id: 'opt_bandit_evade', label: 'Grapnel Up', action: ACT_LEAVE },
      {
        id: 'opt_bandit_intimidate',
        label: 'Interrogate (STR)',
        action: ACT_INTIMIDATE_BANDIT,
        variants: [
          {
            id: 'var_bandit_shakedown',
            label: 'Confiscate Stash',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'fear', op: '>=', value: 35 }],
            action: ACT_BANDIT_SHAKEDOWN,
          },
        ],
      },
      {
        id: 'opt_bandit_pay',
        label: 'Pay Informant (50g)',
        action: ACT_PAY_BANDIT_TRIBUTE,
        variants: [
          {
            id: 'var_bandit_rumors',
            label: 'Press for Street Intel',
            priority: 15,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 0 }],
            action: ACT_LISTEN_SECRETS,
          },
        ],
      },
    ],
  },
  {
    id: 'evt_monster_encounter',
    priority: 80,
    title: 'Midnight Street Ambush',
    description:
      'Sirens wail in the distance as {{target.name}} closes in through the neon rain!',
    conditions: [{ type: 'AGENT_TYPE', value: 'MONSTER' }],
    options: [
      { id: 'opt_mob_fight', label: 'Engage Hostile', action: ACT_FIGHT },
      { id: 'opt_mob_leave', label: 'Drop Smoke & Vanish', action: ACT_LEAVE },
      { id: 'opt_mob_intimidate', label: 'Intimidate (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_mob_ambush', label: 'Silent Takedown (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  {
    id: 'evt_alchemist_shop',
    priority: 75,
    title: 'WayneTech Forensic Lab',
    description:
      'Blue holographic monitors illuminate rows of antidotes and prototype stims. "Need tactical countermeasures synthesized?"',
    conditions: [{ type: 'AGENT_ROLE', value: 'ALCHEMIST' }],
    options: [
      { id: 'opt_alch_brew', label: 'Synthesize Gear', action: ACT_ALCHEMY },
      { id: 'opt_alch_leave', label: 'Exit Lab', action: ACT_LEAVE },
      { id: 'opt_alch_trade', label: 'Requisition Supplies', action: ACT_TRADE },
      { id: 'opt_alch_study', label: 'Analyze Forensics (+XP)', action: ACT_STUDY },
    ],
  },
  {
    id: 'evt_merchant_shop',
    priority: 70,
    title: 'Black-Market Quartermaster',
    description:
      '"Kevlar weave, shock batons, and untraceable WayneTech surplus—keep your voice down and browse."',
    conditions: [{ type: 'AGENT_ROLE', value: 'MERCHANT' }],
    options: [
      { id: 'opt_merch_trade', label: 'Browse Stock', action: ACT_TRADE },
      { id: 'opt_merch_leave', label: 'Slip Back Into Rain', action: ACT_LEAVE },
      {
        id: 'opt_merch_quest',
        label: 'Check Street Leads',
        action: ACT_START_MERCHANT_QUEST,
        variants: [
          {
            id: 'var_merch_patron_gift',
            label: 'Claim Informant Drop',
            priority: 25,
            conditions: [
              { type: 'NPC_VAR', key: 'relation', op: '>=', value: 20 },
              { type: 'NPC_VAR', key: 'patronGiftClaimed', op: '!=', value: true },
            ],
            action: ACT_MERCHANT_PATRON_GIFT,
          },
          {
            id: 'var_merch_amends',
            label: 'Clear Heat (15g)',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '<', value: 0 }],
            action: ACT_MERCHANT_AMENDS,
          },
        ],
      },
      { id: 'opt_merch_steal', label: 'Swipe Contraband (DEX)', action: ACT_PICKPOCKET },
    ],
  },
  {
    id: 'evt_city_market',
    priority: 68,
    title: 'Gotham District Exchange',
    description:
      'Rain streams down art-deco facades while midnight fixers and precinct suppliers operate beneath the elevated rail.',
    conditions: [{ type: 'AGENT_TYPE', value: 'CITY' }],
    options: [
      { id: 'opt_city_trade', label: 'Visit Quartermaster', action: ACT_TRADE },
      { id: 'opt_city_leave', label: 'Patrol Block', action: ACT_LEAVE },
      { id: 'opt_city_rest', label: 'Safe House Rest (+HP/MP)', action: ACT_PRAY },
      { id: 'opt_city_rumors', label: 'Scan Police Band (+XP)', action: ACT_LISTEN_SECRETS },
    ],
  },
  {
    id: 'evt_leader_audience',
    priority: 65,
    title: 'Rooftop Signal Briefing',
    description:
      '"The city is on a knife-edge tonight. Every syndicate crew is moving—can Gotham count on you?"',
    conditions: [{ type: 'AGENT_ROLE', value: 'LEADER' }],
    options: [
      {
        id: 'opt_lead_blessing',
        label: 'Precinct Support',
        action: ACT_PRAY,
        variants: [
          {
            id: 'var_lead_stipend',
            label: 'Claim Tactical Grant',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 25 }],
            action: ACT_ROYAL_STIPEND,
          },
        ],
      },
      { id: 'opt_lead_leave', label: 'Vanish Into Night', action: ACT_LEAVE },
      { id: 'opt_lead_secrets', label: 'Review Casefiles (+XP)', action: ACT_LISTEN_SECRETS },
      { id: 'opt_lead_spar', label: 'Combat Spar', action: ACT_FIGHT },
    ],
  },
  {
    id: 'evt_guard_patrol',
    priority: 60,
    title: 'GCPD Beat Patrol',
    description:
      '{{target.name}} sweeps a flashlight beam down the wet alley. "Hold it! Precinct lockdown is in effect."',
    conditions: [{ type: 'AGENT_ROLE', value: 'GUARD' }],
    options: [
      {
        id: 'opt_guard_persuade',
        label: 'Share Lead (CHA)',
        action: ACT_PERSUADE_GUARD,
        variants: [
          {
            id: 'var_guard_backup',
            label: 'Request Precinct Backup',
            priority: 25,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 25 }],
            action: ACT_GUARD_BACKUP,
          },
          {
            id: 'var_guard_defuse',
            label: 'De-escalate Officer (CHA)',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '<=', value: -10 }],
            action: ACT_GUARD_DEFUSE,
          },
        ],
      },
      { id: 'opt_guard_leave', label: 'Slip Into Shadows', action: ACT_LEAVE },
      {
        id: 'opt_guard_bribe',
        label: 'Tip Informant (20g)',
        action: ACT_BRIBE_GUARD,
        variants: [
          {
            id: 'var_guard_secret_debt',
            label: 'Call In Dispatch Tip',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'bribesTaken', op: '>=', value: 1 }],
            action: ACT_LISTEN_SECRETS,
          },
        ],
      },
      { id: 'opt_guard_fight', label: 'Disarm & Subdue', action: ACT_FIGHT },
    ],
  },
  {
    id: 'evt_facility_temple',
    priority: 55,
    title: 'Hidden Bat-Cache Safe House',
    description:
      'Behind a false cathedral wall hums a concealed WayneTech med-station and utility recharge terminal.',
    conditions: [{ type: 'AGENT_ROLE', value: 'TEMPLE' }],
    options: [
      { id: 'opt_temple_pray', label: 'Use Med-Station (+HP/MP)', action: ACT_PRAY },
      { id: 'opt_temple_leave', label: 'Return to Patrol', action: ACT_LEAVE },
      { id: 'opt_temple_meditate', label: 'Recharge Suit (+5 MP)', action: ACT_MEDITATE },
      { id: 'opt_temple_purify', label: 'Secure District (WIS)', action: ACT_PURIFY_SANCTUM },
    ],
  },
  {
    id: 'evt_facility_mine',
    priority: 55,
    title: 'Industrial Foundry Salvage',
    description: 'High-grade titanium plates and WayneTech scrap gleam inside the abandoned steelworks.',
    conditions: [{ type: 'AGENT_ROLE', value: 'MINE' }],
    options: [
      { id: 'opt_mine_dig', label: 'Salvage Alloy (STR)', action: ACT_MINE },
      { id: 'opt_mine_leave', label: 'Move On', action: ACT_LEAVE },
      { id: 'opt_mine_scout', label: 'Scan Debris (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_facility_farm',
    priority: 55,
    title: 'Robinson Park Conservatory',
    description: 'Rare medicinal specimens and antidote reagents grow beneath shattered glass domes.',
    conditions: [{ type: 'AGENT_ROLE', value: 'FARM' }],
    options: [
      { id: 'opt_farm_harvest', label: 'Collect Samples', action: ACT_HARVEST },
      { id: 'opt_farm_leave', label: 'Leave Untouched', action: ACT_LEAVE },
      { id: 'opt_farm_forage', label: 'Extract Antidotes (WIS)', action: ACT_FORAGE_SUPPLIES },
    ],
  },
  {
    id: 'evt_facility_tower',
    priority: 55,
    title: 'Clocktower Surveillance Hub',
    description:
      'Encrypted Bat-Computer feeds and citywide radar sweeps pulse across the darkened tower loft.',
    conditions: [{ type: 'AGENT_ROLE', value: 'TOWER' }],
    options: [
      { id: 'opt_tower_study', label: 'Decrypt Feeds (+XP)', action: ACT_STUDY },
      { id: 'opt_tower_leave', label: 'Exit Loft', action: ACT_LEAVE },
      { id: 'opt_tower_meditate', label: 'Sync Battery (+5 MP)', action: ACT_MEDITATE },
      { id: 'opt_tower_scout', label: 'Track Rogues (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_default_greeting',
    priority: 1,
    title: 'Rain-Slick Alley Contact',
    description: 'A coat-collared Gotham local pauses beneath the awning, glancing nervously over their shoulder.',
    conditions: [],
    options: [
      { id: 'opt_def_chat', label: 'Question Witness (CHA)', action: ACT_PERSUADE_GUARD },
      { id: 'opt_def_leave', label: 'Step Into Fog', action: ACT_LEAVE },
      { id: 'opt_def_fight', label: 'Confront Suspect', action: ACT_FIGHT },
    ],
  },
];

export const MARIO_EVENTS: EventDefinition[] = [
  // Bespoke Super Mario faction / enemy random encounters
  {
    id: 'evt_mario_boom_boom_arena',
    priority: 96,
    title: 'Airship Fortress Challenge',
    description:
      '{{target.name}} slams both gauntlets onto the timber deck and starts spinning! "Nobody reaches King Bowser on my watch!"',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'AIRSHIP_BOSS' },
    ],
    options: [
      { id: 'opt_boom_fight', label: 'Duel Boom Boom', action: ACT_FIGHT },
      { id: 'opt_boom_leave', label: 'Leap Off Deck', action: ACT_LEAVE },
      { id: 'opt_boom_scout', label: 'Time Spin Window (WIS)', action: ACT_SCOUT_WEAKNESS },
      { id: 'opt_boom_ambush', label: 'Jump-Stomp Strike (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  {
    id: 'evt_mario_magikoopa_hex',
    priority: 94,
    title: "Kamek's Magikoopa Curse",
    description:
      'Geometric sparks swirl around {{target.name}}’s broomstick as glowing blocks begin morphing into monsters!',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'MAGIKOOPA_COVEN' },
    ],
    options: [
      { id: 'opt_magi_fight', label: 'Rush Magikoopa', action: ACT_FIGHT },
      { id: 'opt_magi_leave', label: 'Duck Behind Pipe', action: ACT_LEAVE },
      { id: 'opt_magi_study', label: 'Counterspell Hex (+XP)', action: ACT_STUDY },
      { id: 'opt_magi_ambush', label: 'Bounce Wand Bolt (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  {
    id: 'evt_mario_boo_haunting',
    priority: 93,
    title: 'Boo Mansion Ambush',
    description:
      'Eerie giggling drifts down the hallway as {{target.name}} floats closer—freezing shyly whenever you look straight at it!',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'BOO_MANSION' },
    ],
    options: [
      { id: 'opt_boo_fight', label: 'Flash Starlight & Fight', action: ACT_FIGHT },
      { id: 'opt_boo_leave', label: 'Back Away Facing It', action: ACT_LEAVE },
      { id: 'opt_boo_stare', label: 'Hold Steady Gaze (WIS)', action: ACT_SCOUT_WEAKNESS },
      { id: 'opt_boo_intimidate', label: 'Ground-Pound Floor (STR)', action: ACT_INTIMIDATE_BANDIT },
    ],
  },
  {
    id: 'evt_mario_bobomb_fuse',
    priority: 92,
    title: 'Lit Bob-omb Stampede',
    description:
      'Sparks hiss loudly as {{target.name}} winds up its brass key and charges straight toward your boots!',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'BOBOMB_SQUAD' },
    ],
    options: [
      { id: 'opt_bob_fight', label: 'Stomp & Battle', action: ACT_FIGHT },
      { id: 'opt_bob_leave', label: 'Vault to High Ground', action: ACT_LEAVE },
      { id: 'opt_bob_kick', label: 'Kick Back Fast (DEX)', action: ACT_STEALTH_AMBUSH },
      { id: 'opt_bob_smash', label: 'Hammer Launch (STR)', action: ACT_INTIMIDATE_BANDIT },
    ],
  },
  {
    id: 'evt_mario_hammer_bridge',
    priority: 91,
    title: 'Hammer Bro Bridge Blockade',
    description:
      'A whistling arc of iron hammers rains over the brick bridge as {{target.name}} guards the warp-pipe crossing!',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'HAMMER_BROS' },
    ],
    options: [
      { id: 'opt_hb_fight', label: 'Storm the Bridge', action: ACT_FIGHT },
      { id: 'opt_hb_leave', label: 'Drop Under Bricks', action: ACT_LEAVE },
      { id: 'opt_hb_dodge', label: 'Weave Under Arc (DEX)', action: ACT_STEALTH_AMBUSH },
      { id: 'opt_hb_bump', label: 'Bump Brick Below (STR)', action: ACT_INTIMIDATE_BANDIT },
    ],
  },
  {
    id: 'evt_mario_koopa_patrol',
    priority: 90,
    title: 'Koopa Troop Roadblock',
    description:
      '{{target.name}} marches across the Mushroom Kingdom trail, tucking into its shell to block the warp pipe ahead!',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'KOOPA_TROOP' },
    ],
    options: [
      { id: 'opt_koopa_fight', label: 'Jump & Battle', action: ACT_FIGHT },
      { id: 'opt_koopa_leave', label: 'Spring Past', action: ACT_LEAVE },
      { id: 'opt_koopa_stomp', label: 'Shell-Kick Strike (DEX)', action: ACT_STEALTH_AMBUSH },
      { id: 'opt_koopa_shout', label: 'Power Stomp (STR)', action: ACT_INTIMIDATE_BANDIT },
    ],
  },
  // Refined stock event IDs for Mushroom Kingdom adventure tone
  {
    id: 'evt_boss_warlord',
    priority: 100,
    title: 'King of the Koopas',
    description:
      '"BWAHAHAHA! You made it all the way to my fortress!" {{target.name}} roars above the bubbling lava bridge!',
    conditions: [{ type: 'AGENT_ROLE', value: 'BOSS' }],
    options: [
      { id: 'opt_boss_fight', label: 'Challenge Boss', action: ACT_FIGHT },
      { id: 'opt_boss_leave', label: 'Leap Back', action: ACT_LEAVE },
      { id: 'opt_boss_intimidate', label: 'Heroic Battle Cry (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_boss_scout', label: 'Spot Bridge Axe (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_bandit_ambush',
    priority: 85,
    title: 'Shy Guy Coin Ambush',
    description:
      '{{target.name}} pops out from behind a ? Block! "Hand over your Gold Coins and Power-Ups!"',
    conditions: [
      { type: 'AGENT_TYPE', value: 'MONSTER' },
      { type: 'HAS_FACTION', value: 'BANDITS' },
    ],
    options: [
      { id: 'opt_bandit_fight', label: 'Stomp Raider', action: ACT_FIGHT },
      { id: 'opt_bandit_evade', label: 'Sprint Past', action: ACT_LEAVE },
      {
        id: 'opt_bandit_intimidate',
        label: 'Ground-Pound (STR)',
        action: ACT_INTIMIDATE_BANDIT,
        variants: [
          {
            id: 'var_bandit_shakedown',
            label: 'Reclaim Stolen Coins',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'fear', op: '>=', value: 35 }],
            action: ACT_BANDIT_SHAKEDOWN,
          },
        ],
      },
      {
        id: 'opt_bandit_pay',
        label: 'Toss 50 Coins',
        action: ACT_PAY_BANDIT_TRIBUTE,
        variants: [
          {
            id: 'var_bandit_rumors',
            label: 'Ask About Warp Zones',
            priority: 15,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 0 }],
            action: ACT_LISTEN_SECRETS,
          },
        ],
      },
    ],
  },
  {
    id: 'evt_monster_encounter',
    priority: 80,
    title: 'Wild Kingdom Encounter',
    description:
      '{{target.name}} leaps into the trail ahead, ready to clash in the Mushroom Kingdom!',
    conditions: [{ type: 'AGENT_TYPE', value: 'MONSTER' }],
    options: [
      { id: 'opt_mob_fight', label: 'Jump Into Battle', action: ACT_FIGHT },
      { id: 'opt_mob_leave', label: 'Dash Away', action: ACT_LEAVE },
      { id: 'opt_mob_intimidate', label: 'Hammer Slam (STR)', action: ACT_INTIMIDATE_BANDIT },
      { id: 'opt_mob_ambush', label: 'First-Strike Jump (DEX)', action: ACT_STEALTH_AMBUSH },
    ],
  },
  {
    id: 'evt_alchemist_shop',
    priority: 75,
    title: "Toadette's Power-Up Kitchen",
    description:
      'Sweet steam rises from bubbling syrup pots and mushroom baskets. "Bring any caps or dewdrops to cook fresh power-ups?"',
    conditions: [{ type: 'AGENT_ROLE', value: 'ALCHEMIST' }],
    options: [
      { id: 'opt_alch_brew', label: 'Cook Power-Ups', action: ACT_ALCHEMY },
      { id: 'opt_alch_leave', label: 'Wave Goodbye', action: ACT_LEAVE },
      { id: 'opt_alch_trade', label: 'Trade Ingredients', action: ACT_TRADE },
      { id: 'opt_alch_study', label: 'Read Recipes (+XP)', action: ACT_STUDY },
    ],
  },
  {
    id: 'evt_merchant_shop',
    priority: 70,
    title: 'Toad Town Item Shop',
    description:
      '"Welcome, hero! Stock up on Super Mushrooms, Fire Flowers, POW Blocks, and shiny Koopa Shells!"',
    conditions: [{ type: 'AGENT_ROLE', value: 'MERCHANT' }],
    options: [
      { id: 'opt_merch_trade', label: 'Browse Item Shop', action: ACT_TRADE },
      { id: 'opt_merch_leave', label: 'Keep Exploring', action: ACT_LEAVE },
      {
        id: 'opt_merch_quest',
        label: 'Check Toad Notices',
        action: ACT_START_MERCHANT_QUEST,
        variants: [
          {
            id: 'var_merch_patron_gift',
            label: 'Claim Bonus ? Block',
            priority: 25,
            conditions: [
              { type: 'NPC_VAR', key: 'relation', op: '>=', value: 20 },
              { type: 'NPC_VAR', key: 'patronGiftClaimed', op: '!=', value: true },
            ],
            action: ACT_MERCHANT_PATRON_GIFT,
          },
          {
            id: 'var_merch_amends',
            label: 'Apologize (15 Coins)',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '<', value: 0 }],
            action: ACT_MERCHANT_AMENDS,
          },
        ],
      },
      { id: 'opt_merch_steal', label: 'Sneak Coin (DEX)', action: ACT_PICKPOCKET },
    ],
  },
  {
    id: 'evt_city_market',
    priority: 68,
    title: 'Mushroom Plaza Bazaar',
    description:
      'Cheerful Toads wave red-spotted umbrellas around bustling stalls brimming with power-ups and golden star trinkets.',
    conditions: [{ type: 'AGENT_TYPE', value: 'CITY' }],
    options: [
      { id: 'opt_city_trade', label: 'Visit Toad Shop', action: ACT_TRADE },
      { id: 'opt_city_leave', label: 'Explore Plaza', action: ACT_LEAVE },
      { id: 'opt_city_rest', label: 'Toad House Nap (+HP/MP)', action: ACT_PRAY },
      { id: 'opt_city_rumors', label: 'Chat With Toads (+XP)', action: ACT_LISTEN_SECRETS },
    ],
  },
  {
    id: 'evt_leader_audience',
    priority: 65,
    title: 'Royal Castle Audience',
    description:
      '"Thank goodness you’re here! Bowser’s troops are closing in on the Star Shrines—the whole Mushroom Kingdom is counting on you!"',
    conditions: [{ type: 'AGENT_ROLE', value: 'LEADER' }],
    options: [
      {
        id: 'opt_lead_blessing',
        label: 'Royal Star Blessing',
        action: ACT_PRAY,
        variants: [
          {
            id: 'var_lead_stipend',
            label: 'Claim Royal Coin Chest',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 25 }],
            action: ACT_ROYAL_STIPEND,
          },
        ],
      },
      { id: 'opt_lead_leave', label: 'Salute & Depart', action: ACT_LEAVE },
      { id: 'opt_lead_secrets', label: 'Castle Briefing (+XP)', action: ACT_LISTEN_SECRETS },
      { id: 'opt_lead_spar', label: 'Friendly Spar', action: ACT_FIGHT },
    ],
  },
  {
    id: 'evt_guard_patrol',
    priority: 60,
    title: 'Royal Toad Guard',
    description:
      '{{target.name}} adjusts a shiny spear beside the castle drawbridge. "Halt! Watching out for Koopas today!"',
    conditions: [{ type: 'AGENT_ROLE', value: 'GUARD' }],
    options: [
      {
        id: 'opt_guard_persuade',
        label: 'Cheer & Chat (CHA)',
        action: ACT_PERSUADE_GUARD,
        variants: [
          {
            id: 'var_guard_backup',
            label: 'Request Toad Escort',
            priority: 25,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 25 }],
            action: ACT_GUARD_BACKUP,
          },
          {
            id: 'var_guard_defuse',
            label: 'Smooth Things Over (CHA)',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '<=', value: -10 }],
            action: ACT_GUARD_DEFUSE,
          },
        ],
      },
      { id: 'opt_guard_leave', label: 'Hop Along', action: ACT_LEAVE },
      {
        id: 'opt_guard_bribe',
        label: 'Share 20 Coins',
        action: ACT_BRIBE_GUARD,
        variants: [
          {
            id: 'var_guard_secret_debt',
            label: 'Ask For Secret Pipe',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'bribesTaken', op: '>=', value: 1 }],
            action: ACT_LISTEN_SECRETS,
          },
        ],
      },
      { id: 'opt_guard_fight', label: 'Spar With Guard', action: ACT_FIGHT },
    ],
  },
  {
    id: 'evt_facility_temple',
    priority: 55,
    title: 'Golden Heart Block Shrine',
    description:
      'A spinning golden Heart Block chimes overhead, showering soothing starlight that restores HP and Flower Points!',
    conditions: [{ type: 'AGENT_ROLE', value: 'TEMPLE' }],
    options: [
      { id: 'opt_temple_pray', label: 'Hit Heart Block (+HP/MP)', action: ACT_PRAY },
      { id: 'opt_temple_leave', label: 'Keep Jumping', action: ACT_LEAVE },
      { id: 'opt_temple_meditate', label: 'Gather Starlight (+5 MP)', action: ACT_MEDITATE },
      { id: 'opt_temple_purify', label: 'Restore Star Shrine (WIS)', action: ACT_PURIFY_SANCTUM },
    ],
  },
  {
    id: 'evt_facility_mine',
    priority: 55,
    title: 'Golden ? Block Cavern',
    description: 'Glowing brick blocks and gleaming coin veins shimmer along the subterranean pipe wall!',
    conditions: [{ type: 'AGENT_ROLE', value: 'MINE' }],
    options: [
      { id: 'opt_mine_dig', label: 'Smash ? Blocks (STR)', action: ACT_MINE },
      { id: 'opt_mine_leave', label: 'Save Energy', action: ACT_LEAVE },
      { id: 'opt_mine_scout', label: 'Spot Hidden Block (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_facility_farm',
    priority: 55,
    title: 'Yoshi Melon & Toadstool Patch',
    description: 'Ripe Yoshi melons and red-spotted mushrooms sprout across the sunlit meadow.',
    conditions: [{ type: 'AGENT_ROLE', value: 'FARM' }],
    options: [
      { id: 'opt_farm_harvest', label: 'Pick Mushrooms & Fruit', action: ACT_HARVEST },
      { id: 'opt_farm_leave', label: 'Leave Growing', action: ACT_LEAVE },
      { id: 'opt_farm_forage', label: 'Search Rare Shrooms (WIS)', action: ACT_FORAGE_SUPPLIES },
    ],
  },
  {
    id: 'evt_facility_tower',
    priority: 55,
    title: 'Comet Observatory Spire',
    description:
      'Rotating star charts and floating Lumas illuminate the observatory dome above the clouds.',
    conditions: [{ type: 'AGENT_ROLE', value: 'TOWER' }],
    options: [
      { id: 'opt_tower_study', label: 'Study Star Road (+XP)', action: ACT_STUDY },
      { id: 'opt_tower_leave', label: 'Step Outside', action: ACT_LEAVE },
      { id: 'opt_tower_meditate', label: 'Channel Star Bits (+5 MP)', action: ACT_MEDITATE },
      { id: 'opt_tower_scout', label: 'Spot Secret World (WIS)', action: ACT_SCOUT_WEAKNESS },
    ],
  },
  {
    id: 'evt_default_greeting',
    priority: 1,
    title: 'Mushroom Road Traveler',
    description: 'A friendly Mushroom Kingdom wanderer waves from beside a bright green warp pipe.',
    conditions: [],
    options: [
      { id: 'opt_def_chat', label: 'Say Hello (CHA)', action: ACT_PERSUADE_GUARD },
      { id: 'opt_def_leave', label: 'Wave & Pass', action: ACT_LEAVE },
      { id: 'opt_def_fight', label: 'Friendly Spar', action: ACT_FIGHT },
    ],
  },
];

// ============================================================================
// 6. PURE NON-DESTRUCTIVE OVERLAY HELPERS (STRICTLY FOR 'gotham' & 'mario')
// ============================================================================

export function applyPackItemOverlay(
  mergedItems: Record<string, ItemDefinition>,
  baseItems: Record<string, ItemDefinition>,
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): Record<string, ItemDefinition> {
  if (theme !== 'gotham' && theme !== 'mario') return mergedItems;

  const deletedSet = new Set(deletedIds);
  const overrides = theme === 'gotham' ? GOTHAM_ITEM_OVERRIDES : MARIO_ITEM_OVERRIDES;
  const signatureItems = theme === 'gotham' ? GOTHAM_SIGNATURE_ITEMS : MARIO_SIGNATURE_ITEMS;
  const next: Record<string, ItemDefinition> = clone(mergedItems);

  // Refine untouched Tymeria baseline items without overwriting user-renamed custom items
  Object.entries(overrides).forEach(([id, patch]) => {
    if (deletedSet.has(id)) return;
    const existing = next[id];
    const stockBase = baseItems[id];
    if (existing && stockBase && existing.name === stockBase.name) {
      next[id] = { ...existing, ...clone(patch) };
    }
  });

  // Inject bespoke pack signature items unless explicitly deleted or already customized
  signatureItems.forEach((sig) => {
    if (!deletedSet.has(sig.id) && !next[sig.id]) {
      next[sig.id] = clone(sig);
    }
  });

  return next;
}

export function applyPackHeroClassOverlay(
  mergedClasses: HeroClassPreset[],
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): HeroClassPreset[] {
  if (theme !== 'gotham' && theme !== 'mario') return mergedClasses;

  const deletedSet = new Set(deletedIds);
  const themedList = theme === 'gotham' ? GOTHAM_HERO_CLASSES : MARIO_HERO_CLASSES;
  const themedById = new Map(themedList.map((c) => [c.id, c]));

  return mergedClasses.map((cls) => {
    if (deletedSet.has(cls.id)) return cls;
    const stockName = STOCK_TYMERIA_CLASS_NAMES[cls.id];
    const replacement = themedById.get(cls.id);
    if (replacement && stockName && cls.name === stockName) {
      return clone(replacement);
    }
    return cls;
  });
}

export function applyPackHeroOriginOverlay(
  mergedOrigins: HeroOriginPreset[],
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): HeroOriginPreset[] {
  if (theme !== 'gotham' && theme !== 'mario') return mergedOrigins;

  const deletedSet = new Set(deletedIds);
  const themedList = theme === 'gotham' ? GOTHAM_HERO_ORIGINS : MARIO_HERO_ORIGINS;
  const themedById = new Map(themedList.map((o) => [o.id, o]));

  return mergedOrigins.map((origin) => {
    if (deletedSet.has(origin.id)) return origin;
    const stockName = STOCK_TYMERIA_ORIGIN_NAMES[origin.id];
    const replacement = themedById.get(origin.id);
    if (replacement && stockName && origin.name === stockName) {
      return clone(replacement);
    }
    return origin;
  });
}

export function applyPackCreatorConfigOverlay(
  config: CharacterCreatorConfig,
  theme: PackAssetThemeId
): CharacterCreatorConfig {
  if (theme !== 'gotham' && theme !== 'mario') return config;
  if (!config.defaultName || config.defaultName === 'Valerius') {
    return {
      ...config,
      defaultName: getPackDefaultHeroName(theme),
    };
  }
  return config;
}

export function applyPackMobOverlay(
  mergedMobs: Record<string, Agent>,
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): Record<string, Agent> {
  if (theme !== 'gotham' && theme !== 'mario') return mergedMobs;

  const deletedSet = new Set(deletedIds);
  const packMobs = theme === 'gotham' ? GOTHAM_MOBS : MARIO_MOBS;
  const next: Record<string, Agent> = clone(mergedMobs);

  Object.entries(packMobs).forEach(([id, themedMob]) => {
    if (deletedSet.has(id)) return;
    const existing = next[id];
    if (!existing) {
      // Inject brand-new pack-specific enemy into the Bestiary!
      next[id] = clone(themedMob);
    } else if (STOCK_TYMERIA_MOB_NAMES[id] && existing.name === STOCK_TYMERIA_MOB_NAMES[id]) {
      // Replace untouched Tymeria boilerplate mob with authentic Gotham / Mario mob
      next[id] = clone(themedMob);
    }
  });

  return next;
}

export function applyPackSpawnTableOverlay(
  mergedSpawnTable: Record<string, string[]>,
  theme: PackAssetThemeId,
  deletedMobIds: string[] = []
): Record<string, string[]> {
  if (theme !== 'gotham' && theme !== 'mario') return mergedSpawnTable;

  const deletedSet = new Set(deletedMobIds);
  const packTable = theme === 'gotham' ? GOTHAM_SPAWN_TABLE : MARIO_SPAWN_TABLE;
  const next: Record<string, string[]> = clone(mergedSpawnTable);

  Object.entries(packTable).forEach(([locId, mobIds]) => {
    const existing = next[locId] || [];
    const combined = Array.from(new Set([...existing, ...mobIds])).filter((id) => !deletedSet.has(id));
    next[locId] = combined;
  });

  return next;
}

export function applyPackEventOverlay(
  mergedEvents: EventDefinition[],
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): EventDefinition[] {
  if (theme !== 'gotham' && theme !== 'mario') return mergedEvents;

  const deletedSet = new Set(deletedIds);
  const packEvents =
    theme === 'gotham'
      ? [...GOTHAM_CONSEQUENCE_EVENTS, ...GOTHAM_EVENTS]
      : MARIO_EVENTS;
  const packEventMap = new Map(packEvents.map((e) => [e.id, e]));

  const map = new Map<string, EventDefinition>();
  mergedEvents.forEach((evt) => {
    const themed = packEventMap.get(evt.id);
    const stockTitle = STOCK_TYMERIA_EVENT_TITLES[evt.id];
    if (themed && stockTitle && evt.title === stockTitle && !deletedSet.has(evt.id)) {
      map.set(evt.id, clone(themed));
    } else {
      map.set(evt.id, clone(evt));
    }
  });

  // Inject bespoke Gotham / Mario faction & random encounter events
  packEvents.forEach((evt) => {
    if (!deletedSet.has(evt.id) && !map.has(evt.id)) {
      map.set(evt.id, clone(evt));
    }
  });

  return Array.from(map.values()).sort((a, b) => b.priority - a.priority);
}

// --- PACK-SCOPED WORLD MAP OVERLAYS ---

export const STOCK_TYMERIA_WORLD_NODE_NAMES: Record<string, string> = {
  crossroads: 'The Crossroads',
  oakhaven_town: 'Oakhaven Market Town',
  millbrook_town: 'Millbrook River Town',
  highhaven_city: 'Highhaven Crown City',
  miners_path: "Miner's Path",
  ironhold: 'Ironhold Deep Mine & Citadel',
  alerion: 'Sun-Crown Oasis of Alerion',
  farm_fields: 'Sunscorched Outpost',
  whispering_woods: 'Whispering Woods',
  eldoria: 'Silver-Spire City of Eldoria',
  silverlake: 'Black Mire & Silverlake Ruins',
  highpass: 'Frostwind Tundra Pass',
  obsidian_gate: 'The Obsidian Cavern Gate',
};

export type WorldNodeOverlayPatch = Pick<
  WorldNode,
  'name' | 'type' | 'description' | 'x' | 'y' | 'neighbors' | 'environmentTheme' | 'controllingFaction'
> & {
  isUnderSiege?: boolean;
};

export const GOTHAM_WORLD_NODE_OVERRIDES: Record<string, WorldNodeOverlayPatch> =
  GOTHAM_WORLD_NODE_OVERRIDES_V2;

export const MARIO_WORLD_NODE_OVERRIDES: Record<string, WorldNodeOverlayPatch> = {
  crossroads: {
    name: 'Toad Town Plaza',
    type: 'LANDMARK',
    description:
      'Cheerful cobblestone square lined with mushroom-cap cottages, item stalls, and warp pipe junctions at the heart of the Mushroom Kingdom.',
    x: 49,
    y: 49,
    neighbors: ['highhaven_city', 'miners_path', 'oakhaven_town', 'millbrook_town', 'eldoria'],
    environmentTheme: 'town',
    controllingFaction: 'MUSHROOM_KINGDOM',
  },
  highhaven_city: {
    name: "Peach's Royal Castle",
    type: 'CITY',
    description:
      'Sunlit pink-and-white spire fortress ringed by a sparkling moat, stained-glass balconies, and the Toad Royal Guard.',
    x: 50,
    y: 23,
    neighbors: ['miners_path', 'crossroads', 'eldoria'],
    environmentTheme: 'castle',
    controllingFaction: 'MUSHROOM_KINGDOM',
  },
  highpass: {
    name: 'Shiver Snowfield',
    type: 'DUNGEON',
    description:
      'Glittering alpine glaciers and a cozy timber lodge high in the northern sea, prowled by Spiny patrols and frosty gusts.',
    x: 26,
    y: 12,
    neighbors: ['ironhold'],
    environmentTheme: 'tundra',
    controllingFaction: 'STAR_COUNCIL',
  },
  ironhold: {
    name: 'Frostpine Village',
    type: 'CITY',
    description:
      'A crisp evergreen island hamlet guarding the timber footbridge down to the Mushroom Kingdom’s emerald hills.',
    x: 16,
    y: 27,
    neighbors: ['highpass', 'miners_path', 'oakhaven_town'],
    environmentTheme: 'mountain',
    controllingFaction: 'TOAD_BRIGADE',
  },
  miners_path: {
    name: 'Giant Mushroom Grove',
    type: 'LANDMARK',
    description:
      'Checkered emerald hills crowned by colossal red-and-white spotted toadstools, bouncing Koopas, and hidden coin blocks.',
    x: 31,
    y: 38,
    neighbors: ['ironhold', 'highhaven_city', 'crossroads', 'oakhaven_town'],
    environmentTheme: 'forest',
    controllingFaction: 'TOAD_BRIGADE',
  },
  oakhaven_town: {
    name: 'Acorn Plains Village',
    type: 'VILLAGE',
    description:
      'Sunny western hillside cottages along winding sandy paths where Toad travelers trade Super Mushrooms and Fire Flowers.',
    x: 21,
    y: 54,
    neighbors: ['ironhold', 'miners_path', 'crossroads', 'millbrook_town', 'silverlake'],
    environmentTheme: 'town',
    controllingFaction: 'MUSHROOM_KINGDOM',
  },
  millbrook_town: {
    name: 'Warp Pipe Landing',
    type: 'VILLAGE',
    description:
      'Southern coastal cavern and mushroom quay where ferry skiffs and warp tunnels connect the mainland to Boo Woods and Dry Dry sands.',
    x: 42,
    y: 63,
    neighbors: ['crossroads', 'oakhaven_town', 'silverlake', 'farm_fields'],
    environmentTheme: 'town',
    controllingFaction: 'TOAD_BRIGADE',
  },
  silverlake: {
    name: 'Boo Woods & Ghost House',
    type: 'LANDMARK',
    description:
      'Twilight-violet island of twisted haunted oaks and a creaking lantern-lit Ghost House ruled by mischievous Boos.',
    x: 22,
    y: 78,
    neighbors: ['oakhaven_town', 'millbrook_town', 'farm_fields'],
    environmentTheme: 'swamp',
    controllingFaction: 'BOO_LEGION',
  },
  eldoria: {
    name: 'Starlight Harbor',
    type: 'CITY',
    description:
      'Azure sea crossing and eastern sky-ship anchorage linking Peach’s Castle to Yoshi’s waterfalls and Bowser’s volcanic dark lands.',
    x: 68,
    y: 36,
    neighbors: ['highhaven_city', 'crossroads', 'obsidian_gate', 'whispering_woods'],
    environmentTheme: 'castle',
    controllingFaction: 'STAR_COUNCIL',
  },
  obsidian_gate: {
    name: "Bowser's Lava Fortress",
    type: 'DUNGEON',
    description:
      'A jagged obsidian caldera of bubbling magma rivers and iron battlements where King Bowser commands the Koopa Troop.',
    x: 78,
    y: 19,
    neighbors: ['eldoria'],
    environmentTheme: 'dungeon',
    controllingFaction: 'KOOPA_TROOP',
    isUnderSiege: true,
  },
  whispering_woods: {
    name: "Yoshi's Tropical Island",
    type: 'DUNGEON',
    description:
      'Sun-drenched palm jungle of cascading turquoise waterfalls, tropical fruit groves, and a wooden bridge south to the desert.',
    x: 80,
    y: 48,
    neighbors: ['eldoria', 'alerion'],
    environmentTheme: 'forest',
    controllingFaction: 'YOSHI_CLAN',
  },
  farm_fields: {
    name: 'Shifting Sand Ruins',
    type: 'VILLAGE',
    description:
      'Sun-baked stone archways and secret desert tunnels on the western dunes where Pokeys and Shy Guy bandits hunt buried treasure.',
    x: 56,
    y: 82,
    neighbors: ['millbrook_town', 'silverlake', 'alerion'],
    environmentTheme: 'desert',
    controllingFaction: 'TOAD_BRIGADE',
  },
  alerion: {
    name: 'Dry Dry Desert Oasis',
    type: 'CITY',
    description:
      'Sparkling palm-ringed oasis and golden sandstone temples on the southeastern desert isle, rich with Star Coins and desert merchants.',
    x: 80,
    y: 76,
    neighbors: ['farm_fields', 'whispering_woods'],
    environmentTheme: 'desert',
    controllingFaction: 'MUSHROOM_KINGDOM',
  },
};

export const GOTHAM_COMPACT_NODE_LABELS: Record<string, string> =
  GOTHAM_COMPACT_NODE_LABELS_V2;

export const MARIO_COMPACT_NODE_LABELS: Record<string, string> = {
  crossroads: 'Toad Town',
  highhaven_city: "Peach's Castle",
  highpass: 'Shiver Peaks',
  ironhold: 'Frostpine',
  miners_path: 'Shroom Grove',
  oakhaven_town: 'Acorn Village',
  millbrook_town: 'Pipe Landing',
  silverlake: 'Boo Woods',
  eldoria: 'Starlight Cove',
  obsidian_gate: "Bowser's Keep",
  whispering_woods: "Yoshi's Island",
  farm_fields: 'Sand Ruins',
  alerion: 'Dry Dry Oasis',
};

export function getPackMapTitle(theme: PackAssetThemeId): string {
  if (theme === 'gotham') return 'Gotham City Tactical Map';
  if (theme === 'mario') return 'Mushroom Kingdom Overworld';
  return 'World Map';
}

/**
 * Applies Gotham or Super Mario world map geography (names, descriptions, landmark-aligned coordinates,
 * environment themes, factions, and bridge/island road graphs) non-destructively onto untouched stock nodes.
 * Leaves Chronicles of Tymeria ('default') and any user-renamed/custom locations untouched.
 */
export function applyPackWorldNodeOverlay(
  mergedNodes: Record<string, WorldNode>,
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): Record<string, WorldNode> {
  if (theme !== 'gotham' && theme !== 'mario') return mergedNodes;

  const deletedSet = new Set(deletedIds);
  const overrides = theme === 'gotham' ? GOTHAM_WORLD_NODE_OVERRIDES_V2 : MARIO_WORLD_NODE_OVERRIDES;
  const next: Record<string, WorldNode> = clone(mergedNodes);

  // For Gotham, trim untouched Tymeria peripheral districts so Gotham stays a tight,
  // deeply populated 6-district city while keeping any custom or user-renamed nodes intact.
  if (theme === 'gotham') {
    const activeSet = new Set(GOTHAM_ACTIVE_LOCATION_IDS);
    Object.keys(next).forEach((id) => {
      const existing = next[id];
      const stockName = STOCK_TYMERIA_WORLD_NODE_NAMES[id];
      if (!activeSet.has(id) && stockName && existing && existing.name === stockName) {
        delete next[id];
      }
    });
  }

  Object.entries(overrides).forEach(([id, patch]) => {
    if (deletedSet.has(id)) return;
    const existing = next[id];
    const stockName = STOCK_TYMERIA_WORLD_NODE_NAMES[id];
    if (!existing || !stockName || existing.name !== stockName) return;

    // Keep any links to user-added custom nodes while updating stock-to-stock road topology
    const customNeighbors = (existing.neighbors || []).filter(
      (nId) => Boolean(next[nId]) && !STOCK_TYMERIA_WORLD_NODE_NAMES[nId]
    );
    const themedNeighbors = patch.neighbors.filter((nId) => Boolean(next[nId]) && !deletedSet.has(nId));
    const combinedNeighbors = Array.from(new Set([...themedNeighbors, ...customNeighbors]));

    const patchStability = 'stability' in patch ? (patch as { stability?: number }).stability : undefined;
    next[id] = {
      ...existing,
      name: patch.name,
      type: patch.type,
      description: patch.description,
      x: patch.x,
      y: patch.y,
      neighbors: combinedNeighbors,
      environmentTheme: patch.environmentTheme,
      controllingFaction: patch.controllingFaction,
      ...(patchStability !== undefined ? { stability: patchStability } : {}),
      ...(patch.isUnderSiege !== undefined ? { isUnderSiege: patch.isUnderSiege } : {}),
    };
  });

  // Final pass: strip any dangling neighbor references to pruned districts
  Object.values(next).forEach((node) => {
    node.neighbors = (node.neighbors || []).filter((nId) => Boolean(next[nId]));
  });

  return next;
}

// ============================================================================
// PACK-SCOPED UNIFIED CUTSCENES (GOTHAM CITY & SUPER MARIO)
// ============================================================================

export const STOCK_TYMERIA_NARRATIVE_TITLES: Record<string, string> = {
  nar_crossroads_prelude: 'Lanterns at the Crossroads',
  nar_whispering_woods_arrival: 'Where the Pines Remember',
  nar_missing_wife_epilogue: 'Dawn on Harlan’s Homestead',
  nar_writing_amber_ledger: 'Ledger of the Amber Roads',
  nar_writing_obsidian_notes: 'Field Notes on the Obsidian Rift',
  nar_director_storm_overture: 'Storm Over the Crossroads',
};

export const GOTHAM_NARRATIVES: Record<string, NarrativeScene> = {
  nar_crossroads_prelude: {
    id: 'nar_crossroads_prelude',
    title: 'Signal Over Midtown Plaza',
    subtitle: 'Act I · Gotham Midnight Briefing',
    kind: 'CUTSCENE',
    author: 'GCPD Case Files',
    eraLabel: 'Rainy Night · 01:14 AM',
    icon: 'gordon.png',
    backgroundImage: 'city',
    summary: 'The Bat-Signal cuts through Gotham fog as Commissioner Gordon meets the Dark Knight above Midtown.',
    trigger: { type: 'MANUAL', once: false },
    beats: [
      {
        id: 'gotham_b1_1',
        heading: 'The Signal Breaks the Clouds',
        speaker: 'Narrator',
        backgroundImage: 'city',
        backgroundTransition: 'ZOOM_IN',
        screenShake: 'NONE',
        overlayTint: 'NOIR',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.4,
        textDurationSec: 0.65,
        actors: [
          {
            id: 'g_b1_batman',
            label: 'Dark Knight',
            imageUrl: 'batman.png',
            x: 26,
            y: 54,
            scale: 1.08,
            zIndex: 4,
            enterAnimation: 'SLIDE_DOWN',
            enterDelaySec: 0.2,
            enterDurationSec: 0.65,
            idleMotion: 'BREATHE',
          },
          {
            id: 'g_b1_signal',
            label: 'Gotham Skyline',
            imageUrl: 'gotham_skyline.png',
            x: 78,
            y: 44,
            scale: 0.88,
            zIndex: 2,
            enterAnimation: 'FADE_IN',
            enterDelaySec: 0.5,
            enterDurationSec: 0.75,
            idleMotion: 'FLOAT',
          },
        ],
        body: 'Acid rain sheets across the gargoyles of Midtown Plaza. Above GCPD headquarters, a jagged silhouette burns into the storm clouds—calling Gotham’s vigilante back to the rooftops.',
        caption: 'Midtown Rooftop · Gotham City',
      },
      {
        id: 'gotham_b1_2',
        heading: 'Three Syndicates on the Wire',
        speaker: 'Commissioner Gordon',
        backgroundImage: 'town',
        backgroundTransition: 'PAN_RIGHT',
        screenShake: 'NONE',
        overlayTint: 'NOIR',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'TYPEWRITER',
        textDelaySec: 0.5,
        textDurationSec: 2.1,
        actors: [
          {
            id: 'g_b2_batman',
            label: 'Dark Knight',
            imageUrl: 'batman.png',
            x: 24,
            y: 55,
            scale: 1.02,
            zIndex: 3,
            enterAnimation: 'FADE_IN',
            enterDelaySec: 0.1,
            enterDurationSec: 0.45,
            idleMotion: 'BREATHE',
          },
          {
            id: 'g_b2_gordon',
            label: 'Commissioner Gordon',
            imageUrl: 'gordon.png',
            x: 74,
            y: 54,
            scale: 1.06,
            zIndex: 4,
            flipX: true,
            enterAnimation: 'SLIDE_RIGHT',
            enterDelaySec: 0.3,
            enterDurationSec: 0.65,
            idleMotion: 'BREATHE',
          },
        ],
        body: '“Arkham’s perimeter went dark twenty minutes ago. Penguin’s barges are moving arms at West Docks, and Oracle just flagged a chemical shipment bound for Ace Chemicals. You’re up.”',
        caption: 'GCPD Roof · Searchlight',
      },
      {
        id: 'gotham_b1_3',
        heading: 'Oracle’s Tactical Uplink',
        speaker: 'Oracle',
        backgroundImage: 'dungeon',
        backgroundTransition: 'ZOOM_OUT',
        screenShake: 'SUBTLE',
        overlayTint: 'MIST',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.6,
        textDurationSec: 0.6,
        actors: [
          {
            id: 'g_b3_oracle',
            label: 'Oracle',
            imageUrl: 'oracle.png',
            x: 28,
            y: 54,
            scale: 1.04,
            zIndex: 3,
            enterAnimation: 'SLIDE_LEFT',
            enterDelaySec: 0.15,
            enterDurationSec: 0.6,
            idleMotion: 'FLOAT',
          },
          {
            id: 'g_b3_rogue',
            label: 'Syndicate Enforcer',
            imageUrl: 'rogue.png',
            x: 74,
            y: 54,
            scale: 1.02,
            zIndex: 4,
            flipX: true,
            enterAnimation: 'POP_BOUNCE',
            enterDelaySec: 0.45,
            enterDurationSec: 0.6,
            idleMotion: 'PULSE',
          },
        ],
        body: '“I’ve patched city police frequencies into your cowl. Stop the breakout at Arkham Island before the Narrows falls under syndicate lock-down.”',
        caption: 'Clocktower Comms',
      },
    ],
  },
  nar_whispering_woods_arrival: {
    id: 'nar_whispering_woods_arrival',
    title: 'Thorns Over Robinson Park',
    subtitle: 'District Cutscene · Robinson Park',
    kind: 'CUTSCENE',
    author: 'Batcomputer Recon',
    eraLabel: 'Botanical Alert',
    icon: 'oracle.png',
    backgroundImage: 'forest',
    summary: 'Overgrown conservatory vines choke Robinson Park as Poison Ivy’s sentries seal the walkways.',
    trigger: { type: 'ON_LOCATION_ENTER', targetId: 'whispering_woods', once: true },
    beats: [
      {
        id: 'gotham_park_1',
        heading: 'The Glasshouse Awakens',
        speaker: 'Oracle',
        backgroundImage: 'forest',
        backgroundTransition: 'PAN_LEFT',
        screenShake: 'SUBTLE',
        overlayTint: 'MIST',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.35,
        textDurationSec: 0.6,
        actors: [
          {
            id: 'gp_b1_batman',
            label: 'Dark Knight',
            imageUrl: 'batman.png',
            x: 28,
            y: 55,
            scale: 1.04,
            zIndex: 3,
            enterAnimation: 'SLIDE_LEFT',
            enterDelaySec: 0.15,
            enterDurationSec: 0.6,
            idleMotion: 'BREATHE',
          },
          {
            id: 'gp_b1_rogue',
            label: 'Ivy Stalker',
            imageUrl: 'rogue.png',
            x: 76,
            y: 54,
            scale: 1.0,
            zIndex: 4,
            flipX: true,
            enterAnimation: 'SLIDE_UP',
            enterDelaySec: 0.45,
            enterDurationSec: 0.65,
            idleMotion: 'PULSE',
          },
        ],
        body: 'Pollen clouds drift past shattered iron streetlamps. Every bench and archway in Robinson Park is coiled in crimson thorns—air filters engaged.',
        caption: 'Robinson Park Conservatory',
      },
    ],
  },
  nar_director_storm_overture: {
    id: 'nar_director_storm_overture',
    title: 'Blackout at Arkham Gates',
    subtitle: 'Timed Sequence · Gotham Lockdown',
    kind: 'DIRECTOR',
    author: 'Gotham Tactical',
    eraLabel: 'Code Red · 02:00 AM',
    icon: 'arkham.png',
    backgroundImage: 'dungeon',
    summary: 'Lightning cracks over Arkham Island as emergency sirens wail and the Dark Knight drops into the courtyard.',
    trigger: { type: 'MANUAL', once: false },
    autoPlay: true,
    beats: [
      {
        id: 'gotham_storm_1',
        heading: 'Perimeter Breach',
        speaker: 'GCPD Dispatch',
        backgroundImage: 'dungeon',
        backgroundTransition: 'FLASH',
        screenShake: 'HEAVY',
        overlayTint: 'CRIMSON',
        durationSec: 5.5,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.4,
        textDurationSec: 0.65,
        actors: [
          {
            id: 'gs_b1_arkham',
            label: 'Arkham Gates',
            imageUrl: 'arkham.png',
            x: 74,
            y: 50,
            scale: 1.0,
            zIndex: 2,
            enterAnimation: 'ZOOM_IN',
            enterDelaySec: 0.15,
            enterDurationSec: 0.65,
            idleMotion: 'NONE',
          },
          {
            id: 'gs_b1_batman',
            label: 'Dark Knight',
            imageUrl: 'batman.png',
            x: 26,
            y: 55,
            scale: 1.08,
            zIndex: 4,
            enterAnimation: 'SLIDE_DOWN',
            enterDelaySec: 0.55,
            enterDurationSec: 0.6,
            idleMotion: 'BREATHE',
          },
        ],
        body: 'Backup generators fail across the Intensive Treatment wing. Iron gates groan open as searchlights sweep the fog-choked causeway.',
        caption: 'Arkham Island · Lockdown',
      },
      {
        id: 'gotham_storm_2',
        heading: 'No One Walks Out Tonight',
        speaker: 'Dark Knight',
        backgroundImage: 'city',
        backgroundTransition: 'ZOOM_IN',
        screenShake: 'SUBTLE',
        overlayTint: 'NOIR',
        durationSec: 5.5,
        textPosition: 'BOTTOM',
        textAnimation: 'TYPEWRITER',
        textDelaySec: 0.45,
        textDurationSec: 1.9,
        actors: [
          {
            id: 'gs_b2_batman',
            label: 'Dark Knight',
            imageUrl: 'batman.png',
            x: 30,
            y: 55,
            scale: 1.06,
            zIndex: 4,
            enterAnimation: 'SLIDE_LEFT',
            enterDelaySec: 0.15,
            enterDurationSec: 0.55,
            idleMotion: 'BREATHE',
          },
          {
            id: 'gs_b2_gordon',
            label: 'Commissioner Gordon',
            imageUrl: 'gordon.png',
            x: 72,
            y: 55,
            scale: 1.02,
            zIndex: 3,
            flipX: true,
            enterAnimation: 'SLIDE_RIGHT',
            enterDelaySec: 0.45,
            enterDurationSec: 0.6,
            idleMotion: 'BREATHE',
          },
        ],
        body: '“Seal the bridge, Jim. Keep your officers on the mainland perimeter—I’m going inside.”',
        caption: 'Gotham City · Night Watch',
      },
    ],
  },
};

export const MARIO_NARRATIVES: Record<string, NarrativeScene> = {
  nar_crossroads_prelude: {
    id: 'nar_crossroads_prelude',
    title: 'Trouble at Peach’s Castle',
    subtitle: 'World 1 · Mushroom Kingdom Overture',
    kind: 'CUTSCENE',
    author: 'Royal Toad Herald',
    eraLabel: 'Star Festival Morning',
    icon: 'mario.png',
    backgroundImage: 'town',
    summary: 'Bowser’s airship shadows Toad Town as Princess Peach calls on Mario and Yoshi to rescue the Power Stars.',
    trigger: { type: 'MANUAL', once: false },
    beats: [
      {
        id: 'mario_b1_1',
        heading: 'A Sunny Day in Toad Town',
        speaker: 'Princess Peach',
        backgroundImage: 'town',
        backgroundTransition: 'ZOOM_IN',
        screenShake: 'NONE',
        overlayTint: 'AMBER',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.4,
        textDurationSec: 0.6,
        actors: [
          {
            id: 'm_b1_mario',
            label: 'Super Mario',
            imageUrl: 'mario.png',
            x: 26,
            y: 56,
            scale: 1.06,
            zIndex: 4,
            enterAnimation: 'POP_BOUNCE',
            enterDelaySec: 0.15,
            enterDurationSec: 0.65,
            idleMotion: 'FLOAT',
          },
          {
            id: 'm_b1_peach',
            label: 'Princess Peach',
            imageUrl: 'peach.png',
            x: 74,
            y: 54,
            scale: 1.04,
            zIndex: 3,
            flipX: true,
            enterAnimation: 'SLIDE_RIGHT',
            enterDelaySec: 0.4,
            enterDurationSec: 0.65,
            idleMotion: 'BREATHE',
          },
        ],
        body: '“Mario! Thank goodness you made it to Toad Town Square—Bowser’s airships just swept over the castle and scattered the Kingdom’s Power Stars across every world!”',
        caption: 'Toad Town Square',
      },
      {
        id: 'mario_b1_2',
        heading: 'Bowser’s Roar Over the Peaks',
        speaker: 'Bowser',
        backgroundImage: 'dungeon',
        backgroundTransition: 'FLASH',
        screenShake: 'HEAVY',
        overlayTint: 'CRIMSON',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'TYPEWRITER',
        textDelaySec: 0.5,
        textDurationSec: 2.0,
        actors: [
          {
            id: 'm_b2_bowser',
            label: 'King Bowser',
            imageUrl: 'bowser.png',
            x: 72,
            y: 52,
            scale: 1.15,
            zIndex: 4,
            flipX: true,
            enterAnimation: 'ZOOM_IN',
            enterDelaySec: 0.2,
            enterDurationSec: 0.6,
            idleMotion: 'PULSE',
          },
          {
            id: 'm_b2_yoshi',
            label: 'Luigi & Yoshi',
            imageUrl: 'yoshi.png',
            x: 24,
            y: 56,
            scale: 1.0,
            zIndex: 3,
            enterAnimation: 'SLIDE_LEFT',
            enterDelaySec: 0.5,
            enterDurationSec: 0.6,
            idleMotion: 'FLOAT',
          },
        ],
        body: '“GWAHAHAHA! The Power Stars belong to the Koopa Troop now! Try crossing Shiver Peaks and the Lava Fortress if you dare, plumber!”',
        caption: 'Bowser’s Volcano Keep',
      },
      {
        id: 'mario_b1_3',
        heading: 'Here We Go!',
        speaker: 'Super Mario',
        backgroundImage: 'forest',
        backgroundTransition: 'PAN_RIGHT',
        screenShake: 'NONE',
        overlayTint: 'NONE',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.45,
        textDurationSec: 0.55,
        actors: [
          {
            id: 'm_b3_mario',
            label: 'Super Mario',
            imageUrl: 'mario.png',
            x: 34,
            y: 55,
            scale: 1.08,
            zIndex: 4,
            enterAnimation: 'POP_BOUNCE',
            enterDelaySec: 0.15,
            enterDurationSec: 0.6,
            idleMotion: 'FLOAT',
          },
          {
            id: 'm_b3_yoshi',
            label: 'Luigi & Yoshi',
            imageUrl: 'yoshi.png',
            x: 66,
            y: 55,
            scale: 1.04,
            zIndex: 3,
            flipX: true,
            enterAnimation: 'POP_BOUNCE',
            enterDelaySec: 0.35,
            enterDurationSec: 0.6,
            idleMotion: 'FLOAT',
          },
        ],
        body: 'Grab your Super Mushrooms, team up with Toad Brigade scouts, and leap across warp pipes from Yoshi’s Island all the way to Bowser’s Castle!',
        caption: 'Adventure Begins!',
      },
    ],
  },
  nar_whispering_woods_arrival: {
    id: 'nar_whispering_woods_arrival',
    title: 'Welcome to Yoshi’s Tropical Island',
    subtitle: 'Region Cutscene · Yoshi’s Island',
    kind: 'CUTSCENE',
    author: 'Yoshi Clan',
    eraLabel: 'Tropical Shores',
    icon: 'yoshi.png',
    backgroundImage: 'forest',
    summary: 'Turquoise waterfalls sparkle as Yoshi welcomes Mario to the sunlit palm groves.',
    trigger: { type: 'ON_LOCATION_ENTER', targetId: 'whispering_woods', once: true },
    beats: [
      {
        id: 'mario_yoshi_1',
        heading: 'Sunlit Palm Groves',
        speaker: 'Yoshi & Luigi',
        backgroundImage: 'forest',
        backgroundTransition: 'ZOOM_OUT',
        screenShake: 'NONE',
        overlayTint: 'AMBER',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.35,
        textDurationSec: 0.55,
        actors: [
          {
            id: 'my_b1_mario',
            label: 'Super Mario',
            imageUrl: 'mario.png',
            x: 28,
            y: 56,
            scale: 1.04,
            zIndex: 3,
            enterAnimation: 'SLIDE_LEFT',
            enterDelaySec: 0.15,
            enterDurationSec: 0.6,
            idleMotion: 'FLOAT',
          },
          {
            id: 'my_b1_yoshi',
            label: 'Yoshi & Luigi',
            imageUrl: 'yoshi.png',
            x: 72,
            y: 55,
            scale: 1.06,
            zIndex: 4,
            flipX: true,
            enterAnimation: 'POP_BOUNCE',
            enterDelaySec: 0.4,
            enterDurationSec: 0.6,
            idleMotion: 'FLOAT',
          },
        ],
        body: 'Golden melon trees sway above the waterfalls while Shy Guys scatter into the bamboo thickets. Rumor says a hidden Star Coin rests past the southern bridge!',
        caption: 'Yoshi’s Tropical Island',
      },
    ],
  },
  nar_director_storm_overture: {
    id: 'nar_director_storm_overture',
    title: 'Siege of Bowser’s Lava Keep',
    subtitle: 'Timed Sequence · Koopa Fortress Showdown',
    kind: 'DIRECTOR',
    author: 'Mushroom Kingdom Herald',
    eraLabel: 'Final World Preview',
    icon: 'bowser.png',
    backgroundImage: 'dungeon',
    summary: 'Embers rain over the volcanic bridge as Bowser challenges Mario for the Grand Power Star.',
    trigger: { type: 'MANUAL', once: false },
    autoPlay: true,
    beats: [
      {
        id: 'mario_lava_1',
        heading: 'Embers Over the Magma Bridge',
        speaker: 'Bowser',
        backgroundImage: 'dungeon',
        backgroundTransition: 'FLASH',
        screenShake: 'QUAKE',
        overlayTint: 'CRIMSON',
        durationSec: 5.5,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.4,
        textDurationSec: 0.65,
        actors: [
          {
            id: 'ml_b1_mario',
            label: 'Super Mario',
            imageUrl: 'mario.png',
            x: 26,
            y: 56,
            scale: 1.05,
            zIndex: 3,
            enterAnimation: 'SLIDE_LEFT',
            enterDelaySec: 0.2,
            enterDurationSec: 0.6,
            idleMotion: 'BREATHE',
          },
          {
            id: 'ml_b1_bowser',
            label: 'King Bowser',
            imageUrl: 'bowser.png',
            x: 74,
            y: 52,
            scale: 1.16,
            zIndex: 4,
            flipX: true,
            enterAnimation: 'POP_BOUNCE',
            enterDelaySec: 0.55,
            enterDurationSec: 0.65,
            idleMotion: 'PULSE',
          },
        ],
        body: 'Lava geysers erupt beside the drawbridge as King Bowser slams his spiked shell onto the stones, igniting the fortress torches!',
        caption: 'Bowser’s Volcano Keep',
      },
    ],
  },
};

/**
 * Applies Gotham or Super Mario multi-actor cutscenes non-destructively onto untouched stock cutscenes.
 * Keeps Chronicles of Tymeria ('default') and any user-edited/custom cutscenes untouched.
 */
export function applyPackNarrativeOverlay(
  mergedNarratives: NarrativeScene[],
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): NarrativeScene[] {
  if (theme !== 'gotham' && theme !== 'mario') return mergedNarratives;

  const deletedSet = new Set(deletedIds);
  if (theme === 'gotham') {
    const result: NarrativeScene[] = [];
    const seenIds = new Set<string>();

    // Preserve any user-edited or custom narratives while replacing untouched stock Tymeria scenes
    mergedNarratives.forEach((scene) => {
      if (deletedSet.has(scene.id)) return;
      const stockTitle = STOCK_TYMERIA_NARRATIVE_TITLES[scene.id];
      const replacement = GOTHAM_NARRATIVES_EXTENDED[scene.id];
      if (stockTitle && scene.title === stockTitle) {
        if (replacement) {
          result.push(clone(replacement));
          seenIds.add(replacement.id);
        }
        // Otherwise omit untouched Tymeria-only lore/writings so Gotham's cutscene reel stays pure Gotham
      } else {
        result.push(clone(scene));
        seenIds.add(scene.id);
      }
    });

    // Inject all remaining dedicated Gotham multi-beat cinematics
    Object.values(GOTHAM_NARRATIVES_EXTENDED).forEach((scene) => {
      if (!deletedSet.has(scene.id) && !seenIds.has(scene.id)) {
        result.push(clone(scene));
        seenIds.add(scene.id);
      }
    });

    return result;
  }

  const packMap = MARIO_NARRATIVES;
  return mergedNarratives.map((scene) => {
    if (deletedSet.has(scene.id)) return scene;
    const replacement = packMap[scene.id];
    const stockTitle = STOCK_TYMERIA_NARRATIVE_TITLES[scene.id];
    if (!replacement || !stockTitle || scene.title !== stockTitle) {
      return scene;
    }
    return clone(replacement);
  });
}

// ============================================================================
// PACK-SCOPED FACTIONS, NPCS, QUESTS, STORY TREE & ACTIONS (GOTHAM OVERLAYS)
// ============================================================================

export function applyPackFactionOverlay(
  mergedFactions: FactionDefinition[],
  baseFactions: FactionDefinition[],
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): FactionDefinition[] {
  if (theme !== 'gotham') return mergedFactions;
  const deletedSet = new Set(deletedIds);
  const stockById = new Map(baseFactions.map((f) => [f.id, f]));

  const keptCustom = mergedFactions.filter((f) => {
    const stock = stockById.get(f.id);
    return !stock || f.name !== stock.name;
  });

  const existingIds = new Set(keptCustom.map((f) => f.id));
  const injected = GOTHAM_FACTIONS.filter(
    (f) => !deletedSet.has(f.id) && !existingIds.has(f.id)
  ).map((f) => clone(f));

  return [...injected, ...keptCustom.map((f) => clone(f))];
}

export function applyPackAgentOverlay(
  mergedAgents: Record<string, Agent>,
  baseAgents: Record<string, Agent>,
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): Record<string, Agent> {
  if (theme !== 'gotham') return mergedAgents;
  const deletedSet = new Set(deletedIds);
  const next: Record<string, Agent> = {};

  // Keep player and any user-edited/custom agents; swap untouched Tymeria NPCs for Gotham's iconic cast
  Object.entries(mergedAgents).forEach(([id, agent]) => {
    if (id === 'player') {
      next[id] = clone(agent);
      return;
    }
    const stock = baseAgents[id];
    if (!stock || agent.name !== stock.name) {
      next[id] = clone(agent);
    }
  });

  Object.values(GOTHAM_AGENTS).forEach((agent) => {
    if (!deletedSet.has(agent.id) && !next[agent.id]) {
      next[agent.id] = clone(agent);
    }
  });

  return next;
}

export function applyPackQuestOverlay(
  mergedQuests: QuestDefinition[],
  baseQuests: QuestDefinition[],
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): QuestDefinition[] {
  if (theme !== 'gotham') return mergedQuests;
  const deletedSet = new Set(deletedIds);
  const stockById = new Map(baseQuests.map((q) => [q.id, q]));

  const keptCustom = mergedQuests.filter((q) => {
    const stock = stockById.get(q.id);
    return !stock || q.title !== stock.title;
  });

  const existingIds = new Set(keptCustom.map((q) => q.id));
  const injected = GOTHAM_QUESTS.filter(
    (q) => !deletedSet.has(q.id) && !existingIds.has(q.id)
  ).map((q) => clone(q));

  return [...injected, ...keptCustom.map((q) => clone(q))];
}

export function applyPackStoryNodeOverlay(
  mergedNodes: StoryTreeNode[],
  baseNodes: StoryTreeNode[],
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): StoryTreeNode[] {
  if (theme !== 'gotham') return mergedNodes;
  const deletedSet = new Set(deletedIds);
  const stockById = new Map(baseNodes.map((n) => [n.id, n]));

  const keptCustom = mergedNodes.filter((n) => {
    const stock = stockById.get(n.id);
    return !stock || n.title !== stock.title;
  });

  const existingIds = new Set(keptCustom.map((n) => n.id));
  const injected = GOTHAM_STORY_NODES.filter(
    (n) => !deletedSet.has(n.id) && !existingIds.has(n.id)
  ).map((n) => clone(n));

  return [...injected, ...keptCustom.map((n) => clone(n))].sort(
    (a, b) => a.tier - b.tier || a.col - b.col
  );
}

export function applyPackActionOverlay(
  mergedActions: Record<string, ActionDefinition>,
  theme: PackAssetThemeId,
  deletedIds: string[] = []
): Record<string, ActionDefinition> {
  if (theme !== 'gotham') return mergedActions;
  const deletedSet = new Set(deletedIds);
  const next: Record<string, ActionDefinition> = clone(mergedActions);

  Object.entries(GOTHAM_ACTIONS).forEach(([id, action]) => {
    if (!deletedSet.has(id) && !next[id]) {
      next[id] = clone(action);
    }
  });

  return next;
}



