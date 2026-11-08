
import { Agent } from '../types';
import { SPELLS } from './spellData';

// --- PLAYER ---
export const INITIAL_PLAYER: Agent = {
  id: 'player_valerius',
  name: "Valerius",
  type: 'PLAYER',
  role: 'HERO',
  level: 1,
  icon: 'valerius.png',
  locationId: 'crossroads',
  gold: 150,
  power: 5,
  stats: {
    // Stats will be clamped to derived maxes on init
    hp: 999, maxHp: 1, 
    mana: 999, maxMana: 1, 
    stamina: 999, maxStamina: 1, 
    concentration: 1, maxConcentration: 1, // Will be recalc'd
    ac: 10,
    xp: 0, maxXp: 300,
    str: 14, dex: 12, con: 14, int: 16, wis: 10, cha: 8,
    name: "Valerius", class: "Spellblade", level: 1
  },
  inventory: [
    { itemId: 'potion_heal', quantity: 2 },
    { itemId: 'leather_armor', quantity: 1 },
    { itemId: 'wooden_shield', quantity: 1 }
  ],
  equipment: {
    mainHand: 'rusty_sword'
  },
  activeBuffs: [],
  knownSpells: Object.values(SPELLS),
  knownAbilities: ['kick', 'power_strike', 'focus'], 
  resistances: [],
  weaknesses: [],
  factions: [],
  relationships: [],
  questIds: []
};

// --- CITIES ---
export const CITY_IRONHOLD: Agent = {
  id: 'agent_city_ironhold',
  name: "Ironhold Fortress",
  type: 'CITY',
  role: 'NONE',
  level: 10,
  icon: 'crest_ironhold.png',
  locationId: 'ironhold',
  gold: 50000,
  power: 80,
  stats: { hp: 5000, maxHp: 5000, mana: 500, maxMana: 500, stamina: 100, maxStamina: 100, concentration: 1, maxConcentration: 1, ac: 20, xp: 0, maxXp: 0, str: 20, dex: 0, con: 25, int: 12, wis: 14, cha: 10, name: "Ironhold", class: "City", level: 10 },
  inventory: [
    { itemId: 'iron_ingot', quantity: 500 },
    { itemId: 'dwarven_ale', quantity: 100 },
    { itemId: 'thunderstone', quantity: 10 },
    { itemId: 'potion_strength', quantity: 5 },
    { itemId: 'leather_armor', quantity: 5 }
  ],
  equipment: {},
  activeBuffs: [],
  knownSpells: [SPELLS.STONEFLESH, SPELLS.BULLS_STRENGTH],
  knownAbilities: [],
  resistances: ['fire'],
  weaknesses: [],
  factions: ['dwarves'],
  relationships: [],
  questIds: []
};

export const CITY_ALERION: Agent = {
  id: 'agent_city_alerion',
  name: "Alerion Capital",
  type: 'CITY',
  role: 'NONE',
  level: 12,
  icon: 'crest_alerion.png',
  locationId: 'alerion',
  gold: 120000,
  power: 100,
  stats: { hp: 3500, maxHp: 3500, mana: 1000, maxMana: 1000, stamina: 100, maxStamina: 100, concentration: 1, maxConcentration: 1, ac: 16, xp: 0, maxXp: 0, str: 12, dex: 10, con: 18, int: 18, wis: 12, cha: 20, name: "Alerion", class: "City", level: 12 },
  inventory: [
    { itemId: 'grain', quantity: 200 },
    { itemId: 'potion_heal', quantity: 50 },
    { itemId: 'leather_armor', quantity: 20 },
    { itemId: 'rusty_sword', quantity: 20 }
  ],
  equipment: {},
  activeBuffs: [],
  knownSpells: [SPELLS.SHIELD_OF_FAITH, SPELLS.MASS_CURE, SPELLS.FLAME_STRIKE],
  knownAbilities: [],
  resistances: [],
  weaknesses: [],
  factions: ['kingdom'],
  relationships: [],
  questIds: []
};

export const CITY_ELDORIA: Agent = {
  id: 'agent_city_eldoria',
  name: "Eldoria Council",
  type: 'CITY',
  role: 'NONE',
  level: 15,
  icon: 'crest_eldoria.png',
  locationId: 'eldoria',
  gold: 80000,
  power: 75,
  stats: { hp: 2500, maxHp: 2500, mana: 5000, maxMana: 5000, stamina: 100, maxStamina: 100, concentration: 1, maxConcentration: 1, ac: 14, xp: 0, maxXp: 0, str: 10, dex: 20, con: 12, int: 22, wis: 20, cha: 18, name: "Eldoria", class: "City", level: 15 },
  inventory: [
    { itemId: 'elven_silk', quantity: 100 },
    { itemId: 'mana_crystal', quantity: 50 },
    { itemId: 'potion_speed', quantity: 10 },
    { itemId: 'potion_invisibility', quantity: 5 },
    { itemId: 'blue_herb', quantity: 30 }
  ],
  equipment: {},
  activeBuffs: [],
  knownSpells: [SPELLS.ENTANGLE, SPELLS.CLAIRVOYANCE, SPELLS.SLOW, SPELLS.CHAIN_LIGHTNING],
  knownAbilities: [],
  resistances: ['charm'],
  weaknesses: ['fire'],
  factions: ['elves'],
  relationships: [],
  questIds: []
};

// --- FACILITIES ---
export const AGENT_MINE_1: Agent = {
    id: 'agent_mine_deep',
    name: "Deep Iron Mine",
    type: 'NPC',
    role: 'MINE',
    level: 1,
    icon: 'mine_entrance.png',
    locationId: 'miners_path',
    gold: 0, power: 0,
    stats: { ...INITIAL_PLAYER.stats, name: "Mine", maxHp: 1000 },
    inventory: [], equipment: {}, activeBuffs: [], knownSpells: [], knownAbilities: [], resistances: [], weaknesses: [], factions: ['dwarves'], relationships: [], questIds: []
};

export const AGENT_FARM_1: Agent = {
    id: 'agent_farm_sunny',
    name: "Sunny Meadows",
    type: 'NPC',
    role: 'FARM',
    level: 1,
    icon: 'farm_barn.png',
    locationId: 'farm_fields',
    gold: 0, power: 0,
    stats: { ...INITIAL_PLAYER.stats, name: "Farm", maxHp: 1000 },
    inventory: [], equipment: {}, activeBuffs: [], knownSpells: [], knownAbilities: [], resistances: [], weaknesses: [], factions: ['kingdom'], relationships: [], questIds: []
};

export const AGENT_TEMPLE_1: Agent = {
    id: 'agent_temple_light',
    name: "Temple of Light",
    type: 'NPC',
    role: 'TEMPLE',
    level: 1,
    icon: 'temple_sun.png',
    locationId: 'alerion',
    gold: 0, power: 0,
    stats: { ...INITIAL_PLAYER.stats, name: "Temple", maxHp: 5000, mana: 2000, maxMana: 2000, int: 20, wis: 25 },
    inventory: [], equipment: {}, activeBuffs: [], 
    knownSpells: [SPELLS.MASS_CURE, SPELLS.SHIELD_OF_FAITH, SPELLS.FLAME_STRIKE, SPELLS.CLAIRVOYANCE], 
    knownAbilities: [], resistances: [], weaknesses: [], factions: ['kingdom'], relationships: [], questIds: []
};

export const AGENT_TOWER_1: Agent = {
    id: 'agent_tower_arcane',
    name: "Spire of Wisdom",
    type: 'NPC',
    role: 'TOWER',
    level: 1,
    icon: 'tower_magic.png',
    locationId: 'eldoria',
    gold: 0, power: 0,
    stats: { ...INITIAL_PLAYER.stats, name: "Tower", maxHp: 5000, mana: 5000, maxMana: 5000, int: 30, wis: 20 },
    inventory: [], equipment: {}, activeBuffs: [], 
    knownSpells: [SPELLS.METEOR_SWARM, SPELLS.CHAIN_LIGHTNING, SPELLS.BLIZZARD, SPELLS.SCORCHING_RAY, SPELLS.MAGE_ARMOR], 
    knownAbilities: [], resistances: [], weaknesses: [], factions: ['elves'], relationships: [], questIds: []
};

// --- NPCs ---
export const NPC_GORIM: Agent = {
  id: 'npc_gorim_smith',
  name: "Gorim Ironhand",
  type: 'NPC',
  role: 'MERCHANT',
  level: 5,
  icon: 'npc_gorim.png', 
  locationId: 'ironhold',
  gold: 2000,
  power: 15,
  stats: { hp: 45, maxHp: 45, mana: 0, maxMana: 0, stamina: 30, maxStamina: 30, concentration: 1, maxConcentration: 1, ac: 14, xp: 0, maxXp: 0, str: 18, dex: 10, con: 16, int: 12, wis: 10, cha: 10, name: "Gorim", class: "Smith", level: 5 },
  inventory: [
    { itemId: 'iron_ingot', quantity: 50 },
    { itemId: 'rusty_sword', quantity: 3 },
    { itemId: 'wooden_shield', quantity: 5 } 
  ],
  equipment: { mainHand: 'rusty_sword' },
  tradeConfig: {
    buys: ['WEAPON', 'ARMOR', 'RESOURCE'],
    sells: ['WEAPON', 'ARMOR', 'RESOURCE']
  },
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['power_strike', 'kick'],
  resistances: ['poison'],
  weaknesses: [],
  factions: ['dwarves'],
  relationships: [],
  questIds: [],
  aiState: { targetLocationId: 'ironhold' } 
};

export const NPC_ELDRIC: Agent = {
  id: 'npc_eldric_traveler',
  name: "Eldric the Wanderer",
  type: 'NPC',
  role: 'MERCHANT',
  level: 8,
  icon: 'npc_eldric.png',
  locationId: 'crossroads',
  gold: 5000,
  power: 10,
  stats: { hp: 30, maxHp: 30, mana: 30, maxMana: 30, stamina: 20, maxStamina: 20, concentration: 1, maxConcentration: 1, ac: 10, xp: 0, maxXp: 0, str: 10, dex: 14, con: 12, int: 16, wis: 14, cha: 16, name: "Eldric", class: "Wanderer", level: 8 },
  inventory: [
    { itemId: 'potion_heal', quantity: 10 },
    { itemId: 'potion_mana', quantity: 5 },
    { itemId: 'potion_stoneskin', quantity: 3 },
    { itemId: 'holy_water', quantity: 3 },
    { itemId: 'rusty_key', quantity: 1 }
  ],
  equipment: { body: 'leather_armor', mainHand: 'rusty_sword' },
  tradeConfig: {
    buys: ['CONSUMABLE', 'QUEST', 'LUXURY', 'RESOURCE', 'WEAPON', 'ARMOR'],
    sells: ['CONSUMABLE', 'QUEST', 'LUXURY', 'RESOURCE', 'WEAPON', 'ARMOR']
  },
  activeBuffs: [],
  knownSpells: [SPELLS.MINOR_HEAL, SPELLS.MAGE_ARMOR, SPELLS.SHOCKING_GRASP],
  knownAbilities: [],
  resistances: [],
  weaknesses: [],
  factions: ['neutral'],
  relationships: [],
  questIds: [],
  aiState: { targetLocationId: 'alerion' }
};

export const NPC_SILAS: Agent = {
  id: 'npc_silas_trader',
  name: "Silas Silkroad",
  type: 'NPC',
  role: 'MERCHANT',
  level: 6,
  icon: 'npc_silas.png',
  locationId: 'eldoria',
  gold: 4000,
  power: 5,
  stats: { hp: 25, maxHp: 25, mana: 40, maxMana: 40, stamina: 10, maxStamina: 10, concentration: 1, maxConcentration: 1, ac: 10, xp: 0, maxXp: 0, str: 8, dex: 16, con: 10, int: 14, wis: 16, cha: 14, name: "Silas", class: "Trader", level: 6 },
  inventory: [
    { itemId: 'elven_silk', quantity: 20 },
    { itemId: 'potion_invisibility', quantity: 2 },
    { itemId: 'void_flask', quantity: 1 }
  ],
  equipment: {},
  tradeConfig: {
    buys: ['LUXURY', 'ACCESSORY', 'RESOURCE'],
    sells: ['LUXURY', 'ACCESSORY', 'RESOURCE']
  },
  activeBuffs: [],
  knownSpells: [SPELLS.CHARM_PERSON, SPELLS.INVISIBILITY],
  knownAbilities: [],
  resistances: [],
  weaknesses: [],
  factions: ['elves'],
  relationships: [],
  questIds: [],
  aiState: { targetLocationId: 'crossroads' }
};

export const NPC_ELARA: Agent = {
  id: 'npc_elara_alchemist',
  name: "Elara the Alchemist",
  type: 'NPC',
  role: 'ALCHEMIST',
  level: 10,
  icon: 'npc_elara.png', 
  locationId: 'silverlake',
  gold: 3000,
  power: 20,
  stats: { hp: 20, maxHp: 20, mana: 200, maxMana: 200, stamina: 10, maxStamina: 10, concentration: 1, maxConcentration: 1, ac: 10, xp: 0, maxXp: 0, str: 8, dex: 12, con: 10, int: 20, wis: 18, cha: 12, name: "Elara", class: "Alchemist", level: 10 },
  inventory: [
    { itemId: 'alchemy_kit', quantity: 1 },
    { itemId: 'red_herb', quantity: 20 },
    { itemId: 'blue_herb', quantity: 20 },
    { itemId: 'monster_viscera', quantity: 10 },
    { itemId: 'viper_gland', quantity: 5 },
    { itemId: 'potion_heal', quantity: 8 },
    { itemId: 'potion_mana', quantity: 5 },
    { itemId: 'acid_vial', quantity: 5 },
    { itemId: 'alchemist_fire', quantity: 5 }
  ],
  equipment: {},
  tradeConfig: {
    buys: ['RESOURCE', 'CONSUMABLE'], 
    sells: ['RESOURCE', 'CONSUMABLE'] 
  },
  activeBuffs: [],
  knownSpells: [SPELLS.POISON_SPLASH, SPELLS.MINOR_HEAL, SPELLS.BLINDNESS],
  knownAbilities: ['acid_spit'],
  resistances: ['poison'],
  weaknesses: ['physical'],
  factions: ['neutral'],
  relationships: [],
  questIds: [],
  aiState: { } 
};

export const NPC_KING_ALARIC: Agent = {
  id: 'npc_king_alaric',
  name: "King Alaric",
  type: 'NPC',
  role: 'LEADER',
  level: 15,
  icon: 'king_alaric.png',
  locationId: 'alerion',
  gold: 5000,
  power: 50,
  stats: { hp: 120, maxHp: 120, mana: 50, maxMana: 50, stamina: 80, maxStamina: 80, concentration: 2, maxConcentration: 2, ac: 18, xp: 0, maxXp: 0, str: 18, dex: 12, con: 16, int: 14, wis: 16, cha: 18, name: "Alaric", class: "King", level: 15 },
  inventory: [
    { itemId: 'potion_heal_greater', quantity: 2 }
  ],
  equipment: { mainHand: 'iron_greatsword', body: 'leather_armor' }, // Placeholder for plate
  activeBuffs: [],
  knownSpells: [SPELLS.SHIELD_OF_FAITH, SPELLS.BULLS_STRENGTH],
  knownAbilities: ['power_strike', 'intimidating_shout','limit_break'],
  resistances: [],
  weaknesses: [],
  factions: ['kingdom'],
  relationships: [],
  questIds: []
};

// --- MONSTERS ---

// Updated: Stronger Necromancer
export const BOSS_NECROMANCER: Agent = {
  id: 'boss_necromancer',
  name: "Malakor the Vile",
  type: 'MONSTER',
  role: 'BOSS',
  level: 15,
  icon: 'necromancer.png',
  locationId: 'miners_path',
  gold: 200,
  power: 80,
  // HP Boosted to 300 to survive Warrior Burst. INT boosted to 24 for heavy damage.
  stats: { hp: 300, maxHp: 300, mana: 1000, maxMana: 1000, stamina: 40, maxStamina: 40, concentration: 2, maxConcentration: 2, ac: 16, xp: 500, maxXp: 0, str: 8, dex: 14, con: 20, int: 24, wis: 20, cha: 10, name: "Malakor", class: "Necromancer", level: 15 },
  inventory: [
    { itemId: 'lich_dust', quantity: 2 },
    { itemId: 'void_flask', quantity: 1 }
  ],
  equipment: {},
  activeBuffs: [],
  // Added METEOR_SWARM and DRAIN_LIFE (Transfusion)
  knownSpells: [SPELLS.MAGE_ARMOR, SPELLS.METEOR_SWARM, SPELLS.TRANSFUSION, SPELLS.BANE, SPELLS.RAY_OF_FROST, SPELLS.HEMORRHAGE],
  knownAbilities: [],
  resistances: ['necrotic', 'cold', 'poison'],
  weaknesses: ['radiant'],
  factions: ['monsters', 'undead'],
  relationships: [],
  questIds: []
};

export const BOSS_WARLORD: Agent = {
  id: 'boss_warlord',
  name: "Grok the Crusher",
  type: 'MONSTER',
  role: 'BOSS',
  level: 10,
  icon: 'orc_warlord.png',
  locationId: 'highpass',
  gold: 150,
  power: 50,
  stats: { hp: 200, maxHp: 200, mana: 20, maxMana: 20, stamina: 100, maxStamina: 100, concentration: 2, maxConcentration: 2, ac: 16, xp: 400, maxXp: 0, str: 20, dex: 12, con: 18, int: 8, wis: 10, cha: 14, name: "Grok", class: "Warlord", level: 10 },
  inventory: [
    { itemId: 'orc_tusk', quantity: 2 },
    { itemId: 'boss_trophy', quantity: 1 }
  ],
  equipment: { mainHand: 'iron_greatsword' },
  activeBuffs: [],
  knownSpells: [SPELLS.UNHOLY_FRENZY],
  knownAbilities: ['power_strike', 'cleave', 'intimidating_shout','whirlwind'],
  resistances: ['physical'],
  weaknesses: ['psychic'],
  factions: ['monsters', 'bandits'],
  relationships: [],
  questIds: []
};

export const MONSTER_SPECTER: Agent = {
  id: 'mob_specter',
  name: "Wailing Specter",
  type: 'MONSTER',
  role: 'NONE',
  level: 6,
  icon: 'ghost.png',
  locationId: 'miners_path',
  gold: 0,
  power: 20,
  stats: { hp: 40, maxHp: 40, mana: 100, maxMana: 100, stamina: 0, maxStamina: 0, concentration: 1, maxConcentration: 1, ac: 12, xp: 80, maxXp: 0, str: 6, dex: 16, con: 10, int: 14, wis: 12, cha: 16, name: "Specter", class: "Undead", level: 6 },
  inventory: [
    { itemId: 'ectoplasm', quantity: 1 }
  ],
  equipment: {},
  activeBuffs: [],
  knownSpells: [SPELLS.SLOW, SPELLS.BLINDNESS, SPELLS.TRANSFUSION],
  knownAbilities: ['wail'],
  resistances: ['physical', 'cold', 'necrotic'],
  weaknesses: ['radiant', 'force'],
  factions: ['undead'],
  relationships: [],
  questIds: []
};

export const MONSTER_ORC_CHIEF: Agent = {
  id: 'mob_orc_chief',
  name: "Orc Chieftain",
  type: 'MONSTER',
  role: 'NONE',
  level: 5,
  icon: 'orc_chief.png',
  locationId: 'whispering_woods',
  gold: 30,
  power: 25,
  stats: { hp: 80, maxHp: 80, mana: 20, maxMana: 20, stamina: 40, maxStamina: 40, concentration: 1, maxConcentration: 1, ac: 14, xp: 100, maxXp: 0, str: 18, dex: 10, con: 16, int: 8, wis: 10, cha: 12, name: "Orc", class: "Warrior", level: 5 },
  inventory: [
    { itemId: 'orc_tusk', quantity: 1 }
  ],
  equipment: { mainHand: 'warhammer' },
  activeBuffs: [],
  knownSpells: [SPELLS.UNHOLY_FRENZY],
  knownAbilities: ['power_strike', 'kick'],
  resistances: [],
  weaknesses: ['psychic'],
  factions: ['monsters'],
  relationships: [],
  questIds: []
};

export const NPC_ORC_GRUNT: Agent = { // Used for sieges
  id: 'mob_orc_grunt',
  name: "Orc Grunt",
  type: 'MONSTER',
  role: 'NONE',
  level: 3,
  icon: 'orc.png',
  locationId: 'fields',
  gold: 5,
  power: 10,
  stats: { hp: 40, maxHp: 40, mana: 0, maxMana: 0, stamina: 20, maxStamina: 20, concentration: 1, maxConcentration: 1, ac: 12, xp: 40, maxXp: 0, str: 14, dex: 10, con: 14, int: 6, wis: 8, cha: 8, name: "Grunt", class: "Warrior", level: 3 },
  inventory: [],
  equipment: { mainHand: 'rusty_sword' },
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['kick'],
  resistances: [],
  weaknesses: [],
  factions: ['monsters'],
  relationships: [],
  questIds: []
};

export const MONSTER_GOBLIN: Agent = {
  id: 'mob_goblin',
  name: "Goblin Scavenger",
  type: 'MONSTER',
  role: 'NONE',
  level: 2,
  icon: 'goblin.png',
  locationId: 'whispering_woods',
  gold: 5,
  power: 5,
  stats: { hp: 20, maxHp: 20, mana: 0, maxMana: 0, stamina: 10, maxStamina: 10, concentration: 1, maxConcentration: 1, ac: 11, xp: 20, maxXp: 0, str: 8, dex: 14, con: 10, int: 8, wis: 8, cha: 6, name: "Goblin", class: "Scout", level: 2 },
  inventory: [ { itemId: 'goblin_ear', quantity: 1 } ],
  equipment: { mainHand: 'dagger' },
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['bite'],
  resistances: [],
  weaknesses: [],
  factions: ['monsters'],
  relationships: [],
  questIds: []
};

export const MONSTER_WOLF: Agent = {
  id: 'mob_wolf',
  name: "Dire Wolf",
  type: 'MONSTER',
  role: 'NONE',
  level: 3,
  icon: 'wolf.png',
  locationId: 'whispering_woods',
  gold: 0,
  power: 10,
  stats: { hp: 30, maxHp: 30, mana: 0, maxMana: 0, stamina: 30, maxStamina: 30, concentration: 1, maxConcentration: 1, ac: 12, xp: 30, maxXp: 0, str: 12, dex: 14, con: 12, int: 4, wis: 12, cha: 6, name: "Wolf", class: "Beast", level: 3 },
  inventory: [ { itemId: 'wolf_pelt', quantity: 1 } ],
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['bite'],
  resistances: [],
  weaknesses: ['fire'],
  factions: ['monsters'],
  relationships: [],
  questIds: []
};

export const MONSTER_BANDIT: Agent = {
  id: 'mob_bandit',
  name: "Highwayman",
  type: 'MONSTER',
  role: 'NONE',
  level: 4,
  icon: 'bandit.png',
  locationId: 'highpass',
  gold: 20,
  power: 15,
  stats: { hp: 45, maxHp: 45, mana: 0, maxMana: 0, stamina: 20, maxStamina: 20, concentration: 1, maxConcentration: 1, ac: 13, xp: 50, maxXp: 0, str: 12, dex: 14, con: 12, int: 10, wis: 10, cha: 10, name: "Bandit", class: "Rogue", level: 4 },
  inventory: [ { itemId: 'bandit_insignia', quantity: 1 } ],
  equipment: { mainHand: 'shortbow', body: 'leather_armor' },
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['kick', 'assassinate'],
  resistances: [],
  weaknesses: [],
  factions: ['bandits'],
  relationships: [],
  questIds: []
};

export const BLIGHT_CRAWLER: Agent = {
  id: 'mob_blight_crawler',
  name: "Blight Crawler",
  type: 'MONSTER',
  role: 'BLIGHT',
  level: 5,
  icon: 'crawler.png',
  locationId: 'miners_path',
  gold: 0,
  power: 20,
  stats: { hp: 60, maxHp: 60, mana: 0, maxMana: 0, stamina: 30, maxStamina: 30, concentration: 1, maxConcentration: 1, ac: 14, xp: 70, maxXp: 0, str: 14, dex: 12, con: 16, int: 2, wis: 10, cha: 2, name: "Crawler", class: "Beast", level: 5 },
  inventory: [ { itemId: 'viper_gland', quantity: 1 } ],
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: ['acid_spit', 'bite'],
  resistances: ['poison'],
  weaknesses: ['fire'],
  factions: ['monsters'],
  relationships: [],
  questIds: []
};

export const BLIGHT_HORROR: Agent = {
  id: 'mob_blight_horror',
  name: "Blight Horror",
  type: 'MONSTER',
  role: 'BLIGHT',
  level: 8,
  icon: 'horror.png',
  locationId: 'eldoria',
  gold: 0,
  power: 40,
  stats: { hp: 100, maxHp: 100, mana: 100, maxMana: 100, stamina: 50, maxStamina: 50, concentration: 1, maxConcentration: 1, ac: 15, xp: 200, maxXp: 0, str: 18, dex: 10, con: 20, int: 14, wis: 14, cha: 6, name: "Horror", class: "Aberration", level: 8 },
  inventory: [ { itemId: 'monster_viscera', quantity: 2 } ],
  equipment: {},
  activeBuffs: [],
  knownSpells: [SPELLS.ENTANGLE, SPELLS.POISON_SPLASH, SPELLS.HEMORRHAGE],
  knownAbilities: ['intimidating_shout'],
  resistances: ['poison', 'physical'],
  weaknesses: ['fire', 'radiant'],
  factions: ['monsters'],
  relationships: [],
  questIds: []
};

export const INITIAL_AGENTS: Record<string, Agent> = {
  [INITIAL_PLAYER.id]: INITIAL_PLAYER,
  [CITY_IRONHOLD.id]: CITY_IRONHOLD,
  [CITY_ALERION.id]: CITY_ALERION,
  [CITY_ELDORIA.id]: CITY_ELDORIA,
  [AGENT_MINE_1.id]: AGENT_MINE_1,
  [AGENT_FARM_1.id]: AGENT_FARM_1,
  [AGENT_TEMPLE_1.id]: AGENT_TEMPLE_1,
  [AGENT_TOWER_1.id]: AGENT_TOWER_1,
  [NPC_GORIM.id]: NPC_GORIM,
  [NPC_ELDRIC.id]: NPC_ELDRIC,
  [NPC_SILAS.id]: NPC_SILAS,
  [NPC_ELARA.id]: NPC_ELARA,
  [NPC_KING_ALARIC.id]: NPC_KING_ALARIC
};
